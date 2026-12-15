// The interface. Everything here works the same with MySQL and in the demo.

// ---------------------------------------------------------------- definitions
// columns: shown in tables. form: [name, type, choices or related table, role]
const schema = {
  USER: {
    pk: "user_id",
    columns: ["user_id", "username", "role"],
    form: [
      ["user_id", "id"],
      ["username", "text"],
      ["password", "password"],
      ["role", "select", ["Admin", "Analyst"]],
      ["admin_level", "select", ["Standard", "Senior"], "Admin"],
      ["department", "text", null, "Analyst"],
    ],
  },
  ADMIN: { pk: "user_id", columns: ["user_id", "admin_level"] },
  ANALYST: { pk: "user_id", columns: ["user_id", "department"] },
  ACCOUNT: {
    pk: "account_id",
    columns: ["account_id", "account_number", "account_holder_name", "location"],
    form: [
      ["account_id", "id"],
      ["account_number", "text"],
      ["account_holder_name", "text"],
      ["location", "text"],
    ],
  },
  TRANSACTION: {
    pk: "transaction_id",
    columns: [
      "transaction_id",
      "user_id",
      "account_id",
      "amount",
      "transaction_date",
      "transaction_type",
      "location",
      "transaction_datetime",
    ],
    form: [
      ["transaction_id", "id"],
      ["account_id", "ref", "ACCOUNT"],
      ["amount", "amount"],
      ["transaction_date", "date"],
      ["transaction_type", "select", ["Payment", "Transfer"]],
      ["location", "text"],
    ],
  },
  FRAUD_RULE: {
    pk: "rule_id",
    columns: ["rule_id", "rule_name", "description", "threshold_value", "is_active"],
    form: [
      ["rule_id", "id"],
      ["rule_name", "text"],
      ["description", "text"],
      ["threshold_value", "number"],
      ["is_active", "bool"],
    ],
  },
  DETECTION_RESULT: {
    pk: "detection_id",
    columns: ["detection_id", "transaction_id", "rule_id", "detection_date", "result", "remarks"],
    form: [
      ["detection_id", "id"],
      ["transaction_id", "id"],
      ["rule_id", "ref", "FRAUD_RULE"],
      ["detection_date", "date"],
      ["result", "select", ["Potentially Fraudulent", "Potentially Suspicious"]],
      ["remarks", "text"],
    ],
  },
  FRAUD_ALERT: {
    pk: "alert_id",
    columns: ["alert_id", "detection_id", "alert_message", "alert_status", "created_at"],
    form: [
      ["alert_id", "id"],
      ["detection_id", "id"],
      ["alert_message", "text"],
      ["alert_status", "select", ["Unread", "Read"]],
      ["created_at", "datetime"],
    ],
  },
};
const optionalFields = ["threshold_value", "remarks"];
// Admins may change everything. Analysts may only do this:
const analystRights = {
  TRANSACTION: ["add"],
  DETECTION_RESULT: ["add", "edit"],
  FRAUD_ALERT: ["add", "edit"],
};
// How an ID is shown in another table, for example "PK001001 (101)".
const labels = {
  user_id: ["USER", (u) => u.username],
  account_id: ["ACCOUNT", (a) => a.account_number],
  rule_id: ["FRAUD_RULE", (r) => r.rule_name],
};
const pillColors = {
  Active: "green",
  Read: "green",
  Unread: "amber",
  "Potentially Fraudulent": "red",
  "Potentially Suspicious": "amber",
};
const pages = {
  dashboard: ["Overview", renderDashboard],
  transactions: ["Transactions", () => renderTable("TRANSACTION", "tableTransactions")],
  alerts: ["Fraud Alerts", () => renderTable("FRAUD_ALERT", "tableAlerts")],
  detections: ["Detection Results", () => renderTable("DETECTION_RESULT", "tableDetections")],
  accounts: ["Accounts", () => renderTable("ACCOUNT", "tableAccounts")],
  rules: ["Fraud Rules", () => renderTable("FRAUD_RULE", "tableRules")],
  users: [
    "Users & Roles",
    () => {
      renderTable("USER", "tableUsers");
      renderTable("ADMIN", "tableAdmins");
      renderTable("ANALYST", "tableAnalysts");
    },
  ],
  database: ["Database Explorer", renderDatabase],
  sql: ["SQL Operations", renderQueries],
};
const queries = [
  ["All transactions", "SELECT * FROM `TRANSACTION`;", "all"],
  ["High-value transactions", "SELECT * FROM `TRANSACTION` WHERE amount > 100000;", "high"],
  [
    "Transactions in Dubai or Unknown",
    "SELECT * FROM `TRANSACTION` WHERE location IN ('Dubai', 'Unknown');",
    "locations",
  ],
  ["Transactions sorted by amount", "SELECT * FROM `TRANSACTION` ORDER BY amount DESC;", "sort"],
  ["Distinct transaction locations", "SELECT DISTINCT location FROM `TRANSACTION`;", "distinct"],
  [
    "Transaction totals",
    "SELECT COUNT(*) AS total_transactions, SUM(amount) AS total_amount, AVG(amount) AS average_amount FROM `TRANSACTION`;",
    "aggregate",
  ],
  [
    "Transactions grouped by location",
    "SELECT location, COUNT(*) AS transaction_count FROM `TRANSACTION` GROUP BY location HAVING COUNT(*) > 1;",
    "group",
  ],
  [
    "Fraudulent detections (JOIN)",
    "SELECT t.transaction_id, t.amount, t.location, d.result, d.remarks FROM `TRANSACTION` t JOIN DETECTION_RESULT d ON t.transaction_id=d.transaction_id WHERE d.result LIKE '%Fraudulent%';",
    "join",
  ],
  [
    "Account + transaction details",
    "SELECT t.transaction_id, a.account_number, a.account_holder_name, t.amount, t.location FROM `TRANSACTION` t JOIN ACCOUNT a ON t.account_id=a.account_id;",
    "accountjoin",
  ],
  [
    "Alerts with detection details",
    "SELECT d.detection_id, d.transaction_id, d.result, f.alert_message, f.alert_status FROM DETECTION_RESULT d JOIN FRAUD_ALERT f ON d.detection_id=f.detection_id;",
    "alertjoin",
  ],
  [
    "Transactions above average",
    "SELECT transaction_id, amount, location FROM `TRANSACTION` WHERE amount > (SELECT AVG(amount) FROM `TRANSACTION`);",
    "subquery",
  ],
  ["Active fraud rules", "SELECT * FROM FRAUD_RULE WHERE is_active = TRUE;", "active"],
  ["Unknown location check", "SELECT * FROM `TRANSACTION` WHERE location = 'Unknown';", "unknown"],
  [
    "Transaction count by user",
    "SELECT user_id, COUNT(*) AS total_transactions FROM `TRANSACTION` GROUP BY user_id;",
    "byuser",
  ],
  [
    "Record count across all tables",
    "SELECT 'USER' AS table_name, COUNT(*) AS total_records FROM `USER` UNION ALL SELECT 'ADMIN', COUNT(*) FROM ADMIN UNION ALL SELECT 'ANALYST', COUNT(*) FROM ANALYST UNION ALL SELECT 'ACCOUNT', COUNT(*) FROM ACCOUNT UNION ALL SELECT 'TRANSACTION', COUNT(*) FROM `TRANSACTION` UNION ALL SELECT 'FRAUD_RULE', COUNT(*) FROM FRAUD_RULE UNION ALL SELECT 'DETECTION_RESULT', COUNT(*) FROM DETECTION_RESULT UNION ALL SELECT 'FRAUD_ALERT', COUNT(*) FROM FRAUD_ALERT;",
    "counts",
  ],
];
// backend is mysqlBackend (mysql.js) or demoBackend (demo.js); index.html chooses.
let backend = null,
  db = {},
  me = null,
  currentPage = "dashboard",
  currentTable = "TRANSACTION",
  currentQuery = null,
  toastTimer;

