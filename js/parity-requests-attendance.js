// Parity Module 1: Activity Logger, Holidays, Employee Requests & Approval Queue,
// Admin Attendance Calendar Editing, Daily Summary Calendar, and DTR Overtime Parity

(function () {
    // 1. Philippine & Angeles City Holidays (from HolidayHelper.kt)
    const FIXED_HOLIDAYS = [
        { name: "New Year's Day", type: "Regular Holiday", month: 1, day: 1 },
        { name: "Chinese New Year", type: "Special Non-Working Holiday", month: 2, day: 17 },
        { name: "EDSA Revolution Anniversary", type: "Special Non-Working Holiday", month: 2, day: 25 },
        { name: "Eid'l Fitr", type: "Regular Holiday", month: 3, day: 20 },
        { name: "Maundy Thursday", type: "Regular Holiday", month: 4, day: 2 },
        { name: "Good Friday", type: "Regular Holiday", month: 4, day: 3 },
        { name: "Araw ng Kagitingan", type: "Regular Holiday", month: 4, day: 9 },
        { name: "Labor Day", type: "Regular Holiday", month: 5, day: 1 },
        { name: "Eid'l Adha", type: "Regular Holiday", month: 5, day: 27 },
        { name: "Independence Day", type: "Regular Holiday", month: 6, day: 12 },
        { name: "Ninoy Aquino Day", type: "Special Non-Working Holiday", month: 8, day: 21 },
        { name: "National Heroes Day", type: "Regular Holiday", month: 8, day: 31 },
        { name: "Burning of Angeles", type: "Local Holiday (Angeles City)", month: 10, day: 8 },
        { name: "Apu Fiesta (Angeles City)", type: "Local Holiday (Angeles City)", month: 10, day: 23 },
        { name: "Fiestang Kuliat", type: "Local Holiday (Angeles City)", month: 10, day: 30 },
        { name: "All Saints' Day", type: "Special Non-Working Holiday", month: 11, day: 1 },
        { name: "All Souls' Day", type: "Special Non-Working Holiday", month: 11, day: 2 },
        { name: "Bonifacio Day", type: "Regular Holiday", month: 11, day: 30 },
        { name: "Feast of the Immaculate Conception", type: "Special Non-Working Holiday", month: 12, day: 8 },
        { name: "Christmas Eve", type: "Special Non-Working Holiday", month: 12, day: 24 },
        { name: "Christmas Day", type: "Regular Holiday", month: 12, day: 25 },
        { name: "Rizal Day", type: "Regular Holiday", month: 12, day: 30 },
        { name: "Last Day of the Year", type: "Special Non-Working Holiday", month: 12, day: 31 }
    ];

    window.getHolidayInfo = function (dateStr) {
        if (!dateStr) return null;
        const parts = dateStr.split('-');
        if (parts.length !== 3) return null;
        const m = parseInt(parts[1], 10);
        const d = parseInt(parts[2], 10);
        const found = FIXED_HOLIDAYS.find(h => h.month === m && h.day === d);
        return found ? `[${found.type}] ${found.name}` : null;
    };

    // 2. Activity Logger (activity_logs table)
    window.logActivity = async function (action, details) {
        try {
            const sb = window.sb;
            if (!sb) return;
            const actorId = sessionStorage.getItem('portal_id') || (window.currentVaultEmp && window.currentVaultEmp.employee_no) || 'admin';
            await sb.from('activity_logs').insert([{
                employee_id: actorId,
                action: action,
                details: details || null,
                timestamp: Date.now()
            }]);
        } catch (e) {
            console.warn('Activity log error:', e);
        }
    };

    // 3. Global State for Requests & Daily Summary
    window.allRequests = [];
    window.allDailyNotes = [];
    let summaryCalDate = new Date();
    let summarySelectedDate = new Date().toISOString().split('T')[0];

    window.refreshRequests = async function () {
        const sb = window.sb;
        if (!sb) return;
        try {
            const { data, error } = await sb.from('requests').select('*').order('created_at', { ascending: false });
            if (!error && data) {
                window.allRequests = data;
                updatePendingRequestsBadge();
            }
        } catch (e) { console.warn('Failed to fetch requests:', e); }
    };

    function updatePendingRequestsBadge() {
        const badge = document.getElementById('pending-requests-badge');
        if (!badge) return;
        const count = (window.allRequests || []).filter(r => r.status === 'PENDING').length;
        badge.innerText = count;
        badge.classList.toggle('hidden', count === 0);
    }

    // Inject Admin Buttons (Pending Requests, Daily Summary) into Dashboard Header
    function injectHeaderControls() {
        const adminControls = document.getElementById('top-admin-tools') || document.getElementById('admin-controls');
        if (adminControls && !document.getElementById('btn-pending-requests')) {
            const reqBtn = document.createElement('button');
            reqBtn.id = 'btn-pending-requests';
            reqBtn.onclick = window.openPendingRequestsModal;
            reqBtn.className = "relative h-10.5 px-4 flex items-center justify-center bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 rounded-xl font-bold text-[10px] uppercase tracking-widest hover:bg-indigo-500/30 transition-all whitespace-nowrap shadow-inner";
            reqBtn.innerHTML = `<i class="fa-solid fa-inbox mr-2 text-[8px]"></i>Requests <span id="pending-requests-badge" class="hidden ml-1 bg-rose-500 text-white text-[8px] px-1.5 py-0.5 rounded-full font-black">0</span>`;
            adminControls.appendChild(reqBtn);

            const sumBtn = document.createElement('button');
            sumBtn.id = 'btn-daily-summary-cal';
            sumBtn.onclick = window.openDailySummaryModal;
            sumBtn.className = "h-10.5 px-4 flex items-center justify-center bg-cyan-500/20 border border-cyan-500/30 text-cyan-300 rounded-xl font-bold text-[10px] uppercase tracking-widest hover:bg-cyan-500/30 transition-all whitespace-nowrap shadow-inner";
            sumBtn.innerHTML = `<i class="fa-solid fa-calendar-check mr-2 text-[8px]"></i>Daily Summary`;
            adminControls.appendChild(sumBtn);
        }

        // Inject "Submit Request" button & "Requests Status" section in Personal Vault
        const vaultHeaderBtns = document.querySelector('#personal-vault-container header > div:last-child');
        if (vaultHeaderBtns && !document.getElementById('v-submit-req-btn')) {
            const btn = document.createElement('button');
            btn.id = 'v-submit-req-btn';
            btn.onclick = window.openSubmitRequestModal;
            btn.className = "bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 p-3 rounded-2xl font-black text-[8px] uppercase tracking-widest hover:bg-emerald-500/20 transition-all flex flex-col items-center justify-center gap-1.5 h-16 w-full lg:w-28 shadow-lg shadow-emerald-500/5";
            btn.innerHTML = `<i class="fa-solid fa-paper-plane text-sm"></i><span class="text-center leading-tight">Submit Request</span>`;
            const backBtn = document.getElementById('v-back-btn');
            if (backBtn) vaultHeaderBtns.insertBefore(btn, backBtn);
            else vaultHeaderBtns.appendChild(btn);
        }

        // Inject Requests Status card below Attendance Calendar inside Vault
        const vaultContainer = document.getElementById('personal-vault-container');
        if (vaultContainer && !document.getElementById('v-requests-card')) {
            const card = document.createElement('div');
            card.id = 'v-requests-card';
            card.className = "mt-6 glass-card p-5 md:p-6 rounded-3xl max-w-lg mx-auto border-emerald-500/20";
            card.innerHTML = `
                <div class="flex items-center justify-between mb-4">
                    <h3 class="section-title !mb-0 border-none"><i class="fa-solid fa-clipboard-list text-emerald-400"></i> My Requests Status</h3>
                    <button onclick="window.openSubmitRequestModal()" class="bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest hover:bg-emerald-500/30">+ New Request</button>
                </div>
                <div id="v-requests-list" class="space-y-2 text-xs"></div>
            `;
            vaultContainer.appendChild(card);
        }

        // Enhance DTR Entry Modal with Has Overtime & Overtime Approved By
        const dtrModalBody = document.querySelector('#dtr-entry-modal .space-y-6');
        if (dtrModalBody && !document.getElementById('dtr-has-ot')) {
            const otDiv = document.createElement('div');
            otDiv.className = "space-y-3 pt-2 border-t border-white/5";
            otDiv.innerHTML = `
                <div class="flex items-center justify-between bg-space-950/50 p-3 rounded-xl border border-white/5">
                    <span class="text-[10px] font-black text-amber-400 uppercase tracking-widest">Has Overtime</span>
                    <input type="checkbox" id="dtr-has-ot" onchange="document.getElementById('dtr-ot-approver-wrap').classList.toggle('hidden', !this.checked)" class="w-5 h-5 accent-amber-500 bg-space-950 border-white/10 rounded cursor-pointer">
                </div>
                <div id="dtr-ot-approver-wrap" class="hidden">
                    <label class="info-label">Overtime Approved By</label>
                    <input type="text" id="dtr-ot-approver" placeholder="Name of MOD / Superior..." class="bg-space-950/80 border border-white/10 text-white rounded-lg px-4 py-2 text-xs outline-none w-full">
                </div>
            `;
            dtrModalBody.appendChild(otDiv);
        }
    }

    // 4. Submit Request Modal (Employee / User)
    window.openSubmitRequestModal = function (prefillDate, prefillType, prefillNote) {
        if (!window.currentVaultEmp) return;
        let modal = document.getElementById('submit-request-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'submit-request-modal';
            modal.className = 'fixed inset-0 z-[210] flex items-center justify-center p-4 hidden backdrop-blur-xl bg-space-950/80';
            modal.innerHTML = `
                <div class="glass-card rounded-[2.5rem] max-w-md w-full overflow-hidden border-emerald-500/20 shadow-2xl">
                    <div class="px-8 py-6 border-b border-white/5 flex items-center justify-between bg-space-900/60">
                        <div>
                            <h3 class="text-sm font-black text-white uppercase tracking-widest">Submit Request</h3>
                            <p class="text-[9px] font-bold text-emerald-400 uppercase tracking-widest">Approval Queue Protocol</p>
                        </div>
                        <button onclick="document.getElementById('submit-request-modal').classList.add('hidden')" class="text-space-400 hover:text-white"><i class="fa-solid fa-circle-xmark text-xl"></i></button>
                    </div>
                    <div class="p-6 space-y-4">
                        <div>
                            <label class="info-label">Request Type</label>
                            <select id="req-type-input" class="bg-space-950 border border-white/10 text-white rounded-xl px-4 py-3 text-xs w-full">
                                <option value="LATE">Late Notice</option>
                                <option value="ABSENT">Absent Notice</option>
                                <option value="OVERBREAK">Overbreak Explanation</option>
                                <option value="ATTENDANCE_CORRECTION">Attendance Correction</option>
                                <option value="PROFILE_UPDATE">Profile Update</option>
                                <option value="CUSTOM">Custom Request</option>
                            </select>
                        </div>
                        <div>
                            <label class="info-label">Target Date</label>
                            <input type="date" id="req-date-input" class="bg-space-950 border border-white/10 text-white rounded-xl px-4 py-3 text-xs w-full">
                        </div>
                        <div>
                            <label class="info-label">Reason / Details</label>
                            <textarea id="req-note-input" placeholder="Enter details or reason..." class="bg-space-950 border border-white/10 text-white rounded-xl p-4 text-xs w-full h-28 resize-none"></textarea>
                            <p class="text-[9px] text-space-400 mt-1">For Profile Update, format as: <code>Update &lt;Field&gt; to: &lt;Value&gt;</code></p>
                        </div>
                        <div class="flex gap-3 pt-2">
                            <button onclick="window.submitEmployeeRequest()" id="btn-submit-emp-req" class="flex-1 py-3 bg-emerald-500 text-space-950 font-black uppercase text-xs rounded-xl hover:bg-emerald-400 transition-all">Submit Request</button>
                            <button onclick="document.getElementById('submit-request-modal').classList.add('hidden')" class="px-5 py-3 text-space-400 text-xs font-bold uppercase hover:text-white">Cancel</button>
                        </div>
                    </div>
                </div>`;
            document.body.appendChild(modal);
        }
        document.getElementById('req-date-input').value = prefillDate || new Date().toISOString().split('T')[0];
        document.getElementById('req-type-input').value = prefillType || 'LATE';
        document.getElementById('req-note-input').value = prefillNote || '';
        modal.classList.remove('hidden');
    };

    window.submitEmployeeRequest = async function () {
        if (!window.currentVaultEmp || !window.sb) return;
        const type = document.getElementById('req-type-input').value;
        const date = document.getElementById('req-date-input').value;
        const note = document.getElementById('req-note-input').value.trim();
        if (!date) return alert('Please select a date.');

        const btn = document.getElementById('btn-submit-emp-req');
        btn.disabled = true; btn.innerText = 'Submitting...';
        try {
            const payload = {
                employee_id: window.currentVaultEmp.employee_no,
                date: date,
                type: type,
                status: 'PENDING',
                note: note || null,
                admin_note: null,
                created_at: Date.now()
            };
            const { error } = await window.sb.from('requests').insert([payload]);
            if (error) throw error;
            await window.logActivity('Submit Request', `Emp: ${payload.employee_id}, Date: ${date}, Type: ${type}`);
            document.getElementById('submit-request-modal').classList.add('hidden');
            await window.refreshRequests();
            window.renderVaultRequests();
            alert('Request submitted for Admin approval.');
        } catch (e) {
            alert('Failed to submit request: ' + e.message);
        } finally {
            btn.disabled = false; btn.innerText = 'Submit Request';
        }
    };

    window.renderVaultRequests = function () {
        const listEl = document.getElementById('v-requests-list');
        if (!listEl || !window.currentVaultEmp) return;
        const empNo = window.currentVaultEmp.employee_no;
        const myReqs = (window.allRequests || []).filter(r => r.employee_id === empNo).slice(0, 10);
        if (myReqs.length === 0) {
            listEl.innerHTML = `<p class="text-[10px] text-space-400 italic text-center py-4">No requests submitted.</p>`;
            return;
        }
        listEl.innerHTML = myReqs.map(r => {
            let badgeCls = 'bg-slate-500/20 text-slate-300 border-slate-500/30';
            if (r.status === 'GRANTED') badgeCls = 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
            else if (r.status === 'REJECTED') badgeCls = 'bg-rose-500/20 text-rose-400 border-rose-500/30';
            return `
                <div class="bg-space-950/60 p-3 rounded-xl border border-white/5 flex items-start justify-between gap-3">
                    <div>
                        <p class="font-bold text-white text-xs">${r.type} • <span class="text-cyan-400 font-mono">${r.date}</span></p>
                        ${r.note ? `<p class="text-[10px] text-slate-300 mt-1">${r.note}</p>` : ''}
                        ${r.admin_note ? `<p class="text-[9px] text-amber-300 font-bold mt-1">Admin: ${r.admin_note}</p>` : ''}
                    </div>
                    <span class="px-2 py-0.5 rounded-lg border text-[8px] font-black uppercase ${badgeCls}">${r.status}</span>
                </div>`;
        }).join('');
    };

    // 5. Admin Pending Requests Queue Modal
    window.openPendingRequestsModal = async function () {
        await window.refreshRequests();
        let modal = document.getElementById('pending-requests-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'pending-requests-modal';
            modal.className = 'fixed inset-0 z-[215] flex items-center justify-center p-4 hidden backdrop-blur-xl bg-space-950/80';
            modal.innerHTML = `
                <div class="glass-card rounded-[2.5rem] max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden border-indigo-500/30 shadow-2xl">
                    <div class="px-8 py-6 border-b border-white/5 flex items-center justify-between bg-space-900/60">
                        <div>
                            <h3 class="text-sm font-black text-white uppercase tracking-widest">Pending Requests Queue</h3>
                            <p class="text-[9px] font-bold text-indigo-400 uppercase tracking-widest">Employee Submissions & Corrections</p>
                        </div>
                        <button onclick="document.getElementById('pending-requests-modal').classList.add('hidden')" class="text-space-400 hover:text-white"><i class="fa-solid fa-circle-xmark text-xl"></i></button>
                    </div>
                    <div id="pending-requests-body" class="flex-1 overflow-y-auto p-6 custom-scrollbar space-y-3"></div>
                </div>`;
            document.body.appendChild(modal);
        }
        renderPendingRequestsBody();
        modal.classList.remove('hidden');
    };

    function renderPendingRequestsBody() {
        const body = document.getElementById('pending-requests-body');
        if (!body) return;
        const pending = (window.allRequests || []).filter(r => r.status === 'PENDING');
        const history = (window.allRequests || []).filter(r => r.status !== 'PENDING').slice(0, 15);
        if (pending.length === 0 && history.length === 0) {
            body.innerHTML = `<p class="text-center text-space-400 text-xs py-12 font-bold uppercase tracking-widest">No requests found.</p>`;
            return;
        }
        let html = `<h4 class="text-[10px] font-black text-amber-400 uppercase tracking-widest mb-2">Pending Approval (${pending.length})</h4>`;
        if (pending.length === 0) {
            html += `<p class="text-xs text-space-400 italic mb-6">All pending requests have been processed.</p>`;
        } else {
            html += pending.map(r => {
                const emp = (window.employees || []).find(e => e.employee_no === r.employee_id || e.id === r.employee_id);
                const empName = emp ? `${emp.first_name || ''} ${emp.last_name || ''}`.trim() : r.employee_id;
                return `
                    <div class="bg-space-950/70 p-4 rounded-2xl border border-indigo-500/20 space-y-2">
                        <div class="flex items-center justify-between gap-2">
                            <div>
                                <p class="font-bold text-white text-xs">${empName} <span class="text-cyan-400 font-mono text-[10px]">(#${r.employee_id})</span></p>
                                <p class="text-[10px] text-indigo-300 font-bold uppercase">${r.type} • ${r.date}</p>
                            </div>
                            <span class="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[8px] font-black uppercase">PENDING</span>
                        </div>
                        <p class="text-xs text-slate-300 bg-black/30 p-2.5 rounded-xl border border-white/5">${r.note || 'No additional notes.'}</p>
                        <div class="flex gap-2 pt-1">
                            <button onclick="window.handleRequestDecision(${r.id}, 'GRANTED')" class="flex-1 py-2 bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-[10px] font-black uppercase rounded-xl hover:bg-emerald-500/30">Approve</button>
                            <button onclick="window.handleRequestDecision(${r.id}, 'REJECTED')" class="flex-1 py-2 bg-rose-500/20 border border-rose-500/30 text-rose-300 text-[10px] font-black uppercase rounded-xl hover:bg-rose-500/30">Reject</button>
                        </div>
                    </div>`;
            }).join('');
        }
        if (history.length > 0) {
            html += `<h4 class="text-[10px] font-black text-space-400 uppercase tracking-widest mt-6 mb-2">Recent History</h4>`;
            html += history.map(r => {
                const emp = (window.employees || []).find(e => e.employee_no === r.employee_id || e.id === r.employee_id);
                const empName = emp ? `${emp.first_name || ''} ${emp.last_name || ''}`.trim() : r.employee_id;
                const cls = r.status === 'GRANTED' ? 'text-emerald-400' : 'text-rose-400';
                return `
                    <div class="bg-space-950/40 p-3 rounded-xl border border-white/5 flex items-center justify-between text-xs">
                        <div>
                            <p class="font-bold text-slate-200">${empName} — ${r.type} (${r.date})</p>
                            <p class="text-[10px] text-space-400">${r.note || ''} ${r.admin_note ? ' • ' + r.admin_note : ''}</p>
                        </div>
                        <span class="text-[9px] font-black uppercase ${cls}">${r.status}</span>
                    </div>`;
            }).join('');
        }
        body.innerHTML = html;
    }

    const PROFILE_UPDATE_FIELD_MAP = {
        "First Name": "first_name",
        "Middle Name": "middle_name",
        "Last Name": "last_name",
        "Birthday": "birthday",
        "Location": "location",
        "Date Hired": "date_hired",
        "Mall ID#": "mall_id_no",
        "ID Expiration": "mall_id_expiration_date",
        "Health Expiration": "health_id_expiration_date",
        "Email": "email",
        "Contact No.": "cp_number",
        "TIN#": "tin_number",
        "SSS#": "sss",
        "PhilHealth#": "phil_health",
        "Pag-IBIG#": "pagibig",
        "Bank": "bank",
        "Account No.": "bank_account_number",
        "Cap": "uniform_cap",
        "Apron": "uniform_apron",
        "Shirt": "uniform_shirt",
        "Pants": "uniform_pants",
        "Shirt Size": "shirt_size",
        "Pants Size": "pants_size",
        "Payroll Access": "payroll_access_code",
        "Payroll User": "payroll_username",
        "Payroll Pass": "payroll_password"
    };

    window.handleRequestDecision = async function (reqId, newStatus) {
        const req = (window.allRequests || []).find(r => r.id === reqId);
        if (!req || !window.sb) return;
        const adminActor = sessionStorage.getItem('portal_id') || 'Admin';
        const customReason = prompt(`${newStatus === 'GRANTED' ? 'Approval' : 'Rejection'} note (optional):`, `${newStatus === 'GRANTED' ? 'Approved' : 'Rejected'} by ${adminActor}`);
        if (customReason === null) return;

        try {
            if (newStatus === 'GRANTED' && req.type === 'PROFILE_UPDATE' && req.note) {
                const match = req.note.match(/Update (.+) to: (.+)/);
                if (match) {
                    const col = PROFILE_UPDATE_FIELD_MAP[match[1].trim()];
                    if (col) {
                        const val = ['uniform_cap', 'uniform_apron', 'uniform_shirt', 'uniform_pants'].includes(col)
                            ? (parseInt(match[2], 10) || 0) : match[2].trim();
                        const updateObj = { [col]: val };
                        if (col === 'cp_number') updateObj.phone_number = val;
                        await window.sb.from('employees').update(updateObj).eq('employee_no', req.employee_id);
                    }
                }
            } else if (newStatus === 'GRANTED' && req.type === 'ATTENDANCE_CORRECTION' && req.note && req.note.startsWith('Proposed:')) {
                // Parse proposed statuses: "Proposed: LATE: (10 mins) Traffic; ..."
                const proposedPart = req.note.replace('Proposed:', '').trim();
                const entries = proposedPart.split(';').map(s => s.trim()).filter(Boolean);
                await window.sb.from('attendance_records').delete().eq('employee_id', req.employee_id).eq('date', req.date);
                for (const entry of entries) {
                    const idx = entry.indexOf(':');
                    if (idx > 0) {
                        const status = entry.slice(0, idx).trim();
                        const rawNote = entry.slice(idx + 1).trim();
                        await window.sb.from('attendance_records').upsert({
                            employee_id: req.employee_id,
                            date: req.date,
                            status: status,
                            note: rawNote === 'No Note' ? null : rawNote
                        }, { onConflict: 'employee_id,date,status' });
                    }
                }
            }

            const { error } = await window.sb.from('requests').update({
                status: newStatus,
                admin_note: customReason || `${newStatus} by ${adminActor}`
            }).eq('id', reqId);
            if (error) throw error;

            await window.logActivity(newStatus === 'GRANTED' ? 'Approve Request' : 'Reject Request', `Emp: ${req.employee_id}, Date: ${req.date}, Type: ${req.type}`);
            await window.refreshRequests();
            renderPendingRequestsBody();
            if (window.currentVaultEmp && window.currentVaultEmp.employee_no === req.employee_id) {
                window.renderVaultRequests();
                if (typeof window.renderCalendar === 'function') window.renderCalendar();
            }
        } catch (e) {
            alert('Failed to update request: ' + e.message);
        }
    };

    // 6. Admin Attendance Calendar Editing & Automatic IR on Lateness
    const ALL_ATTENDANCE_STATUSES = [
        { key: 'IR', label: 'Incident Report' },
        { key: 'ABSENT', label: 'Absent' },
        { key: 'LATE', label: 'Late' },
        { key: 'OVERBREAK', label: 'Overbreak' },
        { key: 'RTW', label: 'RTW' },
        { key: 'SUSPENDED', label: 'Suspended' }
    ];

    let editingAttDate = null;
    let editingAttEmployee = null;

    window.openAttendanceDayEditor = async function (dateStr) {
        if (!window.currentVaultEmp || !window.sb) return;
        const emp = window.currentVaultEmp;
        const isAdmin = window.portalRole === 'admin' || window.portalRole === 'superadmin';
        editingAttDate = dateStr;
        editingAttEmployee = emp;

        const { data: dayRecords } = await window.sb.from('attendance_records')
            .select('*')
            .eq('employee_id', emp.employee_no)
            .eq('date', dateStr);

        let modal = document.getElementById('attendance-editor-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'attendance-editor-modal';
            modal.className = 'fixed inset-0 z-[220] flex items-center justify-center p-4 hidden backdrop-blur-xl bg-space-950/80';
            document.body.appendChild(modal);
        }

        const existingMap = {};
        (dayRecords || []).forEach(r => { existingMap[r.status] = r.note || ''; });

        const rowsHtml = ALL_ATTENDANCE_STATUSES.map(st => {
            const has = existingMap.hasOwnProperty(st.key);
            let minsVal = '';
            let cleanNote = existingMap[st.key] || '';
            if ((st.key === 'LATE' || st.key === 'OVERBREAK') && cleanNote.startsWith('(') && cleanNote.includes(' mins)')) {
                minsVal = cleanNote.substring(1, cleanNote.indexOf(' mins)'));
                cleanNote = cleanNote.substring(cleanNote.indexOf(' mins)') + 6).trim();
            }
            return `
                <div class="bg-space-950/60 p-3 rounded-xl border border-white/5 space-y-2">
                    <label class="flex items-center gap-2 cursor-pointer">
                        <input type="checkbox" id="att-chk-${st.key}" ${has ? 'checked' : ''} onchange="document.getElementById('att-fields-${st.key}').classList.toggle('hidden', !this.checked)" class="w-4 h-4 accent-cyan-500">
                        <span class="text-xs font-bold text-white">${st.label}</span>
                    </label>
                    <div id="att-fields-${st.key}" class="${has ? '' : 'hidden'} space-y-2 pl-6">
                        ${(st.key === 'LATE' || st.key === 'OVERBREAK') ? `<input type="number" id="att-mins-${st.key}" value="${minsVal}" placeholder="Minutes (e.g. 15)" class="bg-space-900 border border-white/10 text-white rounded-lg px-3 py-1.5 text-xs w-full">` : ''}
                        <input type="text" id="att-note-${st.key}" value="${cleanNote.replace(/"/g, '&quot;')}" placeholder="Note for ${st.label}..." class="bg-space-900 border border-white/10 text-white rounded-lg px-3 py-1.5 text-xs w-full">
                    </div>
                </div>`;
        }).join('');

        modal.innerHTML = `
            <div class="glass-card rounded-[2rem] max-w-md w-full max-h-[88vh] flex flex-col overflow-hidden border-cyan-500/20 shadow-2xl">
                <div class="px-6 py-5 border-b border-white/5 flex items-center justify-between bg-space-900/60">
                    <div>
                        <h3 class="text-xs font-black text-white uppercase tracking-widest">${isAdmin ? 'Set Attendance Status' : 'Propose Attendance Correction'}</h3>
                        <p class="text-[10px] font-mono text-cyan-400">${emp.first_name} ${emp.last_name} • ${dateStr}</p>
                    </div>
                    <button onclick="document.getElementById('attendance-editor-modal').classList.add('hidden')" class="text-space-400 hover:text-white"><i class="fa-solid fa-circle-xmark text-lg"></i></button>
                </div>
                <div class="flex-1 overflow-y-auto p-6 space-y-3 custom-scrollbar">${rowsHtml}</div>
                <div class="p-5 bg-space-900/60 border-t border-white/5 flex flex-wrap gap-2">
                    ${isAdmin && (dayRecords || []).length > 0 ? `<button onclick="window.deleteAttendanceDay()" class="px-4 py-2.5 bg-rose-500/20 border border-rose-500/30 text-rose-300 text-[10px] font-black uppercase rounded-xl hover:bg-rose-500/30">Clear All</button>` : ''}
                    <button onclick="window.saveAttendanceDay(${isAdmin})" class="flex-1 py-2.5 bg-cyan-500 text-space-950 text-[10px] font-black uppercase rounded-xl hover:bg-cyan-400">${isAdmin ? 'Save Status' : 'Submit Correction Request'}</button>
                    <button onclick="document.getElementById('attendance-editor-modal').classList.add('hidden')" class="px-4 py-2.5 text-space-400 text-[10px] font-bold uppercase hover:text-white">Cancel</button>
                </div>
            </div>`;
        modal.classList.remove('hidden');
    };

    window.saveAttendanceDay = async function (isAdmin) {
        const emp = editingAttEmployee;
        const dateStr = editingAttDate;
        if (!emp || !dateStr || !window.sb) return;

        const selectedMap = {};
        ALL_ATTENDANCE_STATUSES.forEach(st => {
            const chk = document.getElementById(`att-chk-${st.key}`);
            if (chk && chk.checked) {
                const noteEl = document.getElementById(`att-note-${st.key}`);
                const minsEl = document.getElementById(`att-mins-${st.key}`);
                let noteVal = noteEl ? noteEl.value.trim() : '';
                const minsVal = minsEl ? minsEl.value.trim() : '';
                if (minsVal && (st.key === 'LATE' || st.key === 'OVERBREAK')) {
                    noteVal = `(${minsVal} mins) ${noteVal}`.trim();
                }
                selectedMap[st.key] = noteVal || null;
            }
        });

        if (!isAdmin) {
            if (Object.keys(selectedMap).length === 0) return alert('Select at least one status to propose.');
            const proposedStr = Object.entries(selectedMap).map(([k, v]) => `${k}: ${v || 'No Note'}`).join('; ');
            try {
                await window.sb.from('requests').insert([{
                    employee_id: emp.employee_no,
                    date: dateStr,
                    type: 'ATTENDANCE_CORRECTION',
                    status: 'PENDING',
                    note: `Proposed: ${proposedStr}`,
                    created_at: Date.now()
                }]);
                document.getElementById('attendance-editor-modal').classList.add('hidden');
                await window.refreshRequests();
                window.renderVaultRequests();
                alert(`Correction request submitted for ${dateStr}`);
            } catch (e) { alert('Request failed: ' + e.message); }
            return;
        }

        try {
            // Replace day records cleanly
            await window.sb.from('attendance_records').delete().eq('employee_id', emp.employee_no).eq('date', dateStr);
            const rows = Object.entries(selectedMap).map(([status, note]) => ({
                employee_id: emp.employee_no,
                date: dateStr,
                status: status,
                note: note
            }));
            if (rows.length > 0) {
                const { error } = await window.sb.from('attendance_records').insert(rows);
                if (error) throw error;
            }

            // Automatic IR trigger for lateness >= 5 mins (matches AttendanceViewModel.kt)
            const lateNote = selectedMap['LATE'];
            const irId = `IR-${emp.employee_no}-${dateStr.replace(/-/g, '')}`;
            if (lateNote !== undefined) {
                const m = (lateNote || '').match(/(\d+)/);
                const mins = m ? parseInt(m[1], 10) : 0;
                if (mins >= 5) {
                    const schedShift = typeof window.getEmployeeScheduledShiftTime === 'function'
                        ? await window.getEmployeeScheduledShiftTime(emp.employee_no, dateStr) : null;
                    await window.sb.from('cod_incident_reports').upsert({
                        id: irId,
                        title: `Tardiness Notice: Late by ${mins} minutes`,
                        offender_name: `${emp.first_name || ''} ${emp.last_name || ''}`.trim(),
                        incident_source: 'Late',
                        date: dateStr,
                        incident_date: dateStr,
                        incident_time: (schedShift && !schedShift.toLowerCase().includes('min')) ? schedShift : '08:00 AM - 05:00 PM',
                        rule_id: null,
                        rule_description: `Tardiness - Arrived ${mins} minutes late on ${dateStr}`,
                        category: null,
                        offense_count: 'None',
                        recommended_penalty: 'None',
                        details: `Member employee arrived ${mins} minutes late on ${dateStr}.`,
                        status: 'PENDING_EXPLANATION',
                        validity: 'VALID',
                        timestamp: Date.now()
                    }, { onConflict: 'id' });
                } else {
                    await window.sb.from('cod_incident_reports').delete().eq('id', irId);
                }
            } else {
                await window.sb.from('cod_incident_reports').delete().eq('id', irId);
            }

            // Refresh global allAttendance & UI
            const { data: freshAtt } = await window.sb.from('attendance_records').select('*');
            if (freshAtt) window.allAttendance = freshAtt;
            await window.logActivity('Mark Attendance', `Emp: ${emp.employee_no}, Date: ${dateStr}, Statuses: ${Object.keys(selectedMap).join(', ') || 'Cleared'}`);

            document.getElementById('attendance-editor-modal').classList.add('hidden');
            if (typeof window.renderCalendar === 'function') window.renderCalendar();
            if (typeof window.fetchSummary === 'function') {
                const dp = document.getElementById('date-picker');
                if (dp && dp.value === dateStr) window.fetchSummary(dateStr);
            }
        } catch (e) {
            alert('Error saving attendance: ' + e.message);
        }
    };

    window.deleteAttendanceDay = async function () {
        if (!confirm(`Clear all attendance statuses for ${editingAttDate}?`)) return;
        ALL_ATTENDANCE_STATUSES.forEach(st => {
            const chk = document.getElementById(`att-chk-${st.key}`);
            if (chk) chk.checked = false;
        });
        await window.saveAttendanceDay(true);
    };

    // 7. Override renderCalendar so day click opens Editor (for Admin) or Day Note + Propose Correction (for Employee)
    function patchCalendarBehavior() {
        const origRenderCalendar = window.renderCalendar;
        if (typeof origRenderCalendar !== 'function') return;
        window.renderCalendar = async function () {
            await origRenderCalendar();
            const body = document.getElementById('calendar-body');
            if (!body || !window.currentVaultEmp) return;
            const isAdmin = window.portalRole === 'admin' || window.portalRole === 'superadmin';
            const year = window.currentCalDate.getFullYear();
            const month = window.currentCalDate.getMonth();
            const days = body.querySelectorAll('.calendar-day');
            days.forEach(cell => {
                const span = cell.querySelector('span');
                if (!span) return;
                const d = parseInt(span.innerText, 10);
                if (isNaN(d)) return;
                const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                cell.onclick = function () {
                    if (isAdmin) {
                        window.openAttendanceDayEditor(dateStr);
                    } else {
                        // Employee: show day info AND offer correction button
                        window.openEmployeeCalendarDayDialog(dateStr);
                    }
                };
            });
        };
    }

    window.openEmployeeCalendarDayDialog = async function (dateStr) {
        const emp = window.currentVaultEmp;
        if (!emp || !window.sb) return;
        const { data: recs } = await window.sb.from('attendance_records').select('*').eq('employee_id', emp.employee_no).eq('date', dateStr);
        const summary = (recs && recs.length > 0)
            ? recs.map(r => `${r.status}${r.note ? ': ' + r.note : ''}`).join('\n')
            : 'NO RECORD';
        if (confirm(`Date: ${dateStr}\nStatus:\n${summary}\n\nClick OK to propose an attendance correction for this date.`)) {
            window.openAttendanceDayEditor(dateStr);
        }
    };

    // 8. Daily Summary Calendar Modal (Monthly View + Holidays + Daily Notes)
    window.openDailySummaryModal = async function () {
        let modal = document.getElementById('daily-summary-cal-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'daily-summary-cal-modal';
            modal.className = 'fixed inset-0 z-[225] flex items-center justify-center p-2 sm:p-4 hidden backdrop-blur-xl bg-space-950/80';
            modal.innerHTML = `
                <div class="glass-card rounded-[1.5rem] max-w-xl w-full max-h-[95vh] flex flex-col overflow-hidden border-cyan-500/20 shadow-2xl">
                    <div class="px-4 py-2.5 border-b border-white/5 flex items-center justify-between bg-space-900/60 shrink-0">
                        <div>
                            <h3 class="text-xs font-black text-white uppercase tracking-widest">Daily Attendance Summary</h3>
                            <p class="text-[8px] font-bold text-cyan-400 uppercase tracking-widest">Monthly Overview, Holidays & Admin Notes</p>
                        </div>
                        <button onclick="document.getElementById('daily-summary-cal-modal').classList.add('hidden')" class="text-space-400 hover:text-white transition-colors"><i class="fa-solid fa-circle-xmark text-base sm:text-lg"></i></button>
                    </div>
                    <div class="flex-1 overflow-y-auto p-3 space-y-2.5 custom-scrollbar">
                        <div class="flex items-center justify-between">
                            <button onclick="window.changeSummaryMonth(-1)" class="w-7 h-7 rounded-md bg-space-950 border border-white/10 text-cyan-400 hover:bg-cyan-500/20 transition-all flex items-center justify-center"><i class="fa-solid fa-chevron-left text-[10px]"></i></button>
                            <h4 id="summary-cal-month-label" class="text-xs font-black text-white uppercase tracking-widest">---</h4>
                            <button onclick="window.changeSummaryMonth(1)" class="w-7 h-7 rounded-md bg-space-950 border border-white/10 text-cyan-400 hover:bg-cyan-500/20 transition-all flex items-center justify-center"><i class="fa-solid fa-chevron-right text-[10px]"></i></button>
                        </div>
                        <div class="grid grid-cols-7 gap-1 text-center text-[8px] font-black text-space-400 uppercase">
                            <div>Sun</div><div>Mon</div><div>Tue</div><div>Wed</div><div>Thu</div><div>Fri</div><div>Sat</div>
                        </div>
                        <div id="summary-cal-grid" class="grid grid-cols-7 gap-1"></div>
                        <div class="bg-space-950/60 p-2.5 rounded-lg border border-white/10 space-y-1.5">
                            <div class="flex items-center justify-between">
                                <span id="summary-selected-date-label" class="text-[10px] sm:text-xs font-black text-cyan-400 font-mono">---</span>
                                <span id="summary-holiday-badge" class="hidden px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[8px] font-black uppercase"></span>
                            </div>
                            <div class="flex gap-1.5 items-center">
                                <textarea id="summary-day-note-input" placeholder="Admin note for this day..." class="flex-1 bg-space-900 border border-white/10 text-white rounded-md p-2 text-[11px] h-9 resize-none outline-none focus:ring-1 focus:ring-cyan-500/50 leading-tight"></textarea>
                                <button onclick="window.saveSummaryDayNote()" class="h-9 px-3 bg-cyan-500 text-space-950 font-black text-[9px] uppercase rounded-md hover:bg-cyan-400 transition-colors shrink-0">Save Note</button>
                            </div>
                            <div id="summary-day-attendance-list" class="space-y-1 pt-1.5 border-t border-white/5 text-[11px]"></div>
                        </div>
                    </div>
                </div>`;
            document.body.appendChild(modal);
        }
        await refreshDailyNotesCache();
        renderDailySummaryCalendar();
        modal.classList.remove('hidden');
    };

    async function refreshDailyNotesCache() {
        if (!window.sb) return;
        const { data } = await window.sb.from('daily_summary_notes').select('*');
        window.allDailyNotes = data || [];
    }

    window.changeSummaryMonth = function (dir) {
        summaryCalDate.setMonth(summaryCalDate.getMonth() + dir);
        renderDailySummaryCalendar();
    };

    window.selectSummaryDay = function (dateStr) {
        summarySelectedDate = dateStr;
        renderDailySummaryCalendar();
    };

    function renderDailySummaryCalendar() {
        const grid = document.getElementById('summary-cal-grid');
        const label = document.getElementById('summary-cal-month-label');
        if (!grid || !label) return;

        const year = summaryCalDate.getFullYear();
        const month = summaryCalDate.getMonth();
        label.innerText = summaryCalDate.toLocaleString('default', { month: 'long', year: 'numeric' });

        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        let html = '';
        for (let i = 0; i < firstDay; i++) html += '<div></div>';

        for (let d = 1; d <= daysInMonth; d++) {
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            const dayAtt = (window.allAttendance || []).filter(r => r.date === dateStr && r.status !== 'RD');
            const noteObj = (window.allDailyNotes || []).find(n => n.date === dateStr);
            const holiday = window.getHolidayInfo(dateStr);
            const isSelected = dateStr === summarySelectedDate;

            const borderCls = isSelected ? 'border-cyan-400 ring-1 ring-cyan-400/50 bg-cyan-500/20' : 'border-white/10 bg-space-950/60 hover:border-cyan-500/40';
            html += `
                <button onclick="window.selectSummaryDay('${dateStr}')" class="p-0.5 rounded-md border ${borderCls} flex flex-col items-center justify-center min-h-[26px] sm:min-h-[28px] relative transition-all">
                    <span class="text-[10px] sm:text-[11px] font-bold text-white leading-none">${d}</span>
                    <div class="flex gap-0.5 mt-0.5">
                        ${dayAtt.length > 0 ? `<span class="w-1 h-1 rounded-full bg-rose-400"></span>` : ''}
                        ${(noteObj && noteObj.note) ? `<span class="w-1 h-1 rounded-full bg-cyan-400"></span>` : ''}
                        ${holiday ? `<span class="w-1 h-1 rounded-full bg-amber-400"></span>` : ''}
                    </div>
                </button>`;
        }
        grid.innerHTML = html;

        // Populate selected day details
        document.getElementById('summary-selected-date-label').innerText = `Selected: ${summarySelectedDate}`;
        const holidayInfo = window.getHolidayInfo(summarySelectedDate);
        const hBadge = document.getElementById('summary-holiday-badge');
        if (holidayInfo) {
            hBadge.innerText = holidayInfo;
            hBadge.classList.remove('hidden');
        } else {
            hBadge.classList.add('hidden');
        }

        const existingNote = (window.allDailyNotes || []).find(n => n.date === summarySelectedDate);
        document.getElementById('summary-day-note-input').value = (existingNote && existingNote.note) ? existingNote.note : (holidayInfo || '');

        const dayAtt = (window.allAttendance || []).filter(r => r.date === summarySelectedDate && r.status !== 'RD');
        const listEl = document.getElementById('summary-day-attendance-list');
        if (dayAtt.length === 0) {
            listEl.innerHTML = `<p class="text-space-400 italic text-[11px]">No attendance issues logged for this day.</p>`;
        } else {
            const grouped = {};
            dayAtt.forEach(r => { (grouped[r.status] = grouped[r.status] || []).push(r); });
            listEl.innerHTML = Object.entries(grouped).map(([status, recs]) => {
                const items = recs.map(r => {
                    const emp = (window.employees || []).find(e => e.employee_no === r.employee_id || e.id === r.employee_id);
                    const name = emp ? `${emp.first_name || ''} ${emp.last_name || ''}`.trim() : r.employee_id;
                    let formattedNote = '';
                    if (r.note) {
                        const rawNote = String(r.note).trim();
                        formattedNote = (rawNote.startsWith('(') && rawNote.endsWith(')')) ? rawNote : `(${rawNote})`;
                    }
                    return `<li class="text-slate-200 ml-3">• ${name} ${formattedNote ? `<span class="text-rose-300 italic">${formattedNote}</span>` : ''}</li>`;
                }).join('');
                return `<div><p class="font-black text-cyan-300 text-[9px] uppercase">${status} (${recs.length})</p><ul class="space-y-0.5 mt-0.5">${items}</ul></div>`;
            }).join('');
        }
    }

    window.saveSummaryDayNote = async function () {
        if (!window.sb) return;
        const note = document.getElementById('summary-day-note-input').value.trim();
        try {
            if (note) {
                await window.sb.from('daily_summary_notes').upsert({ date: summarySelectedDate, note: note }, { onConflict: 'date' });
            } else {
                await window.sb.from('daily_summary_notes').delete().eq('date', summarySelectedDate);
            }
            await refreshDailyNotesCache();
            renderDailySummaryCalendar();
            const dp = document.getElementById('date-picker');
            if (dp && dp.value === summarySelectedDate && typeof window.fetchSummary === 'function') {
                window.fetchSummary(summarySelectedDate);
            }
            alert('Daily summary note saved.');
        } catch (e) { alert('Save failed: ' + e.message); }
    };

    // 9. Patch DTR Entry Modal for has_overtime & overtime_approved_by
    function patchDTRModal() {
        const origOpen = window.openDTREntryModal;
        if (typeof origOpen === 'function') {
            window.openDTREntryModal = function (date) {
                origOpen(date);
                const r = (window.dtrRecords || []).find(x => x.date === date);
                const otChk = document.getElementById('dtr-has-ot');
                const otWrap = document.getElementById('dtr-ot-approver-wrap');
                const otApp = document.getElementById('dtr-ot-approver');
                if (otChk && otWrap && otApp) {
                    const hasOt = !!(r && r.has_overtime);
                    otChk.checked = hasOt;
                    otWrap.classList.toggle('hidden', !hasOt);
                    otApp.value = (r && r.overtime_approved_by) ? r.overtime_approved_by : '';
                }
            };
        }

        const origSave = window.saveDTREntry;
        if (typeof origSave === 'function') {
            window.saveDTREntry = async function () {
                const isRD = document.getElementById('dtr-is-rd').checked;
                const ti = isRD ? null : window.to24h(document.getElementById('ti-hh').value, document.getElementById('ti-mm').value, document.getElementById('ti-am').value);
                const to = isRD ? null : window.to24h(document.getElementById('to-hh').value, document.getElementById('to-mm').value, document.getElementById('to-am').value);
                const userNote = document.getElementById('dtr-entry-note').value;
                const finalNote = isRD ? `[RD] ${userNote}` : userNote;
                const hasOt = document.getElementById('dtr-has-ot') ? document.getElementById('dtr-has-ot').checked : false;
                const otApprover = (hasOt && document.getElementById('dtr-ot-approver')) ? document.getElementById('dtr-ot-approver').value.trim() : null;

                if (!isRD && ti && to && ti >= to) {
                    alert('Temporal Paradox Detected: Shift End cannot precede or equal Shift Start.');
                    return;
                }
                const btn = document.getElementById('btn-save-dtr'); btn.disabled = true; btn.innerText = 'Syncing...';
                try {
                    const { error } = await window.sb.from('daily_time_records').upsert({
                        employee_id: window.currentVaultEmp.employee_no,
                        date: window.selectedDTRDate,
                        time_in: ti,
                        time_out: to,
                        note: finalNote,
                        has_overtime: hasOt,
                        overtime_approved_by: otApprover
                    }, { onConflict: 'employee_id,date' });
                    if (error) throw error;
                    const { data } = await window.sb.from('daily_time_records').select('*').eq('employee_id', window.currentVaultEmp.employee_no);
                    window.dtrRecords = data || [];
                    window.renderDTRCalendar();
                    window.closeDTREntryModal();
                    await window.logActivity('Save DTR', `Emp: ${window.currentVaultEmp.employee_no}, Date: ${window.selectedDTRDate}`);
                } catch (e) { alert(e.message); } finally { btn.disabled = false; btn.innerText = 'Save Entry'; }
            };
        }
    }

    // Hook into initializeData and showVault
    function hookLifecycle() {
        injectHeaderControls();
        patchCalendarBehavior();
        patchDTRModal();

        const origInit = window.initializeData;
        if (typeof origInit === 'function') {
            window.initializeData = async function () {
                await origInit();
                injectHeaderControls();
                await window.refreshRequests();
            };
        }

        const origShowVault = window.showVault;
        if (typeof origShowVault === 'function') {
            window.showVault = async function (emp) {
                await origShowVault(emp);
                injectHeaderControls();
                await window.refreshRequests();
                window.renderVaultRequests();
                if (typeof window.onVaultOpenedExtras === 'function') {
                    await window.onVaultOpenedExtras(emp);
                }
            };
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', hookLifecycle);
    } else {
        hookLifecycle();
    }
})();
