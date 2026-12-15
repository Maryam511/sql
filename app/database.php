<?php
declare(strict_types=1);

// Connects to MySQL and, on the first request, creates the database.

const TABLES = ['USER', 'ADMIN', 'ANALYST', 'ACCOUNT', 'TRANSACTION', 'FRAUD_RULE', 'DETECTION_RESULT', 'FRAUD_ALERT'];

function connect(): PDO {
    $c = require __DIR__ . '/config.php';
    $db = new PDO("mysql:host={$c['host']};port={$c['port']};charset=utf8mb4", $c['user'], $c['pass'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    // XAMPP turns strict mode off, and MySQL would then cut long values short.
    $db->exec("SET SESSION sql_mode = CONCAT(@@sql_mode, ',STRICT_TRANS_TABLES')");
    $db->exec("CREATE DATABASE IF NOT EXISTS `{$c['name']}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    $db->exec("USE `{$c['name']}`");
    prepareDatabase($db);
    return $db;
}

function inTransaction(PDO $db, callable $work): void {
    $db->beginTransaction();
    try {
        $work();
        $db->commit();
    } catch (Throwable $e) {
        $db->rollBack();
        throw $e;
    }
}

function prepareDatabase(PDO $db): void {
    // This trigger is created last, so if it exists everything else does too.
    $ready = $db->query("SELECT COUNT(*) FROM information_schema.TRIGGERS
        WHERE TRIGGER_SCHEMA = DATABASE() AND TRIGGER_NAME = 'trg_analyst_role'")->fetchColumn();
    if ($ready) return;

    createTables($db);
    addDetectionColumns($db);
    if (!$db->query('SELECT COUNT(*) FROM `USER`')->fetchColumn()) {
        inTransaction($db, fn() => insertSampleData($db));
    }
    foreach (explode('$$', file_get_contents(__DIR__ . '/routines.sql')) as $statement) {
        if (trim($statement) !== '') $db->exec($statement);
    }
}

// The eight tables exactly as in the project report.
function createTables(PDO $db): void {
    $tables = [
        "`USER` (
            user_id INT PRIMARY KEY,
            username VARCHAR(50) NOT NULL UNIQUE,
            password_hash VARCHAR(100) NOT NULL,
            role VARCHAR(20) NOT NULL,
            CHECK (role IN ('Admin', 'Analyst')))",
        "ADMIN (
            user_id INT PRIMARY KEY,
            admin_level VARCHAR(30) NOT NULL,
            FOREIGN KEY (user_id) REFERENCES `USER`(user_id))",
        "ANALYST (
            user_id INT PRIMARY KEY,
            department VARCHAR(50) NOT NULL,
            FOREIGN KEY (user_id) REFERENCES `USER`(user_id))",
        "ACCOUNT (
            account_id INT PRIMARY KEY,
            account_number VARCHAR(30) NOT NULL UNIQUE,
            account_holder_name VARCHAR(100) NOT NULL,
            location VARCHAR(50) NOT NULL)",
        "`TRANSACTION` (
            transaction_id INT PRIMARY KEY,
            user_id INT NOT NULL,
            account_id INT NOT NULL,
            amount DECIMAL(12,2) NOT NULL,
            transaction_date DATE NOT NULL,
            transaction_type VARCHAR(30) NOT NULL,
            location VARCHAR(50) NOT NULL,
            CHECK (amount > 0),
            FOREIGN KEY (user_id) REFERENCES `USER`(user_id),
            FOREIGN KEY (account_id) REFERENCES ACCOUNT(account_id))",
        "FRAUD_RULE (
            rule_id INT PRIMARY KEY,
            rule_name VARCHAR(100) NOT NULL,
            description VARCHAR(255) NOT NULL,
            threshold_value DECIMAL(12,2),
            is_active BOOLEAN NOT NULL DEFAULT TRUE)",
        "DETECTION_RESULT (
            detection_id INT PRIMARY KEY,
            transaction_id INT NOT NULL,
            rule_id INT NOT NULL,
            detection_date DATE NOT NULL,
            result VARCHAR(50) NOT NULL,
            remarks VARCHAR(255),
            FOREIGN KEY (transaction_id) REFERENCES `TRANSACTION`(transaction_id),
            FOREIGN KEY (rule_id) REFERENCES FRAUD_RULE(rule_id))",
        "FRAUD_ALERT (
            alert_id INT PRIMARY KEY,
            detection_id INT NOT NULL UNIQUE,
            alert_message VARCHAR(255) NOT NULL,
            alert_status VARCHAR(30) NOT NULL DEFAULT 'Unread',
            created_at DATETIME NOT NULL,
            FOREIGN KEY (detection_id) REFERENCES DETECTION_RESULT(detection_id))",
    ];
    foreach ($tables as $table) $db->exec("CREATE TABLE IF NOT EXISTS $table ENGINE=InnoDB");
}

