// Weekly Roster Schedule & Team Leader Lookup Module

async function getEmployeeScheduledShiftTime(empNo, dateStr) {
    const empClean = String(empNo || '').trim();
    const empIdClean = (currentVaultEmp ? String(currentVaultEmp.id || '').trim() : '');

    // 1. Check local weeklySchedules array
    const scheds = window.weeklySchedules || (typeof weeklySchedules !== 'undefined' ? weeklySchedules : []);
    if (Array.isArray(scheds)) {
        const s = scheds.find(item => {
            const itemEmp = String(item.employee_id || item.employeeId || '').trim();
            return (itemEmp === empClean || (empIdClean && itemEmp === empIdClean)) && item.date === dateStr;
        });
        if (s) {
            const txt = s.schedule_text || s.scheduleText || s.schedule || s.tag || '';
            if (txt && !txt.toLowerCase().includes('min')) {
                return txt;
            }
        }
    }

    // 2. Query Supabase directly from employee_schedules table
    try {
        if (window.sb) {
            const { data } = await window.sb.from('employee_schedules')
                .select('*')
                .eq('date', dateStr);

            if (data && data.length > 0) {
                const s = data.find(item => {
                    const itemEmp = String(item.employee_id || item.employeeId || '').trim();
                    return itemEmp === empClean || (empIdClean && itemEmp === empIdClean);
                });
                if (s) {
                    const txt = s.schedule_text || s.scheduleText || s.schedule || s.tag || '';
                    if (txt && !txt.toLowerCase().includes('min')) {
                        return txt;
                    }
                }
            }
        }
    } catch (e) {
        console.warn("Shift query fallback warning:", e);
    }

    return "08:00 AM - 05:00 PM";
}

function getScheduledTeamLeaderForDate(dateStr, excludeEmpIdOrName) {
    const leaderKeywords = ["team leader", "tl"];
    const scheds = window.weeklySchedules || (typeof weeklySchedules !== 'undefined' ? weeklySchedules : []);
    const emps = window.allEmployeesList || window.employees || (typeof allEmployeesList !== 'undefined' ? allEmployeesList : []);

    const excludeClean = String(excludeEmpIdOrName || '').trim().toLowerCase();

    if (Array.isArray(scheds) && Array.isArray(emps)) {
        for (const s of scheds) {
            if (s.date === dateStr) {
                const empId = String(s.employee_id || s.employeeId || '').trim();
                const emp = emps.find(e => String(e.employee_no || e.employeeNo || e.id || '').trim() === empId);
                if (emp) {
                    const fullName = `${emp.first_name || emp.firstName || ''} ${emp.last_name || emp.lastName || ''}`.trim();
                    const empNo = String(emp.employee_no || emp.employeeNo || emp.id || '').trim().toLowerCase();

                    const isSamePerson = (excludeClean.length > 0) && (
                        empNo === excludeClean ||
                        fullName.toLowerCase() === excludeClean ||
                        excludeClean.includes(fullName.toLowerCase()) ||
                        fullName.toLowerCase().includes(excludeClean)
                    );

                    if (!isSamePerson) {
                        const pos = String(s.position || emp.position || '').toLowerCase();
                        const text = String(s.schedule_text || s.scheduleText || s.tag || '').toLowerCase();
                        const isOff = text.includes('rd') || text.includes('off') || text.includes('absent');

                        if (!isOff && leaderKeywords.some(k => pos.includes(k))) {
                            return {
                                name: fullName,
                                position: "Team Leader"
                            };
                        }
                    }
                }
            }
        }
    }

    if (Array.isArray(emps)) {
        const tl = emps.find(e => {
            const fullName = `${e.first_name || e.firstName || ''} ${e.last_name || e.lastName || ''}`.trim();
            const empNo = String(e.employee_no || e.employeeNo || e.id || '').trim().toLowerCase();
            const isSamePerson = (excludeClean.length > 0) && (
                empNo === excludeClean ||
                fullName.toLowerCase() === excludeClean ||
                excludeClean.includes(fullName.toLowerCase()) ||
                fullName.toLowerCase().includes(excludeClean)
            );
            const pos = String(e.position || '').toLowerCase();
            return !isSamePerson && leaderKeywords.some(k => pos.includes(k)) && !e.is_resigned && !e.isResigned;
        });
        if (tl) {
            return {
                name: `${tl.first_name || tl.firstName || ''} ${tl.last_name || tl.lastName || ''}`.trim(),
                position: "Team Leader"
            };
        }
    }

    return { name: "Team Leader", position: "Team Leader" };
}
