// ---- DATA ----
let transactions  = [];
let budget        = 0;
let currentFilter = "all";
let currentChart  = "bar";
let editId        = null;
let toastTimer, msgTimer;

//  FR-5: LOAD & SAVE (localStorage)


const savedTx    = localStorage.getItem("exp_transactions");
const savedBdg   = localStorage.getItem("exp_budget");
const savedTheme = localStorage.getItem("exp_theme");

if (savedTx)  transactions = JSON.parse(savedTx);
if (savedBdg) budget = JSON.parse(savedBdg);
if (savedTheme === "dark") {
  document.body.classList.add("dark");
  document.getElementById("theme-btn").textContent = "☀️ Light Mode";
}

function saveAll() {
  localStorage.setItem("exp_transactions", JSON.stringify(transactions));
  localStorage.setItem("exp_budget", JSON.stringify(budget));
}

//  HELPER FUNCTIONS


function formatMoney(amount) {
  return "Rs. " + Math.abs(amount).toFixed(2).replace(/\d(?=(\d{3})+\.)/g, "$&,");
}

function formatDate(isoString) {
  const d = new Date(isoString);
  const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  return d.getDate() + " " + months[d.getMonth()] + " " + d.getFullYear();
}

function getCatEmoji(cat) {
  const icons = { Food:"🍔", Transport:"🚌", Shopping:"🛍", Bills:"💡", Health:"🏥", Salary:"💼", Other:"📦", General:"💳" };
  return icons[cat] || "💳";
}

function isDark() {
  return document.body.classList.contains("dark");
}

function showToast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function() { el.classList.remove("show"); }, 2200);
}

function showFormMsg(msg, type) {
  const el = document.getElementById("form-msg");
  el.textContent = msg;
  el.className = "form-msg " + type;
  clearTimeout(msgTimer);
  msgTimer = setTimeout(function() {
    el.textContent = "";
    el.className = "form-msg";
  }, 3000);
}

//  BALANCE CALCULATIONS (FR-2)


function getBalance() {
  let total = 0;
  for (let i = 0; i < transactions.length; i++) {
    total += transactions[i].amount;
  }
  return total;
}

function getIncome() {
  let total = 0;
  for (let i = 0; i < transactions.length; i++) {
    if (transactions[i].amount > 0) total += transactions[i].amount;
  }
  return total;
}

function getExpense() {
  let total = 0;
  for (let i = 0; i < transactions.length; i++) {
    if (transactions[i].amount < 0) total += Math.abs(transactions[i].amount);
  }
  return total;
}

//  RENDER BALANCE (FR-2)


function renderBalance() {
  const bal   = getBalance();
  const balEl = document.getElementById("balance");

  balEl.textContent = bal < 0 ? "− " + formatMoney(bal) : formatMoney(bal);
  balEl.className   = bal >= 0 ? "positive" : "negative";

  document.getElementById("total-income").textContent  = formatMoney(getIncome());
  document.getElementById("total-expense").textContent = formatMoney(getExpense());
}

//  RENDER BUDGET


function renderBudget() {
  const spent   = getExpense();
  const fill    = document.getElementById("progress-fill");
  const warning = document.getElementById("budget-warning");

  document.getElementById("budget-spent").textContent = "Spent: " + formatMoney(spent);

  if (budget <= 0) {
    document.getElementById("budget-limit").textContent = "Limit: Not set";
    fill.style.width = "0%";
    fill.className = "";
    warning.classList.add("hidden");
    return;
  }

  document.getElementById("budget-limit").textContent = "Limit: " + formatMoney(budget);

  const pct = Math.min((spent / budget) * 100, 100);
  fill.style.width = pct + "%";
  fill.className = "";

  if (pct >= 100) {
    fill.classList.add("over");
  } else if (pct >= 75) {
    fill.classList.add("warn");
  }

  document.getElementById("budget-pct").textContent = Math.round(pct);

  if (pct >= 75) {
    warning.classList.remove("hidden");
  } else {
    warning.classList.add("hidden");
  }
}

//  RENDER TRANSACTION LIST (FR-3)


function getFiltered() {
  const search   = document.getElementById("search-input").value.toLowerCase();
  const dateFrom = document.getElementById("date-from").value;
  const dateTo   = document.getElementById("date-to").value;
  const result   = [];

  for (let i = 0; i < transactions.length; i++) {
    const tx = transactions[i];

    // Type filter
    if (currentFilter === "income"  && tx.amount < 0) continue;
    if (currentFilter === "expense" && tx.amount > 0) continue;

    // Search filter
    if (search) {
      const inDesc = tx.desc.toLowerCase().indexOf(search) !== -1;
      const inCat  = tx.category.toLowerCase().indexOf(search) !== -1;
      if (!inDesc && !inCat) continue;
    }

    // Date filter
    const txDate = tx.date.slice(0, 10);
    if (dateFrom && txDate < dateFrom) continue;
    if (dateTo   && txDate > dateTo)   continue;

    result.push(tx);
  }

  return result;
}

