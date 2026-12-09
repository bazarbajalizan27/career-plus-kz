
    // =========================================================================
    // 10. GROUPS — who found work / who didn't
    // =========================================================================
    function viewGroups() {
      const years = [...new Set(data.groups.map(g => g.year))].sort((a, b) => b - a);
      const list = data.groups.filter(g => groupYear === 'all' || String(g.year) === String(groupYear)).sort((a, b) => b.year - a.year || a.code.localeCompare(b.code));
      const all = list.flatMap(g => groupStats(g.id).list);
      return `
        <div class="between enter" style="margin-bottom:18px">
          <div><h1>${t().nav.groups}</h1><div class="sub">${L({ kk: 'Әр топ бітірген соң кім жұмыс тапқаны, кім таппағаны осында бірден көрінеді.', ru: 'После выпуска группы здесь сразу видно, кто нашёл работу, а кто нет.', en: 'As soon as a group graduates you see who found work and who did not.' })}</div></div>
          <button class="btn btn-primary" onclick="openNewGroupModal()">${ic('plus', 'ico-sm')} ${L({ kk: 'Топ қосу', ru: 'Добавить группу', en: 'Add group' })}</button>
        </div>
        ${data.groups.length ? `<div class="row-wrap" style="margin-bottom:16px">
          <button class="chip ${groupYear === 'all' ? 'active' : ''}" onclick="groupYear='all';render()">${t().ui.all}</button>
          ${years.map(y => `<button class="chip ${String(groupYear) === String(y) ? 'active' : ''}" onclick="groupYear='${y}';render()">${y}</button>`).join('')}
          <span class="muted small" style="margin-left:auto">${all.length} ${L({ kk: 'студент', ru: 'студентов', en: 'students' })}: <b style="color:var(--ok)">${all.filter(g => statusCat(g.status) === 'yes').length}</b> ${L({ kk: 'жұмыста', ru: 'работают', en: 'working' })}, <b style="color:var(--bad)">${all.filter(g => statusCat(g.status) === 'no').length}</b> ${L({ kk: 'іздеуде', ru: 'ищут', en: 'looking' })}</span>
        </div>` : ''}
        <div class="grid-auto">
          ${list.map(g => { const s = groupStats(g.id), n = s.list.length || 1; return `
            <div class="group-card" onclick="openGroup('${g.id}')" tabindex="0" onkeydown="if(event.key==='Enter')openGroup('${g.id}')">
              <div class="between" style="align-items:flex-start"><div><div class="group-code">${esc(g.code)}</div><div class="small muted">${tVal('spec', g.spec)}, ${g.year}</div></div>
                ${g.graduated ? `<span class="badge ok">${ic('award', 'ico-sm')} ${fmtDate(g.gradDate)}</span>` : `<span class="badge gold">${L({ kk: 'Оқу үстінде', ru: 'Обучается', en: 'Studying' })}</span>`}</div>
              <div class="row" style="gap:16px"><span class="ring" style="--p:${s.rate};--c:${rateColor(s.rate)}"><b>${s.rate}%</b></span>
                <div class="stack grow" style="gap:6px">
                  <div class="between small"><span class="row" style="gap:7px"><span class="dot seg-ok"></span>${L({ kk: 'Жұмыс тапты', ru: 'Нашли работу', en: 'Found work' })}</span><b class="num">${s.yes.length}</b></div>
                  <div class="between small"><span class="row" style="gap:7px"><span class="dot seg-bad"></span>${L({ kk: 'Таппады', ru: 'Не нашли', en: 'Not yet' })}</span><b class="num">${s.no.length}</b></div>
                  <div class="between small"><span class="row" style="gap:7px"><span class="dot seg-other"></span>${L({ kk: 'Басқа себеп', ru: 'Другая причина', en: 'Other reason' })}</span><b class="num">${s.other.length}</b></div>
                </div></div>
              <div class="bar"><span class="seg-ok" style="width:${s.yes.length / n * 100}%"></span><span class="seg-bad" style="width:${s.no.length / n * 100}%"></span><span class="seg-other" style="width:${s.other.length / n * 100}%"></span></div>
              <div class="between tiny muted"><span>${esc(g.curator || '')}</span><span>${s.list.filter(x => x.userId).length}/${s.list.length} ${L({ kk: 'тіркелген', ru: 'зарегистр.', en: 'registered' })}</span></div>
            </div>`; }).join('') || `<div class="card empty">${ic('groups')}<div>${L({ kk: 'Әзірге топ жоқ. «Топ қосу» батырмасын басыңыз.', ru: 'Групп пока нет. Нажмите «Добавить группу».', en: 'No groups yet. Click “Add group”.' })}</div></div>`}
        </div>`;
    }

    function viewGroupDetail(id) {
      const g = byId('groups', id); if (!g) return `<div class="card">${t().ui.noData}</div>`;
      const s = groupStats(id), n = s.list.length || 1;
      const sal = s.yes.map(x => jobOf(x.id)).filter(j => j && j.salary > 0);
      const avgSal = sal.length ? Math.round(sal.reduce((a, j) => a + Number(j.salary), 0) / sal.length) : 0;
      const personYes = p => { const j = jobOf(p.id); return `
        <div class="person-row" onclick="openPerson('graduate','${p.id}')">${avatar(p.name, 38)}
          <div class="grow"><div class="li-title ellipsis">${esc(p.name)}</div><div class="li-sub ellipsis">${j ? `${esc(jobCompany(j))}${j.position ? ', ' + esc(j.position) : ''}` : tVal('status', p.status)}</div></div>
          ${j && !j.confirmed ? `<button class="btn btn-sm" onclick="event.stopPropagation();confirmJob('${j.id}')" title="${L({ kk: 'Түлек өзі хабарлады', ru: 'Сообщил сам выпускник', en: 'Self-reported' })}">${ic('shield', 'ico-sm')} ${L({ kk: 'Растау', ru: 'Подтвердить', en: 'Confirm' })}</button>` : j?.salary ? `<span class="badge ok">${fmtKzt(j.salary)}</span>` : `<span class="badge ok">${tVal('status', p.status)}</span>`}
        </div>`; };
      const personNo = p => `
        <div class="person-row" onclick="openPerson('graduate','${p.id}')">${avatar(p.name, 38)}
          <div class="grow"><div class="li-title ellipsis">${esc(p.name)}</div><div class="li-sub">${tVal('status', p.status)}, ${appsOf(p.id).length} ${L({ kk: 'өтінім', ru: 'откликов', en: 'applications' })}, ${docsOf(p.id).length} ${L({ kk: 'құжат', ru: 'док.', en: 'docs' })}${p.userId ? '' : ', ' + L({ kk: 'тіркелмеген', ru: 'не зарегистрирован', en: 'not registered' })}</div></div>
          <button class="btn btn-sm btn-ok" onclick="event.stopPropagation();openEmployModal('${p.id}')">${ic('check', 'ico-sm')} ${L({ kk: 'Жұмысқа орналасты', ru: 'Трудоустроен', en: 'Got a job' })}</button>
        </div>`;
      return `
        <section class="hero enter"><div class="hero-grid">
          <div class="row" style="gap:22px;align-items:center">
            <span class="ring lg on-dark" style="--p:${s.rate};--c:${s.rate >= 75 ? '#2ED47A' : s.rate >= 55 ? '#FFC93C' : '#FF6B6F'};background:conic-gradient(var(--c) calc(var(--p) * 1%), rgba(255,255,255,.12) 0)"><b style="color:#fff">${s.rate}%</b></span>
            <div>
              <div class="row-wrap" style="margin-bottom:10px">${g.graduated ? `<span class="tag gold">${ic('award', 'ico-sm')} ${L({ kk: 'Бітірді', ru: 'Выпуск', en: 'Graduated' })} ${fmtDate(g.gradDate)}</span>` : `<span class="tag">${L({ kk: 'Оқу үстінде', ru: 'Обучается', en: 'Studying' })} — ${g.year}</span>`}${g.curator ? `<span class="tag">${L({ kk: 'Куратор', ru: 'Куратор', en: 'Curator' })}: ${esc(g.curator)}</span>` : ''}</div>
              <h1>${esc(g.code)} — ${tVal('spec', g.spec)}</h1>
              <p class="lead">${L({ kk: `${s.list.length} түлектің ${s.yes.length}-і жұмыс тапты, ${s.no.length}-і әлі таппады, ${s.other.length}-і басқа себеппен (оқу, әскер, декрет).`, ru: `Из ${s.list.length} выпускников ${s.yes.length} нашли работу, ${s.no.length} ещё нет, ${s.other.length} по другим причинам (учёба, армия, декрет).`, en: `Of ${s.list.length} graduates, ${s.yes.length} found work, ${s.no.length} have not yet, ${s.other.length} for other reasons (study, army, leave).` })}</p>
            </div>
          </div>
          <div class="row-wrap no-print">
            ${!g.graduated ? `<button class="btn btn-gold" onclick="graduateGroup('${g.id}')">${ic('award', 'ico-sm')} ${L({ kk: 'Оқуды аяқтады деп белгілеу', ru: 'Отметить выпуск', en: 'Mark as graduated' })}</button>` : ''}
            <button class="btn btn-on-dark" onclick="window.print()">${ic('printer', 'ico-sm')} ${t().ui.printPdf}</button>
            <button class="btn btn-on-dark" onclick="exportGroupCSV('${g.id}')">${ic('download', 'ico-sm')} CSV</button>
            <button class="btn btn-on-dark" onclick="openGroupEditModal('${g.id}')">${ic('edit', 'ico-sm')}</button>
          </div>
        </div></section>
        <div class="grid-4">
          <div class="kpi accent-brand"><div class="k-label">${ic('groups', 'ico-sm')} ${L({ kk: 'Топтағы түлектер', ru: 'Выпускников в группе', en: 'Graduates in group' })}</div><div class="k-val">${s.list.length}</div></div>
          <div class="kpi accent-ok"><div class="k-label">${ic('userCheck', 'ico-sm')} ${L({ kk: 'Жұмыс тапты', ru: 'Нашли работу', en: 'Found work' })}</div><div class="k-val" style="color:var(--ok)">${s.yes.length}</div><div class="k-foot">${s.rate}%</div></div>
          <div class="kpi accent-bad"><div class="k-label">${ic('userX', 'ico-sm')} ${L({ kk: 'Жұмыс таппады', ru: 'Не нашли работу', en: 'No work yet' })}</div><div class="k-val" style="color:var(--bad)">${s.no.length}</div><div class="k-foot">${Math.round(s.no.length / n * 100)}%</div></div>
          <div class="kpi accent-gold"><div class="k-label">${ic('wallet', 'ico-sm')} ${L({ kk: 'Орташа жалақы', ru: 'Средняя зарплата', en: 'Average salary' })}</div><div class="k-val">${avgSal ? fmtKzt(avgSal) : '—'}</div></div>
        </div>
        <div class="card mt no-print" style="padding:16px 20px"><div class="between">
          <div><b>${L({ kk: 'Түлектерді тіркеу коды', ru: 'Код регистрации для выпускников', en: 'Graduate registration code' })}</b><div class="sub">${L({ kk: 'Осы кодты топқа беріңіз: тіркелгенде енгізсе, аккаунт бірден ашылады.', ru: 'Передайте код группе: при регистрации с ним аккаунт откроется сразу.', en: 'Share it with the group: registering with it opens the account at once.' })} ${s.list.filter(x => x.userId).length}/${s.list.length} ${L({ kk: 'тіркелді', ru: 'зарегистрировались', en: 'registered' })}.</div></div>
          <div class="row"><span class="code-box">${esc(g.joinCode || '—')}</span><button class="btn btn-sm" onclick="copyText(${jsq(g.joinCode || '')})">${ic('copy', 'ico-sm')}</button><button class="btn btn-sm" onclick="resetJoinCode('${g.id}')" title="${L({ kk: 'Жаңа код', ru: 'Новый код', en: 'New code' })}">${ic('refresh', 'ico-sm')}</button></div>
        </div></div>
        <div class="split mt">
          <div class="split-col yes"><div class="split-head"><h3>${ic('userCheck')} ${L({ kk: 'Жұмыс тапқандар', ru: 'Нашли работу', en: 'Found work' })}</h3><span class="big-count" style="color:var(--ok)">${s.yes.length}</span></div>
            <div class="split-body">${s.yes.map(personYes).join('') || `<div class="empty small">${t().ui.noData}</div>`}</div></div>
          <div class="split-col no"><div class="split-head"><h3>${ic('userX')} ${L({ kk: 'Жұмыс таппағандар', ru: 'Не нашли работу', en: 'No work yet' })}</h3><span class="big-count" style="color:var(--bad)">${s.no.length}</span></div>
            <div class="split-body">${s.no.map(personNo).join('') || `<div class="empty small">${L({ kk: 'Барлығы жұмыспен қамтылған', ru: 'Все трудоустроены', en: 'Everyone has work' })}</div>`}</div></div>
        </div>
        ${s.other.length ? `<div class="card mt"><div class="card-head"><h3>${ic('clock')} ${L({ kk: 'Басқа себеппен', ru: 'По другим причинам', en: 'Other reasons' })}</h3><span class="badge gray">${s.other.length}</span></div>
          <div class="row-wrap">${s.other.map(p => `<button class="chip" onclick="openPerson('graduate','${p.id}')">${esc(p.name)} <span class="cnt">${tVal('status', p.status)}</span></button>`).join('')}</div></div>` : ''}
        <div class="card mt">
          <div class="card-head"><div><h3>${ic('registry')} ${L({ kk: 'Толық тізім', ru: 'Полный список', en: 'Full list' })}</h3><div class="sub">${L({ kk: 'Мәртебені осы жерден өзгертуге болады — есеп бірден жаңарады.', ru: 'Статус можно менять прямо здесь — отчёт обновится сразу.', en: 'Change a status right here and the report updates instantly.' })}</div></div>
            <button class="btn btn-sm no-print" onclick="openGraduateModal(null,'${g.id}')">${ic('plus', 'ico-sm')} ${L({ kk: 'Студент қосу', ru: 'Добавить студента', en: 'Add student' })}</button></div>
          <div class="table-wrap"><table>
            <thead><tr><th>${L({ kk: 'Аты-жөні', ru: 'ФИО', en: 'Name' })}</th><th>GPA</th><th>${L({ kk: 'Мәртебе', ru: 'Статус', en: 'Status' })}</th><th>${L({ kk: 'Жұмыс орны', ru: 'Место работы', en: 'Workplace' })}</th><th>${L({ kk: 'Құжаттар', ru: 'Документы', en: 'Documents' })}</th><th>${L({ kk: 'Аккаунт', ru: 'Аккаунт', en: 'Account' })}</th></tr></thead>
            <tbody>${s.list.map(p => { const j = jobOf(p.id); return `<tr class="clickable" onclick="openPerson('graduate','${p.id}')">
              <td><div class="row">${avatar(p.name, 30)}<b>${esc(p.name)}</b></div></td><td class="num">${esc(p.gpa || '—')}</td>
              <td onclick="event.stopPropagation()"><select class="field field-sm" aria-label="${L({ kk: 'Мәртебе', ru: 'Статус', en: 'Status' })}" onchange="setGradStatus('${p.id}',this.value)" style="border-color:${statusCat(p.status) === 'yes' ? 'var(--ok)' : statusCat(p.status) === 'no' ? 'var(--bad)' : 'var(--line-2)'}">${STATUS_KEYS.map(k => `<option value="${k}" ${p.status === k ? 'selected' : ''}>${tVal('status', k)}</option>`).join('')}</select></td>
              <td>${j ? `${esc(jobCompany(j))}<div class="tiny muted">${esc(j.position || '')}${!j.confirmed ? ' — ' + L({ kk: 'расталмаған', ru: 'не подтверждено', en: 'unconfirmed' }) : ''}</div>` : '<span class="muted">—</span>'}</td>
              <td><span class="badge gray">${ic('clip', 'ico-sm')} ${docsOf(p.id).length}</span></td>
              <td>${p.userId ? `<span class="badge ok">${ic('check', 'ico-sm')}</span>` : '<span class="muted">—</span>'}</td></tr>`; }).join('')}</tbody>
          </table></div>
        </div>`;
    }

    async function graduateGroup(id) {
      const g = byId('groups', id);
      const r = await act(() => api('POST', `/api/groups/${id}/graduate`, {}));
      if (!r) return;
      if (curState().entityId !== id) openGroup(id);
      confetti();
      toast(L({ kk: `${g.code} бітірді: ${r.yes} жұмыс тапты, ${r.no} таппады`, ru: `${g.code} выпущена: ${r.yes} нашли работу, ${r.no} нет`, en: `${g.code} graduated: ${r.yes} found work, ${r.no} did not` }), 'award');
    }
    function resetJoinCode(id) { act(() => api('POST', `/api/groups/${id}/join-code`, {}), L({ kk: 'Жаңа код жасалды', ru: 'Создан новый код', en: 'New code created' })); }
    function confirmJob(jid) { act(() => api('POST', `/api/employment/${jid}/confirm`, {}), L({ kk: 'Расталды', ru: 'Подтверждено', en: 'Confirmed' })); }
    function setGradStatus(gid, status) {
      const p = byId('graduates', gid);
      if (status === 'employed') { openEmployModal(gid); render(); return; }
      act(() => api('PATCH', `/api/graduates/${gid}`, { status }), t().ui.saved);
    }

    function openEmployModal(gid) {
      const p = byId('graduates', gid); const self = role() === 'graduate';
      showModal(`
        <div class="modal-head"><div><h2>${self ? L({ kk: 'Жұмыс таптым', ru: 'Я нашёл работу', en: 'I found a job' }) : L({ kk: 'Жұмысқа орналасуды тіркеу', ru: 'Запись о трудоустройстве', en: 'Record employment' })}</h2><div class="sub">${esc(p.name)}, ${esc(p.group)}</div></div><button class="act" onclick="closeModal()" aria-label="${t().ui.close}">${ic('x')}</button></div>
        <form onsubmit="saveEmployment(event,'${gid}')">
          <div class="modal-body"><div class="form-grid">
            <label class="full">${L({ kk: 'Компания', ru: 'Компания', en: 'Company' })}<input class="field" name="employerName" list="empList" required placeholder="Kaspi.kz"><datalist id="empList">${data.employers.map(e => `<option value="${esc(e.name)}">`).join('')}</datalist></label>
            <label>${L({ kk: 'Лауазым', ru: 'Должность', en: 'Position' })}<input class="field" name="position" placeholder="Frontend Engineer"></label>
            <label>${L({ kk: 'Жалақы, ₸ (міндетті емес)', ru: 'Зарплата, ₸ (необязательно)', en: 'Salary, ₸ (optional)' })}<input class="field" name="salary" type="number" min="0" step="1000"></label>
            <label>${L({ kk: 'Жұмысқа кірген күні', ru: 'Дата приёма', en: 'Start date' })}<input class="field" name="date" type="date" value="${today()}"></label>
            <label>${L({ kk: 'Еңбек шартының нөмірі', ru: 'Номер трудового договора', en: 'Contract number' })}<input class="field" name="contractNo" placeholder="${L({ kk: 'міндетті емес', ru: 'необязательно', en: 'optional' })}"></label>
          </div>${self ? `<p class="small muted" style="margin-top:12px">${L({ kk: 'Кафедра растағанға дейін есепте «расталмаған» деп көрсетіледі.', ru: 'До подтверждения кафедрой запись помечается как «не подтверждено».', en: 'Shown as “unconfirmed” until the department confirms it.' })}</p>` : ''}</div>
          <div class="modal-foot"><button type="button" class="btn" onclick="closeModal()">${t().ui.cancel}</button><button class="btn btn-ok" type="submit">${ic('check', 'ico-sm')} ${t().ui.save}</button></div>
        </form>`, '', 'width:min(620px,100%)');
    }
    async function saveEmployment(ev, gid) {
      ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target));
      const p = byId('graduates', gid);
      const r = await act(() => api('POST', `/api/graduates/${gid}/employment`, f), L({ kk: `${p.name} жұмыс тапқандар тізіміне қосылды`, ru: `${p.name} — в списке трудоустроенных`, en: `${p.name} moved to “found work”` }));
      if (r) closeModal();
    }
    function openStatusModal(gid) {
      const p = byId('graduates', gid);
      showModal(`<div class="modal-head"><h2>${L({ kk: 'Мәртебені өзгерту', ru: 'Изменить статус', en: 'Change status' })}</h2><button class="act" onclick="closeModal()">${ic('x')}</button></div>
        <div class="modal-body"><div class="stack">${STATUS_KEYS.filter(k => k !== 'employed').map(k => `<label class="doc-row ${p.status === k ? 'selected' : ''}" style="cursor:pointer"><input type="radio" class="cbx" name="st" value="${k}" ${p.status === k ? 'checked' : ''}> ${tVal('status', k)}</label>`).join('')}</div></div>
        <div class="modal-foot"><button class="btn" onclick="closeModal()">${t().ui.cancel}</button><button class="btn btn-primary" onclick="const v=document.querySelector('input[name=st]:checked')?.value;if(v){closeModal();setGradStatus('${gid}',v)}">${t().ui.save}</button></div>`, 'narrow');
    }

    function exportGroupCSV(id) {
      const g = byId('groups', id), s = groupStats(id);
      const rows = [['Name', 'Group', 'Specialty', 'GPA', 'Status', 'Category', 'Employer', 'Position', 'Salary', 'Contract', 'Confirmed']];
      s.list.forEach(p => { const j = jobOf(p.id); rows.push([p.name, g.code, tVal('spec', p.specialty), p.gpa, tVal('status', p.status), { yes: 'Found work', no: 'Not found', other: 'Other' }[statusCat(p.status)], j ? jobCompany(j) : '', j?.position || '', j?.salary || '', j?.contractNo || '', j ? (j.confirmed ? 'yes' : 'no') : '']); });
      downloadCSV(rows, `group_${g.code}_report.csv`);
    }
    function downloadCSV(rows, name) {
      const csv = '﻿' + rows.map(r => r.map(c => { let v = String(c ?? ''); if (/^[=+\-@]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; }).join(',')).join('\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' })); a.download = name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      toast(L({ kk: 'CSV файл жүктелді', ru: 'CSV-файл скачан', en: 'CSV downloaded' }), 'download');
    }

    function openNewGroupModal() {
      showModal(`
        <div class="modal-head"><div><h2>${L({ kk: 'Топ қосу', ru: 'Добавить группу', en: 'Add a group' })}</h2><div class="sub">${L({ kk: 'Тізімді қойыңыз — сақтаған сәтте топ есебі шығады.', ru: 'Вставьте список — отчёт появится сразу после сохранения.', en: 'Paste the list — the report appears as soon as you save.' })}</div></div><button class="act" onclick="closeModal()">${ic('x')}</button></div>
        <form onsubmit="saveNewGroup(event)">
          <div class="modal-body"><div class="form-grid">
            <label>${L({ kk: 'Топ коды', ru: 'Код группы', en: 'Group code' })}<input class="field" name="code" required placeholder="IS-2302" style="text-transform:uppercase"></label>
            <label>${L({ kk: 'Мамандық', ru: 'Специальность', en: 'Specialty' })}<select class="field" name="spec">${SPEC_KEYS.map(s => `<option value="${s}">${tVal('spec', s)}</option>`).join('')}</select></label>
            <label>${L({ kk: 'Бітіру жылы', ru: 'Год выпуска', en: 'Graduation year' })}<input class="field" name="year" type="number" value="${new Date().getFullYear()}"></label>
            <label>${L({ kk: 'Куратор', ru: 'Куратор', en: 'Curator' })}<input class="field" name="curator"></label>
            <label class="full">${L({ kk: 'Студенттер тізімі', ru: 'Список студентов', en: 'Student list' })}
              <textarea class="field" name="students" rows="8" placeholder="Ержан Қалиев — Kaspi.kz — Backend Developer&#10;Аружан Есенова&#10;Дәулет Мұратов — Kolesa Group"></textarea>
              <span class="hint">${L({ kk: 'Әр жолға бір студент. Жұмыс тапқан болса: «Аты-жөні — Компания — Лауазым». Excel-ден бағандарды көшіріп қоюға да болады.', ru: 'Один студент на строку. Если нашёл работу: «ФИО — Компания — Должность». Можно вставить столбцы из Excel.', en: 'One student per line. If employed: “Name — Company — Position”. You can paste columns from Excel.' })}</span></label>
            <label class="full row" style="flex-direction:row;gap:8px;align-items:center"><input type="checkbox" class="cbx" name="graduated" checked> ${L({ kk: 'Топ оқуды аяқтады', ru: 'Группа уже выпустилась', en: 'The group has graduated' })}</label>
          </div></div>
          <div class="modal-foot"><button type="button" class="btn" onclick="closeModal()">${t().ui.cancel}</button><button class="btn btn-primary" type="submit">${ic('check', 'ico-sm')} ${L({ kk: 'Қосу және есепті көру', ru: 'Добавить и показать отчёт', en: 'Add and show report' })}</button></div>
        </form>`);
    }
    async function saveNewGroup(ev) {
      ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target)); f.graduated = !!f.graduated;
      const r = await act(() => api('POST', '/api/groups', f));
      if (!r) return;
      closeModal(); openGroup(r.id);
      const s = groupStats(r.id); if (f.graduated) confetti();
      toast(L({ kk: `${f.code.toUpperCase()}: ${s.yes.length} жұмыс тапты, ${s.no.length} таппады`, ru: `${f.code.toUpperCase()}: ${s.yes.length} нашли работу, ${s.no.length} нет`, en: `${f.code.toUpperCase()}: ${s.yes.length} found work, ${s.no.length} did not` }));
    }
    function openGroupEditModal(id) {
      const g = byId('groups', id);
      showModal(`<div class="modal-head"><h2>${t().ui.edit}: ${esc(g.code)}</h2><button class="act" onclick="closeModal()">${ic('x')}</button></div>
        <form onsubmit="event.preventDefault();const f=Object.fromEntries(new FormData(this));act(()=>api('PATCH','/api/groups/${id}',f),t().ui.saved).then(r=>r&&closeModal())">
          <div class="modal-body"><div class="form-grid">
            <label>${L({ kk: 'Топ коды', ru: 'Код группы', en: 'Group code' })}<input class="field" name="code" value="${esc(g.code)}" required></label>
            <label>${L({ kk: 'Мамандық', ru: 'Специальность', en: 'Specialty' })}<select class="field" name="spec">${SPEC_KEYS.map(s => `<option value="${s}" ${g.spec === s ? 'selected' : ''}>${tVal('spec', s)}</option>`).join('')}</select></label>
            <label>${L({ kk: 'Жылы', ru: 'Год', en: 'Year' })}<input class="field" name="year" type="number" value="${g.year}"></label>
            <label>${L({ kk: 'Куратор', ru: 'Куратор', en: 'Curator' })}<input class="field" name="curator" value="${esc(g.curator || '')}"></label>
          </div></div>
          <div class="modal-foot">${role() === 'admin' ? `<button type="button" class="btn btn-danger" style="margin-right:auto" onclick="if(confirm('${L({ kk: 'Топты жою керек пе?', ru: 'Удалить группу?', en: 'Delete group?' })}'))act(()=>api('DELETE','/api/groups/${id}'),t().ui.deleted).then(r=>{if(r){closeModal();navigate({section:'groups'})}})">${ic('trash', 'ico-sm')} ${t().ui.del}</button>` : ''}<button type="button" class="btn" onclick="closeModal()">${t().ui.cancel}</button><button class="btn btn-primary">${t().ui.save}</button></div>
        </form>`);
    }

    // =========================================================================
    // 11. VACANCIES + APPLY WITH DOCUMENTS
    // =========================================================================
    const canApply = () => role() === 'graduate' || isStaff();
    function myApplicationFor(vacId) { const g = me(); return g ? data.applications.find(a => a.graduateId === g.id && a.vacancyId === vacId && !['rejected', 'withdrawn'].includes(a.stage)) : null; }
    function vacancyCard(v) {
      const emp = byId('employers', v.employerId); const mine = myApplicationFor(v.id);
      const cnt = data.applications.filter(a => a.vacancyId === v.id).length;
      const own = role() === 'employer' && v.employerId === ME.employerId;
      return `<div class="vac-card">
          <div class="row" style="align-items:flex-start">${avatar(emp?.name, 42, '#0A8FC2')}
            <div class="grow"><h4 style="cursor:pointer" onclick="openEntity('vacancies','${v.id}')">${esc(v.name)}</h4><div class="small muted">${esc(emp?.name)}</div></div>
            ${v.status === 'closed' ? `<span class="badge gray">${tVal('vacStatus', 'closed')}</span>` : ''}</div>
          <div class="salary">${v.salaryFrom ? fmtKzt(v.salaryFrom) + (v.salaryTo > v.salaryFrom ? ' – ' + fmtKzt(v.salaryTo) : '') : L({ kk: 'Жалақы келісім бойынша', ru: 'Зарплата по договорённости', en: 'Salary negotiable' })}</div>
          ${v.description ? `<p class="small muted" style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${esc(v.description)}</p>` : ''}
          <div class="row-wrap"><span class="badge">${ic('pin', 'ico-sm')} ${tVal('city', v.city)}</span><span class="badge violet">${tVal('format', v.format)}</span>${v.deadline ? `<span class="badge gray">${ic('clock', 'ico-sm')} ${fmtDate(v.deadline)}</span>` : ''}${(own || isStaff()) && cnt ? `<span class="badge gold">${cnt} ${L({ kk: 'өтінім', ru: 'откл.', en: 'applied' })}</span>` : ''}</div>
          <div class="row" style="margin-top:auto">
            ${own ? `<button class="btn btn-block" onclick="appVacFilter='${v.id}';navigate({section:'applications'})">${ic('applications', 'ico-sm')} ${L({ kk: 'Өтінімдер', ru: 'Отклики', en: 'Applications' })} (${cnt})</button><button class="btn" onclick="openVacancyModal('${v.id}')" aria-label="${t().ui.edit}">${ic('edit', 'ico-sm')}</button>`
              : mine ? `<button class="btn btn-block" onclick="openApplication('${mine.id}')">${ic('check', 'ico-sm')} ${tVal('pipe', mine.stage)}</button>`
              : canApply() ? `<button class="btn btn-primary btn-block" ${v.status === 'closed' ? 'disabled' : ''} onclick="openApplyModal('${v.id}')">${ic('send', 'ico-sm')} ${t().ui.apply}</button>`
              : `<button class="btn btn-block" onclick="openEntity('vacancies','${v.id}')">${t().ui.open}</button>`}
          </div></div>`;
    }
    function viewVacancies() {
      const q = listQuery.trim().toLowerCase();
      let list = data.vacancies.filter(v => (vacCity === 'all' || v.city === vacCity) && (vacFormat === 'all' || v.format === vacFormat) && (!q || (v.name + ' ' + ref('employers', v.employerId) + ' ' + (v.description || '')).toLowerCase().includes(q)));
      if (role() === 'employer') list = list.filter(v => v.employerId === ME.employerId);
      if (role() === 'graduate') { const sp = me()?.specialty; list.sort((a, b) => vacMatch(b, sp) - vacMatch(a, sp)); }
      list.sort((a, b) => (a.status === 'closed') - (b.status === 'closed'));
      const canPost = isStaff() || (role() === 'employer' && myEmployer()?.approved);
      return `
        <div class="between enter" style="margin-bottom:18px">
          <div><h1>${t().nav.vacancies}</h1><div class="sub">${role() === 'employer' ? L({ kk: 'Компанияңыздың вакансиялары', ru: 'Вакансии вашей компании', en: 'Your company’s vacancies' }) : L({ kk: 'Өтінім берген кезде дипломыңыз бен сертификаттарыңызды тіркейсіз.', ru: 'При отклике вы прикладываете диплом и сертификаты.', en: 'Attach your diploma and certificates when you apply.' })}</div></div>
          ${canPost ? `<button class="btn btn-primary" onclick="openVacancyModal(null)">${ic('plus', 'ico-sm')} ${L({ kk: 'Вакансия қосу', ru: 'Добавить вакансию', en: 'Add vacancy' })}</button>` : ''}
        </div>
        <div class="card" style="padding:14px;margin-bottom:18px"><div class="row-wrap">
          <div class="search-field grow" style="min-width:220px">${ic('search', 'ico-sm')}<input class="field" data-fk="vacq" aria-label="search" placeholder="${L({ kk: 'Лауазым немесе компания', ru: 'Должность или компания', en: 'Role or company' })}" value="${esc(listQuery)}" oninput="listQuery=this.value;render()"></div>
          <select class="field" onchange="vacCity=this.value;render()" aria-label="city"><option value="all">${L({ kk: 'Барлық қала', ru: 'Все города', en: 'All cities' })}</option>${CITY_KEYS.map(c => `<option value="${c}" ${vacCity === c ? 'selected' : ''}>${tVal('city', c)}</option>`).join('')}</select>
          <select class="field" onchange="vacFormat=this.value;render()" aria-label="format"><option value="all">${L({ kk: 'Кез келген формат', ru: 'Любой формат', en: 'Any format' })}</option>${['office', 'remote', 'hybrid'].map(f => `<option value="${f}" ${vacFormat === f ? 'selected' : ''}>${tVal('format', f)}</option>`).join('')}</select>
        </div></div>
        <div class="grid-auto">${list.map(vacancyCard).join('') || `<div class="card empty">${ic('vacancies')}<div>${role() === 'employer' ? L({ kk: 'Әлі вакансия жоқ. Біріншісін жариялаңыз.', ru: 'Вакансий пока нет. Опубликуйте первую.', en: 'No vacancies yet. Post your first one.' }) : t().ui.noData}</div></div>`}</div>`;
    }
    function openVacancyModal(id) {
      const v = id ? byId('vacancies', id) : null; const tr = t();
      showModal(`<div class="modal-head"><h2>${id ? tr.ui.edit : L({ kk: 'Жаңа вакансия', ru: 'Новая вакансия', en: 'New vacancy' })}</h2><button class="act" onclick="closeModal()">${ic('x')}</button></div>
        <form onsubmit="saveVacancy(event,'${id || ''}')">
          <div class="modal-body"><div class="form-grid">
            <label class="full">${L({ kk: 'Лауазым', ru: 'Должность', en: 'Position' })}<input class="field" name="name" value="${esc(v?.name || '')}" required></label>
            ${isStaff() ? `<label>${L({ kk: 'Жұмыс беруші', ru: 'Работодатель', en: 'Employer' })}<select class="field" name="employerId" ${id ? 'disabled' : ''}>${data.employers.filter(e => e.approved).map(e => `<option value="${e.id}" ${v?.employerId === e.id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</select></label>` : ''}
            <label>${L({ kk: 'Қала', ru: 'Город', en: 'City' })}<select class="field" name="city">${CITY_KEYS.map(c => `<option value="${c}" ${v?.city === c ? 'selected' : ''}>${tVal('city', c)}</option>`).join('')}</select></label>
            <label>${L({ kk: 'Формат', ru: 'Формат', en: 'Format' })}<select class="field" name="format">${['office', 'remote', 'hybrid'].map(f => `<option value="${f}" ${v?.format === f ? 'selected' : ''}>${tVal('format', f)}</option>`).join('')}</select></label>
            <label>${L({ kk: 'Өтінім қабылдау мерзімі', ru: 'Приём откликов до', en: 'Apply by' })}<input class="field" name="deadline" type="date" value="${esc(v?.deadline || '')}"></label>
            <label>${L({ kk: 'Жалақы (бастап), ₸', ru: 'Зарплата от, ₸', en: 'Salary from, ₸' })}<input class="field" name="salaryFrom" type="number" min="0" step="1000" value="${esc(v?.salaryFrom || '')}"></label>
            <label>${L({ kk: 'Жалақы (дейін), ₸', ru: 'Зарплата до, ₸', en: 'Salary to, ₸' })}<input class="field" name="salaryTo" type="number" min="0" step="1000" value="${esc(v?.salaryTo || '')}"></label>
            <label class="full">${L({ kk: 'Сипаттама', ru: 'Описание', en: 'Description' })}<textarea class="field" name="description" rows="4">${esc(v?.description || '')}</textarea></label>
            <label class="full">${L({ kk: 'Талаптар', ru: 'Требования', en: 'Requirements' })}<textarea class="field" name="requirements" rows="3">${esc(v?.requirements || '')}</textarea></label>
            ${v ? `<label>${L({ kk: 'Мәртебе', ru: 'Статус', en: 'Status' })}<select class="field" name="status">${['active', 'closed'].map(s => `<option value="${s}" ${v.status === s ? 'selected' : ''}>${tVal('vacStatus', s)}</option>`).join('')}</select></label>` : ''}
          </div></div>
          <div class="modal-foot">${v ? `<button type="button" class="btn btn-danger" style="margin-right:auto" onclick="deleteVacancy('${v.id}')">${ic('trash', 'ico-sm')} ${tr.ui.del}</button>` : ''}<button type="button" class="btn" onclick="closeModal()">${tr.ui.cancel}</button><button class="btn btn-primary">${tr.ui.save}</button></div>
        </form>`, 'wide');
    }
    async function saveVacancy(ev, id) {
      ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target));
      const r = await act(() => id ? api('PATCH', `/api/vacancies/${id}`, f) : api('POST', '/api/vacancies', f), t().ui.saved);
      if (r) closeModal();
    }
    async function deleteVacancy(id) {
      if (!confirm(L({ kk: 'Вакансияны жою керек пе? Өтінімдер болса, ол жабылады.', ru: 'Удалить вакансию? Если есть отклики, она будет закрыта.', en: 'Delete the vacancy? If it has applications it will be closed instead.' }))) return;
      const r = await act(() => api('DELETE', `/api/vacancies/${id}`), r => r.closed ? tVal('vacStatus', 'closed') : t().ui.deleted);
      if (r) { closeModal(); if (curState().entityId === id) navigate({ section: 'vacancies' }); }
    }

    // ---- Apply modal ----
    let applyState = null;
    function openApplyModal(vacId) {
      if (!canApply()) return;
      const applicant = me() || graduatedList()[0] || data.graduates[0];
      if (!applicant) return;
      applyState = { vacancyId: vacId, applicantId: applicant.id, letter: '', selected: new Set(docsOf(applicant.id).map(d => d.id)), error: '', busy: false };
      renderApplyModal();
    }
    function renderApplyModal() {
      const st = applyState; if (!st) return;
      const v = byId('vacancies', st.vacancyId), emp = byId('employers', v.employerId), g = byId('graduates', st.applicantId);
      const own = docsOf(g.id), chosen = own.filter(d => st.selected.has(d.id));
      showModal(`
        <div class="modal-head"><div class="row">${avatar(emp?.name, 46, '#0A8FC2')}<div><h2>${esc(v.name)}</h2><div class="sub">${esc(emp?.name)}, ${tVal('city', v.city)}</div></div></div><button class="act" onclick="closeModal()" aria-label="${t().ui.close}">${ic('x')}</button></div>
        <div class="modal-body stack" style="gap:18px">
          ${isStaff() ? `<label class="lbl">${L({ kk: 'Кімнің атынан өтінім', ru: 'От чьего имени отклик', en: 'Apply on behalf of' })}<select class="field" onchange="applyState.applicantId=this.value;applyState.selected=new Set(docsOf(this.value).map(d=>d.id));renderApplyModal()">${data.graduates.map(x => `<option value="${x.id}" ${x.id === g.id ? 'selected' : ''}>${esc(x.name)} — ${esc(x.group)}</option>`).join('')}</select></label>`
            : `<div class="row panel">${avatar(g.name, 38)}<div><b>${esc(g.name)}</b><div class="tiny muted">${esc(g.group)}, ${tVal('spec', g.specialty)}${g.gpa ? ', GPA ' + esc(g.gpa) : ''}</div></div></div>`}
          <div>
            <div class="between" style="margin-bottom:10px"><h4>${L({ kk: 'Тіркелетін құжаттар', ru: 'Прикладываемые документы', en: 'Documents to attach' })}</h4>
              <div class="row-wrap tiny">${['diploma', 'certificate', 'cv'].map(k => { const on = chosen.some(d => d.kind === k); return `<span class="badge ${on ? 'ok' : k === 'diploma' ? 'bad' : 'gray'}">${on ? ic('check', 'ico-sm') : ''} ${tVal('docKind', k)}</span>`; }).join('')}</div></div>
            ${own.length ? own.map(d => `<label class="doc-row ${st.selected.has(d.id) ? 'selected' : ''}" style="cursor:pointer"><input type="checkbox" class="cbx" ${st.selected.has(d.id) ? 'checked' : ''} onchange="toggleApplyDoc('${d.id}')">${docIcon(d)}<div class="grow"><div class="li-title ellipsis">${esc(d.name)}</div><div class="li-sub">${tVal('docKind', d.kind)}, ${fmtSize(d.size)}${d.verified ? ' — ' + L({ kk: 'расталған', ru: 'подтверждён', en: 'verified' }) : ''}</div></div><button type="button" class="act" onclick="event.preventDefault();openDocPreview('${d.id}')" aria-label="${t().ui.open}">${ic('eye', 'ico-sm')}</button></label>`).join('')
              : `<div class="muted small" style="margin-bottom:8px">${L({ kk: 'Әзірге жүктелген құжат жоқ. Диплом мен сертификаттарды төменге сүйреп әкеліңіз.', ru: 'Пока нет документов. Перетащите диплом и сертификаты ниже.', en: 'No documents yet. Drop your diploma and certificates below.' })}</div>`}
            <div style="margin-top:10px">${dropzone('apply')}</div>
          </div>
          <label class="lbl">${L({ kk: 'Ілеспе хат (міндетті емес)', ru: 'Сопроводительное письмо (необязательно)', en: 'Cover letter (optional)' })}<textarea class="field" rows="3" maxlength="3000" oninput="applyState.letter=this.value">${esc(st.letter)}</textarea></label>
          ${st.error ? `<div class="form-error" role="alert">${ic('alert', 'ico-sm')} ${esc(st.error)}</div>` : ''}
        </div>
        <div class="modal-foot"><span class="small muted grow" style="align-self:center">${chosen.length} ${L({ kk: 'құжат тіркелді', ru: 'документов приложено', en: 'documents attached' })}</span>
          <button class="btn" onclick="closeModal()">${t().ui.cancel}</button>
          <button class="btn btn-primary" ${st.busy ? 'disabled' : ''} onclick="submitApplication()">${ic('send', 'ico-sm')} ${L({ kk: 'Өтінімді жіберу', ru: 'Отправить отклик', en: 'Send application' })}</button></div>`, 'wide');
    }
    function toggleApplyDoc(id) { const s = applyState.selected; s.has(id) ? s.delete(id) : s.add(id); applyState.error = ''; renderApplyModal(); }
    async function submitApplication() {
      const st = applyState; if (!st || st.busy) return;
      const chosen = docsOf(st.applicantId).filter(d => st.selected.has(d.id));
      if (!chosen.some(d => d.kind === 'diploma')) { st.error = L(ERR.diploma_required) + '. ' + L({ kk: 'Файлды жоғарыдағы аймаққа жүктеңіз.', ru: 'Загрузите файл в область выше.', en: 'Upload it in the area above.' }); renderApplyModal(); return; }
      st.busy = true; renderApplyModal();
      try {
        await api('POST', '/api/applications', { vacancyId: st.vacancyId, graduateId: st.applicantId, letter: st.letter, docIds: chosen.map(d => d.id) });
        applyState = null; closeModal(); await refresh(); navigate({ section: 'applications' });
        toast(L({ kk: `Өтінім жіберілді: ${chosen.length} құжат тіркелді`, ru: `Отклик отправлен, документов: ${chosen.length}`, en: `Application sent with ${chosen.length} documents` }), 'send');
      } catch (e) { st.busy = false; st.error = errText(e); renderApplyModal(); }
    }

    // ---- Dropzone & uploads ----
    function dropzone(ctx) {
      return `<div class="dropzone" role="button" tabindex="0" ondragover="event.preventDefault();this.classList.add('over')" ondragleave="this.classList.remove('over')" ondrop="event.preventDefault();this.classList.remove('over');handleFiles(event.dataTransfer.files,'${ctx}')" onclick="this.querySelector('input').click()" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.querySelector('input').click()}">
        <div class="dz-ico">${ic('upload')}</div>
        <div class="strong">${L({ kk: 'Файлды осында сүйреңіз немесе таңдау үшін басыңыз', ru: 'Перетащите файлы сюда или нажмите, чтобы выбрать', en: 'Drop files here or click to choose' })}</div>
        <div class="small muted" style="margin-top:4px">${L({ kk: 'Диплом, сертификат, түйіндеме — PDF, JPG, PNG, DOCX, әрқайсысы 10 MB дейін', ru: 'Диплом, сертификаты, резюме — PDF, JPG, PNG, DOCX, до 10 МБ каждый', en: 'Diploma, certificates, CV — PDF, JPG, PNG, DOCX, up to 10 MB each' })}</div>
        <input type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx" hidden onclick="event.stopPropagation()" onchange="handleFiles(this.files,'${ctx}');this.value=''">
      </div>`;
    }
    function guessKind(name) { const n = name.toLowerCase(); if (/диплом|diplom|bachelor|бакалавр/.test(n)) return 'diploma'; if (/cv|resume|резюме|түйіндеме/.test(n)) return 'cv'; if (/transcript|транскрипт|приложение|қосымша/.test(n)) return 'transcript'; return 'certificate'; }
    async function handleFiles(fileList, ctx) {
      const owner = ctx === 'apply' ? applyState?.applicantId : (me()?.id || docGradId); if (!owner) return;
      let added = 0;
      for (const f of [...fileList]) {
        const ext = (f.name.split('.').pop() || '').toLowerCase();
        if (!ALLOWED_EXT.includes(ext)) { toast(`${f.name}: ${L(ERR.unsupported_file)}`, 'alert'); continue; }
        if (f.size > MAX_FILE) { toast(`${f.name}: ${L(ERR.too_large)}`, 'alert'); continue; }
        try { const r = await uploadFile(f, guessKind(f.name), isStaff() ? owner : null); if (ctx === 'apply' && applyState) applyState.selected.add(r.id); added++; }
        catch (e) { toast(`${f.name}: ${errText(e)}`, 'alert'); }
      }
      if (!added) return;
      await refresh();
      if (ctx === 'apply' && applyState) { applyState.error = ''; renderApplyModal(); } else render();
      toast(L({ kk: `${added} файл жүктелді`, ru: `Загружено файлов: ${added}`, en: `${added} file(s) uploaded` }), 'upload');
    }

    // ---- Document preview ----
    function openDocPreview(id) {
      const d = byId('documents', id); if (!d) return;
      const owner = byId('graduates', d.ownerId);
      const back = applyState ? 'renderApplyModal()' : 'closeModal()';
      const url = `/api/documents/${encodeURIComponent(id)}/file`;
      const body = d.type.startsWith('image/') ? `<img src="${url}" alt="${esc(d.name)}" style="max-width:100%;border-radius:12px;display:block;margin:0 auto">`
        : d.type === 'application/pdf' ? `<iframe src="${url}" title="${esc(d.name)}" style="width:100%;height:68vh;border:1px solid var(--line);border-radius:12px"></iframe>`
        : `<div class="empty">${ic('documents')}<div>${L({ kk: 'Бұл форматты алдын ала қарау мүмкін емес — жүктеп алыңыз.', ru: 'Этот формат нельзя просмотреть — скачайте файл.', en: 'This format can’t be previewed — download it.' })}</div></div>`;
      showModal(`
        <div class="modal-head"><div class="row">${docIcon(d)}<div><h3>${esc(d.name)}</h3><div class="sub">${tVal('docKind', d.kind)}, ${fmtSize(d.size)}, ${fmtDate(d.date)}${owner ? ' — ' + esc(owner.name) : ''}</div></div></div><button class="act" onclick="${back}" aria-label="${t().ui.close}">${ic('x')}</button></div>
        <div class="modal-body">${body}</div>
        <div class="modal-foot">
          ${d.verified ? `<span class="badge ok" style="margin-right:auto">${ic('shield', 'ico-sm')} ${L({ kk: 'Кафедра растаған', ru: 'Подтверждён кафедрой', en: 'Verified by department' })}</span>` : `<span class="badge warn" style="margin-right:auto">${L({ kk: 'Тексерілмеген', ru: 'Не проверен', en: 'Not verified' })}</span>`}
          ${isStaff() ? `<button class="btn" onclick="toggleVerify('${d.id}').then(()=>openDocPreview('${d.id}'))">${ic('shield', 'ico-sm')} ${d.verified ? L({ kk: 'Растауды алу', ru: 'Снять подтверждение', en: 'Unverify' }) : L({ kk: 'Растау', ru: 'Подтвердить', en: 'Verify' })}</button>` : ''}
          <a class="btn btn-primary" href="${url}?download=1">${ic('download', 'ico-sm')} ${L({ kk: 'Жүктеп алу', ru: 'Скачать', en: 'Download' })}</a>
          <button class="btn" onclick="${back}">${applyState ? L({ kk: 'Өтінімге оралу', ru: 'Вернуться к отклику', en: 'Back to application' }) : t().ui.close}</button>
        </div>`, 'wide', '', back);
    }
    function toggleVerify(id) { const d = byId('documents', id); return act(() => api('PATCH', `/api/documents/${id}`, { verified: !d.verified }), t().ui.saved); }
    function deleteDoc(id) { if (!confirm(L({ kk: 'Құжатты жою керек пе?', ru: 'Удалить документ?', en: 'Delete this document?' }))) return; act(() => api('DELETE', `/api/documents/${id}`), t().ui.deleted); }
    function setDocKind(id, kind) { act(() => api('PATCH', `/api/documents/${id}`, { kind })); }

    // =========================================================================
    // 12. APPLICATIONS
    // =========================================================================
    function stepper(stage) {
      if (stage === 'rejected' || stage === 'withdrawn') return stageBadge(stage);
      const idx = STAGES.indexOf(stage);
      return `<div class="stepper">${STAGES.map((s, i) => `${i ? `<span class="step-line ${i <= idx ? 'done' : ''}"></span>` : ''}<span class="step ${i < idx ? 'done' : i === idx ? 'cur' : ''}"><span class="s-dot">${i < idx || (i === idx && s === 'hired') ? ic('check', 'ico-sm') : i + 1}</span><span class="hide-mobile">${tVal('pipe', s)}</span></span>`).join('')}</div>`;
    }
    function viewApplications() {
      const tr = t();
      if (role() === 'graduate') {
        const apps = appsOf(ME.graduateId);
        return `<div class="between enter" style="margin-bottom:18px"><div><h1>${L({ kk: 'Менің өтінімдерім', ru: 'Мои отклики', en: 'My applications' })}</h1><div class="sub">${L({ kk: 'Әр өтінімнің қай кезеңде екені. Мәртебе өзгерсе, хабарландыру келеді.', ru: 'Этап каждого отклика. Об изменениях придёт уведомление.', en: 'Where each application stands. You get notified of changes.' })}</div></div>
            <button class="btn btn-primary" onclick="navigate({section:'vacancies'})">${ic('vacancies', 'ico-sm')} ${L({ kk: 'Жаңа өтінім', ru: 'Новый отклик', en: 'New application' })}</button></div>
          ${apps.length ? apps.map(a => { const v = byId('vacancies', a.vacancyId); const docs = (a.docIds || []).map(id => byId('documents', id)).filter(Boolean); return `
            <div class="card"><div class="between"><div class="row">${avatar(ref('employers', v?.employerId), 44, '#0A8FC2')}<div><h3>${esc(v?.name)}</h3><div class="sub">${esc(ref('employers', v?.employerId))}, ${fmtDate(a.date)}</div></div></div>${stepper(a.stage)}</div>
              <div class="row-wrap" style="margin-top:14px">${docs.map(d => `<button class="chip" onclick="openDocPreview('${d.id}')">${ic('clip', 'ico-sm')} ${esc(tVal('docKind', d.kind))}</button>`).join('')}<button class="btn btn-sm btn-ghost" style="margin-left:auto" onclick="openApplication('${a.id}')">${tr.ui.open}</button></div></div>`; }).join('')
            : `<div class="card empty">${ic('applications')}<div>${L({ kk: 'Әзірге өтінім жоқ. Вакансияны таңдап, дипломыңызды тіркеңіз.', ru: 'Откликов пока нет. Выберите вакансию и приложите диплом.', en: 'No applications yet. Pick a vacancy and attach your diploma.' })}</div><button class="btn btn-primary" style="margin-top:12px" onclick="navigate({section:'vacancies'})">${tr.nav.vacancies}</button></div>`}`;
      }
      let apps = data.applications;
      const vacOptions = [...new Set(apps.map(a => a.vacancyId))].map(id => byId('vacancies', id)).filter(Boolean);
      if (appVacFilter !== 'all') apps = apps.filter(a => a.vacancyId === appVacFilter);
      const closed = apps.filter(a => a.stage === 'rejected' || a.stage === 'withdrawn');
      return `
        <div class="between enter" style="margin-bottom:18px"><div><h1>${tr.nav.applications}</h1><div class="sub">${L({ kk: 'Үміткердің картасын ашып, тіркелген диплом мен сертификаттарды қараңыз.', ru: 'Откройте карточку кандидата, чтобы увидеть диплом и сертификаты.', en: 'Open a candidate card to view the diploma and certificates.' })}</div></div>
          <div class="row-wrap"><select class="field" onchange="appVacFilter=this.value;render()" aria-label="vacancy"><option value="all">${L({ kk: 'Барлық вакансия', ru: 'Все вакансии', en: 'All vacancies' })}</option>${vacOptions.map(v => `<option value="${v.id}" ${appVacFilter === v.id ? 'selected' : ''}>${esc(v.name)} — ${esc(ref('employers', v.employerId))}</option>`).join('')}</select>
            <button class="btn" onclick="exportApplicationsCSV()">${ic('download', 'ico-sm')} CSV</button></div></div>
        ${data.applications.length ? `<div class="kanban">${STAGES.map(sg => { const items = apps.filter(a => a.stage === sg); return `
          <div class="k-col"><div class="k-col-head"><b class="small">${tVal('pipe', sg)}</b><span class="badge ${sg === 'hired' ? 'ok' : 'gray'}">${items.length}</span></div>
            ${items.map(a => { const g = byId('graduates', a.graduateId), v = byId('vacancies', a.vacancyId); const docs = (a.docIds || []).map(id => byId('documents', id)).filter(Boolean); const hasDip = docs.some(d => d.kind === 'diploma'); return `
              <div class="k-card" tabindex="0" onclick="openApplication('${a.id}')" onkeydown="if(event.key==='Enter')openApplication('${a.id}')">
                <div class="row">${avatar(g?.name, 32)}<div class="grow"><div class="li-title ellipsis">${esc(g?.name)}</div><div class="li-sub ellipsis">${esc(g?.group)}${g?.gpa ? ', GPA ' + esc(g.gpa) : ''}</div></div></div>
                <div class="small" style="margin:8px 0 2px">${esc(v?.name)}</div><div class="tiny muted">${esc(ref('employers', v?.employerId))}, ${fmtDate(a.date)}</div>
                <div class="row-wrap" style="margin-top:10px;gap:6px"><span class="badge ${hasDip ? 'ok' : 'bad'}">${hasDip ? ic('check', 'ico-sm') : ic('x', 'ico-sm')} ${tVal('docKind', 'diploma')}</span><span class="badge gray">${ic('clip', 'ico-sm')} ${docs.length}</span></div>
              </div>`; }).join('') || `<div class="tiny muted" style="padding:6px">${L({ kk: 'Бос', ru: 'Пусто', en: 'Empty' })}</div>`}
          </div>`; }).join('')}</div>` : `<div class="card empty">${ic('applications')}<div>${L({ kk: 'Әзірге өтінім келмеген.', ru: 'Откликов пока нет.', en: 'No applications yet.' })}</div></div>`}
        ${closed.length ? `<div class="small muted mt">${L({ kk: 'Жабылған', ru: 'Закрытые', en: 'Closed' })}: ${closed.map(a => `<button class="crumb" onclick="openApplication('${a.id}')">${esc(ref('graduates', a.graduateId))} (${tVal('pipe', a.stage)})</button>`).join('')}</div>` : ''}`;
    }
    function openApplication(id) {
      const a = byId('applications', id); if (!a) return;
      const g = byId('graduates', a.graduateId), v = byId('vacancies', a.vacancyId);
      const docs = (a.docIds || []).map(x => byId('documents', x)).filter(Boolean);
      const canMove = role() !== 'graduate', open = !['hired', 'rejected', 'withdrawn'].includes(a.stage);
      const idx = STAGES.indexOf(a.stage), next = STAGES[idx + 1];
      const contact = g?.userId && data.contacts.find(c => c.id === g.userId);
      showModal(`
        <div class="modal-head"><div class="row">${avatar(g?.name, 50)}<div><h2>${esc(g?.name)}</h2><div class="sub">${esc(g?.group)}, ${tVal('spec', g?.specialty)}${g?.gpa ? ', GPA ' + esc(g.gpa) : ''}</div></div></div><button class="act" onclick="closeModal()" aria-label="${t().ui.close}">${ic('x')}</button></div>
        <div class="modal-body stack" style="gap:18px">
          <div class="panel between"><div><div class="tiny muted">${L({ kk: 'Вакансия', ru: 'Вакансия', en: 'Vacancy' })}</div><b>${esc(v?.name)}</b> — ${esc(ref('employers', v?.employerId))}</div>${stepper(a.stage)}</div>
          ${role() !== 'graduate' && (g?.email || g?.phone) ? `<div class="row-wrap small">${g.email ? `<span class="badge gray">${esc(g.email)}</span>` : ''}${g.phone ? `<span class="badge gray">${esc(g.phone)}</span>` : ''}</div>` : ''}
          <div><h4 style="margin-bottom:10px">${L({ kk: 'Тіркелген құжаттар', ru: 'Приложенные документы', en: 'Attached documents' })} (${docs.length})</h4>
            ${docs.map(d => `<div class="doc-row">${docIcon(d)}<div class="grow"><div class="li-title ellipsis">${esc(d.name)}</div><div class="li-sub">${tVal('docKind', d.kind)}, ${fmtSize(d.size)}</div></div>${d.verified ? `<span class="badge ok">${ic('shield', 'ico-sm')} ${L({ kk: 'Расталған', ru: 'Подтверждён', en: 'Verified' })}</span>` : `<span class="badge warn">${L({ kk: 'Тексерілмеген', ru: 'Не проверен', en: 'Unverified' })}</span>`}<button class="btn btn-sm" onclick="openDocPreview('${d.id}')">${ic('eye', 'ico-sm')} ${t().ui.open}</button></div>`).join('') || `<div class="muted small">${t().ui.noData}</div>`}
            ${g?.verifyCode && role() !== 'graduate' ? `<a class="btn btn-sm btn-ghost" style="margin-top:8px" href="${verifyUrl(g.verifyCode)}" target="_blank" rel="noopener">${ic('link', 'ico-sm')} ${L({ kk: 'Дипломды тізілімнен тексеру', ru: 'Проверить диплом по реестру', en: 'Check diploma in the registry' })}</a>` : ''}</div>
          ${a.letter ? `<div><h4 style="margin-bottom:6px">${L({ kk: 'Ілеспе хат', ru: 'Сопроводительное письмо', en: 'Cover letter' })}</h4><div class="panel prose">${esc(a.letter)}</div></div>` : ''}
        </div>
        <div class="modal-foot">
          ${isStaff() ? `<button class="btn" style="margin-right:auto" onclick="closeModal();openPerson('graduate','${g.id}')">${t().ui.profile}</button>` : contact ? `<button class="btn" style="margin-right:auto" onclick="closeModal();activeChatId='${contact.id}';navigate({section:'messages'})">${ic('messages', 'ico-sm')} ${t().ui.chat}</button>` : '<span style="margin-right:auto"></span>'}
          ${canMove && open ? `<button class="btn btn-danger" onclick="setStage('${a.id}','rejected')">${ic('x', 'ico-sm')} ${L({ kk: 'Бас тарту', ru: 'Отказать', en: 'Reject' })}</button>
            <button class="btn ${next === 'hired' ? 'btn-ok' : 'btn-primary'}" onclick="setStage('${a.id}','${next}')">${next === 'hired' ? ic('check', 'ico-sm') + ' ' + L({ kk: 'Жұмысқа қабылдау', ru: 'Принять на работу', en: 'Hire' }) : L({ kk: 'Келесі кезең', ru: 'Следующий этап', en: 'Next stage' }) + ': ' + tVal('pipe', next)}</button>` : ''}
          ${!canMove && open ? `<button class="btn btn-danger" onclick="if(confirm('${L({ kk: 'Өтінімді кері қайтару керек пе?', ru: 'Отозвать отклик?', en: 'Withdraw this application?' })}'))setStage('${a.id}','withdrawn')">${L({ kk: 'Кері қайтару', ru: 'Отозвать', en: 'Withdraw' })}</button>` : ''}
          <button class="btn" onclick="closeModal()">${t().ui.close}</button>
        </div>`, 'wide');
    }
    async function setStage(id, stage) {
      const a = byId('applications', id), g = byId('graduates', a.graduateId);
      const r = await act(() => api('PATCH', `/api/applications/${id}`, { stage }), stage === 'hired' ? L({ kk: `${g.name} жұмысқа қабылданды — топ есебі жаңартылды`, ru: `${g.name} принят(а) — отчёт группы обновлён`, en: `${g.name} hired — group report updated` }) : tVal('pipe', stage));
      if (r) closeModal();
    }
    function exportApplicationsCSV() {
      const rows = [['Applicant', 'Group', 'Vacancy', 'Company', 'Stage', 'Date', 'Documents']];
      data.applications.forEach(a => { const v = byId('vacancies', a.vacancyId); rows.push([ref('graduates', a.graduateId), byId('graduates', a.graduateId)?.group, v?.name, ref('employers', v?.employerId), tVal('pipe', a.stage), a.date, (a.docIds || []).map(id => byId('documents', id)?.name).filter(Boolean).join('; ')]); });
      downloadCSV(rows, 'applications.csv');
    }

    // =========================================================================
    // 13. DOCUMENTS
    // =========================================================================
    function viewDocuments() {
      const tr = t(), tab = curState().docTab || 'files', own = me();
      if (!own && (!docGradId || !byId('graduates', docGradId))) docGradId = data.graduates[0]?.id;
      const g = own || byId('graduates', docGradId);
      if (!g) return `<div class="card empty">${tr.ui.noData}</div>`;
      const docs = docsOf(g.id), job = jobOf(g.id);
      let body = '';
      if (tab === 'files') {
        body = `<div class="grid-21"><div>${dropzone('library')}<div class="mt">
            ${docs.length ? docs.map(d => `<div class="doc-row">${docIcon(d)}<div class="grow"><div class="li-title ellipsis">${esc(d.name)}</div><div class="li-sub">${fmtSize(d.size)}, ${fmtDate(d.date)}</div></div>
              <select class="field field-sm" aria-label="${L({ kk: 'Құжат түрі', ru: 'Тип документа', en: 'Document type' })}" onchange="setDocKind('${d.id}',this.value)">${DOC_KINDS.map(k => `<option value="${k}" ${d.kind === k ? 'selected' : ''}>${tVal('docKind', k)}</option>`).join('')}</select>
              ${d.verified ? `<span class="badge ok hide-mobile" title="${L({ kk: 'Расталған', ru: 'Подтверждён', en: 'Verified' })}">${ic('shield', 'ico-sm')}</span>` : ''}
              <button class="act" title="${tr.ui.open}" onclick="openDocPreview('${d.id}')">${ic('eye', 'ico-sm')}</button>
              ${isStaff() ? `<button class="act" title="${L({ kk: 'Растау', ru: 'Подтвердить', en: 'Verify' })}" onclick="toggleVerify('${d.id}')">${ic('shield', 'ico-sm')}</button>` : ''}
              <button class="act del" title="${tr.ui.del}" onclick="deleteDoc('${d.id}')">${ic('trash', 'ico-sm')}</button></div>`).join('')
              : `<div class="empty">${ic('documents')}<div>${L({ kk: 'Құжат жоқ. Дипломнан бастаңыз.', ru: 'Документов нет. Начните с диплома.', en: 'No documents. Start with the diploma.' })}</div></div>`}
          </div></div>
          <div class="stack" style="align-content:start;gap:16px">
            <div class="card"><h4 style="margin-bottom:12px">${L({ kk: 'Өтінімге дайындық', ru: 'Готовность к откликам', en: 'Ready to apply' })}</h4>${readinessChecklist(g.id)}
              <p class="small muted" style="margin-top:12px">${L({ kk: 'Жүктелген құжаттар өтінім бергенде өздігінен тіркеледі. Кафедра оларды тексеріп «расталған» белгісін қояды.', ru: 'Загруженные документы прикладываются к откликам автоматически. Кафедра проверяет их и ставит отметку «подтверждён».', en: 'Uploaded documents are attached to applications automatically. The department reviews and marks them verified.' })}</p>
              ${own ? `<button class="btn btn-primary btn-block" style="margin-top:12px" onclick="navigate({section:'vacancies'})">${ic('send', 'ico-sm')} ${L({ kk: 'Вакансияға өтінім беру', ru: 'Откликнуться на вакансию', en: 'Apply for a vacancy' })}</button>` : ''}</div>
          </div></div>`;
      } else if (tab === 'diploma') {
        const url = g.verifyCode ? verifyUrl(g.verifyCode) : '';
        body = `<div class="grid-2">
            <div class="id-card diploma">
              <div class="between"><span class="badge" style="background:rgba(255,255,255,.14);color:#fff">${ic('shield', 'ico-sm')} ${L({ kk: 'Диплом жазбасы', ru: 'Запись о дипломе', en: 'Diploma record' })}</span><span class="tiny">${esc(g.diplomaNo || '—')}</span></div>
              <h2 style="margin-top:18px">${esc(g.name)}</h2><div style="color:#B9CDE3;margin-top:4px">${tVal('spec', g.specialty)}${g.gpa ? ', GPA ' + esc(g.gpa) : ''}, ${g.year}</div>
              <div class="small" style="color:#B9CDE3;margin-top:22px">${esc(ORG.university)}<br><b style="color:var(--gold-2)">${docsOf(g.id).some(d => d.kind === 'diploma' && d.verified) ? L({ kk: 'Диплом кафедрада расталған', ru: 'Диплом подтверждён кафедрой', en: 'Diploma verified by department' }) : L({ kk: 'Диплом әлі тексерілмеген', ru: 'Диплом ещё не проверен', en: 'Diploma not verified yet' })}</b></div>
            </div>
            <div class="id-card contract">
              <div class="between"><span class="badge" style="background:rgba(255,255,255,.14);color:#fff">${ic('building', 'ico-sm')} ${L({ kk: 'Жұмыс орны', ru: 'Место работы', en: 'Employment' })}</span><span class="tiny">${job?.contractNo ? esc(job.contractNo) : ''}</span></div>
              ${job ? `<h2 style="margin-top:18px">${esc(jobCompany(job))}</h2><div style="color:#CDEBD9;margin-top:4px">${esc(job.position || '')}${job.salary ? ', ' + fmtKzt(job.salary) : ''}</div><div class="small" style="color:#CDEBD9;margin-top:22px">${fmtDate(job.date)}${!job.confirmed ? ' — ' + L({ kk: 'расталмаған', ru: 'не подтверждено', en: 'unconfirmed' }) : ''}</div>`
              : `<p style="margin-top:18px;color:#CDEBD9">${L({ kk: 'Жұмыс орны әлі тіркелмеген.', ru: 'Место работы ещё не указано.', en: 'No employment recorded yet.' })}</p>`}
            </div></div>
          ${url ? `<div class="card mt"><div class="card-head"><div><h3>${ic('link')} ${L({ kk: 'Дипломды тексеру сілтемесі', ru: 'Ссылка для проверки диплома', en: 'Diploma check link' })}</h3><div class="sub">${L({ kk: 'Жұмыс берушіге жіберіңіз: ол кірмей-ақ дипломыңыздың тізілімде бар екенін көреді.', ru: 'Отправьте работодателю: он увидит, что ваш диплом есть в реестре, без входа в систему.', en: 'Send it to an employer: they can see your diploma is in the registry without signing in.' })}</div></div></div>
            <div class="row"><input class="field grow" readonly value="${esc(url)}" onclick="this.select()"><button class="btn" onclick="copyText(${jsq(url)})">${ic('copy', 'ico-sm')} ${L({ kk: 'Көшіру', ru: 'Копировать', en: 'Copy' })}</button><a class="btn" href="${esc(url)}" target="_blank" rel="noopener">${ic('eye', 'ico-sm')}</a></div></div>` : ''}`;
      } else {
        body = `<div class="row-wrap no-print" style="margin-bottom:16px"><button class="btn btn-primary" onclick="window.print()">${ic('printer', 'ico-sm')} ${tr.ui.printPdf}</button></div>
          <div class="resume-sheet">
            <div style="border-bottom:3px solid #0B2545;padding-bottom:16px;margin-bottom:18px"><h1 style="color:#0B2545">${esc(g.name)}</h1><div style="font-weight:700;color:#05668D;margin-top:4px">${tVal('spec', g.specialty)}</div><div style="font-size:12.5px;color:#475569;margin-top:6px">${[tVal('city', g.city), g.email, g.phone].filter(Boolean).map(esc).join(', ')}</div></div>
            <h3 style="color:#0B2545;margin-bottom:6px">${L({ kk: 'Білімі', ru: 'Образование', en: 'Education' })}</h3><p style="margin-bottom:16px">${esc(ORG.university)} — ${tVal('spec', g.specialty)}, ${g.year}${g.gpa ? ', GPA ' + esc(g.gpa) : ''}</p>
            <h3 style="color:#0B2545;margin-bottom:6px">${L({ kk: 'Тәжірибесі', ru: 'Опыт', en: 'Experience' })}</h3><p style="margin-bottom:16px">${job ? `${esc(job.position || '')} — ${esc(jobCompany(job))} (${fmtDate(job.date)})` : '—'}</p>
            <h3 style="color:#0B2545;margin-bottom:6px">${L({ kk: 'Сертификаттар', ru: 'Сертификаты', en: 'Certificates' })}</h3><p style="margin-bottom:16px">${docs.filter(d => d.kind === 'certificate').map(d => esc(d.name.replace(/\.[a-z]+$/i, ''))).join(', ') || '—'}</p>
            <h3 style="color:#0B2545;margin-bottom:8px">${L({ kk: 'Дағдылары', ru: 'Навыки', en: 'Skills' })}</h3><div style="display:flex;flex-wrap:wrap;gap:6px">${(g.skills || []).map(s => `<span style="background:#E8EEF5;padding:4px 10px;border-radius:6px;font-size:12px;font-weight:600">${esc(s)}</span>`).join('') || '—'}</div>
            ${g.notes ? `<h3 style="color:#0B2545;margin:16px 0 6px">${L({ kk: 'Өзі туралы', ru: 'О себе', en: 'About' })}</h3><p class="prose" style="color:#334155">${esc(g.notes)}</p>` : ''}
          </div>`;
      }
      return `<div class="between enter" style="margin-bottom:18px"><div><h1>${own ? tr.nav.documents : L({ kk: 'Түлек құжаттары', ru: 'Документы выпускников', en: 'Graduate documents' })}</h1><div class="sub">${L({ kk: 'Диплом, сертификаттар және түйіндеме бір жерде.', ru: 'Диплом, сертификаты и резюме в одном месте.', en: 'Diploma, certificates and CV in one place.' })}</div></div>
          ${!own ? `<select class="field" style="min-width:260px" aria-label="graduate" onchange="docGradId=this.value;render()">${data.graduates.map(x => `<option value="${x.id}" ${x.id === g.id ? 'selected' : ''}>${esc(x.name)} — ${esc(x.group)} (${docsOf(x.id).length})</option>`).join('')}</select>` : ''}</div>
        <div class="tabs">${[['files', L({ kk: 'Жүктелген файлдар', ru: 'Загруженные файлы', en: 'Uploaded files' }), docs.length], ['diploma', L({ kk: 'Диплом және жұмыс', ru: 'Диплом и работа', en: 'Diploma & job' })], ['resume', L({ kk: 'Түйіндеме (CV)', ru: 'Резюме (CV)', en: 'CV' })]].map(([k, l, c]) => `<button class="tab ${tab === k ? 'active' : ''}" onclick="navigate({docTab:'${k}'})">${l}${c !== undefined ? ` <span class="cnt">${c}</span>` : ''}</button>`).join('')}</div>
        ${body}`;
    }
