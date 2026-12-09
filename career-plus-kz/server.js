'use strict';
/*
 * Карьера+ KZ — graduate career platform server.
 * Zero dependencies: Node.js >= 22.5 (built-in node:sqlite).
 *   node --no-warnings server.js          start with an empty database
 *   node --no-warnings server.js --demo   start with demo data (only if the database is empty)
 * Environment: PORT, HOST, DATA_DIR, ADMIN_EMAIL, ADMIN_PASSWORD, SECURE_COOKIES=1 (behind HTTPS)
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { promisify } = require('node:util');
let DatabaseSync;
try { ({ DatabaseSync } = require('node:sqlite')); }
catch (e) { console.error('Node.js 22.5 немесе жаңарақ нұсқа қажет (node:sqlite). Қазіргі нұсқа: ' + process.version); process.exit(1); }

const scrypt = promisify(crypto.scrypt);
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data'));
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const PUBLIC_DIR = path.join(__dirname, 'public');
const MAX_UPLOAD = 10 * 1024 * 1024;
const MAX_JSON = 1024 * 1024;
const SESSION_DAYS = 14;
const DEMO = process.argv.includes('--demo') || process.env.DEMO === '1';
const SECURE_COOKIES = process.env.SECURE_COOKIES === '1';

fs.mkdirSync(UPLOAD_DIR, { recursive: true });
const db = new DatabaseSync(path.join(DATA_DIR, 'career.db'));
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');

// ---------------------------------------------------------------------------
// Schema
// ---------------------------------------------------------------------------
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE, pass_hash TEXT NOT NULL, name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin','head','employer','graduate')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','pending','blocked')),
  graduate_id TEXT, employer_id TEXT, lang TEXT DEFAULT 'kk', created_at TEXT NOT NULL, last_login TEXT);
CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS groups (
  id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE COLLATE NOCASE, spec TEXT NOT NULL, year INTEGER NOT NULL, curator TEXT DEFAULT '',
  graduated INTEGER NOT NULL DEFAULT 0, grad_date TEXT, join_code TEXT UNIQUE, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS graduates (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE, gpa TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'searching', city TEXT DEFAULT 'astana', email TEXT DEFAULT '', phone TEXT DEFAULT '',
  diploma_no TEXT DEFAULT '', verify_code TEXT UNIQUE, skills TEXT DEFAULT '[]', notes TEXT DEFAULT '', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS employers (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, contact TEXT DEFAULT '', phone TEXT DEFAULT '', email TEXT DEFAULT '', city TEXT DEFAULT 'astana',
  sector TEXT DEFAULT '', approved INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS vacancies (
  id TEXT PRIMARY KEY, employer_id TEXT NOT NULL REFERENCES employers(id) ON DELETE CASCADE, title TEXT NOT NULL, description TEXT DEFAULT '',
  requirements TEXT DEFAULT '', city TEXT DEFAULT 'astana', format TEXT DEFAULT 'office', salary_from INTEGER DEFAULT 0, salary_to INTEGER DEFAULT 0,
  deadline TEXT, status TEXT NOT NULL DEFAULT 'active', posted TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS employment (
  id TEXT PRIMARY KEY, graduate_id TEXT NOT NULL REFERENCES graduates(id) ON DELETE CASCADE, employer_id TEXT REFERENCES employers(id) ON DELETE SET NULL,
  employer_name TEXT DEFAULT '', position TEXT DEFAULT '', salary INTEGER DEFAULT 0, start_date TEXT, contract_no TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'working', source TEXT NOT NULL DEFAULT 'staff', confirmed INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY, graduate_id TEXT NOT NULL REFERENCES graduates(id) ON DELETE CASCADE, kind TEXT NOT NULL, name TEXT NOT NULL,
  size INTEGER NOT NULL, mime TEXT NOT NULL, verified INTEGER NOT NULL DEFAULT 0, uploaded_by TEXT, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY, graduate_id TEXT NOT NULL REFERENCES graduates(id) ON DELETE CASCADE, vacancy_id TEXT NOT NULL REFERENCES vacancies(id) ON DELETE CASCADE,
  stage TEXT NOT NULL DEFAULT 'applied', letter TEXT DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS application_docs (application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE, document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE, PRIMARY KEY (application_id, document_id));
CREATE TABLE IF NOT EXISTS messages (id TEXT PRIMARY KEY, from_user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, to_user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, text TEXT NOT NULL, is_read INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS notifications (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, title TEXT NOT NULL, body TEXT DEFAULT '', link TEXT DEFAULT '', is_read INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, title TEXT NOT NULL, date TEXT NOT NULL, city TEXT DEFAULT 'astana', org TEXT DEFAULT '', description TEXT DEFAULT '', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS event_regs (event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, PRIMARY KEY (event_id, user_id));
CREATE TABLE IF NOT EXISTS mentors (id TEXT PRIMARY KEY, name TEXT NOT NULL, org TEXT DEFAULT '', role TEXT DEFAULT '', city TEXT DEFAULT 'astana', email TEXT DEFAULT '', phone TEXT DEFAULT '', skills TEXT DEFAULT '[]', notes TEXT DEFAULT '', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, action TEXT NOT NULL, details TEXT DEFAULT '', created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS ix_grad_group ON graduates(group_id);
CREATE INDEX IF NOT EXISTS ix_emp_grad ON employment(graduate_id);
CREATE INDEX IF NOT EXISTS ix_app_vac ON applications(vacancy_id);
CREATE INDEX IF NOT EXISTS ix_app_grad ON applications(graduate_id);
CREATE INDEX IF NOT EXISTS ix_doc_grad ON documents(graduate_id);
CREATE INDEX IF NOT EXISTS ix_msg_users ON messages(from_user, to_user);
CREATE INDEX IF NOT EXISTS ix_notif_user ON notifications(user_id);
`);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const stmtCache = new Map();
const S = sql => { let s = stmtCache.get(sql); if (!s) { s = db.prepare(sql); stmtCache.set(sql, s); } return s; };
const all = (sql, ...p) => S(sql).all(...p.map(nn));
const one = (sql, ...p) => S(sql).get(...p.map(nn));
const run = (sql, ...p) => S(sql).run(...p.map(nn));
function nn(v) { return v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v; }
function tx(fn) { db.exec('BEGIN'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } }
const uid = p => p + crypto.randomBytes(9).toString('base64url');
const nowIso = () => new Date().toISOString();
const today = () => new Date().toISOString().slice(0, 10);
const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');
function code(n, alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789') { const b = crypto.randomBytes(n); let s = ''; for (let i = 0; i < n; i++) s += alphabet[b[i] % alphabet.length]; return s; }
const normName = s => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();

class HttpError extends Error { constructor(status, code, message) { super(message || code); this.status = status; this.code = code; } }
const bad = (code, msg) => { throw new HttpError(400, code, msg); };
const forbid = () => { throw new HttpError(403, 'forbidden'); };
const notFound = () => { throw new HttpError(404, 'not_found'); };

const STATUSES = ['employed', 'self', 'searching', 'unemployed', 'studying', 'army', 'maternity'];
const SPECS = ['se', 'is', 'cs', 'cyb', 'econ', 'mgmt'];
const CITIES = ['astana', 'almaty', 'shymkent', 'karaganda', 'turkestan', 'atyrau', 'aktobe'];
const FORMATS = ['office', 'remote', 'hybrid'];
const DOC_KINDS = ['diploma', 'certificate', 'cv', 'transcript', 'other'];
const STAGES = ['applied', 'interview', 'offer', 'hired', 'rejected', 'withdrawn'];

function str(v, max = 300) { return String(v ?? '').trim().slice(0, max); }
function oneOf(v, list, def) { return list.includes(v) ? v : def; }
function int(v, def = 0, min = 0, max = 1e9) { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def; }
function dateStr(v) { const s = str(v, 10); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null; }
function emailStr(v) { const s = str(v, 160).toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) bad('bad_email'); return s; }
function skillsArr(v) { return JSON.stringify((Array.isArray(v) ? v : []).map(x => str(x, 40)).filter(Boolean).slice(0, 30)); }

let version = Date.now();
const bump = () => { version++; };
function audit(userId, action, details = '') { run('INSERT INTO audit (user_id, action, details, created_at) VALUES (?,?,?,?)', userId, action, str(details, 500), nowIso()); }
function notify(userId, title, body = '', link = '') {
  if (!userId) return;
  run('INSERT INTO notifications (id, user_id, title, body, link, is_read, created_at) VALUES (?,?,?,?,?,0,?)', uid('nt'), userId, str(title, 200), str(body, 400), typeof link === 'string' ? link : JSON.stringify(link), nowIso());
}
const staffUserIds = () => all("SELECT id FROM users WHERE role IN ('admin','head') AND status='active'").map(r => r.id);
const employerUserIds = eid => all("SELECT id FROM users WHERE employer_id=? AND status='active'", eid).map(r => r.id);
const graduateUserId = gid => one("SELECT id FROM users WHERE graduate_id=? AND status='active'", gid)?.id;

async function hashPassword(pw) { const salt = crypto.randomBytes(16); const h = await scrypt(pw, salt, 64); return `scrypt$${salt.toString('base64')}$${h.toString('base64')}`; }
async function checkPassword(pw, stored) {
  const [alg, s, h] = String(stored || '').split('$');
  if (alg !== 'scrypt' || !s || !h) return false;
  const hb = Buffer.from(h, 'base64');
  const c = await scrypt(String(pw), Buffer.from(s, 'base64'), hb.length);
  return c.length === hb.length && crypto.timingSafeEqual(c, hb);
}
function checkPasswordStrength(pw) { if (typeof pw !== 'string' || pw.length < 8 || pw.length > 200) bad('weak_password'); }

// simple in-memory rate limiter
const buckets = new Map();
function limit(key, max, windowMs) {
  const t = Date.now(); let b = buckets.get(key);
  if (!b || b.reset < t) { b = { n: 0, reset: t + windowMs }; buckets.set(key, b); }
  if (++b.n > max) throw new HttpError(429, 'too_many_requests');
}
setInterval(() => { const t = Date.now(); for (const [k, b] of buckets) if (b.reset < t) buckets.delete(k); run('DELETE FROM sessions WHERE expires_at < ?', Date.now()); }, 10 * 60 * 1000).unref();

// settings
const getSetting = (k, d = '') => one('SELECT value FROM settings WHERE key=?', k)?.value ?? d;
const setSetting = (k, v) => run('INSERT INTO settings (key, value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', k, String(v));

// ---------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------
function parseCookies(req) { const out = {}; String(req.headers.cookie || '').split(';').forEach(p => { const i = p.indexOf('='); if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); }); return out; }
function isHttps(req) { return SECURE_COOKIES || req.headers['x-forwarded-proto'] === 'https'; }
function setSessionCookie(req, res, token, maxAge) {
  res.setHeader('Set-Cookie', `sid=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${isHttps(req) ? '; Secure' : ''}`);
}
function createSession(req, res, userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  run('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?,?,?,?)', sha256(token), userId, Date.now() + SESSION_DAYS * 864e5, nowIso());
  run('UPDATE users SET last_login=? WHERE id=?', nowIso(), userId);
  setSessionCookie(req, res, token, SESSION_DAYS * 86400);
}
function sessionUser(req) {
  const tok = parseCookies(req).sid; if (!tok) return null;
  const s = one('SELECT user_id, expires_at FROM sessions WHERE token_hash=?', sha256(tok));
  if (!s || s.expires_at < Date.now()) return null;
  const u = one('SELECT * FROM users WHERE id=?', s.user_id);
  if (!u || u.status === 'blocked') return null;
  return u;
}
const isStaff = u => u && (u.role === 'admin' || u.role === 'head');
function requireUser(ctx, { allowPending = false } = {}) {
  if (!ctx.user) throw new HttpError(401, 'unauthorized');
  if (ctx.user.status !== 'active' && !allowPending) throw new HttpError(403, 'pending');
  return ctx.user;
}
function requireStaff(ctx) { const u = requireUser(ctx); if (!isStaff(u)) forbid(); return u; }
function requireAdmin(ctx) { const u = requireUser(ctx); if (u.role !== 'admin') forbid(); return u; }

// ---------------------------------------------------------------------------
// Access rules
// ---------------------------------------------------------------------------
function employerOwnsVacancy(u, vacId) { return u.role === 'employer' && !!one('SELECT 1 FROM vacancies WHERE id=? AND employer_id=?', vacId, u.employer_id); }
function canSeeGraduate(u, gid) {
  if (isStaff(u)) return true;
  if (u.role === 'graduate') return u.graduate_id === gid;
  if (u.role === 'employer') return !!one('SELECT 1 FROM applications a JOIN vacancies v ON v.id=a.vacancy_id WHERE a.graduate_id=? AND v.employer_id=?', gid, u.employer_id);
  return false;
}
function canSeeDoc(u, doc) {
  if (isStaff(u)) return true;
  if (u.role === 'graduate') return u.graduate_id === doc.graduate_id;
  if (u.role === 'employer') return !!one('SELECT 1 FROM application_docs ad JOIN applications a ON a.id=ad.application_id JOIN vacancies v ON v.id=a.vacancy_id WHERE ad.document_id=? AND v.employer_id=?', doc.id, u.employer_id);
  return false;
}
function contactIds(u) {
  if (isStaff(u)) return all("SELECT id FROM users WHERE status='active' AND id<>?", u.id).map(r => r.id);
  const ids = new Set(staffUserIds());
  if (u.role === 'employer') all("SELECT DISTINCT us.id FROM applications a JOIN vacancies v ON v.id=a.vacancy_id JOIN users us ON us.graduate_id=a.graduate_id WHERE v.employer_id=? AND us.status='active'", u.employer_id).forEach(r => ids.add(r.id));
  if (u.role === 'graduate') all("SELECT DISTINCT us.id FROM applications a JOIN vacancies v ON v.id=a.vacancy_id JOIN users us ON us.employer_id=v.employer_id WHERE a.graduate_id=? AND us.status='active'", u.graduate_id).forEach(r => ids.add(r.id));
  ids.delete(u.id);
  return [...ids];
}

// ---------------------------------------------------------------------------
// Row mappers (DB -> API, camelCase)
// ---------------------------------------------------------------------------
const mapGroup = (g, staff) => ({ id: g.id, code: g.code, spec: g.spec, year: g.year, curator: g.curator, graduated: !!g.graduated, gradDate: g.grad_date, ...(staff ? { joinCode: g.join_code } : {}) });
const mapGrad = (g, groupsById, userByGrad) => ({
  id: g.id, kind: 'graduate', name: g.name, groupId: g.group_id, group: groupsById[g.group_id]?.code || '', specialty: groupsById[g.group_id]?.spec || '', year: groupsById[g.group_id]?.year || '',
  gpa: g.gpa, status: g.status, city: g.city, email: g.email, phone: g.phone, diplomaNo: g.diploma_no, verifyCode: g.verify_code,
  skills: safeJson(g.skills, []), notes: g.notes, userId: userByGrad[g.id] || null
});
const mapEmployer = e => ({ id: e.id, name: e.name, contact: e.contact, phone: e.phone, email: e.email, city: e.city, sector: e.sector, approved: !!e.approved });
const mapVacancy = v => ({ id: v.id, name: v.title, employerId: v.employer_id, description: v.description, requirements: v.requirements, city: v.city, format: v.format, salaryFrom: v.salary_from, salaryTo: v.salary_to, deadline: v.deadline, status: v.status, posted: v.posted });
const mapJob = j => ({ id: j.id, graduateId: j.graduate_id, employerId: j.employer_id, employerName: j.employer_name, position: j.position, salary: j.salary, date: j.start_date, contractNo: j.contract_no, status: j.status, source: j.source, confirmed: !!j.confirmed });
const mapDoc = d => ({ id: d.id, ownerId: d.graduate_id, kind: d.kind, name: d.name, size: d.size, type: d.mime, date: (d.created_at || '').slice(0, 10), verified: !!d.verified });
const mapApp = (a, docsByApp) => ({ id: a.id, graduateId: a.graduate_id, vacancyId: a.vacancy_id, stage: a.stage, letter: a.letter, date: (a.created_at || '').slice(0, 10), updated: a.updated_at, docIds: docsByApp[a.id] || [] });
const mapUser = u => ({ id: u.id, email: u.email, name: u.name, role: u.role, status: u.status, graduateId: u.graduate_id, employerId: u.employer_id, lang: u.lang, createdAt: u.created_at, lastLogin: u.last_login });
function safeJson(s, d) { try { return JSON.parse(s); } catch { return d; } }
const inList = ids => ids.length ? ids.map(() => '?').join(',') : "''";

// ---------------------------------------------------------------------------
// Bootstrap: everything a user may see, filtered by role
// ---------------------------------------------------------------------------
function bootstrap(u) {
  const org = { university: getSetting('university', 'Университет'), year: getSetting('year', '') };
  const me = mapUser(u);
  if (u.status !== 'active') return { me, org, pending: true };
  const staff = isStaff(u);
  const userByGrad = {}; all("SELECT id, graduate_id FROM users WHERE graduate_id IS NOT NULL AND status<>'blocked'").forEach(r => { userByGrad[r.graduate_id] = r.id; });
  const groupsAll = all('SELECT * FROM groups ORDER BY year DESC, code');
  const groupsById = Object.fromEntries(groupsAll.map(g => [g.id, g]));

  let graduates, employers, vacancies, employment, applications, documents, groups;
  if (staff) {
    groups = groupsAll;
    graduates = all('SELECT * FROM graduates ORDER BY name');
    employers = all('SELECT * FROM employers ORDER BY name');
    vacancies = all('SELECT * FROM vacancies ORDER BY posted DESC');
    employment = all('SELECT * FROM employment ORDER BY created_at');
    applications = all('SELECT * FROM applications ORDER BY created_at DESC');
    documents = all('SELECT * FROM documents ORDER BY created_at');
  } else if (u.role === 'employer') {
    vacancies = all("SELECT * FROM vacancies WHERE employer_id=? OR status='active' ORDER BY posted DESC", u.employer_id);
    applications = all('SELECT a.* FROM applications a JOIN vacancies v ON v.id=a.vacancy_id WHERE v.employer_id=? ORDER BY a.created_at DESC', u.employer_id);
    const gids = [...new Set(applications.map(a => a.graduate_id))];
    graduates = all(`SELECT * FROM graduates WHERE id IN (${inList(gids)})`, ...gids);
    const appIds = applications.map(a => a.id);
    documents = all(`SELECT DISTINCT d.* FROM documents d JOIN application_docs ad ON ad.document_id=d.id WHERE ad.application_id IN (${inList(appIds)})`, ...appIds);
    employment = [];
    const eids = [...new Set([u.employer_id, ...vacancies.map(v => v.employer_id)])];
    employers = all(`SELECT * FROM employers WHERE id IN (${inList(eids)})`, ...eids);
    const grIds = [...new Set(graduates.map(g => g.group_id))];
    groups = groupsAll.filter(g => grIds.includes(g.id));
  } else {
    const gid = u.graduate_id;
    graduates = all('SELECT * FROM graduates WHERE id=?', gid);
    applications = all('SELECT * FROM applications WHERE graduate_id=? ORDER BY created_at DESC', gid);
    const appliedVac = applications.map(a => a.vacancy_id);
    vacancies = all(`SELECT * FROM vacancies v WHERE (status='active' AND EXISTS (SELECT 1 FROM employers e WHERE e.id=v.employer_id AND e.approved=1)) OR id IN (${inList(appliedVac)}) ORDER BY posted DESC`, ...appliedVac);
    documents = all('SELECT * FROM documents WHERE graduate_id=? ORDER BY created_at', gid);
    employment = all('SELECT * FROM employment WHERE graduate_id=? ORDER BY created_at', gid);
    const eids = [...new Set(vacancies.map(v => v.employer_id))];
    employers = all(`SELECT * FROM employers WHERE id IN (${inList(eids)})`, ...eids);
    groups = groupsAll.filter(g => graduates.some(x => x.group_id === g.id));
  }
  const appIds = applications.map(a => a.id);
  const docsByApp = {};
  all(`SELECT * FROM application_docs WHERE application_id IN (${inList(appIds)})`, ...appIds).forEach(r => { (docsByApp[r.application_id] ||= []).push(r.document_id); });

  const cids = contactIds(u);
  const contacts = all(`SELECT * FROM users WHERE id IN (${inList(cids)})`, ...cids).map(c => {
    let sub = c.role;
    if (c.graduate_id) { const g = one('SELECT g.name, gr.code FROM graduates g JOIN groups gr ON gr.id=g.group_id WHERE g.id=?', c.graduate_id); sub = g?.code || sub; }
    if (c.employer_id) sub = one('SELECT name FROM employers WHERE id=?', c.employer_id)?.name || sub;
    return { id: c.id, name: c.name, role: c.role, sub, graduateId: c.graduate_id, employerId: c.employer_id };
  });
  const messages = all('SELECT * FROM messages WHERE from_user=? OR to_user=? ORDER BY created_at DESC LIMIT 1000', u.id, u.id).reverse()
    .map(m => ({ id: m.id, from: m.from_user, to: m.to_user, text: m.text, at: m.created_at, read: !!m.is_read }));
  const notifications = all('SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 40', u.id)
    .map(n => ({ id: n.id, title: n.title, desc: n.body, go: safeJson(n.link, null), unread: !n.is_read, at: n.created_at }));
  const events = all('SELECT * FROM events ORDER BY date').map(e => ({ id: e.id, title: e.title, date: e.date, city: e.city, org: e.org, description: e.description, count: one('SELECT COUNT(*) c FROM event_regs WHERE event_id=?', e.id).c, registered: !!one('SELECT 1 FROM event_regs WHERE event_id=? AND user_id=?', e.id, u.id) }));
  const mentors = all('SELECT * FROM mentors ORDER BY name').map(m => ({ id: m.id, kind: 'mentor', name: m.name, org: m.org, role: m.role, city: m.city, email: m.email, phone: m.phone, skills: safeJson(m.skills, []), notes: m.notes }));

  const out = {
    me, org, v: version,
    groups: groups.map(g => mapGroup(g, staff)),
    graduates: graduates.map(g => mapGrad(g, groupsById, userByGrad)),
    employers: employers.map(mapEmployer), vacancies: vacancies.map(mapVacancy), employment: employment.map(mapJob),
    applications: applications.map(a => mapApp(a, docsByApp)), documents: documents.map(mapDoc),
    contacts, messages, notifications, events, mentors
  };
  if (staff) {
    out.users = all('SELECT * FROM users ORDER BY created_at DESC').map(mapUser);
    if (u.role === 'admin') out.audit = all('SELECT a.*, u.name AS user_name FROM audit a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.id DESC LIMIT 150').map(a => ({ at: a.created_at, user: a.user_name || '—', action: a.action, details: a.details }));
  }
  return out;
}

// ---------------------------------------------------------------------------
// Domain operations
// ---------------------------------------------------------------------------
function endWork(gid) { run("UPDATE employment SET status='ended' WHERE graduate_id=? AND status='working'", gid); }
function addEmployment(gid, { employerId, employerName, position, salary, date, contractNo, source, confirmed }) {
  let emp = employerId ? one('SELECT * FROM employers WHERE id=?', employerId) : null;
  const ename = str(employerName, 160);
  if (!emp && ename) emp = one('SELECT * FROM employers WHERE name=? COLLATE NOCASE', ename);
  if (!emp && !ename) bad('employer_required');
  endWork(gid);
  const id = uid('j');
  run('INSERT INTO employment (id, graduate_id, employer_id, employer_name, position, salary, start_date, contract_no, status, source, confirmed, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
    id, gid, emp?.id || null, emp?.name || ename, str(position, 120), int(salary, 0, 0, 1e8), dateStr(date) || today(), str(contractNo, 60), 'working', source, confirmed ? 1 : 0, nowIso());
  run("UPDATE graduates SET status='employed' WHERE id=?", gid);
  return id;
}
function setGradStatus(gid, status) {
  status = oneOf(status, STATUSES, null); if (!status) bad('bad_status');
  if (status !== 'employed') endWork(gid);
  run('UPDATE graduates SET status=? WHERE id=?', status, gid);
}
function newVerifyCode() { let c; do { c = code(10); } while (one('SELECT 1 FROM graduates WHERE verify_code=?', c)); return c; }
function newJoinCode() { let c; do { c = code(6); } while (one('SELECT 1 FROM groups WHERE join_code=?', c)); return c; }
function insertGraduate(groupId, f) {
  const id = uid('g');
  run('INSERT INTO graduates (id, name, group_id, gpa, status, city, email, phone, diploma_no, verify_code, skills, notes, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',
    id, str(f.name, 120), groupId, str(f.gpa, 10), oneOf(f.status, STATUSES, 'searching'), oneOf(f.city, CITIES, 'astana'), str(f.email, 160), str(f.phone, 40),
    str(f.diplomaNo, 60), newVerifyCode(), skillsArr(f.skills), str(f.notes, 2000), nowIso());
  return id;
}
function parseStudentLines(text) {
  return String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean).slice(0, 300).map(line => {
    const parts = line.split(/\t|;|\s+[—–-]\s+/).map(x => x.trim()).filter(Boolean);
    return { name: str(parts[0], 120), company: str(parts[1], 160), position: str(parts[2], 120) };
  }).filter(x => x.name);
}

// ---------------------------------------------------------------------------
// Upload validation (magic bytes)
// ---------------------------------------------------------------------------
function sniff(buf, name) {
  const ext = (name.split('.').pop() || '').toLowerCase();
  if (buf.slice(0, 5).toString('latin1') === '%PDF-') return 'application/pdf';
  if (buf[0] === 0x89 && buf.slice(1, 4).toString('latin1') === 'PNG') return 'image/png';
  if (buf[0] === 0xFF && buf[1] === 0xD8 && buf[2] === 0xFF) return 'image/jpeg';
  if (buf.slice(0, 4).toString('latin1') === 'RIFF' && buf.slice(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  if (buf[0] === 0x50 && buf[1] === 0x4B && buf[2] === 0x03 && buf[3] === 0x04 && ext === 'docx') return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  if (buf.slice(0, 4).toString('hex') === 'd0cf11e0' && ext === 'doc') return 'application/msword';
  return null;
}
function safeFileName(n) { return str(n, 150).replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_') || 'file'; }

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------
const routes = [];
const route = (method, pattern, handler, opts = {}) => routes.push({ method, re: new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), handler, opts });

route('GET', '/api/status', ctx => ({ authed: !!ctx.user, needsSetup: !one('SELECT 1 FROM users LIMIT 1'), demo: getSetting('demo') === '1', university: getSetting('university', '') }));
route('GET', '/api/public/groups', () => all('SELECT id, code, spec, year FROM groups ORDER BY year DESC, code'));
route('GET', '/api/public/verify/:code', ctx => {
  limit('verify:' + ctx.ip, 60, 60e3);
  const g = one('SELECT g.*, gr.code, gr.spec, gr.year, gr.graduated FROM graduates g JOIN groups gr ON gr.id=g.group_id WHERE g.verify_code=?', str(ctx.params.code, 20).toUpperCase());
  if (!g) notFound();
  const dip = one("SELECT verified FROM documents WHERE graduate_id=? AND kind='diploma' ORDER BY verified DESC LIMIT 1", g.id);
  return { name: g.name, group: g.code, spec: g.spec, year: g.year, graduated: !!g.graduated, diplomaNo: g.diploma_no, diplomaOnFile: !!dip, diplomaVerified: !!dip?.verified, university: getSetting('university', '') };
});

route('POST', '/api/setup', async ctx => {
  limit('setup:' + ctx.ip, 10, 15 * 60e3);
  if (one('SELECT 1 FROM users LIMIT 1')) forbid();
  const b = ctx.body; checkPasswordStrength(b.password);
  const id = uid('u');
  run('INSERT INTO users (id, email, pass_hash, name, role, status, created_at) VALUES (?,?,?,?,?,?,?)', id, emailStr(b.email), await hashPassword(b.password), str(b.name, 120) || 'Admin', 'admin', 'active', nowIso());
  if (b.university) setSetting('university', str(b.university, 160));
  audit(id, 'setup', 'admin created');
  createSession(ctx.req, ctx.res, id); bump();
  return { ok: true };
});

route('POST', '/api/auth/login', async ctx => {
  const email = str(ctx.body.email, 160).toLowerCase();
  limit('login:' + ctx.ip, 30, 15 * 60e3); limit('login:' + email, 10, 15 * 60e3);
  const u = one('SELECT * FROM users WHERE email=?', email);
  const ok = u ? await checkPassword(ctx.body.password, u.pass_hash) : (await scrypt('x', 'y', 64), false);
  if (!ok) throw new HttpError(401, 'bad_credentials');
  if (u.status === 'blocked') throw new HttpError(403, 'blocked');
  createSession(ctx.req, ctx.res, u.id);
  audit(u.id, 'login');
  return { ok: true };
});
route('POST', '/api/auth/logout', ctx => {
  const tok = parseCookies(ctx.req).sid;
  if (tok) run('DELETE FROM sessions WHERE token_hash=?', sha256(tok));
  setSessionCookie(ctx.req, ctx.res, '', 0);
  return { ok: true };
});
route('POST', '/api/auth/register', async ctx => {
  limit('register:' + ctx.ip, 10, 60 * 60e3);
  const b = ctx.body; checkPasswordStrength(b.password);
  const email = emailStr(b.email);
  if (one('SELECT 1 FROM users WHERE email=?', email)) throw new HttpError(409, 'email_taken');
  const name = str(b.name, 120); if (name.length < 3) bad('name_required');
  const hash = await hashPassword(b.password);
  const id = uid('u');
  if (b.role === 'employer') {
    const company = str(b.company, 160); if (company.length < 2) bad('company_required');
    tx(() => {
      const eid = uid('e');
      run('INSERT INTO employers (id, name, contact, phone, email, city, sector, approved, created_at) VALUES (?,?,?,?,?,?,?,0,?)', eid, company, name, str(b.phone, 40), email, oneOf(b.city, CITIES, 'astana'), str(b.sector, 80), nowIso());
      run('INSERT INTO users (id, email, pass_hash, name, role, status, employer_id, lang, created_at) VALUES (?,?,?,?,?,?,?,?,?)', id, email, hash, name, 'employer', 'pending', eid, oneOf(b.lang, ['kk', 'ru', 'en'], 'kk'), nowIso());
    });
    staffUserIds().forEach(sid => notify(sid, 'Жаңа жұмыс беруші тіркелді', `${company} — ${name}. Растауды күтеді.`, { section: 'users' }));
    audit(id, 'register', 'employer ' + company);
  } else {
    const jc = str(b.joinCode, 10).toUpperCase();
    let group = jc ? one('SELECT * FROM groups WHERE join_code=?', jc) : null;
    if (jc && !group) bad('bad_join_code');
    if (!group) group = one('SELECT * FROM groups WHERE id=?', str(b.groupId, 40));
    if (!group) bad('group_required');
    const active = !!jc;
    tx(() => {
      const free = all('SELECT g.id, g.name FROM graduates g WHERE g.group_id=? AND NOT EXISTS (SELECT 1 FROM users u WHERE u.graduate_id=g.id)', group.id);
      let gid = free.find(g => normName(g.name) === normName(name))?.id;
      if (!gid) gid = insertGraduate(group.id, { name, email, status: 'searching' });
      else run('UPDATE graduates SET email=? WHERE id=? AND (email IS NULL OR email=\'\')', email, gid);
      run('INSERT INTO users (id, email, pass_hash, name, role, status, graduate_id, lang, created_at) VALUES (?,?,?,?,?,?,?,?,?)', id, email, hash, name, 'graduate', active ? 'active' : 'pending', gid, oneOf(b.lang, ['kk', 'ru', 'en'], 'kk'), nowIso());
    });
    if (!active) staffUserIds().forEach(sid => notify(sid, 'Түлек тіркелді', `${name} (${group.code}) растауды күтеді.`, { section: 'users' }));
    audit(id, 'register', 'graduate ' + group.code + (active ? ' (join code)' : ' (pending)'));
  }
  createSession(ctx.req, ctx.res, id); bump();
  return { ok: true };
});

route('GET', '/api/me', ctx => mapUser(requireUser(ctx, { allowPending: true })));
route('PATCH', '/api/me', ctx => {
  const u = requireUser(ctx, { allowPending: true });
  const name = str(ctx.body.name, 120);
  run('UPDATE users SET name=COALESCE(?, name), lang=COALESCE(?, lang) WHERE id=?', name.length >= 2 ? name : null, ['kk', 'ru', 'en'].includes(ctx.body.lang) ? ctx.body.lang : null, u.id);
  bump(); return { ok: true };
});
route('POST', '/api/me/password', async ctx => {
  const u = requireUser(ctx, { allowPending: true });
  if (!(await checkPassword(ctx.body.current, u.pass_hash))) throw new HttpError(400, 'bad_current_password');
  checkPasswordStrength(ctx.body.password);
  run('UPDATE users SET pass_hash=? WHERE id=?', await hashPassword(ctx.body.password), u.id);
  const tok = parseCookies(ctx.req).sid;
  run('DELETE FROM sessions WHERE user_id=? AND token_hash<>?', u.id, sha256(tok || ''));
  audit(u.id, 'password_change');
  return { ok: true };
});
route('GET', '/api/bootstrap', ctx => bootstrap(requireUser(ctx, { allowPending: true })));
route('GET', '/api/ping', ctx => {
  const u = requireUser(ctx, { allowPending: true });
  return { v: version, notif: one('SELECT COUNT(*) c FROM notifications WHERE user_id=? AND is_read=0', u.id).c, msg: one('SELECT COUNT(*) c FROM messages WHERE to_user=? AND is_read=0', u.id).c };
});

// --- groups
route('POST', '/api/groups', ctx => {
  const u = requireStaff(ctx); const b = ctx.body;
  const codeV = str(b.code, 30).toUpperCase(); if (!codeV) bad('code_required');
  if (one('SELECT 1 FROM groups WHERE code=?', codeV)) throw new HttpError(409, 'group_exists');
  const spec = oneOf(b.spec, SPECS, null); if (!spec) bad('bad_spec');
  const year = int(b.year, new Date().getFullYear(), 1990, 2100);
  const graduated = !!b.graduated;
  const id = uid('gr');
  const lines = parseStudentLines(b.students);
  tx(() => {
    run('INSERT INTO groups (id, code, spec, year, curator, graduated, grad_date, join_code, created_at) VALUES (?,?,?,?,?,?,?,?,?)', id, codeV, spec, year, str(b.curator, 120), graduated, graduated ? today() : null, newJoinCode(), nowIso());
    lines.forEach(l => {
      const gid = insertGraduate(id, { name: l.name, status: l.company ? 'employed' : 'searching' });
      if (l.company) addEmployment(gid, { employerName: l.company, position: l.position, source: 'staff', confirmed: true });
    });
  });
  audit(u.id, 'group_create', `${codeV}: ${lines.length} students`); bump();
  return { id };
});
route('PATCH', '/api/groups/:id', ctx => {
  const u = requireStaff(ctx); const g = one('SELECT * FROM groups WHERE id=?', ctx.params.id) || notFound(); const b = ctx.body;
  const codeV = b.code !== undefined ? str(b.code, 30).toUpperCase() : g.code;
  if (codeV !== g.code && one('SELECT 1 FROM groups WHERE code=? AND id<>?', codeV, g.id)) throw new HttpError(409, 'group_exists');
  run('UPDATE groups SET code=?, spec=?, year=?, curator=? WHERE id=?', codeV, oneOf(b.spec, SPECS, g.spec), b.year !== undefined ? int(b.year, g.year, 1990, 2100) : g.year, b.curator !== undefined ? str(b.curator, 120) : g.curator, g.id);
  audit(u.id, 'group_update', codeV); bump(); return { ok: true };
});
route('POST', '/api/groups/:id/graduate', ctx => {
  const u = requireStaff(ctx); const g = one('SELECT * FROM groups WHERE id=?', ctx.params.id) || notFound();
  run('UPDATE groups SET graduated=1, grad_date=?, year=MIN(year, ?) WHERE id=?', today(), new Date().getFullYear(), g.id);
  const s = one("SELECT SUM(status IN ('employed','self')) yes, SUM(status IN ('searching','unemployed')) no FROM graduates WHERE group_id=?", g.id);
  all('SELECT id FROM users WHERE graduate_id IN (SELECT id FROM graduates WHERE group_id=?)', g.id).forEach(r => notify(r.id, 'Құттықтаймыз, оқуды аяқтадыңыз!', 'Жұмыс мәртебеңізді жаңартып отырыңыз.', { section: 'home' }));
  audit(u.id, 'group_graduated', g.code); bump();
  return { yes: s.yes || 0, no: s.no || 0 };
});
route('POST', '/api/groups/:id/join-code', ctx => { const u = requireStaff(ctx); const g = one('SELECT * FROM groups WHERE id=?', ctx.params.id) || notFound(); const c = newJoinCode(); run('UPDATE groups SET join_code=? WHERE id=?', c, g.id); audit(u.id, 'join_code_reset', g.code); bump(); return { joinCode: c }; });
route('DELETE', '/api/groups/:id', ctx => {
  const u = requireAdmin(ctx); const g = one('SELECT * FROM groups WHERE id=?', ctx.params.id) || notFound();
  if (one('SELECT 1 FROM users WHERE graduate_id IN (SELECT id FROM graduates WHERE group_id=?)', g.id)) throw new HttpError(409, 'group_has_accounts');
  removeGraduateFiles(all('SELECT id FROM graduates WHERE group_id=?', g.id).map(r => r.id));
  run('DELETE FROM groups WHERE id=?', g.id); audit(u.id, 'group_delete', g.code); bump(); return { ok: true };
});
function removeGraduateFiles(gids) { gids.forEach(gid => all('SELECT id FROM documents WHERE graduate_id=?', gid).forEach(d => fs.rm(path.join(UPLOAD_DIR, d.id), { force: true }, () => {}))); }

// --- graduates
route('POST', '/api/graduates', ctx => {
  const u = requireStaff(ctx); const b = ctx.body;
  const g = one('SELECT * FROM groups WHERE id=?', str(b.groupId, 40)) || bad('group_required');
  if (str(b.name).length < 3) bad('name_required');
  const id = tx(() => { const gid = insertGraduate(g.id, b); if (b.status === 'employed') run("UPDATE graduates SET status='searching' WHERE id=?", gid); return gid; });
  audit(u.id, 'graduate_create', b.name); bump(); return { id };
});
route('PATCH', '/api/graduates/:id', ctx => {
  const u = requireUser(ctx); const g = one('SELECT * FROM graduates WHERE id=?', ctx.params.id) || notFound(); const b = ctx.body;
  const self = u.role === 'graduate' && u.graduate_id === g.id;
  if (!isStaff(u) && !self) forbid();
  tx(() => {
    run('UPDATE graduates SET phone=?, city=?, skills=?, notes=?, email=? WHERE id=?',
      b.phone !== undefined ? str(b.phone, 40) : g.phone, b.city !== undefined ? oneOf(b.city, CITIES, g.city) : g.city,
      b.skills !== undefined ? skillsArr(b.skills) : g.skills, b.notes !== undefined ? str(b.notes, 2000) : g.notes, b.email !== undefined ? str(b.email, 160) : g.email, g.id);
    if (isStaff(u)) {
      run('UPDATE graduates SET name=?, gpa=?, diploma_no=?, group_id=? WHERE id=?', b.name !== undefined && str(b.name).length >= 3 ? str(b.name, 120) : g.name,
        b.gpa !== undefined ? str(b.gpa, 10) : g.gpa, b.diplomaNo !== undefined ? str(b.diplomaNo, 60) : g.diploma_no,
        b.groupId && one('SELECT 1 FROM groups WHERE id=?', b.groupId) ? b.groupId : g.group_id, g.id);
    }
    if (b.status !== undefined && b.status !== g.status) {
      if (b.status === 'employed') bad('use_employment');
      setGradStatus(g.id, b.status);
    }
  });
  audit(u.id, 'graduate_update', g.name); bump(); return { ok: true };
});
route('DELETE', '/api/graduates/:id', ctx => {
  const u = requireStaff(ctx); const g = one('SELECT * FROM graduates WHERE id=?', ctx.params.id) || notFound();
  if (one('SELECT 1 FROM users WHERE graduate_id=?', g.id)) throw new HttpError(409, 'graduate_has_account');
  removeGraduateFiles([g.id]); run('DELETE FROM graduates WHERE id=?', g.id); audit(u.id, 'graduate_delete', g.name); bump(); return { ok: true };
});
route('POST', '/api/graduates/:id/employment', ctx => {
  const u = requireUser(ctx); const g = one('SELECT * FROM graduates WHERE id=?', ctx.params.id) || notFound();
  const self = u.role === 'graduate' && u.graduate_id === g.id;
  if (!isStaff(u) && !self) forbid();
  const id = tx(() => addEmployment(g.id, { ...ctx.body, source: self ? 'self' : 'staff', confirmed: !self }));
  if (self) staffUserIds().forEach(sid => notify(sid, 'Түлек жұмыс тапқанын хабарлады', `${g.name}: ${str(ctx.body.employerName || '', 80)}. Растауды күтеді.`, { section: 'groups', entityType: 'group', entityId: g.group_id }));
  audit(u.id, 'employment_add', g.name); bump(); return { id };
});
route('POST', '/api/employment/:id/confirm', ctx => { const u = requireStaff(ctx); const j = one('SELECT * FROM employment WHERE id=?', ctx.params.id) || notFound(); run('UPDATE employment SET confirmed=1 WHERE id=?', j.id); audit(u.id, 'employment_confirm', j.id); bump(); return { ok: true }; });
route('DELETE', '/api/employment/:id', ctx => {
  const u = requireStaff(ctx); const j = one('SELECT * FROM employment WHERE id=?', ctx.params.id) || notFound();
  tx(() => { run('DELETE FROM employment WHERE id=?', j.id); if (j.status === 'working' && !one("SELECT 1 FROM employment WHERE graduate_id=? AND status='working'", j.graduate_id)) run("UPDATE graduates SET status='searching' WHERE id=? AND status='employed'", j.graduate_id); });
  audit(u.id, 'employment_delete', j.id); bump(); return { ok: true };
});

// --- employers
route('POST', '/api/employers', ctx => {
  const u = requireStaff(ctx); const b = ctx.body; const name = str(b.name, 160); if (name.length < 2) bad('company_required');
  const id = uid('e');
  run('INSERT INTO employers (id, name, contact, phone, email, city, sector, approved, created_at) VALUES (?,?,?,?,?,?,?,1,?)', id, name, str(b.contact, 120), str(b.phone, 40), str(b.email, 160), oneOf(b.city, CITIES, 'astana'), str(b.sector, 80), nowIso());
  audit(u.id, 'employer_create', name); bump(); return { id };
});
route('PATCH', '/api/employers/:id', ctx => {
  const u = requireUser(ctx); const e = one('SELECT * FROM employers WHERE id=?', ctx.params.id) || notFound(); const b = ctx.body;
  if (!isStaff(u) && !(u.role === 'employer' && u.employer_id === e.id)) forbid();
  run('UPDATE employers SET name=?, contact=?, phone=?, email=?, city=?, sector=? WHERE id=?',
    b.name !== undefined && str(b.name).length >= 2 ? str(b.name, 160) : e.name, b.contact !== undefined ? str(b.contact, 120) : e.contact, b.phone !== undefined ? str(b.phone, 40) : e.phone,
    b.email !== undefined ? str(b.email, 160) : e.email, b.city !== undefined ? oneOf(b.city, CITIES, e.city) : e.city, b.sector !== undefined ? str(b.sector, 80) : e.sector, e.id);
  audit(u.id, 'employer_update', e.name); bump(); return { ok: true };
});
route('DELETE', '/api/employers/:id', ctx => {
  const u = requireAdmin(ctx); const e = one('SELECT * FROM employers WHERE id=?', ctx.params.id) || notFound();
  if (one('SELECT 1 FROM users WHERE employer_id=?', e.id)) throw new HttpError(409, 'employer_has_account');
  run('DELETE FROM employers WHERE id=?', e.id); audit(u.id, 'employer_delete', e.name); bump(); return { ok: true };
});

// --- vacancies
function vacancyFields(b, old = {}) {
  const sf = b.salaryFrom !== undefined ? int(b.salaryFrom, 0, 0, 1e8) : old.salary_from || 0;
  const st = b.salaryTo !== undefined ? int(b.salaryTo, 0, 0, 1e8) : old.salary_to || 0;
  return [
    b.name !== undefined ? str(b.name, 140) : old.title, b.description !== undefined ? str(b.description, 5000) : old.description || '',
    b.requirements !== undefined ? str(b.requirements, 3000) : old.requirements || '', b.city !== undefined ? oneOf(b.city, CITIES, 'astana') : old.city,
    b.format !== undefined ? oneOf(b.format, FORMATS, 'office') : old.format, sf, Math.max(sf, st),
    b.deadline !== undefined ? dateStr(b.deadline) : old.deadline, b.status !== undefined ? oneOf(b.status, ['active', 'closed'], 'active') : old.status || 'active'
  ];
}
route('POST', '/api/vacancies', ctx => {
  const u = requireUser(ctx); const b = ctx.body;
  let employerId = b.employerId;
  if (u.role === 'employer') { employerId = u.employer_id; if (!one('SELECT approved FROM employers WHERE id=?', employerId)?.approved) throw new HttpError(403, 'employer_not_approved'); }
  else if (!isStaff(u)) forbid();
  if (!one('SELECT 1 FROM employers WHERE id=?', employerId)) bad('employer_required');
  if (str(b.name).length < 2) bad('title_required');
  const id = uid('v');
  const f = vacancyFields(b);
  run('INSERT INTO vacancies (id, employer_id, title, description, requirements, city, format, salary_from, salary_to, deadline, status, posted) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)', id, employerId, ...f, today());
  audit(u.id, 'vacancy_create', f[0]); bump(); return { id };
});
route('PATCH', '/api/vacancies/:id', ctx => {
  const u = requireUser(ctx); const v = one('SELECT * FROM vacancies WHERE id=?', ctx.params.id) || notFound();
  if (!isStaff(u) && !employerOwnsVacancy(u, v.id)) forbid();
  const f = vacancyFields(ctx.body, v);
  run('UPDATE vacancies SET title=?, description=?, requirements=?, city=?, format=?, salary_from=?, salary_to=?, deadline=?, status=? WHERE id=?', ...f, v.id);
  audit(u.id, 'vacancy_update', v.title); bump(); return { ok: true };
});
route('DELETE', '/api/vacancies/:id', ctx => {
  const u = requireUser(ctx); const v = one('SELECT * FROM vacancies WHERE id=?', ctx.params.id) || notFound();
  if (!isStaff(u) && !employerOwnsVacancy(u, v.id)) forbid();
  if (one('SELECT 1 FROM applications WHERE vacancy_id=?', v.id)) { run("UPDATE vacancies SET status='closed' WHERE id=?", v.id); audit(u.id, 'vacancy_close', v.title); bump(); return { closed: true }; }
  run('DELETE FROM vacancies WHERE id=?', v.id); audit(u.id, 'vacancy_delete', v.title); bump(); return { ok: true };
});

// --- applications
route('POST', '/api/applications', ctx => {
  const u = requireUser(ctx); const b = ctx.body;
  let gid = u.role === 'graduate' ? u.graduate_id : isStaff(u) ? str(b.graduateId, 40) : forbid();
  const g = one('SELECT * FROM graduates WHERE id=?', gid) || notFound();
  const v = one("SELECT v.*, e.name AS ename FROM vacancies v JOIN employers e ON e.id=v.employer_id WHERE v.id=? AND v.status='active'", str(b.vacancyId, 40)) || bad('vacancy_closed');
  if (one("SELECT 1 FROM applications WHERE graduate_id=? AND vacancy_id=? AND stage NOT IN ('rejected','withdrawn')", g.id, v.id)) throw new HttpError(409, 'already_applied');
  const docIds = (Array.isArray(b.docIds) ? b.docIds : []).map(x => str(x, 40)).slice(0, 30);
  const docs = docIds.length ? all(`SELECT * FROM documents WHERE id IN (${inList(docIds)}) AND graduate_id=?`, ...docIds, g.id) : [];
  if (!docs.some(d => d.kind === 'diploma')) bad('diploma_required');
  const id = uid('ap');
  tx(() => {
    run('INSERT INTO applications (id, graduate_id, vacancy_id, stage, letter, created_at, updated_at) VALUES (?,?,?,?,?,?,?)', id, g.id, v.id, 'applied', str(b.letter, 3000), nowIso(), nowIso());
    docs.forEach(d => run('INSERT INTO application_docs (application_id, document_id) VALUES (?,?)', id, d.id));
  });
  employerUserIds(v.employer_id).forEach(eu => notify(eu, 'Жаңа өтінім', `${g.name} — ${v.title}, ${docs.length} құжат`, { section: 'applications' }));
  audit(u.id, 'application_create', `${g.name} → ${v.title}`); bump(); return { id };
});
route('PATCH', '/api/applications/:id', ctx => {
  const u = requireUser(ctx); const a = one('SELECT * FROM applications WHERE id=?', ctx.params.id) || notFound();
  const v = one('SELECT v.*, e.name AS ename FROM vacancies v JOIN employers e ON e.id=v.employer_id WHERE v.id=?', a.vacancy_id);
  const stage = oneOf(ctx.body.stage, STAGES, null); if (!stage) bad('bad_stage');
  const self = u.role === 'graduate' && u.graduate_id === a.graduate_id;
  if (self) { if (stage !== 'withdrawn' || ['hired', 'rejected'].includes(a.stage)) forbid(); }
  else if (!isStaff(u) && !employerOwnsVacancy(u, v.id)) forbid();
  if (['hired', 'rejected', 'withdrawn'].includes(a.stage)) bad('application_closed');
  const g = one('SELECT * FROM graduates WHERE id=?', a.graduate_id);
  tx(() => {
    run('UPDATE applications SET stage=?, updated_at=? WHERE id=?', stage, nowIso(), a.id);
    if (stage === 'hired') addEmployment(g.id, { employerId: v.employer_id, position: v.title, salary: v.salary_from, source: 'hired', confirmed: true });
  });
  const label = { applied: 'Өтінім берілді', interview: 'Сұхбатқа шақырылдыңыз', offer: 'Сізге оффер жасалды', hired: 'Сіз жұмысқа қабылдандыңыз!', rejected: 'Өтінім қабылданбады', withdrawn: 'Өтінім кері қайтарылды' }[stage];
  if (!self) notify(graduateUserId(g.id), label, `${v.title} — ${v.ename}`, { section: 'applications' });
  else employerUserIds(v.employer_id).forEach(eu => notify(eu, 'Үміткер өтінімін кері қайтарды', `${g.name} — ${v.title}`, { section: 'applications' }));
  audit(u.id, 'application_stage', `${g.name} → ${stage}`); bump(); return { ok: true };
});

// --- documents
route('POST', '/api/documents', async ctx => {
  const u = requireUser(ctx);
  let gid = u.role === 'graduate' ? u.graduate_id : isStaff(u) ? str(ctx.req.headers['x-owner'], 40) : forbid();
  if (!one('SELECT 1 FROM graduates WHERE id=?', gid)) notFound();
  if (one('SELECT COUNT(*) c FROM documents WHERE graduate_id=?', gid).c >= 40) bad('too_many_documents');
  limit('upload:' + u.id, 60, 60 * 60e3);
  let name; try { name = safeFileName(decodeURIComponent(String(ctx.req.headers['x-file-name'] || 'file'))); } catch { name = 'file'; }
  const buf = ctx.raw;
  if (!buf || !buf.length) bad('empty_file');
  const mime = sniff(buf, name); if (!mime) throw new HttpError(415, 'unsupported_file');
  const kind = oneOf(String(ctx.req.headers['x-doc-kind'] || ''), DOC_KINDS, 'certificate');
  const id = uid('d');
  await fs.promises.writeFile(path.join(UPLOAD_DIR, id), buf, { flag: 'wx' });
  run('INSERT INTO documents (id, graduate_id, kind, name, size, mime, verified, uploaded_by, created_at) VALUES (?,?,?,?,?,?,0,?,?)', id, gid, kind, name, buf.length, mime, u.id, nowIso());
  audit(u.id, 'document_upload', name); bump();
  return { id };
}, { raw: true });
route('GET', '/api/documents/:id/file', ctx => {
  const u = requireUser(ctx); const d = one('SELECT * FROM documents WHERE id=?', ctx.params.id) || notFound();
  if (!canSeeDoc(u, d)) forbid();
  const p = path.join(UPLOAD_DIR, d.id);
  if (!fs.existsSync(p)) notFound();
  const inline = !ctx.query.get('download') && (d.mime === 'application/pdf' || d.mime.startsWith('image/'));
  ctx.res.writeHead(200, {
    'Content-Type': d.mime, 'Content-Length': d.size, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, max-age=300',
    'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${encodeURIComponent(d.name).replace(/['()]/g, escape)}"; filename*=UTF-8''${encodeURIComponent(d.name)}`
  });
  fs.createReadStream(p).pipe(ctx.res);
  return undefined;
});
route('PATCH', '/api/documents/:id', ctx => {
  const u = requireUser(ctx); const d = one('SELECT * FROM documents WHERE id=?', ctx.params.id) || notFound();
  const owner = u.role === 'graduate' && u.graduate_id === d.graduate_id;
  if (!isStaff(u) && !owner) forbid();
  run('UPDATE documents SET kind=?, verified=? WHERE id=?', ctx.body.kind !== undefined ? oneOf(ctx.body.kind, DOC_KINDS, d.kind) : d.kind,
    isStaff(u) && ctx.body.verified !== undefined ? !!ctx.body.verified : (owner && ctx.body.kind && ctx.body.kind !== d.kind ? 0 : d.verified), d.id);
  if (isStaff(u) && ctx.body.verified) notify(graduateUserId(d.graduate_id), 'Құжатыңыз расталды', d.name, { section: 'documents' });
  audit(u.id, 'document_update', d.name); bump(); return { ok: true };
});
route('DELETE', '/api/documents/:id', ctx => {
  const u = requireUser(ctx); const d = one('SELECT * FROM documents WHERE id=?', ctx.params.id) || notFound();
  if (!isStaff(u) && !(u.role === 'graduate' && u.graduate_id === d.graduate_id)) forbid();
  if (one('SELECT 1 FROM application_docs WHERE document_id=?', d.id)) throw new HttpError(409, 'document_attached');
  run('DELETE FROM documents WHERE id=?', d.id); fs.rm(path.join(UPLOAD_DIR, d.id), { force: true }, () => {});
  audit(u.id, 'document_delete', d.name); bump(); return { ok: true };
});

// --- messages & notifications
route('POST', '/api/messages', ctx => {
  const u = requireUser(ctx); const to = str(ctx.body.to, 40); const text = str(ctx.body.text, 4000);
  if (!text) bad('empty_message');
  if (!contactIds(u).includes(to)) forbid();
  limit('msg:' + u.id, 120, 60 * 60e3);
  run('INSERT INTO messages (id, from_user, to_user, text, is_read, created_at) VALUES (?,?,?,?,0,?)', uid('m'), u.id, to, text, nowIso());
  bump(); return { ok: true };
});
route('POST', '/api/messages/read', ctx => { const u = requireUser(ctx); run('UPDATE messages SET is_read=1 WHERE to_user=? AND from_user=?', u.id, str(ctx.body.with, 40)); return { ok: true }; });
route('POST', '/api/notifications/read', ctx => { const u = requireUser(ctx, { allowPending: true }); run('UPDATE notifications SET is_read=1 WHERE user_id=?', u.id); return { ok: true }; });

// --- events & mentors
route('POST', '/api/events', ctx => {
  const u = requireStaff(ctx); const b = ctx.body; const title = str(b.title, 160); if (!title) bad('title_required');
  const date = dateStr(b.date) || bad('date_required');
  run('INSERT INTO events (id, title, date, city, org, description, created_at) VALUES (?,?,?,?,?,?,?)', uid('ev'), title, date, oneOf(b.city, CITIES, 'astana'), str(b.org, 120), str(b.description, 1000), nowIso());
  audit(u.id, 'event_create', title); bump(); return { ok: true };
});
route('DELETE', '/api/events/:id', ctx => { const u = requireStaff(ctx); run('DELETE FROM events WHERE id=?', ctx.params.id); audit(u.id, 'event_delete', ctx.params.id); bump(); return { ok: true }; });
route('POST', '/api/events/:id/register', ctx => {
  const u = requireUser(ctx); const e = one('SELECT * FROM events WHERE id=?', ctx.params.id) || notFound();
  if (one('SELECT 1 FROM event_regs WHERE event_id=? AND user_id=?', e.id, u.id)) run('DELETE FROM event_regs WHERE event_id=? AND user_id=?', e.id, u.id);
  else run('INSERT INTO event_regs (event_id, user_id) VALUES (?,?)', e.id, u.id);
  bump(); return { ok: true };
});
route('POST', '/api/mentors', ctx => {
  const u = requireStaff(ctx); const b = ctx.body; const name = str(b.name, 120); if (name.length < 3) bad('name_required');
  run('INSERT INTO mentors (id, name, org, role, city, email, phone, skills, notes, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)', uid('m'), name, str(b.org, 120), str(b.role, 160), oneOf(b.city, CITIES, 'astana'), str(b.email, 160), str(b.phone, 40), skillsArr(b.skills), str(b.notes, 1000), nowIso());
  audit(u.id, 'mentor_create', name); bump(); return { ok: true };
});
route('DELETE', '/api/mentors/:id', ctx => { const u = requireStaff(ctx); run('DELETE FROM mentors WHERE id=?', ctx.params.id); audit(u.id, 'mentor_delete', ctx.params.id); bump(); return { ok: true }; });

// --- users (admin / head)
route('PATCH', '/api/users/:id', ctx => {
  const u = requireStaff(ctx); const t = one('SELECT * FROM users WHERE id=?', ctx.params.id) || notFound(); const b = ctx.body;
  if (t.id === u.id) bad('cannot_change_self');
  if (u.role === 'head' && !['graduate', 'employer'].includes(t.role)) forbid();
  const status = b.status !== undefined ? oneOf(b.status, ['active', 'pending', 'blocked'], t.status) : t.status;
  let roleV = t.role;
  if (b.role !== undefined && u.role === 'admin') {
    roleV = oneOf(b.role, ['admin', 'head', 'employer', 'graduate'], t.role);
    if ((roleV === 'graduate' && !t.graduate_id) || (roleV === 'employer' && !t.employer_id)) bad('role_needs_profile');
  }
  if (t.role === 'admin' && (roleV !== 'admin' || status !== 'active') && one("SELECT COUNT(*) c FROM users WHERE role='admin' AND status='active'").c <= 1) bad('last_admin');
  tx(() => {
    run('UPDATE users SET status=?, role=? WHERE id=?', status, roleV, t.id);
    if (status === 'active' && t.employer_id) run('UPDATE employers SET approved=1 WHERE id=?', t.employer_id);
    if (status === 'blocked') run('DELETE FROM sessions WHERE user_id=?', t.id);
  });
  if (t.status === 'pending' && status === 'active') notify(t.id, 'Аккаунтыңыз расталды', 'Енді жүйенің барлық мүмкіндігі қолжетімді.', { section: 'home' });
  audit(u.id, 'user_update', `${t.email}: ${status}/${roleV}`); bump(); return { ok: true };
});
route('POST', '/api/users/:id/reset-password', async ctx => {
  const u = requireAdmin(ctx); const t = one('SELECT * FROM users WHERE id=?', ctx.params.id) || notFound();
  const pw = code(10, 'abcdefghjkmnpqrstuvwxyz23456789');
  run('UPDATE users SET pass_hash=? WHERE id=?', await hashPassword(pw), t.id); run('DELETE FROM sessions WHERE user_id=?', t.id);
  audit(u.id, 'password_reset', t.email); return { password: pw };
});
route('POST', '/api/users', async ctx => {
  const u = requireAdmin(ctx); const b = ctx.body; checkPasswordStrength(b.password);
  const roleV = oneOf(b.role, ['admin', 'head'], null) || bad('bad_role');
  const email = emailStr(b.email); if (one('SELECT 1 FROM users WHERE email=?', email)) throw new HttpError(409, 'email_taken');
  const id = uid('u');
  run('INSERT INTO users (id, email, pass_hash, name, role, status, created_at) VALUES (?,?,?,?,?,?,?)', id, email, await hashPassword(b.password), str(b.name, 120) || email, roleV, 'active', nowIso());
  audit(u.id, 'user_create', `${email} (${roleV})`); bump(); return { id };
});

// --- settings & backup
route('PATCH', '/api/settings', ctx => {
  const u = requireAdmin(ctx);
  if (ctx.body.university !== undefined) setSetting('university', str(ctx.body.university, 160));
  if (ctx.body.year !== undefined) setSetting('year', str(ctx.body.year, 20));
  audit(u.id, 'settings_update'); bump(); return { ok: true };
});
route('GET', '/api/admin/backup', ctx => {
  const u = requireAdmin(ctx);
  const tmp = path.join(DATA_DIR, `backup-${Date.now()}.db`);
  db.exec(`VACUUM INTO '${tmp.replace(/'/g, "''")}'`);
  audit(u.id, 'backup');
  const stat = fs.statSync(tmp);
  ctx.res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': stat.size, 'Content-Disposition': `attachment; filename="career-plus-backup-${today()}.db"` });
  const s = fs.createReadStream(tmp); s.pipe(ctx.res); s.on('close', () => fs.rm(tmp, { force: true }, () => {}));
  return undefined;
});

// ---------------------------------------------------------------------------
// HTTP server
// ---------------------------------------------------------------------------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; frame-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";
function secHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
}
function sendJson(res, status, obj) { const s = JSON.stringify(obj); res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(s) }); res.end(s); }
function readBody(req, max) {
  return new Promise((resolve, reject) => {
    const len = Number(req.headers['content-length'] || 0);
    if (len > max) { reject(new HttpError(413, 'too_large')); req.resume(); return; }
    const chunks = []; let size = 0;
    req.on('data', c => { size += c.length; if (size > max) { reject(new HttpError(413, 'too_large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === '/' || rel.startsWith('/verify/') || !path.extname(rel)) rel = '/index.html';
  const file = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!file.startsWith(PUBLIC_DIR + path.sep)) { res.writeHead(403); return res.end(); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
    const ext = path.extname(file);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600', ...(ext === '.html' ? { 'Content-Security-Policy': CSP } : {}) });
    fs.createReadStream(file).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  secHeaders(res);
  const url = new URL(req.url, 'http://localhost');
  const pathname = url.pathname;
  if (!pathname.startsWith('/api/')) {
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
    return serveStatic(req, res, pathname);
  }
  try {
    if (req.method !== 'GET') {
      if (req.headers['x-requested-with'] !== 'fetch') throw new HttpError(403, 'csrf');
      const origin = req.headers.origin;
      if (origin) { try { if (new URL(origin).host !== req.headers.host) throw 0; } catch { throw new HttpError(403, 'csrf'); } }
    }
    let match = null, r = null;
    for (const rt of routes) { if (rt.method !== req.method) continue; const m = rt.re.exec(pathname); if (m) { match = m; r = rt; break; } }
    if (!r) throw new HttpError(404, 'not_found');
    const ctx = { req, res, url, query: url.searchParams, params: match.groups || {}, ip: req.socket.remoteAddress || '', user: sessionUser(req), body: {} };
    if (req.method !== 'GET') {
      if (r.opts.raw) ctx.raw = await readBody(req, MAX_UPLOAD);
      else { const buf = await readBody(req, MAX_JSON); if (buf.length) { try { ctx.body = JSON.parse(buf.toString('utf8')); } catch { throw new HttpError(400, 'bad_json'); } } if (!ctx.body || typeof ctx.body !== 'object') ctx.body = {}; }
    }
    const out = await r.handler(ctx);
    if (out !== undefined && !res.headersSent) sendJson(res, 200, out);
  } catch (e) {
    if (!(e instanceof HttpError)) console.error(new Date().toISOString(), req.method, pathname, e);
    if (!res.headersSent) sendJson(res, e.status || 500, { error: e.code || 'server_error' });
    else res.end();
  }
});

// ---------------------------------------------------------------------------
// Demo data
// ---------------------------------------------------------------------------
const TRANSLIT = { 'а': 'a', 'ә': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'ғ': 'g', 'д': 'd', 'е': 'e', 'ё': 'yo', 'ж': 'zh', 'з': 'z', 'и': 'i', 'й': 'y', 'к': 'k', 'қ': 'q', 'л': 'l', 'м': 'm', 'н': 'n', 'ң': 'n', 'о': 'o', 'ө': 'o', 'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u', 'ұ': 'u', 'ү': 'u', 'ф': 'f', 'х': 'kh', 'һ': 'h', 'ц': 'ts', 'ч': 'ch', 'ш': 'sh', 'щ': 'sh', 'ъ': '', 'ы': 'y', 'і': 'i', 'ь': '', 'э': 'e', 'ю': 'yu', 'я': 'ya' };
const translit = s => String(s).split('').map(c => { const l = c.toLowerCase(); const t = TRANSLIT[l]; if (t === undefined) return c; return c === l ? t : t.charAt(0).toUpperCase() + t.slice(1); }).join('');
function makePdf(lines) {
  const esc = s => translit(s).replace(/[^\x20-\x7e]/g, '?').replace(/([\\()])/g, '\\$1');
  const body = ['BT', '/F1 26 Tf', '72 720 Td', `(${esc(lines[0])}) Tj`, '/F1 14 Tf', ...lines.slice(1).flatMap(l => ['0 -28 Td', `(${esc(l)}) Tj`]), 'ET'].join('\n');
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', `<< /Length ${Buffer.byteLength(body)} >>\nstream\n${body}\nendstream`];
  let out = '%PDF-1.4\n'; const offs = [];
  objs.forEach((o, i) => { offs.push(Buffer.byteLength(out)); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = Buffer.byteLength(out);
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

async function seedDemo() {
  if (one('SELECT 1 FROM users LIMIT 1') || one('SELECT 1 FROM groups LIMIT 1')) return false;
  const pw = await hashPassword('demo12345');
  const T = nowIso();
  tx(() => {
    setSetting('university', 'Astana IT University'); setSetting('year', '2025–2026'); setSetting('demo', '1');
    const empNames = ['Kaspi.kz', 'Astana Hub', 'Kolesa Group', 'Freedom Tech', 'Kazakhtelecom', 'BI Group', 'BTS Digital', 'Air Astana', 'Halyk Tech', 'Qazaq Systems', 'Choco Family', 'KPMG KZ'];
    const sectors = ['FinTech', 'IT / GovTech', 'Telecom', 'Enterprise'];
    const hr = ['Айгүл Нұрланова', 'Дмитрий Ким', 'Сәуле Омарова', 'Ерлан Серіков', 'Мәдина Бекова'];
    const emps = empNames.map((n, i) => { const id = 'e' + i; run('INSERT INTO employers (id, name, contact, phone, email, city, sector, approved, created_at) VALUES (?,?,?,?,?,?,?,1,?)', id, n, hr[i % 5], '+7 701 ' + (210 + i * 11) + ' 45 ' + (10 + i), 'hr@' + n.toLowerCase().replace(/[^a-z]/g, '') + '.demo', CITIES[i % 7], sectors[i % 4], T); return { id, name: n }; });
    const posBySpec = { se: ['Frontend Engineer', 'Backend Developer', 'DevOps Engineer', 'QA Automation'], is: ['System Analyst', 'Data Analyst', 'Business Analyst'], cs: ['Backend Developer', 'Network Engineer', 'DevOps Engineer'], cyb: ['Cybersecurity Specialist', 'Network Engineer'], econ: ['Economist', 'Financial Analyst'], mgmt: ['Product Manager', 'HR Business Partner'] };
    const base = { se: 460000, is: 420000, cs: 440000, cyb: 480000, econ: 360000, mgmt: 380000 };
    const groups = [['SE-2201', 'se', 2026, 'Жанар Байжанова', 1, '2026-06-20'], ['IS-2201', 'is', 2026, 'Ғалым Тоқтаров', 1, '2026-06-20'], ['CYB-2201', 'cyb', 2026, 'Ләззат Мұхамеджанова', 1, '2026-06-21'], ['CS-2101', 'cs', 2025, 'Серік Әбенов', 1, '2025-06-19'], ['EC-2101', 'econ', 2025, 'Гүлмира Сапарова', 1, '2025-06-19'], ['SE-2301', 'se', 2027, 'Жанар Байжанова', 0, null]];
    const patterns = [
      ['employed', 'employed', 'employed', 'self', 'employed', 'searching', 'employed', 'studying', 'employed', 'employed'],
      ['employed', 'searching', 'employed', 'employed', 'studying', 'employed', 'unemployed', 'employed', 'employed', 'army'],
      ['employed', 'employed', 'self', 'employed', 'employed', 'employed', 'employed', 'searching', 'employed', 'employed'],
      ['employed', 'employed', 'searching', 'employed', 'maternity', 'employed', 'studying', 'employed', 'unemployed', 'employed'],
      ['employed', 'searching', 'unemployed', 'employed', 'studying', 'employed', 'searching', 'employed', 'self', 'army'],
      ['employed', 'searching', 'employed', 'studying', 'employed', 'searching', 'employed', 'searching', 'employed', 'searching']];
    const male = ['Айдос', 'Нұрлан', 'Ержан', 'Арман', 'Данияр', 'Әлихан', 'Бекзат', 'Темірлан', 'Ерасыл', 'Санжар', 'Нұрсұлтан', 'Дәулет'];
    const female = ['Әлия', 'Диана', 'Мәдина', 'Айгерім', 'Аружан', 'Жансая', 'Томирис', 'Дана', 'Ақбота', 'Камила', 'Інжу', 'Аяулым'];
    const sur = ['Ахметов', 'Серіков', 'Қасымов', 'Омаров', 'Жұмабаев', 'Тілеубаев', 'Нұртаев', 'Садықов', 'Иманбаев', 'Бекенов', 'Сәрсенбаев', 'Мұратов', 'Есенов', 'Қалиев', 'Төлегенов'];
    const skills = { se: ['TypeScript', 'React', 'Node.js', 'Git'], is: ['SQL', 'Python', 'REST API', 'Power BI'], cs: ['C++', 'Linux', 'Docker'], cyb: ['SIEM', 'Pentest', 'ISO 27001'], econ: ['Power BI', 'Excel'], mgmt: ['Agile', 'Jira'] };
    const certs = ['IELTS 6.5', 'Cisco CCNA', 'Google Data Analytics', 'Astana Hub Tech Garden', 'Olimpiada II oryn'];
    let n = 0; const grads = [];
    groups.forEach((g, gi) => {
      const gid = 'gr' + (gi + 1);
      run('INSERT INTO groups (id, code, spec, year, curator, graduated, grad_date, join_code, created_at) VALUES (?,?,?,?,?,?,?,?,?)', gid, g[0], g[1], g[2], g[3], g[4], g[5], gi === 0 ? 'SE2201' : newJoinCode(), T);
      for (let k = 0; k < 10; k++) {
        const i = n++; const f = k % 2 === 1;
        let name = (f ? female[(k + gi * 3) % 12] : male[(k + gi * 5) % 12]) + ' ' + sur[(k * 3 + gi * 2) % 15] + (f ? 'а' : '');
        if (i === 0) name = 'Айдос Ахметов'; if (i === 1) name = 'Әлия Омарова';
        const id = 'g' + i; const st = patterns[gi][k];
        run('INSERT INTO graduates (id, name, group_id, gpa, status, city, email, phone, diploma_no, verify_code, skills, notes, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',
          id, name, gid, (2.9 + ((k * 7 + gi * 3) % 11) * 0.1).toFixed(2), st === 'employed' ? 'searching' : st, CITIES[(k + gi) % 7], 'student' + (i + 1) + '@demo.kz', '+7 707 ' + (300 + i) + ' 22 ' + (10 + i % 80),
          g[4] ? 'KZ-BD-' + g[2] + '-' + (10400 + i) : '', i === 0 ? 'DEMO000001' : newVerifyCode(), JSON.stringify(skills[g[1]]), k % 3 === 0 ? 'Хакатон жүлдегері.' : '', T);
        if (st === 'employed') { const e = emps[(i * 7) % emps.length]; const pp = posBySpec[g[1]]; addEmployment(id, { employerId: e.id, position: pp[k % pp.length], salary: base[g[1]] + ((k * 5 + gi * 2) % 7) * 30000, date: g[2] + '-0' + (6 + k % 4) + '-1' + (k % 9), contractNo: 'ENBEK-' + g[2] + '-' + (8800 + i), source: 'staff', confirmed: true }); }
        grads.push({ id, name, g, i });
      }
    });
    // one self-reported, unconfirmed job (shows the confirmation queue)
    run("UPDATE employment SET source='self', confirmed=0 WHERE graduate_id='g54'");
    const vacTitles = ['Frontend Engineer', 'Backend Developer', 'System Analyst', 'QA Automation', 'Cybersecurity Specialist', 'Business Analyst', 'Product Manager', 'Economist', 'DevOps Engineer', 'Data Analyst', 'UI/UX Designer', 'Network Engineer'];
    const desc = 'Біз жас мамандарды командаға шақырамыз. Тәлімгер бекітіледі, алғашқы 3 айда оқыту бағдарламасы бар.';
    for (let i = 0; i < 18; i++) run('INSERT INTO vacancies (id, employer_id, title, description, requirements, city, format, salary_from, salary_to, deadline, status, posted) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
      'v' + i, emps[i % 12].id, vacTitles[i % 12], desc, 'Бакалавр дипломы; командада жұмыс істей білу; ағылшын тілі B1 деңгейінен жоғары.', CITIES[i % 7], FORMATS[i % 3], 350000 + (i % 6) * 50000, 580000 + (i % 6) * 60000, '2027-01-' + String(10 + i).padStart(2, '0'), i % 9 === 8 ? 'closed' : 'active', '2026-11-' + String(10 + (i % 18)).padStart(2, '0'));
    // documents with real (small) PDF files
    grads.slice(0, 14).forEach(({ id, name, g }, i) => {
      const put = (kind, fname, lines, verified) => { const did = ({ diploma: 'dd', certificate: 'dc', cv: 'dv' })[kind] + i; const buf = makePdf(lines); fs.writeFileSync(path.join(UPLOAD_DIR, did), buf); run('INSERT INTO documents (id, graduate_id, kind, name, size, mime, verified, uploaded_by, created_at) VALUES (?,?,?,?,?,?,?,?,?)', did, id, kind, fname, buf.length, 'application/pdf', verified, null, '2026-0' + (7 + i % 3) + '-1' + (i % 9) + 'T10:00:00.000Z'); };
      if (g[4]) put('diploma', 'Диплом ' + 'KZ-BD-' + g[2] + '-' + (10400 + i) + '.pdf', ['DEMO - Bachelor diploma', 'Astana IT University', name, 'Group ' + g[0], 'No. KZ-BD-' + g[2] + '-' + (10400 + i)], i % 3 !== 2);
      put('certificate', certs[i % 5] + ' сертификаты.pdf', ['DEMO - Certificate', certs[i % 5], name], i % 2 === 0);
      if (i % 2 === 0) put('cv', 'CV — ' + name + '.pdf', ['DEMO - Curriculum vitae', name, 'Group ' + g[0]], 0);
    });
    const docsOf = gid => all('SELECT id FROM documents WHERE graduate_id=?', gid).map(r => r.id);
    [['ap1', 'g1', 'v0', 'applied', 'Ақпараттық жүйелер саласында тәжірибем бар.'], ['ap2', 'g5', 'v12', 'interview', 'Backend бағытында дипломдық жоба жасадым.'], ['ap3', 'g7', 'v2', 'offer', ''], ['ap4', 'g12', 'v0', 'interview', 'SQL және Python бойынша сертификаттарым бар.'], ['ap5', 'g3', 'v4', 'applied', '']]
      .forEach(([id, g, v, st, l], i) => { run('INSERT INTO applications (id, graduate_id, vacancy_id, stage, letter, created_at, updated_at) VALUES (?,?,?,?,?,?,?)', id, g, v, st, l, '2026-12-0' + (1 + i) + 'T09:00:00.000Z', T); docsOf(g).forEach(d => run('INSERT INTO application_docs VALUES (?,?)', id, d)); });
    [['ev1', 'Astana Hub цифрлық бос жұмыс орындары жәрмеңкесі', '2026-12-12', 'astana', 'Astana Hub', '50-ден астам IT компаниямен тікелей сұхбат.'], ['ev2', 'FinTech және AI мансап күні', '2026-12-19', 'almaty', 'FinTech Almaty', 'Код-ревью және жылдам оффер.'], ['ev3', 'Өңірлік мансап форумы', '2026-12-26', 'shymkent', 'Мансап орталығы', 'Өңірлік жұмыс орындары.']]
      .forEach(e => run('INSERT INTO events (id, title, date, city, org, description, created_at) VALUES (?,?,?,?,?,?,?)', ...e, T));
    [['Жанат Сейітқали', 'Astana Hub', 'IT-мансап бойынша ментор', 'astana', '["Startups","Product"]'], ['Ақмарал Қуанышева', 'Kaspi.kz', 'Senior Backend Engineer', 'almaty', '["Java","System design"]'], ['Руслан Ибраев', 'KPMG KZ', 'Қаржылық талдау менторы', 'astana', '["Finance","Excel"]']]
      .forEach(m => run('INSERT INTO mentors (id, name, org, role, city, email, phone, skills, notes, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)', uid('m'), m[0], m[1], m[2], m[3], '', '', m[4], 'Демо ментор.', T));
    const users = [['admin@demo.kz', 'Жүйе әкімшісі', 'admin', null, null], ['kafedra@demo.kz', 'Проф. С. Мұқанов', 'head', null, null], ['hr@kaspi.demo', 'Айгүл Нұрланова', 'employer', null, 'e0'], ['student@demo.kz', 'Айдос Ахметов', 'graduate', 'g0', null], ['aliya@demo.kz', 'Әлия Омарова', 'graduate', 'g1', null]];
    users.forEach(([email, name, role, gid, eid]) => run('INSERT INTO users (id, email, pass_hash, name, role, status, graduate_id, employer_id, lang, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)', 'u_' + role + (gid || ''), email, pw, name, role, 'active', gid, eid, 'kk', T));
    run('INSERT INTO users (id, email, pass_hash, name, role, status, employer_id, lang, created_at) VALUES (?,?,?,?,?,?,?,?,?)', 'u_pending_emp', 'hr@newco.demo', pw, 'Марат Жақыпов', 'employer', 'pending', (() => { run('INSERT INTO employers (id, name, contact, phone, email, city, sector, approved, created_at) VALUES (?,?,?,?,?,?,?,0,?)', 'e_new', 'Steppe Robotics', 'Марат Жақыпов', '+7 702 555 11 22', 'hr@newco.demo', 'karaganda', 'Robotics', T); return 'e_new'; })(), 'kk', T);
    run('INSERT INTO messages (id, from_user, to_user, text, is_read, created_at) VALUES (?,?,?,?,0,?)', uid('m'), 'u_graduateg1', 'u_head', 'Сәлеметсіз бе! Kaspi.kz вакансиясына дипломым мен сертификаттарымды тіркеп өтінім бердім.', T);
    run('INSERT INTO messages (id, from_user, to_user, text, is_read, created_at) VALUES (?,?,?,?,0,?)', uid('m'), 'u_employer', 'u_graduateg1', 'Сәлеметсіз бе, Әлия! Өтініміңізді алдық, жақында хабарласамыз.', T);
    notify('u_head', 'SE-2301 тобы бітіруге дайын', 'Топ есебін ашып, «Оқуды аяқтады» деп белгілеңіз', { section: 'groups', entityType: 'group', entityId: 'gr6' });
    notify('u_employer', 'Жаңа өтінім', 'Әлия Омарова — Frontend Engineer, 3 құжат', { section: 'applications' });
    audit(null, 'demo_seed');
  });
  return true;
}

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------
(async () => {
  if (DEMO && await seedDemo()) console.log('Демо-деректер жүктелді. Кіру: kafedra@demo.kz / demo12345 (басқалары README-де)');
  if (!one('SELECT 1 FROM users LIMIT 1') && process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    checkPasswordStrength(process.env.ADMIN_PASSWORD);
    run('INSERT INTO users (id, email, pass_hash, name, role, status, created_at) VALUES (?,?,?,?,?,?,?)', uid('u'), emailStr(process.env.ADMIN_EMAIL), await hashPassword(process.env.ADMIN_PASSWORD), 'Әкімші', 'admin', 'active', nowIso());
    console.log('Әкімші аккаунты жасалды: ' + process.env.ADMIN_EMAIL);
  }
  server.listen(PORT, HOST, () => {
    console.log(`Карьера+ KZ іске қосылды: http://localhost:${PORT}`);
    if (!one('SELECT 1 FROM users LIMIT 1')) console.log('Алғашқы кіру: браузерде ашып, әкімші аккаунтын жасаңыз.');
  });
})();
process.on('SIGINT', () => { server.close(); db.close(); process.exit(0); });
process.on('SIGTERM', () => { server.close(); db.close(); process.exit(0); });
