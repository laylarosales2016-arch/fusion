// Parity Module 3: Full Code of Discipline (Rulebook, File New Report, Edit/Delete COD Reports),
// Employee DA Offence Level & Photo Evidence Manager (DADialog parity), Activity Logs Viewer,
// and Complete JSON Backup & Restore

(function () {
    let codSubTab = 'logs'; // 'logs' | 'new' | 'rulebook'
    let codPreselectedRule = null;
    let codNewPhotos = { complaint: [], ir: [], rtw: [] };
    let codEditingReportId = null;

    // 1. Upload helper to Supabase Storage ('backups' bucket)
    async function uploadFileToSupabaseBackups(file, folder) {
        if (!window.sb || !file) throw new Error('Supabase offline');
        const ext = (file.name.split('.').pop() || 'jpg').replace(/[^a-zA-Z0-9]/g, '');
        const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 40);
        const path = `${folder}/${Date.now()}_${cleanName}.${ext}`;
        const { error } = await window.sb.storage.from('backups').upload(path, file, { upsert: true, contentType: file.type || 'image/jpeg' });
        if (error) throw error;
        const { data: pub } = window.sb.storage.from('backups').getPublicUrl(path);
        return pub.publicUrl;
    }

    // 2. Enhance Incident Reports Panel with Sub-Tabs (Logs, File Report, FISC Rulebook)
    function patchCODPanel() {
        const origRenderReports = window.renderIncidentReportsPanel;
        const origOpenDetail = window.openReportDetailModal;
        if (typeof origRenderReports !== 'function') return;

        window.renderIncidentReportsPanel = async function (container) {
            const isAdmin = window.portalRole === 'admin' || window.portalRole === 'superadmin';
            // Wrap container with sub-nav bar
            container.innerHTML = `
                <div class="p-4 md:p-6">
                    <div class="flex flex-wrap gap-2 mb-6 bg-space-950/70 p-2 rounded-2xl border border-white/10">
                        <button onclick="window.switchCodSubTab('logs')" class="flex-1 min-w-[110px] py-2.5 px-4 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${codSubTab === 'logs' ? 'bg-cyan-500 text-space-950 shadow' : 'text-space-400 hover:text-white'}">
                            <i class="fa-solid fa-folder-open mr-1.5"></i>Incident Logs
                        </button>
                        ${isAdmin ? `<button onclick="window.switchCodSubTab('new')" class="flex-1 min-w-[110px] py-2.5 px-4 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${codSubTab === 'new' ? 'bg-rose-500 text-white shadow' : 'text-space-400 hover:text-white'}">
                            <i class="fa-solid fa-file-circle-plus mr-1.5"></i>File New Report
                        </button>` : ''}
                        <button onclick="window.switchCodSubTab('rulebook')" class="flex-1 min-w-[110px] py-2.5 px-4 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${codSubTab === 'rulebook' ? 'bg-amber-500 text-space-950 shadow' : 'text-space-400 hover:text-white'}">
                            <i class="fa-solid fa-book-open mr-1.5"></i>FISC Rulebook
                        </button>
                    </div>
                    <div id="cod-subtab-body"></div>
                </div>`;

            const body = document.getElementById('cod-subtab-body');
            if (codSubTab === 'logs') {
                await origRenderReports(body);
            } else if (codSubTab === 'new') {
                renderCodReportForm(body, null);
            } else {
                renderCodRulebook(body);
            }
        };

        if (typeof origOpenDetail === 'function') {
            window.openReportDetailModal = function (reportId) {
                origOpenDetail(reportId);
                const isAdmin = window.portalRole === 'admin' || window.portalRole === 'superadmin';
                const modal = document.getElementById('report-detail-modal');
                if (!modal || !isAdmin) return;
                const footer = modal.querySelector('.mt-6.pt-4.border-t');
                if (footer && !footer.querySelector('.btn-cod-edit-del')) {
                    const wrap = document.createElement('div');
                    wrap.className = 'btn-cod-edit-del flex items-center gap-2';
                    wrap.innerHTML = `
                        <button onclick="window.openEditCodReportModal('${reportId}')" class="bg-amber-500/20 border border-amber-500/30 text-amber-300 px-3 py-2 rounded-xl font-bold text-xs uppercase hover:bg-amber-500/30"><i class="fa-solid fa-pen mr-1"></i>Edit</button>
                        <button onclick="window.deleteCodReport('${reportId}')" class="bg-rose-500/20 border border-rose-500/30 text-rose-300 px-3 py-2 rounded-xl font-bold text-xs uppercase hover:bg-rose-500/30"><i class="fa-solid fa-trash mr-1"></i>Delete</button>`;
                    footer.insertBefore(wrap, footer.lastElementChild);
                }
            };
        }
    }

    window.switchCodSubTab = function (tab) {
        codSubTab = tab;
        const container = document.getElementById('attendance-list');
        if (container) window.renderIncidentReportsPanel(container);
    };

    // 3. FISC Rulebook Renderer
    function renderCodRulebook(container) {
        const penalties = window.COD_CATEGORY_PENALTIES || [];
        const sections = window.COD_RULE_SECTIONS || [];
        const isAdmin = window.portalRole === 'admin' || window.portalRole === 'superadmin';

        container.innerHTML = `
            <div class="space-y-6">
                <div class="glass-card p-5 rounded-2xl border-amber-500/20 overflow-x-auto">
                    <h4 class="text-xs font-black text-amber-400 uppercase tracking-widest mb-3"><i class="fa-solid fa-scale-balanced mr-2"></i>Table of Offenses Penalty Matrix (Categories A – E)</h4>
                    <table class="w-full text-left border-collapse text-[10px] min-w-[600px]">
                        <thead>
                            <tr class="bg-space-950 text-space-400 uppercase border-b border-white/10">
                                <th class="p-2.5">Category</th><th class="p-2.5">1st</th><th class="p-2.5">2nd</th><th class="p-2.5">3rd</th><th class="p-2.5">4th</th><th class="p-2.5">5th</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-white/5 text-slate-200">
                            ${penalties.map(p => `
                                <tr>
                                    <td class="p-2.5 font-black text-cyan-300">${p.label}<br><span class="text-[9px] text-space-400 font-normal">${p.description}</span></td>
                                    <td class="p-2.5">${p.firstOffense}</td><td class="p-2.5">${p.secondOffense}</td><td class="p-2.5">${p.thirdOffense}</td><td class="p-2.5">${p.fourthOffense}</td><td class="p-2.5">${p.fifthOffense}</td>
                                </tr>`).join('')}
                        </tbody>
                    </table>
                </div>

                <div class="flex flex-col sm:flex-row gap-3">
                    <input type="text" id="cod-rulebook-search" oninput="window.filterCodRulebook()" placeholder="Search rule description, number, or category (A-E)..." class="flex-1 bg-space-950 border border-white/10 text-white rounded-xl px-4 py-3 text-xs outline-none focus:ring-1 focus:ring-amber-400">
                </div>

                <div id="cod-rulebook-sections" class="space-y-4">
                    ${renderRuleSectionsHtml(sections, '', isAdmin)}
                </div>
            </div>`;
    }

    function renderRuleSectionsHtml(sections, query, isAdmin) {
        const q = (query || '').toLowerCase().trim();
        let html = '';
        sections.forEach(sec => {
            const matchedRules = sec.rules.filter(r => {
                if (!q) return true;
                return r.description.toLowerCase().includes(q) ||
                    r.category.toLowerCase() === q ||
                    ('category ' + r.category.toLowerCase()).includes(q) ||
                    r.ruleNumber.toLowerCase().includes(q);
            });
            if (matchedRules.length === 0) return;

            html += `
                <div class="glass-card p-5 rounded-2xl border border-white/10 space-y-3">
                    <div class="border-b border-white/10 pb-2">
                        <h4 class="text-xs font-black text-cyan-300 uppercase tracking-widest">${sec.title}</h4>
                        <p class="text-[9px] text-space-400 uppercase mt-0.5">${sec.description}</p>
                    </div>
                    <div class="space-y-2.5">
                        ${matchedRules.map(r => {
                            const catColor = (r.category === 'E' || r.category === 'D') ? 'bg-rose-500/20 text-rose-300 border-rose-500/30' : (r.category === 'C' ? 'bg-amber-500/20 text-amber-300 border-amber-500/30' : 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30');
                            return `
                                <div class="bg-space-950/60 p-4 rounded-xl border border-white/5 space-y-2">
                                    <div class="flex items-start justify-between gap-3">
                                        <p class="text-xs text-slate-200 leading-relaxed flex-1">${r.description}</p>
                                        <span class="px-2 py-0.5 rounded border text-[9px] font-black shrink-0 ${catColor}">Cat ${r.category}</span>
                                    </div>
                                    <div class="flex flex-wrap items-center justify-between gap-2 pt-1 text-[9px] text-space-400">
                                        <span>1st: <strong class="text-slate-200">${r.firstOffense}</strong> ${r.secondOffense !== '-' ? `• 2nd: <strong class="text-slate-200">${r.secondOffense}</strong>` : ''} ${r.thirdOffense !== '-' ? `• 3rd: <strong class="text-slate-200">${r.thirdOffense}</strong>` : ''}</span>
                                        ${isAdmin ? `<button onclick="window.fileReportForRule('${r.id}')" class="px-3 py-1 bg-rose-500/20 border border-rose-500/30 text-rose-300 rounded-lg font-black uppercase hover:bg-rose-500/30">File Report</button>` : ''}
                                    </div>
                                </div>`;
                        }).join('')}
                    </div>
                </div>`;
        });
        return html || `<p class="text-center text-xs text-space-400 py-8">No rules matched your search.</p>`;
    }

    window.filterCodRulebook = function () {
        const q = document.getElementById('cod-rulebook-search')?.value || '';
        const box = document.getElementById('cod-rulebook-sections');
        const isAdmin = window.portalRole === 'admin' || window.portalRole === 'superadmin';
        if (box) box.innerHTML = renderRuleSectionsHtml(window.COD_RULE_SECTIONS || [], q, isAdmin);
    };

    window.fileReportForRule = function (ruleId) {
        const all = window.getCodAllRules ? window.getCodAllRules() : [];
        codPreselectedRule = all.find(r => r.id === ruleId) || null;
        window.switchCodSubTab('new');
    };

    // 4. File New COD Report & Edit Existing Report
    function renderCodReportForm(container, existingReport) {
        codEditingReportId = existingReport ? existingReport.id : null;
        const allRules = window.getCodAllRules ? window.getCodAllRules() : [];
        const selectedRuleObj = existingReport && existingReport.rule_id
            ? allRules.find(r => r.id === existingReport.rule_id)
            : codPreselectedRule;

        const parseArr = (val) => {
            if (Array.isArray(val)) return [...val];
            if (typeof val === 'string' && val.trim()) { try { return JSON.parse(val); } catch (e) { return []; } }
            return [];
        };

        codNewPhotos = {
            complaint: existingReport ? parseArr(existingReport.complaint_form_uris) : [],
            ir: existingReport ? parseArr(existingReport.employee_ir_photo_uris) : [],
            rtw: existingReport ? parseArr(existingReport.rtw_fusion_form_uris) : []
        };

        const sources = ["Store Complaint", "Qualtrics", "Grab", "Food Panda", "Tillster", "Absent", "Late", "House Rule", "Other"];
        const validities = ["VALID", "INVALID", "PENDING_EVALUATION"];
        const statuses = ["PENDING", "PENDING_EXPLANATION", "UNDER_INVESTIGATION", "RESOLVED", "DISMISSED"];
        const counts = ["None", "1st Offense", "2nd Offense", "3rd Offense", "4th Offense", "5th Offense"];

        const activeEmps = (window.employees || []).filter(e => !(e.position || '').toLowerCase().includes('excrew'))
            .sort((a, b) => (a.first_name || '').localeCompare(b.first_name || ''));

        const today = new Date().toISOString().split('T')[0];

        container.innerHTML = `
            <div class="glass-card p-6 md:p-8 rounded-3xl border-rose-500/20 space-y-5 max-w-3xl mx-auto">
                <div class="flex items-center justify-between border-b border-white/10 pb-3">
                    <div>
                        <h4 class="text-sm font-black text-white uppercase tracking-widest">${existingReport ? 'Edit Incident Report (' + existingReport.id + ')' : 'File New Incident Report'}</h4>
                        <p class="text-[9px] text-rose-400 font-bold uppercase tracking-widest">FISC Code of Discipline Filing</p>
                    </div>
                    ${existingReport ? `<button onclick="window.cancelCodReportForm(true)" class="text-space-400 hover:text-white"><i class="fa-solid fa-circle-xmark text-xl"></i></button>` : ''}
                </div>

                <div>
                    <label class="info-label">Incident Title / Summary *</label>
                    <input type="text" id="cod-f-title" value="${(existingReport?.title || '').replace(/"/g, '&quot;')}" placeholder="e.g. Rude behavior / Tardiness / Quality issue" class="bg-space-950 border border-white/10 text-white rounded-xl px-4 py-3 text-xs w-full font-bold">
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                        <label class="info-label">Complaint Source *</label>
                        <select id="cod-f-source" class="bg-space-950 border border-white/10 text-white rounded-xl px-3 py-2.5 text-xs w-full">
                            ${sources.map(s => `<option value="${s}" ${(existingReport?.incident_source || 'Store Complaint') === s ? 'selected' : ''}>${s}</option>`).join('')}
                        </select>
                    </div>
                    <div>
                        <label class="info-label">Validity</label>
                        <select id="cod-f-validity" class="bg-space-950 border border-white/10 text-white rounded-xl px-3 py-2.5 text-xs w-full">
                            ${validities.map(v => `<option value="${v}" ${(existingReport?.validity || 'VALID') === v ? 'selected' : ''}>${v}</option>`).join('')}
                        </select>
                    </div>
                    <div>
                        <label class="info-label">Status</label>
                        <select id="cod-f-status" class="bg-space-950 border border-white/10 text-white rounded-xl px-3 py-2.5 text-xs w-full">
                            ${statuses.map(s => `<option value="${s}" ${(existingReport?.status || 'PENDING') === s ? 'selected' : ''}>${s}</option>`).join('')}
                        </select>
                    </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label class="info-label">Incident Date *</label>
                        <input type="date" id="cod-f-date" value="${existingReport?.incident_date || existingReport?.date || today}" class="bg-space-950 border border-white/10 text-white rounded-xl px-4 py-2.5 text-xs w-full">
                    </div>
                    <div>
                        <label class="info-label">Incident Time / Shift</label>
                        <input type="text" id="cod-f-time" value="${(existingReport?.incident_time || '12:00 PM').replace(/"/g, '&quot;')}" placeholder="e.g. 09:30 AM or 08:00 AM - 05:00 PM" class="bg-space-950 border border-white/10 text-white rounded-xl px-4 py-2.5 text-xs w-full">
                    </div>
                </div>

                <div>
                    <label class="info-label">Involved Employee(s) * (Select or enter comma-separated names)</label>
                    <select id="cod-f-emp-picker" onchange="window.appendCodOffenderFromPicker(this)" class="bg-space-950 border border-white/10 text-white rounded-xl px-3 py-2.5 text-xs w-full mb-2">
                        <option value="">+ Add Crew Member from Roster...</option>
                        ${activeEmps.map(e => `<option value="${(e.first_name + ' ' + e.last_name).trim()}">${e.first_name} ${e.last_name} (${e.position || 'Crew'})</option>`).join('')}
                    </select>
                    <input type="text" id="cod-f-offender" value="${(existingReport?.offender_name || '').replace(/"/g, '&quot;')}" placeholder="e.g. Juan Dela Cruz, Maria Santos" class="bg-space-950 border border-white/10 text-white rounded-xl px-4 py-2.5 text-xs w-full">
                </div>

                <div>
                    <label class="info-label">COD Rule Violated (Optional)</label>
                    <select id="cod-f-rule" onchange="window.updateCodPenaltyPreview()" class="bg-space-950 border border-white/10 text-white rounded-xl px-3 py-2.5 text-xs w-full">
                        <option value="">None (No Rule Violation Selected)</option>
                        ${allRules.map(r => `<option value="${r.id}" ${selectedRuleObj && selectedRuleObj.id === r.id ? 'selected' : ''}>[Cat ${r.category}] ${r.sectionTitle} - ${r.description.slice(0, 90)}</option>`).join('')}
                    </select>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label class="info-label">Offense Count</label>
                        <select id="cod-f-count" onchange="window.updateCodPenaltyPreview()" class="bg-space-950 border border-white/10 text-white rounded-xl px-3 py-2.5 text-xs w-full">
                            ${counts.map(c => `<option value="${c}" ${(existingReport?.offense_count || (selectedRuleObj ? '1st Offense' : 'None')) === c ? 'selected' : ''}>${c}</option>`).join('')}
                        </select>
                    </div>
                    <div>
                        <label class="info-label">Recommended Penalty</label>
                        <input type="text" id="cod-f-penalty" readonly value="${existingReport?.recommended_penalty || 'None'}" class="bg-space-950/60 border border-amber-500/30 text-amber-300 font-black rounded-xl px-4 py-2.5 text-xs w-full">
                    </div>
                </div>

                <div>
                    <label class="info-label">Incident Details / Narrative *</label>
                    <textarea id="cod-f-details" placeholder="Describe what happened..." class="bg-space-950 border border-white/10 text-white rounded-xl p-4 text-xs w-full h-28 resize-none">${existingReport?.details || ''}</textarea>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-white/10">
                    <div class="bg-space-950/60 p-3 rounded-xl border border-white/10">
                        <p class="text-[9px] font-black text-cyan-400 uppercase mb-2">Complaint Form Photos (<span id="cod-cnt-complaint">${codNewPhotos.complaint.length}</span>)</p>
                        <input type="file" multiple accept="image/*" onchange="window.uploadCodFormPhotos(event, 'complaint')" class="text-[10px] text-slate-300 w-full">
                    </div>
                    <div class="bg-space-950/60 p-3 rounded-xl border border-white/10">
                        <p class="text-[9px] font-black text-amber-400 uppercase mb-2">Employee IR Photos (<span id="cod-cnt-ir">${codNewPhotos.ir.length}</span>)</p>
                        <input type="file" multiple accept="image/*" onchange="window.uploadCodFormPhotos(event, 'ir')" class="text-[10px] text-slate-300 w-full">
                    </div>
                    <div class="bg-space-950/60 p-3 rounded-xl border border-white/10">
                        <p class="text-[9px] font-black text-emerald-400 uppercase mb-2">RTW / Fusion Photos (<span id="cod-cnt-rtw">${codNewPhotos.rtw.length}</span>)</p>
                        <input type="file" multiple accept="image/*" onchange="window.uploadCodFormPhotos(event, 'rtw')" class="text-[10px] text-slate-300 w-full">
                    </div>
                </div>

                <div class="flex gap-3 pt-2">
                    <button onclick="window.submitCodReportForm()" id="btn-submit-cod-report" class="flex-1 py-3.5 bg-rose-500 text-white font-black uppercase text-xs tracking-widest rounded-xl hover:bg-rose-400 transition-all">
                        ${existingReport ? 'Save Report Changes' : 'Submit Incident Report'}
                    </button>
                    <button onclick="window.cancelCodReportForm(${!!existingReport})" class="px-6 py-3.5 text-space-400 text-xs font-bold uppercase hover:text-white">Cancel</button>
                </div>
            </div>`;
        window.updateCodPenaltyPreview();
    }

    window.cancelCodReportForm = function (isModal) {
        codEditingReportId = null;
        codPreselectedRule = null;
        if (isModal) {
            document.getElementById('cod-edit-modal')?.classList.add('hidden');
        } else {
            window.switchCodSubTab('logs');
        }
    };

    window.appendCodOffenderFromPicker = function (sel) {
        const val = sel.value.trim();
        if (!val) return;
        const inp = document.getElementById('cod-f-offender');
        const cur = inp.value.split(',').map(s => s.trim()).filter(Boolean);
        if (!cur.includes(val)) cur.push(val);
        inp.value = cur.join(', ');
        sel.value = '';
    };

    window.updateCodPenaltyPreview = function () {
        const ruleId = document.getElementById('cod-f-rule')?.value;
        const count = document.getElementById('cod-f-count')?.value || 'None';
        const penEl = document.getElementById('cod-f-penalty');
        if (!penEl) return;
        const all = window.getCodAllRules ? window.getCodAllRules() : [];
        const rule = all.find(r => r.id === ruleId);
        penEl.value = rule ? window.getCodPenaltyForOffense(rule, count) : 'None';
    };

    window.uploadCodFormPhotos = async function (ev, kind) {
        const files = Array.from(ev.target.files || []);
        if (files.length === 0) return;
        try {
            for (const f of files) {
                const url = await uploadFileToSupabaseBackups(f, `cod_reports/${kind}`);
                codNewPhotos[kind].push(url);
            }
            const cntEl = document.getElementById(`cod-cnt-${kind}`);
            if (cntEl) cntEl.innerText = codNewPhotos[kind].length;
            alert(`Uploaded ${files.length} photo(s).`);
        } catch (e) { alert('Photo upload failed: ' + e.message); }
    };

    window.submitCodReportForm = async function () {
        if (!window.sb) return;
        const title = document.getElementById('cod-f-title').value.trim();
        const offender = document.getElementById('cod-f-offender').value.trim();
        const details = document.getElementById('cod-f-details').value.trim();
        const incDate = document.getElementById('cod-f-date').value;
        const incTime = document.getElementById('cod-f-time').value.trim();
        const source = document.getElementById('cod-f-source').value;
        const validity = document.getElementById('cod-f-validity').value;
        const status = document.getElementById('cod-f-status').value;
        const ruleId = document.getElementById('cod-f-rule').value || null;
        const offCount = document.getElementById('cod-f-count').value;

        if (!title || !offender || !details) return alert('Title, Involved Employee(s), and Details are required.');

        const allRules = window.getCodAllRules ? window.getCodAllRules() : [];
        const rule = allRules.find(r => r.id === ruleId) || null;
        const penalty = rule ? window.getCodPenaltyForOffense(rule, offCount) : 'None';

        const btn = document.getElementById('btn-submit-cod-report');
        btn.disabled = true; btn.innerText = 'Saving...';

        try {
            const reportId = codEditingReportId || `REP-${incDate.replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;
            const payload = {
                id: reportId,
                title,
                offender_name: offender,
                incident_source: source,
                date: incDate,
                incident_date: incDate,
                incident_time: incTime || '12:00 PM',
                rule_id: rule ? rule.id : null,
                rule_description: rule ? rule.description : 'None (No Rule Violation Selected)',
                category: rule ? rule.category : null,
                offense_count: offCount,
                recommended_penalty: penalty,
                details,
                complaint_form_uris: codNewPhotos.complaint,
                employee_ir_photo_uris: codNewPhotos.ir,
                rtw_fusion_form_uris: codNewPhotos.rtw,
                status,
                validity,
                timestamp: Date.now()
            };
            const { error } = await window.sb.from('cod_incident_reports').upsert(payload, { onConflict: 'id' });
            if (error) throw error;
            await window.logActivity(codEditingReportId ? 'Update COD Report' : 'File COD Report', `ID: ${reportId}, Offender: ${offender}`);
            codPreselectedRule = null;
            codEditingReportId = null;
            document.getElementById('cod-edit-modal')?.classList.add('hidden');
            document.getElementById('report-detail-modal')?.classList.add('hidden');
            codSubTab = 'logs';
            window.switchCodSubTab('logs');
            alert('Incident report saved successfully.');
        } catch (e) {
            alert('Failed to save report: ' + e.message);
        } finally {
            btn.disabled = false;
        }
    };

    window.openEditCodReportModal = function (reportId) {
        const reports = window.cachedIncidentReports || [];
        const r = reports.find(x => x.id === reportId);
        if (!r) return;
        let modal = document.getElementById('cod-edit-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'cod-edit-modal';
            modal.className = 'fixed inset-0 z-[235] bg-black/80 backdrop-blur-xl flex items-center justify-center p-4 overflow-y-auto';
            document.body.appendChild(modal);
        }
        modal.innerHTML = `<div id="cod-edit-modal-inner" class="w-full max-w-3xl"></div>`;
        modal.classList.remove('hidden');
        renderCodReportForm(document.getElementById('cod-edit-modal-inner'), r);
    };

    window.deleteCodReport = async function (reportId) {
        if (!confirm(`Delete Incident Report ${reportId}?`) || !window.sb) return;
        try {
            const { error } = await window.sb.from('cod_incident_reports').delete().eq('id', reportId);
            if (error) throw error;
            await window.logActivity('Delete COD Report', `ID: ${reportId}`);
            document.getElementById('report-detail-modal')?.classList.add('hidden');
            window.switchCodSubTab('logs');
        } catch (e) { alert('Delete failed: ' + e.message); }
    };

    // 5. Employee Offence Levels & Evidence Photo Manager (DADialog parity)
    let offenceTargetEmp = null;
    let offenceState = null;

    window.openEmployeeOffenceManager = async function (empNo) {
        const emp = (window.employees || []).find(e => e.employee_no === empNo) || window.currentVaultEmp;
        if (!emp || !window.sb) return;
        // Fetch fresh
        const { data: fresh } = await window.sb.from('employees').select('*').eq('employee_no', emp.employee_no).maybeSingle();
        offenceTargetEmp = fresh || emp;

        const parseList = (v) => {
            if (Array.isArray(v)) return [...v];
            if (typeof v === 'string' && v.trim()) { try { return JSON.parse(v); } catch (e) { return []; } }
            return [];
        };

        offenceState = {
            lateLevel: parseInt(offenceTargetEmp.late_offence_level || 0, 10),
            absentLevel: parseInt(offenceTargetEmp.absent_offence_level || 0, 10),
            hamperingLevel: parseInt(offenceTargetEmp.hampering_offence_level || 0, 10),
            pendingDays: parseInt(offenceTargetEmp.pending_suspension_days || 0, 10),
            latePhotos: parseList(offenceTargetEmp.late_photo_uris),
            absentPhotos: parseList(offenceTargetEmp.absent_photo_uris),
            hamperingPhotos: parseList(offenceTargetEmp.hampering_photo_uris),
            customOffences: parseList(offenceTargetEmp.custom_offences).map(c => ({
                name: c.name || 'Custom Offence',
                level: parseInt(c.level || 0, 10),
                photo_uris: parseList(c.photo_uris)
            }))
        };

        renderOffenceManagerModal();
    };

    function renderOffenceManagerModal() {
        let modal = document.getElementById('offence-manager-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'offence-manager-modal';
            modal.className = 'fixed inset-0 z-[230] flex items-center justify-center p-4 hidden backdrop-blur-xl bg-space-950/80';
            document.body.appendChild(modal);
        }

        const renderLevelChips = (key, label, level, photos) => `
            <div class="bg-space-950/60 p-4 rounded-2xl border border-white/10 space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-xs font-black text-white uppercase">${label}</span>
                    <div class="flex items-center gap-2">
                        <label class="cursor-pointer px-2.5 py-1 bg-cyan-500/20 border border-cyan-500/30 text-cyan-300 text-[9px] font-black uppercase rounded-lg hover:bg-cyan-500/30">
                            <i class="fa-solid fa-upload mr-1"></i>Upload
                            <input type="file" multiple accept="image/*" class="hidden" onchange="window.uploadOffenceEvidence('${key}', event)">
                        </label>
                        ${photos.length > 0 ? `<button onclick="window.viewOffenceEvidence('${key}')" class="px-2.5 py-1 bg-amber-500/20 border border-amber-500/30 text-amber-300 text-[9px] font-black uppercase rounded-lg">View (${photos.length})</button>` : ''}
                    </div>
                </div>
                <div class="flex gap-1.5">
                    ${[0, 1, 2, 3, 4, 5].map(lv => `
                        <button onclick="window.setOffenceLevel('${key}', ${lv})" class="flex-1 py-1.5 rounded-lg text-[10px] font-black border transition-all ${level === lv ? 'bg-rose-500 text-white border-rose-400' : 'bg-space-900 text-space-400 border-white/10 hover:text-white'}">${lv === 0 ? 'None' : lv}</button>
                    `).join('')}
                </div>
            </div>`;

        modal.innerHTML = `
            <div class="glass-card rounded-[2rem] max-w-xl w-full max-h-[88vh] flex flex-col overflow-hidden border-rose-500/30 shadow-2xl">
                <div class="px-6 py-5 border-b border-white/5 flex items-center justify-between bg-space-900/60">
                    <div>
                        <h3 class="text-xs font-black text-white uppercase tracking-widest">Offence Levels & Evidence</h3>
                        <p class="text-[10px] text-rose-400 font-bold uppercase">${offenceTargetEmp.first_name} ${offenceTargetEmp.last_name} (#${offenceTargetEmp.employee_no})</p>
                    </div>
                    <button onclick="document.getElementById('offence-manager-modal').classList.add('hidden')" class="text-space-400 hover:text-white"><i class="fa-solid fa-circle-xmark text-lg"></i></button>
                </div>
                <div class="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar">
                    <div>
                        <label class="info-label">Pending Suspension Days</label>
                        <input type="number" id="offence-pending-susp" value="${offenceState.pendingDays}" min="0" class="bg-space-950 border border-white/10 text-white rounded-xl px-4 py-2 text-xs w-full">
                    </div>
                    ${renderLevelChips('late', 'Lates Offence', offenceState.lateLevel, offenceState.latePhotos)}
                    ${renderLevelChips('absent', 'Absent Offence', offenceState.absentLevel, offenceState.absentPhotos)}
                    ${renderLevelChips('hampering', 'Hampering Offence', offenceState.hamperingLevel, offenceState.hamperingPhotos)}
                    ${offenceState.customOffences.map((c, idx) => `
                        <div class="relative">
                            ${renderLevelChips('custom_' + idx, c.name, c.level, c.photo_uris)}
                            <button onclick="window.removeCustomOffence(${idx})" class="mt-1 text-[9px] text-rose-400 font-bold uppercase hover:underline">Remove "${c.name}"</button>
                        </div>`).join('')}
                    <button onclick="window.addCustomOffencePrompt()" class="w-full py-2.5 bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 text-xs font-black uppercase rounded-xl hover:bg-indigo-500/30">+ Add Custom Offence</button>
                </div>
                <div class="p-5 bg-space-900/60 border-t border-white/5 flex gap-3">
                    <button onclick="window.saveOffenceManager()" id="btn-save-offence-mgr" class="flex-1 py-2.5 bg-rose-500 text-white text-xs font-black uppercase rounded-xl hover:bg-rose-400">Save Changes</button>
                    <button onclick="document.getElementById('offence-manager-modal').classList.add('hidden')" class="px-4 py-2.5 text-space-400 text-xs font-bold uppercase hover:text-white">Cancel</button>
                </div>
            </div>`;
        modal.classList.remove('hidden');
    }

    window.setOffenceLevel = function (key, lv) {
        if (key === 'late') offenceState.lateLevel = lv;
        else if (key === 'absent') offenceState.absentLevel = lv;
        else if (key === 'hampering') offenceState.hamperingLevel = lv;
        else if (key.startsWith('custom_')) {
            const idx = parseInt(key.replace('custom_', ''), 10);
            if (offenceState.customOffences[idx]) offenceState.customOffences[idx].level = lv;
        }
        renderOffenceManagerModal();
    };

    window.addCustomOffencePrompt = function () {
        const name = prompt('Enter Custom Offence Name:');
        if (!name || !name.trim()) return;
        offenceState.customOffences.push({ name: name.trim(), level: 1, photo_uris: [] });
        renderOffenceManagerModal();
    };

    window.removeCustomOffence = function (idx) {
        offenceState.customOffences.splice(idx, 1);
        renderOffenceManagerModal();
    };

    window.uploadOffenceEvidence = async function (key, ev) {
        const files = Array.from(ev.target.files || []);
        if (files.length === 0) return;
        try {
            const urls = [];
            for (const f of files) {
                urls.push(await uploadFileToSupabaseBackups(f, `da_evidence/${offenceTargetEmp.employee_no}/${key}`));
            }
            if (key === 'late') offenceState.latePhotos.push(...urls);
            else if (key === 'absent') offenceState.absentPhotos.push(...urls);
            else if (key === 'hampering') offenceState.hamperingPhotos.push(...urls);
            else if (key.startsWith('custom_')) {
                const idx = parseInt(key.replace('custom_', ''), 10);
                if (offenceState.customOffences[idx]) offenceState.customOffences[idx].photo_uris.push(...urls);
            }
            renderOffenceManagerModal();
        } catch (e) { alert('Upload failed: ' + e.message); }
    };

    window.viewOffenceEvidence = function (key) {
        let photos = [];
        if (key === 'late') photos = offenceState.latePhotos;
        else if (key === 'absent') photos = offenceState.absentPhotos;
        else if (key === 'hampering') photos = offenceState.hamperingPhotos;
        else if (key.startsWith('custom_')) {
            const idx = parseInt(key.replace('custom_', ''), 10);
            photos = offenceState.customOffences[idx]?.photo_uris || [];
        }
        if (photos.length > 0 && typeof window.openReportPhotoViewer === 'function') {
            window.openReportPhotoViewer(photos[0], `${key.toUpperCase()} Evidence (${photos.length})`);
        }
    };

    window.saveOffenceManager = async function () {
        if (!offenceTargetEmp || !window.sb) return;
        const pendingDays = parseInt(document.getElementById('offence-pending-susp')?.value || '0', 10) || 0;
        const btn = document.getElementById('btn-save-offence-mgr');
        btn.disabled = true; btn.innerText = 'Saving...';
        try {
            const payload = {
                late_offence_level: offenceState.lateLevel,
                absent_offence_level: offenceState.absentLevel,
                hampering_offence_level: offenceState.hamperingLevel,
                pending_suspension_days: pendingDays,
                late_photo_uris: offenceState.latePhotos,
                absent_photo_uris: offenceState.absentPhotos,
                hampering_photo_uris: offenceState.hamperingPhotos,
                custom_offences: offenceState.customOffences
            };
            const { error } = await window.sb.from('employees').update(payload).eq('employee_no', offenceTargetEmp.employee_no);
            if (error) throw error;
            Object.assign(offenceTargetEmp, payload);
            await window.logActivity('Update Offence Levels', `Emp: ${offenceTargetEmp.employee_no}`);
            document.getElementById('offence-manager-modal').classList.add('hidden');
            if (window.currentVaultEmp && window.currentVaultEmp.employee_no === offenceTargetEmp.employee_no) {
                window.showVault(offenceTargetEmp);
            }
            alert('Offence levels & evidence saved.');
        } catch (e) { alert('Save failed: ' + e.message); } finally { btn.disabled = false; btn.innerText = 'Save Changes'; }
    };

    // 6. Activity Logs Viewer & Complete JSON Backup / Restore
    window.openActivityLogsModal = async function () {
        if (!window.sb) return;
        let modal = document.getElementById('activity-logs-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'activity-logs-modal';
            modal.className = 'fixed inset-0 z-[230] flex items-center justify-center p-4 hidden backdrop-blur-xl bg-space-950/80';
            modal.innerHTML = `
                <div class="glass-card rounded-[2rem] max-w-3xl w-full max-h-[85vh] flex flex-col overflow-hidden border-cyan-500/20 shadow-2xl">
                    <div class="px-6 py-5 border-b border-white/5 flex items-center justify-between bg-space-900/60">
                        <div>
                            <h3 class="text-xs font-black text-white uppercase tracking-widest">System Activity Logs</h3>
                            <p class="text-[9px] text-cyan-400 font-bold uppercase tracking-widest">Audit Trail</p>
                        </div>
                        <button onclick="document.getElementById('activity-logs-modal').classList.add('hidden')" class="text-space-400 hover:text-white"><i class="fa-solid fa-circle-xmark text-lg"></i></button>
                    </div>
                    <div id="activity-logs-body" class="flex-1 overflow-y-auto p-6 space-y-2 custom-scrollbar text-xs">Loading...</div>
                </div>`;
            document.body.appendChild(modal);
        }
        modal.classList.remove('hidden');
        const body = document.getElementById('activity-logs-body');
        try {
            const { data, error } = await window.sb.from('activity_logs').select('*').order('timestamp', { ascending: false }).limit(200);
            if (error) throw error;
            if (!data || data.length === 0) {
                body.innerHTML = `<p class="text-center text-space-400 py-8 italic">No activity logs recorded.</p>`;
            } else {
                body.innerHTML = data.map(l => `
                    <div class="bg-space-950/60 p-3 rounded-xl border border-white/5 flex items-start justify-between gap-3">
                        <div>
                            <p class="font-bold text-cyan-300">${l.action} <span class="text-white font-mono text-[10px]">by ${l.employee_id}</span></p>
                            ${l.details ? `<p class="text-[11px] text-slate-300 mt-0.5">${l.details}</p>` : ''}
                        </div>
                        <span class="text-[9px] text-space-400 font-mono shrink-0">${new Date(l.timestamp).toLocaleString()}</span>
                    </div>`).join('');
            }
        } catch (e) { body.innerHTML = `<p class="text-rose-400">Error: ${e.message}</p>`; }
    };

    window.exportCompleteJsonBackup = async function () {
        if (!window.sb) return;
        try {
            const [emps, att, dtr, reqs, ancs, attr, da, notes, permits, msgs, scheds, tmpls, logs, apps] = await Promise.all([
                window.sb.from('employees').select('*'),
                window.sb.from('attendance_records').select('*'),
                window.sb.from('daily_time_records').select('*'),
                window.sb.from('requests').select('*'),
                window.sb.from('announcements').select('*'),
                window.sb.from('attrition_records').select('*'),
                window.sb.from('da_records').select('*'),
                window.sb.from('daily_summary_notes').select('*'),
                window.sb.from('work_permits').select('*'),
                window.sb.from('chat_messages').select('*'),
                window.sb.from('employee_schedules').select('*'),
                window.sb.from('shift_templates').select('*'),
                window.sb.from('activity_logs').select('*'),
                window.sb.from('appraisal_records').select('*')
            ]);

            const backup = {
                employees: (emps.data || []).map(e => ({ employee: e, profileImageBase64: null })),
                attendanceRecords: att.data || [],
                dailyTimeRecords: dtr.data || [],
                requests: reqs.data || [],
                announcements: ancs.data || [],
                attritionRecords: attr.data || [],
                daRecords: da.data || [],
                dailyNotes: notes.data || [],
                workPermits: permits.data || [],
                messages: msgs.data || [],
                schedules: scheds.data || [],
                shiftTemplates: tmpls.data || [],
                activityLogs: logs.data || [],
                appraisalRecords: apps.data || []
            };
            const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `chowking_complete_backup_${new Date().toISOString().split('T')[0]}.json`;
            a.click();
            await window.logActivity('Export Complete JSON Backup', `Employees: ${backup.employees.length}`);
        } catch (e) { alert('Backup failed: ' + e.message); }
    };

    window.triggerRestoreJsonBackup = function () {
        let inp = document.getElementById('restore-json-file-input');
        if (!inp) {
            inp = document.createElement('input');
            inp.type = 'file';
            inp.id = 'restore-json-file-input';
            inp.accept = 'application/json,.json';
            inp.className = 'hidden';
            inp.onchange = async function (ev) {
                const file = ev.target.files && ev.target.files[0];
                if (!file || !window.sb) return;
                if (!confirm('Restore data from this JSON backup into Supabase? Existing matching records will be updated.')) return;
                try {
                    const text = await file.text();
                    const data = JSON.parse(text);
                    if (Array.isArray(data.employees) && data.employees.length > 0) {
                        const rows = data.employees.map(x => x.employee || x).filter(e => e.employee_no);
                        if (rows.length > 0) await window.sb.from('employees').upsert(rows, { onConflict: 'employee_no' });
                    }
                    if (Array.isArray(data.dailyNotes) && data.dailyNotes.length > 0) {
                        await window.sb.from('daily_summary_notes').upsert(data.dailyNotes, { onConflict: 'date' });
                    }
                    if (Array.isArray(data.shiftTemplates) && data.shiftTemplates.length > 0) {
                        await window.sb.from('shift_templates').upsert(data.shiftTemplates, { onConflict: 'time_range' });
                    }
                    if (Array.isArray(data.schedules) && data.schedules.length > 0) {
                        await window.sb.from('employee_schedules').upsert(data.schedules, { onConflict: 'employee_id,date' });
                    }
                    if (Array.isArray(data.appraisalRecords) && data.appraisalRecords.length > 0) {
                        await window.sb.from('appraisal_records').upsert(data.appraisalRecords, { onConflict: 'id' });
                    }
                    await window.logActivity('Restore JSON Backup', `File: ${file.name}`);
                    alert('Backup restored! Refreshing data...');
                    if (typeof window.initializeData === 'function') await window.initializeData();
                } catch (e) { alert('Restore failed: ' + e.message); }
            };
            document.body.appendChild(inp);
        }
        inp.value = '';
        inp.click();
    };

    // Inject Offence Manager button in Vault & Activity Logs/Backup buttons in Admin Controls
    function injectModule3Controls() {
        const adminControls = document.getElementById('top-admin-tools') || document.getElementById('admin-controls');
        if (adminControls && !document.getElementById('btn-activity-logs')) {
            const logsBtn = document.createElement('button');
            logsBtn.id = 'btn-activity-logs';
            logsBtn.onclick = window.openActivityLogsModal;
            logsBtn.className = "h-8 px-2.5 bg-space-950/90 border border-white/10 text-slate-300 rounded-xl font-extrabold text-[9px] uppercase tracking-wider hover:text-cyan-300 transition-all whitespace-nowrap inline-flex items-center shrink-0 shadow-inner";
            logsBtn.innerHTML = `<i class="fa-solid fa-clock-rotate-left mr-1.5 text-[8px]"></i>Activity Logs`;
            adminControls.appendChild(logsBtn);

            const bkBtn = document.createElement('button');
            bkBtn.id = 'btn-json-backup';
            bkBtn.onclick = window.exportCompleteJsonBackup;
            bkBtn.className = "h-8 px-2.5 bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 rounded-xl font-extrabold text-[9px] uppercase tracking-wider hover:bg-emerald-500/30 transition-all whitespace-nowrap inline-flex items-center shrink-0 shadow-inner";
            bkBtn.innerHTML = `<i class="fa-solid fa-download mr-1.5 text-[8px]"></i>JSON Backup`;
            adminControls.appendChild(bkBtn);

            const rsBtn = document.createElement('button');
            rsBtn.id = 'btn-json-restore';
            rsBtn.onclick = window.triggerRestoreJsonBackup;
            rsBtn.className = "h-8 px-2.5 bg-amber-500/20 border border-amber-500/30 text-amber-400 rounded-xl font-extrabold text-[9px] uppercase tracking-wider hover:bg-amber-500/30 transition-all whitespace-nowrap inline-flex items-center shrink-0 shadow-inner";
            rsBtn.innerHTML = `<i class="fa-solid fa-upload mr-1.5 text-[8px]"></i>Restore JSON`;
            adminControls.appendChild(rsBtn);
        }

        const vaultHeaderBtns = document.querySelector('#personal-vault-container header > div:last-child');
        if (vaultHeaderBtns && !document.getElementById('v-offence-mgr-btn')) {
            const btn = document.createElement('button');
            btn.id = 'v-offence-mgr-btn';
            btn.onclick = () => window.openEmployeeOffenceManager(window.currentVaultEmp?.employee_no);
            btn.className = "hidden bg-rose-500/10 border border-rose-500/20 text-rose-300 p-3 rounded-2xl font-black text-[8px] uppercase tracking-widest hover:bg-rose-500/20 transition-all flex flex-col items-center justify-center gap-1.5 h-16 w-full lg:w-28 shadow-lg";
            btn.innerHTML = `<i class="fa-solid fa-gavel text-sm"></i><span class="text-center leading-tight">Offence & DA</span>`;
            vaultHeaderBtns.appendChild(btn);
        }
    }

    function initModule3() {
        patchCODPanel();
        injectModule3Controls();

        const prevVaultExtras = window.onVaultOpenedExtras;
        window.onVaultOpenedExtras = async function (emp) {
            if (typeof prevVaultExtras === 'function') await prevVaultExtras(emp);
            injectModule3Controls();
            const isAdmin = window.portalRole === 'admin' || window.portalRole === 'superadmin';
            const offBtn = document.getElementById('v-offence-mgr-btn');
            if (offBtn) offBtn.classList.toggle('hidden', !isAdmin);
        };
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initModule3);
    } else {
        initModule3();
    }
})();
