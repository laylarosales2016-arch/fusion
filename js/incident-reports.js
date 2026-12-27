// Incident Report (IR) & Explanation Form Module

async function closeIncidentReportCase(reportId) {
    if (!confirm("Are you sure you want to mark this Incident Case as CLOSED?\n\nThis IR will no longer pop up or require explanation for the employee.")) return;

    try {
        const { error } = await sb.from('cod_incident_reports').update({
            status: 'RESOLVED'
        }).eq('id', reportId);

        if (error) throw error;

        if (window.currentPendingIRs) {
            window.currentPendingIRs = window.currentPendingIRs.filter(r => r.id !== reportId);
        }
        if (window.userAllIRs) {
            const match = window.userAllIRs.find(r => r.id === reportId);
            if (match) match.status = 'RESOLVED';
        }
        if (window.cachedIncidentReports) {
            const match = window.cachedIncidentReports.find(r => r.id === reportId);
            if (match) match.status = 'RESOLVED';
        }

        alert("✅ Incident Case Closed! This IR will no longer pop up for the employee.");

        if (document.getElementById('ir-list-modal')) {
            document.getElementById('ir-list-modal').remove();
            if (typeof openPendingIRsListModal === 'function') openPendingIRsListModal();
        }
        if (window.currentVaultEmp && typeof checkPendingIRsForVault === 'function') {
            checkPendingIRsForVault(window.currentVaultEmp);
        }
    } catch (err) {
        alert("Failed to close case: " + err.message);
    }
}