// -------------------------------------------------------------------- helpers
const $ = (id) => document.getElementById(id);
function esc(v) {
  return String(v ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
}
function money(v) {
  return "PKR " + Number(v || 0).toLocaleString("en-PK", { maximumFractionDigits: 2 });
}
function timestamp() {
  const d = new Date(),
    p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}
function find(table, id) {
  return db[table].find((r) => Number(r[schema[table].pk]) === Number(id));
}
function nextId(table) {
  return Math.max(0, ...db[table].map((r) => Number(r[schema[table].pk]))) + 1;
}
function detectionsOf(id) {
  return db.DETECTION_RESULT.filter((d) => Number(d.transaction_id) === Number(id));
}
function can(table, action) {
  return !!schema[table].form && (me.role === "Admin" || (analystRights[table] || []).includes(action));
}
function pill(text) {
  return `<span class="pill ${pillColors[text] || ""}">${esc(text)}</span>`;
}
function toast(text, isError = false) {
  clearTimeout(toastTimer);
  $("toastRoot").innerHTML = `<div class="toast${isError ? " error" : ""}">${esc(text)}</div>`;
  toastTimer = setTimeout(() => ($("toastRoot").innerHTML = ""), isError ? 6000 : 2600);
}
// Runs a task and shows its error message, if any. Returns true on success.
async function attempt(task) {
  $("toastRoot").innerHTML = "";
  try {
    await task();
    return true;
  } catch (e) {
    console.error(e);
    toast(e.message || String(e), true);
    return false;
  }
}
function compareValues(a, b) {
  if (a == null || b == null) return (a != null) - (b != null);
  const x = Number(a),
    y = Number(b);
  return Number.isNaN(x) || Number.isNaN(y) ? String(a).localeCompare(String(b)) : x - y;
}

// ----------------------------------------------------------------- navigation
function navigate(page) {
  currentPage = page;
  document.querySelectorAll(".page").forEach((p) => p.classList.toggle("hidden", p.id !== page));
  document
    .querySelectorAll(".nav button")
    .forEach((b) => b.classList.toggle("active", b.dataset.page === page));
  $("crumb").textContent = pages[page][0];
  document
    .querySelectorAll("[data-add]")
    .forEach((b) => b.classList.toggle("hidden", !can(b.dataset.add, "add")));
  document.querySelectorAll("[data-admin]").forEach((b) => b.classList.toggle("hidden", me.role !== "Admin"));
  pages[page][1]();
}
async function reload() {
  db = await backend.load();
  backend.afterLoad?.();
  navigate(currentPage);
}
document
  .querySelectorAll(".nav button")
  .forEach((b) => b.addEventListener("click", () => navigate(b.dataset.page)));

// ------------------------------------------------------------------ dashboard
function renderDashboard() {
  const flagged = db.DETECTION_RESULT.filter((d) => d.result === "Potentially Fraudulent"),
    unread = db.FRAUD_ALERT.filter((a) => a.alert_status === "Unread");
  const total = db.TRANSACTION.reduce((s, t) => s + Number(t.amount), 0);
  const stats = [
    ["Total transactions", db.TRANSACTION.length, "Across all accounts", "⇄"],
    ["Flagged detections", flagged.length, "Potentially fraudulent", "⚑"],
    ["Unread alerts", unread.length, "Awaiting review", "◉"],
    ["Transaction value", money(total), "Combined transaction amount", "₨"],
  ];
  $("stats").innerHTML = stats
    .map(
      (s) =>
        `<div class="stat"><div class="stat-top"><span>${s[0]}</span><span class="stat-icon">${s[3]}</span></div><strong>${s[1]}</strong><div class="sub">${s[2]}</div></div>`,
    )
    .join("");
  // Newest first, each transaction once, with its most serious result.
  const newest = db.DETECTION_RESULT.slice().sort(
    (a, b) => compareValues(b.detection_date, a.detection_date) || b.detection_id - a.detection_id,
  );
  const ids = [...new Set(newest.map((d) => Number(d.transaction_id)))].slice(0, 5);
  $("recentFlags").innerHTML =
    ids
      .map((id) => {
        const t = find("TRANSACTION", id) || {},
          results = detectionsOf(id).map((d) => d.result);
        return `<tr><td><button class="linkbtn" onclick="viewTransaction(${id})">#${id}</button></td><td>${money(t.amount)}</td><td>${esc(t.location)}</td><td>${pill(results.includes("Potentially Fraudulent") ? "Potentially Fraudulent" : results[0])}</td></tr>`;
      })
      .join("") || '<tr><td colspan="4" class="empty">No flagged records</td></tr>';
  const counts = new Map();
  db.TRANSACTION.forEach((t) => counts.set(t.location, (counts.get(t.location) || 0) + 1));
  const max = Math.max(1, ...counts.values());
  $("locationBars").innerHTML =
    [...counts]
      .sort((a, b) => b[1] - a[1])
      .map(
        ([l, n]) =>
          `<div class="barrow"><span>${esc(l)}</span><div class="bar"><i style="width:${(n / max) * 100}%"></i></div><b>${n}</b></div>`,
      )
      .join("") || '<div class="empty">No transactions</div>';
  $("latestAlerts").innerHTML =
    db.FRAUD_ALERT.slice()
      .sort((a, b) => compareValues(b.created_at, a.created_at) || b.alert_id - a.alert_id)
      .slice(0, 5)
      .map(
        (a) =>
          `<tr><td>#${Number(a.alert_id)}</td><td>${esc(a.alert_message)}</td><td>${esc(a.created_at)}</td><td>${pill(a.alert_status)}</td></tr>`,
      )
      .join("") || '<tr><td colspan="4" class="empty">No alerts</td></tr>';
}

// --------------------------------------------------------------------- tables
function cellText(table, r, c) {
  const v = r[c];
  if (v == null || v === "") return "—";
  if (labels[c] && labels[c][0] !== table) {
    const row = find(labels[c][0], v);
    return row ? `${labels[c][1](row)} (${v})` : String(v);
  }
  if (c === "amount") return money(v);
  if (c === "threshold_value") return Number(r.rule_id) === 2 ? `${Number(v)} transactions` : money(v);
  if (c === "is_active") return Number(v) ? "Active" : "Inactive";
  return c === "transaction_datetime" ? String(v).slice(0, 19) : String(v);
}
// Tables about a transaction always have a View button.
function hasActions(table) {
  return ["TRANSACTION", "DETECTION_RESULT", "FRAUD_ALERT"].includes(table) || can(table, "edit");
}
function rowHTML(table, r) {
  const id = Number(r[schema[table].pk]),
    buttons = [];
  const transaction =
    table === "TRANSACTION"
      ? id
      : table === "DETECTION_RESULT"
        ? r.transaction_id
        : table === "FRAUD_ALERT"
          ? find("DETECTION_RESULT", r.detection_id)?.transaction_id
          : null;
  const flags = table === "TRANSACTION" ? detectionsOf(id).length : 0;
  if (transaction)
    buttons.push(
      `<button onclick="viewTransaction(${Number(transaction)})">View${flags ? ` · ${flags} flag${flags > 1 ? "s" : ""}` : ""}</button>`,
    );
  if (table === "FRAUD_ALERT" && r.alert_status === "Unread" && can(table, "edit"))
    buttons.push(`<button onclick="markRead(${id})">Mark read</button>`);
  if (can(table, "edit")) buttons.push(`<button onclick="openForm('${table}',${id})">Edit</button>`);
  if (can(table, "delete"))
    buttons.push(`<button class="danger" onclick="deleteRecord('${table}',${id})">Delete</button>`);
  const cells = schema[table].columns
    .map((c) => {
      const t = cellText(table, r, c);
      return `<td>${["is_active", "alert_status", "result"].includes(c) ? pill(t) : esc(t)}</td>`;
    })
    .join("");
  return `<tr>${cells}${hasActions(table) ? `<td><div class="actions">${buttons.join("")}</div></td>` : ""}</tr>`;
}
function renderTable(table, target) {
  const { pk, columns } = schema[table],
    old = $("filter_" + target),
    keep = old && old.dataset.table === table;
  const query = keep ? old.value : "",
    sort = keep ? $("sort_" + target).value : "";
  $(target).innerHTML =
    `<div class="panel"><div class="tabletitle">${table}</div><div class="toolbar"><input class="field" id="filter_${target}" data-table="${table}" value="${esc(query)}" aria-label="Search ${table}" placeholder="Search any ${table} field..." oninput="applyView('${table}','${target}')"><select class="field select" id="sort_${target}" aria-label="Sort ${table}" onchange="applyView('${table}','${target}')"><option value="">Sort by...</option>${columns.map((c) => `<option ${c === sort ? "selected" : ""}>${c}</option>`).join("")}</select><span class="muted small" id="count_${target}"></span></div><div class="tablewrap"><table><thead><tr>${columns.map((c) => `<th>${c}</th>`).join("")}${hasActions(table) ? "<th>Actions</th>" : ""}</tr></thead><tbody id="body_${target}"></tbody></table></div><div class="footer-note">Primary key: ${pk}. ${backend.note}</div></div>`;
  applyView(table, target);
}
// Applies the search text and the sort order together.
function applyView(table, target) {
  const { columns } = schema[table],
    query = $("filter_" + target)
      .value.trim()
      .toLowerCase(),
    sort = $("sort_" + target).value;
  const rows = db[table].filter((r) =>
    columns.some((c) => `${r[c] ?? ""}\n${cellText(table, r, c)}`.toLowerCase().includes(query)),
  );
  if (sort) rows.sort((a, b) => compareValues(a[sort], b[sort]));
  $("body_" + target).innerHTML =
    rows.map((r) => rowHTML(table, r)).join("") ||
    `<tr><td colspan="${columns.length + 1}" class="empty">No ${query ? "matching " : ""}records</td></tr>`;
  $("count_" + target).textContent = query
    ? `${rows.length} of ${db[table].length} records`
    : `${rows.length} records`;
}
function renderDatabase() {
  $("tableCards").innerHTML = Object.keys(schema)
    .map(
      (t) =>
        `<button class="querybtn" onclick="currentTable='${t}';renderTable('${t}','genericTable')"><b>${t}</b><span>${db[t].length} records · PK ${schema[t].pk}</span></button>`,
    )
    .join("");
  renderTable(currentTable, "genericTable");
}

// ------------------------------------------------------------ dialogs and forms
function openModal(title, html, wide = false) {
  $("modalRoot").innerHTML =
    `<div class="modalback" onclick="if(event.target===this)closeModal()"><div class="modal${wide ? " wide" : ""}" role="dialog" aria-modal="true" aria-labelledby="modalTitle"><div class="modalhead"><h2 id="modalTitle">${esc(title)}</h2><button class="ghost" aria-label="Close" onclick="closeModal()">✕</button></div>${html}</div></div>`;
}
function closeModal() {
  $("modalRoot").innerHTML = "";
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeModal();
});