// What real-time detection needs on top of the report's tables. This also
// brings a database made by an earlier version of the project up to date.
function addDetectionColumns(PDO $db): void {
    $hasTime = $db->query("SELECT COUNT(*) FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'TRANSACTION' AND COLUMN_NAME = 'transaction_datetime'")->fetchColumn();
    if (!$hasTime) {
        $db->exec('ALTER TABLE `TRANSACTION` ADD COLUMN transaction_datetime DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)');
    }
    // Existing rows get the time the column was added; use their own date.
    $db->exec('UPDATE `TRANSACTION` SET transaction_datetime = transaction_date WHERE DATE(transaction_datetime) <> transaction_date');

    // MySQL only allows this change to a referenced column with the checks off.
    $db->exec('SET FOREIGN_KEY_CHECKS = 0');
    try {
        $db->exec('ALTER TABLE DETECTION_RESULT MODIFY detection_id INT NOT NULL AUTO_INCREMENT');
        $db->exec('ALTER TABLE FRAUD_ALERT MODIFY alert_id INT NOT NULL AUTO_INCREMENT');
    } finally {
        $db->exec('SET FOREIGN_KEY_CHECKS = 1');
    }
}

function insertRows(PDO $db, string $table, string $columns, array $rows): void {
    $marks = implode(',', array_fill(0, count($rows[0]), '?'));
    $insert = $db->prepare("INSERT INTO `$table` ($columns) VALUES ($marks)");
    foreach ($rows as $row) $insert->execute($row);
}

