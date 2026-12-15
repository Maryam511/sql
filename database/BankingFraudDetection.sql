-- To start over, first run: DROP DATABASE BankingFraudDetection;
-- (this permanently deletes everything in it)
CREATE DATABASE BankingFraudDetection;

USE BankingFraudDetection;

CREATE TABLE `USER` (
    user_id INT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    password_hash VARCHAR(100) NOT NULL,
    role VARCHAR(20) NOT NULL,

    CHECK (role IN ('Admin', 'Analyst'))
);

CREATE TABLE ADMIN (
    user_id INT PRIMARY KEY,
    admin_level VARCHAR(30) NOT NULL,

    FOREIGN KEY (user_id)
        REFERENCES `USER`(user_id)
);

CREATE TABLE ANALYST (
    user_id INT PRIMARY KEY,
    department VARCHAR(50) NOT NULL,

    FOREIGN KEY (user_id)
        REFERENCES `USER`(user_id)
);

CREATE TABLE ACCOUNT (
    account_id INT PRIMARY KEY,
    account_number VARCHAR(30) NOT NULL UNIQUE,
    account_holder_name VARCHAR(100) NOT NULL,
    location VARCHAR(50) NOT NULL
);

CREATE TABLE `TRANSACTION` (
    transaction_id INT PRIMARY KEY,
    user_id INT NOT NULL,
    account_id INT NOT NULL,
    amount DECIMAL(12,2) NOT NULL,
    transaction_date DATE NOT NULL,
    transaction_type VARCHAR(30) NOT NULL,
    location VARCHAR(50) NOT NULL,

    CHECK (amount > 0),

    FOREIGN KEY (user_id)
        REFERENCES `USER`(user_id),

    FOREIGN KEY (account_id)
        REFERENCES ACCOUNT(account_id)
);

