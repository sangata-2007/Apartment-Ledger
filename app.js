// --- ADMIN AUTHENTICATION (Default PIN: 1234) ---
const DEFAULT_PIN = "1234";
let adminPin = localStorage.getItem('apt_admin_pin') || DEFAULT_PIN;
let isAdmin = sessionStorage.getItem('apt_is_admin') === 'true';

function updateAdminUI() {
  document.body.classList.toggle('is-admin', isAdmin);
  const btn = document.getElementById('admin-lock-btn');
  if (btn) {
    btn.textContent = isAdmin ? "Lock Admin" : "Unlock Admin";
    btn.className = isAdmin ? "danger" : "green";
  }
}

function toggleAdminMode() {
  if (isAdmin) {
    isAdmin = false;
    sessionStorage.removeItem('apt_is_admin');
    updateAdminUI();
    render();
    return;
  }

  const entered = prompt("Enter Admin PIN (Default is 1234):");
  if (entered === null) return;

  if (entered === adminPin) {
    isAdmin = true;
    sessionStorage.setItem('apt_is_admin', 'true');
    updateAdminUI();
    render();
  } else {
    alert("Incorrect Admin PIN.");
  }
}

function changeAdminPin() {
  if (!isAdmin) return alert("Unlock Admin mode first.");
  const newPin = prompt("Enter new Admin PIN (minimum 4 characters):");
  if (newPin === null) return;
  if (newPin.trim().length < 4) {
    return alert("PIN must be at least 4 characters.");
  }
  adminPin = newPin.trim();
  localStorage.setItem('apt_admin_pin', adminPin);
  alert("Admin PIN updated successfully!");
}

// --- DATA STATE ---
let flats = JSON.parse(localStorage.getItem('apt_flats')) || Array();
let dues = JSON.parse(localStorage.getItem('apt_dues')) || Array();
let expenses = JSON.parse(localStorage.getItem('apt_expenses')) || Array();

// Local date as YYYY-MM-DD (toISOString() gives UTC, which is a day behind in India before 5:30 AM)
function today() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

// Stop typed or imported text from being run as HTML
function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Set default current month and date in form inputs
const currentMonth = today().slice(0, 7);
document.getElementById('bulk-month').value = currentMonth;
document.getElementById('filter-month').value = currentMonth;
document.getElementById('exp-date').value = today();

// Create any missing bill, from the month a flat was registered up to this month
function ensureBills() {
  const now = today().slice(0, 7);
  let added = false;
  flats.forEach(f => {
    const registered = new Date(f.id);
    let year = registered.getFullYear();
    let month = registered.getMonth() + 1;
    let key = `${year}-${String(month).padStart(2, '0')}`;
    while (key <= now) {
      if (!dues.some(d => d.flat === f.flat && d.month === key)) {
        dues.push({ id: Date.now() + Math.random(), flat: f.flat, owner: f.owner, month: key, amount: f.rate, status: 'Pending', mode: '-' });
        added = true;
      }
      month === 12 ? (year++, month = 1) : month++;
      key = `${year}-${String(month).padStart(2, '0')}`;
    }
  });
  if (added) dues.sort((a, b) => b.month.localeCompare(a.month) || a.flat.localeCompare(b.flat, undefined, { numeric: true }));
  return added;
}

function saveData() {
  ensureBills();
  localStorage.setItem('apt_flats', JSON.stringify(flats));
  localStorage.setItem('apt_dues', JSON.stringify(dues));
  localStorage.setItem('apt_expenses', JSON.stringify(expenses));
  render();
}

function switchTab(tabId, btn) {
  document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden'));
  document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));
  document.getElementById(tabId).classList.remove('hidden');
  btn.classList.add('active');
}

// --- FLATS MASTER FUNCTIONS ---
function addFlat(e) {
  e.preventDefault();
  if (!isAdmin) return alert("Admin login required.");
  const flatNo = document.getElementById('m-flat').value.trim().toUpperCase();
  if (flats.some(f => f.flat === flatNo)) {
    return alert("This Flat No already exists in the master list.");
  }
  flats.push({
    id: Date.now(),
    flat: flatNo,
    owner: document.getElementById('m-owner').value.trim(),
    rate: parseFloat(document.getElementById('m-rate').value)
  });
  flats.sort((a, b) => a.flat.localeCompare(b.flat, undefined, { numeric: true }));
  e.target.reset();
  saveData();
}

