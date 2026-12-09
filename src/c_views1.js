
    // =========================================================================
    // 5. AUTH: setup, login, register, pending, public verify
    // =========================================================================
    let authMode = 'login', regRole = 'graduate', publicGroups = [], authError = '';

    async function showAuth() {
      clearInterval(pollTimer);
      document.body.classList.remove('standalone-mode');
      document.getElementById('loading').style.display = 'none';
      if (!publicGroups.length) { try { publicGroups = await api('GET', '/api/public/groups'); } catch (e) { } }
      renderAuthGateway();
    }

    function renderAuthGateway() {
      const gw = document.getElementById('authGateway');
      if (ME) { gw.classList.add('hidden'); document.body.classList.remove('auth-open'); document.getElementById('authCard').innerHTML = ''; return; }
      gw.classList.remove('hidden'); document.body.classList.add('auth-open'); start3D();
      const lang = prefs.lang;
      const langSeg = `<div class="seg">${['kk', 'ru', 'en'].map(l => `<button type="button" class="${lang === l ? 'active' : ''}" onclick="prefs.lang='${l}';prefs.langSet=1;savePrefs();renderAuthGateway()">${{ kk: 'ҚАЗ', ru: 'РУС', en: 'ENG' }[l]}</button>`).join('')}</div>`;
      const err = authError ? `<div class="form-error">${ic('alert', 'ico-sm')} ${esc(authError)}</div>` : '';
      let right = '';
      if (STATUS.needsSetup) {
        right = `
          <h3 style="color:#fff">${L({ kk: 'Жүйені алғаш баптау', ru: 'Первая настройка', en: 'First-time setup' })}</h3>
          <p class="hint small">${L({ kk: 'Әкімші аккаунтын жасаңыз. Кейін кафедра қызметкерлерін «Пайдаланушылар» бөлімінен қосасыз.', ru: 'Создайте аккаунт администратора. Сотрудников кафедры добавите позже в разделе «Пользователи».', en: 'Create the administrator account. Add department staff later under Users.' })}</p>
          <form class="auth-form" onsubmit="submitSetup(event)">
            <label class="lbl">${L({ kk: 'ЖОО атауы', ru: 'Название вуза', en: 'University name' })}<input class="field" name="university" required placeholder="Astana IT University"></label>
            <label class="lbl">${L({ kk: 'Аты-жөніңіз', ru: 'Ваше имя', en: 'Your name' })}<input class="field" name="name" required autocomplete="name"></label>
            <label class="lbl">Email<input class="field" name="email" type="email" required autocomplete="email"></label>
            <label class="lbl">${L({ kk: 'Құпиясөз (кемінде 8 таңба)', ru: 'Пароль (не короче 8 символов)', en: 'Password (8+ characters)' })}<input class="field" name="password" type="password" minlength="8" required autocomplete="new-password"></label>
            ${err}<button class="btn btn-gold btn-lg btn-block">${L({ kk: 'Аккаунт жасау', ru: 'Создать аккаунт', en: 'Create account' })}</button>
          </form>`;
      } else {
        const tabs = `<div class="auth-tabs"><button type="button" class="${authMode === 'login' ? 'active' : ''}" onclick="authMode='login';authError='';renderAuthGateway()">${L({ kk: 'Кіру', ru: 'Вход', en: 'Sign in' })}</button><button type="button" class="${authMode === 'register' ? 'active' : ''}" onclick="authMode='register';authError='';renderAuthGateway()">${L({ kk: 'Тіркелу', ru: 'Регистрация', en: 'Register' })}</button></div>`;
        if (authMode === 'login') {
          right = `${tabs}
            <form class="auth-form" onsubmit="submitLogin(event)">
              <label class="lbl">Email<input class="field" name="email" type="email" required autocomplete="username" id="loginEmail"></label>
              <label class="lbl">${L({ kk: 'Құпиясөз', ru: 'Пароль', en: 'Password' })}<input class="field" name="password" type="password" required autocomplete="current-password" id="loginPass"></label>
              ${err}<button class="btn btn-gold btn-lg btn-block">${L({ kk: 'Кіру', ru: 'Войти', en: 'Sign in' })}</button>
              <p class="hint small">${L({ kk: 'Құпиясөзді ұмытсаңыз, кафедраға немесе әкімшіге хабарласыңыз — ол жаңа уақытша құпиясөз береді.', ru: 'Забыли пароль? Обратитесь на кафедру или к администратору — вам выдадут временный пароль.', en: 'Forgot your password? Ask the department or administrator for a temporary one.' })}</p>
            </form>
            ${STATUS.demo ? `<div class="demo-box"><b>${L({ kk: 'Демо аккаунттар', ru: 'Демо-аккаунты', en: 'Demo accounts' })}</b> (${L({ kk: 'құпиясөз', ru: 'пароль', en: 'password' })} <code>demo12345</code>):<br>
              ${[['kafedra@demo.kz', t().roles.head], ['student@demo.kz', t().roles.graduate], ['hr@kaspi.demo', t().roles.employer], ['admin@demo.kz', t().roles.admin]].map(([e, r]) => `<button type="button" onclick="fillDemo('${e}')">${r}</button>`).join(' · ')}</div>` : ''}`;
        } else {
          right = `${tabs}
            <div class="seg" style="align-self:start">${['graduate', 'employer'].map(r => `<button type="button" class="${regRole === r ? 'active' : ''}" onclick="regRole='${r}';authError='';renderAuthGateway()">${r === 'graduate' ? L({ kk: 'Мен түлекпін', ru: 'Я выпускник', en: 'I’m a graduate' }) : L({ kk: 'Мен жұмыс берушімін', ru: 'Я работодатель', en: 'I’m an employer' })}</button>`).join('')}</div>
            <form class="auth-form" onsubmit="submitRegister(event)">
              ${regRole === 'graduate' ? `
                <label class="lbl">${L({ kk: 'Аты-жөніңіз (дипломдағыдай)', ru: 'ФИО (как в дипломе)', en: 'Full name (as on diploma)' })}<input class="field" name="name" required autocomplete="name"></label>
                <label class="lbl">${L({ kk: 'Тобыңыз', ru: 'Ваша группа', en: 'Your group' })}<select class="field" name="groupId"><option value="">—</option>${publicGroups.map(g => `<option value="${esc(g.id)}">${esc(g.code)} — ${tVal('spec', g.spec)}, ${esc(g.year)}</option>`).join('')}</select></label>
                <label class="lbl">${L({ kk: 'Топ коды (кафедрадан)', ru: 'Код группы (от кафедры)', en: 'Group code (from department)' })}<input class="field" name="joinCode" maxlength="10" style="text-transform:uppercase" placeholder="ABC123"><span class="hint">${L({ kk: 'Код болса, аккаунт бірден ашылады. Кодсыз тіркелсеңіз, кафедра растауын күтесіз.', ru: 'С кодом аккаунт откроется сразу. Без кода — после подтверждения кафедрой.', en: 'With a code the account opens at once. Without it the department must approve you.' })}</span></label>`
              : `
                <label class="lbl">${L({ kk: 'Компания атауы', ru: 'Название компании', en: 'Company name' })}<input class="field" name="company" required autocomplete="organization"></label>
                <label class="lbl">${L({ kk: 'Аты-жөніңіз', ru: 'Ваше имя', en: 'Your name' })}<input class="field" name="name" required autocomplete="name"></label>
                <label class="lbl">${L({ kk: 'Телефон', ru: 'Телефон', en: 'Phone' })}<input class="field" name="phone" autocomplete="tel"></label>`}
              <label class="lbl">Email<input class="field" name="email" type="email" required autocomplete="email"></label>
              <label class="lbl">${L({ kk: 'Құпиясөз (кемінде 8 таңба)', ru: 'Пароль (не короче 8 символов)', en: 'Password (8+ characters)' })}<input class="field" name="password" type="password" minlength="8" required autocomplete="new-password"></label>
              ${err}<button class="btn btn-gold btn-lg btn-block">${L({ kk: 'Тіркелу', ru: 'Зарегистрироваться', en: 'Register' })}</button>
              ${regRole === 'employer' ? `<p class="hint small">${L({ kk: 'Кафедра компанияңызды растағаннан кейін вакансия жариялай аласыз.', ru: 'Публиковать вакансии можно после подтверждения компании кафедрой.', en: 'You can post vacancies after the department approves your company.' })}</p>` : ''}
            </form>`;
        }
      }
      document.getElementById('authCard').innerHTML = `
        <div class="auth-left">
          <div class="between"><div class="row"><div class="brand-mark"><svg class="ico" viewBox="0 0 24 24" style="color:#0B2545;stroke-width:2.4">${P.groups}</svg></div><div class="brand-name">Карьера<span>+</span> KZ</div></div>${langSeg}</div>
          <div>
            <h1>${L({ kk: 'Әр түлектің мансап жолы бір жерде', ru: 'Карьерный путь каждого выпускника в одном месте', en: 'Every graduate’s career path in one place' })}</h1>
            <p style="margin-top:10px;max-width:46ch">${L({ kk: 'Топ оқуды бітірген сәтте кім жұмыс тапқаны, кім таппағаны бірден көрінеді. Түлектер дипломы мен сертификаттарын тіркеп, вакансияға өтінім береді.', ru: 'Как только группа выпускается, сразу видно, кто нашёл работу, а кто нет. Выпускники откликаются на вакансии, прикладывая диплом и сертификаты.', en: 'The moment a group graduates you see who found work and who did not. Graduates apply for jobs with their diploma and certificates attached.' })}</p>
          </div>
          <div class="auth-stat">${ORG.university || STATUS.university ? `<div><b style="font-size:18px">${esc(ORG.university || STATUS.university)}</b><span>${L({ kk: 'мансап орталығы', ru: 'центр карьеры', en: 'career centre' })}</span></div>` : ''}</div>
        </div>
        <div class="auth-right">${right}</div>`;
    }
    function fillDemo(email) { document.getElementById('loginEmail').value = email; document.getElementById('loginPass').value = 'demo12345'; }

    async function afterAuth() {
      authError = ''; await refresh(); STATUS.needsSetup = false;
      if (ME?.lang && !prefs.langSet) prefs.lang = ME.lang;
      historyStack = [{ ...historyStack[0], section: 'home', entityType: null, entityId: null }]; historyIndex = 0;
      renderAuthGateway(); enterApp();
    }
    async function submitLogin(ev) {
      ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target));
      try { await api('POST', '/api/auth/login', f); await afterAuth(); toast(L({ kk: 'Қош келдіңіз', ru: 'Добро пожаловать', en: 'Welcome' }) + ', ' + ME.name); }
      catch (e) { authError = errText(e); renderAuthGateway(); }
    }
    async function submitRegister(ev) {
      ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target));
      f.role = regRole; f.lang = prefs.lang;
      try { await api('POST', '/api/auth/register', f); await afterAuth(); }
      catch (e) { authError = errText(e); renderAuthGateway(); }
    }
    async function submitSetup(ev) {
      ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target));
      try { await api('POST', '/api/setup', f); await afterAuth(); toast(L({ kk: 'Әкімші аккаунты жасалды', ru: 'Аккаунт администратора создан', en: 'Administrator account created' })); }
      catch (e) { authError = errText(e); renderAuthGateway(); }
    }
    async function logout() {
      try { await api('POST', '/api/auth/logout', {}); } catch (e) { }
      ME = null; closeModal(); data.pending = false; authMode = 'login'; showAuth();
    }

    function renderStandalone(html) {
      document.body.classList.add('standalone-mode');
      document.getElementById('loading').style.display = 'none';
      document.getElementById('standalone').innerHTML = `<div class="center-screen">${html}</div>`;
    }
    function renderPending() {
      renderStandalone(`<div class="center-card">
        <div class="row" style="gap:14px;margin-bottom:14px"><span class="queue-num" style="background:var(--gold-soft);color:var(--gold)">${ic('clock')}</span><div><h2>${L({ kk: 'Аккаунтыңыз растауды күтуде', ru: 'Ваш аккаунт ждёт подтверждения', en: 'Your account is awaiting approval' })}</h2><div class="sub">${esc(ME.name)}, ${esc(ME.email)}</div></div></div>
        <p class="muted">${ME.role === 'employer' ? L({ kk: 'Кафедра компанияңызды тексеріп, растағаннан кейін вакансия жариялап, үміткерлердің құжаттарын көре аласыз.', ru: 'После проверки компании кафедрой вы сможете публиковать вакансии и смотреть документы кандидатов.', en: 'Once the department checks your company you can post vacancies and see candidates’ documents.' }) : L({ kk: 'Кафедра сіздің топқа тиесілі екеніңізді растайды. Тезірек ашу үшін кафедрадан топ кодын сұраңыз.', ru: 'Кафедра подтвердит, что вы из этой группы. Чтобы быстрее, попросите у кафедры код группы.', en: 'The department will confirm you belong to the group. Ask them for the group code to speed this up.' })}</p>
        <div class="row" style="margin-top:20px;gap:10px"><button class="btn btn-primary" onclick="location.reload()">${ic('refresh', 'ico-sm')} ${L({ kk: 'Тексеру', ru: 'Проверить', en: 'Check again' })}</button><button class="btn" onclick="logout()">${ic('logout', 'ico-sm')} ${t().ui.logout}</button></div>
      </div>`);
    }
    async function renderVerifyPage(codeV) {
      let html;
      try {
        const r = await api('GET', '/api/public/verify/' + encodeURIComponent(codeV));
        html = `<div class="center-card">
          <div class="row" style="gap:14px;margin-bottom:16px"><span class="queue-num" style="background:var(--ok-soft);color:var(--ok)">${ic('shield')}</span><div><h2>${L({ kk: 'Түлек тіркелген', ru: 'Выпускник найден в реестре', en: 'Graduate found in the registry' })}</h2><div class="sub">${esc(r.university)}</div></div></div>
          <div class="info-grid">
            <div class="info-cell"><div class="k">${L({ kk: 'Аты-жөні', ru: 'ФИО', en: 'Name' })}</div><div class="v">${esc(r.name)}</div></div>
            <div class="info-cell"><div class="k">${L({ kk: 'Мамандық', ru: 'Специальность', en: 'Specialty' })}</div><div class="v">${tVal('spec', r.spec)}</div></div>
            <div class="info-cell"><div class="k">${L({ kk: 'Топ, жыл', ru: 'Группа, год', en: 'Group, year' })}</div><div class="v">${esc(r.group)}, ${esc(r.year)}</div></div>
            <div class="info-cell"><div class="k">${L({ kk: 'Диплом нөмірі', ru: 'Номер диплома', en: 'Diploma no.' })}</div><div class="v">${esc(r.diplomaNo || '—')}</div></div>
          </div>
          <div class="row-wrap" style="margin-top:14px">
            <span class="badge ${r.graduated ? 'ok' : 'gold'}">${r.graduated ? L({ kk: 'Оқуды аяқтаған', ru: 'Окончил(а) обучение', en: 'Graduated' }) : L({ kk: 'Оқу үстінде', ru: 'Обучается', en: 'Still studying' })}</span>
            <span class="badge ${r.diplomaVerified ? 'ok' : 'warn'}">${r.diplomaVerified ? L({ kk: 'Диплом кафедрада расталған', ru: 'Диплом подтверждён кафедрой', en: 'Diploma verified by department' }) : L({ kk: 'Диплом әлі тексерілмеген', ru: 'Диплом ещё не проверен', en: 'Diploma not verified yet' })}</span>
          </div>
          <p class="tiny muted" style="margin-top:18px">${L({ kk: 'Бұл бет тек тізілімдегі деректерді көрсетеді. Түпнұсқаны ЖОО-дан сұрауға болады.', ru: 'Страница показывает только данные реестра. Оригинал можно запросить в вузе.', en: 'This page shows registry data only. The original can be requested from the university.' })}</p>
          <a class="btn" style="margin-top:12px" href="/">${L({ kk: 'Басты бетке', ru: 'На главную', en: 'Home' })}</a></div>`;
      } catch (e) {
        html = `<div class="center-card"><h2>${L({ kk: 'Тексеру коды табылмады', ru: 'Код проверки не найден', en: 'Verification code not found' })}</h2><p class="muted" style="margin-top:8px">${L({ kk: 'Сілтемені тексеріп, қайта көріңіз немесе ЖОО-ға хабарласыңыз.', ru: 'Проверьте ссылку или обратитесь в вуз.', en: 'Check the link or contact the university.' })}</p><a class="btn" style="margin-top:14px" href="/">${L({ kk: 'Басты бетке', ru: 'На главную', en: 'Home' })}</a></div>`;
      }
      renderStandalone(html);
    }

    // =========================================================================
    // 6. NAVIGATION
    // =========================================================================
    let historyStack = [{ section: 'home', regTab: 'graduates', docTab: 'files', peopleFilter: 'all', entityType: null, entityId: null, profileTab: 'overview' }];
    let historyIndex = 0;
    let listQuery = '', listFilter = 'all', listFilter2 = 'all', listPage = 0, profileSearch = '', profileEditing = false;
    let activeChatId = null, msgListQuery = '', groupYear = 'all', vacCity = 'all', vacFormat = 'all', appVacFilter = 'all', userFilter = 'all';
    let selectedRegionKey = 'all', docGradId = null, reportKind = 'all', tiltDepth = 8;
    const curState = () => historyStack[historyIndex];
    function navigate(patch) {
      const next = { ...curState(), ...patch };
      if (patch.section && !patch.entityType) { next.entityType = null; next.entityId = null; }
      historyStack = historyStack.slice(0, historyIndex + 1); historyStack.push(next); historyIndex = historyStack.length - 1;
      listQuery = ''; listFilter = 'all'; listFilter2 = 'all'; listPage = 0; profileSearch = '';
      if (!('profileTab' in patch)) profileEditing = false;
      document.getElementById('sidebar').classList.remove('open');
      closeAllPopovers(); render(); window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    function goBack() { if (historyIndex > 0) { historyIndex--; profileEditing = false; render(); } }
    function goForward() { if (historyIndex < historyStack.length - 1) { historyIndex++; profileEditing = false; render(); } }
    const openPerson = (kind, id, tab = 'overview') => navigate({ entityType: kind, entityId: id, profileTab: tab });
    const openEntity = (type, id) => navigate({ entityType: type, entityId: id });
    const openGroup = id => navigate({ section: 'groups', entityType: 'group', entityId: id });
    window.addEventListener('keydown', ev => {
      if (ev.altKey && ev.key === 'ArrowLeft') { ev.preventDefault(); goBack(); }
      if (ev.altKey && ev.key === 'ArrowRight') { ev.preventDefault(); goForward(); }
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') { ev.preventDefault(); document.getElementById('omniInput')?.focus(); }
      if (ev.key === 'Escape') { closeModal(); closeAllPopovers(); }
    });

    // =========================================================================
    // 7. SEARCH & POPOVERS
    // =========================================================================
    function onOmniInput(val) {
      const drop = document.getElementById('omniDrop'); const v = val.trim().toLowerCase();
      if (!v) { drop.classList.remove('open'); return; }
      const tr = t();
      const groups = data.groups.filter(g => g.code.toLowerCase().includes(v)).slice(0, 3);
      const grads = data.graduates.filter(g => (g.name + ' ' + g.group).toLowerCase().includes(v)).slice(0, 5);
      const emps = data.employers.filter(e => (e.name + ' ' + e.contact).toLowerCase().includes(v)).slice(0, 3);
      const vacs = data.vacancies.filter(x => (x.name + ' ' + ref('employers', x.employerId)).toLowerCase().includes(v)).slice(0, 4);
      let html = '';
      if (isStaff() && groups.length) html += `<div class="omni-cat">${L({ kk: 'Топтар', ru: 'Группы', en: 'Groups' })}</div>` + groups.map(g => { const s = groupStats(g.id); return `<div class="omni-item" onclick="openGroup('${g.id}')">${ic('groups')}<div class="grow"><b>${esc(g.code)}</b><div class="tiny muted">${tVal('spec', g.spec)}, ${g.year}</div></div><span class="badge ${s.rate >= 75 ? 'ok' : 'warn'}">${s.rate}%</span></div>`; }).join('');
      if (role() !== 'graduate' && grads.length) html += `<div class="omni-cat">${tr.regTabs.graduates}</div>` + grads.map(g => `<div class="omni-item" onclick="openPerson('graduate','${g.id}')">${avatar(g.name, 30)}<div class="grow"><b>${esc(g.name)}</b><div class="tiny muted">${esc(g.group)}</div></div>${isStaff() ? statusBadge(g.status) : ''}</div>`).join('');
      if (isStaff() && emps.length) html += `<div class="omni-cat">${tr.regTabs.employers}</div>` + emps.map(e => `<div class="omni-item" onclick="openEntity('employers','${e.id}')">${ic('building')}<div class="grow"><b>${esc(e.name)}</b><div class="tiny muted">${esc(e.contact)}</div></div></div>`).join('');
      if (vacs.length) html += `<div class="omni-cat">${tr.regTabs.vacancies}</div>` + vacs.map(x => `<div class="omni-item" onclick="openEntity('vacancies','${x.id}')">${ic('vacancies')}<div class="grow"><b>${esc(x.name)}</b><div class="tiny muted">${esc(ref('employers', x.employerId))}</div></div><span class="badge">${fmtKzt(x.salaryFrom)}</span></div>`).join('');
      drop.innerHTML = html || `<div class="empty small">${tr.ui.noData}</div>`; drop.classList.add('open');
    }
    function togglePop(id) {
      const p = document.getElementById(id); const wasOpen = p.classList.contains('open'); closeAllPopovers(); if (wasOpen) return;
      if (id === 'popNotif') { renderNotifications(); if (data.notifications.some(n => n.unread)) { api('POST', '/api/notifications/read', {}).catch(() => { }); setTimeout(() => { data.notifications.forEach(n => n.unread = false); renderNotifBadge(); }, 1500); } }
      if (id === 'pop3d') render3DPop();
      p.classList.add('open');
    }
    function closeAllPopovers() { ['omniDrop', 'pop3d', 'popNotif'].forEach(i => document.getElementById(i)?.classList.remove('open')); }
    document.addEventListener('click', ev => { if (!ev.target.closest('.omni-wrap') && !ev.target.closest('.pop-wrap')) closeAllPopovers(); });
    function renderNotifBadge() { const unread = data.notifications.filter(n => n.unread).length; document.getElementById('btnNotif').innerHTML = ic('bell', 'ico-sm') + (unread ? '<span class="notif-dot"></span>' : ''); document.getElementById('btnNotif').setAttribute('aria-label', L({ kk: 'Хабарландырулар', ru: 'Уведомления', en: 'Notifications' }) + (unread ? ` (${unread})` : '')); }
    function renderNotifications() {
      renderNotifBadge();
      document.getElementById('popNotif').innerHTML = `<h4 style="margin-bottom:10px">${L({ kk: 'Хабарландырулар', ru: 'Уведомления', en: 'Notifications' })}</h4>
        ${data.notifications.length ? `<div style="max-height:420px;overflow-y:auto">${data.notifications.map((n, i) => `<div class="li click" style="padding:9px 11px" onclick="goNotif(${i})">${n.unread ? '<span class="unread-dot"></span>' : ''}<div class="grow"><div class="strong small">${esc(n.title)}</div><div class="tiny muted">${esc(n.desc)}</div><div class="tiny" style="color:var(--brand)">${fmtTime(n.at)}</div></div></div>`).join('')}</div>` : `<div class="empty small">${L({ kk: 'Жаңа хабар жоқ', ru: 'Новых уведомлений нет', en: 'No notifications' })}</div>`}`;
    }
    function goNotif(i) { const n = data.notifications[i]; closeAllPopovers(); if (n?.go && typeof n.go === 'object') navigate(n.go); }
    function render3DPop() {
      document.getElementById('pop3d').innerHTML = `<h4 style="margin-bottom:10px">${L({ kk: '3D фон', ru: '3D-фон', en: '3D background' })}</h4>
        <button class="btn btn-block ${prefs.mode3d ? 'btn-primary' : ''}" onclick="toggle3D();render3DPop()">${prefs.mode3d ? L({ kk: 'Қосулы — өшіру', ru: 'Включён — выключить', en: 'On — turn off' }) : L({ kk: 'Өшірулі — қосу', ru: 'Выключен — включить', en: 'Off — turn on' })}</button>
        <div class="row-wrap" style="margin-top:12px">${[['globe', L({ kk: 'Глобус', ru: 'Глобус', en: 'Globe' })], ['grid', L({ kk: 'Тор', ru: 'Сетка', en: 'Grid' })], ['wave', L({ kk: 'Толқын', ru: 'Волна', en: 'Wave' })]].map(([k, l]) => `<button class="chip ${prefs.scene3d === k ? 'active' : ''}" onclick="prefs.scene3d='${k}';savePrefs();render3DPop()">${l}</button>`).join('')}</div>`;
    }

    // =========================================================================
    // 8. CHARTS & MAP
    // =========================================================================
    function donutStatus(list) {
      const total = list.length || 1;
      const cats = [
        { label: L({ kk: 'Жұмыс тапты', ru: 'Нашли работу', en: 'Found work' }), color: 'var(--ok)', n: list.filter(g => statusCat(g.status) === 'yes').length },
        { label: L({ kk: 'Жұмыс таппады', ru: 'Не нашли работу', en: 'No work yet' }), color: 'var(--bad)', n: list.filter(g => statusCat(g.status) === 'no').length },
        { label: L({ kk: 'Басқа себеп', ru: 'Другая причина', en: 'Other reason' }), color: '#A9B6C7', n: list.filter(g => statusCat(g.status) === 'other').length }];
      let off = 0; const r = 52, c = 2 * Math.PI * r;
      const rings = cats.filter(x => x.n).map(x => { const d = x.n / total * c; const s = `<circle cx="70" cy="70" r="${r}" fill="none" stroke="${x.color}" stroke-width="18" stroke-dasharray="${d} ${c - d}" stroke-dashoffset="${-off}" onmousemove="showTip(event,'<b>${esc(x.label)}</b>: ${x.n}')" onmouseleave="hideTip()"/>`; off += d; return s; }).join('');
      return `<div class="row-wrap" style="gap:22px">
        <svg width="140" height="140" viewBox="0 0 140 140" style="transform:rotate(-90deg);flex-shrink:0" role="img" aria-label="${cats.map(x => x.label + ' ' + x.n).join(', ')}">
          <circle cx="70" cy="70" r="${r}" fill="none" stroke="var(--bg-2)" stroke-width="18"/>${rings}
          <g style="transform:rotate(90deg);transform-origin:70px 70px"><text x="70" y="70" text-anchor="middle" fill="var(--ink)" font-size="24" font-weight="800" font-family="Montserrat,sans-serif">${list.length ? Math.round(cats[0].n / total * 100) : 0}%</text><text x="70" y="88" text-anchor="middle" fill="var(--muted)" font-size="10.5">${L({ kk: 'жұмыста', ru: 'работают', en: 'employed' })}</text></g>
        </svg>
        <div class="stack grow" style="min-width:180px">${cats.map(x => `<div class="between small"><span class="row" style="gap:8px"><span class="dot" style="background:${x.color}"></span>${x.label}</span><b class="num">${x.n}</b></div>`).join('')}</div>
      </div>`;
    }
    function svgTrend() {
      const yrs = [...new Set(graduatedList().map(g => g.year))].sort();
      if (yrs.length < 2) return `<div class="muted small">${L({ kk: 'Серпін екі және одан көп бітіру жылы болғанда көрінеді.', ru: 'Динамика появится, когда будет два и более выпуска.', en: 'The trend appears once there are two or more graduation years.' })}</div>`;
      const vals = yrs.map(y => { const l = graduatedList().filter(g => g.year === y); return Math.round(l.filter(g => statusCat(g.status) === 'yes').length / l.length * 100); });
      const w = 420, h = 150, p = 26, n = yrs.length;
      const pts = yrs.map((y, i) => ({ x: p + i * (w - p * 2) / (n - 1), y: h - p - (vals[i] / 100) * (h - p * 2), yr: y, v: vals[i] }));
      const line = pts.map((pt, i) => (i ? 'L' : 'M') + pt.x + ',' + pt.y).join(' ');
      return `<svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto" role="img" aria-label="${pts.map(x => x.yr + ': ' + x.v + '%').join(', ')}">
        <defs><linearGradient id="trendg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0A8FC2" stop-opacity=".28"/><stop offset="100%" stop-color="#0A8FC2" stop-opacity="0"/></linearGradient></defs>
        <path d="${line} L${pts[n - 1].x},${h - p} L${pts[0].x},${h - p} Z" fill="url(#trendg)"/><path d="${line}" fill="none" stroke="var(--brand)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
        ${pts.map(pt => `<circle cx="${pt.x}" cy="${pt.y}" r="4.5" fill="var(--surface)" stroke="var(--brand)" stroke-width="2.5"/><text x="${pt.x}" y="${h - 6}" text-anchor="middle" fill="var(--muted)" font-size="11">${pt.yr}</text><text x="${pt.x}" y="${pt.y - 10}" text-anchor="middle" fill="var(--ink)" font-size="11.5" font-weight="700">${pt.v}%</text>`).join('')}
      </svg>`;
    }
    function svgKazakhstanMap() {
      const outline = KZ_OUTLINE.map(([lo, la], i) => { const [x, y] = proj(lo, la); return (i ? 'L' : 'M') + x + ',' + y; }).join(' ') + ' Z';
      const list = graduatedList();
      const stats = CITY_KEYS.map(k => { const l = list.filter(g => g.city === k); return { k, n: l.length, rate: l.length ? Math.round(l.filter(g => statusCat(g.status) === 'yes').length / l.length * 100) : 0 }; });
      const maxN = Math.max(1, ...stats.map(s => s.n));
      const active = stats.find(s => s.k === selectedRegionKey);
      return `<svg class="map-svg" viewBox="0 0 650 370" role="img" aria-label="${stats.map(s => tVal('city', s.k) + ' ' + s.n).join(', ')}">
          <path d="${outline}" fill="var(--brand-soft)" stroke="var(--brand)" stroke-opacity=".55" stroke-width="1.6" stroke-linejoin="round"/>
          ${stats.map(s => { const [x, y] = proj(...CITY_LL[s.k]); const sel = selectedRegionKey === s.k; const rr = 5 + (s.n / maxN) * 12;
            const pos = { karaganda: [rr + 10, 4, 'start'], turkestan: [-(rr + 10), 4, 'end'], shymkent: [0, rr + 20, 'middle'] }[s.k] || [0, -(rr + 10), 'middle'];
            return `<g class="map-node" onclick="selectedRegionKey=(selectedRegionKey==='${s.k}'?'all':'${s.k}');render()" onmousemove="showTip(event,'<b>${tVal('city', s.k)}</b><br>${s.n} — ${s.rate}%')" onmouseleave="hideTip()">
              <circle cx="${x}" cy="${y}" r="${rr + 6}" fill="${sel ? 'rgba(255,201,60,.35)' : 'rgba(10,143,194,.14)'}"/><circle cx="${x}" cy="${y}" r="${sel ? 7 : 5}" fill="${sel ? '#FFC93C' : 'var(--brand)'}" stroke="var(--surface)" stroke-width="2"/>
              <text x="${x + pos[0]}" y="${y + pos[1]}" text-anchor="${pos[2]}" fill="var(--ink)" font-size="12" font-weight="${sel ? 800 : 600}" paint-order="stroke" stroke="var(--surface)" stroke-width="3">${tVal('city', s.k)}</text></g>`; }).join('')}
        </svg>
        <div class="between small" style="margin-top:8px">${active ? `<div class="row-wrap"><span class="badge gold">${tVal('city', active.k)}</span><span>${L({ kk: 'Түлектер', ru: 'Выпускники', en: 'Graduates' })}: <b>${active.n}</b></span><span>${L({ kk: 'Жұмыста', ru: 'Работают', en: 'Employed' })}: <b>${active.rate}%</b></span></div><button class="btn btn-sm btn-ghost" onclick="selectedRegionKey='all';render()">${L({ kk: 'Бүкіл ҚР', ru: 'Весь Казахстан', en: 'All Kazakhstan' })}</button>` : `<span class="muted">${L({ kk: 'Түлектер қай қалада тұратыны. Қаланы басыңыз.', ru: 'Где живут выпускники. Нажмите на город.', en: 'Where graduates live. Click a city.' })}</span>`}</div>`;
    }

    // =========================================================================
    // 9. DASHBOARDS
    // =========================================================================
    function viewDashboard() {
      if (role() === 'graduate') return viewGraduateHome();
      if (role() === 'employer') return viewEmployerHome();
      const m = getMetrics(), tr = t();
      const pendingUsers = (data.users || []).filter(u => u.status === 'pending');
      const unconfirmed = data.employment.filter(j => j.status === 'working' && !j.confirmed);
      const unverifiedDip = data.documents.filter(d => d.kind === 'diploma' && !d.verified);
      const readyGroups = data.groups.filter(g => !g.graduated);
      const newApps = data.applications.filter(a => a.stage === 'applied').length;
      const queue = [
        pendingUsers.length && [pendingUsers.length, 'gold', L({ kk: 'аккаунт растауды күтеді', ru: 'аккаунтов ждут подтверждения', en: 'accounts awaiting approval' }), `userFilter='pending';navigate({section:'users'})`],
        unconfirmed.length && [unconfirmed.length, 'warn', L({ kk: 'түлек жұмыс тапқанын өзі хабарлады — растаңыз', ru: 'выпускников сами сообщили о работе — подтвердите', en: 'graduates self-reported a job — confirm' }), `openGroup('${byId('graduates', unconfirmed[0].graduateId)?.groupId}')`],
        unverifiedDip.length && [unverifiedDip.length, 'bad', L({ kk: 'диплом тексерілмеген', ru: 'дипломов не проверено', en: 'diplomas not verified' }), `docGradId='${unverifiedDip[0].ownerId}';navigate({section:'documents',docTab:'files'})`]
      ].filter(Boolean);
      if (!data.groups.length) return `
        <section class="hero enter"><h1>${L({ kk: 'Қош келдіңіз!', ru: 'Добро пожаловать!', en: 'Welcome!' })}</h1><p class="lead">${L({ kk: 'Бастау үшін бірінші бітіруші топты қосыңыз: студенттер тізімін Excel-ден көшіріп қоюға болады.', ru: 'Для начала добавьте первую выпускную группу: список студентов можно вставить из Excel.', en: 'Start by adding your first graduating group: you can paste the student list from Excel.' })}</p>
          <div class="row-wrap" style="margin-top:16px"><button class="btn btn-gold" onclick="openNewGroupModal()">${ic('plus', 'ico-sm')} ${L({ kk: 'Топ қосу', ru: 'Добавить группу', en: 'Add a group' })}</button><button class="btn btn-on-dark" onclick="navigate({section:'users'})">${ic('users', 'ico-sm')} ${t().nav.users}</button></div></section>`;
      return `
        <section class="hero enter"><div class="hero-grid">
          <div><div class="row-wrap" style="margin-bottom:12px"><span class="tag">${esc(ORG.university)}</span>${ORG.year ? `<span class="tag gold">${esc(ORG.year)}</span>` : ''}</div>
            <h1>${L({ kk: 'Түлектерді жұмысқа орналастыру орталығы', ru: 'Центр трудоустройства выпускников', en: 'Graduate employment centre' })}</h1>
            <p class="lead">${L({ kk: 'Әр топтың нәтижесі бір экранда: кім жұмыс тапты, кім әлі іздеуде, кімге көмек керек.', ru: 'Результат каждой группы на одном экране: кто нашёл работу, кто ещё ищет, кому нужна помощь.', en: 'Every group on one screen: who found work, who is still looking, who needs help.' })}</p></div>
          <div class="row-wrap"><button class="btn btn-gold" onclick="navigate({section:'groups'})">${ic('groups', 'ico-sm')} ${tr.nav.groups}</button><button class="btn btn-on-dark" onclick="navigate({section:'applications'})">${ic('applications', 'ico-sm')} ${tr.nav.applications}</button></div>
        </div></section>
        ${readyGroups.map(g => { const s = groupStats(g.id); return `<div class="card enter" style="border-left:4px solid var(--gold-2);margin-bottom:18px"><div class="between">
            <div class="row"><span class="ring" style="--p:${s.rate};--c:var(--gold);width:54px;height:54px"><b style="font-size:13px">${s.rate}%</b></span>
              <div><h3>${L({ kk: `${esc(g.code)} тобы әлі оқу үстінде`, ru: `Группа ${esc(g.code)} ещё обучается`, en: `Group ${esc(g.code)} is still studying` })}</h3><div class="sub">${L({ kk: `Қазір ${s.yes.length} студентте жұмыс бар, ${s.no.length} іздеуде. Бітірген күні белгілеңіз — есеп сол сәтте шығады.`, ru: `Сейчас у ${s.yes.length} есть работа, ${s.no.length} ищут. Отметьте выпуск — отчёт появится сразу.`, en: `${s.yes.length} already have work, ${s.no.length} are looking. Mark the graduation and the report appears at once.` })}</div></div></div>
            <div class="row-wrap"><button class="btn" onclick="openGroup('${g.id}')">${tr.ui.open}</button><button class="btn btn-primary" onclick="graduateGroup('${g.id}')">${ic('award', 'ico-sm')} ${L({ kk: 'Оқуды аяқтады', ru: 'Отметить выпуск', en: 'Mark as graduated' })}</button></div>
          </div></div>`; }).join('')}
        <div class="grid-4">
          <div class="kpi accent-brand"><div class="k-label">${ic('groups', 'ico-sm')} ${L({ kk: 'Бітірген түлектер', ru: 'Выпускники', en: 'Graduates' })}</div><div class="k-val">${m.total}</div><div class="k-foot">${data.groups.filter(g => g.graduated).length} ${L({ kk: 'топ', ru: 'групп', en: 'groups' })}</div></div>
          <div class="kpi accent-ok"><div class="k-label">${ic('userCheck', 'ico-sm')} ${L({ kk: 'Жұмыс тапқандар', ru: 'Нашли работу', en: 'Found work' })}</div><div class="k-val" style="color:var(--ok)">${m.emp}</div><div class="k-foot">${m.rate}%</div></div>
          <div class="kpi accent-gold"><div class="k-label">${ic('wallet', 'ico-sm')} ${L({ kk: 'Орташа жалақы', ru: 'Средняя зарплата', en: 'Average salary' })}</div><div class="k-val">${m.avgSal ? fmtKzt(m.avgSal) : '—'}</div><div class="k-foot">${L({ kk: 'енгізілген деректер бойынша', ru: 'по введённым данным', en: 'from entered data' })}</div></div>
          <div class="kpi accent-bad"><div class="k-label">${ic('applications', 'ico-sm')} ${L({ kk: 'Жаңа өтінімдер', ru: 'Новые отклики', en: 'New applications' })}</div><div class="k-val">${newApps}</div><div class="k-foot">${m.activeVac} ${L({ kk: 'белсенді вакансия', ru: 'активных вакансий', en: 'active vacancies' })}</div></div>
        </div>
        ${queue.length ? `<div class="card mt"><div class="card-head"><h3>${ic('alert')} ${L({ kk: 'Назар аударыңыз', ru: 'Требует внимания', en: 'Needs attention' })}</h3></div>
          ${queue.map(([n, c, label, go]) => `<div class="queue-item"><span class="queue-num" style="background:var(--${c}-soft);color:var(--${c === 'gold' ? 'gold' : c})">${n}</span><span class="grow">${label}</span><button class="btn btn-sm" onclick="${go}">${tr.ui.open}</button></div>`).join('')}</div>` : ''}
        <div class="grid-21 mt">
          <div class="card"><div class="card-head"><div><h3>${ic('groups')} ${L({ kk: 'Топтар бойынша жұмысқа орналасу', ru: 'Трудоустройство по группам', en: 'Employment by group' })}</h3><div class="sub">${L({ kk: 'Топты басып, толық есепті ашыңыз', ru: 'Нажмите на группу, чтобы открыть отчёт', en: 'Click a group to open its report' })}</div></div>
            <div class="legend"><span><i class="dot seg-ok"></i>${L({ kk: 'Тапты', ru: 'Нашли', en: 'Found' })}</span><span><i class="dot seg-bad"></i>${L({ kk: 'Таппады', ru: 'Не нашли', en: 'Not yet' })}</span><span><i class="dot seg-other"></i>${L({ kk: 'Басқа', ru: 'Другое', en: 'Other' })}</span></div></div>
            ${data.groups.map(g => groupBarRow(g)).join('')}</div>
          <div class="card"><div class="card-head"><h3>${ic('analytics')} ${L({ kk: 'Түлектер жағдайы', ru: 'Статус выпускников', en: 'Graduate status' })}</h3></div>${donutStatus(graduatedList())}
            <div style="margin-top:18px;padding-top:14px;border-top:1px solid var(--line)"><div class="strong small" style="margin-bottom:6px">${L({ kk: 'Бітіру жылдары бойынша', ru: 'По годам выпуска', en: 'By graduation year' })}</div>${svgTrend()}</div></div>
        </div>
        <div class="card mt"><div class="card-head"><h3>${ic('applications')} ${L({ kk: 'Соңғы өтінімдер', ru: 'Последние отклики', en: 'Latest applications' })}</h3><button class="btn btn-sm" onclick="navigate({section:'applications'})">${tr.ui.all}</button></div>
          ${data.applications.slice(0, 5).map(appMiniRow).join('') || `<div class="empty">${tr.ui.noData}</div>`}</div>`;
    }
    function groupBarRow(g) {
      const s = groupStats(g.id), n = s.list.length || 1;
      return `<div style="padding:9px 6px;border-radius:10px;cursor:pointer" onclick="openGroup('${g.id}')" onmouseover="this.style.background='var(--surface-2)'" onmouseout="this.style.background=''">
        <div class="between small" style="margin-bottom:6px"><span class="row" style="gap:8px"><b>${esc(g.code)}</b><span class="muted">${tVal('spec', g.spec)}</span>${g.graduated ? '' : `<span class="badge gold">${L({ kk: 'оқу үстінде', ru: 'учится', en: 'studying' })}</span>`}</span><span><b class="num" style="color:${rateColor(s.rate)}">${s.rate}%</b> <span class="muted">${s.yes.length}/${s.list.length}</span></span></div>
        <div class="bar"><span class="seg-ok" style="width:${s.yes.length / n * 100}%"></span><span class="seg-bad" style="width:${s.no.length / n * 100}%"></span><span class="seg-other" style="width:${s.other.length / n * 100}%"></span></div></div>`;
    }
    function appMiniRow(a) {
      const v = byId('vacancies', a.vacancyId), g = byId('graduates', a.graduateId);
      return `<div class="li click" onclick="openApplication('${a.id}')">${avatar(g?.name, 36)}<div class="grow"><div class="li-title ellipsis">${esc(g?.name)}</div><div class="li-sub ellipsis">${esc(v?.name)} — ${esc(ref('employers', v?.employerId))}</div></div><span class="badge gray">${ic('clip', 'ico-sm')} ${(a.docIds || []).length}</span>${stageBadge(a.stage)}</div>`;
    }

    function viewEmployerHome() {
      const e = myEmployer(), tr = t();
      const myVac = data.vacancies.filter(v => v.employerId === ME.employerId);
      const apps = data.applications;
      return `
        <section class="hero enter"><div class="hero-grid">
          <div><div class="row-wrap" style="margin-bottom:12px"><span class="tag">${esc(e?.name)}</span><span class="tag gold">${tr.roles.employer}</span></div>
            <h1>${L({ kk: 'Жас мамандарды осы жерден табыңыз', ru: 'Находите молодых специалистов здесь', en: 'Find young specialists here' })}</h1>
            <p class="lead">${L({ kk: 'Вакансия жариялаңыз — түлектер дипломы мен сертификаттарын тіркеп өтінім береді. Дипломның шынайылығын бір сілтемемен тексересіз.', ru: 'Опубликуйте вакансию — выпускники откликнутся с дипломом и сертификатами. Подлинность диплома проверяется по ссылке.', en: 'Post a vacancy — graduates apply with their diploma and certificates. Check a diploma with one link.' })}</p></div>
          <div class="row-wrap"><button class="btn btn-gold" onclick="openVacancyModal(null)">${ic('plus', 'ico-sm')} ${L({ kk: 'Вакансия жариялау', ru: 'Опубликовать вакансию', en: 'Post a vacancy' })}</button><button class="btn btn-on-dark" onclick="navigate({section:'applications'})">${ic('applications', 'ico-sm')} ${tr.nav.applications}</button></div>
        </div></section>
        <div class="grid-4">
          <div class="kpi accent-brand"><div class="k-label">${ic('vacancies', 'ico-sm')} ${L({ kk: 'Белсенді вакансиялар', ru: 'Активные вакансии', en: 'Active vacancies' })}</div><div class="k-val">${myVac.filter(v => v.status === 'active').length}</div></div>
          <div class="kpi accent-gold"><div class="k-label">${ic('applications', 'ico-sm')} ${L({ kk: 'Жаңа өтінімдер', ru: 'Новые отклики', en: 'New applications' })}</div><div class="k-val">${apps.filter(a => a.stage === 'applied').length}</div></div>
          <div class="kpi accent-brand"><div class="k-label">${ic('messages', 'ico-sm')} ${L({ kk: 'Сұхбатта', ru: 'На собеседовании', en: 'Interviewing' })}</div><div class="k-val">${apps.filter(a => a.stage === 'interview').length}</div></div>
          <div class="kpi accent-ok"><div class="k-label">${ic('userCheck', 'ico-sm')} ${L({ kk: 'Қабылданғандар', ru: 'Принято', en: 'Hired' })}</div><div class="k-val" style="color:var(--ok)">${apps.filter(a => a.stage === 'hired').length}</div></div>
        </div>
        <div class="card mt"><div class="card-head"><h3>${ic('applications')} ${L({ kk: 'Соңғы өтінімдер', ru: 'Последние отклики', en: 'Latest applications' })}</h3><button class="btn btn-sm" onclick="navigate({section:'applications'})">${tr.ui.all}</button></div>
          ${apps.slice(0, 6).map(appMiniRow).join('') || `<div class="empty">${L({ kk: 'Әзірге өтінім жоқ. Вакансия жариялаңыз.', ru: 'Пока нет откликов. Опубликуйте вакансию.', en: 'No applications yet. Post a vacancy.' })}</div>`}</div>`;
    }

    function viewGraduateHome() {
      const g = me(); if (!g) return `<div class="card">${t().ui.noData}</div>`;
      const tr = t(), rd = docReadiness(g.id), apps = appsOf(g.id), job = jobOf(g.id);
      const rec = data.vacancies.filter(v => v.status === 'active' && !myApplicationFor(v.id)).map(v => [v, vacMatch(v, g.specialty)]).sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]);
      return `
        <section class="hero enter"><div class="hero-grid">
          <div><div class="row-wrap" style="margin-bottom:12px"><span class="tag">${esc(g.group)}</span><span class="tag gold">${tVal('spec', g.specialty)}</span></div>
            <h1>${L({ kk: `Сәлем, ${esc(g.name.split(' ')[0])}!`, ru: `Здравствуйте, ${esc(g.name.split(' ')[0])}!`, en: `Hello, ${esc(g.name.split(' ')[0])}!` })}</h1>
            <p class="lead">${L({ kk: 'Дипломыңыз бен сертификаттарыңызды бір рет жүктеңіз де, кез келген вакансияға өтінім беріңіз.', ru: 'Загрузите диплом и сертификаты один раз и откликайтесь на любую вакансию.', en: 'Upload your diploma and certificates once, then apply for any vacancy.' })}</p></div>
          <div class="row-wrap"><button class="btn btn-gold" onclick="navigate({section:'vacancies'})">${ic('vacancies', 'ico-sm')} ${L({ kk: 'Вакансия іздеу', ru: 'Найти вакансию', en: 'Find a vacancy' })}</button><button class="btn btn-on-dark" onclick="navigate({section:'documents'})">${ic('upload', 'ico-sm')} ${L({ kk: 'Құжат жүктеу', ru: 'Загрузить документы', en: 'Upload documents' })}</button></div>
        </div></section>
        <div class="grid-3">
          <div class="card">
            <div class="card-head"><h3>${ic('userCheck')} ${L({ kk: 'Жұмыс мәртебем', ru: 'Мой статус', en: 'My status' })}</h3>${statusBadge(g.status)}</div>
            ${job ? `<div class="panel"><b>${esc(jobCompany(job))}</b><div class="small muted">${esc(job.position || '')}${job.salary ? ', ' + fmtKzt(job.salary) : ''}</div>${!job.confirmed ? `<span class="badge warn" style="margin-top:8px">${L({ kk: 'Кафедра растауын күтуде', ru: 'Ждёт подтверждения кафедры', en: 'Awaiting department confirmation' })}</span>` : ''}</div>` : `<p class="small muted">${L({ kk: 'Жұмыс тапсаңыз, кафедраға осы жерден хабарлаңыз — топ есебі жаңарады.', ru: 'Нашли работу — сообщите кафедре здесь, отчёт группы обновится.', en: 'Found a job? Tell the department here and the group report updates.' })}</p>`}
            <div class="row-wrap" style="margin-top:12px"><button class="btn btn-ok btn-sm" onclick="openEmployModal('${g.id}')">${ic('check', 'ico-sm')} ${L({ kk: 'Жұмыс таптым', ru: 'Я нашёл работу', en: 'I found a job' })}</button><button class="btn btn-sm" onclick="openStatusModal('${g.id}')">${L({ kk: 'Мәртебені өзгерту', ru: 'Изменить статус', en: 'Change status' })}</button></div>
          </div>
          <div class="card"><div class="card-head"><h3>${ic('documents')} ${L({ kk: 'Құжаттарым', ru: 'Мои документы', en: 'My documents' })}</h3><span class="badge ${rd.diploma ? 'ok' : 'warn'}">${[rd.diploma, rd.certificate, rd.cv].filter(Boolean).length}/3</span></div>
            ${readinessChecklist(g.id)}<button class="btn btn-block" style="margin-top:14px" onclick="navigate({section:'documents'})">${ic('upload', 'ico-sm')} ${L({ kk: 'Құжаттарды басқару', ru: 'Управлять документами', en: 'Manage documents' })}</button></div>
          <div class="card"><div class="card-head"><h3>${ic('applications')} ${L({ kk: 'Өтінімдерім', ru: 'Мои отклики', en: 'My applications' })}</h3><span class="badge">${apps.length}</span></div>
            ${apps.slice(0, 3).map(a => { const v = byId('vacancies', a.vacancyId); return `<div class="li click" onclick="openApplication('${a.id}')"><div class="grow"><div class="li-title ellipsis">${esc(v?.name)}</div><div class="li-sub">${esc(ref('employers', v?.employerId))}</div></div>${stageBadge(a.stage)}</div>`; }).join('') || `<div class="empty small">${L({ kk: 'Әзірге өтінім жоқ', ru: 'Пока нет откликов', en: 'No applications yet' })}</div>`}</div>
        </div>
        <div class="card mt"><div class="card-head"><h3>${ic('vacancies')} ${L({ kk: 'Мамандығыңызға сәйкес вакансиялар', ru: 'Вакансии по вашей специальности', en: 'Vacancies matching your specialty' })}</h3><button class="btn btn-sm" onclick="navigate({section:'vacancies'})">${tr.ui.all}</button></div>
          <div class="grid-auto">${rec.map(vacancyCard).join('') || `<div class="empty">${tr.ui.noData}</div>`}</div></div>`;
    }
    function readinessChecklist(gid) {
      const rd = docReadiness(gid);
      return `<div class="checklist">${[['diploma', L({ kk: 'Диплом (міндетті)', ru: 'Диплом (обязательно)', en: 'Diploma (required)' }), true], ['certificate', L({ kk: 'Сертификаттар', ru: 'Сертификаты', en: 'Certificates' })], ['cv', L({ kk: 'Түйіндеме (CV)', ru: 'Резюме (CV)', en: 'CV / Resume' })]].map(([k, label, req]) => `
        <div class="check-item"><span class="check-box ${rd[k] ? 'on' : 'off' + (req ? ' req' : '')}">${rd[k] ? ic('check', 'ico-sm') : ''}</span><span class="${rd[k] ? '' : 'muted'}">${label}</span>${rd[k] ? `<span class="tiny muted" style="margin-left:auto">${docsOf(gid).filter(d => d.kind === k).length}</span>` : ''}</div>`).join('')}</div>`;
    }