function renderList() {
  const list     = document.getElementById("tx-list");
  const emptyMsg = document.getElementById("empty-msg");
  const countEl  = document.getElementById("tx-count");
  const filtered = getFiltered();

  countEl.textContent = filtered.length + " record" + (filtered.length !== 1 ? "s" : "");
  list.innerHTML = "";

  if (filtered.length === 0) {
    emptyMsg.classList.remove("hidden");
    return;
  }

  emptyMsg.classList.add("hidden");

  for (let i = 0; i < filtered.length; i++) {
    const tx       = filtered[i];
    const isIncome = tx.amount > 0;

    const li = document.createElement("li");
    li.className = "tx-row " + (isIncome ? "income" : "expense");

    li.innerHTML =
      '<div class="tx-icon">' + getCatEmoji(tx.category) + '</div>' +
      '<div class="tx-info">' +
        '<div class="tx-desc">' + tx.desc + '</div>' +
        '<div class="tx-date">' + formatDate(tx.date) +
          '<span class="tx-cat">' + tx.category + '</span>' +
        '</div>' +
      '</div>' +
      '<div class="tx-amount">' + (isIncome ? "+" : "−") + " " + formatMoney(tx.amount) + '</div>' +
      '<div class="tx-btns">' +
        '<button class="edit-btn" data-id="' + tx.id + '" title="Edit">✏️</button>' +
        '<button class="del-btn"  data-id="' + tx.id + '" title="Delete">🗑️</button>' +
      '</div>';

    list.appendChild(li);
  }

  // Add listeners to edit and delete buttons
  const editBtns = document.querySelectorAll(".edit-btn");
  const delBtns  = document.querySelectorAll(".del-btn");

  for (let e = 0; e < editBtns.length; e++) {
    editBtns[e].addEventListener("click", function() {
      const id = Number(this.getAttribute("data-id"));
      openEdit(id);
    });
  }

  for (let d = 0; d < delBtns.length; d++) {
    delBtns[d].addEventListener("click", function() {
      const id = Number(this.getAttribute("data-id"));

      // Remove from array
      const newList = [];
      for (let i = 0; i < transactions.length; i++) {
        if (transactions[i].id !== id) newList.push(transactions[i]);
      }
      transactions = newList;

      saveAll();    // FR-5
      renderAll();
      showToast("Transaction deleted");
    });
  }
}

//  RENDER ALL


function renderAll() {
  renderBalance();  // FR-2
  renderList();     // FR-3
  renderBudget();
  drawChart();
}

//  CHARTS (Pure Canvas — no library)

function drawChart() {
  const canvas = document.getElementById("my-chart");
  const msg    = document.getElementById("chart-msg");
  const ctx    = canvas.getContext("2d");
  const dark   = isDark();

  canvas.width  = canvas.offsetWidth  * window.devicePixelRatio;
  canvas.height = canvas.offsetHeight * window.devicePixelRatio;
  ctx.scale(window.devicePixelRatio, window.devicePixelRatio);

  const W = canvas.offsetWidth;
  const H = canvas.offsetHeight;
  ctx.clearRect(0, 0, W, H);

  if (transactions.length === 0) {
    msg.classList.remove("hidden");
    return;
  }

  msg.classList.add("hidden");

  if (currentChart === "bar")  drawBar(ctx, W, H, dark);
  if (currentChart === "pie")  drawPie(ctx, W, H, dark);
  if (currentChart === "line") drawLine(ctx, W, H, dark);
}

