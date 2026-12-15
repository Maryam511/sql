import math
import os
import secrets
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timedelta
from functools import wraps

from flask import Flask, jsonify, request, session
from werkzeug.security import generate_password_hash, check_password_hash

app = Flask(__name__)
# Without SECRET_KEY a random key is used, so everyone is logged out on restart.
app.secret_key = os.getenv("SECRET_KEY") or secrets.token_hex(32)
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
DB_PATH = os.path.join(os.path.dirname(__file__), "BankingFraudDetection.db")

KNOWN_LOCATIONS = {"islamabad", "rawalpindi", "lahore", "karachi"}  # compared in lower case
MAX_AMOUNT = 9_999_999_999.99  # same limit as DECIMAL(12,2) in the MySQL schema


@contextmanager
def get_db():
    """Open a connection; commit on success, roll back on an exception, always close."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        with conn:
            yield conn
    finally:
        conn.close()


def json_body():
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else {}


def text(data, key):
    value = data.get(key)
    return value.strip() if isinstance(value, str) else ""


def parse_amount(value):
    """Return a usable amount, or None (also for NaN, infinity and booleans)."""
    if isinstance(value, bool):
        return None
    try:
        amount = round(float(value), 2)
    except (TypeError, ValueError, OverflowError):
        return None
    return amount if math.isfinite(amount) and 0 < amount <= MAX_AMOUNT else None


def init_db():
    with get_db() as db:
        db.executescript("""
        CREATE TABLE IF NOT EXISTS USER (
            user_id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL CHECK(role IN ('Admin', 'Analyst'))
        );

        CREATE TABLE IF NOT EXISTS ADMIN (
            user_id INTEGER PRIMARY KEY,
            admin_level TEXT NOT NULL,
            FOREIGN KEY(user_id) REFERENCES USER(user_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS ANALYST (
            user_id INTEGER PRIMARY KEY,
            department TEXT NOT NULL,
            FOREIGN KEY(user_id) REFERENCES USER(user_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS ACCOUNT (
            account_id INTEGER PRIMARY KEY AUTOINCREMENT,
            account_number TEXT NOT NULL UNIQUE,
            account_holder_name TEXT NOT NULL,
            location TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS FRAUD_RULE (
            rule_id INTEGER PRIMARY KEY,
            rule_name TEXT NOT NULL,
            description TEXT NOT NULL,
            threshold_value REAL,
            is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0, 1))
        );

        CREATE TABLE IF NOT EXISTS "TRANSACTION" (
            transaction_id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            account_id INTEGER NOT NULL,
            amount REAL NOT NULL CHECK(amount > 0),
            transaction_date TEXT NOT NULL,
            transaction_datetime TEXT NOT NULL,
            transaction_type TEXT NOT NULL CHECK(transaction_type IN ('Payment', 'Transfer')),
            location TEXT NOT NULL,
            FOREIGN KEY(user_id) REFERENCES USER(user_id),
            FOREIGN KEY(account_id) REFERENCES ACCOUNT(account_id)
        );

        CREATE TABLE IF NOT EXISTS DETECTION_RESULT (
            detection_id INTEGER PRIMARY KEY AUTOINCREMENT,
            transaction_id INTEGER NOT NULL,
            rule_id INTEGER NOT NULL,
            detection_date TEXT NOT NULL,
            result TEXT NOT NULL CHECK(result IN ('Potentially Fraudulent', 'Potentially Suspicious')),
            remarks TEXT,
            FOREIGN KEY(transaction_id) REFERENCES "TRANSACTION"(transaction_id),
            FOREIGN KEY(rule_id) REFERENCES FRAUD_RULE(rule_id),
            UNIQUE(transaction_id, rule_id)
        );

        CREATE TABLE IF NOT EXISTS FRAUD_ALERT (
            alert_id INTEGER PRIMARY KEY AUTOINCREMENT,
            detection_id INTEGER NOT NULL UNIQUE,
            alert_message TEXT NOT NULL,
            alert_status TEXT NOT NULL DEFAULT 'Unread'
                CHECK(alert_status IN ('Read', 'Unread')),
            created_at TEXT NOT NULL,
            FOREIGN KEY(detection_id) REFERENCES DETECTION_RESULT(detection_id)
        );

        INSERT OR IGNORE INTO FRAUD_RULE
            (rule_id, rule_name, description, threshold_value, is_active)
        VALUES
            (1, 'Amount Limit Rule', 'Flags transactions exceeding the amount limit', 100000, 1),
            (2, 'Repeated Transaction Rule', 'Flags repeated transactions within 10 minutes', 2, 1),
            (3, 'Unusual Location Rule', 'Flags transactions from unrecognized locations', NULL, 1),
            (4, 'Very High Amount Rule', 'Flags transactions exceeding the very high amount limit', 200000, 1),
            (5, 'Unknown Location Rule', 'Flags transactions with location Unknown', NULL, 1);
        """)

        # Create the first administrator once, using environment variables.
        # Set ADMIN_USERNAME and ADMIN_PASSWORD before the first run.
        admin_username = os.getenv("ADMIN_USERNAME")
        admin_password = os.getenv("ADMIN_PASSWORD")
        count = db.execute("SELECT COUNT(*) AS n FROM USER").fetchone()["n"]
        if count == 0 and admin_username and admin_password:
            cur = db.execute(
                "INSERT INTO USER(username, password_hash, role) VALUES (?, ?, 'Admin')",
                (admin_username, generate_password_hash(admin_password))
            )
            db.execute(
                "INSERT INTO ADMIN(user_id, admin_level) VALUES (?, 'Senior')",
                (cur.lastrowid,)
            )
        elif count == 0:
            print("WARNING: there are no users, so nobody can log in. Set ADMIN_USERNAME "
                  "and ADMIN_PASSWORD, then restart (see README.md).")


def login_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        if "user_id" not in session:
            return jsonify({"error": "Please log in first."}), 401
        return fn(*args, **kwargs)
    return wrapper


def roles_required(*allowed_roles):
    def decorator(fn):
        @wraps(fn)
        @login_required
        def wrapper(*args, **kwargs):
            if session.get("role") not in allowed_roles:
                return jsonify({"error": "You are not authorized to perform this action."}), 403
            return fn(*args, **kwargs)
        return wrapper
    return decorator


def row_to_dict(row):
    return dict(row) if row else None


def create_detection(db, transaction_id, rule_id, result, remarks, message):
    # A transaction can violate several rules, but each rule is recorded once per transaction.
    existing = db.execute(
        "SELECT detection_id FROM DETECTION_RESULT WHERE transaction_id=? AND rule_id=?",
        (transaction_id, rule_id)
    ).fetchone()
    if existing:
        return
    cur = db.execute("""
        INSERT INTO DETECTION_RESULT
            (transaction_id, rule_id, detection_date, result, remarks)
        VALUES (?, ?, ?, ?, ?)
    """, (transaction_id, rule_id, datetime.now().date().isoformat(), result, remarks))
    db.execute("""
        INSERT INTO FRAUD_ALERT(detection_id, alert_message, alert_status, created_at)
        VALUES (?, ?, 'Unread', ?)
    """, (cur.lastrowid, message, datetime.now().isoformat(timespec="seconds")))


def detect_fraud(db, tx):
    active = {
        row["rule_id"]: row["threshold_value"]
        for row in db.execute(
            "SELECT rule_id, threshold_value FROM FRAUD_RULE WHERE is_active=1"
        ).fetchall()
    }
    txid = tx["transaction_id"]
    amount = float(tx["amount"])
    location = tx["location"]

    if 1 in active and active[1] is not None and amount > float(active[1]):
        create_detection(db, txid, 1, "Potentially Fraudulent",
                         "Transaction exceeds predefined amount limit",
                         "High-value transaction detected.")

    if 2 in active:
        cutoff = (datetime.fromisoformat(tx["transaction_datetime"]) -
                  timedelta(minutes=10)).isoformat()
        repeated_count = db.execute("""
            SELECT COUNT(*) AS n FROM "TRANSACTION"
            WHERE account_id=? AND transaction_datetime BETWEEN ? AND ?
        """, (tx["account_id"], cutoff, tx["transaction_datetime"])).fetchone()["n"]
        required_count = int(active[2] or 2)
        if repeated_count >= required_count:
            create_detection(db, txid, 2, "Potentially Suspicious",
                             "Repeated transaction detected within 10 minutes",
                             "Repeated transaction detected.")

    if 3 in active and location.lower() not in KNOWN_LOCATIONS | {"unknown"}:
        create_detection(db, txid, 3, "Potentially Suspicious",
                         "Transaction performed from an unusual location",
                         "Unusual transaction location detected.")

    if 4 in active and active[4] is not None and amount > float(active[4]):
        create_detection(db, txid, 4, "Potentially Fraudulent",
                         "Transaction exceeds very high amount threshold",
                         "Very high transaction amount detected.")

    if 5 in active and location.lower() == "unknown":
        create_detection(db, txid, 5, "Potentially Suspicious",
                         "Transaction performed from unknown location",
                         "Unknown transaction location detected.")


@app.get("/api/health")
def health():
    return jsonify({"status": "ok", "database": "SQLite", "database_file": os.path.basename(DB_PATH)})


@app.post("/api/login")
def login():
    data = json_body()
    username = text(data, "username")
    password = data.get("password")
    if not username or not isinstance(password, str) or not password:
        return jsonify({"error": "Username and password are required."}), 400

    with get_db() as db:
        user = db.execute("SELECT * FROM USER WHERE username=?", (username,)).fetchone()
        if not user or not check_password_hash(user["password_hash"], password):
            return jsonify({"error": "Invalid username or password."}), 401

        # Confirm that the role-specific profile exists.
        if user["role"] == "Admin":
            profile = db.execute("SELECT 1 FROM ADMIN WHERE user_id=?", (user["user_id"],)).fetchone()
        else:
            profile = db.execute("SELECT 1 FROM ANALYST WHERE user_id=?", (user["user_id"],)).fetchone()
        if not profile:
            return jsonify({"error": "User role profile is incomplete. Contact an administrator."}), 403

        session.clear()
        session["user_id"] = user["user_id"]
        session["username"] = user["username"]
        session["role"] = user["role"]
        return jsonify({
            "message": "Login successful.",
            "user": {"user_id": user["user_id"], "username": user["username"], "role": user["role"]}
        })


@app.post("/api/logout")
@login_required
def logout():
    session.clear()
    return jsonify({"message": "Logged out successfully."})


@app.get("/api/me")
@login_required
def me():
    return jsonify({
        "user_id": session["user_id"],
        "username": session["username"],
        "role": session["role"]
    })


@app.post("/api/users")
@roles_required("Admin")
def create_user():
    data = json_body()
    username = text(data, "username")
    password = data.get("password")
    role = data.get("role")
    if (not username or not isinstance(password, str) or len(password) < 8
            or role not in ("Admin", "Analyst")):
        return jsonify({"error": "Provide a username, a password of at least 8 characters, and role Admin or Analyst."}), 400
    department = text(data, "department")
    if role == "Analyst" and not department:
        return jsonify({"error": "Department is required for an Analyst."}), 400

    # The try is outside the "with" so that a failure also undoes the USER row.
    try:
        with get_db() as db:
            user_id = db.execute(
                "INSERT INTO USER(username, password_hash, role) VALUES (?, ?, ?)",
                (username, generate_password_hash(password), role)
            ).lastrowid
            if role == "Admin":
                db.execute(
                    "INSERT INTO ADMIN(user_id, admin_level) VALUES (?, ?)",
                    (user_id, text(data, "admin_level") or "Standard")
                )
            else:
                db.execute(
                    "INSERT INTO ANALYST(user_id, department) VALUES (?, ?)",
                    (user_id, department)
                )
    except sqlite3.IntegrityError:
        return jsonify({"error": "Username already exists."}), 409
    return jsonify({"message": "User created.", "user_id": user_id}), 201


@app.post("/api/accounts")
@roles_required("Admin")
def create_account():
    data = json_body()
    account_number = text(data, "account_number")
    holder = text(data, "account_holder_name")
    location = text(data, "location")
    if not account_number or not holder or not location:
        return jsonify({"error": "Account number, account holder name, and location are required."}), 400
    with get_db() as db:
        try:
            cur = db.execute("""
                INSERT INTO ACCOUNT(account_number, account_holder_name, location)
                VALUES (?, ?, ?)
            """, (account_number, holder, location))
            return jsonify({"message": "Account created.", "account_id": cur.lastrowid}), 201
        except sqlite3.IntegrityError:
            return jsonify({"error": "Account number already exists."}), 409


@app.post("/api/transactions")
@roles_required("Admin", "Analyst")
def add_transaction():
    data = json_body()
    required = ("account_number", "amount", "date", "transaction_type", "location")
    missing = [field for field in required if data.get(field) in (None, "")]
    if missing:
        return jsonify({"error": "Missing required fields.", "fields": missing}), 400

    amount = parse_amount(data["amount"])
    if amount is None:
        return jsonify({"error": "Amount must be a number greater than zero and at most 9,999,999,999.99."}), 400

    tx_type = data["transaction_type"]
    if tx_type not in ("Payment", "Transfer"):
        return jsonify({"error": "Transaction type must be Payment or Transfer."}), 400

    try:
        transaction_date = datetime.strptime(data["date"], "%Y-%m-%d").date()
    except (TypeError, ValueError):
        return jsonify({"error": "Date must use YYYY-MM-DD format."}), 400

    location = str(data["location"]).strip()
    account_number = str(data["account_number"]).strip()
    if not location or not account_number:
        return jsonify({"error": "Account number and location cannot be blank."}), 400

    supplied = data.get("transaction_datetime")
    if supplied:
        try:
            tx_datetime = datetime.fromisoformat(supplied)
        except (TypeError, ValueError):
            return jsonify({"error": "transaction_datetime must be an ISO date/time."}), 400
        if tx_datetime.tzinfo:
            # Times are stored and compared as local time without an offset.
            tx_datetime = tx_datetime.astimezone().replace(tzinfo=None)
    else:
        # Keep the time on the transaction's own date, so entering old records
        # one after another does not look like repeated transactions.
        tx_datetime = datetime.combine(transaction_date, datetime.now().time())

    # The try is outside the "with" so that a failure saves nothing at all.
    try:
        with get_db() as db:
            account = db.execute(
                "SELECT account_id FROM ACCOUNT WHERE account_number=?", (account_number,)
            ).fetchone()
            if not account:
                return jsonify({"error": "Account number does not exist."}), 404

            cur = db.execute("""
                INSERT INTO "TRANSACTION"
                    (user_id, account_id, amount, transaction_date,
                     transaction_datetime, transaction_type, location)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            """, (
                session["user_id"], account["account_id"], amount,
                transaction_date.isoformat(), tx_datetime.isoformat(timespec="seconds"),
                tx_type, location
            ))
            tx = db.execute(
                'SELECT * FROM "TRANSACTION" WHERE transaction_id=?', (cur.lastrowid,)
            ).fetchone()
            detect_fraud(db, tx)
            detections = db.execute("""
                SELECT d.detection_id, d.rule_id, r.rule_name, d.result, d.remarks
                FROM DETECTION_RESULT d
                JOIN FRAUD_RULE r ON r.rule_id=d.rule_id
                WHERE d.transaction_id=?
            """, (cur.lastrowid,)).fetchall()
    except sqlite3.IntegrityError as exc:
        return jsonify({"error": f"Transaction could not be saved: {exc}"}), 400
    return jsonify({
        "message": "Transaction saved and analyzed.",
        "transaction": row_to_dict(tx),
        "detections": [row_to_dict(row) for row in detections]
    }), 201


@app.get("/api/transactions")
@roles_required("Admin", "Analyst")
def list_transactions():
    with get_db() as db:
        rows = db.execute("""
            SELECT t.transaction_id, t.account_id, a.account_number,
                   a.account_holder_name, t.amount, t.transaction_date,
                   t.transaction_datetime, t.transaction_type, t.location,
                   t.user_id, u.username
            FROM "TRANSACTION" t
            JOIN ACCOUNT a ON a.account_id=t.account_id
            JOIN USER u ON u.user_id=t.user_id
            ORDER BY t.transaction_id DESC
        """).fetchall()
        return jsonify([row_to_dict(row) for row in rows])


@app.get("/api/transactions/<int:transaction_id>")
@roles_required("Admin", "Analyst")
def transaction_details(transaction_id):
    with get_db() as db:
        tx = db.execute("""
            SELECT t.*, a.account_number, a.account_holder_name, u.username
            FROM "TRANSACTION" t
            JOIN ACCOUNT a ON a.account_id=t.account_id
            JOIN USER u ON u.user_id=t.user_id
            WHERE t.transaction_id=?
        """, (transaction_id,)).fetchone()
        if not tx:
            return jsonify({"error": "Transaction not found."}), 404
        detections = db.execute("""
            SELECT d.*, r.rule_name, f.alert_id, f.alert_message, f.alert_status, f.created_at
            FROM DETECTION_RESULT d
            JOIN FRAUD_RULE r ON r.rule_id=d.rule_id
            LEFT JOIN FRAUD_ALERT f ON f.detection_id=d.detection_id
            WHERE d.transaction_id=?
        """, (transaction_id,)).fetchall()
        return jsonify({
            "transaction": row_to_dict(tx),
            "detection_results": [row_to_dict(row) for row in detections]
        })


@app.get("/api/alerts")
@roles_required("Admin", "Analyst")
def list_alerts():
    with get_db() as db:
        rows = db.execute("""
            SELECT f.alert_id, f.alert_message, f.alert_status, f.created_at,
                   d.detection_id, d.transaction_id, d.result, d.remarks,
                   r.rule_name, t.amount, t.location, t.transaction_date,
                   a.account_number
            FROM FRAUD_ALERT f
            JOIN DETECTION_RESULT d ON d.detection_id=f.detection_id
            JOIN FRAUD_RULE r ON r.rule_id=d.rule_id
            JOIN "TRANSACTION" t ON t.transaction_id=d.transaction_id
            JOIN ACCOUNT a ON a.account_id=t.account_id
            ORDER BY f.created_at DESC
        """).fetchall()
        return jsonify([row_to_dict(row) for row in rows])


@app.patch("/api/alerts/<int:alert_id>")
@roles_required("Admin", "Analyst")
def update_alert(alert_id):
    data = json_body()
    status = data.get("alert_status")
    if status not in ("Read", "Unread"):
        return jsonify({"error": "alert_status must be Read or Unread."}), 400
    with get_db() as db:
        cur = db.execute(
            "UPDATE FRAUD_ALERT SET alert_status=? WHERE alert_id=?",
            (status, alert_id)
        )
        if cur.rowcount == 0:
            return jsonify({"error": "Alert not found."}), 404
        return jsonify({"message": "Alert status updated.", "alert_id": alert_id, "alert_status": status})


@app.get("/api/fraud-rules")
@roles_required("Admin", "Analyst")
def list_rules():
    with get_db() as db:
        rows = db.execute("SELECT * FROM FRAUD_RULE ORDER BY rule_id").fetchall()
        return jsonify([row_to_dict(row) for row in rows])


@app.patch("/api/fraud-rules/<int:rule_id>")
@roles_required("Admin")
def update_rule(rule_id):
    data = json_body()
    if "is_active" not in data or data["is_active"] not in (True, False, 0, 1):
        return jsonify({"error": "is_active must be true or false."}), 400
    with get_db() as db:
        cur = db.execute(
            "UPDATE FRAUD_RULE SET is_active=? WHERE rule_id=?",
            (int(bool(data["is_active"])), rule_id)
        )
        if cur.rowcount == 0:
            return jsonify({"error": "Fraud rule not found."}), 404
        return jsonify({"message": "Fraud rule updated.", "rule_id": rule_id, "is_active": bool(data["is_active"])})


@app.get("/api/reports/summary")
@roles_required("Admin", "Analyst")
def report_summary():
    with get_db() as db:
        totals = db.execute("""
            SELECT COUNT(*) AS total_transactions,
                   COALESCE(SUM(amount), 0) AS total_amount,
                   COALESCE(AVG(amount), 0) AS average_amount
            FROM "TRANSACTION"
        """).fetchone()
        alert_counts = db.execute("""
            SELECT alert_status, COUNT(*) AS total
            FROM FRAUD_ALERT GROUP BY alert_status
        """).fetchall()
        detection_counts = db.execute("""
            SELECT result, COUNT(*) AS total
            FROM DETECTION_RESULT GROUP BY result
        """).fetchall()
        return jsonify({
            "transactions": row_to_dict(totals),
            "alerts": [row_to_dict(row) for row in alert_counts],
            "detections": [row_to_dict(row) for row in detection_counts]
        })


if __name__ == "__main__":
    init_db()
    app.run(host="127.0.0.1", port=5000, debug=os.getenv("FLASK_DEBUG") == "1")
