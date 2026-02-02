/**
 * Simple Task Tracker - Core Logic
 * Consistently using localStorage for persistence.
 */

const STORAGE_KEY = 'simpleTaskTracker_v1';
let tasks = [];
const $ = id => document.getElementById(id);

// Generate unique IDs
function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// Load tasks from localStorage
function load() {
    try {
        tasks = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    } catch (e) {
        tasks = [];
    }
    render();
}

// Save tasks to localStorage
function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    render();
}

// Add or update entry
function addEntry(e) {
    if (e) e.preventDefault();

    const date = $('date').value || new Date().toISOString().slice(0, 10);
    const name = $('name').value.trim();
    if (!name) {
        alert('Please add a customer name');
        return;
    }

    const service = $('service').value;
    const desc = $('desc').value.trim();
    const amount = Number($('amount').value || 0);
    const paid = $('paid').value;
    const status = $('status').value;

    // Check if we are editing (though current UI replaces the entry on edit)
    const id = uid();
    tasks.unshift({ id, date, name, service, desc, amount, paid, status });

    save();
    $('entryForm').reset();
    // Default date reset
    const today = new Date().toISOString().slice(0, 10);
    $('date').value = today;

    // Smooth scroll to table
    $('tasksTable').scrollIntoView({ behavior: 'smooth' });
}

