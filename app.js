// ---------- STATE ----------
let db = null;          // Supabase client
let isAdmin = false;    // true only while the admin is logged in (the database enforces this too)
let flats = [];
let dues = [];
let expenses = [];

// Local date as YYYY-MM-DD (toISOString() gives UTC, which is a day behind in India before 5:30 AM)
function today() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

// Stop typed or imported text from being run as HTML
function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const byFlat = (a, b) => a.localeCompare(b, undefined, { numeric: true });
const money = n => `₹${n.toLocaleString('en-IN')}`;

// Set default current month and date in form inputs
const currentMonth = today().slice(0, 7);
document.getElementById('bulk-month').value = currentMonth;
document.getElementById('filter-month').value = currentMonth;
document.getElementById('exp-date').value = today();

function showStatus(message, isError) {
  const box = document.getElementById('status-banner');
  box.textContent = message || '';
  box.classList.toggle('hidden', !message);
  box.classList.toggle('error', !!isError);
}

function friendlyError(error) {
  const text = `${error.code || ''} ${error.message || ''}`;
  if (/42501|row-level security|JWT|401|403/i.test(text)) return "You are not allowed to do that. Please log in as admin again.";
  if (/23505|duplicate/i.test(text)) return "This record already exists.";
  if (/Failed to fetch|NetworkError/i.test(text)) return "No internet connection. Please try again.";
  return `Error: ${error.message}`;
}

// Runs a Supabase write. Returns true on success, otherwise shows the problem.
async function write(request) {
  const { error } = await request;
  if (error) {
    alert(friendlyError(error));
    render();
    return false;
  }
  return true;
}

// ---------- LOADING DATA ----------
// Supabase returns at most 1000 rows per request, so read page by page
async function fetchAll(table) {
  const size = 1000;
  let all = [];
  for (let from = 0; ; from += size) {
    const { data, error } = await db.from(table).select('*').order('id').range(from, from + size - 1);
    if (error) throw error;
    all = all.concat(data);
    if (data.length < size) break;
  }
  return all;
}

const sortDues = list => list.sort((a, b) => b.month.localeCompare(a.month) || byFlat(a.flat, b.flat));

async function loadDues() {
  dues = sortDues((await fetchAll('dues')).map(d => ({ ...d, id: Number(d.id), amount: Number(d.amount) })));
}

let refreshing = false;
let refreshAgain = false;

async function refresh() {
  if (!db) return;
  if (refreshing) { refreshAgain = true; return; }
  refreshing = true;
  try {
    showStatus('Loading latest records…');
    const [f, , e] = await Promise.all([fetchAll('flats'), loadDues(), fetchAll('expenses')]);
    flats = f.map(x => ({ ...x, id: Number(x.id), rate: Number(x.rate) })).sort((a, b) => byFlat(a.flat, b.flat));
    expenses = e.map(x => ({ ...x, id: Number(x.id), amount: Number(x.amount) }))
      .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
    if (isAdmin) await ensureBills();
    showStatus('');
  } catch (err) {
    showStatus(`Could not load records. ${friendlyError(err)}`, true);
  } finally {
    refreshing = false;
    render();
    if (refreshAgain) { refreshAgain = false; refresh(); }
  }
}

// ---------- AUTOMATIC MONTHLY BILLS (admin only) ----------
function billRow(f, month) {
  return { flat: f.flat, owner: f.owner, month, amount: f.rate, status: 'Pending', mode: '-' };
}

// Create any missing bill, from the month a flat was registered up to this month.
// The database has unique (flat, month), so two devices can never create the same bill twice.
async function ensureBills() {
  const now = today().slice(0, 7);
  const have = new Set(dues.map(d => `${d.flat}|${d.month}`));
  const missing = [];
  flats.forEach(f => {
    const start = new Date(f.created_at);
    let year = start.getFullYear();
    let month = start.getMonth() + 1;
    let key = `${year}-${String(month).padStart(2, '0')}`;
    while (key <= now) {
      if (!have.has(`${f.flat}|${key}`)) missing.push(billRow(f, key));
      month === 12 ? (year++, month = 1) : month++;
      key = `${year}-${String(month).padStart(2, '0')}`;
    }
  });
  if (!missing.length) return;
  const { error } = await db.from('dues').upsert(missing, { onConflict: 'flat,month', ignoreDuplicates: true });
  if (error) throw error;
  await loadDues();
}

