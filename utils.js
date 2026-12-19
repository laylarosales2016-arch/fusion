// Common Utility & Formatting Helpers

function to12h(t) {
    if (!t) return '--:--';
    const p = t.split(':');
    let h = parseInt(p[0]);
    const m = p[1], am = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${h.toString().padStart(2, '0')}:${m} ${am}`;
}

function to24h(h, m, am) {
    if (!h || !m) return null;
    let hh = parseInt(h);
    if (am === 'PM' && hh < 12) hh += 12;
    if (am === 'AM' && hh === 12) hh = 0;
    return `${hh.toString().padStart(2, '0')}:${m}`;
}

function getCertifiedPositionsArray(emp) {
    if (!emp || !emp.certified_positions) return [];
    if (Array.isArray(emp.certified_positions)) return emp.certified_positions;
    if (typeof emp.certified_positions === 'string' && emp.certified_positions.trim()) {
        try {
            const parsed = JSON.parse(emp.certified_positions);
            return Array.isArray(parsed) ? parsed : [];
        } catch (e) {
            return [];
        }
    }
    return [];
}

function calculateAge(birthdayStr) {
    if (!birthdayStr || birthdayStr === '--' || birthdayStr === '---') return null;
    try {
        const bday = new Date(birthdayStr);
        if (isNaN(bday.getTime())) return null;
        const today = new Date();
        let age = today.getFullYear() - bday.getFullYear();
        const m = today.getMonth() - bday.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < bday.getDate())) {
            age--;
        }
        return age >= 0 ? age : null;
    } catch (e) {
        return null;
    }
}
