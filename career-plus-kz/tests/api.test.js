// Карьера+ KZ — автоматты тестілер (Node.js кірістірілген node:test модулі).
// Іске қосу: npm test   (немесе: node --test --test-reporter=spec tests/)
// Әр жолы бос уақытша базамен демо-сервер көтеріледі, сондықтан нақты деректерге әсер етпейді.
'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');

const PORT = 3900 + Math.floor(Math.random() * 90);
const BASE = `http://localhost:${PORT}`;
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'career-test-'));
let srv;

// --- көмекші функциялар ---
async function api(method, url, { cookie, body, raw, headers = {}, csrf = true } = {}) {
  const h = { Origin: BASE, ...headers };
  if (csrf) h['X-Requested-With'] = 'fetch';
  if (cookie) h.Cookie = cookie;
  if (body !== undefined) h['Content-Type'] = 'application/json';
  const res = await fetch(BASE + url, { method, headers: h, body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined) });
  const text = await res.text();
  let json = null; try { json = JSON.parse(text); } catch {}
  return { status: res.status, json, cookie: (res.headers.get('set-cookie') || '').split(';')[0] };
}
const login = async (email, password = 'demo12345') => {
  const r = await api('POST', '/api/auth/login', { body: { email, password } });
  assert.equal(r.status, 200, 'кіру сәтсіз: ' + email);
  return r.cookie;
};
const pdf = () => Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n');

before(async () => {
  srv = spawn(process.execPath, ['--no-warnings', path.join(__dirname, '..', 'server.js'), '--demo'],
    { env: { ...process.env, PORT: String(PORT), DATA_DIR: DATA }, stdio: 'ignore' });
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(BASE + '/api/status')).ok) return; } catch {}
    await new Promise(r => setTimeout(r, 100));
  }
  throw new Error('сервер іске қосылмады');
});
after(() => { srv?.kill(); fs.rmSync(DATA, { recursive: true, force: true }); });

let head, student, hr;

test('1. Сервер іске қосылады, тіркелусіз деректер жабық', async () => {
  const s = await api('GET', '/api/status');
  assert.equal(s.status, 200);
  assert.equal(s.json.authed, false);
  assert.equal((await api('GET', '/api/bootstrap')).status, 401);
});

test('2. Қате құпиясөзбен кіру мүмкін емес', async () => {
  const r = await api('POST', '/api/auth/login', { body: { email: 'kafedra@demo.kz', password: 'wrong-pass' } });
  assert.equal(r.status, 401);
});

test('3. Рөлдер бойынша кіру (кафедра, түлек, жұмыс беруші)', async () => {
  head = await login('kafedra@demo.kz');
  student = await login('student@demo.kz');
  hr = await login('hr@kaspi.demo');
  const me = await api('GET', '/api/bootstrap', { cookie: student });
  assert.equal(me.json.me.role, 'graduate');
});

test('4. Топ «бітірді» деп белгіленгенде есеп бірден шығады', async () => {
  const r = await api('POST', '/api/groups/gr6/graduate', { cookie: head });
  assert.equal(r.status, 200);
  const b = await api('GET', '/api/bootstrap', { cookie: head });
  const grads = b.json.graduates.filter(g => g.groupId === 'gr6');
  const yes = grads.filter(g => ['employed', 'self'].includes(g.status)).length;
  const no = grads.filter(g => ['searching', 'unemployed'].includes(g.status)).length;
  assert.equal(r.json.yes, yes, 'жұмыс тапқандар саны');
  assert.equal(r.json.no, no, 'жұмыс таппағандар саны');
  assert.equal(b.json.groups.find(g => g.id === 'gr6').graduated, true);
});

let diplomaId;
test('5. Мазмұны PDF емес файлды .pdf атымен жүктеу қабылданбайды', async () => {
  const r = await api('POST', '/api/documents', { cookie: student, raw: 'бұл мәтін, PDF емес',
    headers: { 'X-File-Name': encodeURIComponent('diploma.pdf'), 'X-Doc-Kind': 'diploma' } });
  assert.equal(r.status, 415);
});

