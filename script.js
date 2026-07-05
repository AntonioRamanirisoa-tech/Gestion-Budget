/* ============================================
   BudgetTech Pro - Application de Gestion de Budget
   ============================================ */

const USERS_KEY = 'budgettech_users';
const DATA_PREFIX = 'budgettech_data_';

let currentUser = null;
let transactions = [];
let invoices = [];
let familyMembers = [];
let famBudget = 0;
let mvolaPhone = '';
let mvolaBalance = 0;
let dashboardChart = null;


/* ============ UTILS ============ */
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function formatCurrency(amount) {
  return Number(amount).toLocaleString('fr-FR') + ' Ar';
}

function getMonthKey(dateStr) {
  return dateStr.slice(0, 7);
}

function escapeHtml(str) {
  const d = document.createElement('div');
  d.textContent = str;
  return d.innerHTML;
}

function formatDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
}

/* ============ USER SYSTEM ============ */
function getUsers() {
  return JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
}

function saveUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function getUserData() {
  if (!currentUser) return null;
  const key = DATA_PREFIX + currentUser.id;
  return JSON.parse(localStorage.getItem(key) || '{"transactions":[],"invoices":[],"familyMembers":[],"famBudget":0,"mvolaPhone":"","mvolaBalance":0}');
}

function saveUserData(data) {
  if (!currentUser) return;
  const key = DATA_PREFIX + currentUser.id;
  localStorage.setItem(key, JSON.stringify(data));
}

function loadCurrentUser() {
  const data = getUserData();
  if (!data) return;
  transactions = data.transactions || [];
  invoices = data.invoices || [];
  familyMembers = data.familyMembers || [];
  famBudget = data.famBudget || 0;
  mvolaPhone = data.mvolaPhone || '';
  mvolaBalance = data.mvolaBalance || 0;
}

function persistUserData() {
  if (!currentUser) return;
  saveUserData({
    transactions,
    invoices,
    familyMembers,
    famBudget,
    mvolaPhone,
    mvolaBalance
  });
}

/* ============ THEME ============ */
function applyTheme(theme) {
  document.body.classList.remove('dark-theme', 'light-theme');
  if (theme === 'light') {
    document.body.classList.add('light-theme');
    document.getElementById('theme-toggle').innerHTML = '&#9788; Thème sombre';
  } else {
    document.body.classList.add('dark-theme');
    document.getElementById('theme-toggle').innerHTML = '&#9790; Thème clair';
  }
  localStorage.setItem('budgettech_theme', theme);
}

function initTheme() {
  const saved = localStorage.getItem('budgettech_theme') || 'dark';
  applyTheme(saved);
  document.getElementById('theme-toggle').addEventListener('click', () => {
    const isLight = document.body.classList.contains('light-theme');
    applyTheme(isLight ? 'dark' : 'light');
    if (dashboardChart) { dashboardChart.destroy(); dashboardChart = null; }
    renderDashboardChart();
  });
}

/* ============ AUTH ============ */
function switchAuthTab(tab) {
  document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
  document.querySelector(`.auth-tab[data-auth="${tab}"]`).classList.add('active');
  document.getElementById(`${tab}-form`).classList.add('active');
  document.getElementById('login-error').textContent = '';
  document.getElementById('register-error').textContent = '';
  if (tab === 'login') renderUserList();
}

function renderUserList() {
  const container = document.getElementById('user-list');
  const users = getUsers();
  if (users.length === 0) { container.innerHTML = ''; return; }
  const typeLabels = { personal: 'Perso', professional: 'Pro', family: 'Famille' };
  container.innerHTML = '<div class="user-list-title">Utilisateurs enregistrés</div>' +
    users.map(u => `<div class="user-list-item" onclick="fillLogin('${escapeHtml(u.email)}')">
      <span class="ul-name">${escapeHtml(u.name)}</span>
      <span class="ul-email">${escapeHtml(u.email)}</span>
      <span class="ul-type">${typeLabels[u.type] || u.type}</span>
    </div>`).join('');
}

function fillLogin(email) {
  document.getElementById('login-email').value = email;
  document.getElementById('login-password').focus();
}

document.querySelectorAll('.auth-tab').forEach(btn => {
  btn.addEventListener('click', () => switchAuthTab(btn.dataset.auth));
});

renderUserList();