// A transaction together with its detection results and alerts.
function viewTransaction(id) {
  const t = find("TRANSACTION", id);
  if (!t) {
    toast("Transaction not found", true);
    return;
  }
  const holder = find("ACCOUNT", t.account_id)?.account_holder_name;
  const details = [
    ["Account", cellText("TRANSACTION", t, "account_id")],
    ["Account holder", holder],
    ["Amount", money(t.amount)],
    ["Type", t.transaction_type],
    ["Date", t.transaction_date],
    ["Location", t.location],
    ["Entered by", cellText("TRANSACTION", t, "user_id")],
  ];
  const rows = detectionsOf(id)
    .map((d) => {
      const a = db.FRAUD_ALERT.find((x) => Number(x.detection_id) === Number(d.detection_id));
      const read =
        a && a.alert_status === "Unread" && can("FRAUD_ALERT", "edit")
          ? ` <button onclick="markRead(${Number(a.alert_id)},${id})">Mark read</button>`
          : "";
      return `<tr><td>${esc(cellText("DETECTION_RESULT", d, "rule_id"))}</td><td>${pill(d.result)}</td><td>${esc(cellText("DETECTION_RESULT", d, "remarks"))}</td><td>${a ? esc(a.alert_message) : "—"}</td><td><div class="actions">${a ? pill(a.alert_status) : "—"}${read}</div></td></tr>`;
    })
    .join("");
  openModal(
    `Transaction #${id}`,
    `<dl class="details">${details.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v ?? "—")}</dd></div>`).join("")}</dl>${rows ? `<div class="tablewrap"><table><thead><tr><th>Rule</th><th>Result</th><th>Remarks</th><th>Alert</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<div class="notice">No fraud rule flagged this transaction.</div>'}<div class="modalfoot"><button onclick="closeModal()">Close</button></div>`,
    true,
  );
}
async function markRead(id, transaction) {
  if (
    await attempt(async () => {
      await backend.save("FRAUD_ALERT", { alert_id: id, alert_status: "Read" }, false);
      await reload();
    })
  ) {
    toast("Alert marked as read");
    if (transaction) viewTransaction(transaction);
  }
}
function inputHTML(name, type, extra, value, required) {
  const attrs = `class="field" id="form_${name}" name="${name}"`;
  if (type === "select" || type === "ref" || type === "bool") {
    let options;
    if (type === "ref")
      options = db[extra].map((r) => [
        String(r[schema[extra].pk]),
        extra === "ACCOUNT"
          ? `${r.account_number} — ${r.account_holder_name}`
          : `${r.rule_id} — ${r.rule_name}`,
      ]);
    else if (type === "bool")
      options = [
        ["true", "Active"],
        ["false", "Inactive"],
      ];
    else options = extra.map((o) => [o, o]);
    const selected = type === "bool" ? String(value === "" || Number(value) === 1) : String(value);
    // Keep a stored value that is not one of the choices instead of silently replacing it.
    if (selected && !options.some((o) => o[0] === selected)) options.unshift([selected, selected]);
    return `<select ${attrs} required>${options.map(([v, text]) => `<option value="${esc(v)}" ${v === selected ? "selected" : ""}>${esc(text)}</option>`).join("")}</select>`;
  }
  const kinds = {
    id: 'type="number" min="1" step="1"',
    amount: 'type="number" min="0.01" max="9999999999.99" step="0.01"',
    number: 'type="number" min="0" max="9999999999.99" step="0.01"',
    date: 'type="date"',
    datetime: 'type="datetime-local" step="1"',
    password: 'type="password" minlength="8" autocomplete="new-password"',
    text: 'type="text"',
  };
  return `<input ${attrs} ${kinds[type]} value="${esc(type === "datetime" ? String(value).replace(" ", "T") : value)}" ${required ? "required" : ""}>`;
}
function openForm(table, id = null) {
  const { pk, form } = schema[table],
    isNew = id === null,
    now = timestamp(),
    today = now.slice(0, 10);
  const values = isNew
    ? { [pk]: nextId(table), transaction_date: today, detection_date: today, created_at: now }
    : { ...find(table, id) };
  if (table === "USER" && !isNew) {
    values.admin_level = find("ADMIN", id)?.admin_level;
    values.department = find("ANALYST", id)?.department;
  }
  const fields = form.filter((f) => f[1] !== "password" || backend.passwords);
  const html = fields
    .map(([name, type, extra, role]) => {
      const optional = optionalFields.includes(name) || (type === "password" && !isNew);
      const note =
        name === pk
          ? " • primary key"
          : type === "password" && !isNew
            ? " • leave blank to keep"
            : optional
              ? " • optional"
              : "";
      return `<div class="formfield" ${role ? `data-role="${role}"` : ""}><label for="form_${name}">${name}${note}</label>${inputHTML(name, type, extra, values[name] ?? "", !optional)}</div>`;
    })
    .join("");
  openModal(
    `${isNew ? "Insert" : "Update"} ${table} record`,
    `<form id="recordForm"><div class="formgrid">${html}</div><div class="modalfoot"><button type="button" onclick="closeModal()">Cancel</button><button class="primary" type="submit">${isNew ? "Insert record" : "Save changes"}</button></div></form>`,
  );
  const f = $("recordForm");
  if (!isNew) f.elements[pk].readOnly = true;
  if (table === "USER") {
    // Show admin_level for an Admin and department for an Analyst.
    const sync = () =>
      f.querySelectorAll("[data-role]").forEach((d) => {
        const on = d.dataset.role === f.elements.role.value;
        d.classList.toggle("hidden", !on);
        d.querySelector(".field").disabled = !on;
      });
    f.elements.role.addEventListener("change", sync);
    sync();
  }
  f.elements[isNew ? 0 : 1].focus();
  f.onsubmit = (e) => {
    e.preventDefault();
    saveForm(table, fields, f, isNew);
  };
}
function readForm(fields, f) {
  const data = {};
  for (const [name, type] of fields) {
    const input = f.elements[name];
    if (input.disabled) continue;
    const v = type === "password" ? input.value : input.value.trim();
    if (type === "password" && v === "") continue;
    if (v === "") {
      if (!optionalFields.includes(name)) throw new Error(`${name} cannot be blank`);
      data[name] = null;
    } else if (["id", "ref", "amount", "number"].includes(type)) data[name] = Number(v);
    else if (type === "bool") data[name] = v === "true";
    else data[name] = type === "datetime" ? v.replace("T", " ") + (v.length === 16 ? ":00" : "") : v;
  }
  return data;
}
async function saveForm(table, fields, f, isNew) {
  const button = f.querySelector("[type=submit]");
  let data;
  button.disabled = true;
  const saved = await attempt(async () => {
    data = readForm(fields, f);
    await backend.save(table, data, isNew);
    closeModal();
    await reload();
  });
  button.disabled = false;
  if (!saved) return;
  const flags = table === "TRANSACTION" ? detectionsOf(data.transaction_id).length : 0;
  toast(
    flags
      ? `Saved. ${flags} fraud rule${flags > 1 ? "s" : ""} flagged this transaction.`
      : isNew
        ? "Record inserted"
        : "Record updated",
    flags > 0,
  );
  if (flags) viewTransaction(data.transaction_id);
}
async function deleteRecord(table, id) {
  if (!confirm(`Delete ${table} record ${id}?`)) return;
  if (
    await attempt(async () => {
      await backend.remove(table, id);
      await reload();
    })
  )
    toast("Record deleted");
}
async function resetData() {
  if (!confirm("Delete all current records and restore the original sample records? This cannot be undone."))
    return;
  if (
    await attempt(async () => {
      await backend.reset();
      await backend.start();
    })
  )
    toast("Sample data restored");
}

