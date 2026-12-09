
    // =========================================================================
    // 19. THEME, LANGUAGE, 3D BACKGROUND
    // =========================================================================
    function setLang(l) { prefs.lang = l; prefs.langSet = 1; savePrefs(); document.documentElement.lang = l; if (ME && ME.lang !== l) api('PATCH', '/api/me', { lang: l }).catch(() => { }); render(); }
    function toggleTheme() { prefs.theme = prefs.theme === 'dark' ? 'light' : 'dark'; savePrefs(); applyVisualModes(); }
    function toggle3D() { prefs.mode3d = !prefs.mode3d; savePrefs(); applyVisualModes(); if (prefs.mode3d) start3D(); }
    function applyVisualModes() {
      document.body.classList.toggle('dark', prefs.theme === 'dark');
      document.body.classList.toggle('mode-3d', !!prefs.mode3d);
      document.getElementById('btnTheme').innerHTML = ic(prefs.theme === 'dark' ? 'sun' : 'moon', 'ico-sm');
      document.getElementById('btnTheme').setAttribute('aria-label', 'Theme');
      document.getElementById('btn3d').innerHTML = ic('cube', 'ico-sm');
      document.getElementById('btn3d').classList.toggle('on', !!prefs.mode3d);
    }
    let mouse3D = { x: 0, y: 0 };
    document.addEventListener('mousemove', ev => {
      mouse3D.x = (ev.clientX / window.innerWidth - 0.5) * 2; mouse3D.y = (ev.clientY / window.innerHeight - 0.5) * 2;
      if (!prefs.mode3d || !tiltDepth) return;
      const card = ev.target.closest('.group-card, .vac-card, .kpi');
      if (card) { const r = card.getBoundingClientRect(); const px = (ev.clientX - r.left) / r.width, py = (ev.clientY - r.top) / r.height; card.style.transform = `perspective(900px) rotateX(${((0.5 - py) * tiltDepth).toFixed(2)}deg) rotateY(${((px - 0.5) * tiltDepth).toFixed(2)}deg)`; }
    });
    document.addEventListener('mouseout', ev => { const card = ev.target.closest('.group-card, .vac-card, .kpi'); if (card && !card.contains(ev.relatedTarget)) card.style.transform = ''; });
    let anim3dId = null;
    const globeNodes = Array.from({ length: 110 }, (_, i) => { const phi = Math.acos(1 - 2 * (i + 0.5) / 110), th = Math.PI * (1 + Math.sqrt(5)) * i; return { x: Math.cos(th) * Math.sin(phi), y: Math.sin(th) * Math.sin(phi), z: Math.cos(phi), hub: i % 13 === 0 }; });
    function start3D() {
      if (anim3dId) return;
      const canvas = document.getElementById('canvas3d'), ctx = canvas.getContext('2d');
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      function loop(now) {
        const auth = document.body.classList.contains('auth-open');
        if (!prefs.mode3d && !auth) { anim3dId = null; ctx.clearRect(0, 0, canvas.width, canvas.height); return; }
        if (canvas.width !== window.innerWidth || canvas.height !== window.innerHeight) { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
        const W = canvas.width, H = canvas.height, time = reduce ? 0 : now * 0.00045;
        ctx.clearRect(0, 0, W, H);
        const cA = auth || prefs.theme === 'dark' ? '25,179,223' : '10,143,194', cB = '255,201,60';
        const scene = auth ? 'globe' : prefs.scene3d;
        if (scene === 'globe') {
          const cx = auth ? W * 0.5 : W * 0.7, cy = H * 0.5, R = Math.min(W, H) * (auth ? 0.46 : 0.34);
          const rotY = time + mouse3D.x * 0.5, rotX = 0.3 + mouse3D.y * 0.3, cY = Math.cos(rotY), sY = Math.sin(rotY), cX = Math.cos(rotX), sX = Math.sin(rotX);
          const pr = globeNodes.map(n => { const x1 = n.x * cY - n.z * sY, z1 = n.z * cY + n.x * sY, y2 = n.y * cX - z1 * sX, z2 = z1 * cX + n.y * sX, sc = 2.4 / (2.4 + z2); return { sx: cx + x1 * R * sc, sy: cy + y2 * R * sc, z: z2, sc, hub: n.hub }; });
          ctx.lineWidth = 1;
          for (let i = 0; i < pr.length; i++) for (let j = i + 1; j < pr.length; j++) { const d = Math.hypot(pr[i].sx - pr[j].sx, pr[i].sy - pr[j].sy); if (d < R * 0.36 && pr[i].z < 0.5 && pr[j].z < 0.5) { ctx.strokeStyle = `rgba(${cA},${((1 - d / (R * 0.36)) * 0.22).toFixed(3)})`; ctx.beginPath(); ctx.moveTo(pr[i].sx, pr[i].sy); ctx.lineTo(pr[j].sx, pr[j].sy); ctx.stroke(); } }
          pr.forEach(p => { const a = Math.max(0.12, (1 - p.z) * 0.5); ctx.fillStyle = p.hub ? `rgba(${cB},${a + 0.3})` : `rgba(${cA},${a})`; ctx.beginPath(); ctx.arc(p.sx, p.sy, (p.hub ? 4 : 2.1) * p.sc, 0, Math.PI * 2); ctx.fill(); });
        } else if (scene === 'grid') {
          const hz = H * 0.45; ctx.strokeStyle = `rgba(${cA},0.18)`; ctx.lineWidth = 1;
          for (let i = -16; i <= 16; i++) { ctx.beginPath(); ctx.moveTo(W * 0.5 + i * 34 + mouse3D.x * 30, hz); ctx.lineTo(W * 0.5 + i * 150, H); ctx.stroke(); }
          const off = (time * 90) % 45; for (let y = 0; y < 14; y++) { const py = hz + Math.pow((y * 45 + off) / 630, 1.7) * (H - hz); ctx.strokeStyle = `rgba(${cB},${(y / 16) * 0.3})`; ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(W, py); ctx.stroke(); }
        } else {
          for (let r = 0; r < 16; r++) for (let c = 0; c < 30; c++) { const nx = (c / 29 - 0.5) * W * 0.95, nz = r / 16, wave = Math.sin(c * 0.35 + time * 3) * Math.cos(r * 0.45 + time * 2) * 30; ctx.fillStyle = r % 3 === 0 ? `rgba(${cB},${0.12 + nz * 0.4})` : `rgba(${cA},${0.12 + nz * 0.4})`; ctx.beginPath(); ctx.arc(W * 0.5 + nx * (0.55 + nz * 0.55) + mouse3D.x * 24, H * 0.38 + nz * H * 0.56 + wave, 1.8 + nz * 2.2, 0, Math.PI * 2); ctx.fill(); }
        }
        anim3dId = requestAnimationFrame(loop);
      }
      anim3dId = requestAnimationFrame(loop);
    }

    // =========================================================================
    // 20. MASTER RENDER
    // =========================================================================
    function navItemsFor(r) {
      const tr = t();
      const unreadMsg = data.messages.filter(m => m.to === ME.id && !m.read).length;
      const pendingUsers = (data.users || []).filter(u => u.status === 'pending').length;
      const newApps = data.applications.filter(a => a.stage === 'applied').length;
      const cnt = { groups: data.groups.filter(g => !g.graduated).length, applications: r === 'graduate' ? data.applications.length : newApps, documents: r === 'graduate' ? data.documents.length : 0, messages: unreadMsg, users: pendingUsers, vacancies: r === 'graduate' ? data.vacancies.filter(v => v.status === 'active').length : 0 };
      const label = k => k === 'documents' && r !== 'graduate' ? L({ kk: 'Түлек құжаттары', ru: 'Документы выпускников', en: 'Graduate documents' }) : tr.nav[k];
      const layout = {
        graduate: [['main', ['home', 'vacancies', 'applications', 'documents']], ['services', ['messages', 'events', 'people', 'account']]],
        employer: [['main', ['home', 'vacancies', 'applications']], ['services', ['messages', 'events', 'account']]],
        head: [['main', ['home', 'groups', 'applications', 'vacancies']], ['data', ['registry', 'analytics', 'documents', 'users']], ['services', ['messages', 'events', 'people', 'account']]],
        admin: [['main', ['home', 'groups', 'applications', 'vacancies']], ['data', ['registry', 'analytics', 'documents', 'users']], ['services', ['messages', 'events', 'people', 'settings', 'account']]]
      }[r] || [];
      return layout.map(([sec, keys]) => ({ sec: tr.navSec[sec], items: keys.map(k => [k, label(k), cnt[k] || null]) }));
    }
    const allowedSections = () => navItemsFor(role()).flatMap(g => g.items.map(i => i[0]));

    function render() {
      if (!ME || data.pending) return;
      const tr = t(); let st = curState();
      if (!allowedSections().includes(st.section)) { historyStack[historyIndex] = { ...st, section: 'home', entityType: null }; st = curState(); }
      const ae = document.activeElement, fk = ae?.dataset?.fk, caret = fk ? ae.selectionStart : null;
      const keep = {}; document.querySelectorAll('#app [data-fk]').forEach(el => { if (el.value) keep[el.dataset.fk] = el.value; });
      applyVisualModes(); renderNotifBadge();
      document.title = (tr.nav[st.section] ? tr.nav[st.section] + ' — ' : '') + 'Карьера+ KZ';
      document.getElementById('brandSub').textContent = ORG.university || tr.brandSub;
      document.getElementById('omniInput').placeholder = tr.omniPh;
      document.getElementById('omniIco').innerHTML = ic('search', 'ico-sm');
      document.getElementById('menuBtn').innerHTML = ic('menu', 'ico-sm');
      const bb = document.getElementById('btnBack'), bf = document.getElementById('btnFwd');
      bb.innerHTML = ic('left', 'ico-sm'); bf.innerHTML = ic('right', 'ico-sm'); bb.disabled = historyIndex <= 0; bf.disabled = historyIndex >= historyStack.length - 1; bb.setAttribute('aria-label', tr.back); bf.setAttribute('aria-label', 'Forward');
      document.querySelectorAll('#langSwitch button').forEach(b => b.classList.toggle('active', b.dataset.l === prefs.lang));
      document.getElementById('navContainer').innerHTML = navItemsFor(role()).map(g => `<div class="nav-sec">${esc(g.sec)}</div>
        ${g.items.map(([k, label, c]) => `<button class="nav-btn ${st.section === k && (!st.entityType || (k === 'groups' && st.entityType === 'group')) ? 'active' : ''}" onclick="navigate({section:'${k}'})">${ic(k)}<span>${esc(label)}</span>${c ? `<span class="nav-count">${c}</span>` : ''}</button>`).join('')}`).join('');
      document.getElementById('sideFoot').innerHTML = `<div class="me-card" style="cursor:pointer" onclick="navigate({section:'account'})">${avatar(ME.name, 34)}<div class="grow"><div class="ellipsis">${esc(ME.name)}</div><div class="tiny" style="color:var(--gold-2)">${esc(tr.roles[ME.role])}</div></div></div>
        <button class="side-link" onclick="logout()">${ic('logout', 'ico-sm')} ${tr.ui.logout}</button>`;
      const crumbs = [`<button class="crumb ${st.section === 'home' && !st.entityType ? 'current' : ''}" onclick="navigate({section:'home'})">${esc(tr.nav.home)}</button>`];
      if (st.section !== 'home') crumbs.push(`<span>/</span><button class="crumb ${!st.entityType ? 'current' : ''}" onclick="navigate({section:'${st.section}'})">${esc(navItemsFor(role()).flatMap(g => g.items).find(i => i[0] === st.section)?.[1] || st.section)}</button>`);
      if (st.entityType && st.entityId) { const list = st.entityType === 'graduate' ? data.graduates : st.entityType === 'group' ? data.groups : (data[st.entityType] || []); const obj = list.find(x => x.id === st.entityId); crumbs.push(`<span>/</span><span class="crumb current">${esc(obj?.name || obj?.code || '—')}</span>`); }
      document.getElementById('breadcrumbs').innerHTML = crumbs.join('');
      let html;
      if (st.entityType === 'graduate' || st.entityType === 'mentor') html = viewPersonProfile(st.entityType, st.entityId);
      else if (st.entityType === 'group') html = viewGroupDetail(st.entityId);
      else if (st.entityType && st.entityId) html = viewEntityDetail(st.entityType, st.entityId);
      else html = ({ home: viewDashboard, groups: viewGroups, vacancies: viewVacancies, applications: viewApplications, documents: viewDocuments, registry: viewRegistry, people: viewPeople, messages: viewMessages, events: viewEvents, analytics: viewAnalytics, users: viewUsers, settings: viewSettings, account: viewAccount }[st.section] || viewDashboard)();
      document.getElementById('app').innerHTML = html;
      Object.entries(keep).forEach(([k, v]) => { const el = document.querySelector(`#app [data-fk="${k}"]`); if (el && !el.value) el.value = v; });
      const cb = document.getElementById('chatBox'); if (cb) cb.scrollTop = cb.scrollHeight;
      if (fk) { const el = document.querySelector(`[data-fk="${fk}"]`); if (el) { el.focus(); try { el.setSelectionRange(caret, caret); } catch (e) { } } }
    }

    function enterApp() {
      document.getElementById('loading').style.display = 'none';
      if (data.pending) { renderPending(); return; }
      document.body.classList.remove('standalone-mode');
      lastV = data.v ?? null;
      render(); startPolling();
      if (prefs.mode3d) start3D();
    }

    // =========================================================================
    // 21. BOOT
    // =========================================================================
    (async function boot() {
      document.documentElement.lang = prefs.lang;
      applyVisualModes();
      const vm = location.pathname.match(/^\/verify\/([^/]+)/);
      if (vm) { renderVerifyPage(decodeURIComponent(vm[1])); return; }
      try { STATUS = await api('GET', '/api/status'); ORG.university = STATUS.university || ''; } catch (e) { document.getElementById('loading').innerHTML = `<div class="center-card" style="max-width:420px"><h3>${L(ERR.network)}</h3><button class="btn btn-primary" style="margin-top:14px" onclick="location.reload()">${ic('refresh', 'ico-sm')} ${L({ kk: 'Қайталау', ru: 'Повторить', en: 'Retry' })}</button></div>`; return; }
      if (STATUS.needsSetup || !STATUS.authed) { showAuth(); return; }
      try { await refresh(); if (ME?.lang && !prefs.langSet) prefs.lang = ME.lang; enterApp(); }
      catch (e) { ME = null; showAuth(); }
    })();
    document.addEventListener('visibilitychange', async () => { if (!document.hidden && ME && !data.pending) { try { await refresh(); render(); } catch (e) { } } });
  </script>
</body>
</html>