// ---------- LOGIN ----------
function updateAdminUI() {
  document.body.classList.toggle('is-admin', isAdmin);
  const btn = document.getElementById('admin-lock-btn');
  btn.textContent = isAdmin ? "Admin Logout" : "Admin Login";
  btn.className = isAdmin ? "danger" : "green";
}

function toggleAdminMode() {
  if (!db) return alert("The app is not connected to Supabase yet. Check config.js.");
  if (isAdmin) return db.auth.signOut({ scope: 'local' });
  document.getElementById('login-error').textContent = '';
  document.getElementById('login-dialog').showModal();
}

async function submitLogin(e) {
  e.preventDefault();
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const button = e.target.querySelector('button[type="submit"]');
  button.disabled = true;
  const { error } = await db.auth.signInWithPassword({ email, password });
  button.disabled = false;
  if (error) {
    document.getElementById('login-error').textContent = 'Incorrect email or password.';
    return;
  }
  e.target.reset();
  document.getElementById('login-dialog').close();
}

function switchTab(tabId, btn) {
  document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden'));
  document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));
  document.getElementById(tabId).classList.remove('hidden');
  btn.classList.add('active');
}

// ---------- FLATS MASTER ----------
async function addFlat(e) {
  e.preventDefault();
  if (!isAdmin) return alert("Admin login required.");
  const form = e.target;
  const flatNo = document.getElementById('m-flat').value.trim().toUpperCase();
  if (flats.some(f => f.flat === flatNo)) {
    return alert("This Flat No already exists in the master list.");
  }
  const ok = await write(db.from('flats').insert({
    flat: flatNo,
    owner: document.getElementById('m-owner').value.trim(),
    rate: parseFloat(document.getElementById('m-rate').value)
  }));
  if (!ok) return;
  form.reset();
  await refresh();   // also creates this flat's bills
}

async function deleteFlat(id) {
  if (!isAdmin) return alert("Admin login required.");
  if (!confirm("Remove this flat from master list?")) return;
  if (await write(db.from('flats').delete().eq('id', id))) await refresh();
}

// ---------- BILLS FOR AN EARLIER / ADVANCE MONTH ----------
async function generateMonthlyBills() {
  if (!isAdmin) return alert("Admin login required.");
  const month = document.getElementById('bulk-month').value;
  if (!month) return alert("Please select a billing month.");
  if (flats.length === 0) return alert("Please add flats in the 'Flats Master List' tab first.");

  const have = new Set(dues.map(d => `${d.flat}|${d.month}`));
  const rows = flats.filter(f => !have.has(`${f.flat}|${month}`)).map(f => billRow(f, month));
  if (!rows.length) return alert(`Bills for ${month} already exist for all flats.`);

  const ok = await write(db.from('dues').upsert(rows, { onConflict: 'flat,month', ignoreDuplicates: true }));
  if (!ok) return;
  await refresh();
  alert(`Generated ${rows.length} new maintenance bills for ${month}.`);
}

// ---------- DUES ----------
async function setPayment(id, value) {
  if (!isAdmin) return alert("Admin login required.");
  const status = value ? 'Paid' : 'Pending';
  if (await write(db.from('dues').update({ status, mode: value || '-' }).eq('id', id))) await refresh();
}

async function deleteDue(id) {
  if (!isAdmin) return alert("Admin login required.");
  if (!confirm("Delete this maintenance entry?")) return;
  if (await write(db.from('dues').delete().eq('id', id))) await refresh();
}

