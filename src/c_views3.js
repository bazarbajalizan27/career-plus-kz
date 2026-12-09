
    // =========================================================================
    // 14. PROFILE & ENTITY DETAIL
    // =========================================================================
    function highlightText(txt) {
      const s = esc(txt); if (!profileSearch.trim()) return s;
      const re = new RegExp('(' + esc(profileSearch.trim()).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi');
      return s.replace(re, '<span class="highlight-mark">$1</span>');
    }
    function viewPersonProfile(kind, id) {
      const tr = t(), st = curState();
      if (kind === 'mentor') { navigate({ section: 'people' }); return ''; }
      const p = byId('graduates', id); if (!p) return `<div class="card">${tr.ui.noData}</div>`;
      const canEdit = isStaff() || ME.graduateId === id;
      const pTab = st.profileTab || 'overview', q = profileSearch.trim().toLowerCase(), job = jobOf(id);
      const contact = p.userId && data.contacts.find(c => c.id === p.userId);
      let body = '';
      if (pTab === 'overview') {
        if (profileEditing && canEdit) {
          body = `<form onsubmit="savePersonInline(event,'${id}')"><div class="form-grid">
            ${isStaff() ? `<label>${L({ kk: 'Аты-жөні', ru: 'ФИО', en: 'Name' })}<input class="field" name="name" value="${esc(p.name)}" required></label><label>GPA<input class="field" name="gpa" value="${esc(p.gpa)}"></label><label>${L({ kk: 'Диплом нөмірі', ru: 'Номер диплома', en: 'Diploma no.' })}<input class="field" name="diplomaNo" value="${esc(p.diplomaNo)}"></label>` : ''}
            <label>Email<input class="field" name="email" type="email" value="${esc(p.email)}"></label>
            <label>${L({ kk: 'Телефон', ru: 'Телефон', en: 'Phone' })}<input class="field" name="phone" value="${esc(p.phone)}"></label>
            <label>${L({ kk: 'Қала', ru: 'Город', en: 'City' })}<select class="field" name="city">${CITY_KEYS.map(c => `<option value="${c}" ${p.city === c ? 'selected' : ''}>${tVal('city', c)}</option>`).join('')}</select></label>
            <label class="full">${L({ kk: 'Дағдылар (үтір арқылы)', ru: 'Навыки (через запятую)', en: 'Skills (comma-separated)' })}<input class="field" name="skills" value="${esc((p.skills || []).join(', '))}"></label>
            <label class="full">${L({ kk: 'Өзі туралы', ru: 'О себе', en: 'About' })}<textarea class="field" name="notes" rows="3">${esc(p.notes)}</textarea></label>
          </div><div class="row" style="justify-content:flex-end;margin-top:16px;gap:10px"><button type="button" class="btn" onclick="profileEditing=false;render()">${tr.ui.cancel}</button><button class="btn btn-primary">${tr.ui.save}</button></div></form>`;
        } else {
          const fields = [['Email', p.email], [L({ kk: 'Телефон', ru: 'Телефон', en: 'Phone' }), p.phone], [L({ kk: 'Қала', ru: 'Город', en: 'City' }), tVal('city', p.city)], [L({ kk: 'Мамандық', ru: 'Специальность', en: 'Specialty' }), tVal('spec', p.specialty)], [L({ kk: 'Топ', ru: 'Группа', en: 'Group' }), p.group], [L({ kk: 'Жылы, GPA', ru: 'Год, GPA', en: 'Year, GPA' }), `${p.year}${p.gpa ? ', ' + p.gpa : ''}`], [L({ kk: 'Диплом нөмірі', ru: 'Номер диплома', en: 'Diploma no.' }), p.diplomaNo || '—'], [L({ kk: 'Жұмыс орны', ru: 'Место работы', en: 'Workplace' }), job ? `${jobCompany(job)}${job.position ? ', ' + job.position : ''}` : '—']];
          const ff = q ? fields.filter(([k, v]) => (k + ' ' + v).toLowerCase().includes(q)) : fields;
          body = `<div class="info-grid">${ff.map(([k, v]) => `<div class="info-cell"><div class="k">${esc(k)}</div><div class="v">${highlightText(v || '—')}</div></div>`).join('')}</div>
            ${p.notes ? `<div class="panel mt prose">${highlightText(p.notes)}</div>` : ''}
            <div class="mt"><div class="strong small" style="margin-bottom:8px">${L({ kk: 'Дағдылар', ru: 'Навыки', en: 'Skills' })}</div><div class="row-wrap">${(p.skills || []).map(sk => `<span class="tag-skill">${highlightText(sk)}</span>`).join('') || '<span class="muted small">—</span>'}</div></div>`;
        }
      } else if (pTab === 'docs') {
        const docs = docsOf(id), apps = appsOf(id);
        body = `<div class="grid-2"><div><div class="between" style="margin-bottom:10px"><h4>${L({ kk: 'Құжаттар', ru: 'Документы', en: 'Documents' })}</h4></div>
            ${docs.map(d => `<div class="doc-row">${docIcon(d)}<div class="grow"><div class="li-title ellipsis">${highlightText(d.name)}</div><div class="li-sub">${tVal('docKind', d.kind)}, ${fmtSize(d.size)}</div></div>${d.verified ? `<span class="badge ok">${ic('shield', 'ico-sm')}</span>` : ''}<button class="act" onclick="openDocPreview('${d.id}')" aria-label="${tr.ui.open}">${ic('eye', 'ico-sm')}</button></div>`).join('') || `<div class="empty small">${tr.ui.noData}</div>`}
            ${isStaff() ? `<button class="btn btn-sm mt" onclick="docGradId='${id}';navigate({section:'documents',docTab:'files'})">${ic('upload', 'ico-sm')} ${L({ kk: 'Құжаттарды басқару', ru: 'Управлять документами', en: 'Manage documents' })}</button>` : ''}</div>
          <div><h4 style="margin-bottom:10px">${tr.nav.applications} (${apps.length})</h4>${apps.map(a => { const v = byId('vacancies', a.vacancyId); return `<div class="li click" onclick="openApplication('${a.id}')"><div class="grow"><div class="li-title">${esc(v?.name)}</div><div class="li-sub">${esc(ref('employers', v?.employerId))}, ${fmtDate(a.date)}</div></div>${stageBadge(a.stage)}</div>`; }).join('') || `<div class="empty small">${tr.ui.noData}</div>`}</div></div>`;
      } else if (pTab === 'career') {
        const jobs = data.employment.filter(j => j.graduateId === id);
        body = `${jobs.map(j => `<div class="li"><div class="grow"><div class="li-title">${esc(j.position || '—')}</div><div class="li-sub">${esc(jobCompany(j))}, ${fmtDate(j.date)}${j.contractNo ? ', ' + esc(j.contractNo) : ''} — ${{ staff: L({ kk: 'кафедра енгізген', ru: 'внесла кафедра', en: 'entered by staff' }), self: L({ kk: 'түлек өзі хабарлады', ru: 'сообщил выпускник', en: 'self-reported' }), hired: L({ kk: 'платформа арқылы', ru: 'через платформу', en: 'via platform' }) }[j.source] || ''}</div></div>
            ${j.status === 'working' ? (j.confirmed ? `<span class="badge ok">${j.salary ? fmtKzt(j.salary) : tVal('status', 'employed')}</span>` : isStaff() ? `<button class="btn btn-sm" onclick="confirmJob('${j.id}')">${ic('shield', 'ico-sm')} ${L({ kk: 'Растау', ru: 'Подтвердить', en: 'Confirm' })}</button>` : `<span class="badge warn">${L({ kk: 'расталмаған', ru: 'не подтверждено', en: 'unconfirmed' })}</span>`) : `<span class="badge gray">${L({ kk: 'аяқталған', ru: 'завершено', en: 'ended' })}</span>`}
            ${isStaff() ? `<button class="act del" onclick="if(confirm('${L({ kk: 'Жазбаны жою керек пе?', ru: 'Удалить запись?', en: 'Delete record?' })}'))act(()=>api('DELETE','/api/employment/${j.id}'),t().ui.deleted)">${ic('trash', 'ico-sm')}</button>` : ''}</div>`).join('') || `<div class="empty small">${L({ kk: 'Жұмыс туралы жазба жоқ', ru: 'Записей о работе нет', en: 'No employment records' })}</div>`}`;
      } else if (pTab === 'chat') {
        body = contact ? chatPanel(contact.id) : `<div class="empty">${ic('messages')}<div>${L({ kk: 'Түлек әлі платформаға тіркелмеген. Топ кодын беріңіз — тіркелгеннен кейін хат жаза аласыз.', ru: 'Выпускник ещё не зарегистрирован. Передайте код группы — после регистрации можно будет писать.', en: 'The graduate hasn’t registered yet. Share the group code — then you can message them.' })}</div></div>`;
      }
      const tabs = role() === 'graduate' ? ['overview', 'docs', 'career'] : ['overview', 'docs', 'career', 'chat'];
      const tabLabel = { overview: L({ kk: 'Жалпы', ru: 'Общее', en: 'Overview' }), docs: L({ kk: 'Құжаттар мен өтінімдер', ru: 'Документы и отклики', en: 'Documents & applications' }), career: L({ kk: 'Мансап', ru: 'Карьера', en: 'Career' }), chat: L({ kk: 'Чат', ru: 'Чат', en: 'Chat' }) };
      return `<div class="card enter"><div class="profile-head">
          <div class="row" style="gap:16px">${avatar(p.name, 64)}<div><div class="row-wrap"><h1 style="font-size:24px">${esc(p.name)}</h1>${statusBadge(p.status)}${p.userId ? '' : `<span class="badge gray">${L({ kk: 'тіркелмеген', ru: 'не зарегистрирован', en: 'not registered' })}</span>`}</div>
            <div class="sub">${tVal('spec', p.specialty)} — ${isStaff() ? `<a href="#" onclick="event.preventDefault();openGroup('${p.groupId}')">${esc(p.group)}</a>` : esc(p.group)}, ${tVal('city', p.city)}</div></div></div>
          <div class="row-wrap">
            ${canEdit && pTab === 'overview' ? `<button class="btn" onclick="profileEditing=!profileEditing;render()">${ic('edit', 'ico-sm')} ${tr.ui.edit}</button>` : ''}
            ${isStaff() && statusCat(p.status) !== 'yes' ? `<button class="btn btn-ok" onclick="openEmployModal('${id}')">${ic('check', 'ico-sm')} ${L({ kk: 'Жұмысқа орналасты', ru: 'Трудоустроен', en: 'Got a job' })}</button>` : ''}
            ${isStaff() ? `<button class="btn btn-danger" onclick="deleteGraduate('${id}')" aria-label="${tr.ui.del}">${ic('trash', 'ico-sm')}</button>` : ''}
          </div></div></div>
        <div class="between" style="margin:18px 0 0"><div class="tabs" style="margin-bottom:0;border:0">${tabs.map(tb => `<button class="tab ${pTab === tb ? 'active' : ''}" onclick="navigate({profileTab:'${tb}'})">${tabLabel[tb]}${tb === 'docs' ? ` <span class="cnt">${docsOf(id).length}</span>` : ''}</button>`).join('')}</div>
          <div class="search-field" style="min-width:230px">${ic('search', 'ico-sm')}<input class="field" data-fk="profq" aria-label="search" placeholder="${tr.ui.searchInProf}" value="${esc(profileSearch)}" oninput="profileSearch=this.value;render()"></div></div>
        <div class="card" style="margin-top:12px">${body}</div>`;
    }
    async function savePersonInline(ev, id) {
      ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target));
      if ('skills' in f) f.skills = f.skills.split(',').map(s => s.trim()).filter(Boolean);
      const r = await act(() => api('PATCH', `/api/graduates/${id}`, f), t().ui.saved); if (r) { profileEditing = false; render(); }
    }
    async function deleteGraduate(id) {
      if (!confirm(L({ kk: 'Түлекті және оның құжаттарын жою керек пе?', ru: 'Удалить выпускника и его документы?', en: 'Delete the graduate and their documents?' }))) return;
      const r = await act(() => api('DELETE', `/api/graduates/${id}`), t().ui.deleted); if (r) goBack();
    }

    function viewEntityDetail(type, id) {
      const tr = t(), item = byId(type, id); if (!item) return `<div class="card">${tr.ui.noData}</div>`;
      if (type === 'vacancies') {
        const v = item, emp = byId('employers', v.employerId), mine = myApplicationFor(id);
        const own = role() === 'employer' && v.employerId === ME.employerId;
        const apps = data.applications.filter(a => a.vacancyId === id);
        return `<div class="card enter"><div class="profile-head">
            <div class="row" style="gap:14px">${avatar(emp?.name, 58, '#0A8FC2')}<div><h1 style="font-size:23px">${esc(v.name)}</h1><div class="sub">${esc(emp?.name)}, ${tVal('city', v.city)}, ${tVal('format', v.format)}</div></div></div>
            <div class="row-wrap">${canApply() && v.status === 'active' ? (mine ? `<button class="btn" onclick="openApplication('${mine.id}')">${ic('check', 'ico-sm')} ${tVal('pipe', mine.stage)}</button>` : `<button class="btn btn-primary" onclick="openApplyModal('${id}')">${ic('send', 'ico-sm')} ${tr.ui.apply}</button>`) : ''}
              ${own || isStaff() ? `<button class="btn" onclick="openVacancyModal('${id}')">${ic('edit', 'ico-sm')} ${tr.ui.edit}</button>` : ''}<button class="btn" onclick="goBack()">${ic('left', 'ico-sm')} ${tr.back}</button></div>
          </div></div>
          <div class="grid-21 mt">
            <div class="card">
              <div class="salary" style="font-size:20px">${v.salaryFrom ? fmtKzt(v.salaryFrom) + (v.salaryTo > v.salaryFrom ? ' – ' + fmtKzt(v.salaryTo) : '') : L({ kk: 'Жалақы келісім бойынша', ru: 'Зарплата по договорённости', en: 'Salary negotiable' })}</div>
              <div class="row-wrap" style="margin:10px 0 18px">${v.status === 'closed' ? `<span class="badge gray">${tVal('vacStatus', 'closed')}</span>` : `<span class="badge ok">${tVal('vacStatus', 'active')}</span>`}${v.deadline ? `<span class="badge gray">${ic('clock', 'ico-sm')} ${L({ kk: 'мерзімі', ru: 'до', en: 'until' })} ${fmtDate(v.deadline)}</span>` : ''}<span class="badge gray">${L({ kk: 'жарияланды', ru: 'опубликовано', en: 'posted' })} ${fmtDate(v.posted)}</span></div>
              <h3 style="margin-bottom:8px">${L({ kk: 'Сипаттама', ru: 'Описание', en: 'Description' })}</h3><p class="prose">${esc(v.description || '—')}</p>
              <h3 style="margin:18px 0 8px">${L({ kk: 'Талаптар', ru: 'Требования', en: 'Requirements' })}</h3><p class="prose">${esc(v.requirements || '—')}</p>
            </div>
            <div class="card"><div class="card-head"><h3>${own || isStaff() ? L({ kk: 'Үміткерлер', ru: 'Кандидаты', en: 'Candidates' }) + ` (${apps.length})` : L({ kk: 'Компания', ru: 'Компания', en: 'Company' })}</h3></div>
              ${own || isStaff() ? (apps.map(appMiniRow).join('') || `<div class="empty small">${tr.ui.noData}</div>`) : `<b>${esc(emp?.name)}</b><div class="small muted" style="margin-top:4px">${esc(emp?.sector || '')}, ${tVal('city', emp?.city)}</div>`}
            </div>
          </div>`;
      }
      // employers
      const e = item;
      const jobs = data.employment.filter(j => j.employerId === id && j.status === 'working');
      const vacs = data.vacancies.filter(v => v.employerId === id);
      const acct = (data.users || []).find(u => u.employerId === id);
      return `<div class="card enter"><div class="profile-head">
          <div class="row" style="gap:14px">${avatar(e.name, 58, '#0A8FC2')}<div><div class="row-wrap"><h1 style="font-size:23px">${esc(e.name)}</h1>${e.approved ? '' : `<span class="badge gold">${tVal('uStatus', 'pending')}</span>`}</div><div class="sub">${esc(e.sector || '')}, ${tVal('city', e.city)}</div></div></div>
          <div class="row-wrap">${isStaff() || (role() === 'employer' && ME.employerId === id) ? `<button class="btn" onclick="openEmployerModal('${id}')">${ic('edit', 'ico-sm')} ${tr.ui.edit}</button>` : ''}${acct?.status === 'pending' && isStaff() ? `<button class="btn btn-ok" onclick="setUser('${acct.id}',{status:'active'})">${ic('check', 'ico-sm')} ${L({ kk: 'Растау', ru: 'Подтвердить', en: 'Approve' })}</button>` : ''}<button class="btn" onclick="goBack()">${ic('left', 'ico-sm')} ${tr.back}</button></div>
        </div></div>
        <div class="grid-2 mt">
          <div class="card"><div class="card-head"><h3>${L({ kk: 'Байланыс', ru: 'Контакты', en: 'Contacts' })}</h3></div>
            ${[['HR', e.contact], [L({ kk: 'Телефон', ru: 'Телефон', en: 'Phone' }), e.phone], ['Email', e.email], [L({ kk: 'Аккаунт', ru: 'Аккаунт', en: 'Account' }), acct ? acct.email + ' — ' + tVal('uStatus', acct.status) : '—']].map(([k, v]) => `<div class="between small" style="padding:9px 0;border-bottom:1px solid var(--line)"><span class="muted">${k}</span><b>${esc(v || '—')}</b></div>`).join('')}</div>
          <div class="card"><div class="card-head"><h3>${L({ kk: 'Түлектер мен вакансиялар', ru: 'Выпускники и вакансии', en: 'Graduates & vacancies' })}</h3></div>
            ${jobs.map(j => `<div class="li click" onclick="openPerson('graduate','${j.graduateId}')">${avatar(ref('graduates', j.graduateId), 32)}<div class="grow"><div class="li-title">${esc(ref('graduates', j.graduateId))}</div><div class="li-sub">${esc(j.position || '')}</div></div>${j.salary ? `<span class="badge ok">${fmtKzt(j.salary)}</span>` : ''}</div>`).join('')}
            ${vacs.map(v => `<div class="li click" onclick="openEntity('vacancies','${v.id}')">${ic('vacancies')}<div class="grow"><div class="li-title">${esc(v.name)}</div></div><span class="badge ${v.status === 'active' ? '' : 'gray'}">${tVal('vacStatus', v.status)}</span></div>`).join('')}
            ${!jobs.length && !vacs.length ? `<div class="empty small">${tr.ui.noData}</div>` : ''}</div>
        </div>`;
    }

    // =========================================================================
    // 15. REGISTRY
    // =========================================================================
    function viewRegistry() {
      const tr = t(), tab = curState().regTab || 'graduates', q = listQuery.trim().toLowerCase();
      const tabs = ['graduates', 'employers', 'vacancies', 'employment'];
      const rows = (data[tab] || []).filter(item => {
        if (tab === 'graduates' && listFilter !== 'all' && item.status !== listFilter) return false;
        if (tab === 'graduates' && listFilter2 !== 'all' && item.groupId !== listFilter2) return false;
        if (!q) return true;
        const extra = tab === 'employment' ? ref('graduates', item.graduateId) + ' ' + jobCompany(item) : tab === 'vacancies' ? ref('employers', item.employerId) : '';
        return (JSON.stringify(item) + ' ' + extra).toLowerCase().includes(q);
      });
      const pageSize = 15, totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
      if (listPage >= totalPages) listPage = totalPages - 1;
      const slice = rows.slice(listPage * pageSize, (listPage + 1) * pageSize);
      const H = (...c) => `<tr>${c.map(x => `<th>${x}</th>`).join('')}<th></th></tr>`;
      const N = { name: L({ kk: 'Аты-жөні', ru: 'ФИО', en: 'Name' }), group: L({ kk: 'Топ', ru: 'Группа', en: 'Group' }), city: L({ kk: 'Қала', ru: 'Город', en: 'City' }), status: L({ kk: 'Мәртебе', ru: 'Статус', en: 'Status' }), company: L({ kk: 'Компания', ru: 'Компания', en: 'Company' }), pos: L({ kk: 'Лауазым', ru: 'Должность', en: 'Position' }), sal: L({ kk: 'Жалақы', ru: 'Зарплата', en: 'Salary' }) };
      let thead = '', tbody = '';
      if (tab === 'graduates') {
        thead = H(N.name, N.group, 'GPA', N.city, N.status, L({ kk: 'Аккаунт', ru: 'Аккаунт', en: 'Account' }));
        tbody = slice.map(g => `<tr class="clickable" onclick="openPerson('graduate','${g.id}')"><td><div class="row">${avatar(g.name, 32)}<div><b>${esc(g.name)}</b><div class="tiny muted">${esc(g.email)}</div></div></div></td><td>${esc(g.group)}</td><td class="num">${esc(g.gpa || '—')}</td><td>${tVal('city', g.city)}</td><td>${statusBadge(g.status)}</td><td>${g.userId ? `<span class="badge ok">${ic('check', 'ico-sm')}</span>` : '—'}</td><td onclick="event.stopPropagation()" style="white-space:nowrap"><button class="act" onclick="openPerson('graduate','${g.id}');profileEditing=true;render()" aria-label="${tr.ui.edit}">${ic('edit', 'ico-sm')}</button></td></tr>`).join('');
      } else if (tab === 'employers') {
        thead = H(N.company, 'HR', L({ kk: 'Сала', ru: 'Отрасль', en: 'Sector' }), N.city, N.status);
        tbody = slice.map(e => `<tr class="clickable" onclick="openEntity('employers','${e.id}')"><td><b>${esc(e.name)}</b><div class="tiny muted">${esc(e.email)}</div></td><td>${esc(e.contact)}<div class="tiny muted">${esc(e.phone)}</div></td><td>${e.sector ? `<span class="badge">${esc(e.sector)}</span>` : '—'}</td><td>${tVal('city', e.city)}</td><td>${e.approved ? `<span class="badge ok">${tVal('uStatus', 'active')}</span>` : `<span class="badge gold">${tVal('uStatus', 'pending')}</span>`}</td><td onclick="event.stopPropagation()" style="white-space:nowrap"><button class="act" onclick="openEmployerModal('${e.id}')" aria-label="${tr.ui.edit}">${ic('edit', 'ico-sm')}</button>${role() === 'admin' ? `<button class="act del" onclick="if(confirm('${L({ kk: 'Жою керек пе?', ru: 'Удалить?', en: 'Delete?' })}'))act(()=>api('DELETE','/api/employers/${e.id}'),t().ui.deleted)" aria-label="${tr.ui.del}">${ic('trash', 'ico-sm')}</button>` : ''}</td></tr>`).join('');
      } else if (tab === 'vacancies') {
        thead = H(N.pos, N.company, N.sal, N.city, N.status, L({ kk: 'Өтінім', ru: 'Отклики', en: 'Applied' }));
        tbody = slice.map(v => `<tr class="clickable" onclick="openEntity('vacancies','${v.id}')"><td><b>${esc(v.name)}</b></td><td>${esc(ref('employers', v.employerId))}</td><td class="num">${v.salaryFrom ? fmtKzt(v.salaryFrom) : '—'}</td><td>${tVal('city', v.city)}</td><td><span class="badge ${v.status === 'active' ? 'ok' : 'gray'}">${tVal('vacStatus', v.status)}</span></td><td>${data.applications.filter(a => a.vacancyId === v.id).length}</td><td onclick="event.stopPropagation()"><button class="act" onclick="openVacancyModal('${v.id}')" aria-label="${tr.ui.edit}">${ic('edit', 'ico-sm')}</button></td></tr>`).join('');
      } else {
        thead = H(L({ kk: 'Түлек', ru: 'Выпускник', en: 'Graduate' }), N.company, N.pos, N.sal, L({ kk: 'Дерек көзі', ru: 'Источник', en: 'Source' }), N.status);
        tbody = slice.map(j => `<tr class="clickable" onclick="openPerson('graduate','${j.graduateId}','career')"><td><b>${esc(ref('graduates', j.graduateId))}</b></td><td>${esc(jobCompany(j))}</td><td>${esc(j.position || '—')}</td><td class="num">${j.salary ? fmtKzt(j.salary) : '—'}</td><td class="small">${{ staff: L({ kk: 'кафедра', ru: 'кафедра', en: 'staff' }), self: L({ kk: 'түлек', ru: 'выпускник', en: 'graduate' }), hired: L({ kk: 'платформа', ru: 'платформа', en: 'platform' }) }[j.source] || ''}</td><td>${j.status === 'working' ? (j.confirmed ? `<span class="badge ok">${L({ kk: 'расталған', ru: 'подтверждено', en: 'confirmed' })}</span>` : `<span class="badge warn">${L({ kk: 'расталмаған', ru: 'не подтверждено', en: 'unconfirmed' })}</span>`) : `<span class="badge gray">${L({ kk: 'аяқталған', ru: 'завершено', en: 'ended' })}</span>`}</td><td></td></tr>`).join('');
      }
      const addBtn = { graduates: `openGraduateModal(null)`, employers: `openEmployerModal(null)`, vacancies: `openVacancyModal(null)` }[tab];
      return `<h1 class="enter" style="margin-bottom:14px">${tr.nav.registry}</h1>
        <div class="tabs">${tabs.map(tb => `<button class="tab ${tab === tb ? 'active' : ''}" onclick="navigate({regTab:'${tb}'})">${tr.regTabs[tb]} <span class="cnt">${(data[tb] || []).length}</span></button>`).join('')}</div>
        <div class="card"><div class="card-head"><div class="row-wrap grow">
            <div class="search-field" style="min-width:240px;flex:1;max-width:380px">${ic('search', 'ico-sm')}<input class="field" data-fk="regq" aria-label="search" placeholder="${tr.omniPh}" value="${esc(listQuery)}" oninput="listQuery=this.value;listPage=0;render()"></div>
            ${tab === 'graduates' ? `<select class="field" onchange="listFilter2=this.value;listPage=0;render()" aria-label="group"><option value="all">${L({ kk: 'Барлық топ', ru: 'Все группы', en: 'All groups' })}</option>${data.groups.map(g => `<option value="${g.id}" ${listFilter2 === g.id ? 'selected' : ''}>${esc(g.code)}</option>`).join('')}</select>
              <select class="field" onchange="listFilter=this.value;listPage=0;render()" aria-label="status"><option value="all">${L({ kk: 'Кез келген мәртебе', ru: 'Любой статус', en: 'Any status' })}</option>${STATUS_KEYS.map(s => `<option value="${s}" ${listFilter === s ? 'selected' : ''}>${tVal('status', s)}</option>`).join('')}</select>` : ''}
          </div><div class="row-wrap"><button class="btn" onclick="exportRegistryCSV('${tab}')">${ic('download', 'ico-sm')} ${tr.ui.exportCsv}</button>${addBtn ? `<button class="btn btn-primary" onclick="${addBtn}">${ic('plus', 'ico-sm')} ${tr.ui.add}</button>` : ''}</div></div>
          <div class="table-wrap"><table><thead>${thead}</thead><tbody>${tbody || `<tr><td colspan="8" class="empty">${tr.ui.noData}</td></tr>`}</tbody></table></div>
          <div class="between small muted" style="margin-top:14px"><span>${rows.length} ${L({ kk: 'жазба', ru: 'записей', en: 'records' })} — ${listPage + 1} / ${totalPages}</span>
            <div class="row"><button class="icon-btn" ${listPage === 0 ? 'disabled' : ''} onclick="listPage--;render()" aria-label="prev">${ic('left', 'ico-sm')}</button><button class="icon-btn" ${listPage >= totalPages - 1 ? 'disabled' : ''} onclick="listPage++;render()" aria-label="next">${ic('right', 'ico-sm')}</button></div></div>
        </div>`;
    }
    function exportRegistryCSV(tab) {
      const map = {
        graduates: [['Name', 'Group', 'Specialty', 'Year', 'GPA', 'City', 'Status', 'Email', 'Phone', 'Diploma', 'Account'], g => [g.name, g.group, tVal('spec', g.specialty), g.year, g.gpa, tVal('city', g.city), tVal('status', g.status), g.email, g.phone, g.diplomaNo, g.userId ? 'yes' : 'no']],
        employers: [['Company', 'HR', 'Phone', 'Email', 'City', 'Sector', 'Approved'], e => [e.name, e.contact, e.phone, e.email, tVal('city', e.city), e.sector, e.approved ? 'yes' : 'no']],
        vacancies: [['Title', 'Company', 'City', 'Format', 'Salary from', 'Salary to', 'Deadline', 'Status', 'Applications'], v => [v.name, ref('employers', v.employerId), tVal('city', v.city), tVal('format', v.format), v.salaryFrom, v.salaryTo, v.deadline, tVal('vacStatus', v.status), data.applications.filter(a => a.vacancyId === v.id).length]],
        employment: [['Graduate', 'Group', 'Company', 'Position', 'Salary', 'Start', 'Contract', 'Status', 'Source', 'Confirmed'], j => [ref('graduates', j.graduateId), byId('graduates', j.graduateId)?.group, jobCompany(j), j.position, j.salary, j.date, j.contractNo, j.status, j.source, j.confirmed ? 'yes' : 'no']]
      }[tab];
      downloadCSV([map[0], ...(data[tab] || []).map(map[1])], `career_plus_${tab}.csv`);
    }

    // =========================================================================
    // 16. PEOPLE, MESSAGES, EVENTS, ANALYTICS
    // =========================================================================
    function viewPeople() {
      const tr = t(), q = listQuery.trim().toLowerCase();
      const mentors = data.mentors.filter(m => !q || (m.name + ' ' + m.org + ' ' + m.role + ' ' + (m.skills || []).join(' ')).toLowerCase().includes(q));
      const hr = isStaff() ? data.employers.filter(e => e.contact && (!q || (e.name + ' ' + e.contact).toLowerCase().includes(q))) : [];
      return `<div class="between enter" style="margin-bottom:16px"><h1>${tr.nav.people}</h1><div class="row-wrap">
          <div class="search-field" style="min-width:240px">${ic('search', 'ico-sm')}<input class="field" data-fk="pplq" aria-label="search" placeholder="${tr.omniPh}" value="${esc(listQuery)}" oninput="listQuery=this.value;render()"></div>
          ${isStaff() ? `<button class="btn btn-primary" onclick="openMentorModal()">${ic('plus', 'ico-sm')} ${L({ kk: 'Ментор қосу', ru: 'Добавить ментора', en: 'Add mentor' })}</button>` : ''}</div></div>
        <h3 style="margin-bottom:12px">${tr.ui.mentors}</h3>
        <div class="grid-auto">${mentors.map(m => `<div class="vac-card">
            <div class="row">${avatar(m.name, 48, '#7258F0')}<div class="grow"><h4>${esc(m.name)}</h4><div class="small" style="color:var(--brand)">${esc(m.org)}</div></div>${isStaff() ? `<button class="act del" onclick="if(confirm('${L({ kk: 'Жою керек пе?', ru: 'Удалить?', en: 'Delete?' })}'))act(()=>api('DELETE','/api/mentors/${m.id}'),t().ui.deleted)" aria-label="${tr.ui.del}">${ic('trash', 'ico-sm')}</button>` : ''}</div>
            <div class="small muted">${esc(m.role)}</div>${m.notes ? `<div class="small">${esc(m.notes)}</div>` : ''}
            <div class="row-wrap">${(m.skills || []).slice(0, 4).map(s => `<span class="tag-skill">${esc(s)}</span>`).join('')}</div>
            <div class="row-wrap small" style="margin-top:auto">${m.email ? `<a href="mailto:${esc(m.email)}">${esc(m.email)}</a>` : ''}${m.phone ? `<span class="muted">${esc(m.phone)}</span>` : ''}</div></div>`).join('') || `<div class="card empty">${tr.ui.noData}</div>`}</div>
        ${hr.length ? `<h3 style="margin:24px 0 12px">${tr.ui.hr}</h3><div class="grid-auto">${hr.map(e => `<div class="vac-card" style="cursor:pointer" onclick="openEntity('employers','${e.id}')"><div class="row">${avatar(e.contact, 44, '#0A8FC2')}<div class="grow"><h4>${esc(e.contact)}</h4><div class="small" style="color:var(--brand)">${esc(e.name)}</div></div></div><div class="small muted">${esc(e.phone)}${e.email ? ', ' + esc(e.email) : ''}</div></div>`).join('')}</div>` : ''}`;
    }
    function openMentorModal() {
      showModal(`<div class="modal-head"><h2>${L({ kk: 'Ментор қосу', ru: 'Добавить ментора', en: 'Add mentor' })}</h2><button class="act" onclick="closeModal()">${ic('x')}</button></div>
        <form onsubmit="event.preventDefault();const f=Object.fromEntries(new FormData(this));f.skills=f.skills.split(',').map(s=>s.trim()).filter(Boolean);act(()=>api('POST','/api/mentors',f),t().ui.saved).then(r=>r&&closeModal())">
          <div class="modal-body"><div class="form-grid">
            <label>${L({ kk: 'Аты-жөні', ru: 'ФИО', en: 'Name' })}<input class="field" name="name" required></label><label>${L({ kk: 'Ұйым', ru: 'Организация', en: 'Organisation' })}<input class="field" name="org"></label>
            <label class="full">${L({ kk: 'Рөлі / бағыты', ru: 'Роль / направление', en: 'Role / focus' })}<input class="field" name="role"></label>
            <label>Email<input class="field" name="email" type="email"></label><label>${L({ kk: 'Телефон', ru: 'Телефон', en: 'Phone' })}<input class="field" name="phone"></label>
            <label>${L({ kk: 'Қала', ru: 'Город', en: 'City' })}<select class="field" name="city">${CITY_KEYS.map(c => `<option value="${c}">${tVal('city', c)}</option>`).join('')}</select></label>
            <label>${L({ kk: 'Дағдылар (үтір арқылы)', ru: 'Навыки (через запятую)', en: 'Skills (comma-separated)' })}<input class="field" name="skills"></label>
            <label class="full">${L({ kk: 'Ескертпе', ru: 'Заметка', en: 'Note' })}<textarea class="field" name="notes" rows="2"></textarea></label>
          </div></div><div class="modal-foot"><button type="button" class="btn" onclick="closeModal()">${t().ui.cancel}</button><button class="btn btn-primary">${t().ui.save}</button></div></form>`);
    }

    function chatPanel(cid) {
      const tr = t();
      const msgs = data.messages.filter(m => (m.from === ME.id && m.to === cid) || (m.from === cid && m.to === ME.id));
      if (msgs.some(m => m.to === ME.id && !m.read)) { api('POST', '/api/messages/read', { with: cid }).catch(() => { }); msgs.forEach(m => { if (m.to === ME.id) m.read = true; }); }
      const c = data.contacts.find(x => x.id === cid);
      return `<div class="chat-box" id="chatBox">${msgs.length ? msgs.map(m => `<div class="msg ${m.from === ME.id ? 'me' : 'them'}"><div class="meta">${m.from === ME.id ? esc(ME.name) : esc(c?.name || '')}, ${fmtTime(m.at)}</div><div class="prose" style="color:inherit">${esc(m.text)}</div></div>`).join('') : `<div class="empty">${L({ kk: 'Хат алмасуды бастаңыз', ru: 'Начните переписку', en: 'Start the conversation' })}</div>`}</div>
        <form onsubmit="event.preventDefault();sendMsg('${cid}',this.msg)" class="row"><input class="field grow" name="msg" data-fk="msg-${cid}" aria-label="${tr.ui.msgPh}" placeholder="${tr.ui.msgPh}" maxlength="4000" autocomplete="off"><button class="btn btn-primary" type="submit">${ic('send', 'ico-sm')} ${tr.ui.send}</button></form>`;
    }
    async function sendMsg(cid, input) {
      const text = input.value.trim(); if (!text) return;
      input.value = '';
      try { await api('POST', '/api/messages', { to: cid, text }); await refresh(); render(); } catch (e) { input.value = text; toast(errText(e), 'alert'); }
    }
    function viewMessages() {
      const tr = t();
      const unreadFrom = id => data.messages.filter(m => m.from === id && m.to === ME.id && !m.read).length;
      const lastAt = id => { const l = data.messages.filter(m => m.from === id || m.to === id); return l.length ? l[l.length - 1].at : ''; };
      const threads = data.contacts.filter(c => !msgListQuery.trim() || (c.name + ' ' + c.sub).toLowerCase().includes(msgListQuery.trim().toLowerCase())).sort((a, b) => lastAt(b.id).localeCompare(lastAt(a.id)));
      const active = threads.find(c => c.id === activeChatId) || threads[0];
      if (active) activeChatId = active.id;
      return `<h1 class="enter" style="margin-bottom:16px">${tr.nav.messages}</h1>
        ${data.contacts.length ? `<div class="messenger">
          <div class="card" style="padding:14px"><div class="search-field" style="margin-bottom:10px">${ic('search', 'ico-sm')}<input class="field" data-fk="msgq" aria-label="search" placeholder="${tr.omniPh}" value="${esc(msgListQuery)}" oninput="msgListQuery=this.value;render()"></div>
            <div class="conv-list">${threads.map(c => { const l = data.messages.filter(m => m.from === c.id || m.to === c.id); const un = unreadFrom(c.id); return `
              <div class="conv-item ${c.id === activeChatId ? 'active' : ''}" onclick="activeChatId='${c.id}';render()">${avatar(c.name, 40)}
                <div class="grow"><div class="between"><b class="small ellipsis">${esc(c.name)}</b>${un ? `<span class="badge" style="padding:1px 7px">${un}</span>` : ''}</div><div class="tiny muted ellipsis">${esc(l[l.length - 1]?.text || (t().roles[c.role] + (c.sub && c.sub !== c.role ? ', ' + c.sub : '')))}</div></div></div>`; }).join('')}</div></div>
          <div class="card">${active ? `<div class="between" style="padding-bottom:12px;margin-bottom:12px;border-bottom:1px solid var(--line)"><div class="row">${avatar(active.name, 42)}<div><b>${esc(active.name)}</b><div class="tiny muted">${t().roles[active.role]}${active.sub && active.sub !== active.role ? ', ' + esc(active.sub) : ''}</div></div></div>${active.graduateId && role() !== 'graduate' ? `<button class="btn btn-sm" onclick="openPerson('graduate','${active.graduateId}')">${tr.ui.profile}</button>` : ''}</div>${chatPanel(active.id)}` : ''}</div>
        </div>` : `<div class="card empty">${ic('messages')}<div>${L({ kk: 'Әзірге хат жазатын адам жоқ. Кафедра және өтінім берген компаниялар осында пайда болады.', ru: 'Пока не с кем переписываться. Здесь появятся кафедра и компании, куда вы откликнулись.', en: 'No one to message yet. The department and companies you applied to will appear here.' })}</div></div>`}`;
    }

    function viewEvents() {
      const tr = t(); const up = data.events.filter(e => e.date >= today()), past = data.events.filter(e => e.date < today()).reverse();
      const card = ev => `<div class="vac-card"><div class="row-wrap"><span class="badge">${ic('events', 'ico-sm')} ${fmtDate(ev.date)}</span><span class="badge gray">${tVal('city', ev.city)}</span>${isStaff() ? `<span class="badge violet">${ev.count} ${L({ kk: 'тіркелді', ru: 'записались', en: 'registered' })}</span>` : ''}</div>
          <h3>${esc(ev.title)}</h3>${ev.org ? `<div class="small" style="color:var(--brand)">${esc(ev.org)}</div>` : ''}<p class="small muted">${esc(ev.description)}</p>
          <div class="row" style="margin-top:auto">${ev.date >= today() ? `<button class="btn ${ev.registered ? '' : 'btn-primary'} btn-block" onclick="act(()=>api('POST','/api/events/${ev.id}/register',{}),t().ui.saved)">${ev.registered ? ic('check', 'ico-sm') + ' ' + tr.ui.registered : tr.ui.register}</button>` : ''}${isStaff() ? `<button class="btn btn-danger" onclick="if(confirm('${L({ kk: 'Жою керек пе?', ru: 'Удалить?', en: 'Delete?' })}'))act(()=>api('DELETE','/api/events/${ev.id}'),t().ui.deleted)" aria-label="${tr.ui.del}">${ic('trash', 'ico-sm')}</button>` : ''}</div></div>`;
      return `<div class="between enter" style="margin-bottom:16px"><h1>${tr.nav.events}</h1>${isStaff() ? `<button class="btn btn-primary" onclick="openEventModal()">${ic('plus', 'ico-sm')} ${L({ kk: 'Іс-шара қосу', ru: 'Добавить событие', en: 'Add event' })}</button>` : ''}</div>
        <div class="grid-3">${up.map(card).join('') || `<div class="card empty">${L({ kk: 'Алдағы іс-шара жоқ', ru: 'Предстоящих событий нет', en: 'No upcoming events' })}</div>`}</div>
        ${past.length ? `<h3 style="margin:24px 0 12px" class="muted">${L({ kk: 'Өткен іс-шаралар', ru: 'Прошедшие', en: 'Past events' })}</h3><div class="grid-3" style="opacity:.7">${past.map(card).join('')}</div>` : ''}`;
    }
    function openEventModal() {
      showModal(`<div class="modal-head"><h2>${L({ kk: 'Іс-шара қосу', ru: 'Добавить событие', en: 'Add event' })}</h2><button class="act" onclick="closeModal()">${ic('x')}</button></div>
        <form onsubmit="event.preventDefault();act(()=>api('POST','/api/events',Object.fromEntries(new FormData(this))),t().ui.saved).then(r=>r&&closeModal())">
          <div class="modal-body"><div class="form-grid"><label class="full">${L({ kk: 'Атауы', ru: 'Название', en: 'Title' })}<input class="field" name="title" required></label>
            <label>${L({ kk: 'Күні', ru: 'Дата', en: 'Date' })}<input class="field" name="date" type="date" required></label>
            <label>${L({ kk: 'Қала', ru: 'Город', en: 'City' })}<select class="field" name="city">${CITY_KEYS.map(c => `<option value="${c}">${tVal('city', c)}</option>`).join('')}</select></label>
            <label class="full">${L({ kk: 'Ұйымдастырушы', ru: 'Организатор', en: 'Organiser' })}<input class="field" name="org"></label>
            <label class="full">${L({ kk: 'Сипаттама', ru: 'Описание', en: 'Description' })}<textarea class="field" name="description" rows="3"></textarea></label></div></div>
          <div class="modal-foot"><button type="button" class="btn" onclick="closeModal()">${t().ui.cancel}</button><button class="btn btn-primary">${t().ui.save}</button></div></form>`);
    }

    function viewAnalytics() {
      const tr = t(); const list = graduatedList();
      const specStats = SPEC_KEYS.map(s => { const l = list.filter(g => g.specialty === s); return { s, tot: l.length, yes: l.filter(g => statusCat(g.status) === 'yes').length }; }).filter(x => x.tot).map(x => ({ ...x, rate: Math.round(x.yes / x.tot * 100) })).sort((a, b) => b.rate - a.rate);
      const sal = data.employment.filter(j => j.status === 'working' && j.salary > 0);
      const salBySpec = SPEC_KEYS.map(s => { const l = sal.filter(j => byId('graduates', j.graduateId)?.specialty === s); return { s, n: l.length, avg: l.length ? Math.round(l.reduce((a, j) => a + j.salary, 0) / l.length) : 0 }; }).filter(x => x.n);
      const maxSal = Math.max(1, ...salBySpec.map(x => x.avg));
      const topEmp = Object.entries(data.employment.filter(j => j.status === 'working').reduce((m, j) => { const k = jobCompany(j); m[k] = (m[k] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 8);
      return `<h1 class="enter" style="margin-bottom:16px">${tr.nav.analytics}</h1>
        <div class="grid-21"><div class="card"><div class="card-head"><h3>${ic('pin')} ${L({ kk: 'Түлектер өңірлер бойынша', ru: 'Выпускники по регионам', en: 'Graduates by region' })}</h3></div>${svgKazakhstanMap()}</div>
          <div class="card"><div class="card-head"><h3>${L({ kk: 'Ең көп жұмысқа алатын компаниялар', ru: 'Крупнейшие работодатели', en: 'Top employers' })}</h3></div>
            ${topEmp.map(([n, c]) => `<div class="between small" style="padding:8px 0;border-bottom:1px solid var(--line)"><b>${esc(n)}</b><span class="badge">${c}</span></div>`).join('') || `<div class="empty small">${tr.ui.noData}</div>`}</div></div>
        <div class="grid-2 mt">
          <div class="card"><div class="card-head"><h3>${L({ kk: 'Мамандықтар бойынша жұмысқа орналасу', ru: 'Трудоустройство по специальностям', en: 'Employment by specialty' })}</h3></div>
            ${specStats.map(x => `<div style="margin-bottom:12px"><div class="between small" style="margin-bottom:5px"><b>${tVal('spec', x.s)}</b><span><b style="color:${rateColor(x.rate)}">${x.rate}%</b> <span class="muted">${x.yes}/${x.tot}</span></span></div><div class="bar"><span class="seg-ok" style="width:${x.rate}%"></span></div></div>`).join('') || `<div class="empty small">${tr.ui.noData}</div>`}</div>
          <div class="card"><div class="card-head"><h3>${L({ kk: 'Орташа жалақы мамандық бойынша', ru: 'Средняя зарплата по специальностям', en: 'Average salary by specialty' })}</h3></div>
            ${salBySpec.map(x => `<div style="margin-bottom:12px"><div class="between small" style="margin-bottom:5px"><b>${tVal('spec', x.s)}</b><span>${fmtKzt(x.avg)} <span class="muted">(${x.n})</span></span></div><div class="bar"><span class="seg-brand" style="width:${x.avg / maxSal * 100}%"></span></div></div>`).join('') || `<div class="empty small">${tr.ui.noData}</div>`}</div>
        </div>
        <div class="card mt"><div class="card-head"><div><h3>${ic('download')} ${L({ kk: 'Есептерді жүктеу', ru: 'Выгрузка отчётов', en: 'Export reports' })}</h3><div class="sub">${L({ kk: 'Excel-де ашылатын CSV кестесі.', ru: 'Таблица CSV, открывается в Excel.', en: 'CSV table that opens in Excel.' })}</div></div>
          <div class="row-wrap"><select class="field" onchange="reportKind=this.value" aria-label="report"><option value="all">${L({ kk: 'Барлық түлектер', ru: 'Все выпускники', en: 'All graduates' })}</option><option value="yes">${L({ kk: 'Жұмыс тапқандар', ru: 'Нашли работу', en: 'Found work' })}</option><option value="no">${L({ kk: 'Жұмыс таппағандар', ru: 'Не нашли работу', en: 'No work yet' })}</option></select>
            <button class="btn btn-primary" onclick="exportAnalyticsCSV()">${ic('download', 'ico-sm')} ${tr.ui.exportCsv}</button></div></div></div>`;
    }
    function exportAnalyticsCSV() {
      const list = data.graduates.filter(g => reportKind === 'all' || statusCat(g.status) === reportKind);
      downloadCSV([['Name', 'Group', 'Specialty', 'Year', 'GPA', 'City', 'Status', 'Employer', 'Position', 'Salary', 'Diploma'], ...list.map(g => { const j = jobOf(g.id); return [g.name, g.group, tVal('spec', g.specialty), g.year, g.gpa, tVal('city', g.city), tVal('status', g.status), j ? jobCompany(j) : '', j?.position || '', j?.salary || '', g.diplomaNo]; })], 'career_plus_report.csv');
    }

    // =========================================================================
    // 17. USERS, SETTINGS, ACCOUNT
    // =========================================================================
    function viewUsers() {
      const tr = t(), users = (data.users || []).filter(u => userFilter === 'all' || u.status === userFilter || u.role === userFilter);
      const linked = u => u.graduateId ? (byId('graduates', u.graduateId)?.group || '') : u.employerId ? ref('employers', u.employerId) : '';
      const canTouch = u => u.id !== ME.id && (role() === 'admin' || ['graduate', 'employer'].includes(u.role));
      return `<div class="between enter" style="margin-bottom:16px"><div><h1>${tr.nav.users}</h1><div class="sub">${L({ kk: 'Жаңа тіркелгендерді растаңыз, қажет болса бұғаттаңыз.', ru: 'Подтверждайте новых пользователей, при необходимости блокируйте.', en: 'Approve new sign-ups and block accounts when needed.' })}</div></div>
          ${role() === 'admin' ? `<button class="btn btn-primary" onclick="openStaffModal()">${ic('plus', 'ico-sm')} ${L({ kk: 'Қызметкер қосу', ru: 'Добавить сотрудника', en: 'Add staff member' })}</button>` : ''}</div>
        <div class="row-wrap" style="margin-bottom:14px">${[['all', tr.ui.all], ['pending', tVal('uStatus', 'pending')], ['graduate', tr.roles.graduate], ['employer', tr.roles.employer], ['head', tr.roles.head], ['blocked', tVal('uStatus', 'blocked')]].map(([k, l]) => `<button class="chip ${userFilter === k ? 'active' : ''}" onclick="userFilter='${k}';render()">${l} <span class="cnt">${(data.users || []).filter(u => k === 'all' || u.status === k || u.role === k).length}</span></button>`).join('')}</div>
        <div class="card"><div class="table-wrap"><table>
          <thead><tr><th>${L({ kk: 'Аты-жөні', ru: 'Имя', en: 'Name' })}</th><th>${L({ kk: 'Рөлі', ru: 'Роль', en: 'Role' })}</th><th>${L({ kk: 'Профиль', ru: 'Профиль', en: 'Profile' })}</th><th>${L({ kk: 'Мәртебе', ru: 'Статус', en: 'Status' })}</th><th>${L({ kk: 'Соңғы кіру', ru: 'Последний вход', en: 'Last sign-in' })}</th><th></th></tr></thead>
          <tbody>${users.map(u => `<tr><td><div class="row">${avatar(u.name, 30)}<div><b>${esc(u.name)}</b><div class="tiny muted">${esc(u.email)}</div></div></div></td>
            <td>${role() === 'admin' && u.id !== ME.id ? `<select class="field field-sm" aria-label="role" onchange="setUser('${u.id}',{role:this.value})">${['admin', 'head', 'employer', 'graduate'].map(r => `<option value="${r}" ${u.role === r ? 'selected' : ''} ${(r === 'graduate' && !u.graduateId) || (r === 'employer' && !u.employerId) ? 'disabled' : ''}>${tr.roles[r]}</option>`).join('')}</select>` : tr.roles[u.role]}</td>
            <td class="small">${esc(linked(u))}</td>
            <td><span class="badge ${{ active: 'ok', pending: 'gold', blocked: 'bad' }[u.status]}">${tVal('uStatus', u.status)}</span></td>
            <td class="small muted">${u.lastLogin ? fmtDate(u.lastLogin.slice(0, 10)) : '—'}</td>
            <td style="white-space:nowrap">${canTouch(u) ? `${u.status === 'pending' ? `<button class="btn btn-sm btn-ok" onclick="setUser('${u.id}',{status:'active'})">${ic('check', 'ico-sm')} ${L({ kk: 'Растау', ru: 'Подтвердить', en: 'Approve' })}</button>` : ''}
              ${u.status === 'blocked' ? `<button class="btn btn-sm" onclick="setUser('${u.id}',{status:'active'})">${L({ kk: 'Бұғаттан шығару', ru: 'Разблокировать', en: 'Unblock' })}</button>` : `<button class="btn btn-sm btn-danger" onclick="if(confirm('${L({ kk: 'Бұғаттау керек пе?', ru: 'Заблокировать?', en: 'Block this account?' })}'))setUser('${u.id}',{status:'blocked'})">${L({ kk: 'Бұғаттау', ru: 'Заблокировать', en: 'Block' })}</button>`}
              ${role() === 'admin' ? `<button class="btn btn-sm" onclick="resetPassword('${u.id}')" title="${L({ kk: 'Құпиясөзді қалпына келтіру', ru: 'Сбросить пароль', en: 'Reset password' })}">${ic('key', 'ico-sm')}</button>` : ''}` : ''}</td></tr>`).join('') || `<tr><td colspan="6" class="empty">${tr.ui.noData}</td></tr>`}</tbody></table></div></div>`;
    }
    function setUser(id, patch) { act(() => api('PATCH', `/api/users/${id}`, patch), t().ui.saved); }
    async function resetPassword(id) {
      const u = data.users.find(x => x.id === id);
      if (!confirm(L({ kk: `${u.name} үшін жаңа уақытша құпиясөз жасау керек пе?`, ru: `Создать временный пароль для ${u.name}?`, en: `Create a temporary password for ${u.name}?` }))) return;
      try {
        const r = await api('POST', `/api/users/${id}/reset-password`, {});
        showModal(`<div class="modal-body" style="padding:28px;text-align:center"><h3>${L({ kk: 'Уақытша құпиясөз', ru: 'Временный пароль', en: 'Temporary password' })}</h3><p class="small muted" style="margin:6px 0 14px">${esc(u.email)} — ${L({ kk: 'оны пайдаланушыға жеке беріңіз. Бұл терезе жабылғаннан кейін құпиясөз қайта көрсетілмейді.', ru: 'передайте пользователю лично. После закрытия окна пароль больше не показывается.', en: 'give it to the user privately. It won’t be shown again after you close this.' })}</p>
          <div class="code-box" style="font-size:24px">${esc(r.password)}</div><div class="row" style="justify-content:center;margin-top:16px"><button class="btn" onclick="copyText(${jsq(r.password)})">${ic('copy', 'ico-sm')}</button><button class="btn btn-primary" onclick="closeModal()">${t().ui.close}</button></div></div>`, 'narrow');
      } catch (e) { toast(errText(e), 'alert'); }
    }
    function openStaffModal() {
      showModal(`<div class="modal-head"><h2>${L({ kk: 'Қызметкер қосу', ru: 'Добавить сотрудника', en: 'Add staff member' })}</h2><button class="act" onclick="closeModal()">${ic('x')}</button></div>
        <form onsubmit="event.preventDefault();act(()=>api('POST','/api/users',Object.fromEntries(new FormData(this))),t().ui.saved).then(r=>r&&closeModal())">
          <div class="modal-body"><div class="form-grid"><label>${L({ kk: 'Аты-жөні', ru: 'Имя', en: 'Name' })}<input class="field" name="name" required></label><label>Email<input class="field" name="email" type="email" required></label>
            <label>${L({ kk: 'Рөлі', ru: 'Роль', en: 'Role' })}<select class="field" name="role"><option value="head">${t().roles.head}</option><option value="admin">${t().roles.admin}</option></select></label>
            <label>${L({ kk: 'Бастапқы құпиясөз', ru: 'Начальный пароль', en: 'Initial password' })}<input class="field" name="password" type="text" minlength="8" required></label></div>
            <p class="small muted" style="margin-top:12px">${L({ kk: 'Қызметкер бірінші кіргенде құпиясөзді «Менің аккаунтым» бөлімінде ауыстыруы керек.', ru: 'Сотрудник должен сменить пароль в разделе «Мой аккаунт» после первого входа.', en: 'The staff member should change the password under “My account” after first sign-in.' })}</p></div>
          <div class="modal-foot"><button type="button" class="btn" onclick="closeModal()">${t().ui.cancel}</button><button class="btn btn-primary">${t().ui.save}</button></div></form>`);
    }
    function viewSettings() {
      const tr = t();
      return `<h1 class="enter" style="margin-bottom:16px">${tr.nav.settings}</h1>
        <div class="card"><div class="card-head"><h3>${L({ kk: 'Ұйым', ru: 'Организация', en: 'Organisation' })}</h3></div>
          <form onsubmit="event.preventDefault();act(()=>api('PATCH','/api/settings',Object.fromEntries(new FormData(this))),t().ui.saved)"><div class="form-grid">
            <label>${L({ kk: 'ЖОО атауы', ru: 'Название вуза', en: 'University name' })}<input class="field" name="university" value="${esc(ORG.university)}"></label>
            <label>${L({ kk: 'Оқу жылы', ru: 'Учебный год', en: 'Academic year' })}<input class="field" name="year" value="${esc(ORG.year)}"></label>
          </div><div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn btn-primary">${tr.ui.save}</button></div></form></div>
        <div class="card"><div class="card-head"><div><h3>${ic('download')} ${L({ kk: 'Резервтік көшірме', ru: 'Резервная копия', en: 'Backup' })}</h3><div class="sub">${L({ kk: 'Деректер базасының толық көшірмесі. Жүктелген файлдар сервердегі data/uploads қалтасында — оны да бөлек сақтаңыз.', ru: 'Полная копия базы данных. Загруженные файлы лежат на сервере в папке data/uploads — сохраняйте её отдельно.', en: 'A full copy of the database. Uploaded files live on the server in data/uploads — back that folder up too.' })}</div></div>
          <a class="btn btn-primary" href="/api/admin/backup">${ic('download', 'ico-sm')} ${L({ kk: 'Көшірмені жүктеу', ru: 'Скачать копию', en: 'Download backup' })}</a></div></div>
        <div class="card"><div class="card-head"><h3>${ic('shield')} ${L({ kk: 'Әрекеттер журналы', ru: 'Журнал действий', en: 'Activity log' })}</h3></div>
          <div class="table-wrap" style="max-height:420px;overflow-y:auto"><table><thead><tr><th>${L({ kk: 'Уақыты', ru: 'Время', en: 'Time' })}</th><th>${L({ kk: 'Кім', ru: 'Кто', en: 'Who' })}</th><th>${L({ kk: 'Әрекет', ru: 'Действие', en: 'Action' })}</th><th>${L({ kk: 'Толығырақ', ru: 'Подробно', en: 'Details' })}</th></tr></thead>
            <tbody>${(data.audit || []).map(a => `<tr><td class="small muted" style="white-space:nowrap">${new Date(a.at).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })}</td><td class="small">${esc(a.user)}</td><td class="small"><span class="badge gray">${esc(a.action)}</span></td><td class="small">${esc(a.details)}</td></tr>`).join('')}</tbody></table></div></div>`;
    }
    function viewAccount() {
      const tr = t();
      return `<h1 class="enter" style="margin-bottom:16px">${tr.nav.account}</h1>
        <div class="grid-2">
          <div class="card"><div class="card-head"><h3>${ic('account')} ${L({ kk: 'Профиль', ru: 'Профиль', en: 'Profile' })}</h3></div>
            <form onsubmit="event.preventDefault();act(()=>api('PATCH','/api/me',Object.fromEntries(new FormData(this))),t().ui.saved)"><div class="stack">
              <label class="lbl">${L({ kk: 'Аты-жөні', ru: 'Имя', en: 'Name' })}<input class="field" name="name" value="${esc(ME.name)}" required></label>
              <label class="lbl">Email<input class="field" value="${esc(ME.email)}" disabled></label>
              <label class="lbl">${L({ kk: 'Хабарландыру тілі', ru: 'Язык уведомлений', en: 'Language' })}<select class="field" name="lang">${['kk', 'ru', 'en'].map(l => `<option value="${l}" ${ME.lang === l ? 'selected' : ''}>${{ kk: 'Қазақша', ru: 'Русский', en: 'English' }[l]}</option>`).join('')}</select></label>
              <div class="row-wrap"><span class="badge">${tr.roles[ME.role]}</span></div>
            </div><div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn btn-primary">${tr.ui.save}</button></div></form></div>
          <div class="card"><div class="card-head"><h3>${ic('lock')} ${L({ kk: 'Құпиясөзді ауыстыру', ru: 'Смена пароля', en: 'Change password' })}</h3></div>
            <form onsubmit="changePassword(event)"><div class="stack">
              <label class="lbl">${L({ kk: 'Қазіргі құпиясөз', ru: 'Текущий пароль', en: 'Current password' })}<input class="field" name="current" type="password" required autocomplete="current-password"></label>
              <label class="lbl">${L({ kk: 'Жаңа құпиясөз (кемінде 8 таңба)', ru: 'Новый пароль (не короче 8 символов)', en: 'New password (8+ characters)' })}<input class="field" name="password" type="password" minlength="8" required autocomplete="new-password"></label>
              <label class="lbl">${L({ kk: 'Жаңа құпиясөзді қайталаңыз', ru: 'Повторите новый пароль', en: 'Repeat new password' })}<input class="field" name="password2" type="password" minlength="8" required autocomplete="new-password"></label>
            </div><div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn btn-primary">${L({ kk: 'Ауыстыру', ru: 'Сменить', en: 'Change' })}</button></div></form></div>
        </div>
        <div class="card"><div class="between"><div><b>${L({ kk: 'Жүйеден шығу', ru: 'Выход из системы', en: 'Sign out' })}</b><div class="sub">${L({ kk: 'Ортақ компьютерде жұмыс істесеңіз, әрдайым шығыңыз.', ru: 'Всегда выходите на общем компьютере.', en: 'Always sign out on a shared computer.' })}</div></div><button class="btn btn-danger" onclick="logout()">${ic('logout', 'ico-sm')} ${tr.ui.logout}</button></div></div>`;
    }
    async function changePassword(ev) {
      ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target));
      if (f.password !== f.password2) { toast(L({ kk: 'Жаңа құпиясөздер сәйкес келмейді', ru: 'Новые пароли не совпадают', en: 'New passwords don’t match' }), 'alert'); return; }
      const r = await act(() => api('POST', '/api/me/password', { current: f.current, password: f.password }), L({ kk: 'Құпиясөз ауыстырылды', ru: 'Пароль изменён', en: 'Password changed' }));
      if (r) ev.target.reset();
    }

    // =========================================================================
    // 18. CRUD MODALS
    // =========================================================================
    function showModal(html, cls = '', style = '', onClose = 'closeModal()') {
      document.getElementById('modalLayer').innerHTML = `<div class="modal-bg" onclick="if(event.target===this){${onClose}}"><div class="modal ${cls}" style="${style}" role="dialog" aria-modal="true">${html}</div></div>`;
      setTimeout(() => document.querySelector('#modalLayer input:not([type=hidden]):not([disabled]), #modalLayer select, #modalLayer textarea, #modalLayer button')?.focus(), 30);
    }
    function closeModal() { document.getElementById('modalLayer').innerHTML = ''; applyState = null; }

    function openGraduateModal(id, presetGroup) {
      const gsel = presetGroup || data.groups[0]?.id;
      if (!data.groups.length) { toast(L({ kk: 'Алдымен топ қосыңыз', ru: 'Сначала добавьте группу', en: 'Add a group first' }), 'alert'); return; }
      showModal(`<div class="modal-head"><h2>${L({ kk: 'Студент қосу', ru: 'Добавить студента', en: 'Add student' })}</h2><button class="act" onclick="closeModal()">${ic('x')}</button></div>
        <form onsubmit="event.preventDefault();act(()=>api('POST','/api/graduates',Object.fromEntries(new FormData(this))),t().ui.saved).then(r=>r&&closeModal())">
          <div class="modal-body"><div class="form-grid">
            <label>${L({ kk: 'Аты-жөні', ru: 'ФИО', en: 'Name' })}<input class="field" name="name" required></label>
            <label>${L({ kk: 'Топ', ru: 'Группа', en: 'Group' })}<select class="field" name="groupId">${data.groups.map(g => `<option value="${g.id}" ${gsel === g.id ? 'selected' : ''}>${esc(g.code)}</option>`).join('')}</select></label>
            <label>Email<input class="field" name="email" type="email"></label><label>${L({ kk: 'Телефон', ru: 'Телефон', en: 'Phone' })}<input class="field" name="phone"></label>
            <label>GPA<input class="field" name="gpa"></label><label>${L({ kk: 'Диплом нөмірі', ru: 'Номер диплома', en: 'Diploma no.' })}<input class="field" name="diplomaNo"></label>
            <label>${L({ kk: 'Мәртебе', ru: 'Статус', en: 'Status' })}<select class="field" name="status">${STATUS_KEYS.filter(k => k !== 'employed').map(k => `<option value="${k}" ${k === 'searching' ? 'selected' : ''}>${tVal('status', k)}</option>`).join('')}</select></label>
            <label>${L({ kk: 'Қала', ru: 'Город', en: 'City' })}<select class="field" name="city">${CITY_KEYS.map(c => `<option value="${c}">${tVal('city', c)}</option>`).join('')}</select></label>
          </div></div><div class="modal-foot"><button type="button" class="btn" onclick="closeModal()">${t().ui.cancel}</button><button class="btn btn-primary">${t().ui.save}</button></div></form>`);
    }
    function openEmployerModal(id) {
      const e = id ? byId('employers', id) : null;
      showModal(`<div class="modal-head"><h2>${id ? t().ui.edit : L({ kk: 'Жұмыс беруші қосу', ru: 'Добавить работодателя', en: 'Add employer' })}</h2><button class="act" onclick="closeModal()">${ic('x')}</button></div>
        <form onsubmit="event.preventDefault();const f=Object.fromEntries(new FormData(this));act(()=>${id ? `api('PATCH','/api/employers/${id}',f)` : `api('POST','/api/employers',f)`},t().ui.saved).then(r=>r&&closeModal())">
          <div class="modal-body"><div class="form-grid">
            <label>${L({ kk: 'Компания', ru: 'Компания', en: 'Company' })}<input class="field" name="name" value="${esc(e?.name || '')}" required></label><label>HR<input class="field" name="contact" value="${esc(e?.contact || '')}"></label>
            <label>${L({ kk: 'Телефон', ru: 'Телефон', en: 'Phone' })}<input class="field" name="phone" value="${esc(e?.phone || '')}"></label><label>Email<input class="field" name="email" type="email" value="${esc(e?.email || '')}"></label>
            <label>${L({ kk: 'Сала', ru: 'Отрасль', en: 'Sector' })}<input class="field" name="sector" value="${esc(e?.sector || '')}"></label>
            <label>${L({ kk: 'Қала', ru: 'Город', en: 'City' })}<select class="field" name="city">${CITY_KEYS.map(c => `<option value="${c}" ${e?.city === c ? 'selected' : ''}>${tVal('city', c)}</option>`).join('')}</select></label>
          </div></div><div class="modal-foot"><button type="button" class="btn" onclick="closeModal()">${t().ui.cancel}</button><button class="btn btn-primary">${t().ui.save}</button></div></form>`);
    }