// FRAUD_RULE must come after TRANSACTION: while there are no rules, the
// triggers flag nothing, so only the sample detections below are stored.
function insertSampleData(PDO $db): void {
    insertRows($db, 'USER', 'user_id, username, password_hash, role', [
        [1, 'admin_ali', 'hash_admin_01', 'Admin'], [2, 'admin_sara', 'hash_admin_02', 'Admin'],
        [3, 'admin_usman', 'hash_admin_03', 'Admin'], [4, 'admin_hina', 'hash_admin_04', 'Admin'],
        [5, 'admin_ahmed', 'hash_admin_05', 'Admin'], [6, 'analyst_ali', 'hash_analyst_01', 'Analyst'],
        [7, 'analyst_sara', 'hash_analyst_02', 'Analyst'], [8, 'analyst_hamza', 'hash_analyst_03', 'Analyst'],
        [9, 'analyst_zara', 'hash_analyst_04', 'Analyst'], [10, 'analyst_usman', 'hash_analyst_05', 'Analyst'],
    ]);
    insertRows($db, 'ADMIN', 'user_id, admin_level', [[1, 'Senior'], [2, 'Senior'], [3, 'Standard'], [4, 'Standard'], [5, 'Standard']]);
    insertRows($db, 'ANALYST', 'user_id, department', [
        [6, 'Fraud Analysis'], [7, 'Fraud Analysis'], [8, 'Transaction Review'], [9, 'Fraud Analysis'], [10, 'Transaction Review'],
    ]);
    insertRows($db, 'ACCOUNT', 'account_id, account_number, account_holder_name, location', [
        [101, 'PK001001', 'Ali Khan', 'Islamabad'], [102, 'PK001002', 'Sara Ahmed', 'Rawalpindi'],
        [103, 'PK001003', 'Hamza Malik', 'Lahore'], [104, 'PK001004', 'Sara Ahmed', 'Rawalpindi'],
        [105, 'PK001005', 'Zara Noor', 'Islamabad'], [106, 'PK001006', 'Usman Ali', 'Karachi'],
        [107, 'PK001007', 'Usman Ali', 'Karachi'], [108, 'PK001008', 'Ali Khan', 'Islamabad'],
        [109, 'PK001009', 'Hina Shah', 'Lahore'], [110, 'PK001010', 'Ahmed Raza', 'Rawalpindi'],
    ]);
    $transactions = [
        [1001, 6, 101, 2000, '2026-12-01', 'Payment', 'Islamabad'],
        [1002, 6, 101, 3500, '2026-12-01', 'Payment', 'Islamabad'],
        [1003, 7, 102, 150000, '2026-12-07', 'Transfer', 'Dubai'],
        [1004, 8, 103, 500, '2026-12-02', 'Payment', 'Rawalpindi'],
        [1005, 8, 104, 200000, '2026-12-08', 'Transfer', 'Unknown'],
        [1006, 9, 105, 120000, '2026-12-08', 'Transfer', 'Lahore'],
        [1007, 9, 105, 125000, '2026-12-08', 'Transfer', 'Lahore'],
        [1008, 10, 106, 7500, '2026-12-03', 'Payment', 'Islamabad'],
        [1009, 10, 107, 9000, '2026-12-03', 'Payment', 'Islamabad'],
        [1010, 6, 108, 300000, '2026-12-09', 'Transfer', 'Karachi'],
    ];
    insertRows($db, 'TRANSACTION',
        'transaction_id, user_id, account_id, amount, transaction_date, transaction_type, location, transaction_datetime',
        array_map(fn($t) => [...$t, $t[4]], $transactions));
    insertRows($db, 'FRAUD_RULE', 'rule_id, rule_name, description, threshold_value, is_active', [
        [1, 'Amount Limit Rule', 'Flags transactions exceeding the predefined amount limit', 100000, 1],
        [2, 'Repeated Transaction Rule', 'Identifies repeated transactions within a specified time period', 2, 1],
        [3, 'Unusual Location Rule', 'Identifies transactions from unusual locations', null, 1],
        [4, 'Very High Amount Rule', 'Identifies transactions significantly above the normal transaction amount', 200000, 1],
        [5, 'Unknown Location Rule', 'Identifies transactions performed from an unknown location', null, 1],
    ]);
    $fraud = 'Potentially Fraudulent';
    $suspicious = 'Potentially Suspicious';
    $limit = 'Transaction exceeds predefined amount limit';
    $repeated = 'Repeated transaction detected within specified period';
    insertRows($db, 'DETECTION_RESULT', 'detection_id, transaction_id, rule_id, detection_date, result, remarks', [
        [5001, 1003, 1, '2026-12-07', $fraud, $limit],
        [5002, 1005, 1, '2026-12-08', $fraud, $limit],
        [5003, 1006, 1, '2026-12-08', $fraud, $limit],
        [5004, 1007, 1, '2026-12-08', $fraud, $limit],
        [5005, 1007, 2, '2026-12-08', $fraud, $repeated],
        [5006, 1005, 5, '2026-12-08', $fraud, 'Transaction performed from unknown location'],
        [5007, 1003, 3, '2026-12-07', $fraud, 'Transaction performed from unusual location'],
        [5008, 1010, 4, '2026-12-09', $fraud, 'Transaction is significantly above normal amount'],
        [5009, 1002, 2, '2026-12-01', $suspicious, $repeated],
        [5010, 1009, 2, '2026-12-03', $suspicious, $repeated],
    ]);
    insertRows($db, 'FRAUD_ALERT', 'alert_id, detection_id, alert_message, alert_status, created_at', [
        [6001, 5001, 'High-value transaction detected.', 'Unread', '2026-12-07 10:15:00'],
        [6002, 5002, 'High-value transaction detected.', 'Unread', '2026-12-08 11:20:00'],
        [6003, 5003, 'High-value transaction detected.', 'Read', '2026-12-08 12:10:00'],
        [6004, 5004, 'High-value transaction detected.', 'Unread', '2026-12-08 12:30:00'],
        [6005, 5005, 'Repeated transaction detected.', 'Unread', '2026-12-08 12:35:00'],
        [6006, 5006, 'Unknown transaction location detected.', 'Unread', '2026-12-08 11:25:00'],
        [6007, 5007, 'Unusual transaction location detected.', 'Read', '2026-12-07 10:20:00'],
        [6008, 5008, 'Very high transaction amount detected.', 'Unread', '2026-12-09 14:10:00'],
    ]);
}

// Puts the sample data back. The sample users keep the passwords they have now.
function resetSampleData(PDO $db): void {
    inTransaction($db, function () use ($db) {
        $users = $db->query('SELECT password_hash, user_id, username FROM `USER`')->fetchAll(PDO::FETCH_NUM);
        foreach (['FRAUD_ALERT', 'DETECTION_RESULT', 'TRANSACTION', 'ACCOUNT', 'ADMIN', 'ANALYST', 'USER', 'FRAUD_RULE'] as $table) {
            $db->exec("DELETE FROM `$table`");
        }
        insertSampleData($db);
        $restore = $db->prepare('UPDATE `USER` SET password_hash = ? WHERE user_id = ? AND username = ?');
        foreach ($users as $user) $restore->execute($user);
    });
}