document.getElementById('login-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const users = getUsers();
  const user = users.find(u => u.email === email && u.password === password);
  if (!user) {
    document.getElementById('login-error').textContent = 'Email ou mot de passe incorrect.';
    return;
  }
  currentUser = user;
  enterApp();
});

document.getElementById('register-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = document.getElementById('reg-name').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const password = document.getElementById('reg-password').value;
  const type = document.getElementById('reg-type').value;

  if (password.length < 6) {
    document.getElementById('register-error').textContent = 'Mot de passe trop court (6+ caractères).';
    return;
  }

  const users = getUsers();
  if (users.find(u => u.email === email)) {
    document.getElementById('register-error').textContent = 'Cet email est déjà utilisé.';
    return;
  }

  const newUser = { id: generateId(), name, email, password, type, businessName: '', taxId: '' };
  users.push(newUser);
  saveUsers(users);
  saveUserData({ transactions: [], invoices: [], familyMembers: [], famBudget: 0, mvolaPhone: '', mvolaBalance: 0 });

  currentUser = newUser;
  enterApp();
});

function enterApp() {
  loadCurrentUser();
  document.getElementById('auth-screen').classList.add('hidden');
  document.getElementById('app').classList.remove('hidden');
  document.getElementById('user-name').textContent = currentUser.name;
  document.getElementById('user-avatar').textContent = currentUser.name.charAt(0).toUpperCase();

  const typeLabels = { personal: 'Personnel', professional: 'Professionnel', family: 'Familial' };
  document.getElementById('user-type-label').textContent = typeLabels[currentUser.type] || 'Personnel';

  document.getElementById('nav-professional').style.display = currentUser.type === 'professional' ? 'flex' : 'none';
  document.getElementById('nav-family').style.display = currentUser.type === 'family' ? 'flex' : 'none';

  if (currentUser.type !== 'professional') {
    document.querySelector('.nav-btn[data-tab="professional"]').style.display = 'none';
  }
  if (currentUser.type !== 'family') {
    document.querySelector('.nav-btn[data-tab="family"]').style.display = 'none';
  }

  populateFamilyMemberSelect();
  loadSettings();
  const now = new Date();
  const monthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  document.getElementById('filter-month').value = monthStr;


  renderAll(monthStr);
}

document.getElementById('logout-btn').addEventListener('click', () => {
  persistUserData();
  currentUser = null;
  document.getElementById('app').classList.add('hidden');
  document.getElementById('auth-screen').classList.remove('hidden');
  document.getElementById('login-email').value = '';
  document.getElementById('login-password').value = '';
  document.getElementById('login-error').textContent = '';
  renderUserList();
});

/* ============ TABS ============ */
document.querySelectorAll('.sidebar-nav .nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.sidebar-nav .nav-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.tab).classList.add('active');
    if (btn.dataset.tab === 'professional') renderProfessional();
    if (btn.dataset.tab === 'family') renderFamily();
  });
});

/* ============ TRANSACTION FORM ============ */
function updateMvolaBalance(type, amount) {
  if (type === 'income') mvolaBalance += amount;
  else if (type === 'expense') mvolaBalance -= amount;
}

document.getElementById('transaction-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const type = document.getElementById('type').value;
  const category = document.getElementById('category').value.trim();
  const amount = parseFloat(document.getElementById('amount').value);
  const date = document.getElementById('date').value;
  const description = document.getElementById('description').value.trim();
  const scope = document.getElementById('scope').value;
  const familyMemberId = document.getElementById('family-member').value;

  if (!type || !category || !amount || !date) return;

  transactions.push({
    id: generateId(),
    type, category, amount, date, description, scope, familyMemberId: familyMemberId || ''
  });

  if (category.toLowerCase() === 'mvola') updateMvolaBalance(type, amount);

  persistUserData();
  e.target.reset();
  document.getElementById('date').value = new Date().toISOString().slice(0, 10);
  document.getElementById('description').value = '';
  document.getElementById('family-member').value = '';

  renderAll(document.getElementById('filter-month').value);
});

document.getElementById('scope').addEventListener('change', (e) => {
  const row = document.getElementById('family-member-row');
  row.style.display = e.target.value === 'family' ? 'flex' : 'none';
});

/* ============ FILTERS ============ */
document.getElementById('filter-month').addEventListener('change', (e) => {
  renderAll(e.target.value);
});