function deleteFlat(id) {
  if (!isAdmin) return alert("Admin login required.");
  if (!confirm("Remove this flat from master list?")) return;
  flats = flats.filter(f => f.id !== id);
  saveData();
}

// --- ONE-CLICK BULK BILL GENERATOR ---
function generateMonthlyBills() {
  if (!isAdmin) return alert("Admin login required.");
  const month = document.getElementById('bulk-month').value;
  if (!month) return alert("Please select a billing month.");
  if (flats.length === 0) return alert("Please add flats in the 'Flats Master List' tab first.");

  let createdCount = 0;
  flats.forEach(f => {
    const alreadyExists = dues.some(d => d.flat === f.flat && d.month === month);
    if (!alreadyExists) {
      dues.unshift({
        id: Date.now() + Math.random(),
        flat: f.flat,
        owner: f.owner,
        month: month,
        amount: f.rate,
        status: 'Pending',
        mode: '-'
      });
      createdCount++;
    }
  });

  saveData();
  alert(createdCount > 0
    ? `Generated ${createdCount} new maintenance bills for ${month}.`
    : `Bills for ${month} already exist for all flats.`);
}

// --- DUES & MAINTENANCE FUNCTIONS ---
function setPayment(id, value) {
  if (!isAdmin) return alert("Admin login required.");
  const status = value ? 'Paid' : 'Pending';
  dues = dues.map(d => d.id === id ? { ...d, status, mode: value || '-' } : d);
  saveData();
}

// Registered flats are billed automatically, so only old entries of removed flats can be deleted
function paymentCell(d) {
  const label = d.status === 'Paid' ? `Paid (${esc(d.mode)})` : 'Not Paid';
  const modes = ['UPI', 'Cash', 'Bank Transfer'];
  if (d.status === 'Paid' && !modes.includes(d.mode)) modes.push(d.mode);
  const options = modes.map(m => `<option value="${esc(m)}" ${d.status === 'Paid' && d.mode === m ? 'selected' : ''}>Paid - ${esc(m)}</option>`).join('');
  return `<span class="${isAdmin ? 'print-only ' : ''}${d.status === 'Paid' ? 'paid' : 'pending'}">${label}</span>` +
    (isAdmin ? `<select class="no-print" onchange="setPayment(${d.id}, this.value)"><option value="">Not Paid</option>${options}</select>` : '');
}

function renderOwners() {
  const names = new Map();
  dues.forEach(d => names.set(d.flat, d.owner));
  flats.forEach(f => names.set(f.flat, f.owner));
  const rows = [...names].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }));

  document.getElementById('owners-body').innerHTML = rows.map(([flat, owner]) => {
    const list = dues.filter(d => d.flat === flat && d.status === 'Pending');
    const total = list.reduce((sum, d) => sum + d.amount, 0);
    return `
    <tr>
      <td><strong>${esc(flat)}</strong></td>
      <td>${esc(owner)}</td>
      <td>${list.map(d => esc(d.month)).sort().join(', ') || '-'}</td>
      <td class="${total ? 'pending' : 'paid'}">₹${total.toLocaleString('en-IN')}</td>
    </tr>`;
  }).join('') || '<tr><td colspan="4" class="empty-cell">No flats registered yet.</td></tr>';
}

function deleteDue(id) {
  if (!isAdmin) return alert("Admin login required.");
  if (!confirm("Delete this maintenance entry?")) return;
  dues = dues.filter(d => d.id !== id);
  saveData();
}

function clearFilters() {
  document.getElementById('filter-search').value = '';
  document.getElementById('filter-month').value = '';
  document.getElementById('filter-status').value = 'All';
  render();
}

// --- EXPENSE FUNCTIONS ---
function addExpense(e) {
  e.preventDefault();
  if (!isAdmin) return alert("Admin login required.");
  expenses.unshift({
    id: Date.now(),
    date: document.getElementById('exp-date').value,
    category: document.getElementById('exp-category').value,
    desc: document.getElementById('exp-desc').value.trim(),
    amount: parseFloat(document.getElementById('exp-amount').value)
  });
  e.target.reset();
  document.getElementById('exp-date').value = today();
  saveData();
}

function deleteExpense(id) {
  if (!isAdmin) return alert("Admin login required.");
  if (!confirm("Delete this expense?")) return;
  expenses = expenses.filter(ex => ex.id !== id);
  saveData();
}