CREATE TABLE FRAUD_RULE (
    rule_id INT PRIMARY KEY,
    rule_name VARCHAR(100) NOT NULL,
    description VARCHAR(255) NOT NULL,
    threshold_value DECIMAL(12,2),
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE DETECTION_RESULT (
    detection_id INT PRIMARY KEY,
    transaction_id INT NOT NULL,
    rule_id INT NOT NULL,
    detection_date DATE NOT NULL,
    result VARCHAR(50) NOT NULL,
    remarks VARCHAR(255),

    FOREIGN KEY (transaction_id)
        REFERENCES `TRANSACTION`(transaction_id),

    FOREIGN KEY (rule_id)
        REFERENCES FRAUD_RULE(rule_id)
);

CREATE TABLE FRAUD_ALERT (
    alert_id INT PRIMARY KEY,
    detection_id INT NOT NULL UNIQUE,
    alert_message VARCHAR(255) NOT NULL,
    alert_status VARCHAR(30) NOT NULL DEFAULT 'Unread',
    created_at DATETIME NOT NULL,

    FOREIGN KEY (detection_id)
        REFERENCES DETECTION_RESULT(detection_id)
);

INSERT INTO `USER`
(user_id, username, password_hash, role)
VALUES
(1, 'admin_ali', 'hash_admin_01', 'Admin'),
(2, 'admin_sara', 'hash_admin_02', 'Admin'),
(3, 'admin_usman', 'hash_admin_03', 'Admin'),
(4, 'admin_hina', 'hash_admin_04', 'Admin'),
(5, 'admin_ahmed', 'hash_admin_05', 'Admin'),
(6, 'analyst_ali', 'hash_analyst_01', 'Analyst'),
(7, 'analyst_sara', 'hash_analyst_02', 'Analyst'),
(8, 'analyst_hamza', 'hash_analyst_03', 'Analyst'),
(9, 'analyst_zara', 'hash_analyst_04', 'Analyst'),
(10, 'analyst_usman', 'hash_analyst_05', 'Analyst');

INSERT INTO ADMIN
(user_id, admin_level)
VALUES
(1, 'Senior'),
(2, 'Senior'),
(3, 'Standard'),
(4, 'Standard'),
(5, 'Standard');

INSERT INTO ANALYST
(user_id, department)
VALUES
(6, 'Fraud Analysis'),
(7, 'Fraud Analysis'),
(8, 'Transaction Review'),
(9, 'Fraud Analysis'),
(10, 'Transaction Review');

INSERT INTO ACCOUNT
(account_id, account_number, account_holder_name, location)
VALUES
(101, 'PK001001', 'Ali Khan', 'Islamabad'),
(102, 'PK001002', 'Sara Ahmed', 'Rawalpindi'),
(103, 'PK001003', 'Hamza Malik', 'Lahore'),
(104, 'PK001004', 'Sara Ahmed', 'Rawalpindi'),
(105, 'PK001005', 'Zara Noor', 'Islamabad'),
(106, 'PK001006', 'Usman Ali', 'Karachi'),
(107, 'PK001007', 'Usman Ali', 'Karachi'),
(108, 'PK001008', 'Ali Khan', 'Islamabad'),
(109, 'PK001009', 'Hina Shah', 'Lahore'),
(110, 'PK001010', 'Ahmed Raza', 'Rawalpindi');

INSERT INTO `TRANSACTION`
(transaction_id, user_id, account_id, amount,
 transaction_date, transaction_type, location)
VALUES
(1001, 6, 101, 2000.00,
 '2026-12-01', 'Payment', 'Islamabad'),

(1002, 6, 101, 3500.00,
 '2026-12-01', 'Payment', 'Islamabad'),

(1003, 7, 102, 150000.00,
 '2026-12-07', 'Transfer', 'Dubai'),

(1004, 8, 103, 500.00,
 '2026-12-02', 'Payment', 'Rawalpindi'),

(1005, 8, 104, 200000.00,
 '2026-12-08', 'Transfer', 'Unknown'),

(1006, 9, 105, 120000.00,
 '2026-12-08', 'Transfer', 'Lahore'),

(1007, 9, 105, 125000.00,
 '2026-12-08', 'Transfer', 'Lahore'),

(1008, 10, 106, 7500.00,
 '2026-12-03', 'Payment', 'Islamabad'),

(1009, 10, 107, 9000.00,
 '2026-12-03', 'Payment', 'Islamabad'),

(1010, 6, 108, 300000.00,
 '2026-12-09', 'Transfer', 'Karachi');

INSERT INTO FRAUD_RULE
(rule_id, rule_name, description, threshold_value, is_active)
VALUES
(1,
 'Amount Limit Rule',
 'Flags transactions exceeding the predefined amount limit',
 100000.00,
 TRUE),

(2,
 'Repeated Transaction Rule',
 'Identifies repeated transactions within a specified time period',
 2.00,
 TRUE),

(3,
 'Unusual Location Rule',
 'Identifies transactions from unusual locations',
 NULL,
 TRUE),

(4,
 'Very High Amount Rule',
 'Identifies transactions significantly above the normal transaction amount',
 200000.00,
 TRUE),

(5,
 'Unknown Location Rule',
 'Identifies transactions performed from an unknown location',
 NULL,
 TRUE);

INSERT INTO DETECTION_RESULT
(detection_id, transaction_id, rule_id,
 detection_date, result, remarks)
VALUES
(5001, 1003, 1,
 '2026-12-07',
 'Potentially Fraudulent',
 'Transaction exceeds predefined amount limit'),

(5002, 1005, 1,
 '2026-12-08',
 'Potentially Fraudulent',
 'Transaction exceeds predefined amount limit'),

(5003, 1006, 1,
 '2026-12-08',
 'Potentially Fraudulent',
 'Transaction exceeds predefined amount limit'),

(5004, 1007, 1,
 '2026-12-08',
 'Potentially Fraudulent',
 'Transaction exceeds predefined amount limit'),

(5005, 1007, 2,
 '2026-12-08',
 'Potentially Fraudulent',
 'Repeated transaction detected within specified period'),

(5006, 1005, 5,
 '2026-12-08',
 'Potentially Fraudulent',
 'Transaction performed from unknown location'),

(5007, 1003, 3,
 '2026-12-07',
 'Potentially Fraudulent',
 'Transaction performed from unusual location'),

(5008, 1010, 4,
 '2026-12-09',
 'Potentially Fraudulent',
 'Transaction is significantly above normal amount'),

(5009, 1002, 2,
 '2026-12-01',
 'Potentially Suspicious',
 'Repeated transaction detected within specified period'),

(5010, 1009, 2,
 '2026-12-03',
 'Potentially Suspicious',
 'Repeated transaction detected within specified period');

INSERT INTO FRAUD_ALERT
(alert_id, detection_id, alert_message,
 alert_status, created_at)
VALUES
(6001, 5001,
 'High-value transaction detected.',
 'Unread',
 '2026-12-07 10:15:00'),

(6002, 5002,
 'High-value transaction detected.',
 'Unread',
 '2026-12-08 11:20:00'),

(6003, 5003,
 'High-value transaction detected.',
 'Read',
 '2026-12-08 12:10:00'),

(6004, 5004,
 'High-value transaction detected.',
 'Unread',
 '2026-12-08 12:30:00'),

(6005, 5005,
 'Repeated transaction detected.',
 'Unread',
 '2026-12-08 12:35:00'),

(6006, 5006,
 'Unknown transaction location detected.',
 'Unread',
 '2026-12-08 11:25:00'),

(6007, 5007,
 'Unusual transaction location detected.',
 'Read',
 '2026-12-07 10:20:00'),

(6008, 5008,
 'Very high transaction amount detected.',
 'Unread',
 '2026-12-09 14:10:00');

SHOW TABLES;

DESCRIBE `USER`;

DESCRIBE ADMIN;

DESCRIBE ANALYST;

DESCRIBE ACCOUNT;

DESCRIBE `TRANSACTION`;

DESCRIBE FRAUD_RULE;

DESCRIBE DETECTION_RESULT;

DESCRIBE FRAUD_ALERT;


SELECT * FROM `USER`;

SELECT * FROM ADMIN;

SELECT * FROM ANALYST;

SELECT * FROM ACCOUNT;

SELECT * FROM `TRANSACTION`;

SELECT * FROM FRAUD_RULE;

SELECT * FROM DETECTION_RESULT;

SELECT * FROM FRAUD_ALERT;

SELECT *
FROM `USER`;

SELECT *
FROM ACCOUNT;

SELECT *
FROM `TRANSACTION`;

SELECT *
FROM `TRANSACTION`
WHERE amount > 100000;

SELECT *
FROM `TRANSACTION`
WHERE location = 'Dubai';

SELECT *
FROM FRAUD_RULE
WHERE is_active = TRUE;

SELECT *
FROM `TRANSACTION`
WHERE amount > 100000
AND transaction_type = 'Transfer';

SELECT *
FROM `TRANSACTION`
WHERE location = 'Dubai'
OR location = 'Unknown';

SELECT *
FROM `TRANSACTION`
WHERE NOT transaction_type = 'Payment';

SELECT *
FROM `TRANSACTION`
WHERE amount BETWEEN 5000 AND 150000;

SELECT *
FROM `TRANSACTION`
WHERE location IN ('Dubai', 'Karachi', 'Lahore');

SELECT *
FROM ACCOUNT
WHERE account_holder_name LIKE 'Ali%';

SELECT *
FROM `TRANSACTION`
ORDER BY amount ASC;

SELECT *
FROM `TRANSACTION`
ORDER BY amount DESC;

SELECT DISTINCT location
FROM `TRANSACTION`;

SELECT DISTINCT transaction_type
FROM `TRANSACTION`;

SELECT COUNT(*) AS total_transactions
FROM `TRANSACTION`;

SELECT SUM(amount) AS total_transaction_amount
FROM `TRANSACTION`;

SELECT AVG(amount) AS average_transaction_amount
FROM `TRANSACTION`;

SELECT MIN(amount) AS minimum_transaction_amount
FROM `TRANSACTION`;

SELECT MAX(amount) AS maximum_transaction_amount
FROM `TRANSACTION`;

SELECT location,
       COUNT(*) AS transaction_count
FROM `TRANSACTION`
GROUP BY location;

SELECT transaction_type,
       SUM(amount) AS total_amount
FROM `TRANSACTION`
GROUP BY transaction_type;

SELECT location,
       COUNT(*) AS transaction_count
FROM `TRANSACTION`
GROUP BY location
HAVING COUNT(*) > 1;

SELECT transaction_type,
       SUM(amount) AS total_amount
FROM `TRANSACTION`
GROUP BY transaction_type
HAVING SUM(amount) > 10000;

SELECT location, transaction_type,
COUNT(*) AS total_transactions
FROM `TRANSACTION`
GROUP BY location, transaction_type;

SELECT transaction_id, amount, location
FROM `TRANSACTION`
WHERE amount > (
    SELECT AVG(amount)
    FROM `TRANSACTION`
);

SELECT account_id, account_number, account_holder_name
FROM ACCOUNT
WHERE account_id IN (
    SELECT account_id
    FROM `TRANSACTION`
    WHERE amount = (
        SELECT MAX(amount)
        FROM `TRANSACTION`
    )
);

SELECT user_id, username
FROM `USER`
WHERE user_id IN (
    SELECT user_id
    FROM `TRANSACTION`
    WHERE transaction_id IN (
        SELECT transaction_id
        FROM DETECTION_RESULT
        WHERE result LIKE '%Fraudulent%'
    )
);

SELECT rule_name,
COALESCE(threshold_value, 0) AS threshold
FROM FRAUD_RULE;

SELECT detection_id,
IFNULL(remarks, 'No remarks available') AS remarks
FROM DETECTION_RESULT;

SELECT COUNT(amount) AS number_of_transactions
FROM `TRANSACTION`;

SELECT SUM(amount) AS total_amount
FROM `TRANSACTION`;

SELECT username,
UPPER(username) AS uppercase_username
FROM `USER`;

SELECT username,
LOWER(username) AS lowercase_username
FROM `USER`;

SELECT CONCAT(account_number,  ' - ', account_holder_name) AS account_information
FROM ACCOUNT;

SELECT transaction_id, amount,
ROUND(amount, 0) AS rounded_amount
FROM `TRANSACTION`;

SELECT transaction_id, amount,
ABS(amount - 100000) AS difference_from_limit
FROM `TRANSACTION`;

SELECT transaction_id, transaction_date,
YEAR(transaction_date) AS transaction_year
FROM `TRANSACTION`;

SELECT transaction_id, transaction_date,
MONTH(transaction_date) AS transaction_month
FROM `TRANSACTION`;

SELECT transaction_id, transaction_date,
DATEDIFF('2026-12-11', transaction_date)
AS days_since_transaction
FROM `TRANSACTION`;

UPDATE FRAUD_ALERT
SET alert_status = 'Read'
WHERE alert_id = 6001;

SELECT *
FROM FRAUD_ALERT
WHERE alert_id = 6001;

UPDATE FRAUD_ALERT
SET alert_status = 'Unread'
WHERE alert_id = 6001;

UPDATE FRAUD_RULE
SET is_active = FALSE
WHERE rule_id = 5;

SELECT *
FROM FRAUD_RULE
WHERE rule_id = 5;

UPDATE FRAUD_RULE
SET is_active = TRUE
WHERE rule_id = 5;

DELETE FROM FRAUD_ALERT
WHERE alert_id = 6008;

SELECT *
FROM FRAUD_ALERT;

INSERT INTO FRAUD_ALERT
(alert_id, detection_id, alert_message,
 alert_status, created_at)
VALUES
(6008, 5008,
 'Very high transaction amount detected.',
 'Unread',
 '2026-12-09 14:10:00');

DELETE FROM FRAUD_ALERT
WHERE alert_id = 6007;

SELECT *
FROM FRAUD_ALERT;

INSERT INTO FRAUD_ALERT
(alert_id, detection_id, alert_message,
 alert_status, created_at)
VALUES
(6007, 5007,
 'Unusual transaction location detected.',
 'Read',
 '2026-12-07 10:20:00');

SELECT COUNT(*) AS total_transactions
FROM `TRANSACTION`;

SELECT SUM(amount) AS total_transaction_amount
FROM `TRANSACTION`;

SELECT AVG(amount) AS average_transaction_amount
FROM `TRANSACTION`;

SELECT *
FROM `TRANSACTION`
WHERE amount = (
    SELECT MAX(amount)
    FROM `TRANSACTION`
);

SELECT *
FROM `TRANSACTION`
WHERE amount = (
    SELECT MIN(amount)
    FROM `TRANSACTION`
);

SELECT t.transaction_id,
       t.amount,
       t.transaction_date,
       t.location,
       d.result,
       d.remarks
FROM `TRANSACTION` t
JOIN DETECTION_RESULT d
ON t.transaction_id = d.transaction_id
WHERE d.result LIKE '%Fraudulent%';

SELECT *
FROM `TRANSACTION`
WHERE amount > 100000;

SELECT *
FROM `TRANSACTION`
WHERE location IN ('Dubai', 'Unknown');

SELECT user_id,
       COUNT(*) AS total_transactions
FROM `TRANSACTION`
GROUP BY user_id;

SELECT DISTINCT u.user_id,u.username
FROM `USER` u
JOIN `TRANSACTION` t
ON u.user_id = t.user_id
WHERE t.amount > 100000;

SELECT d.detection_id,
       d.transaction_id,
       d.result,
       f.alert_message,
       f.alert_status
FROM DETECTION_RESULT d
JOIN FRAUD_ALERT f
ON d.detection_id = f.detection_id;

SELECT DISTINCT fr.rule_id,
       fr.rule_name
FROM FRAUD_RULE fr
JOIN DETECTION_RESULT d
ON fr.rule_id = d.rule_id;

SELECT account_id,
       SUM(amount) AS total_amount
FROM `TRANSACTION`
GROUP BY account_id
HAVING SUM(amount) > 100000;

SELECT d.detection_id,d.transaction_id,d.result
FROM DETECTION_RESULT d
LEFT JOIN FRAUD_ALERT f
ON d.detection_id = f.detection_id
WHERE f.alert_id IS NULL;

SELECT alert_status,
       COUNT(*) AS total_alerts
FROM FRAUD_ALERT
GROUP BY alert_status;

SELECT fr.rule_name,
       COUNT(d.detection_id) AS detection_count
FROM FRAUD_RULE fr
LEFT JOIN DETECTION_RESULT d
ON fr.rule_id = d.rule_id
GROUP BY fr.rule_id, fr.rule_name;

SELECT t.transaction_id,
       a.account_number,
       a.account_holder_name,
       t.amount,
       t.transaction_date,
       t.transaction_type,
       t.location
FROM `TRANSACTION` t
JOIN ACCOUNT a
ON t.account_id = a.account_id;

SELECT
    t.transaction_id,
    a.account_number,
    a.account_holder_name,
    t.amount,
    t.transaction_date,
    t.transaction_type,
    t.location,
    fr.rule_name,
    d.result,
    d.remarks,
    fa.alert_message,
    fa.alert_status
FROM `TRANSACTION` t

JOIN ACCOUNT a
ON t.account_id = a.account_id

JOIN DETECTION_RESULT d
ON t.transaction_id = d.transaction_id

JOIN FRAUD_RULE fr
ON d.rule_id = fr.rule_id

LEFT JOIN FRAUD_ALERT fa
ON d.detection_id = fa.detection_id

WHERE d.result LIKE '%Fraudulent%';

SELECT transaction_id,
       amount,
       transaction_type,
       location
FROM `TRANSACTION`
WHERE amount > (
    SELECT AVG(amount)
    FROM `TRANSACTION`
);

SELECT DISTINCT
       u.username,
       u.role
FROM `USER` u
JOIN `TRANSACTION` t
ON u.user_id = t.user_id
JOIN DETECTION_RESULT d
ON t.transaction_id = d.transaction_id
WHERE d.result LIKE '%Fraudulent%';

SELECT
    u.username,
    t.transaction_id,
    t.amount,
    t.location
FROM `USER` u
INNER JOIN `TRANSACTION` t
ON u.user_id = t.user_id;

SELECT
    a.account_number,
    a.account_holder_name,
    t.transaction_id,
    t.amount
FROM ACCOUNT a
INNER JOIN `TRANSACTION` t
ON a.account_id = t.account_id;

SELECT
    d.detection_id,
    d.transaction_id,
    fr.rule_name,
    d.result
FROM DETECTION_RESULT d
INNER JOIN FRAUD_RULE fr
ON d.rule_id = fr.rule_id;

SELECT
    t.transaction_id,
    t.amount,
    fr.rule_name,
    d.result,
    d.remarks
FROM `TRANSACTION` t
JOIN DETECTION_RESULT d
ON t.transaction_id = d.transaction_id
JOIN FRAUD_RULE fr
ON d.rule_id = fr.rule_id;

SELECT transaction_id,
       amount,
       location
FROM `TRANSACTION`
WHERE amount > 100000;

SELECT account_id,
       transaction_date,
       COUNT(*) AS transaction_count
FROM `TRANSACTION`
GROUP BY account_id, transaction_date
HAVING COUNT(*) > 1;

SELECT transaction_id,
       account_id,
       amount,
       location
FROM `TRANSACTION`
WHERE location NOT IN
('Islamabad', 'Rawalpindi', 'Lahore', 'Karachi');

SELECT *
FROM `TRANSACTION`
WHERE location = 'Unknown';

SELECT *
FROM `TRANSACTION`
WHERE amount > 200000;

SELECT *
FROM FRAUD_RULE
WHERE is_active = TRUE;

SELECT DISTINCT
       t.transaction_id,
       t.amount,
       t.location,
       d.result
FROM `TRANSACTION` t
JOIN DETECTION_RESULT d
ON t.transaction_id = d.transaction_id
WHERE d.result = 'Potentially Fraudulent';

SELECT 'USER' AS table_name,
COUNT(*) AS total_records
FROM `USER`
UNION ALL
SELECT 'ADMIN',
COUNT(*)
FROM ADMIN
UNION ALL
SELECT 'ANALYST',
COUNT(*)
FROM ANALYST
UNION ALL
SELECT 'ACCOUNT',
COUNT(*)
FROM ACCOUNT
UNION ALL
SELECT 'TRANSACTION',
COUNT(*)
FROM `TRANSACTION`
UNION ALL
SELECT 'FRAUD_RULE',
COUNT(*)
FROM FRAUD_RULE
UNION ALL
SELECT 'DETECTION_RESULT',
COUNT(*)
FROM DETECTION_RESULT
UNION ALL
SELECT 'FRAUD_ALERT',
COUNT(*)
FROM FRAUD_ALERT;


-- =========================================================
-- REAL-TIME FRAUD DETECTION ADDITIONS
-- These additions run after the original sample data/queries.
-- =========================================================

-- Add an exact transaction timestamp for time-window checks.
ALTER TABLE `TRANSACTION`
ADD COLUMN transaction_datetime DATETIME(6)
NOT NULL DEFAULT CURRENT_TIMESTAMP(6);

-- Existing rows get the time of this import. Use their own date instead, so old
-- transactions do not count as made within the last 10 minutes.
-- (The WHERE is needed because MySQL Workbench blocks updates without a key.)
UPDATE `TRANSACTION`
SET transaction_datetime = transaction_date
WHERE transaction_id > 0;

-- Let MySQL generate IDs for future detection and alert records.
-- Existing primary-key values are retained. FRAUD_ALERT refers to
-- detection_id, so MySQL only allows this change with the checks off.
SET FOREIGN_KEY_CHECKS = 0;

ALTER TABLE DETECTION_RESULT
MODIFY detection_id INT NOT NULL AUTO_INCREMENT;

ALTER TABLE FRAUD_ALERT
MODIFY alert_id INT NOT NULL AUTO_INCREMENT;

SET FOREIGN_KEY_CHECKS = 1;

-- The procedures and triggers below are also in app/routines.sql,
-- so change both together.
DELIMITER $$

DROP TRIGGER IF EXISTS trg_realtime_fraud_detection$$
DROP TRIGGER IF EXISTS trg_recheck_updated_transaction$$
DROP TRIGGER IF EXISTS trg_admin_role$$
DROP TRIGGER IF EXISTS trg_analyst_role$$
DROP PROCEDURE IF EXISTS detect_fraud$$
DROP PROCEDURE IF EXISTS create_detection$$

-- Save one detection result and its alert.
-- Each rule is recorded at most once per transaction.
CREATE PROCEDURE create_detection(
    IN p_transaction_id INT,
    IN p_rule_id INT,
    IN p_result VARCHAR(50),
    IN p_remarks VARCHAR(255),
    IN p_message VARCHAR(255)
)
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM DETECTION_RESULT
        WHERE transaction_id = p_transaction_id
          AND rule_id = p_rule_id
    ) THEN
        INSERT INTO DETECTION_RESULT
            (transaction_id, rule_id, detection_date, result, remarks)
        VALUES
            (p_transaction_id, p_rule_id, CURRENT_DATE, p_result, p_remarks);

        INSERT INTO FRAUD_ALERT
            (detection_id, alert_message, alert_status, created_at)
        VALUES
            (LAST_INSERT_ID(), p_message, 'Unread', NOW());
    END IF;