document.getElementById('filter-scope').addEventListener('change', () => {
  renderAll(document.getElementById('filter-month').value);
});

document.getElementById('reset-filter').addEventListener('click', () => {
  const now = new Date();
  const m = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  document.getElementById('filter-month').value = m;
  document.getElementById('filter-scope').value = '';
  renderAll(m);
});

/* ============ DELETE ============ */
function deleteTransaction(id) {
  if (!confirm('Supprimer cette transaction ?')) return;
  const t = transactions.find(t => t.id === id);
  if (t && t.category.toLowerCase() === 'mvola') updateMvolaBalance(t.type === 'income' ? 'expense' : 'income', t.amount);
  transactions = transactions.filter(t => t.id !== id);
  persistUserData();
  renderAll(document.getElementById('filter-month').value);
}

/* ============ MVOLA ============ */
function renderMvola() {
  document.getElementById('mvola-balance').textContent = formatCurrency(mvolaBalance);
}

document.getElementById('save-mvola').addEventListener('click', () => {
  mvolaPhone = document.getElementById('settings-mvola-phone').value.trim();
  mvolaBalance = parseFloat(document.getElementById('settings-mvola-balance').value) || 0;
  persistUserData();
  renderDashboard();
  alert('Compte Mvola enregistré !');
});

document.getElementById('mvola-deposit-btn').addEventListener('click', () => {
  const amount = parseFloat(document.getElementById('mvola-deposit-amount').value);
  if (!amount || amount <= 0) { alert('Entrez un montant valide.'); return; }
  const description = document.getElementById('mvola-deposit-desc').value.trim() || 'Dépôt Mvola';
  mvolaBalance += amount;
  transactions.push({
    id: generateId(),
    type: 'income',
    category: 'Mvola',
    amount: amount,
    date: new Date().toISOString().slice(0, 10),
    description: description,
    scope: 'personal',
    familyMemberId: ''
  });
  persistUserData();
  document.getElementById('mvola-deposit-amount').value = '';
  document.getElementById('mvola-deposit-desc').value = '';
  renderAll(document.getElementById('filter-month').value);
  alert(`${formatCurrency(amount)} déposés sur Mvola !`);
});

document.getElementById('mvola-withdraw-btn').addEventListener('click', () => {
  const amount = document.getElementById('mvola-withdraw-amount').value;
  if (!amount || parseFloat(amount) <= 0) { alert('Entrez un montant valide.'); return; }
  const description = document.getElementById('mvola-withdraw-desc').value.trim() || 'Dépense Mvola';
  document.getElementById('type').value = 'expense';
  document.getElementById('category').value = 'Mvola';
  document.getElementById('amount').value = amount;
  document.getElementById('date').value = new Date().toISOString().slice(0, 10);
  document.getElementById('description').value = description;
  document.getElementById('mvola-withdraw-amount').value = '';
  document.getElementById('mvola-withdraw-desc').value = '';
  document.querySelector('[data-tab="transactions"]').click();
  document.getElementById('amount').focus();
});

/* ============ RENDER ALL ============ */
function renderAll(monthKey) {
  renderDashboard();
  renderTransactionsList(monthKey);
  renderProfessional();
  renderFamily();
}

/* ============ DASHBOARD ============ */
function renderDashboard() {
  const now = new Date();
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const monthTxns = transactions.filter(t => getMonthKey(t.date) === monthKey);
  const totals = computeTotals(monthTxns);
  document.getElementById('total-income').textContent = formatCurrency(totals.income);
  document.getElementById('total-expense').textContent = formatCurrency(totals.expense);
  document.getElementById('balance').textContent = formatCurrency(totals.income - totals.expense);
  renderRecentTransactions();
  renderDashboardChart();
  renderMvola();
}

function computeTotals(list) {
  const filtered = list.filter(t => t.category.toLowerCase() !== 'mvola');
  return {
    income: filtered.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0),
    expense: filtered.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
  };
}

function renderRecentTransactions() {
  const container = document.getElementById('recent-list');
  const sorted = [...transactions].sort((a, b) => new Date(b.date) - new Date(a.date));
  const recent = sorted.slice(0, 8);
  if (recent.length === 0) {
    container.innerHTML = '<div class="empty-state">Aucune transaction. Ajoutez-en une !</div>';
    return;
  }
  container.innerHTML = recent.map(t => renderTransactionHTML(t)).join('');
}

