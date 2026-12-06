const $ = (id) => document.getElementById(id);
const STORAGE_KEY = "myMoneyManager_v1";

let state = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{"salary":0,"transactions":[]}');

const today = new Date().toISOString().slice(0, 10);
$("date").value = today;
$("month").value = today.slice(0, 7);
$("salary").value = state.salary || "";

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function money(value) {
  return "Rs. " + Number(value || 0).toLocaleString("en-LK", {
    minimumFractionDigits: 2, maximumFractionDigits: 2
  });
}

function selectedTransactions() {
  const month = $("month").value;
  return state.transactions.filter(t => !month || t.date.slice(0, 7) === month);
}

function render() {
  const transactions = selectedTransactions();
  const total = type => transactions.filter(t => t.type === type).reduce((sum, t) => sum + Number(t.amount), 0);
  const expenses = total("expense");
  const savings = total("saving");
  const cards = total("card");
  const investments = total("investment");
  const saved = savings + investments;
  const income = Number(state.salary || 0);
  const remaining = income - expenses - savings - cards - investments;

  $("incomeTotal").textContent = money(income);
  $("expenseTotal").textContent = money(expenses);
  $("balanceTotal").textContent = money(remaining);
  $("savedTotal").textContent = money(saved);
  $("cardTotal").textContent = money(cards);
  $("investmentTotal").textContent = money(investments);
  $("savingsTotal").textContent = money(savings);

  const expensePct = income > 0 ? Math.min(100, expenses / income * 100) : 0;
  const savingPct = income > 0 ? Math.min(100, saved / income * 100) : 0;
  $("expensePercent").textContent = Math.round(expensePct) + "%";
  $("savingPercent").textContent = Math.round(savingPct) + "%";
  $("expenseBar").style.width = expensePct + "%";
  $("savingBar").style.width = savingPct + "%";
  $("overviewNote").textContent = income
    ? (remaining >= 0 ? `You have ${money(remaining)} left after the transactions recorded this month.` : `You have spent ${money(Math.abs(remaining))} more than your salary.`)
    : "Add your monthly salary to see how much money you have left.";

  renderTransactions();
}

function renderTransactions() {
  const query = $("search").value.trim().toLowerCase();
  const filter = $("filterType").value;
  const list = selectedTransactions()
    .filter(t => (filter === "all" || t.type === filter))
    .filter(t => `${t.description} ${t.category}`.toLowerCase().includes(query))
    .sort((a, b) => b.date.localeCompare(a.date));

  $("transactionList").innerHTML = list.map(t => `
    <tr>
      <td><strong>${escapeHTML(t.description)}</strong></td>
      <td>${escapeHTML(t.category)}</td>
      <td>${t.date}</td>
      <td><span class="type-tag type-${t.type}">${labelType(t.type)}</span></td>
      <td class="amount">${money(t.amount)}</td>
      <td><div class="actions">
        <button class="small-btn" data-edit="${t.id}">Edit</button>
        <button class="small-btn" data-delete="${t.id}">Delete</button>
      </div></td>
    </tr>`).join("");

  $("emptyState").classList.toggle("hidden", list.length > 0);
}

function labelType(type) {
  return ({expense:"Expense", saving:"Saving", card:"Card payment", investment:"Investment"})[type];
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  })[char]);
}

$("saveSalary").addEventListener("click", () => {
  const value = Number($("salary").value);
  if (!Number.isFinite(value) || value < 0) return alert("Enter a valid salary amount.");
  state.salary = value;
  save();
  render();
});

$("transactionForm").addEventListener("submit", event => {
  event.preventDefault();
  const description = $("description").value.trim();
  const amount = Number($("amount").value);
  const date = $("date").value;
  if (!description || !date || !Number.isFinite(amount) || amount <= 0) {
    alert("Please enter a description, a valid amount and a date.");
    return;
  }

  const editId = $("editId").value;
  const transaction = {
    id: editId || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())),
    description, amount, type: $("type").value,
    category: $("category").value, date
  };

  if (editId) {
    state.transactions = state.transactions.map(t => t.id === editId ? transaction : t);
  } else {
    state.transactions.push(transaction);
  }
  save();
  resetForm();
  render();
});

$("transactionList").addEventListener("click", event => {
  const editId = event.target.dataset.edit;
  const deleteId = event.target.dataset.delete;
  if (editId) {
    const t = state.transactions.find(item => item.id === editId);
    if (!t) return;
    $("editId").value = t.id;
    $("description").value = t.description;
    $("amount").value = t.amount;
    $("type").value = t.type;
    $("category").value = t.category;
    $("date").value = t.date;
    $("submitTransaction").textContent = "Update transaction";
    $("cancelEdit").classList.remove("hidden");
    $("description").focus();
    window.scrollTo({top: 0, behavior: "smooth"});
  }
  if (deleteId && confirm("Delete this transaction?")) {
    state.transactions = state.transactions.filter(t => t.id !== deleteId);
    save();
    render();
  }
});

function resetForm() {
  $("transactionForm").reset();
  $("editId").value = "";
  $("date").value = today;
  $("submitTransaction").textContent = "Add transaction";
  $("cancelEdit").classList.add("hidden");
}

$("cancelEdit").addEventListener("click", resetForm);
$("month").addEventListener("change", render);
$("search").addEventListener("input", renderTransactions);
$("filterType").addEventListener("change", renderTransactions);

$("salary").value = state.salary || "";
render();


// Export the selected month's transactions and financial summary as an Excel-friendly CSV.
$("downloadMonth").addEventListener("click", () => {
  const month = $("month").value;
  if (!month) {
    alert("Please select a month first.");
    return;
  }

  const transactions = selectedTransactions().sort((a, b) =>
    a.date.localeCompare(b.date)
  );
  const sum = type => transactions
    .filter(t => t.type === type)
    .reduce((total, t) => total + Number(t.amount), 0);

  const salary = Number(state.salary || 0);
  const expenses = sum("expense");
  const savings = sum("saving");
  const cardPayments = sum("card");
  const investments = sum("investment");
  const endingBalance = salary - expenses - savings - cardPayments - investments;

  const rows = [
    ["MONTHLY MONEY REPORT", month],
    [],
    ["MONTHLY SUMMARY", "AMOUNT (LKR)"],
    ["Monthly salary", salary.toFixed(2)],
    ["Total expenses", expenses.toFixed(2)],
    ["Savings", savings.toFixed(2)],
    ["Credit card payments", cardPayments.toFixed(2)],
    ["Investments", investments.toFixed(2)],
    ["Ending balance", endingBalance.toFixed(2)],
    [],
    ["TRANSACTIONS"],
    ["Date", "Description", "Category", "Type", "Amount (LKR)"],
    ...transactions.map(t => [
      t.date, t.description, t.category, labelType(t.type), Number(t.amount).toFixed(2)
    ])
  ];

  // Escape CSV values so descriptions containing commas or quotes remain valid.
  const csv = rows.map(row => row.map(value => {
    const text = String(value ?? "");
    return '"' + text.replace(/"/g, '""') + '"';
  }).join(",")).join("\r\n");

  // UTF-8 BOM helps spreadsheet apps display text correctly.
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `money-report-${month}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
});