function drawBar(ctx, W, H, dark) {
  const months = {};
  for (let i = 0; i < transactions.length; i++) {
    const key = transactions[i].date.slice(0, 7);
    if (!months[key]) months[key] = { income: 0, expense: 0 };
    if (transactions[i].amount > 0) months[key].income  += transactions[i].amount;
    else                             months[key].expense += Math.abs(transactions[i].amount);
  }

  const keys     = Object.keys(months).sort();
  const labels   = [];
  const incomes  = [];
  const expenses = [];
  let maxVal     = 1;

  for (let k = 0; k < keys.length; k++) {
    const parts = keys[k].split("-");
    const label = new Date(parts[0], parts[1]-1).toLocaleString("default", { month: "short", year: "2-digit" });
    labels.push(label);
    incomes.push(months[keys[k]].income);
    expenses.push(months[keys[k]].expense);
    if (months[keys[k]].income  > maxVal) maxVal = months[keys[k]].income;
    if (months[keys[k]].expense > maxVal) maxVal = months[keys[k]].expense;
  }

  const pL = 50, pR = 10, pT = 15, pB = 35;
  const cW = W - pL - pR;
  const cH = H - pT - pB;
  const gW = cW / keys.length;
  const bW = Math.min(gW * 0.3, 24);

  const gridColor = dark ? "#333" : "#eee";
  const lblColor  = dark ? "#777" : "#aaa";

  for (let g = 0; g <= 4; g++) {
    const y = pT + cH - (cH * g / 4);
    ctx.strokeStyle = gridColor;
    ctx.lineWidth   = 1;
    ctx.beginPath(); ctx.moveTo(pL, y); ctx.lineTo(pL + cW, y); ctx.stroke();
    ctx.fillStyle = lblColor;
    ctx.font = "10px Arial";
    ctx.textAlign = "right";
    const v = Math.round(maxVal * g / 4);
    ctx.fillText(v >= 1000 ? (v/1000).toFixed(1)+"K" : v, pL - 5, y + 4);
  }

  for (let b = 0; b < keys.length; b++) {
    const cx   = pL + b * gW + gW / 2;
    const incH = (incomes[b]  / maxVal) * cH;
    const expH = (expenses[b] / maxVal) * cH;

    ctx.fillStyle = "#4caf50";
    ctx.fillRect(cx - bW - 2, pT + cH - incH, bW, incH);
    ctx.fillStyle = "#f44336";
    ctx.fillRect(cx + 2, pT + cH - expH, bW, expH);

    ctx.fillStyle = lblColor;
    ctx.font = "10px Arial";
    ctx.textAlign = "center";
    ctx.fillText(labels[b], cx, H - pB + 14);
  }

  ctx.fillStyle = "#4caf50"; ctx.fillRect(W/2 - 80, H - 10, 10, 10);
  ctx.fillStyle = lblColor;  ctx.font = "11px Arial"; ctx.textAlign = "left";
  ctx.fillText("Income",  W/2 - 66, H - 2);
  ctx.fillStyle = "#f44336"; ctx.fillRect(W/2 + 10, H - 10, 10, 10);
  ctx.fillStyle = lblColor;
  ctx.fillText("Expense", W/2 + 24, H - 2);
}

function drawPie(ctx, W, H, dark) {
  const income  = getIncome();
  const expense = getExpense();
  const total   = income + expense;
  if (total === 0) return;

  const cx = W / 2;
  const cy = H / 2;
  const r  = Math.min(W, H) / 2 - 30;

  const incAngle = (income / total) * 2 * Math.PI;

  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, r, -Math.PI/2, -Math.PI/2 + incAngle);
  ctx.closePath();
  ctx.fillStyle = "#4caf50";
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, r, -Math.PI/2 + incAngle, -Math.PI/2 + 2*Math.PI);
  ctx.closePath();
  ctx.fillStyle = "#f44336";
  ctx.fill();

  ctx.strokeStyle = dark ? "#1e1e1e" : "white";
  ctx.lineWidth   = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.45, 0, 2 * Math.PI);
  ctx.fillStyle = dark ? "#1e1e1e" : "white";
  ctx.fill();

  ctx.fillStyle = dark ? "#ccc" : "#555";
  ctx.font = "bold 13px Arial";
  ctx.textAlign = "center";
  ctx.fillText(Math.round((income/total)*100)  + "% Income",  cx, cy - 5);
  ctx.fillText(Math.round((expense/total)*100) + "% Expense", cx, cy + 15);
}