function renderTransactionHTML(t) {
  const typeClass = t.type;
  const typeLabel = { income: 'Revenu', expense: 'Dépense' }[t.type];
  const sign = t.type === 'income' ? '+' : '-';
  const scopeLabel = t.scope && t.scope !== 'personal' ? `<span class="transaction-scope">[${t.scope}]</span>` : '';
  const desc = t.description ? `<div class="transaction-desc">${escapeHtml(t.description)}</div>` : '';
  return `
    <div class="transaction-item">
      <div class="transaction-info">
        <div class="transaction-category">${escapeHtml(t.category)} ${scopeLabel}</div>
        ${desc}
        <div class="transaction-date">${formatDate(t.date)}</div>
      </div>
      <div class="transaction-amount ${typeClass}">${sign}${formatCurrency(t.amount)}</div>
      <button class="delete-btn" onclick="deleteTransaction('${t.id}')" title="Supprimer">&times;</button>
    </div>`;
}

/* ============ DASHBOARD CHART ============ */
function renderDashboardChart() {
  const canvas = document.getElementById('dashboard-chart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const monthlyMap = {};
  transactions.filter(t => t.category.toLowerCase() !== 'mvola').forEach(t => {
    const mk = getMonthKey(t.date);
    if (!monthlyMap[mk]) monthlyMap[mk] = { income: 0, expense: 0 };
    if (t.type === 'income' || t.type === 'expense') monthlyMap[mk][t.type] += t.amount;
  });

  const months = Object.keys(monthlyMap).sort();
  const labels = months.map(m => {
    const [y, mo] = m.split('-');
    return new Date(y, mo - 1).toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' });
  });

  if (dashboardChart) { dashboardChart.destroy(); dashboardChart = null; }

  if (months.length === 0) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const txtColor = document.body.classList.contains('light-theme') ? '#6c757d' : '#8888a0';
    ctx.fillStyle = txtColor;
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Ajoutez des transactions pour voir le graphique', canvas.width / 2, canvas.height / 2);
    return;
  }

  const isLight = document.body.classList.contains('light-theme');
  const textColor = isLight ? '#6c757d' : '#8888a0';
  const gridColor = isLight ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.04)';

  dashboardChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'Revenus', data: months.map(m => monthlyMap[m].income), backgroundColor: '#00ff88', borderRadius: 4 },
        { label: 'Dépenses', data: months.map(m => monthlyMap[m].expense), backgroundColor: '#ff3366', borderRadius: 4 }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: true,
      plugins: {
        legend: { position: 'top', labels: { color: textColor, font: { size: 11 } } }
      },
      scales: {
        x: { ticks: { color: textColor }, grid: { color: gridColor } },
        y: { beginAtZero: true, ticks: { color: textColor, callback: v => v.toLocaleString('fr-FR') + ' Ar' }, grid: { color: gridColor } }
      }
    }
  });
}

/* ============ TRANSACTIONS LIST ============ */
function renderTransactionsList(monthKey) {
  const container = document.getElementById('transactions-list');
  const scopeFilter = document.getElementById('filter-scope').value;

  let filtered = transactions;
  if (monthKey) filtered = filtered.filter(t => getMonthKey(t.date) === monthKey);
  if (scopeFilter) filtered = filtered.filter(t => t.scope === scopeFilter);

  const sorted = [...filtered].sort((a, b) => new Date(b.date) - new Date(a.date));

  if (sorted.length === 0) {
    container.innerHTML = '<div class="empty-state">Aucune transaction pour cette période.</div>';
    return;
  }

  container.innerHTML = sorted.map(t => renderTransactionHTML(t)).join('');
}

/* ============ PROFESSIONAL ============ */
function renderProfessional() {
  const proTxns = transactions.filter(t => t.scope === 'professional');
  const totals = computeTotals(proTxns);
  const net = totals.income - totals.expense;
  const taxEstimate = net > 0 ? net * 0.2 : 0;

  document.getElementById('pro-income').textContent = formatCurrency(totals.income);
  document.getElementById('pro-expense').textContent = formatCurrency(totals.expense);
  document.getElementById('pro-net').textContent = formatCurrency(net);
  document.getElementById('pro-tax').textContent = formatCurrency(taxEstimate);

  renderProCategories(proTxns);
  renderInvoices();
}

