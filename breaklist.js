// Breaklist & Shift Management Module

function renderBreaklistSheet() {
    const container = document.getElementById('breaklist-printable-area');
    if (!container) return;

    const dateStr1 = document.getElementById('breaklist-date')?.value || new Date().toISOString().split('T')[0];
    let dateStr2 = document.getElementById('breaklist-date2')?.value;
    if (!dateStr2) {
        const d1 = new Date(dateStr1 + 'T00:00:00');
        d1.setDate(d1.getDate() + 1);
        dateStr2 = d1.toISOString().split('T')[0];
    }

    let sheetHtml = `
        <style>
            @media print {
                @page { size: portrait; margin: 3mm; }
                body * { visibility: hidden; }
                #breaklist-printable-area, #breaklist-printable-area * { visibility: visible; }
                #breaklist-printable-area { position: absolute; left: 0; top: 0; width: 100%; border: none !important; box-shadow: none !important; margin: 0 !important; padding: 0 !important; }
                .breaklist-block { page-break-inside: avoid; margin-bottom: 6px !important; }
                tr { height: 16px !important; max-height: 16px !important; }
                td, th { padding: 0px 2px !important; font-size: 8px !important; }
                .title-row { font-size: 10pt !important; }
                .date-row { font-size: 8pt !important; }
                .quote-cell { display: none !important; }
            }
        </style>
        <div style="font-family: Arial, sans-serif; color: #000; font-size: 10px;">
            ${typeof renderSingleBreaklistBlock === 'function' ? renderSingleBreaklistBlock(dateStr1) : ''}
            <div style="height: 8px; border-bottom: 1px dashed #bbb; margin-bottom: 6px;" class="breaklist-spacer"></div>
            ${typeof renderSingleBreaklistBlock === 'function' ? renderSingleBreaklistBlock(dateStr2) : ''}
            <div style="margin-top: 4px; text-align: center; font-weight: bold; font-style: italic; font-size: 9.5px; color: #1565c0;">
                "We are not just a TEAM, we are FAMILY."
            </div>
        </div>
    `;

    container.innerHTML = sheetHtml;
}

function printBreaklistSheet() {
    window.print();
}

async function exportBreaklistAsImage() {
    const target = document.getElementById('breaklist-printable-area');
    if (!target) return alert("Breaklist content area not found.");

    const dateStr1 = document.getElementById('breaklist-date')?.value || new Date().toISOString().split('T')[0];

    try {
        if (typeof html2canvas === 'function') {
            const canvas = await html2canvas(target, {
                scale: 2.5,
                useCORS: true,
                allowTaint: true,
                backgroundColor: '#ffffff',
                logging: false
            });
            const link = document.createElement('a');
            link.download = `Breaklist_${dateStr1}.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
        } else {
            alert("Export library not loaded.");
        }
    } catch (e) {
        alert("Export failed: " + e.message);
    }
}
