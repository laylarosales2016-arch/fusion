// Parity Module 2: Profile Photo Upload, Digital Signature Pad & Upload, Delete Employee,
// Health ID & Resignation Warnings, Target Headcount, Superadmin Password Changer, Announcements Read-State

(function () {
    window.targetHeadcount = 0;
    window.excludedHeadcountIds = new Set();

    function getSafeEmpFile(empNo) {
        return String(empNo || '').trim().replace(/[\/# ]/g, '_');
    }

    function calcDaysTo(dateStr) {
        if (!dateStr) return null;
        const target = new Date(dateStr + 'T00:00:00');
        if (isNaN(target.getTime())) return null;
        const now = new Date();
        now.setHours(0, 0, 0, 0);
        return Math.round((target - now) / (1000 * 60 * 60 * 24));
    }

    // 1. Target Headcount & Exclusions (settings: target_headcount, excluded_ids)
    window.loadHeadcountSettings = async function () {
        if (!window.sb) return;
        try {
            const { data } = await window.sb.from('settings').select('key, value').in('key', ['target_headcount', 'excluded_ids', 'medal_countdown_start']);
            if (data) {
                const th = data.find(s => s.key === 'target_headcount');
                if (th && th.value) window.targetHeadcount = parseInt(th.value, 10) || 0;
                const ex = data.find(s => s.key === 'excluded_ids');
                window.excludedHeadcountIds = new Set((ex && ex.value) ? ex.value.split(',').map(x => x.trim()).filter(Boolean) : []);
                const mc = data.find(s => s.key === 'medal_countdown_start');
                if (mc && mc.value) window.medalCountdownStart = mc.value;
            }
            updateHeadcountPill();
            updateWarningsBadge();
        } catch (e) { console.warn('Headcount load error:', e); }
    };

    function getComputedHeadcount() {
        const excludedPositions = ["manager", "assistant manager", "senior crew", "coordinator", "administrator", "excrew"];
        return (window.employees || []).filter(e => {
            const empId = e.id || '';
            const empNo = e.employee_no || '';
            if (empId.includes('#') || ['fusion', 'chowking', 'nocturnal', 'medal'].includes(empNo.toLowerCase())) return false;
            const pos = (e.position || '').toLowerCase();
            if (excludedPositions.some(p => pos.includes(p))) return false;
            if (e.is_resigned) return false;
            if (window.excludedHeadcountIds.has(empId) || window.excludedHeadcountIds.has(empNo)) return false;
            return true;
        }).length;
    }

    function updateHeadcountPill() {
        const adminControls = document.getElementById('top-admin-tools') || document.getElementById('admin-controls');
        if (!adminControls) return;
        let pill = document.getElementById('btn-headcount-settings');
        if (!pill) {
            pill = document.createElement('button');
            pill.id = 'btn-headcount-settings';
            pill.onclick = window.openHeadcountModal;
            pill.className = "h-8 px-2.5 bg-space-950/90 border border-cyan-500/30 text-cyan-300 rounded-xl font-extrabold text-[9px] uppercase tracking-wider hover:bg-cyan-500/20 transition-all whitespace-nowrap inline-flex items-center shrink-0 shadow-inner";
            adminControls.insertBefore(pill, adminControls.firstChild);
        }
        const current = getComputedHeadcount();
        pill.innerHTML = `<i class="fa-solid fa-users-gear mr-1.5 text-[8px]"></i>${current} / ${window.targetHeadcount} Headcount`;
        const isAdmin = window.portalRole === 'admin' || window.portalRole === 'superadmin';
        const hideTab = ['attendance', 'da', 'reports', 'attrition', 'chat', 'scheduler', 'medals'].includes(window.activeTab || '');
        pill.classList.toggle('hidden', !isAdmin || hideTab);
    }

    window.openHeadcountModal = function () {
        let modal = document.getElementById('headcount-settings-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'headcount-settings-modal';
            modal.className = 'fixed inset-0 z-[220] flex items-center justify-center p-4 hidden backdrop-blur-xl bg-space-950/80';
            document.body.appendChild(modal);
        }
        const excludedPositions = ["manager", "assistant manager", "senior crew", "coordinator", "administrator", "excrew"];
        const eligible = (window.employees || []).filter(e => {
            const empNo = (e.employee_no || '').toLowerCase();
            if (['fusion', 'chowking', 'nocturnal', 'medal'].includes(empNo)) return false;
            const pos = (e.position || '').toLowerCase();
            return !excludedPositions.some(p => pos.includes(p)) && !e.is_resigned;
        }).sort((a, b) => (a.first_name || '').localeCompare(b.first_name || ''));

        modal.innerHTML = `
            <div class="glass-card rounded-[2rem] max-w-md w-full max-h-[85vh] flex flex-col overflow-hidden border-cyan-500/20 shadow-2xl">
                <div class="px-6 py-5 border-b border-white/5 flex items-center justify-between bg-space-900/60">
                    <div>
                        <h3 class="text-xs font-black text-white uppercase tracking-widest">Headcount & Medal Settings</h3>
                        <p class="text-[9px] text-cyan-400 font-bold uppercase tracking-widest">Active Count: ${getComputedHeadcount()} / ${window.targetHeadcount}</p>
                    </div>
                    <button onclick="document.getElementById('headcount-settings-modal').classList.add('hidden')" class="text-space-400 hover:text-white"><i class="fa-solid fa-circle-xmark text-lg"></i></button>
                </div>
                <div class="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar">
                    <div>
                        <label class="info-label">Target Headcount</label>
                        <input type="number" id="hc-target-input" value="${window.targetHeadcount}" class="bg-space-950 border border-white/10 text-white rounded-xl px-4 py-2.5 text-sm w-full font-bold">
                    </div>
                    <div>
                        <label class="info-label">Medal Countdown Start Date (30-Day Cycle)</label>
                        <input type="date" id="hc-medal-start-input" value="${window.medalCountdownStart || ''}" class="bg-space-950 border border-white/10 text-white rounded-xl px-4 py-2.5 text-xs w-full">
                    </div>
                    <div>
                        <label class="info-label">Exclude Employees from Headcount</label>
                        <div class="max-h-56 overflow-y-auto space-y-1.5 bg-space-950/60 p-3 rounded-xl border border-white/5">
                            ${eligible.map(e => {
                                const key = e.id || e.employee_no;
                                const checked = window.excludedHeadcountIds.has(key) || window.excludedHeadcountIds.has(e.employee_no);
                                return `
                                    <label class="flex items-center gap-2 cursor-pointer text-xs text-slate-200 py-1">
                                        <input type="checkbox" class="hc-exclude-chk w-4 h-4 accent-cyan-500" value="${key}" ${checked ? 'checked' : ''}>
                                        <span>${e.first_name || ''} ${e.last_name || ''} <span class="text-space-400 text-[10px]">(${e.position || 'Crew'})</span></span>
                                    </label>`;
                            }).join('')}
                        </div>
                    </div>
                </div>
                <div class="p-5 bg-space-900/60 border-t border-white/5 flex gap-3">
                    <button onclick="window.saveHeadcountSettings()" class="flex-1 py-2.5 bg-cyan-500 text-space-950 text-xs font-black uppercase rounded-xl hover:bg-cyan-400">Save Settings</button>
                    <button onclick="document.getElementById('headcount-settings-modal').classList.add('hidden')" class="px-4 py-2.5 text-space-400 text-xs font-bold uppercase hover:text-white">Close</button>
                </div>
            </div>`;
        modal.classList.remove('hidden');
    };

    window.saveHeadcountSettings = async function () {
        if (!window.sb) return;
        const target = parseInt(document.getElementById('hc-target-input').value, 10) || 0;
        const medalStart = document.getElementById('hc-medal-start-input').value;
        const excluded = Array.from(document.querySelectorAll('.hc-exclude-chk:checked')).map(c => c.value);
        try {
            await window.sb.from('settings').upsert({ key: 'target_headcount', value: String(target) }, { onConflict: 'key' });
            await window.sb.from('settings').upsert({ key: 'excluded_ids', value: excluded.join(',') }, { onConflict: 'key' });
            if (medalStart) {
                await window.sb.from('settings').upsert({ key: 'medal_countdown_start', value: medalStart }, { onConflict: 'key' });
                window.medalCountdownStart = medalStart;
            }
            window.targetHeadcount = target;
            window.excludedHeadcountIds = new Set(excluded);
            updateHeadcountPill();
            document.getElementById('headcount-settings-modal').classList.add('hidden');
            if (typeof window.renderMain === 'function') window.renderMain();
            alert('Headcount & Medal settings updated.');
        } catch (e) { alert('Failed to save settings: ' + e.message); }
    };

    // 2. Profile Photo Upload & Digital Signature Pad / Upload
    function ensureVaultMediaUI() {
        // Make profile photo clickable for upload
        const photoImg = document.getElementById('v-photo');
        const photoHolder = document.getElementById('v-photo-placeholder');
        const photoBox = photoImg ? photoImg.parentElement : (photoHolder ? photoHolder.parentElement : null);
        if (photoBox && !photoBox.dataset.uploadBound) {
            photoBox.dataset.uploadBound = '1';
            photoBox.style.cursor = 'pointer';
            photoBox.title = 'Click to change profile photo';
            photoBox.onclick = function () {
                const myId = sessionStorage.getItem('portal_id');
                const isAdmin = window.portalRole === 'admin' || window.portalRole === 'superadmin';
                if (!window.currentVaultEmp) return;
                if (!isAdmin && myId !== window.currentVaultEmp.employee_no) return;
                let inp = document.getElementById('vault-photo-file-input');
                if (!inp) {
                    inp = document.createElement('input');
                    inp.type = 'file';
                    inp.id = 'vault-photo-file-input';
                    inp.accept = 'image/*';
                    inp.className = 'hidden';
                    inp.onchange = handleProfilePhotoUpload;
                    document.body.appendChild(inp);
                }
                inp.value = '';
                inp.click();
            };
        }

        // Inject Digital Signature Card in Vault (inside column 3, below Recognition Medals)
        const certEl = document.getElementById('v-cert');
        const medalsCard = certEl ? certEl.closest('.glass-card') : null;
        if (medalsCard && !document.getElementById('v-signature-card')) {
            const sigCard = document.createElement('div');
            sigCard.id = 'v-signature-card';
            sigCard.className = 'glass-card p-5 md:p-6 rounded-3xl border-cyan-500/20';
            sigCard.innerHTML = `
                <h3 class="section-title"><i class="fa-solid fa-signature text-cyan-400"></i> Digital Signature</h3>
                <div class="bg-white rounded-2xl p-3 mb-3 flex items-center justify-center min-h-[88px] border border-white/10">
                    <img id="v-signature-preview" src="" class="max-h-20 object-contain hidden" alt="Signature">
                    <span id="v-signature-empty" class="text-[11px] font-bold text-slate-500">No Digital Signature Registered</span>
                </div>
                <div class="grid grid-cols-2 gap-2">
                    <button onclick="window.openSignatureDrawModal()" class="py-2.5 bg-cyan-500/20 border border-cyan-500/30 text-cyan-300 rounded-xl text-[9px] font-black uppercase tracking-wider hover:bg-cyan-500/30"><i class="fa-solid fa-pen mr-1"></i>Draw</button>
                    <button onclick="window.triggerSignaturePhotoUpload()" class="py-2.5 bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 rounded-xl text-[9px] font-black uppercase tracking-wider hover:bg-emerald-500/30"><i class="fa-solid fa-upload mr-1"></i>Upload</button>
                </div>`;
            medalsCard.parentNode.insertBefore(sigCard, medalsCard.nextSibling);
        }

        // Inject Notifications + Delete Employee buttons in Vault Header
        const vaultHeaderBtns = document.querySelector('#personal-vault-container header > div:last-child');
        if (vaultHeaderBtns) {
            if (!document.getElementById('v-notif-btn')) {
                const nBtn = document.createElement('button');
                nBtn.id = 'v-notif-btn';
                nBtn.onclick = window.openVaultNotificationsModal;
                nBtn.className = "relative bg-cyan-500/10 border border-cyan-500/20 text-cyan-300 p-3 rounded-2xl font-black text-[8px] uppercase tracking-widest hover:bg-cyan-500/20 transition-all flex flex-col items-center justify-center gap-1.5 h-16 w-full lg:w-28 shadow-lg";
                nBtn.innerHTML = `<div class="relative"><i class="fa-solid fa-bell text-sm"></i><span id="v-notif-badge" class="hidden absolute -top-2 -right-3 bg-rose-500 text-white text-[8px] font-black w-4 h-4 rounded-full flex items-center justify-center">0</span></div><span class="text-center leading-tight">Notices</span>`;
                vaultHeaderBtns.insertBefore(nBtn, vaultHeaderBtns.firstChild);
            }
            if (!document.getElementById('v-delete-emp-btn')) {
                const delBtn = document.createElement('button');
                delBtn.id = 'v-delete-emp-btn';
                delBtn.onclick = window.deleteCurrentVaultEmployee;
                delBtn.className = "hidden bg-rose-500/10 border border-rose-500/30 text-rose-400 p-3 rounded-2xl font-black text-[8px] uppercase tracking-widest hover:bg-rose-500/20 transition-all flex flex-col items-center justify-center gap-1.5 h-16 w-full lg:w-28 shadow-lg";
                delBtn.innerHTML = `<i class="fa-solid fa-trash-can text-sm"></i><span class="text-center leading-tight">Delete Crew</span>`;
                vaultHeaderBtns.appendChild(delBtn);
            }
        }
    }

    async function handleProfilePhotoUpload(ev) {
        const file = ev.target.files && ev.target.files[0];
        if (!file || !window.currentVaultEmp || !window.sb) return;
        const emp = window.currentVaultEmp;
        const safeEmpNo = getSafeEmpFile(emp.employee_no);

        try {
            const img = await loadImageFromFile(file);
            const canvas = document.createElement('canvas');
            canvas.width = 300;
            canvas.height = 300;
            const ctx = canvas.getContext('2d');
            const minDim = Math.min(img.width, img.height);
            const sx = (img.width - minDim) / 2;
            const sy = (img.height - minDim) / 2;
            ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, 300, 300);

            const blob = await new Promise(res => canvas.toBlob(res, 'image/jpeg', 0.7));
            const path = `${safeEmpNo}/${safeEmpNo}.jpg`;
            const { error: upErr } = await window.sb.storage.from('backups').upload(path, blob, { upsert: true, contentType: 'image/jpeg' });
            if (upErr) throw upErr;

            const { data: pub } = window.sb.storage.from('backups').getPublicUrl(path);
            const publicUrl = `${pub.publicUrl}?t=${Date.now()}`;
            await window.sb.from('employees').update({ profile_image_uri: publicUrl }).eq('employee_no', emp.employee_no);
            emp.profile_image_uri = publicUrl;

            const photoImg = document.getElementById('v-photo');
            const photoPlaceholder = document.getElementById('v-photo-placeholder');
            if (photoImg) {
                photoImg.src = publicUrl;
                photoImg.classList.remove('hidden');
            }
            if (photoPlaceholder) photoPlaceholder.classList.add('hidden');
            await window.logActivity('Upload Profile Photo', `Emp: ${emp.employee_no}`);
            alert('Profile photo uploaded successfully!');
        } catch (e) {
            alert('Photo upload failed: ' + e.message);
        }
    }

    function loadImageFromFile(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
                const img = new Image();
                img.onload = () => resolve(img);
                img.onerror = reject;
                img.src = reader.result;
            };
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    // Transparent paper cleanup matching SupabaseStorageSyncManager.uploadEmployeeSignature
    function processSignatureCanvasToPngBlob(sourceCanvas) {
        const w = sourceCanvas.width;
        const h = sourceCanvas.height;
        const outCanvas = document.createElement('canvas');
        outCanvas.width = w;
        outCanvas.height = h;
        const ctx = outCanvas.getContext('2d');
        ctx.drawImage(sourceCanvas, 0, 0);
        const imgData = ctx.getImageData(0, 0, w, h);
        const d = imgData.data;

        let minLum = 255, maxLum = 0;
        for (let i = 0; i < d.length; i += 4) {
            if (d[i + 3] < 20) continue;
            const lum = Math.floor(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
            if (lum < minLum) minLum = lum;
            if (lum > maxLum) maxLum = lum;
        }
        const range = maxLum - minLum;
        const threshold = range > 20 ? Math.floor(minLum + range * 0.70) : 190;

        for (let i = 0; i < d.length; i += 4) {
            if (d[i + 3] < 20) {
                d[i + 3] = 0;
                continue;
            }
            const lum = Math.floor(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
            if (lum >= threshold) {
                d[i + 3] = 0;
            } else {
                d[i] = 0; d[i + 1] = 0; d[i + 2] = 0; d[i + 3] = 255;
            }
        }
        ctx.putImageData(imgData, 0, 0);
        return new Promise(res => outCanvas.toBlob(res, 'image/png'));
    }

    window.getSignatureCandidates = function (emp) {
        if (!emp) return [];
        const candidates = [];
        const empNo = String(emp.employee_no || emp.employeeNo || emp.id || '').trim();
        const safeEmpNo = getSafeEmpFile(empNo);
        const empId = String(emp.id || '').trim();

        // 1. Explicit DB field properties
        const dbFields = [
            emp.signature_uri, emp.signatureUri, emp.signature_url, emp.signatureUrl,
            emp.signature, emp.e_signature, emp.signature_path, emp.sig_url
        ];
        dbFields.forEach(f => {
            if (f && typeof f === 'string' && f.trim() && f !== 'null' && f !== 'undefined') {
                candidates.push(f.trim());
            }
        });

        // 2. LocalStorage Cache (instant local access)
        const keysToTry = [empNo, safeEmpNo, empId].filter(Boolean);
        keysToTry.forEach(k => {
            const cached = localStorage.getItem('sig_' + k);
            if (cached && cached.trim()) {
                candidates.push(cached.trim());
            }
        });

        // 3. Supabase Storage Known Public URL Patterns
        const supabaseBase = "https://uhmjgnwpzsemksxcjpiz.supabase.co/storage/v1/object/public";
        const pathsToTry = [
            `backups/${safeEmpNo}/signature.png`,
            `backups/${empNo}/signature.png`,
            `signatures/${safeEmpNo}/signature.png`,
            `signatures/${empNo}/signature.png`
        ];
        if (empId) {
            pathsToTry.push(`backups/${empId}/signature.png`);
            pathsToTry.push(`signatures/${empId}/signature.png`);
        }
        pathsToTry.push(`backups/signatures/${safeEmpNo}.png`);

        pathsToTry.forEach(p => {
            candidates.push(`${supabaseBase}/${p}`);
        });

        return Array.from(new Set(candidates));
    };

    window.getUploadedSignatureUrl = function (emp) {
        if (!emp) return '';
        const candidates = window.getSignatureCandidates(emp);
        return candidates.length > 0 ? candidates[0] : '';
    };

    async function uploadSignatureBlob(blob) {
        if (!window.currentVaultEmp || !window.sb) return;
        const emp = window.currentVaultEmp;
        const empNo = String(emp.employee_no || emp.id || '').trim();
        const safeEmpNo = getSafeEmpFile(empNo);
        const empId = String(emp.id || '').trim();

        // Save base64 copy to LocalStorage for instant availability
        try {
            const reader = new FileReader();
            reader.onloadend = function () {
                const dataUrl = reader.result;
                if (dataUrl) {
                    if (empNo) localStorage.setItem('sig_' + empNo, dataUrl);
                    if (safeEmpNo) localStorage.setItem('sig_' + safeEmpNo, dataUrl);
                    if (empId) localStorage.setItem('sig_' + empId, dataUrl);
                }
            };
            reader.readAsDataURL(blob);
        } catch (e) {
            console.warn("LocalStorage signature cache warning:", e);
        }

        // Upload to Supabase Storage ('backups' bucket)
        const path = `${safeEmpNo}/signature.png`;
        const { error } = await window.sb.storage.from('backups').upload(path, blob, { upsert: true, contentType: 'image/png' });
        if (error) {
            console.warn("Primary bucket upload warning:", error);
        }

        // Secondary upload to 'signatures' bucket for dual persistence
        try {
            await window.sb.storage.from('signatures').upload(path, blob, { upsert: true, contentType: 'image/png' });
        } catch (e) {}

        const { data: pub } = window.sb.storage.from('backups').getPublicUrl(path);
        const sigUrl = `${pub.publicUrl}?t=${Date.now()}`;

        try {
            await window.sb.from('employees').update({ signature_uri: sigUrl }).eq('employee_no', empNo);
        } catch (e) {
            console.warn("Employees table signature update warning:", e);
        }

        emp.signature_uri = sigUrl;
        refreshVaultSignaturePreview(emp);
        if (typeof window.logActivity === 'function') {
            await window.logActivity('Upload Signature', `Emp: ${empNo}`);
        }
    }

    function refreshVaultSignaturePreview(emp) {
        const img = document.getElementById('v-signature-preview');
        const empty = document.getElementById('v-signature-empty');
        if (!img || !empty || !emp) return;

        const candidates = window.getSignatureCandidates(emp);
        if (!candidates || candidates.length === 0) {
            img.classList.add('hidden');
            empty.classList.remove('hidden');
            return;
        }

        let idx = 0;

        function tryNextCandidate() {
            if (idx >= candidates.length) {
                img.classList.add('hidden');
                empty.classList.remove('hidden');
                return;
            }

            const candidateUrl = candidates[idx++];
            const testImg = new Image();
            testImg.onload = function () {
                img.src = candidateUrl;
                img.classList.remove('hidden');
                empty.classList.add('hidden');

                const empNo = String(emp.employee_no || emp.id || '').trim();
                const safeEmpNo = getSafeEmpFile(empNo);
                if (empNo) localStorage.setItem('sig_' + empNo, candidateUrl);
                if (safeEmpNo) localStorage.setItem('sig_' + safeEmpNo, candidateUrl);

                if (!emp.signature_uri && window.sb && emp.employee_no) {
                    emp.signature_uri = candidateUrl;
                    window.sb.from('employees').update({ signature_uri: candidateUrl }).eq('employee_no', emp.employee_no).then(() => {});
                }
            };
            testImg.onerror = function () {
                tryNextCandidate();
            };
            testImg.src = candidateUrl;
        }

        tryNextCandidate();
    }

    window.triggerSignaturePhotoUpload = function () {
        let inp = document.getElementById('vault-sig-file-input');
        if (!inp) {
            inp = document.createElement('input');
            inp.type = 'file';
            inp.id = 'vault-sig-file-input';
            inp.accept = 'image/*';
            inp.className = 'hidden';
            inp.onchange = async function (ev) {
                const file = ev.target.files && ev.target.files[0];
                if (!file) return;
                try {
                    const img = await loadImageFromFile(file);
                    const c = document.createElement('canvas');
                    const maxW = 600;
                    const scale = Math.min(1, maxW / img.width);
                    c.width = Math.round(img.width * scale);
                    c.height = Math.round(img.height * scale);
                    const ctx = c.getContext('2d');
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(0, 0, c.width, c.height);
                    ctx.drawImage(img, 0, 0, c.width, c.height);
                    const pngBlob = await processSignatureCanvasToPngBlob(c);
                    await uploadSignatureBlob(pngBlob);
                    alert('Signature uploaded & background cleaned!');
                } catch (e) { alert('Signature upload failed: ' + e.message); }
            };
            document.body.appendChild(inp);
        }
        inp.value = '';
        inp.click();
    };

    window.openSignatureDrawModal = function () {
        let modal = document.getElementById('sig-draw-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'sig-draw-modal';
            modal.className = 'fixed inset-0 z-[230] flex items-center justify-center p-4 hidden backdrop-blur-xl bg-space-950/80';
            modal.innerHTML = `
                <div class="glass-card rounded-[2rem] max-w-lg w-full overflow-hidden border-cyan-500/30 shadow-2xl">
                    <div class="px-6 py-4 border-b border-white/5 flex items-center justify-between bg-space-900/60">
                        <h3 class="text-xs font-black text-white uppercase tracking-widest">Draw Digital Signature</h3>
                        <button onclick="document.getElementById('sig-draw-modal').classList.add('hidden')" class="text-space-400 hover:text-white"><i class="fa-solid fa-circle-xmark text-lg"></i></button>
                    </div>
                    <div class="p-6 space-y-4">
                        <div class="bg-white rounded-2xl overflow-hidden border-2 border-cyan-500/40 touch-none">
                            <canvas id="sig-draw-canvas" width="460" height="200" class="w-full h-48 cursor-crosshair block"></canvas>
                        </div>
                        <div class="flex gap-3">
                            <button onclick="window.clearSignaturePad()" class="px-4 py-2.5 bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs font-black uppercase rounded-xl">Clear</button>
                            <button onclick="window.saveDrawnSignature()" id="btn-save-drawn-sig" class="flex-1 py-2.5 bg-cyan-500 text-space-950 text-xs font-black uppercase rounded-xl hover:bg-cyan-400">Save Signature</button>
                        </div>
                    </div>
                </div>`;
            document.body.appendChild(modal);

            const canvas = document.getElementById('sig-draw-canvas');
            const ctx = canvas.getContext('2d');
            let drawing = false;
            const getPos = (e) => {
                const rect = canvas.getBoundingClientRect();
                const clientX = e.touches ? e.touches[0].clientX : e.clientX;
                const clientY = e.touches ? e.touches[0].clientY : e.clientY;
                return { x: (clientX - rect.left) * (canvas.width / rect.width), y: (clientY - rect.top) * (canvas.height / rect.height) };
            };
            const start = (e) => { drawing = true; const p = getPos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); e.preventDefault(); };
            const move = (e) => { if (!drawing) return; const p = getPos(e); ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.strokeStyle = '#000000'; ctx.lineTo(p.x, p.y); ctx.stroke(); e.preventDefault(); };
            const end = () => { drawing = false; };
            canvas.addEventListener('mousedown', start); canvas.addEventListener('mousemove', move); window.addEventListener('mouseup', end);
            canvas.addEventListener('touchstart', start, { passive: false }); canvas.addEventListener('touchmove', move, { passive: false }); canvas.addEventListener('touchend', end);
        }
        window.clearSignaturePad();
        modal.classList.remove('hidden');
    };

    window.clearSignaturePad = function () {
        const c = document.getElementById('sig-draw-canvas');
        if (!c) return;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, c.width, c.height);
    };

    window.saveDrawnSignature = async function () {
        const c = document.getElementById('sig-draw-canvas');
        const btn = document.getElementById('btn-save-drawn-sig');
        if (!c || !btn) return;
        btn.disabled = true; btn.innerText = 'Saving...';
        try {
            const blob = await processSignatureCanvasToPngBlob(c);
            await uploadSignatureBlob(blob);
            document.getElementById('sig-draw-modal').classList.add('hidden');
            alert('Signature saved!');
        } catch (e) { alert('Save failed: ' + e.message); } finally { btn.disabled = false; btn.innerText = 'Save Signature'; }
    };

    // 3. Delete Employee + Health ID / Resignation Countdowns + Vault Edit Fields
    window.deleteCurrentVaultEmployee = async function () {
        if (!window.currentVaultEmp || !window.sb) return;
        const emp = window.currentVaultEmp;
        if (!confirm(`Permanently delete ${emp.first_name} ${emp.last_name} (#${emp.employee_no}) from the database? This cannot be undone.`)) return;
        try {
            const { error } = await window.sb.from('employees').delete().eq('employee_no', emp.employee_no);
            if (error) throw error;
            window.employees = (window.employees || []).filter(e => e.employee_no !== emp.employee_no);
            await window.logActivity('Delete Employee', `Deleted ${emp.first_name} ${emp.last_name} (#${emp.employee_no})`);
            window.backToDashboard();
            if (typeof window.renderMain === 'function') window.renderMain();
            updateHeadcountPill();
            alert('Employee deleted.');
        } catch (e) { alert('Delete failed: ' + e.message); }
    };

    function renderVaultHealthAndCountdowns(emp) {
        const regCont = document.getElementById('v-registries-container');
        if (regCont && !document.getElementById('v-healthid-exp')) {
            const div = document.createElement('div');
            div.innerHTML = `<span class="info-label font-sans">Health ID Expiration</span><p id="v-healthid-exp" class="text-slate-300">${emp.health_id_expiration_date || '---'}</p>`;
            regCont.appendChild(div);
        } else if (document.getElementById('v-healthid-exp')) {
            document.getElementById('v-healthid-exp').innerText = emp.health_id_expiration_date || '---';
        }

        // Extra countdown chips strip
        const headerEl = document.querySelector('#personal-vault-container header');
        if (headerEl) {
            let strip = document.getElementById('v-countdown-strip');
            if (!strip) {
                strip = document.createElement('div');
                strip.id = 'v-countdown-strip';
                strip.className = 'flex flex-wrap gap-2 mt-3';
                headerEl.querySelector('#v-id-pos-container')?.parentNode?.appendChild(strip);
            }
            const dBday = calcDaysToNextBirthday(emp.birthday);
            const dMall = calcDaysTo(emp.mall_id_expiration_date);
            const dHealth = calcDaysTo(emp.health_id_expiration_date);
            const dResign = emp.is_resigned && emp.resignation_date ? calcDaysTo(emp.resignation_date) : null;
            const chips = [];
            if (dBday !== null) chips.push(`<span class="px-2.5 py-1 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-300 text-[9px] font-bold"><i class="fa-solid fa-cake-candles mr-1"></i>Birthday: ${dBday}d</span>`);
            if (dMall !== null) chips.push(`<span class="px-2.5 py-1 rounded-lg ${dMall <= 30 ? 'bg-rose-500/20 border-rose-500/30 text-rose-300' : 'bg-space-950/60 border-white/10 text-slate-300'} border text-[9px] font-bold">Mall ID: ${dMall}d</span>`);
            if (dHealth !== null) chips.push(`<span class="px-2.5 py-1 rounded-lg ${dHealth <= 30 ? 'bg-rose-500/20 border-rose-500/30 text-rose-300' : 'bg-space-950/60 border-white/10 text-slate-300'} border text-[9px] font-bold">Health ID: ${dHealth}d</span>`);
            if (dResign !== null) chips.push(`<span class="px-2.5 py-1 rounded-lg bg-rose-500/20 border border-rose-500/30 text-rose-300 text-[9px] font-bold">Last Day: ${dResign}d</span>`);
            strip.innerHTML = chips.join('');
        }
    }

    function calcDaysToNextBirthday(bdayStr) {
        if (!bdayStr) return null;
        const p = bdayStr.split('-');
        if (p.length !== 3) return null;
        const m = parseInt(p[1], 10) - 1;
        const d = parseInt(p[2], 10);
        const today = new Date(); today.setHours(0, 0, 0, 0);
        let next = new Date(today.getFullYear(), m, d);
        if (next < today) next = new Date(today.getFullYear() + 1, m, d);
        return Math.round((next - today) / (1000 * 60 * 60 * 24));
    }

    // 4. Implement openMallIdRenewalWarningModal + Health ID + Resignations
    function getWarningItems() {
        const activeEmps = (window.employees || []).filter(e => !(e.position || '').toLowerCase().includes('excrew'));
        const mallExp = [];
        const healthExp = [];
        const resignSoon = [];
        activeEmps.forEach(e => {
            const dm = calcDaysTo(e.mall_id_expiration_date);
            const ms = (e.mall_id_status || '').toLowerCase();
            if ((dm !== null && dm <= 30) || ms.includes('renew') || ms.includes('expired')) {
                mallExp.push({ emp: e, days: dm });
            }
            const dh = calcDaysTo(e.health_id_expiration_date);
            if (dh !== null && dh <= 30) {
                healthExp.push({ emp: e, days: dh });
            }
            if (e.is_resigned && e.resignation_date) {
                const dr = calcDaysTo(e.resignation_date);
                if (dr !== null && dr <= 14) resignSoon.push({ emp: e, days: dr });
            }
        });
        return { mallExp, healthExp, resignSoon };
    }

    function updateWarningsBadge() {
        const { mallExp, healthExp, resignSoon } = getWarningItems();
        const total = mallExp.length + healthExp.length + resignSoon.length;
        const cntEl = document.getElementById('mallid-renewal-count');
        const btnEl = document.getElementById('btn-mallid-renewal-alert');
        const isAdmin = window.portalRole === 'admin' || window.portalRole === 'superadmin';
        const hideTab = ['attendance', 'da', 'reports', 'attrition', 'chat', 'scheduler', 'medals'].includes(window.activeTab || '');
        if (cntEl) cntEl.innerText = total;
        if (btnEl) btnEl.classList.toggle('hidden', !isAdmin || total === 0 || hideTab);
    }

    window.openMallIdRenewalWarningModal = function () {
        const modal = document.getElementById('mallid-renewal-warning-modal');
        const list = document.getElementById('mallid-renewal-list');
        const sum = document.getElementById('mallid-renewal-summary-text');
        if (!modal || !list) return;
        const { mallExp, healthExp, resignSoon } = getWarningItems();
        const total = mallExp.length + healthExp.length + resignSoon.length;
        if (sum) sum.innerText = `${total} warning item(s) require attention`;

        let html = '';
        if (mallExp.length > 0) {
            html += `<h4 class="text-[10px] font-black text-rose-400 uppercase tracking-widest mt-2">Mall ID Expiring / For Renewal (${mallExp.length})</h4>`;
            html += mallExp.map(x => `<div onclick="window.closeMallIdRenewalWarningModal(); window.openPersonalProfile('${x.emp.employee_no}')" class="cursor-pointer bg-space-950/60 p-3 rounded-xl border border-rose-500/20 flex justify-between items-center hover:border-rose-400"><span class="text-xs font-bold text-white">${x.emp.first_name} ${x.emp.last_name} <span class="text-cyan-400 text-[10px]">#${x.emp.mall_id_no || 'N/A'}</span></span><span class="text-[10px] font-bold text-rose-300">${x.days !== null ? x.days + ' days' : (x.emp.mall_id_status || 'Check')}</span></div>`).join('');
        }
        if (healthExp.length > 0) {
            html += `<h4 class="text-[10px] font-black text-amber-400 uppercase tracking-widest mt-4">Health ID Expiring (${healthExp.length})</h4>`;
            html += healthExp.map(x => `<div onclick="window.closeMallIdRenewalWarningModal(); window.openPersonalProfile('${x.emp.employee_no}')" class="cursor-pointer bg-space-950/60 p-3 rounded-xl border border-amber-500/20 flex justify-between items-center hover:border-amber-400"><span class="text-xs font-bold text-white">${x.emp.first_name} ${x.emp.last_name}</span><span class="text-[10px] font-bold text-amber-300">${x.emp.health_id_expiration_date} (${x.days}d)</span></div>`).join('');
        }
        if (resignSoon.length > 0) {
            html += `<h4 class="text-[10px] font-black text-indigo-400 uppercase tracking-widest mt-4">Upcoming Resignations (${resignSoon.length})</h4>`;
            html += resignSoon.map(x => `<div onclick="window.closeMallIdRenewalWarningModal(); window.openPersonalProfile('${x.emp.employee_no}')" class="cursor-pointer bg-space-950/60 p-3 rounded-xl border border-indigo-500/20 flex justify-between items-center hover:border-indigo-400"><span class="text-xs font-bold text-white">${x.emp.first_name} ${x.emp.last_name}</span><span class="text-[10px] font-bold text-indigo-300">Last Day: ${x.emp.resignation_date} (${x.days}d)</span></div>`).join('');
        }
        list.innerHTML = html || `<p class="text-center text-xs text-emerald-400 py-8 font-bold">All IDs & statuses are up to date!</p>`;
        modal.classList.remove('hidden');
    };

    window.closeMallIdRenewalWarningModal = function () {
        const modal = document.getElementById('mallid-renewal-warning-modal');
        if (modal) modal.classList.add('hidden');
    };

    // 5. Enhance Superadmin System Settings with All-Accounts Password Changer
    function patchSystemSettings() {
        const origSys = window.renderSystemSettings;
        if (typeof origSys !== 'function') return;
        window.renderSystemSettings = function (container) {
            origSys(container);
            const wrapper = document.createElement('div');
            wrapper.className = 'px-10 md:px-16 pb-16';
            wrapper.innerHTML = `
                <div class="glass-card p-8 rounded-[2rem] border-amber-500/20">
                    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                        <div>
                            <h4 class="text-xs font-black text-amber-400 uppercase tracking-widest">Superadmin All-Accounts Password Changer</h4>
                            <p class="text-[9px] text-space-400 font-bold uppercase tracking-wider mt-1">View & reset employee portal credentials</p>
                        </div>
                        <input type="text" id="sys-pass-search" oninput="window.renderSuperadminPassList()" placeholder="Search employee name or ID..." class="bg-space-950 border border-white/10 text-white rounded-xl px-4 py-2 text-xs w-full sm:w-64 outline-none focus:ring-1 focus:ring-amber-400">
                    </div>
                    <div id="sys-emp-pass-list" class="max-h-96 overflow-y-auto space-y-2 pr-1 custom-scrollbar"></div>
                </div>`;
            container.appendChild(wrapper);
            window.renderSuperadminPassList();
        };
    }

    window.renderSuperadminPassList = function () {
        const list = document.getElementById('sys-emp-pass-list');
        if (!list) return;
        const q = (document.getElementById('sys-pass-search')?.value || '').toLowerCase().trim();
        const emps = (window.employees || []).filter(e => {
            const pos = (e.position || '').toLowerCase();
            if (pos.includes('excrew')) return false;
            const name = `${e.first_name || ''} ${e.last_name || ''}`.toLowerCase();
            const id = (e.employee_no || '').toLowerCase();
            return !q || name.includes(q) || id.includes(q);
        }).sort((a, b) => (a.first_name || '').localeCompare(b.first_name || ''));

        list.innerHTML = emps.map(e => {
            const currentPass = e.portal_password || e.password_hash || e.employee_no || '';
            return `
                <div class="bg-space-950/60 p-3 rounded-xl border border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <p class="text-xs font-bold text-white">${e.first_name} ${e.last_name} <span class="text-cyan-400 font-mono text-[10px]">(#${e.employee_no})</span></p>
                        <p class="text-[10px] text-space-400 font-mono">Current: <span class="text-amber-300 font-bold">${currentPass}</span></p>
                    </div>
                    <div class="flex gap-2">
                        <input type="text" id="super-pass-${e.employee_no}" value="${currentPass}" class="bg-space-900 border border-white/10 text-white rounded-lg px-3 py-1.5 font-mono text-xs w-36 outline-none">
                        <button onclick="window.superAdminSetEmployeePass('${e.employee_no}', this)" class="px-3 py-1.5 bg-amber-500/20 border border-amber-500/30 text-amber-300 text-[10px] font-black uppercase rounded-lg hover:bg-amber-500/30">Set</button>
                    </div>
                </div>`;
        }).join('');
    };

    window.superAdminSetEmployeePass = async function (empNo, btn) {
        const input = document.getElementById(`super-pass-${empNo}`);
        const val = input ? input.value.trim() : '';
        if (!val || !window.sb) return alert('Password cannot be empty.');
        btn.disabled = true; btn.innerText = '...';
        try {
            const { error } = await window.sb.from('employees').update({ portal_password: val, password_hash: val }).eq('employee_no', empNo);
            if (error) throw error;
            const emp = (window.employees || []).find(e => e.employee_no === empNo);
            if (emp) { emp.portal_password = val; emp.password_hash = val; }
            await window.logActivity('Superadmin Change Password', `Emp: ${empNo}`);
            btn.innerText = 'OK';
            setTimeout(() => { btn.innerText = 'Set'; btn.disabled = false; }, 1500);
        } catch (e) {
            alert('Error updating password: ' + e.message);
            btn.innerText = 'Set'; btn.disabled = false;
        }
    };

    // 6. Announcements Target Employee + Vault Notifications Read-State
    function enhanceAnnouncementModal() {
        const modalBody = document.querySelector('#announcement-entry-modal .space-y-5');
        if (modalBody && !document.getElementById('anc-input-target')) {
            const wrap = document.createElement('div');
            wrap.innerHTML = `
                <label class="info-label">Target Audience</label>
                <select id="anc-input-target" class="bg-space-950 border border-white/10 text-white rounded-xl px-4 py-3 text-xs w-full">
                    <option value="">All Personnel (Global)</option>
                </select>`;
            modalBody.insertBefore(wrap, modalBody.firstChild);
        }
    }

    function populateAnnouncementTargetDropdown() {
        const sel = document.getElementById('anc-input-target');
        if (!sel) return;
        const active = (window.employees || []).filter(e => !(e.position || '').toLowerCase().includes('excrew'))
            .sort((a, b) => (a.first_name || '').localeCompare(b.first_name || ''));
        sel.innerHTML = '<option value="">All Personnel (Global)</option>' +
            active.map(e => `<option value="${e.employee_no}">${e.first_name} ${e.last_name} (${e.employee_no})</option>`).join('');
    }

    function patchAnnouncements() {
        const origOpen = window.openAnnouncementModal;
        if (typeof origOpen === 'function') {
            window.openAnnouncementModal = function () {
                enhanceAnnouncementModal();
                populateAnnouncementTargetDropdown();
                origOpen();
            };
        }
        window.saveAnnouncement = async function () {
            const title = document.getElementById('anc-input-title').value.trim();
            const content = document.getElementById('anc-input-content').value.trim();
            const target = document.getElementById('anc-input-target')?.value || null;
            if (!title || !content) return alert('Notice title and content are mandatory.');
            const btn = document.getElementById('btn-save-anc');
            btn.innerText = 'Broadcasting...'; btn.disabled = true;
            try {
                const { error } = await window.sb.from('announcements').insert([{
                    title, content, target_employee_id: target || null, created_at: Date.now(), is_read: false
                }]);
                if (error) throw error;
                const { data } = await window.sb.from('announcements').select('*').order('created_at', { ascending: false });
                if (data) window.allAnnouncements = data;
                await window.logActivity('Send Announcement', `Title: ${title}, Target: ${target || 'All'}`);
                window.closeAnnouncementModal();
                if (typeof window.renderMain === 'function') window.renderMain();
            } catch (e) { alert('Broadcast Failed: ' + e.message); } finally { btn.innerText = 'Broadcast Notice'; btn.disabled = false; }
        };
    }

    function updateVaultNotificationsBadge(emp) {
        const badge = document.getElementById('v-notif-badge');
        if (!badge || !emp) return;
        const relevant = (window.allAnnouncements || []).filter(a => !a.target_employee_id || a.target_employee_id === emp.employee_no || a.target_employee_id === emp.id);
        const unread = relevant.filter(a => !a.is_read).length;
        badge.innerText = unread;
        badge.classList.toggle('hidden', unread === 0);
    }

    window.openVaultNotificationsModal = function () {
        if (!window.currentVaultEmp) return;
        const emp = window.currentVaultEmp;
        let modal = document.getElementById('vault-notifs-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'vault-notifs-modal';
            modal.className = 'fixed inset-0 z-[225] flex items-center justify-center p-4 hidden backdrop-blur-xl bg-space-950/80';
            document.body.appendChild(modal);
        }
        const relevant = (window.allAnnouncements || []).filter(a => !a.target_employee_id || a.target_employee_id === emp.employee_no || a.target_employee_id === emp.id);
        modal.innerHTML = `
            <div class="glass-card rounded-[2rem] max-w-lg w-full max-h-[85vh] flex flex-col overflow-hidden border-cyan-500/20 shadow-2xl">
                <div class="px-6 py-5 border-b border-white/5 flex items-center justify-between bg-space-900/60">
                    <div>
                        <h3 class="text-xs font-black text-white uppercase tracking-widest">Announcements & Notices</h3>
                        <p class="text-[9px] text-cyan-400 font-bold uppercase tracking-widest">${emp.first_name} ${emp.last_name}</p>
                    </div>
                    <button onclick="document.getElementById('vault-notifs-modal').classList.add('hidden')" class="text-space-400 hover:text-white"><i class="fa-solid fa-circle-xmark text-lg"></i></button>
                </div>
                <div class="flex-1 overflow-y-auto p-6 space-y-3 custom-scrollbar">
                    ${relevant.length === 0 ? `<p class="text-center text-xs text-space-400 py-8 italic">No announcements.</p>` : relevant.map(a => `
                        <div class="bg-space-950/70 p-4 rounded-2xl border ${a.is_read ? 'border-white/5' : 'border-cyan-500/40'} space-y-2">
                            <div class="flex items-center justify-between gap-2">
                                <h4 class="text-xs font-black text-white uppercase">${a.title}</h4>
                                ${!a.is_read ? `<button onclick="window.markAnnouncementRead(${a.id})" class="px-2.5 py-1 bg-cyan-500/20 border border-cyan-500/30 text-cyan-300 text-[9px] font-black uppercase rounded-lg hover:bg-cyan-500/30">Mark Read</button>` : `<span class="text-[9px] text-emerald-400 font-bold uppercase">Read</span>`}
                            </div>
                            <p class="text-xs text-slate-300 whitespace-pre-line">${a.content}</p>
                        </div>`).join('')}
                </div>
            </div>`;
        modal.classList.remove('hidden');
    };

    window.markAnnouncementRead = async function (ancId) {
        if (!window.sb) return;
        try {
            await window.sb.from('announcements').update({ is_read: true }).eq('id', ancId);
            const found = (window.allAnnouncements || []).find(a => a.id === ancId);
            if (found) found.is_read = true;
            updateVaultNotificationsBadge(window.currentVaultEmp);
            window.openVaultNotificationsModal();
        } catch (e) { alert('Failed: ' + e.message); }
    };

    // 7. Patch toggleEditVault & saveVaultChanges to include Health ID, Mall ID, Mall ID Status, Payroll creds
    function patchVaultEdit() {
        const origToggle = window.toggleEditVault;
        const origSave = window.saveVaultChanges;
        if (typeof origToggle === 'function') {
            window.toggleEditVault = function () {
                origToggle();
                if (window.isVaultEditing && window.currentVaultEmp) {
                    const reg = document.getElementById('v-registries-container');
                    if (reg && !document.getElementById('edit-health-exp')) {
                        const emp = window.currentVaultEmp;
                        const extra = document.createElement('div');
                        extra.className = 'space-y-3 pt-3 border-t border-white/5 font-sans';
                        extra.innerHTML = `
                            <div><label class="info-label">Mall ID #</label><input type="text" id="edit-mallid-no" value="${emp.mall_id_no || ''}" class="bg-space-950 border border-white/10 text-white rounded px-3 py-2 text-xs w-full"></div>
                            <div><label class="info-label">Mall ID Expiration</label><input type="date" id="edit-mallid-exp" value="${emp.mall_id_expiration_date || ''}" class="bg-space-950 border border-white/10 text-white rounded px-3 py-2 text-xs w-full"></div>
                            <div><label class="info-label">Mall ID Status</label><input type="text" id="edit-mallid-status" value="${emp.mall_id_status || ''}" class="bg-space-950 border border-white/10 text-white rounded px-3 py-2 text-xs w-full"></div>
                            <div><label class="info-label">Health ID Expiration</label><input type="date" id="edit-health-exp" value="${emp.health_id_expiration_date || ''}" class="bg-space-950 border border-white/10 text-white rounded px-3 py-2 text-xs w-full"></div>
                        `;
                        reg.appendChild(extra);
                    }
                }
            };
        }

        if (typeof origSave === 'function') {
            window.saveVaultChanges = async function () {
                const emp = window.currentVaultEmp;
                // Read extra registry inputs BEFORE origSave() replaces DOM via showVault()
                const mn = document.getElementById('edit-mallid-no')?.value.trim();
                const me = document.getElementById('edit-mallid-exp')?.value;
                const ms = document.getElementById('edit-mallid-status')?.value.trim();
                const he = document.getElementById('edit-health-exp')?.value;
                const hasExtras = mn !== undefined || me !== undefined || ms !== undefined || he !== undefined;

                await origSave();

                if (emp && hasExtras && window.sb) {
                    const patch = {};
                    if (mn !== undefined) patch.mall_id_no = mn;
                    if (me !== undefined) patch.mall_id_expiration_date = me;
                    if (ms !== undefined) patch.mall_id_status = ms;
                    if (he !== undefined) patch.health_id_expiration_date = he;
                    if (Object.keys(patch).length > 0) {
                        await window.sb.from('employees').update(patch).eq('employee_no', emp.employee_no);
                        Object.assign(emp, patch);
                        const idx = (window.employees || []).findIndex(e => e.employee_no === emp.employee_no);
                        if (idx !== -1) Object.assign(window.employees[idx], patch);
                        if (document.getElementById('v-mallid-no')) document.getElementById('v-mallid-no').innerText = emp.mall_id_no || '---';
                        if (document.getElementById('v-mallid-exp')) document.getElementById('v-mallid-exp').innerText = emp.mall_id_expiration_date || '---';
                        if (document.getElementById('v-mallid-status')) document.getElementById('v-mallid-status').innerText = emp.mall_id_status || '---';
                        renderVaultHealthAndCountdowns(emp);
                        updateWarningsBadge();
                    }
                }
            };
        }
    }

    // Hook into Vault open & Dashboard init
    window.onVaultOpenedExtras = async function (emp) {
        ensureVaultMediaUI();
        refreshVaultSignaturePreview(emp);
        renderVaultHealthAndCountdowns(emp);
        updateVaultNotificationsBadge(emp);
        const delBtn = document.getElementById('v-delete-emp-btn');
        if (delBtn) delBtn.classList.toggle('hidden', !(window.portalRole === 'admin' || window.portalRole === 'superadmin'));
    };

    function initModule2() {
        ensureVaultMediaUI();
        updateHeadcountPill();
        patchSystemSettings();
        patchAnnouncements();
        patchVaultEdit();

        const prevInit = window.initializeData;
        if (typeof prevInit === 'function') {
            window.initializeData = async function () {
                await prevInit();
                await window.loadHeadcountSettings();
            };
        }
        setTimeout(() => {
            if (window.employees && window.employees.length > 0) {
                updateHeadcountPill();
                updateWarningsBadge();
            }
        }, 1200);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initModule2);
    } else {
        initModule2();
    }
})();