function renderProCategories(proTxns) {
  const container = document.getElementById('pro-categories');
  const expenses = proTxns.filter(t => t.type === 'expense');
  const cats = {};
  expenses.forEach(t => { cats[t.category] = (cats[t.category] || 0) + t.amount; });
  const sorted = Object.entries(cats).sort((a, b) => b[1] - a[1]);

  if (sorted.length === 0) {
    container.innerHTML = '<div class="empty-state">Aucune dépense professionnelle.</div>';
    return;
  }

  const total = expenses.reduce((s, t) => s + t.amount, 0);
  container.innerHTML = sorted.map(([cat, amt]) =>
    `<div class="category-item">
      <span class="category-name">${escapeHtml(cat)}</span>
      <span class="category-amount">${formatCurrency(amt)} (${((amt/total)*100).toFixed(1)}%)</span>
    </div>`
  ).join('');
}

/* ---- Invoices ---- */
document.getElementById('add-invoice').addEventListener('click', () => {
  const client = document.getElementById('invoice-client').value.trim();
  const amount = parseFloat(document.getElementById('invoice-amount').value);
  const type = document.getElementById('invoice-type').value;
  const status = document.getElementById('invoice-status').value;
  if (!client || !amount) return;

  invoices.push({ id: generateId(), client, amount, type, status, date: new Date().toISOString().slice(0, 10) });
  persistUserData();
  document.getElementById('invoice-client').value = '';
  document.getElementById('invoice-amount').value = '';
  renderInvoices();
});

function renderInvoices() {
  const container = document.getElementById('invoice-list');
  if (invoices.length === 0) {
    container.innerHTML = '<div class="empty-state">Aucune facture.</div>';
    return;
  }
  container.innerHTML = [...invoices].reverse().map(inv =>
    `<div class="invoice-item">
      <div>
        <strong>${escapeHtml(inv.client)}</strong>
        <span style="color:var(--text-secondary);font-size:0.8rem;margin-left:8px">${inv.type === 'received' ? 'Reçue' : 'Émise'} - ${formatDate(inv.date)}</span>
      </div>
      <div style="display:flex;align-items:center;gap:10px">
        <span style="font-weight:600">${formatCurrency(inv.amount)}</span>
        <span class="invoice-status ${inv.status}">${inv.status === 'paid' ? 'Payée' : 'En attente'}</span>
        <button class="delete-btn" onclick="deleteInvoice('${inv.id}')" title="Supprimer">&times;</button>
      </div>
    </div>`
  ).join('');
}

function deleteInvoice(id) {
  invoices = invoices.filter(i => i.id !== id);
  persistUserData();
  renderInvoices();
}