function drawLine(ctx, W, H, dark) {
  if (transactions.length < 2) {
    ctx.fillStyle = dark ? "#555" : "#aaa";
    ctx.font = "13px Arial";
    ctx.textAlign = "center";
    ctx.fillText("Need at least 2 transactions", W/2, H/2);
    return;
  }

  const sorted   = transactions.slice().sort(function(a, b) {
    return new Date(a.date) - new Date(b.date);
  });

  const balances = [];
  let running    = 0;
  let maxAbs     = 1;

  for (let i = 0; i < sorted.length; i++) {
    running += sorted[i].amount;
    balances.push({ date: sorted[i].date.slice(0,10), bal: running });
    if (Math.abs(running) > maxAbs) maxAbs = Math.abs(running);
  }

  const pL = 55, pR = 10, pT = 15, pB = 30;
  const cW = W - pL - pR;
  const cH = H - pT - pB;
  const midY = pT + cH / 2;

  const gridColor = dark ? "#333" : "#eee";
  const lblColor  = dark ? "#777" : "#aaa";

  for (let g = -2; g <= 2; g++) {
    const y = midY - (cH/2) * (g/2);
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(pL, y); ctx.lineTo(pL + cW, y); ctx.stroke();
    ctx.fillStyle = lblColor;
    ctx.font = "10px Arial";
    ctx.textAlign = "right";
    const lv = Math.round(maxAbs * g / 2);
    ctx.fillText(Math.abs(lv) >= 1000 ? (lv/1000).toFixed(1)+"K" : lv, pL-5, y+4);
  }

  ctx.beginPath();
  ctx.strokeStyle = "#1a237e";
  ctx.lineWidth = 2.5;

  for (let p = 0; p < balances.length; p++) {
    const px = pL + (p / (balances.length - 1)) * cW;
    const py = midY - (balances[p].bal / maxAbs) * (cH / 2);
    if (p === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();

  for (let p = 0; p < balances.length; p++) {
    const px = pL + (p / (balances.length - 1)) * cW;
    const py = midY - (balances[p].bal / maxAbs) * (cH / 2);
    ctx.beginPath();
    ctx.arc(px, py, 4, 0, 2 * Math.PI);
    ctx.fillStyle   = balances[p].bal >= 0 ? "#4caf50" : "#f44336";
    ctx.strokeStyle = dark ? "#1e1e1e" : "white";
    ctx.lineWidth   = 2;
    ctx.fill(); ctx.stroke();
  }

  ctx.fillStyle = lblColor;
  ctx.font = "10px Arial";
  ctx.textAlign = "left";
  ctx.fillText(balances[0].date, pL, H - pB + 14);
  ctx.textAlign = "right";
  ctx.fillText(balances[balances.length-1].date, pL + cW, H - pB + 14);
}

//  EDIT TRANSACTION


function openEdit(id) {
  for (let i = 0; i < transactions.length; i++) {
    if (transactions[i].id === id) {
      editId = id;
      document.getElementById("edit-desc").value   = transactions[i].desc;
      document.getElementById("edit-amount").value = transactions[i].amount;
      document.getElementById("edit-cat").value    = transactions[i].category;
      document.getElementById("edit-popup").classList.add("open");
      break;
    }
  }
}

function closeEdit() {
  document.getElementById("edit-popup").classList.remove("open");
  editId = null;
}

//  ALL EVENT LISTENERS


// Dark mode toggle
document.getElementById("theme-btn").addEventListener("click", function() {
  document.body.classList.toggle("dark");
  if (document.body.classList.contains("dark")) {
    this.textContent = "☀️ Light Mode";
    localStorage.setItem("exp_theme", "dark");
  } else {
    this.textContent = "🌙 Dark Mode";
    localStorage.setItem("exp_theme", "light");
  }
  drawChart();
});

// FR-1: Add transaction
document.getElementById("add-btn").addEventListener("click", function() {
  const desc   = document.getElementById("desc-input").value;
  const amount = parseFloat(document.getElementById("amount-input").value);
  const cat    = document.getElementById("cat-input").value;

  if (!desc.trim()) {
    showFormMsg("Please enter a description.", "err");
    return;
  }
  if (isNaN(amount) || amount === 0) {
    showFormMsg("Please enter a valid non-zero amount.", "err");
    return;
  }

  const newTx = {
    id:       Date.now(),
    desc:     desc.trim(),
    amount:   amount,
    category: cat,
    date:     new Date().toISOString()
  };

  transactions.unshift(newTx);
  saveAll();    // FR-5
  renderAll();

  document.getElementById("desc-input").value   = "";
  document.getElementById("amount-input").value = "";
  document.getElementById("cat-input").value    = "General";

  const type = amount > 0 ? "Income" : "Expense";
  showFormMsg("✓ " + type + " added!", "ok");
  showToast(type + " added successfully");
});

// Enter key in description moves to amount
document.getElementById("desc-input").addEventListener("keydown", function(e) {
  if (e.key === "Enter") document.getElementById("amount-input").focus();
});

// Enter key in amount submits
document.getElementById("amount-input").addEventListener("keydown", function(e) {
  if (e.key === "Enter") document.getElementById("add-btn").click();
});

// Search
document.getElementById("search-input").addEventListener("input", function() {
  renderList();
});

// Date filter
document.getElementById("date-from").addEventListener("change", function() { renderList(); });
document.getElementById("date-to").addEventListener("change",   function() { renderList(); });

// Clear dates
document.getElementById("clear-dates-btn").addEventListener("click", function() {
  document.getElementById("date-from").value = "";
  document.getElementById("date-to").value   = "";
  renderList();
});

// Type filter tabs
document.getElementById("tab-all").addEventListener("click", function() {
  currentFilter = "all";
  document.getElementById("tab-all").classList.add("active");
  document.getElementById("tab-income").classList.remove("active");
  document.getElementById("tab-expense").classList.remove("active");
  renderList();
});

document.getElementById("tab-income").addEventListener("click", function() {
  currentFilter = "income";
  document.getElementById("tab-income").classList.add("active");
  document.getElementById("tab-all").classList.remove("active");
  document.getElementById("tab-expense").classList.remove("active");
  renderList();
});

document.getElementById("tab-expense").addEventListener("click", function() {
  currentFilter = "expense";
  document.getElementById("tab-expense").classList.add("active");
  document.getElementById("tab-all").classList.remove("active");
  document.getElementById("tab-income").classList.remove("active");
  renderList();
});

// Chart tabs
document.getElementById("btn-bar").addEventListener("click", function() {
  currentChart = "bar";
  document.getElementById("btn-bar").classList.add("active");
  document.getElementById("btn-pie").classList.remove("active");
  document.getElementById("btn-line").classList.remove("active");
  drawChart();
});

document.getElementById("btn-pie").addEventListener("click", function() {
  currentChart = "pie";
  document.getElementById("btn-pie").classList.add("active");
  document.getElementById("btn-bar").classList.remove("active");
  document.getElementById("btn-line").classList.remove("active");
  drawChart();
});

document.getElementById("btn-line").addEventListener("click", function() {
  currentChart = "line";
  document.getElementById("btn-line").classList.add("active");
  document.getElementById("btn-bar").classList.remove("active");
  document.getElementById("btn-pie").classList.remove("active");
  drawChart();
});

// Budget toggle form
document.getElementById("edit-budget-btn").addEventListener("click", function() {
  const form = document.getElementById("budget-form");
  if (form.classList.contains("hidden")) {
    form.classList.remove("hidden");
    if (budget > 0) document.getElementById("budget-input").value = budget;
  } else {
    form.classList.add("hidden");
  }
});

// Budget save
document.getElementById("save-budget-btn").addEventListener("click", function() {
  const val = parseFloat(document.getElementById("budget-input").value);
  if (isNaN(val) || val <= 0) {
    showToast("Please enter a valid budget amount");
    return;
  }
  budget = val;
  saveAll();
  document.getElementById("budget-form").classList.add("hidden");
  document.getElementById("budget-input").value = "";
  renderBudget();
  showToast("Budget saved: " + formatMoney(budget));
});

// Edit popup: save
document.getElementById("save-edit-btn").addEventListener("click", function() {
  if (editId === null) return;

  const desc   = document.getElementById("edit-desc").value;
  const amount = parseFloat(document.getElementById("edit-amount").value);
  const cat    = document.getElementById("edit-cat").value;

  if (!desc.trim()) { showToast("Description cannot be empty"); return; }
  if (isNaN(amount) || amount === 0) { showToast("Enter a valid non-zero amount"); return; }

  for (let i = 0; i < transactions.length; i++) {
    if (transactions[i].id === editId) {
      transactions[i].desc     = desc.trim();
      transactions[i].amount   = amount;
      transactions[i].category = cat;
      break;
    }
  }

  saveAll();
  closeEdit();
  renderAll();
  showToast("Transaction updated ✓");
});

// Edit popup: cancel
document.getElementById("cancel-edit-btn").addEventListener("click", function() {
  closeEdit();
});

// Close popup when clicking the dark background
document.getElementById("edit-popup").addEventListener("click", function(e) {
  if (e.target === this) closeEdit();
});

// Escape key closes popup
document.addEventListener("keydown", function(e) {
  if (e.key === "Escape") closeEdit();
});

// Redraw chart on resize
window.addEventListener("resize", function() {
  drawChart();
});

// Show today's date
const today  = new Date();
const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const days   = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const dateEl = document.getElementById("header-date");
if (dateEl) {
  dateEl.textContent = days[today.getDay()] + ", " + today.getDate() + " " + months[today.getMonth()] + " " + today.getFullYear();
}

//  START: draw everything on page load

renderAll();