async function openIRFormModalWithData(r) {
    window.currentIRData = r;
    let modal = document.getElementById('ir-form-modal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'ir-form-modal';
        modal.className = 'fixed inset-0 bg-space-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4 overflow-y-auto';
        document.body.appendChild(modal);
    }

    let empNoClean = String(r.employee_id || r.employee_no || r.offender_emp_no || r.offender_id || (currentVaultEmp ? currentVaultEmp.employee_no || currentVaultEmp.id : '')).trim();
    if (!empNoClean && r.id && typeof r.id === 'string' && r.id.startsWith('IR-')) {
        const parts = r.id.split('-');
        if (parts.length >= 2 && /^\d+$/.test(parts[1])) empNoClean = parts[1];
    }
    let empName = r.offender_name || r.employee_name || (currentVaultEmp ? `${currentVaultEmp.first_name} ${currentVaultEmp.last_name}` : 'Employee');

    const allEmpsList = window.allEmployeesList || window.employees || (typeof employees !== 'undefined' ? employees : []);
    let targetEmp = Array.isArray(allEmpsList) ? allEmpsList.find(e => {
        if (empNoClean && (String(e.employee_no).trim() === empNoClean || String(e.id).trim() === empNoClean)) return true;
        if (empName) {
            const full1 = `${e.first_name || ''} ${e.last_name || ''}`.trim().toLowerCase();
            const full2 = `${e.last_name || ''} ${e.first_name || ''}`.trim().toLowerCase();
            const target = empName.toLowerCase().trim();
            if (full1 === target || full2 === target || target.includes(full1) || full1.includes(target)) return true;
        }
        return false;
    }) : null;

    if (targetEmp) {
        if (!empName || empName === 'Employee') empName = `${targetEmp.first_name || ''} ${targetEmp.last_name || ''}`.trim();
        if (!empNoClean) empNoClean = targetEmp.employee_no;
    }

    const resolvePosTag = (e, no, name) => {
        const STORE_MAP = {
            '152398': 'SO', '16249': 'SC', '848985': 'SC', '11436': 'SC',
            '856638': 'Assembler', '853485': 'Assembler', '860943': 'Assembler',
            '380843': 'Fryman', '858838': 'Fryman', '858872': 'Noodles',
            '858839': 'Noodles', '858852': 'Backup', '858820': 'Backup', '858836': 'Cashier'
        };
        const idKey = no || (e ? e.employee_no : '');
        if (idKey && STORE_MAP[idKey]) return STORE_MAP[idKey];

        if (name) {
            const nu = name.toUpperCase();
            if (nu.includes('CHARLIE') || nu.includes('FRANCISCO')) return 'Assembler';
            if (nu.includes('CLARENCE') || nu.includes('ARTABA')) return 'Fryman';
            if (nu.includes('ELLEIN') || nu.includes('MACABANTI') || nu.includes('MILADO')) return 'Backup';
            if (nu.includes('AIRA') || nu.includes('AVANCENA')) return 'Cashier';
            if (nu.includes('TRUNKS') || nu.includes('GONZALES')) return 'Assembler';
            if (nu.includes('MIRWIN') || nu.includes('BALATUCAN')) return 'Noodles';
            if (nu.includes('MARK KEVIN') || nu.includes('CANLAS')) return 'Noodles';
            if (nu.includes('CAMILLE') || nu.includes('SUAREZ')) return 'Backup';
            if (nu.includes('ROY') || nu.includes('REVAMONTE')) return 'Fryman';
            if (nu.includes('ARWIN') || nu.includes('BASA')) return 'SO';
            if (nu.includes('MELODY') || nu.includes('BATURI')) return 'SC';
            if (nu.includes('ANGELICA') || nu.includes('BAUTISTA')) return 'SC';
            if (nu.includes('JOSH') || nu.includes('ORDONEZ')) return 'SC';
        }

        if (e) {
            let p = (e.position || '').trim();
            if (p && p.toLowerCase() !== 'crew' && p.toLowerCase() !== 'crew member') return p;
            if (e.scheduler_position && e.scheduler_position.trim() && e.scheduler_position.trim().toLowerCase() !== 'crew') return e.scheduler_position.trim();
            if (e.station && e.station.trim() && e.station.trim().toLowerCase() !== 'crew') return e.station.trim();
            let certs = [];
            if (Array.isArray(e.certified_positions)) certs = e.certified_positions;
            else if (typeof e.certified_positions === 'string' && e.certified_positions.trim()) {
                try { certs = JSON.parse(e.certified_positions); } catch(err) { certs = [e.certified_positions]; }
            }
            if (certs.length > 0) {
                const valid = certs.filter(c => c && c.trim() && c.trim().toLowerCase() !== 'crew');
                if (valid.length > 0) return valid.join(' / ');
            }
        }
        return (e && e.position) ? e.position : 'Crew';
    };

    const empPos = resolvePosTag(targetEmp || currentVaultEmp, empNoClean, empName);
    const storeName = 'Chowking SM Clark';
    const incDate = r.incident_date || r.date || new Date().toISOString().split('T')[0];

    const rawTime = r.incident_time || '';
    const incTime = (rawTime && !rawTime.toLowerCase().includes('min')) ? rawTime : await getEmployeeScheduledShiftTime(empNoClean, incDate);
    const incPlace = 'Chowking SM Clark';
    const offense = r.rule_description || r.title || 'Tardiness: Late arrival';
    const existingExplanation = r.explanation || '';

    const isAdminUser = (typeof isUserAdmin === 'function' && isUserAdmin()) && window.portalRole !== 'personal';
    const printBtnHtml = isAdminUser ? `
        <button onclick="printOfficialIRForm('${r.id}')" class="bg-space-950 border border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/10 font-bold text-xs px-3.5 py-2 rounded-xl transition-all flex items-center gap-2">
            <i class="fa-solid fa-print"></i>
            <span>Print Official IR Form (PDF)</span>
        </button>` : '';

    modal.innerHTML = `
    <div class="glass-card w-full max-w-xl p-3.5 sm:p-4 rounded-3xl border border-white/10 shadow-2xl relative space-y-2.5 my-auto max-h-[96vh] overflow-hidden">
        <button onclick="document.getElementById('ir-form-modal').remove()" class="absolute top-3 right-4 text-space-400 hover:text-white transition-colors text-lg"><i class="fa-solid fa-xmark"></i></button>

        <!-- Official Header -->
        <div class="text-center border-b border-white/10 pb-1.5">
            <h2 class="text-xs font-black text-cyan-400 uppercase tracking-wider">FUSION</h2>
            <p class="text-[8px] font-bold text-slate-300 uppercase tracking-widest">Integrated Service Cooperative</p>
            <h3 class="text-[10px] font-black text-white uppercase tracking-widest mt-0.5 bg-space-950 py-0.5 rounded-xl border border-white/5">MEMBER'S REPORT / INCIDENT REPORT (IR)</h3>
        </div>

        <!-- Info Grid -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] bg-space-950/60 p-2.5 rounded-2xl border border-white/5 font-medium">
            <div><span class="text-cyan-400 font-bold">MEMBER EMPLOYEE:</span> <span class="text-white font-bold">${empName}</span></div>
            <div><span class="text-cyan-400 font-bold">STORE/UNIT:</span> <span class="text-white font-bold">${storeName}</span></div>
            <div><span class="text-cyan-400 font-bold">POSITION:</span> <span class="text-white font-bold">${empPos}</span></div>
            <div><span class="text-cyan-400 font-bold">DATE:</span> <span class="text-white font-bold">${incDate}</span></div>
        </div>

        <!-- Instruction -->
        <div class="bg-amber-500/10 border border-amber-500/20 p-2 rounded-2xl text-[9px] sm:text-[10px] text-amber-200 font-medium">
            <strong class="text-amber-400 block mb-0.5">TO THE SERVICE PROVIDER:</strong>
            In aid of Investigation, please explain your participation and/or what you know about the incident.
        </div>

        <!-- Details of Incident -->
        <div class="bg-space-950/60 p-2.5 rounded-2xl border border-white/5 space-y-1 text-xs">
            <p class="text-[9px] font-black text-cyan-400 uppercase tracking-widest">DETAILS OF INCIDENT / SITUATION:</p>
            <div class="grid grid-cols-2 gap-1.5 text-[10px] sm:text-[11px] text-slate-300">
                <div>📅 <strong>Date:</strong> ${incDate}</div>
                <div>⏰ <strong>Scheduled Shift Time:</strong> ${incTime}</div>
                <div>📍 <strong>Place:</strong> ${incPlace}</div>
            </div>
            <div class="pt-1 border-t border-white/5 text-[10px] sm:text-[11px] text-rose-300 font-bold">
                ⚠️ <strong>Offense / Rule:</strong> ${offense}
            </div>
            ${r.details ? `<p class="text-[9px] text-slate-400 italic mt-0.5">"${r.details}"</p>` : ''}
        </div>

        <!-- Explanation Input -->
        <div class="space-y-1">
            <label class="text-[9px] font-black text-amber-400 uppercase tracking-widest block"><i class="fa-solid fa-pen-to-square mr-1"></i> WHAT HAPPENED? / Employee Statement & Explanation:</label>
            <textarea id="ir-modal-explanation-input" placeholder="Please type your full statement and explanation regarding the incident here..." class="w-full bg-space-950 border border-amber-500/30 text-white rounded-2xl p-2.5 text-xs font-medium focus:ring-2 focus:ring-amber-500 outline-none h-20 sm:h-24 leading-snug resize-none">${existingExplanation}</textarea>
        </div>

        <!-- Actions -->
        <div class="pt-2 border-t border-white/10 flex flex-wrap items-center ${isAdminUser ? 'justify-between' : 'justify-end'} gap-2">
            ${printBtnHtml}
            <button onclick="submitIRExplanations('${r.id}')" id="btn-submit-ir-exp" class="bg-cyan-500 hover:bg-cyan-400 text-space-950 font-black text-xs uppercase tracking-wider px-5 py-2 rounded-xl transition-all shadow-lg active:scale-95">
                Submit Explanation
            </button>
        </div>
    </div>`;
}