// ---------------------------------------------------------------- SQL library
function renderQueries() {
  $("queryLibrary").innerHTML = queries
    .map(
      (q, i) =>
        `<button class="querybtn" onclick="selectQuery(${i})"><b>${esc(q[0])}</b><span>Click to load SQL statement</span></button>`,
    )
    .join("");
  selectQuery(0);
}
function selectQuery(i) {
  currentQuery = queries[i];
  $("queryText").textContent = currentQuery[1];
  $("queryResult").innerHTML = "";
}
async function copyQuery() {
  await attempt(async () => {
    if (!navigator.clipboard) throw new Error("The clipboard is not available here");
    await navigator.clipboard.writeText(currentQuery[1]);
    toast("SQL copied");
  });
}
async function runSelectedQuery() {
  await attempt(async () => {
    const rows = await backend.query(currentQuery[2]);
    if (!rows.length) {
      $("queryResult").innerHTML = '<div class="empty">Query returned 0 rows.</div>';
      return;
    }
    const cols = Object.keys(rows[0]);
    $("queryResult").innerHTML =
      `<div class="tabletitle" style="margin:14px 0 8px">Result set · ${rows.length} row(s)</div><div class="tablewrap"><table><thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${cols.map((c) => `<td>${esc(r[c])}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  });
}