function paymentCell(d) {
  const label = d.status === 'Paid' ? `Paid (${esc(d.mode)})` : 'Not Paid';
  const modes = ['UPI', 'Cash', 'Bank Transfer'];
  if (d.status === 'Paid' && !modes.includes(d.mode)) modes.push(d.mode);
  const options = modes.map(m => `<option value="${esc(m)}" ${d.status === 'Paid' && d.mode === m ? 'selected' : ''}>Paid - ${esc(m)}</option>`).join('');
  return `<span class="${isAdmin ? 'print-only ' : ''}${d.status === 'Paid' ? 'paid' : 'pending'}">${label}</span>` +
    (isAdmin ? `<select class="no-print" onchange="setPayment(${d.id}, this.value)"><option value="">Not Paid</option>${options}</select>` : '');
}

function clearFilters() {
  document.getElementById('filter-search').value = '';
  document.getElementById('filter-month').value = '';
  document.getElementById('filter-status').value = 'All';
  render();
}

// ---------- EXPENSES ----------
async function addExpense(e) {
  e.preventDefault();
  if (!isAdmin) return alert("Admin login required.");
  const form = e.target;
  const ok = await write(db.from('expenses').insert({
    date: document.getElementById('exp-date').value,
    category: document.getElementById('exp-category').value,
    descr: document.getElementById('exp-desc').value.trim(),
    amount: parseFloat(document.getElementById('exp-amount').value)
  }));
  if (!ok) return;
  form.reset();
  document.getElementById('exp-date').value = today();
  await refresh();
}

async function deleteExpense(id) {
  if (!isAdmin) return alert("Admin login required.");
  if (!confirm("Delete this expense?")) return;
  if (await write(db.from('expenses').delete().eq('id', id))) await refresh();
}

// ---------- RENDER ----------
function renderOwners() {
  const names = new Map();
  dues.forEach(d => names.set(d.flat, d.owner));
  flats.forEach(f => names.set(f.flat, f.owner));
  const rows = [...names].sort((a, b) => byFlat(a[0], b[0]));

  document.getElementById('owners-body').innerHTML = rows.map(([flat, owner]) => {
    const list = dues.filter(d => d.flat === flat && d.status === 'Pending');
    const total = list.reduce((sum, d) => sum + d.amount, 0);
    return `
    <tr>
      <td><strong>${esc(flat)}</strong></td>
      <td>${esc(owner)}</td>
      <td>${list.map(d => esc(d.month)).sort().join(', ') || '-'}</td>
      <td class="${total ? 'pending' : 'paid'}">${money(total)}</td>
    </tr>`;
  }).join('') || '<tr><td colspan="4" class="empty-cell">No flats registered yet.</td></tr>';
}