// --- RENDER UI ---
function render() {
  renderOwners();
  const totalCollected = dues.filter(d => d.status === 'Paid').reduce((sum, d) => sum + d.amount, 0);
  const totalPending = dues.filter(d => d.status === 'Pending').reduce((sum, d) => sum + d.amount, 0);
  const totalExpenses = expenses.reduce((sum, ex) => sum + ex.amount, 0);
  const netBalance = totalCollected - totalExpenses;

  document.getElementById('total-collected').textContent = `₹${totalCollected.toLocaleString('en-IN')}`;
  document.getElementById('total-pending').textContent = `₹${totalPending.toLocaleString('en-IN')}`;
  document.getElementById('total-expenses').textContent = `₹${totalExpenses.toLocaleString('en-IN')}`;
  document.getElementById('net-balance').textContent = `₹${netBalance.toLocaleString('en-IN')}`;
  document.getElementById('flat-count').textContent = flats.length;

  const searchQ = document.getElementById('filter-search').value.toLowerCase();
  const monthQ = document.getElementById('filter-month').value;
  const statusQ = document.getElementById('filter-status').value;

  const filteredDues = dues.filter(d => {
    const matchSearch = d.flat.toLowerCase().includes(searchQ) || d.owner.toLowerCase().includes(searchQ);
    const matchMonth = !monthQ || d.month === monthQ;
    const matchStatus = statusQ === 'All' || d.status === statusQ;
    return matchSearch && matchMonth && matchStatus;
  });

  document.getElementById('dues-body').innerHTML = filteredDues.map(d => `
    <tr>
      <td><strong>${esc(d.flat)}</strong></td>
      <td>${esc(d.owner)}</td>
      <td>${esc(d.month)}</td>
      <td>₹${d.amount.toLocaleString('en-IN')}</td>
      <td>${paymentCell(d)}</td>
      <td class="no-print admin-only"><div class="action-cell">
        ${flats.some(f => f.flat === d.flat) ? '' : `<button class="danger sm" onclick="deleteDue(${d.id})">Delete</button>`}
      </div></td>
    </tr>
  `).join('') || '<tr><td colspan="6" class="empty-cell">No entries found.</td></tr>';

  document.getElementById('expenses-body').innerHTML = expenses.map(ex => `
    <tr>
      <td>${esc(ex.date)}</td>
      <td>${esc(ex.category)}</td>
      <td>${esc(ex.desc)}</td>
      <td>₹${ex.amount.toLocaleString('en-IN')}</td>
      <td class="no-print admin-only"><button class="danger sm" onclick="deleteExpense(${ex.id})">Delete</button></td>
    </tr>
  `).join('') || '<tr><td colspan="5" class="empty-cell">No expenses recorded yet.</td></tr>';

  document.getElementById('flats-body').innerHTML = flats.map(f => `
    <tr>
      <td><strong>${esc(f.flat)}</strong></td>
      <td>${esc(f.owner)}</td>
      <td>₹${f.rate.toLocaleString('en-IN')}</td>
      <td class="no-print admin-only"><button class="danger sm" onclick="deleteFlat(${f.id})">Remove</button></td>
    </tr>
  `).join('') || '<tr><td colspan="4" class="empty-cell">No flats saved yet.</td></tr>';
}

// --- EXPORT & IMPORT JSON BACKUP ---
function exportBackup() {
  const dataStr = JSON.stringify({ flats, dues, expenses }, null, 2);
  const blob = new Blob([dataStr], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `apartment-ledger-backup-${today()}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function importBackup(event) {
  const input = event.target;
  const file = input.files[0];
  if (!file) return;
  if (!isAdmin) return alert("Admin login required.");

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (!Array.isArray(data.flats) || !Array.isArray(data.dues) || !Array.isArray(data.expenses)) {
        throw new Error("Missing data");
      }
      const clean = list => list.map(item => ({ ...item, id: Number(item.id) }));
      const newFlats = clean(data.flats).map(f => ({ ...f, rate: Number(f.rate) || 0 }));
      const newDues = clean(data.dues).map(d => ({ ...d, amount: Number(d.amount) || 0 }));
      const newExpenses = clean(data.expenses).map(x => ({ ...x, amount: Number(x.amount) || 0 }));
      if (!confirm("Replace all current records with this backup?")) return;
      flats = newFlats;
      dues = newDues;
      expenses = newExpenses;
      saveData();
      alert("Backup imported successfully!");
    } catch (err) {
      alert("This is not a valid backup file.");
    } finally {
      input.value = '';
    }
  };
  reader.readAsText(file);
}

// --- START APP ---
updateAdminUI();
saveData();