END$$

-- Check one transaction against every active rule.
-- An inactive rule or an empty threshold gives NULL, so it flags nothing.
CREATE PROCEDURE detect_fraud(IN p_transaction_id INT)
BEGIN
    DECLARE v_account_id INT;
    DECLARE v_amount DECIMAL(12,2);
    DECLARE v_location VARCHAR(50);
    DECLARE v_datetime DATETIME(6);
    DECLARE v_count INT DEFAULT 0;

    SELECT account_id, amount, location, transaction_datetime
    INTO v_account_id, v_amount, v_location, v_datetime
    FROM `TRANSACTION`
    WHERE transaction_id = p_transaction_id;

    -- Rule 1: Amount Limit
    IF v_amount > (
        SELECT threshold_value FROM FRAUD_RULE
        WHERE rule_id = 1 AND is_active = TRUE
    ) THEN
        CALL create_detection(p_transaction_id, 1,
            'Potentially Fraudulent',
            'Transaction exceeds amount limit',
            'High-value transaction detected.');
    END IF;

    -- Rule 2: Repeated Transactions.
    -- threshold_value is the number of transactions on one account within
    -- 10 minutes, including the current one.
    SELECT COUNT(*) INTO v_count
    FROM `TRANSACTION`
    WHERE account_id = v_account_id
      AND transaction_datetime
          BETWEEN v_datetime - INTERVAL 10 MINUTE AND v_datetime;

    IF v_count >= (
        SELECT threshold_value FROM FRAUD_RULE
        WHERE rule_id = 2 AND is_active = TRUE
    ) THEN
        CALL create_detection(p_transaction_id, 2,
            'Potentially Suspicious',
            'Repeated transaction detected within 10 minutes',
            'Repeated transaction detected.');
    END IF;

    -- Rule 3: Unusual Location.
    -- These are the usual locations; adjust the list to match your branches.
    IF v_location NOT IN
        ('Islamabad', 'Rawalpindi', 'Lahore', 'Karachi', 'Unknown')
       AND EXISTS (
        SELECT 1 FROM FRAUD_RULE
        WHERE rule_id = 3 AND is_active = TRUE
    ) THEN
        CALL create_detection(p_transaction_id, 3,
            'Potentially Suspicious',
            'Transaction performed from unusual location',
            'Unusual transaction location detected.');
    END IF;

    -- Rule 4: Very High Amount
    IF v_amount > (
        SELECT threshold_value FROM FRAUD_RULE
        WHERE rule_id = 4 AND is_active = TRUE
    ) THEN
        CALL create_detection(p_transaction_id, 4,
            'Potentially Fraudulent',
            'Transaction exceeds very high amount threshold',
            'Very high transaction amount detected.');
    END IF;

    -- Rule 5: Unknown Location
    IF v_location = 'Unknown'
       AND EXISTS (
        SELECT 1 FROM FRAUD_RULE
        WHERE rule_id = 5 AND is_active = TRUE
    ) THEN
        CALL create_detection(p_transaction_id, 5,
            'Potentially Suspicious',
            'Transaction performed from unknown location',
            'Unknown transaction location detected.');
    END IF;