function render() {
  renderOwners();
  const totalCollected = dues.filter(d => d.status === 'Paid').reduce((sum, d) => sum + d.amount, 0);
  const totalPending = dues.filter(d => d.status === 'Pending').reduce((sum, d) => sum + d.amount, 0);
  const totalExpenses = expenses.reduce((sum, ex) => sum + ex.amount, 0);

  document.getElementById('total-collected').textContent = money(totalCollected);
  document.getElementById('total-pending').textContent = money(totalPending);
  document.getElementById('total-expenses').textContent = money(totalExpenses);
  document.getElementById('net-balance').textContent = money(totalCollected - totalExpenses);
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
      <td>${money(d.amount)}</td>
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
      <td>${esc(ex.descr)}</td>
      <td>${money(ex.amount)}</td>
      <td class="no-print admin-only"><button class="danger sm" onclick="deleteExpense(${ex.id})">Delete</button></td>
    </tr>
  `).join('') || '<tr><td colspan="5" class="empty-cell">No expenses recorded yet.</td></tr>';

  document.getElementById('flats-body').innerHTML = flats.map(f => `
    <tr>
      <td><strong>${esc(f.flat)}</strong></td>
      <td>${esc(f.owner)}</td>
      <td>${money(f.rate)}</td>
      <td class="no-print admin-only"><button class="danger sm" onclick="deleteFlat(${f.id})">Remove</button></td>
    </tr>
  `).join('') || '<tr><td colspan="4" class="empty-cell">No flats saved yet.</td></tr>';
}

// ---------- BACKUP ----------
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

// Adds the records of a backup file (old offline app or this app) to the online database.
// Records that already exist are skipped, so importing twice is safe.
function importBackup(event) {
  const input = event.target;
  const file = input.files[0];
  if (!file) return;
  if (!isAdmin) { input.value = ''; return alert("Admin login required."); }

  const reader = new FileReader();
  reader.onload = async () => {
    try {
      const data = JSON.parse(reader.result);
      if (!Array.isArray(data.flats) || !Array.isArray(data.dues) || !Array.isArray(data.expenses)) {
        throw new Error("Missing data");
      }

      // Old offline backups used Date.now() as id, which tells us when the flat was registered
      const flatRows = data.flats.map(f => ({
        flat: String(f.flat).trim().toUpperCase(),
        owner: String(f.owner).trim(),
        rate: Number(f.rate) || 0,
        created_at: Number(f.id) > 1e12 ? new Date(Number(f.id)).toISOString() : (f.created_at || new Date().toISOString())
      })).filter(f => f.flat && f.owner);

      const dueRows = data.dues.map(d => ({
        flat: String(d.flat).trim().toUpperCase(),
        owner: String(d.owner).trim(),
        month: String(d.month),
        amount: Number(d.amount) || 0,
        status: d.status === 'Paid' ? 'Paid' : 'Pending',
        mode: d.status === 'Paid' ? (d.mode || '-') : '-'
      })).filter(d => d.flat && /^\d{4}-\d{2}$/.test(d.month));

      const seen = new Set(expenses.map(x => `${x.date}|${x.category}|${x.descr}|${x.amount}`));
      const expenseRows = data.expenses.map(x => ({
        date: String(x.date),
        category: String(x.category),
        descr: String(x.descr ?? x.desc ?? ''),
        amount: Number(x.amount) || 0
      })).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x.date) && x.descr)
        .filter(x => !seen.has(`${x.date}|${x.category}|${x.descr}|${x.amount}`));

      if (!confirm(`Add ${flatRows.length} flats, ${dueRows.length} dues and ${expenseRows.length} new expenses from this file to the online database?\nRecords that already exist are skipped.`)) return;

      if (flatRows.length && !await write(db.from('flats').upsert(flatRows, { onConflict: 'flat', ignoreDuplicates: true }))) return;
      if (dueRows.length && !await write(db.from('dues').upsert(dueRows, { onConflict: 'flat,month', ignoreDuplicates: true }))) return;
      if (expenseRows.length && !await write(db.from('expenses').insert(expenseRows))) return;
      await refresh();
      alert("Backup imported successfully!");
    } catch (err) {
      alert("This is not a valid backup file.");
    } finally {
      input.value = '';
    }
  };
  reader.readAsText(file);
}

// ---------- START ----------
async function init() {
  updateAdminUI();
  render();
  if (typeof supabase === 'undefined') {
    return showStatus('Could not load the Supabase library. Check your internet connection and reload.', true);
  }
  if (typeof SUPABASE_URL === 'undefined' || SUPABASE_URL.includes('YOUR-PROJECT')) {
    return showStatus('Open config.js and add your Supabase Project URL and anon key.', true);
  }
  db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  const { data } = await db.auth.getSession();
  isAdmin = !!data.session;
  updateAdminUI();

  // Registered after the first check so it only fires on real login / logout.
  // (Database calls are deferred with setTimeout: calling Supabase inside this callback can freeze it.)
  db.auth.onAuthStateChange((_event, session) => {
    if (!!session === isAdmin) return;
    isAdmin = !!session;
    updateAdminUI();
    setTimeout(refresh, 0);
  });

  // Residents keep the page open: reload the latest records when they come back to it
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });

  await refresh();
}

init();