/* ---- CSV Export ---- */
document.getElementById('export-csv').addEventListener('click', () => {
  let csv = 'Type,Catégorie,Montant,Date,Description,Portée\n';
  transactions.forEach(t => {
    csv += `${t.type},${escapeHtml(t.category)},${t.amount},${t.date},${escapeHtml(t.description || '')},${t.scope || 'personal'}\n`;
  });
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `budget_${currentUser.name}_${new Date().toISOString().slice(0,10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
});

/* ---- Print Report ---- */
document.getElementById('print-report').addEventListener('click', () => {
  const totals = computeTotals(transactions);
  const proTotals = computeTotals(transactions.filter(t => t.scope === 'professional'));
  const win = window.open('', '_blank');
  win.document.write(`
    <html><head><title>Rapport BudgetTech Pro</title>
    <style>
      body { font-family: sans-serif; padding: 40px; color: #222; }
      h1 { font-size: 1.8rem; margin-bottom: 8px; }
      .sub { color: #666; margin-bottom: 24px; }
      table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
      th, td { padding: 8px 12px; text-align: left; border-bottom: 1px solid #ddd; }
      th { background: #f5f5f5; }
      .section { margin-bottom: 32px; }
      .section h2 { font-size: 1.2rem; margin-bottom: 12px; border-bottom: 2px solid #333; padding-bottom: 4px; }
      .right { text-align: right; }
      .total-row td { font-weight: bold; border-top: 2px solid #333; }
      @media print { body { padding: 20px; } }
    </style></head><body>
    <h1>Rapport Financier</h1>
    <p class="sub">${escapeHtml(currentUser.name)} — ${new Date().toLocaleDateString('fr-FR')}</p>

    <div class="section">
      <h2>Récapitulatif global</h2>
      <table>
        <tr><td>Revenus totaux</td><td class="right">${formatCurrency(totals.income)}</td></tr>
        <tr><td>Dépenses totales</td><td class="right">${formatCurrency(totals.expense)}</td></tr>
        <tr class="total-row"><td>Solde</td><td class="right">${formatCurrency(totals.income - totals.expense)}</td></tr>
      </table>
    </div>

    <div class="section">
      <h2>Activité professionnelle</h2>
      <table>
        <tr><td>Chiffre d'affaires</td><td class="right">${formatCurrency(proTotals.income)}</td></tr>
        <tr><td>Dépenses professionnelles</td><td class="right">${formatCurrency(proTotals.expense)}</td></tr>
        <tr class="total-row"><td>Résultat net</td><td class="right">${formatCurrency(proTotals.income - proTotals.expense)}</td></tr>
      </table>
    </div>

    <div class="section">
      <h2>Transactions (${transactions.length})</h2>
      <table>
        <tr><th>Date</th><th>Catégorie</th><th>Type</th><th>Montant</th></tr>
        ${[...transactions].sort((a,b)=>new Date(b.date)-new Date(a.date)).slice(0, 30).map(t =>
          `<tr><td>${t.date}</td><td>${escapeHtml(t.category)}</td><td>${t.type}</td><td class="right">${formatCurrency(t.amount)}</td></tr>`
        ).join('')}
      </table>
    </div>

    <p style="color:#999;font-size:0.8rem">Généré par BudgetTech Pro</p>
    </body></html>
  `);
  win.document.close();
  setTimeout(() => { win.print(); }, 500);
});

/* ---- Sample Data ---- */
document.getElementById('add-sample-data').addEventListener('click', () => {
  const proCats = ['Équipement', 'Fournitures', 'Services publics', 'Marketing', 'Transport', 'Salaire'];
  for (let i = 0; i < 6; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i * 5);
    const dateStr = d.toISOString().slice(0, 10);
    transactions.push({
      id: generateId(), type: 'expense', category: proCats[i],
      amount: Math.floor(Math.random() * 300000 + 50000),
      date: dateStr, description: 'Échantillon pro', scope: 'professional', familyMemberId: ''
    });
  }
  transactions.push({
    id: generateId(), type: 'income', category: 'Prestation',
    amount: 1500000, date: new Date().toISOString().slice(0, 10),
    description: 'Facture client', scope: 'professional', familyMemberId: ''
  });
  persistUserData();
  renderAll(document.getElementById('filter-month').value);
});

/* ============ FAMILY ============ */
function renderFamily() {
  document.getElementById('fam-budget').textContent = formatCurrency(getFamBudget());
  const famTxns = transactions.filter(t => t.scope === 'family');
  const expense = famTxns.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  document.getElementById('fam-expense').textContent = formatCurrency(expense);
  document.getElementById('fam-remaining').textContent = formatCurrency(Math.max(0, getFamBudget() - expense));
  document.getElementById('fam-member-count').textContent = familyMembers.length;

  renderFamilyMembersList();
  renderFamMonthlyExpenses();
}

function getFamBudget() {
  return famBudget;
}

/* Family Members */
document.getElementById('add-family-member').addEventListener('click', () => {
  const name = document.getElementById('fam-member-name').value.trim();
  if (!name) return;
  familyMembers.push({ id: generateId(), name });
  persistUserData();
  document.getElementById('fam-member-name').value = '';
  populateFamilyMemberSelect();
  renderFamilyMembersList();
});

function renderFamilyMembersList() {
  const container = document.getElementById('family-members-list');
  if (familyMembers.length === 0) {
    container.innerHTML = '<div class="empty-state">Aucun membre. Ajoutez-en un !</div>';
    return;
  }
  container.innerHTML = familyMembers.map(m =>
    `<span class="family-member-tag">
      ${escapeHtml(m.name)}
      <button class="remove-btn" onclick="removeFamilyMember('${m.id}')">&times;</button>
    </span>`
  ).join(' ');
}

function removeFamilyMember(id) {
  familyMembers = familyMembers.filter(m => m.id !== id);
  persistUserData();
  populateFamilyMemberSelect();
  renderFamilyMembersList();
}

function populateFamilyMemberSelect() {
  const sel = document.getElementById('family-member');
  sel.innerHTML = '<option value="">Membre familial</option>' +
    familyMembers.map(m => `<option value="${m.id}">${escapeHtml(m.name)}</option>`).join('');
}

function renderFamMonthlyExpenses() {
  const container = document.getElementById('fam-monthly-expenses');
  const now = new Date();
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const famTxns = transactions.filter(t => t.scope === 'family' && getMonthKey(t.date) === monthKey && t.type === 'expense');

  if (famTxns.length === 0) {
    container.innerHTML = '<div class="empty-state">Aucune dépense familiale ce mois-ci.</div>';
    return;
  }

  const cats = {};
  famTxns.forEach(t => {
    cats[t.category] = (cats[t.category] || 0) + t.amount;
  });

  container.innerHTML = Object.entries(cats).sort((a, b) => b[1] - a[1]).map(([cat, amt]) =>
    `<div class="category-item">
      <span class="category-name">${escapeHtml(cat)}</span>
      <span class="category-amount">${formatCurrency(amt)}</span>
    </div>`
  ).join('');
}

/* ============ SETTINGS ============ */
function loadSettings() {
  if (!currentUser) return;
  document.getElementById('settings-name').value = currentUser.name || '';
  document.getElementById('settings-email').value = currentUser.email || '';
  document.getElementById('settings-type').value = currentUser.type || 'personal';
  document.getElementById('settings-business').value = currentUser.businessName || '';
  document.getElementById('settings-taxid').value = currentUser.taxId || '';
  document.getElementById('settings-fam-budget').value = famBudget;
  document.getElementById('settings-mvola-phone').value = mvolaPhone;
  document.getElementById('settings-mvola-balance').value = mvolaBalance;
}

document.getElementById('save-settings').addEventListener('click', () => {
  const name = document.getElementById('settings-name').value.trim();
  const email = document.getElementById('settings-email').value.trim();
  const type = document.getElementById('settings-type').value;
  const businessName = document.getElementById('settings-business').value.trim();
  const taxId = document.getElementById('settings-taxid').value.trim();

  if (!name || !email) return;

  const users = getUsers();
  const idx = users.findIndex(u => u.id === currentUser.id);
  if (idx === -1) return;

  users[idx] = { ...users[idx], name, email, type, businessName, taxId };
  saveUsers(users);
  currentUser = users[idx];

  document.getElementById('user-name').textContent = currentUser.name;
  document.getElementById('user-avatar').textContent = currentUser.name.charAt(0).toUpperCase();
  document.getElementById('nav-professional').style.display = type === 'professional' ? 'flex' : 'none';
  document.getElementById('nav-family').style.display = type === 'family' ? 'flex' : 'none';

  const typeLabels = { personal: 'Personnel', professional: 'Professionnel', family: 'Familial' };
  document.getElementById('user-type-label').textContent = typeLabels[type] || 'Personnel';

  alert('Paramètres enregistrés !');
});

document.getElementById('save-fam-budget').addEventListener('click', () => {
  famBudget = parseInt(document.getElementById('settings-fam-budget').value) || 0;
  persistUserData();
  alert('Budget familial mis à jour !');
});

document.getElementById('clear-data').addEventListener('click', () => {
  if (!confirm('Voulez-vous vraiment supprimer TOUTES vos données ? Cette action est irréversible.')) return;
  if (!confirm('Êtes-vous sûr ?')) return;
  transactions = [];
  invoices = [];
  familyMembers = [];
  mvolaPhone = '';
  mvolaBalance = 0;
  persistUserData();
  renderAll(document.getElementById('filter-month').value);
  alert('Toutes les données ont été supprimées.');
});

document.getElementById('delete-account').addEventListener('click', () => {
  if (!confirm('Voulez-vous vraiment supprimer votre compte ? Cette action est irréversible.')) return;
  if (!confirm('Êtes-vous sûr ? Toutes vos données seront perdues.')) return;
  const userId = currentUser.id;
  localStorage.removeItem(DATA_PREFIX + userId);
  let users = getUsers();
  users = users.filter(u => u.id !== userId);
  saveUsers(users);
  currentUser = null;
  document.getElementById('app').classList.add('hidden');
  document.getElementById('auth-screen').classList.remove('hidden');
  document.getElementById('login-email').value = '';
  document.getElementById('login-password').value = '';
  document.getElementById('login-error').textContent = '';
  renderUserList();
  alert('Compte supprimé.');
});

/* ============ INIT ============ */
initTheme();