async function submitIRExplanations(reportId) {
    const textInput = document.getElementById('ir-modal-explanation-input');
    if (!textInput) return;
    const explanation = textInput.value.trim();
    if (!explanation) return alert("Please type your explanation before submitting.");

    const btn = document.getElementById('btn-submit-ir-exp');
    if (btn) { btn.innerText = "Submitting..."; btn.disabled = true; }

    try {
        const { error } = await sb.from('cod_incident_reports').update({
            explanation: explanation,
            status: 'PENDING_REVIEW'
        }).eq('id', reportId);

        if (error) throw error;

        alert("✅ Your explanation has been submitted successfully to Supabase!");
        if (document.getElementById('ir-form-modal')) document.getElementById('ir-form-modal').remove();
        if (currentVaultEmp && typeof showVault === 'function') showVault(currentVaultEmp);
    } catch (err) {
        alert("Failed to submit explanation: " + err.message);
        if (btn) { btn.innerText = "Submit Explanation"; btn.disabled = false; }
    }
}

async function printOfficialIRForm(reportId) {
    const reports = window.cachedIncidentReports || window.currentPendingIRs || [];
    let r = reports.find(item => item.id === reportId) || window.currentIRData;
    if (!r) return alert("Incident report data not available for printing.");

    const empNoClean = String(r.employee_id || r.employeeId || (currentVaultEmp ? currentVaultEmp.employee_no || currentVaultEmp.id : '')).trim();
    const empName = r.offender_name || (currentVaultEmp ? `${currentVaultEmp.first_name} ${currentVaultEmp.last_name}` : 'Employee');
    const incDate = r.incident_date || r.date || new Date().toISOString().split('T')[0];

    const scheduledTl = getScheduledTeamLeaderForDate(incDate, empNoClean || empName);

    if (document.getElementById('ir-print-options-modal')) {
        document.getElementById('ir-print-options-modal').remove();
    }

    const modal = document.createElement('div');
    modal.id = 'ir-print-options-modal';
    modal.className = 'fixed inset-0 bg-space-950/80 backdrop-blur-md z-[200] flex items-center justify-center p-4';

    const emps = window.allEmployeesList || window.employees || (typeof allEmployeesList !== 'undefined' ? allEmployeesList : []);
    const leaderKeywords = ["team leader", "tl", "coordinator"];
    const leaders = (Array.isArray(emps) ? emps : []).filter(e => {
        const pos = String(e.position || '').toLowerCase();
        return leaderKeywords.some(k => pos.includes(k)) && !e.is_resigned && !e.isResigned;
    });

    let tlOptionsHtml = `<option value="${scheduledTl.name}" selected>⭐ ${scheduledTl.name} (Scheduled TL)</option>`;
    leaders.forEach(e => {
        const name = `${e.first_name || e.firstName || ''} ${e.last_name || e.lastName || ''}`.trim();
        if (name && name !== scheduledTl.name) {
            tlOptionsHtml += `<option value="${name}">${name} (${e.position || 'TL'})</option>`;
        }
    });
    tlOptionsHtml += `<option value="__custom__">✏️ Custom / Type Name...</option>`;

    modal.innerHTML = `
    <div class="glass-card w-full max-w-md p-6 rounded-3xl border border-cyan-500/30 shadow-2xl space-y-4 relative">
        <button onclick="document.getElementById('ir-print-options-modal').remove()" class="absolute top-4 right-4 text-space-400 hover:text-white transition-colors text-lg"><i class="fa-solid fa-xmark"></i></button>

        <div class="border-b border-white/10 pb-3">
            <h3 class="text-sm font-black text-cyan-400 uppercase tracking-wider flex items-center gap-2">
                <i class="fa-solid fa-print"></i> Print Official IR Form Options
            </h3>
            <p class="text-[10px] text-slate-300 mt-0.5">Member: <strong class="text-white">${empName}</strong> • Date: ${incDate}</p>
        </div>

        <!-- Team Leader / Coordinator Selector -->
        <div class="space-y-1.5">
            <label class="text-[10px] font-bold text-cyan-400 uppercase tracking-wider block">Assigned Superior (Team Leader / Coordinator):</label>
            <select id="ir-print-tl-select" onchange="toggleCustomTlInput(this.value)" class="w-full bg-space-950 border border-white/10 text-white text-xs rounded-xl p-3 outline-none focus:border-cyan-500 font-bold">
                ${tlOptionsHtml}
            </select>
        </div>

        <!-- Custom Superior Name Input -->
        <div id="ir-print-custom-tl-box" class="hidden space-y-1">
            <label class="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Custom Superior Name:</label>
            <input type="text" id="ir-print-custom-tl-input" placeholder="Enter superior name..." class="w-full bg-space-950 border border-white/10 text-white text-xs rounded-xl p-2.5 outline-none focus:border-cyan-500 font-medium">
        </div>

        <!-- Checkbox for Online Explanation -->
        <div class="bg-space-950/60 p-3.5 rounded-2xl border border-white/5 space-y-2">
            <label class="flex items-start gap-3 cursor-pointer">
                <input type="checkbox" id="ir-print-include-explanation" class="mt-0.5 w-4 h-4 rounded border-amber-500/50 bg-space-950 text-amber-500 focus:ring-amber-500">
                <div class="space-y-0.5">
                    <span class="text-xs font-bold text-amber-300 block">Include online explanation comment</span>
                    <span class="text-[10px] text-slate-400 block leading-tight">Uncheck (default) to print a blank box so the employee can write their statement by hand on paper.</span>
                </div>
            </label>
        </div>

        <!-- Confirm Print Button -->
        <button onclick="executeIRPrint('${r.id}')" class="w-full bg-cyan-500 hover:bg-cyan-400 text-space-950 font-black text-xs uppercase tracking-wider py-3 rounded-xl transition-all shadow-lg shadow-cyan-500/20 flex items-center justify-center gap-2 active:scale-95">
            <i class="fa-solid fa-print"></i>
            <span>Generate & Print Document</span>
        </button>
    </div>`;

    document.body.appendChild(modal);
}