END$$

-- Analyze every new transaction.
CREATE TRIGGER trg_realtime_fraud_detection
AFTER INSERT ON `TRANSACTION`
FOR EACH ROW
    CALL detect_fraud(NEW.transaction_id)$$

-- Analyze again after an edit, so that changing an amount or location
-- cannot be used to avoid detection.
CREATE TRIGGER trg_recheck_updated_transaction
AFTER UPDATE ON `TRANSACTION`
FOR EACH ROW
    CALL detect_fraud(NEW.transaction_id)$$

-- Disjoint specialization: a user is an Admin or an Analyst, never both.
CREATE TRIGGER trg_admin_role
BEFORE INSERT ON ADMIN
FOR EACH ROW
BEGIN
    IF EXISTS (
        SELECT 1 FROM `USER`
        WHERE user_id = NEW.user_id AND role <> 'Admin'
    ) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Only a user with the role Admin can have an ADMIN record.';
    END IF;
END$$

CREATE TRIGGER trg_analyst_role
BEFORE INSERT ON ANALYST
FOR EACH ROW
BEGIN
    IF EXISTS (
        SELECT 1 FROM `USER`
        WHERE user_id = NEW.user_id AND role <> 'Analyst'
    ) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Only a user with the role Analyst can have an ANALYST record.';
    END IF;
END$$

DELIMITER ;