// Render the UI
function render() {
    const tbody = document.querySelector('#tasksTable tbody');
    const paidTbody = document.querySelector('#paidTable tbody');
    if (tbody) tbody.innerHTML = '';
    if (paidTbody) paidTbody.innerHTML = '';

    const fService = $('filterService').value;
    const fPaid = $('filterPaid').value;
    const fStatus = $('filterStatus').value;
    const q = $('search').value.trim().toLowerCase();

    let visible = 0, paidCount = 0;
    let taskSNo = 1;
    let archiveSNo = 1;

    tasks.forEach(t => {
        // Filters
        if (fService !== 'All' && t.service !== fService) return;
        if (fPaid !== 'All' && t.paid !== fPaid) return;
        if (fStatus !== 'All' && t.status !== fStatus) return;
        if (q) {
            const hay = (t.name + ' ' + t.desc + ' ' + t.service).toLowerCase();
            if (!hay.includes(q)) return;
        }

        visible++;
        if (t.paid === 'Paid') paidCount++;

        // Determine table destination
        const destIsPaidComplete = (t.paid === 'Paid' && t.status === 'Complete');
        const sno = destIsPaidComplete ? archiveSNo++ : taskSNo++;

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${sno}</td>
            <td>${t.date}</td>
            <td><strong>${escapeHtml(t.name)}</strong></td>
            <td><span class="pill" style="background: var(--glass); border: 1px solid var(--border)">${t.service}</span></td>
            <td title="${escapeHtml(t.desc)}">${escapeHtml(t.desc)}</td>
            <td><strong>₹${t.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong></td>
            <td>
                <select class="pill ${t.paid === 'Paid' ? 'paid' : 'notpaid'}" data-id="${t.id}" data-action="changePaid">
                    <option value="Paid" ${t.paid === 'Paid' ? 'selected' : ''}>Paid</option>
                    <option value="Not Paid" ${t.paid === 'Not Paid' ? 'selected' : ''}>Not Paid</option>
                </select>
            </td>
            <td>
                <select class="pill ${t.status === 'Pending' ? 'status-pending' : t.status === 'Processing' ? 'status-processing' : 'status-complete'}" data-id="${t.id}" data-action="changeStatus">
                    <option value="Pending" ${t.status === 'Pending' ? 'selected' : ''}>Pending</option>
                    <option value="Processing" ${t.status === 'Processing' ? 'selected' : ''}>Processing</option>
                    <option value="Complete" ${t.status === 'Complete' ? 'selected' : ''}>Complete</option>
                </select>
            </td>
            <td>
                <div style="display: flex; gap: 4px;">
                    <button class="small ghost" data-id="${t.id}" data-action="edit" title="Edit">✏️</button>
                    <button class="small ghost" data-id="${t.id}" data-action="delete" title="Delete">🗑️</button>
                    <button class="small ghost" data-id="${t.id}" data-action="print" title="Print Receipt">🖨️</button>
                </div>
            </td>
        `;

        if (destIsPaidComplete && paidTbody) {
            paidTbody.appendChild(tr);
        } else if (tbody) {
            tbody.appendChild(tr);
        }
    });

    if ($('counts')) {
        $('counts').textContent = `${visible} items found • ${paidCount} paid`;
    }
}

// Utility: Escape HTML
function escapeHtml(s) {
    return (s || '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
}

// Table Interactions (Click)
function handleTableClick(e) {
    const el = e.target.closest('button');
    if (!el) return;

    const action = el.dataset.action;
    const id = el.dataset.id;
    if (!action || !id) return;

    const t = tasks.find(x => x.id === id);
    if (!t) return;

    if (action === 'delete') {
        if (!confirm('Delete this entry?')) return;
        tasks = tasks.filter(x => x.id !== id);
        save();
    }

    if (action === 'edit') {
        $('date').value = t.date;
        $('name').value = t.name;
        $('service').value = t.service;
        $('desc').value = t.desc;
        $('amount').value = t.amount;
        $('paid').value = t.paid;
        $('status').value = t.status;

        // Remove old and let user resave
        tasks = tasks.filter(x => x.id !== id);
        save();

        window.scrollTo({ top: 0, behavior: 'smooth' });
        $('name').focus();
    }

    if (action === 'print') {
        printReceipt(t);
    }
}

// Table Interactions (Change)
function handleTableChange(e) {
    const el = e.target;
    const action = el.dataset.action;
    const id = el.dataset.id;
    if (!action || !id) return;

    const t = tasks.find(x => x.id === id);
    if (!t) return;

    const prev = { paid: t.paid, status: t.status };

    if (action === 'changePaid') {
        t.paid = el.value;
        save();
        recordLastChange({ id, field: 'payment', from: prev.paid, to: t.paid });
    }

    if (action === 'changeStatus') {
        t.status = el.value;
        save();
        recordLastChange({ id, field: 'status', from: prev.status, to: t.status });
    }
}

// Undo Logic
let lastChange = null;
let undoTimer = null;

function recordLastChange(change) {
    lastChange = change;
    showUndoToast(`${change.field} changed to ${change.to}`, 6000);
}

function showUndoToast(text, ms) {
    let container = $('undoToast');
    if (!container) return;

    const textEl = $('undoText');
    if (textEl) textEl.textContent = text;

    container.style.display = 'flex';
    if (undoTimer) clearTimeout(undoTimer);
    if (ms) undoTimer = setTimeout(() => { container.style.display = 'none'; lastChange = null; }, ms);
}

function performUndo() {
    if (!lastChange) return;
    const t = tasks.find(x => x.id === lastChange.id);
    if (!t) return;

    const field = lastChange.field === 'payment' ? 'paid' : 'status';
    t[field] = lastChange.from;
    save();

    const container = $('undoToast');
    if (container) container.style.display = 'none';
    lastChange = null;
    if (undoTimer) clearTimeout(undoTimer);
}

// Print Receipt
function printReceipt(t) {
    const printWindow = window.open('', '_blank');
    const today = new Date().toLocaleString('en-IN');

    const html = `
        <!DOCTYPE html>
        <html>
        <head>
            <title>Receipt - ${t.name}</title>
            <style>
                body { font-family: 'Courier New', monospace; width: 72mm; padding: 10px; font-size: 14px; }
                .center { text-align: center; }
                .line { border-top: 1px dashed #000; margin: 10px 0; }
                .item { display: flex; justify-content: space-between; margin: 4px 0; }
                .total { font-weight: bold; font-size: 16px; margin-top: 10px; }
            </style>
        </head>
        <body onload="window.print(); window.close();">
            <div class="center">
                <h2 style="margin: 0;">POS SERVICE</h2>
                <div style="font-size: 12px;">Thermal Receipt</div>
            </div>
            <div class="line"></div>
            <div>Date: ${t.date}</div>
            <div>Time: ${today}</div>
            <div class="line"></div>
            <div class="item"><span>Customer:</span> <span>${t.name}</span></div>
            <div class="item"><span>Service:</span> <span>${t.service}</span></div>
            <div class="line"></div>
            <div style="font-size: 12px; margin-bottom: 5px;">Description:</div>
            <div style="font-size: 12px;">${t.desc || 'No notes'}</div>
            <div class="line"></div>
            <div class="item total"><span>Amount:</span> <span>₹${t.amount.toFixed(2)}</span></div>
            <div class="item"><span>Paid:</span> <span>${t.paid}</span></div>
            <div class="item"><span>Status:</span> <span>${t.status}</span></div>
            <div class="line"></div>
            <div class="center" style="font-size: 10px; margin-top: 20px;">
                Thank you for your business!
            </div>
        </body>
        </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
}

// Export CSV
function exportCSV(target = 'all') {
    const rows = [['id', 'date', 'name', 'service', 'desc', 'amount', 'paid', 'status']];
    tasks.forEach(t => {
        const isPaidComplete = (t.paid === 'Paid' && t.status === 'Complete');
        if (target === 'main' && isPaidComplete) return;
        if (target === 'paid' && !isPaidComplete) return;
        rows.push([t.id, t.date, t.name, t.service, t.desc, t.amount, t.paid, t.status]);
    });

    if (rows.length <= 1) return alert('No entries to export');

    const csv = rows.map(r => r.map(c => `"${String(c || '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tasks_${target}_export.csv`;
    a.click();
    URL.revokeObjectURL(url);
}

// Export JSON
function exportJSON() {
    if (tasks.length === 0) return alert('No entries to export');
    const blob = new Blob([JSON.stringify(tasks, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tasks_export.json';
    a.click();
    URL.revokeObjectURL(url);
}

// Import
function importFile(file) {
    const reader = new FileReader();
    reader.onload = () => {
        try {
            if (file.name.toLowerCase().endsWith('.json')) {
                const data = JSON.parse(reader.result);
                if (Array.isArray(data)) {
                    tasks = data.concat(tasks);
                    save();
                    alert('Imported JSON successfully');
                }
            } else {
                // Simplified CSV import
                const lines = reader.result.split('\n').filter(Boolean);
                lines.shift(); // remove header
                const parsed = lines.map(line => {
                    const parts = line.split(',').map(p => p.replace(/^"|"$/g, ''));
                    return {
                        id: parts[0] || uid(),
                        date: parts[1] || '',
                        name: parts[2] || '',
                        service: parts[3] || 'Other',
                        desc: parts[4] || '',
                        amount: Number(parts[5] || 0),
                        paid: parts[6] || 'Not Paid',
                        status: parts[7] || 'Pending'
                    };
                });
                tasks = parsed.concat(tasks);
                save();
                alert('Imported CSV successfully');
            }
        } catch (e) {
            alert('Import failed: ' + e.message);
        }
    };
    reader.readAsText(file);
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    const today = new Date().toISOString().slice(0, 10);
    if ($('date')) {
        $('date').value = today;
    }

    load();

    $('entryForm').addEventListener('submit', addEntry);
    $('clearBtn').addEventListener('click', () => {
        $('entryForm').reset();
        $('date').value = today;
    });

    const tbodyEls = [document.querySelector('#tasksTable tbody'), document.querySelector('#paidTable tbody')];
    tbodyEls.forEach(el => {
        if (el) {
            el.addEventListener('click', handleTableClick);
            el.addEventListener('change', handleTableChange);
        }
    });

    $('filterService').addEventListener('change', render);
    $('filterPaid').addEventListener('change', render);
    $('filterStatus').addEventListener('change', render);
    $('search').addEventListener('input', render);

    $('exportBtn').addEventListener('click', () => exportCSV('all'));
    $('exportMainBtn').addEventListener('click', () => exportCSV('main'));
    $('exportPaidBtn').addEventListener('click', () => exportCSV('paid'));
    $('exportJsonBtn').addEventListener('click', exportJSON);

    $('importBtn').addEventListener('click', () => $('importFile').click());
    $('importFile').addEventListener('change', e => {
        const f = e.target.files[0];
        if (f) importFile(f);
        e.target.value = '';
    });

    $('resetBtn').addEventListener('click', () => {
        if (confirm('Clear ALL data?')) {
            tasks = [];
            save();
        }
    });

    const undoBtn = $('undoBtn');
    if (undoBtn) undoBtn.addEventListener('click', performUndo);

    // Tab Switching Logic
    const navItems = document.querySelectorAll('.nav-item');
    const tabContents = document.querySelectorAll('.tab-content');

    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const tabId = item.dataset.tab;
            if (!tabId) return;

            // Update Active Link
            navItems.forEach(i => i.classList.remove('active'));
            item.classList.add('active');

            // Show Tab Content
            tabContents.forEach(content => {
                content.classList.remove('active');
                if (content.id === tabId) {
                    content.classList.add('active');
                }
            });
        });
    });

    // Dashboard Stats logic
    function updateDashboardStats() {
        if (!$('statTotalItems')) return;

        const totalItems = tasks.length;
        const paidCount = tasks.filter(t => t.paid === 'Paid').length;
        const unpaidCount = totalItems - paidCount;

        const pendingCount = tasks.filter(t => t.status === 'Pending').length;
        const processingCount = tasks.filter(t => t.status === 'Processing').length;
        const completeCount = tasks.filter(t => t.status === 'Complete').length;

        const unpaidAmount = tasks
            .filter(t => t.paid !== 'Paid')
            .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);

        $('statTotalItems').textContent = totalItems;
        if ($('statPaidCount')) $('statPaidCount').textContent = paidCount;
        if ($('statUnpaidCount')) $('statUnpaidCount').textContent = unpaidCount;
        if ($('statPendingStatus')) $('statPendingStatus').textContent = pendingCount;
        if ($('statProcessingStatus')) $('statProcessingStatus').textContent = processingCount;
        if ($('statCompleteStatus')) $('statCompleteStatus').textContent = completeCount;

        if ($('statUnpaidAmount')) {
            $('statUnpaidAmount').textContent = unpaidAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        }
    }

    // Danger Zone Reset
    const dangerResetBtn = $('dangerResetBtn');
    if (dangerResetBtn) {
        dangerResetBtn.addEventListener('click', () => {
            if (confirm('CRITICAL: This will permanently delete ALL data. Are you absolutely sure?')) {
                tasks = [];
                save();
                window.location.reload();
            }
        });
    }

    // Call stats update on every render
    const originalRender = render;
    render = function () {
        originalRender();
        updateDashboardStats();
    };

    // Initial stats call
    updateDashboardStats();
});