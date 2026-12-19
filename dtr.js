// Daily Time Record (DTR) & Attendance Calendar Module

if (typeof window.currentCalDate === 'undefined') var currentCalDate = new Date();
if (typeof window.dtrCalDate === 'undefined') var dtrCalDate = new Date();
if (typeof window.selectedDTRDate === 'undefined') var selectedDTRDate = null;

async function renderCalendar() {
    const body = document.getElementById('calendar-body');
    const monthLabel = document.getElementById('cal-month-label');
    if (!currentVaultEmp || !body) return;

    const year = currentCalDate.getFullYear(), month = currentCalDate.getMonth();
    if (monthLabel) monthLabel.innerText = currentCalDate.toLocaleString('default', { month: 'long', year: 'numeric' });

    const startStr = `${year}-${String(month + 1).padStart(2, '0')}-01`;
    const endStr = `${year}-${String(month + 1).padStart(2, '0')}-${new Date(year, month + 1, 0).getDate()}`;

    const { data: monthRecords } = await sb.from('attendance_records').select('*').eq('employee_id', currentVaultEmp.employee_no).gte('date', startStr).lte('date', endStr);
    let html = '';
    const firstDay = new Date(year, month, 1).getDay();
    for (let i = 0; i < firstDay; i++) html += '<div class="cal-empty"></div>';

    const todayStr = new Date().toISOString().split('T')[0];
    for (let d = 1; d <= new Date(year, month + 1, 0).getDate(); d++) {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const rec = (monthRecords || []).find(r => r.date === dateStr);
        let statusClass = '', medalIcon = '';
        if (rec) {
            const match = (rec.note || "").match(/\((\d+)\s*mins\)/);
            const isLateOrOverbreak = rec.status === 'LATE' || rec.status === 'OVERBREAK';

            let isGold = false;
            if (isLateOrOverbreak) {
                if (match) {
                    if (parseInt(match[1]) >= 5) isGold = true;
                } else {
                    isGold = true;
                }
            }

            if (isLateOrOverbreak && isGold) {
                statusClass = 'cal-gold';
                medalIcon = '<i class="fa-solid fa-medal text-amber-400 text-[8px] absolute top-1 right-1 opacity-80"></i>';
            } else if (isLateOrOverbreak) {
                statusClass = 'cal-silver';
                medalIcon = '<i class="fa-solid fa-medal text-slate-400 text-[8px] absolute top-1 right-1 opacity-80"></i>';
            } else if (rec.status === 'ABSENT' || rec.status === 'IR') statusClass = 'cal-absent';
            else if (rec.status === 'RD') statusClass = 'cal-rd';
            else statusClass = 'cal-present';
        }
        html += `<div onclick="showDayNote('${dateStr}', '${rec ? rec.status : 'NO RECORD'}', '${(rec ? (rec.note || "") : "").replace(/'/g, "\\'")}')" class="calendar-day ${statusClass} ${dateStr === todayStr ? 'cal-today' : ''}">${medalIcon}<span>${d}</span></div>`;
    }
    body.innerHTML = html;
}

function openDTRPortal() {
    renderDTRCalendar();
    const modal = document.getElementById('dtr-portal-modal');
    if (modal) modal.classList.remove('hidden');
}

function closeDTRPortal() {
    const modal = document.getElementById('dtr-portal-modal');
    if (modal) modal.classList.add('hidden');
}

function changeDTRMonth(d) {
    dtrCalDate.setMonth(dtrCalDate.getMonth() + d);
    renderDTRCalendar();
}

