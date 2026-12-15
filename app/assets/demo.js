// The demo backend: keeps the data in this browser, so it needs no server.
// Makes the same checks as the database: keys, unique values and fraud rules.

const sampleData = {
  USER: [
    { user_id: 1, username: "admin_ali", password_hash: "hash_admin_01", role: "Admin" },
    { user_id: 2, username: "admin_sara", password_hash: "hash_admin_02", role: "Admin" },
    { user_id: 3, username: "admin_usman", password_hash: "hash_admin_03", role: "Admin" },
    { user_id: 4, username: "admin_hina", password_hash: "hash_admin_04", role: "Admin" },
    { user_id: 5, username: "admin_ahmed", password_hash: "hash_admin_05", role: "Admin" },
    { user_id: 6, username: "analyst_ali", password_hash: "hash_analyst_01", role: "Analyst" },
    { user_id: 7, username: "analyst_sara", password_hash: "hash_analyst_02", role: "Analyst" },
    { user_id: 8, username: "analyst_hamza", password_hash: "hash_analyst_03", role: "Analyst" },
    { user_id: 9, username: "analyst_zara", password_hash: "hash_analyst_04", role: "Analyst" },
    { user_id: 10, username: "analyst_usman", password_hash: "hash_analyst_05", role: "Analyst" },
  ],
  ADMIN: [
    { user_id: 1, admin_level: "Senior" },
    { user_id: 2, admin_level: "Senior" },
    { user_id: 3, admin_level: "Standard" },
    { user_id: 4, admin_level: "Standard" },
    { user_id: 5, admin_level: "Standard" },
  ],
  ANALYST: [
    { user_id: 6, department: "Fraud Analysis" },
    { user_id: 7, department: "Fraud Analysis" },
    { user_id: 8, department: "Transaction Review" },
    { user_id: 9, department: "Fraud Analysis" },
    { user_id: 10, department: "Transaction Review" },
  ],
  ACCOUNT: [
    { account_id: 101, account_number: "PK001001", account_holder_name: "Ali Khan", location: "Islamabad" },
    { account_id: 102, account_number: "PK001002", account_holder_name: "Sara Ahmed", location: "Rawalpindi" },
    { account_id: 103, account_number: "PK001003", account_holder_name: "Hamza Malik", location: "Lahore" },
    { account_id: 104, account_number: "PK001004", account_holder_name: "Sara Ahmed", location: "Rawalpindi" },
    { account_id: 105, account_number: "PK001005", account_holder_name: "Zara Noor", location: "Islamabad" },
    { account_id: 106, account_number: "PK001006", account_holder_name: "Usman Ali", location: "Karachi" },
    { account_id: 107, account_number: "PK001007", account_holder_name: "Usman Ali", location: "Karachi" },
    { account_id: 108, account_number: "PK001008", account_holder_name: "Ali Khan", location: "Islamabad" },
    { account_id: 109, account_number: "PK001009", account_holder_name: "Hina Shah", location: "Lahore" },
    { account_id: 110, account_number: "PK001010", account_holder_name: "Ahmed Raza", location: "Rawalpindi" },
  ],
  TRANSACTION: [
    { transaction_id: 1001, user_id: 6, account_id: 101, amount: 2000, transaction_date: "2026-12-01", transaction_type: "Payment", location: "Islamabad" },
    { transaction_id: 1002, user_id: 6, account_id: 101, amount: 3500, transaction_date: "2026-12-01", transaction_type: "Payment", location: "Islamabad" },
    { transaction_id: 1003, user_id: 7, account_id: 102, amount: 150000, transaction_date: "2026-12-07", transaction_type: "Transfer", location: "Dubai" },
    { transaction_id: 1004, user_id: 8, account_id: 103, amount: 500, transaction_date: "2026-12-02", transaction_type: "Payment", location: "Rawalpindi" },
    { transaction_id: 1005, user_id: 8, account_id: 104, amount: 200000, transaction_date: "2026-12-08", transaction_type: "Transfer", location: "Unknown" },
    { transaction_id: 1006, user_id: 9, account_id: 105, amount: 120000, transaction_date: "2026-12-08", transaction_type: "Transfer", location: "Lahore" },
    { transaction_id: 1007, user_id: 9, account_id: 105, amount: 125000, transaction_date: "2026-12-08", transaction_type: "Transfer", location: "Lahore" },
    { transaction_id: 1008, user_id: 10, account_id: 106, amount: 7500, transaction_date: "2026-12-03", transaction_type: "Payment", location: "Islamabad" },
    { transaction_id: 1009, user_id: 10, account_id: 107, amount: 9000, transaction_date: "2026-12-03", transaction_type: "Payment", location: "Islamabad" },
    { transaction_id: 1010, user_id: 6, account_id: 108, amount: 300000, transaction_date: "2026-12-09", transaction_type: "Transfer", location: "Karachi" },
  ],
  FRAUD_RULE: [
    { rule_id: 1, rule_name: "Amount Limit Rule", description: "Flags transactions exceeding the predefined amount limit", threshold_value: 100000, is_active: true },
    { rule_id: 2, rule_name: "Repeated Transaction Rule", description: "Identifies repeated transactions within a specified time period", threshold_value: 2, is_active: true },
    { rule_id: 3, rule_name: "Unusual Location Rule", description: "Identifies transactions from unusual locations", threshold_value: null, is_active: true },
    { rule_id: 4, rule_name: "Very High Amount Rule", description: "Identifies transactions significantly above the normal transaction amount", threshold_value: 200000, is_active: true },
    { rule_id: 5, rule_name: "Unknown Location Rule", description: "Identifies transactions performed from an unknown location", threshold_value: null, is_active: true },
  ],
  DETECTION_RESULT: [
    { detection_id: 5001, transaction_id: 1003, rule_id: 1, detection_date: "2026-12-07", result: "Potentially Fraudulent", remarks: "Transaction exceeds predefined amount limit" },
    { detection_id: 5002, transaction_id: 1005, rule_id: 1, detection_date: "2026-12-08", result: "Potentially Fraudulent", remarks: "Transaction exceeds predefined amount limit" },
    { detection_id: 5003, transaction_id: 1006, rule_id: 1, detection_date: "2026-12-08", result: "Potentially Fraudulent", remarks: "Transaction exceeds predefined amount limit" },
    { detection_id: 5004, transaction_id: 1007, rule_id: 1, detection_date: "2026-12-08", result: "Potentially Fraudulent", remarks: "Transaction exceeds predefined amount limit" },
    { detection_id: 5005, transaction_id: 1007, rule_id: 2, detection_date: "2026-12-08", result: "Potentially Fraudulent", remarks: "Repeated transaction detected within specified period" },
    { detection_id: 5006, transaction_id: 1005, rule_id: 5, detection_date: "2026-12-08", result: "Potentially Fraudulent", remarks: "Transaction performed from unknown location" },
    { detection_id: 5007, transaction_id: 1003, rule_id: 3, detection_date: "2026-12-07", result: "Potentially Fraudulent", remarks: "Transaction performed from unusual location" },
    { detection_id: 5008, transaction_id: 1010, rule_id: 4, detection_date: "2026-12-09", result: "Potentially Fraudulent", remarks: "Transaction is significantly above normal amount" },
    { detection_id: 5009, transaction_id: 1002, rule_id: 2, detection_date: "2026-12-01", result: "Potentially Suspicious", remarks: "Repeated transaction detected within specified period" },
    { detection_id: 5010, transaction_id: 1009, rule_id: 2, detection_date: "2026-12-03", result: "Potentially Suspicious", remarks: "Repeated transaction detected within specified period" },
  ],
  FRAUD_ALERT: [
    { alert_id: 6001, detection_id: 5001, alert_message: "High-value transaction detected.", alert_status: "Unread", created_at: "2026-12-07 10:15:00" },
    { alert_id: 6002, detection_id: 5002, alert_message: "High-value transaction detected.", alert_status: "Unread", created_at: "2026-12-08 11:20:00" },
    { alert_id: 6003, detection_id: 5003, alert_message: "High-value transaction detected.", alert_status: "Read", created_at: "2026-12-08 12:10:00" },
    { alert_id: 6004, detection_id: 5004, alert_message: "High-value transaction detected.", alert_status: "Unread", created_at: "2026-12-08 12:30:00" },
    { alert_id: 6005, detection_id: 5005, alert_message: "Repeated transaction detected.", alert_status: "Unread", created_at: "2026-12-08 12:35:00" },
    { alert_id: 6006, detection_id: 5006, alert_message: "Unknown transaction location detected.", alert_status: "Unread", created_at: "2026-12-08 11:25:00" },
    { alert_id: 6007, detection_id: 5007, alert_message: "Unusual transaction location detected.", alert_status: "Read", created_at: "2026-12-07 10:20:00" },
    { alert_id: 6008, detection_id: 5008, alert_message: "Very high transaction amount detected.", alert_status: "Unread", created_at: "2026-12-09 14:10:00" },
  ],
};