function toggleCustomTlInput(val) {
    const box = document.getElementById('ir-print-custom-tl-box');
    if (box) {
        if (val === '__custom__') box.classList.remove('hidden');
        else box.classList.add('hidden');
    }
}

async function executeIRPrint(reportId) {
    const emps = window.allEmployeesList || window.employees || (typeof allEmployeesList !== 'undefined' ? allEmployeesList : []);
    const reports = window.cachedIncidentReports || window.currentPendingIRs || window.userAllIRs || [];
    let r = (window.currentIRData && String(window.currentIRData.id) === String(reportId)) ? window.currentIRData : (reports.find(item => String(item.id) === String(reportId)) || window.currentIRData);
    if (!r) return alert("Incident report data not available for printing.");

    let empNoClean = String(r.employee_id || r.employee_no || r.offender_emp_no || r.offender_id || (currentVaultEmp ? currentVaultEmp.employee_no || currentVaultEmp.id : '')).trim();
    if (!empNoClean && r.id && typeof r.id === 'string' && r.id.startsWith('IR-')) {
        const parts = r.id.split('-');
        if (parts.length >= 2 && /^\d+$/.test(parts[1])) empNoClean = parts[1];
    }
    let empName = r.offender_name || r.employee_name || (currentVaultEmp ? `${currentVaultEmp.first_name} ${currentVaultEmp.last_name}` : 'Employee');

    let targetEmp = Array.isArray(emps) ? emps.find(e => {
        if (empNoClean && (String(e.employee_no).trim() === empNoClean || String(e.id).trim() === empNoClean)) return true;
        if (empName) {
            const full1 = `${e.first_name || ''} ${e.last_name || ''}`.trim().toLowerCase();
            const full2 = `${e.last_name || ''} ${e.first_name || ''}`.trim().toLowerCase();
            const target = empName.toLowerCase().trim();
            if (full1 === target || full2 === target || target.includes(full1) || full1.includes(target)) return true;
        }
        return false;
    }) : null;

    if (targetEmp) {
        if (!empName || empName === 'Employee') empName = `${targetEmp.first_name || ''} ${targetEmp.last_name || ''}`.trim();
        if (!empNoClean) empNoClean = targetEmp.employee_no;
    }

    const resolvePosTag = (e, no, name) => {
        const STORE_MAP = {
            '152398': 'SO', '16249': 'SC', '848985': 'SC', '11436': 'SC',
            '856638': 'Assembler', '853485': 'Assembler', '860943': 'Assembler',
            '380843': 'Fryman', '858838': 'Fryman', '858872': 'Noodles',
            '858839': 'Noodles', '858852': 'Backup', '858820': 'Backup', '858836': 'Cashier'
        };
        const idKey = no || (e ? e.employee_no : '');
        if (idKey && STORE_MAP[idKey]) return STORE_MAP[idKey];

        if (name) {
            const nu = name.toUpperCase();
            if (nu.includes('CHARLIE') || nu.includes('FRANCISCO')) return 'Assembler';
            if (nu.includes('CLARENCE') || nu.includes('ARTABA')) return 'Fryman';
            if (nu.includes('ELLEIN') || nu.includes('MACABANTI') || nu.includes('MILADO')) return 'Backup';
            if (nu.includes('AIRA') || nu.includes('AVANCENA')) return 'Cashier';
            if (nu.includes('TRUNKS') || nu.includes('GONZALES')) return 'Assembler';
            if (nu.includes('MIRWIN') || nu.includes('BALATUCAN')) return 'Noodles';
            if (nu.includes('MARK KEVIN') || nu.includes('CANLAS')) return 'Noodles';
            if (nu.includes('CAMILLE') || nu.includes('SUAREZ')) return 'Backup';
            if (nu.includes('ROY') || nu.includes('REVAMONTE')) return 'Fryman';
            if (nu.includes('ARWIN') || nu.includes('BASA')) return 'SO';
            if (nu.includes('MELODY') || nu.includes('BATURI')) return 'SC';
            if (nu.includes('ANGELICA') || nu.includes('BAUTISTA')) return 'SC';
            if (nu.includes('JOSH') || nu.includes('ORDONEZ')) return 'SC';
        }

        if (e) {
            let p = (e.position || '').trim();
            if (p && p.toLowerCase() !== 'crew' && p.toLowerCase() !== 'crew member') return p;
            if (e.scheduler_position && e.scheduler_position.trim() && e.scheduler_position.trim().toLowerCase() !== 'crew') return e.scheduler_position.trim();
            if (e.station && e.station.trim() && e.station.trim().toLowerCase() !== 'crew') return e.station.trim();
            let certs = [];
            if (Array.isArray(e.certified_positions)) certs = e.certified_positions;
            else if (typeof e.certified_positions === 'string' && e.certified_positions.trim()) {
                try { certs = JSON.parse(e.certified_positions); } catch(err) { certs = [e.certified_positions]; }
            }
            if (certs.length > 0) {
                const valid = certs.filter(c => c && c.trim() && c.trim().toLowerCase() !== 'crew');
                if (valid.length > 0) return valid.join(' / ');
            }
        }
        return (e && e.position) ? e.position : 'Crew';
    };

    const empPos = resolvePosTag(targetEmp || currentVaultEmp, empNoClean, empName);
    const storeName = 'Chowking SM Clark';
    const incDate = r.incident_date || r.date || new Date().toISOString().split('T')[0];

    const rawTime = r.incident_time || '';
    let incTime = "08:00 AM - 05:00 PM";
    if (rawTime && !rawTime.toLowerCase().includes('min')) {
        incTime = rawTime;
    } else {
        const scheds = window.weeklySchedules || (typeof weeklySchedules !== 'undefined' ? weeklySchedules : []);
        if (Array.isArray(scheds)) {
            const s = scheds.find(item => String(item.employee_id || item.employeeId || '').trim() === empNoClean && item.date === incDate);
            if (s) {
                const txt = s.schedule_text || s.scheduleText || s.tag || '';
                if (txt && !txt.toLowerCase().includes('min')) incTime = txt;
            }
        }
    }
    const incPlace = 'Chowking SM Clark';

    const tlSelect = document.getElementById('ir-print-tl-select');
    let superiorName = "Team Leader";
    if (tlSelect) {
        if (tlSelect.value === '__custom__') {
            const customInput = document.getElementById('ir-print-custom-tl-input');
            superiorName = (customInput && customInput.value.trim()) ? customInput.value.trim() : "Team Leader";
        } else {
            superiorName = tlSelect.value;
        }
    }

    let superiorPos = "Team Leader";
    if (Array.isArray(emps)) {
        const foundEmp = emps.find(e => {
            const name = `${e.first_name || e.firstName || ''} ${e.last_name || e.lastName || ''}`.trim();
            return name.toLowerCase() === superiorName.toLowerCase();
        });
        if (foundEmp) {
            const posLower = String(foundEmp.position || '').toLowerCase();
            if (posLower.includes('coordinator')) superiorPos = "Coordinator";
            else if (posLower.includes('team leader') || posLower.includes('tl')) superiorPos = "Team Leader";
            else superiorPos = foundEmp.position || "Team Leader";
        }
    }

    const offense = r.rule_description || r.title || 'Tardiness: Late arrival';

    const includeExp = document.getElementById('ir-print-include-explanation')?.checked;
    let explanation = "";
    if (includeExp) {
        explanation = (document.getElementById('ir-modal-explanation-input') ? document.getElementById('ir-modal-explanation-input').value : '') || r.explanation || '';
        if (explanation === 'No statement submitted.') explanation = '';
    }

    if (document.getElementById('ir-print-options-modal')) {
        document.getElementById('ir-print-options-modal').remove();
    }

    const html = `
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <title>FUSION Member's Report - ${empName}</title>
        <style>
            @media print { body { margin: 15mm; } }
            body { font-family: Arial, sans-serif; color: #000; font-size: 11pt; line-height: 1.4; margin: 20px; }
            .border-box { border: 2px solid #000; padding: 20px; max-width: 800px; margin: 0 auto; }
            .header-title { text-align: center; margin-bottom: 20px; border-bottom: 2px solid #000; padding-bottom: 10px; }
            .header-title h1 { margin: 0; font-size: 16pt; font-weight: 900; letter-spacing: 1px; }
            .header-title h2 { margin: 2px 0 0 0; font-size: 11pt; font-weight: bold; }
            .header-title h3 { margin: 8px 0 0 0; font-size: 13pt; font-weight: 900; background-color: #eee; padding: 4px; border: 1px solid #000; text-transform: uppercase; }
            .grid-table { width: 100%; border-collapse: collapse; margin-bottom: 15px; }
            .grid-table td { border: 1px solid #000; padding: 6px 8px; font-size: 10pt; }
            .label { font-weight: bold; background-color: #f5f5f5; width: 22%; }
            .value { font-weight: bold; width: 28%; }
            .notice-box { border: 1px solid #000; padding: 10px; background-color: #fafafa; margin-bottom: 15px; font-size: 10pt; }
            .section-title { font-weight: 900; font-size: 11pt; text-transform: uppercase; margin-bottom: 6px; border-bottom: 1px solid #000; padding-bottom: 2px; }
            .details-box { border: 1px solid #000; padding: 10px; margin-bottom: 15px; font-size: 10pt; }
            .explanation-box { border: 1.5px solid #000; min-height: 420px; padding: 12px; margin-bottom: 20px; font-size: 10.5pt; white-space: pre-wrap; font-family: 'Courier New', monospace; background-color: #fff; }
            .sig-table { width: 100%; border-collapse: collapse; margin-top: 30px; }
            .sig-table td { width: 50%; text-align: center; vertical-align: bottom; height: 60px; font-size: 10pt; }
            .sig-line { border-top: 1px solid #000; width: 80%; margin: 0 auto; padding-top: 4px; font-weight: bold; }
        </style>
    </head>
    <body onload="window.print()">
        <div class="border-box">
            <div class="header-title">
                <h1>FUSION</h1>
                <h2>Integrated Service Cooperative</h2>
                <h3>MEMBER'S REPORT / INCIDENT REPORT (IR)</h3>
            </div>

            <table class="grid-table">
                <tr>
                    <td class="label">MEMBER EMPLOYEE:</td>
                    <td class="value">${empName}</td>
                    <td class="label">STORE/UNIT:</td>
                    <td class="value">${storeName}</td>
                </tr>
                <tr>
                    <td class="label">POSITION:</td>
                    <td class="value">${empPos}</td>
                    <td class="label">DATE:</td>
                    <td class="value">${incDate}</td>
                </tr>
            </table>

            <div class="notice-box">
                <strong>TO THE SERVICE PROVIDER:</strong><br>
                In aid of Investigation, please explain your participation and/or what you know about the incident.
            </div>

            <div class="details-box">
                <div class="section-title">DETAILS OF INCIDENT / SITUATION</div>
                <table style="width: 100%; margin-top: 5px; font-size: 10pt;">
                    <tr>
                        <td><strong>Date:</strong> ${incDate}</td>
                        <td><strong>Time:</strong> ${incTime}</td>
                        <td><strong>Place:</strong> ${incPlace}</td>
                    </tr>
                </table>
                <p style="margin-top: 8px; margin-bottom: 0;"><strong>Offense / Violation:</strong> ${offense}</p>
                ${r.details ? `<p style="margin-top: 4px; font-style: italic; color: #444;">"${r.details}"</p>` : ''}
            </div>

            <div class="section-title">WHAT HAPPENED? / EMPLOYEE STATEMENT & EXPLANATION</div>
            <div class="explanation-box">${explanation}</div>

            <table class="sig-table">
                <tr>
                    <td>
                        <div class="sig-line">Submitted By: ${empName}<br><span style="font-weight: normal; font-size: 9pt;">Date: ${incDate}</span></div>
                    </td>
                    <td>
                        <div class="sig-line">Superior: ${superiorName}<br><span style="font-weight: normal; font-size: 9pt;">${superiorPos}</span></div>
                    </td>
                </tr>
            </table>
        </div>
    </body>
    </html>`;

    let printWin = window.open('', '_blank');
    if (printWin) {
        printWin.document.write(html);
        printWin.document.close();
    } else {
        alert("Please allow popups to print the IR Form.");
    }
}
