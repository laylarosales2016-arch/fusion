// Incident Report (IR) & Explanation Form Module

async function closeIncidentReportCase(reportId) {
    if (!confirm("Are you sure you want to mark this Incident Case as CLOSED?\n\nThis IR will no longer pop up or require explanation for the employee.")) return;

    try {
        const { error } = await sb.from('cod_incident_reports').update({
            status: 'RESOLVED',
            updated_at: new Date().toISOString()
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

    const empNoClean = String(r.employee_id || r.employeeId || (currentVaultEmp ? currentVaultEmp.employee_no || currentVaultEmp.id : '')).trim();
    const empName = r.offender_name || (currentVaultEmp ? `${currentVaultEmp.first_name} ${currentVaultEmp.last_name}` : 'Employee');
    const empPos = (currentVaultEmp ? currentVaultEmp.position : 'Crew Member') || 'Crew Member';
    const storeName = 'Chowking SM Clark';
    const incDate = r.incident_date || r.date || new Date().toISOString().split('T')[0];

    const rawTime = r.incident_time || '';
    const incTime = (rawTime && !rawTime.toLowerCase().includes('min')) ? rawTime : await getEmployeeScheduledShiftTime(empNoClean, incDate);
    const incPlace = 'Chowking SM Clark';
    const offense = r.rule_description || r.title || 'Tardiness: Late arrival';
    const existingExplanation = r.explanation || '';

    modal.innerHTML = `
    <div class="glass-card w-full max-w-2xl p-4 sm:p-5 rounded-3xl border border-white/10 shadow-2xl relative space-y-3 my-auto max-h-[92vh] overflow-y-auto">
        <button onclick="document.getElementById('ir-form-modal').remove()" class="absolute top-3 right-4 text-space-400 hover:text-white transition-colors text-lg"><i class="fa-solid fa-xmark"></i></button>

        <!-- Official Header -->
        <div class="text-center border-b border-white/10 pb-2.5">
            <h2 class="text-sm font-black text-cyan-400 uppercase tracking-wider">FUSION</h2>
            <p class="text-[9px] font-bold text-slate-300 uppercase tracking-widest">Integrated Service Cooperative</p>
            <h3 class="text-[11px] font-black text-white uppercase tracking-widest mt-1 bg-space-950 py-1 rounded-xl border border-white/5">MEMBER'S REPORT / INCIDENT REPORT (IR)</h3>
        </div>

        <!-- Info Grid -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-space-950/60 p-3 rounded-2xl border border-white/5 font-medium">
            <div><span class="text-cyan-400 font-bold">MEMBER EMPLOYEE:</span> <span class="text-white font-bold">${empName}</span></div>
            <div><span class="text-cyan-400 font-bold">STORE/UNIT:</span> <span class="text-white font-bold">${storeName}</span></div>
            <div><span class="text-cyan-400 font-bold">POSITION:</span> <span class="text-white font-bold">${empPos}</span></div>
            <div><span class="text-cyan-400 font-bold">DATE:</span> <span class="text-white font-bold">${incDate}</span></div>
        </div>

        <!-- Instruction -->
        <div class="bg-amber-500/10 border border-amber-500/20 p-2.5 rounded-2xl text-[10px] text-amber-200 font-medium">
            <strong class="text-amber-400 block mb-0.5">TO THE SERVICE PROVIDER:</strong>
            In aid of Investigation, please explain your participation and/or what you know about the incident.
        </div>

        <!-- Details of Incident -->
        <div class="bg-space-950/60 p-3 rounded-2xl border border-white/5 space-y-1.5 text-xs">
            <p class="text-[10px] font-black text-cyan-400 uppercase tracking-widest">DETAILS OF INCIDENT / SITUATION:</p>
            <div class="grid grid-cols-2 gap-2 text-[11px] text-slate-300">
                <div>📅 <strong>Date:</strong> ${incDate}</div>
                <div>⏰ <strong>Scheduled Shift Time:</strong> ${incTime}</div>
                <div>📍 <strong>Place:</strong> ${incPlace}</div>
            </div>
            <div class="pt-1.5 border-t border-white/5 text-[11px] text-rose-300 font-bold">
                ⚠️ <strong>Offense / Rule:</strong> ${offense}
            </div>
            ${r.details ? `<p class="text-[10px] text-slate-400 italic mt-0.5">"${r.details}"</p>` : ''}
        </div>

        <!-- Explanation Input -->
        <div class="space-y-1.5">
            <label class="text-[10px] font-black text-amber-400 uppercase tracking-widest block"><i class="fa-solid fa-pen-to-square mr-1"></i> WHAT HAPPENED? / Employee Statement & Explanation:</label>
            <textarea id="ir-modal-explanation-input" placeholder="Please type your full statement and explanation regarding the incident here..." class="w-full bg-space-950 border border-amber-500/30 text-white rounded-2xl p-3 text-xs font-medium focus:ring-2 focus:ring-amber-500 outline-none h-28 sm:h-32 leading-relaxed">${existingExplanation}</textarea>
        </div>

        <!-- Actions -->
        <div class="pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
            <button onclick="printOfficialIRForm('${r.id}')" class="bg-space-950 border border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/10 font-bold text-xs px-3.5 py-2 rounded-xl transition-all flex items-center gap-2">
                <i class="fa-solid fa-print"></i>
                <span>Print Official IR Form (PDF)</span>
            </button>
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
    const empPos = (currentVaultEmp ? currentVaultEmp.position : 'Crew Member') || 'Crew Member';
    const storeName = 'Chowking SM Clark';
    const incDate = r.incident_date || r.date || new Date().toISOString().split('T')[0];

    const rawTime = r.incident_time || '';
    const incTime = (rawTime && !rawTime.toLowerCase().includes('min')) ? rawTime : await getEmployeeScheduledShiftTime(empNoClean, incDate);
    const incPlace = 'Chowking SM Clark';

    const tl = getScheduledTeamLeaderForDate(incDate, empNoClean || empName);
    const superiorName = tl.name;
    const superiorPos = "Team Leader";

    const offense = r.rule_description || r.title || 'Tardiness: Late arrival';
    const explanation = (document.getElementById('ir-modal-explanation-input') ? document.getElementById('ir-modal-explanation-input').value : '') || r.explanation || 'No statement submitted.';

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

    const printWin = window.open('', '_blank');
    if (printWin) {
        printWin.document.write(html);
        printWin.document.close();
    } else {
        alert("Please allow popups to print the IR Form.");
    }
}