function renderDTRCalendar() {
    const body = document.getElementById('dtr-calendar-body');
    if (!body) return;

    const year = dtrCalDate.getFullYear(), month = dtrCalDate.getMonth();
    const label = document.getElementById('dtr-month-label');
    if (label) label.innerText = dtrCalDate.toLocaleString('default', { month: 'long', year: 'numeric' });

    let html = '';
    const first = new Date(year, month, 1).getDay();
    for (let i = 0; i < first; i++) html += '<div class="cal-empty"></div>';

    for (let d = 1; d <= new Date(year, month + 1, 0).getDate(); d++) {
        const date = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const r = (window.dtrRecords || []).find(x => x.date === date);
        let dtrH = '';
        if (r) {
            const isRD = r.note && r.note.startsWith('[RD]');
            if (isRD) dtrH = '<div class="mt-1 px-2 py-0.5 bg-cyan-500/20 text-cyan-400 text-[7px] font-black rounded uppercase">Rest Day</div>';
            else dtrH = `<div class="cal-time text-emerald-400">${to12h(r.time_in)}</div><div class="cal-time text-rose-400">${to12h(r.time_out)}</div>`;
        }
        html += `<div onclick="openDTREntryModal('${date}')" class="calendar-day"><span>${d}</span>${dtrH}</div>`;
    }
    body.innerHTML = html;
}

function openDTREntryModal(date) {
    selectedDTRDate = date;
    const r = (window.dtrRecords || []).find(x => x.date === date);
    const titleEl = document.getElementById('dtr-entry-title');
    if (titleEl) titleEl.innerText = `${new Date(date).toDateString()} Entry`;

    const rdCheck = document.getElementById('dtr-is-rd');
    const isRD = r && r.note && r.note.startsWith('[RD]');
    if (rdCheck) {
        rdCheck.checked = !!isRD;
        toggleRDInput(rdCheck.checked);
    }

    const set = (p, t) => {
        const h = document.getElementById(p + '-hh'), m = document.getElementById(p + '-mm'), a = document.getElementById(p + '-am');
        if (!h || !m || !a) return;
        if (!t) { h.value = ''; m.value = ''; a.value = 'AM'; return; }
        const parts = t.split(':');
        let hh = parseInt(parts[0]);
        h.value = (hh % 12 || 12).toString().padStart(2, '0');
        m.value = parts[1];
        a.value = hh >= 12 ? 'PM' : 'AM';
    };
    set('ti', r ? r.time_in : null);
    set('to', r ? r.time_out : null);

    const noteEl = document.getElementById('dtr-entry-note');
    if (noteEl) noteEl.value = isRD ? r.note.replace('[RD] ', '') : (r ? (r.note || '') : '');

    const modal = document.getElementById('dtr-entry-modal');
    if (modal) modal.classList.remove('hidden');
}

function closeDTREntryModal() {
    const modal = document.getElementById('dtr-entry-modal');
    if (modal) modal.classList.add('hidden');
}

function toggleRDInput(isRD) {
    const inputs = document.getElementById('dtr-time-inputs');
    if (inputs) {
        if (isRD) inputs.classList.add('opacity-30', 'pointer-events-none');
        else inputs.classList.remove('opacity-30', 'pointer-events-none');
    }
}

async function saveDTREntry() {
    const isRD = document.getElementById('dtr-is-rd').checked;
    const ti = isRD ? null : to24h(document.getElementById('ti-hh').value, document.getElementById('ti-mm').value, document.getElementById('ti-am').value);
    const to = isRD ? null : to24h(document.getElementById('to-hh').value, document.getElementById('to-mm').value, document.getElementById('to-am').value);
    const userNote = document.getElementById('dtr-entry-note').value;
    const finalNote = isRD ? `[RD] ${userNote}` : userNote;

    if (!isRD && ti && to && ti >= to) {
        alert('Temporal Paradox Detected: Shift End cannot precede or equal Shift Start.');
        return;
    }

    const btn = document.getElementById('btn-save-dtr');
    if (btn) { btn.disabled = true; btn.innerText = 'Syncing...'; }

    try {
        const { error } = await sb.from('daily_time_records').upsert({
            employee_id: currentVaultEmp.employee_no,
            date: selectedDTRDate,
            time_in: ti,
            time_out: to,
            note: finalNote
        }, { onConflict: 'employee_id,date' });

        if (error) throw error;

        const { data } = await sb.from('daily_time_records').select('*').eq('employee_id', currentVaultEmp.employee_no);
        window.dtrRecords = data || [];
        renderDTRCalendar();
        closeDTREntryModal();
    } catch (e) {
        alert(e.message);
    } finally {
        if (btn) { btn.disabled = false; btn.innerText = 'Save Entry'; }
    }
}
