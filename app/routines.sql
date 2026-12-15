-- Real-time fraud detection. The same code is at the end of
-- database/BankingFraudDetection.sql, so change both together.
--
-- The app runs this file once, when it prepares the database. To apply a later
-- change, run DROP TRIGGER trg_analyst_role; in MySQL and reload the page.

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
