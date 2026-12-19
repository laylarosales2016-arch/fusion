// Supabase & Global Configuration Module
if (typeof SUPABASE_URL === 'undefined') {
    var SUPABASE_URL = 'https://uhmjgnwpzsemksxcjpiz.supabase.co';
}
if (typeof SUPABASE_ANON_KEY === 'undefined') {
    var SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVobWpnbndwenNlbWtzeGNqcGl6Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3ODMyNDU2NCwiZXhwIjoyMDkzOTAwNTY0fQ.SVdNjQlocvBEwwxl2K_7BMT94vUq5fkNRev65fXrvyc';
}

try {
    if (window.supabase && !window.sb) {
        window.sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        console.log("Supabase uplink established.");
    }
} catch (e) {
    console.error("Failed to initialize Supabase:", e);
}

// Global Application State Variables
if (typeof window.currentVaultEmp === 'undefined') window.currentVaultEmp = null;
if (typeof window.dtrRecords === 'undefined') window.dtrRecords = [];
if (typeof window.weeklySchedules === 'undefined') window.weeklySchedules = [];
if (typeof window.allEmployeesList === 'undefined') window.allEmployeesList = [];
if (typeof window.coffeeBreaksMap === 'undefined') window.coffeeBreaksMap = {};
if (typeof window.activeTimersMap === 'undefined') window.activeTimersMap = {};
if (typeof window.activeAlarmsMap === 'undefined') window.activeAlarmsMap = {};
if (typeof window.timerSecondsMap === 'undefined') window.timerSecondsMap = {};