let store = null;
function readStore() {
  let data;
  try {
    data = JSON.parse(localStorage.getItem("bankguard_db"));
  } catch (e) {}
  if (!data || !Object.keys(sampleData).every((t) => Array.isArray(data[t])))
    data = structuredClone(sampleData);
  data.TRANSACTION.forEach((t) => (t.transaction_datetime ??= t.transaction_date + " 00:00:00"));
  return data;
}
const uniqueFields = { USER: ["username"], ACCOUNT: ["account_number"], FRAUD_ALERT: ["detection_id"] };
// [table, field, the table it must exist in]
const foreignKeys = [
  ["TRANSACTION", "user_id", "USER"],
  ["TRANSACTION", "account_id", "ACCOUNT"],
  ["DETECTION_RESULT", "transaction_id", "TRANSACTION"],
  ["DETECTION_RESULT", "rule_id", "FRAUD_RULE"],
  ["FRAUD_ALERT", "detection_id", "DETECTION_RESULT"],
];
const demoBackend = {
  note: "Changes are saved in this browser only.",
  passwords: false,
  async start() {
    store = readStore();
    me = null;
    await reload();
    $("app").classList.remove("hidden");
  },
  async load() {
    return store;
  },
  // There is no real login here: the list in the top bar chooses whose role to try.
  afterLoad() {
    me = store.USER.find((u) => u.user_id === me?.user_id) || store.USER[0];
    $("viewAs").innerHTML = store.USER.map(
      (u) =>
        `<option value="${u.user_id}" ${u === me ? "selected" : ""}>${esc(u.username)} (${esc(u.role)})</option>`,
    ).join("");
  },
  async save(table, data, isNew) {
    const { pk } = schema[table],
      id = data[pk],
      old = store[table].find((r) => r[pk] === id);
    if (isNew && old) throw new Error("A record with that ID already exists.");
    if (!isNew && !old) throw new Error("Record not found.");
    for (const c of uniqueFields[table] || [])
      if (
        c in data &&
        store[table].some((r) => r[pk] !== id && String(r[c]).toLowerCase() === String(data[c]).toLowerCase())
      )
        throw new Error(`Another record already has this ${c}.`);
    for (const [child, c, parent] of foreignKeys)
      if (child === table && c in data && !store[parent].some((r) => r[c] === data[c]))
        throw new Error(`There is no ${parent} record with ${c} ${data[c]}.`);
    const next = structuredClone(store);
    let record = data;
    if (table === "USER") {
      const { admin_level, department, ...user } = data;
      if (id === me.user_id && user.role !== me.role) throw new Error("You cannot change your own role.");
      record = isNew ? { ...user, password_hash: "not used in the browser demo" } : user;
      for (const t of ["ADMIN", "ANALYST"]) next[t] = next[t].filter((r) => r.user_id !== id);
      if (user.role === "Admin") next.ADMIN.push({ user_id: id, admin_level });
      else next.ANALYST.push({ user_id: id, department });
    }
    if (table === "TRANSACTION") {
      // Keep the time on the transaction's own date, as api.php does.
      const time = (old ? old.transaction_datetime : timestamp()).slice(11);
      record = { ...data, transaction_datetime: `${data.transaction_date} ${time}` };
      if (isNew) record.user_id = me.user_id;
    }
    if (old)
      Object.assign(
        next[table].find((r) => r[pk] === id),
        record,
      );
    else next[table].push(record);
    if (table === "TRANSACTION")
      detectFraud(
        next,
        next.TRANSACTION.find((r) => r[pk] === id),
      );
    commit(next);
  },
  async remove(table, id) {
    const { pk } = schema[table],
      next = structuredClone(store);
    if (table === "USER" && id === me.user_id) throw new Error("You cannot delete your own user.");
    const users = foreignKeys
      .filter(([child, c, parent]) => parent === table && store[child].some((r) => r[c] === id))
      .map((k) => k[0]);
    if (users.length)
      throw new Error(
        `This record cannot be deleted because other records refer to it (${users.join(", ")}). Delete those first.`,
      );
    for (const t of table === "USER" ? ["ADMIN", "ANALYST", "USER"] : [table])
      next[t] = next[t].filter((r) => r[pk] !== id);
    commit(next);
  },
  async reset() {
    localStorage.removeItem("bankguard_db");
  },
  async query(key) {
    const t = store.TRANSACTION,
      sum = t.reduce((s, x) => s + x.amount, 0),
      average = sum / t.length;
    const countBy = (c) => {
      const m = new Map();
      t.forEach((x) => m.set(x[c], (m.get(x[c]) || 0) + 1));
      return [...m];
    };
    const byId = (table, id) => store[table].find((r) => r[schema[table].pk] === id) || {};
    return {
      all: () => t,
      high: () => t.filter((x) => x.amount > 100000),
      locations: () => t.filter((x) => ["dubai", "unknown"].includes(x.location.toLowerCase())),
      sort: () => t.slice().sort((a, b) => b.amount - a.amount),
      distinct: () => countBy("location").map(([location]) => ({ location })),
      aggregate: () => [
        {
          total_transactions: t.length,
          total_amount: t.length ? sum : null,
          average_amount: t.length ? average : null,
        },
      ],
      group: () =>
        countBy("location")
          .filter((x) => x[1] > 1)
          .map(([location, transaction_count]) => ({ location, transaction_count })),
      join: () =>
        store.DETECTION_RESULT.filter((d) => d.result.includes("Fraudulent")).map((d) => {
          const { transaction_id, amount, location } = byId("TRANSACTION", d.transaction_id);
          return { transaction_id, amount, location, result: d.result, remarks: d.remarks };
        }),
      accountjoin: () =>
        t.map((x) => {
          const a = byId("ACCOUNT", x.account_id);
          return {
            transaction_id: x.transaction_id,
            account_number: a.account_number,
            account_holder_name: a.account_holder_name,
            amount: x.amount,
            location: x.location,
          };
        }),
      alertjoin: () =>
        store.FRAUD_ALERT.map((a) => {
          const d = byId("DETECTION_RESULT", a.detection_id);
          return {
            detection_id: d.detection_id,
            transaction_id: d.transaction_id,
            result: d.result,
            alert_message: a.alert_message,
            alert_status: a.alert_status,
          };
        }),
      subquery: () =>
        t
          .filter((x) => x.amount > average)
          .map(({ transaction_id, amount, location }) => ({ transaction_id, amount, location })),
      active: () => store.FRAUD_RULE.filter((r) => r.is_active),
      unknown: () => t.filter((x) => x.location.toLowerCase() === "unknown"),
      byuser: () =>
        countBy("user_id").map(([user_id, total_transactions]) => ({ user_id, total_transactions })),
      counts: () =>
        Object.keys(schema).map((table_name) => ({ table_name, total_records: store[table_name].length })),
    }[key]();
  },
};
// Saves a changed copy. If the browser refuses to store it, nothing changes.
function commit(next) {
  localStorage.setItem("bankguard_db", JSON.stringify(next));
  store = next;
}
// The same five rules as the detect_fraud procedure in the SQL script.
function detectFraud(data, t) {
  const location = t.location.toLowerCase(),
    time = (s) => new Date(s.replace(" ", "T")).getTime(),
    end = time(t.transaction_datetime);
  const active = (id) => data.FRAUD_RULE.some((r) => r.rule_id === id && r.is_active);
  const limit = (id) =>
    data.FRAUD_RULE.find((r) => r.rule_id === id && r.is_active)?.threshold_value ?? Infinity;
  const repeated = data.TRANSACTION.filter(
    (x) =>
      x.account_id === t.account_id &&
      time(x.transaction_datetime) <= end &&
      time(x.transaction_datetime) >= end - 600000,
  ).length;
  const newId = (table, pk) => Math.max(0, ...data[table].map((r) => r[pk])) + 1;
  const flag = (rule_id, result, remarks, alert_message) => {
    if (data.DETECTION_RESULT.some((d) => d.transaction_id === t.transaction_id && d.rule_id === rule_id))
      return;
    const detection_id = newId("DETECTION_RESULT", "detection_id"),
      now = timestamp();
    data.DETECTION_RESULT.push({
      detection_id,
      transaction_id: t.transaction_id,
      rule_id,
      detection_date: now.slice(0, 10),
      result,
      remarks,
    });
    data.FRAUD_ALERT.push({
      alert_id: newId("FRAUD_ALERT", "alert_id"),
      detection_id,
      alert_message,
      alert_status: "Unread",
      created_at: now,
    });
  };
  if (t.amount > limit(1))
    flag(1, "Potentially Fraudulent", "Transaction exceeds amount limit", "High-value transaction detected.");
  if (repeated >= limit(2))
    flag(
      2,
      "Potentially Suspicious",
      "Repeated transaction detected within 10 minutes",
      "Repeated transaction detected.",
    );
  if (active(3) && !["islamabad", "rawalpindi", "lahore", "karachi", "unknown"].includes(location))
    flag(
      3,
      "Potentially Suspicious",
      "Transaction performed from unusual location",
      "Unusual transaction location detected.",
    );
  if (t.amount > limit(4))
    flag(
      4,
      "Potentially Fraudulent",
      "Transaction exceeds very high amount threshold",
      "Very high transaction amount detected.",
    );
  if (active(5) && location === "unknown")
    flag(
      5,
      "Potentially Suspicious",
      "Transaction performed from unknown location",
      "Unknown transaction location detected.",
    );
}
$("viewAs").onchange = (e) => {
  me = find("USER", e.target.value);
  navigate(currentPage);
};
