// Authentication, Vault Sessions, and Portal Access Module

window.checkAuth = async function () {
    var userEl = document.getElementById('sys-user');
    var passEl = document.getElementById('sys-pass');
    var error = document.getElementById('auth-error');
    var btn = document.getElementById('login-btn');

    if (!userEl || !passEl || !error || !btn) return;

    var user = userEl.value.trim();
    var pass = passEl.value.trim();

    if (!window.sb && window.supabase) {
        window.sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    }
    var sb = window.sb;

    if (!sb) {
        error.innerText = "Access Denied: Terminal Offline";
        error.classList.remove('hidden');
        return;
    }

    if (!user || !pass) {
        error.innerText = "Access Denied: Credentials Incomplete";
        error.classList.remove('hidden');
        return;
    }

    btn.innerHTML = '<div class="loader w-5 h-5 border-2 rounded-full mx-auto"></div>';
    btn.disabled = true;

    try {
        var { data: settings } = await sb.from('settings').select('key, value').in('key', ['admin_portal_pass', 'medal_portal_pass', 'superadmin_portal_pass', 'chowking_portal_pass']);

        let adminPass = 'fusion2026';
        let medalPass = 'medal2026';
        let superPass = 'nocturnal';
        let chowkingPass = 'chowking2026';

        if (settings && settings.length > 0) {
            var adminSet = settings.find(s => s.key === 'admin_portal_pass');
            if (adminSet && adminSet.value) adminPass = adminSet.value;
            var medalSet = settings.find(s => s.key === 'medal_portal_pass');
            if (medalSet && medalSet.value) medalPass = medalSet.value;
            var superSet = settings.find(s => s.key === 'superadmin_portal_pass');
            if (superSet && superSet.value) superPass = superSet.value;
            var chowkingSet = settings.find(s => s.key === 'chowking_portal_pass');
            if (chowkingSet && chowkingSet.value) chowkingPass = chowkingSet.value;
        }

        const cleanUser = user.toLowerCase();
        const cleanPass = pass;

        if ((cleanUser === 'fusion' || cleanUser === 'admin') && cleanPass === adminPass) {
            window.AUTH_PASS = adminPass;
            window.setSession('admin', 'fusion');
            return;
        }
        if (cleanUser === 'chowking' && (cleanPass === chowkingPass || cleanPass === adminPass)) {
            window.AUTH_PASS = chowkingPass || adminPass;
            window.setSession('admin', 'chowking');
            return;
        }
        if ((cleanUser === 'nocturnal' || cleanUser === 'superadmin') && cleanPass === superPass) {
            window.SUPER_PASS = superPass;
            window.setSession('superadmin', 'fusion');
            return;
        }
        if (cleanUser === 'medal' && cleanPass === medalPass) {
            window.MEDAL_PASS = medalPass;
            window.setSession('medal', 'medal');
            return;
        }

        let { data: emp } = await sb.from('employees').select('*').eq('employee_no', user).maybeSingle();

        if (emp) {
            const isExcrew = (emp.position || '').toLowerCase().includes('excrew');
            const userPortalPass = emp.portal_password || emp.password_hash;
            if (isExcrew || userPortalPass === '0000') {
                error.innerText = "Access Denied: Account is marked as Excrew or disabled.";
                error.classList.remove('hidden');
                btn.innerText = 'Establish Uplink';
                btn.disabled = false;
                return;
            }
            const isPassValid = (userPortalPass && cleanPass === userPortalPass) ||
                cleanPass === adminPass ||
                cleanPass === superPass;

            if (isPassValid) {
                sessionStorage.setItem('portal_auth', 'true');
                sessionStorage.setItem('portal_role', 'personal');
                sessionStorage.setItem('portal_id', emp.employee_no);
                window.portalRole = 'personal';
                if (typeof window.showVault === 'function') window.showVault(emp);
                if (typeof window.initializeData === 'function') window.initializeData();
                return;
            }
        }

        error.innerText = "Access Denied: Invalid Credentials or Employee ID";
        error.classList.remove('hidden');
        btn.innerText = 'Establish Uplink';
        btn.disabled = false;
    } catch (err) {
        error.innerText = "Sync Error: " + err.message;
        error.classList.remove('hidden');
        btn.innerText = 'Establish Uplink';
        btn.disabled = false;
    }
};

window.setSession = function (role, id) {
    sessionStorage.setItem('portal_auth', 'true');
    sessionStorage.setItem('portal_role', role);
    sessionStorage.setItem('portal_id', id);
    window.portalRole = role;
    var loginCont = document.getElementById('login-container');
    var portalCont = document.getElementById('portal-container');
    if (loginCont) loginCont.classList.add('hidden');
    if (portalCont) portalCont.classList.remove('hidden');
    if (typeof window.initializeData === 'function') window.initializeData();
};