test('6. Түлек PDF дипломын жүктейді', async () => {
  const r = await api('POST', '/api/documents', { cookie: student, raw: pdf(),
    headers: { 'X-File-Name': encodeURIComponent('Диплом.pdf'), 'X-Doc-Kind': 'diploma' } });
  assert.equal(r.status, 200);
  diplomaId = r.json.id;
  assert.ok(diplomaId);
});

let vacancyId;
test('7. Дипломсыз өтінім берілмейді', async () => {
  const b = await api('GET', '/api/bootstrap', { cookie: student });
  const applied = new Set(b.json.applications.map(a => a.vacancyId));
  vacancyId = b.json.vacancies.find(v => v.status === 'active' && !applied.has(v.id)).id;
  const r = await api('POST', '/api/applications', { cookie: student, body: { vacancyId, docIds: [] } });
  assert.equal(r.status, 400);
  assert.equal(r.json.error, 'diploma_required');
});

test('8. Түлек дипломын тіркеп өтінім береді', async () => {
  const r = await api('POST', '/api/applications', { cookie: student, body: { vacancyId, docIds: [diplomaId], letter: 'Тест өтінімі' } });
  assert.equal(r.status, 200);
  const again = await api('POST', '/api/applications', { cookie: student, body: { vacancyId, docIds: [diplomaId] } });
  assert.equal(again.status, 409, 'бір вакансияға екі рет өтінім берілмейді');
});

test('9. Түлек басқа түлектің дипломын аша алмайды', async () => {
  assert.equal((await api('GET', '/api/documents/dd1/file', { cookie: student })).status, 403);
  assert.equal((await api('GET', `/api/documents/${diplomaId}/file`, { cookie: student })).status, 200);
});

test('10. Жұмыс беруші өзіне келмеген құжатты аша алмайды', async () => {
  const b = await api('GET', '/api/bootstrap', { cookie: head });
  const applicants = new Set(b.json.applications.map(a => a.graduateId));
  const foreign = b.json.documents.find(d => !applicants.has(d.ownerId));
  assert.equal((await api('GET', `/api/documents/${foreign.id}/file`, { cookie: hr })).status, 403);
});

test('11. Жұмыс беруші түлектің мәртебесін өзгерте алмайды', async () => {
  const r = await api('PATCH', '/api/graduates/g1', { cookie: hr, body: { status: 'unemployed' } });
  assert.equal(r.status, 403);
});

test('12. Жұмысқа қабылданған түлек топ есебінде «жұмыс тапты» болады', async () => {
  const r = await api('PATCH', '/api/applications/ap1', { cookie: hr, body: { stage: 'hired' } });
  assert.equal(r.status, 200);
  const b = await api('GET', '/api/bootstrap', { cookie: head });
  assert.equal(b.json.graduates.find(g => g.id === 'g1').status, 'employed');
  assert.ok(b.json.employment.some(e => e.graduateId === 'g1' && e.source === 'hired'));
});

test('13. CSRF: арнайы тақырыбы жоқ сұрау тоқтатылады', async () => {
  const r = await api('POST', '/api/auth/logout', { cookie: student, csrf: false });
  assert.equal(r.status, 403);
});

test('14. Сервердің файлдарын URL арқылы алу мүмкін емес', async () => {
  const code = await new Promise((ok, fail) => http.get({ host: 'localhost', port: PORT, path: '/../server.js' }, r => { r.resume(); ok(r.statusCode); }).on('error', fail));
  assert.equal(code, 404);
});

test('15. Дипломды тексеру сілтемесі тіркелусіз ашылады', async () => {
  const r = await api('GET', '/api/public/verify/DEMO000001');
  assert.equal(r.status, 200);
  assert.equal(r.json.diplomaVerified, true);
  assert.equal((await api('GET', '/api/public/verify/NOSUCHCODE')).status, 404);
});

test('16. Құпиясөзді таңдап табу әрекеті бұғатталады', async () => {
  let last;
  for (let i = 0; i < 12; i++) last = await api('POST', '/api/auth/login', { body: { email: 'aliya@demo.kz', password: 'guess' + i } });
  assert.equal(last.status, 429);
});
