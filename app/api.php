<?php
declare(strict_types=1);

require __DIR__ . '/database.php';

// The fields each table accepts and what they must contain. The first field is
// the primary key. ADMIN and ANALYST rows are saved together with their USER.
const FIELDS = [
    'USER' => ['user_id' => 'id', 'username' => 'text', 'password' => 'password', 'role' => ['Admin', 'Analyst'], 'admin_level' => 'text', 'department' => 'text'],
    'ACCOUNT' => ['account_id' => 'id', 'account_number' => 'text', 'account_holder_name' => 'text', 'location' => 'text'],
    'TRANSACTION' => ['transaction_id' => 'id', 'account_id' => 'id', 'amount' => 'amount', 'transaction_date' => 'date', 'transaction_type' => ['Payment', 'Transfer'], 'location' => 'text'],
    'FRAUD_RULE' => ['rule_id' => 'id', 'rule_name' => 'text', 'description' => 'text', 'threshold_value' => 'number', 'is_active' => 'bool'],
    'DETECTION_RESULT' => ['detection_id' => 'id', 'transaction_id' => 'id', 'rule_id' => 'id', 'detection_date' => 'date', 'result' => ['Potentially Fraudulent', 'Potentially Suspicious'], 'remarks' => 'text'],
    'FRAUD_ALERT' => ['alert_id' => 'id', 'detection_id' => 'id', 'alert_message' => 'text', 'alert_status' => ['Unread', 'Read'], 'created_at' => 'datetime'],
];
const OPTIONAL = ['threshold_value', 'remarks', 'admin_level', 'department'];

// Admins may change everything. Analysts may only do this:
const ANALYST_RIGHTS = [
    'TRANSACTION' => ['POST'],
    'DETECTION_RESULT' => ['POST', 'PUT'],
    'FRAUD_ALERT' => ['POST', 'PUT'],
];

const QUERIES = [
    'all' => "SELECT * FROM `TRANSACTION`",
    'high' => "SELECT * FROM `TRANSACTION` WHERE amount > 100000",
    'locations' => "SELECT * FROM `TRANSACTION` WHERE location IN ('Dubai', 'Unknown')",
    'sort' => "SELECT * FROM `TRANSACTION` ORDER BY amount DESC",
    'distinct' => "SELECT DISTINCT location FROM `TRANSACTION`",
    'aggregate' => "SELECT COUNT(*) AS total_transactions, SUM(amount) AS total_amount, AVG(amount) AS average_amount FROM `TRANSACTION`",
    'group' => "SELECT location, COUNT(*) AS transaction_count FROM `TRANSACTION` GROUP BY location HAVING COUNT(*) > 1",
    'join' => "SELECT t.transaction_id, t.amount, t.location, d.result, d.remarks FROM `TRANSACTION` t JOIN DETECTION_RESULT d ON t.transaction_id=d.transaction_id WHERE d.result LIKE '%Fraudulent%'",
    'accountjoin' => "SELECT t.transaction_id, a.account_number, a.account_holder_name, t.amount, t.location FROM `TRANSACTION` t JOIN ACCOUNT a ON t.account_id=a.account_id",
    'alertjoin' => "SELECT d.detection_id, d.transaction_id, d.result, f.alert_message, f.alert_status FROM DETECTION_RESULT d JOIN FRAUD_ALERT f ON d.detection_id=f.detection_id",
    'subquery' => "SELECT transaction_id, amount, location FROM `TRANSACTION` WHERE amount > (SELECT AVG(amount) FROM `TRANSACTION`)",
    'active' => "SELECT * FROM FRAUD_RULE WHERE is_active = TRUE",
    'unknown' => "SELECT * FROM `TRANSACTION` WHERE location = 'Unknown'",
    'byuser' => "SELECT user_id, COUNT(*) AS total_transactions FROM `TRANSACTION` GROUP BY user_id",
    'counts' => "SELECT 'USER' AS table_name, COUNT(*) AS total_records FROM `USER` UNION ALL SELECT 'ADMIN', COUNT(*) FROM ADMIN UNION ALL SELECT 'ANALYST', COUNT(*) FROM ANALYST UNION ALL SELECT 'ACCOUNT', COUNT(*) FROM ACCOUNT UNION ALL SELECT 'TRANSACTION', COUNT(*) FROM `TRANSACTION` UNION ALL SELECT 'FRAUD_RULE', COUNT(*) FROM FRAUD_RULE UNION ALL SELECT 'DETECTION_RESULT', COUNT(*) FROM DETECTION_RESULT UNION ALL SELECT 'FRAUD_ALERT', COUNT(*) FROM FRAUD_ALERT",
];

// An error whose message is meant for the user. Its code is the HTTP status.
final class UserError extends RuntimeException {}

function fail(string $message, int $status = 400): never {
    throw new UserError($message, $status);
}

function respond(int $status, bool $ok, mixed $data, string $message = ''): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode(['ok' => $ok, 'data' => $data, 'message' => $message], JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
}

function fetchOne(PDO $db, string $sql, array $values): array|false {
    $statement = $db->prepare($sql);
    $statement->execute($values);
    return $statement->fetch();
}

function execute(PDO $db, string $sql, array $values): void {
    $db->prepare($sql)->execute($values);
}

// ---------------------------------------------------------------- validation

function cleanValue(string $field, string|array $type, mixed $value): mixed {
    if (is_array($type)) {
        if (!in_array($value, $type, true)) fail("$field must be one of: " . implode(', ', $type) . '.');
        return $value;
    }
    if (is_string($value) && $type !== 'password') $value = trim($value);
    if ($value === null || $value === '') {
        if (in_array($field, OPTIONAL, true)) return null;
        fail("$field is required.");
    }
    switch ($type) {
        case 'id':
            $id = filter_var($value, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 2147483647]]);
            if ($id === false) fail("$field must be a positive whole number.");
            return $id;
        case 'amount':
        case 'number':
            $number = is_numeric($value) ? round((float)$value, 2) : -1;
            if ($number < 0 || $number > 9999999999.99) fail("$field must be a number from 0 to 9,999,999,999.99.");
            if ($type === 'amount' && $number == 0) fail("$field must be greater than zero.");
            return $number;
        case 'bool':
            $bool = filter_var($value, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
            if ($bool === null) fail("$field must be true or false.");
            return (int)$bool;
        case 'date':
        case 'datetime':
            $format = $type === 'date' ? 'Y-m-d' : 'Y-m-d H:i:s';
            $date = is_string($value) ? DateTime::createFromFormat("!$format", $value) : false;
            if (!$date || $date->format($format) !== $value) fail("$field is not a valid date.");
            return $value;
        case 'password':
            if (!is_string($value) || strlen($value) < 8) fail('The password must have at least 8 characters.');
            return $value;
        default:
            if (!is_string($value) && !is_numeric($value)) fail("$field must be text.");
            return (string)$value;
    }
}

// Returns only known fields, so nothing else from the request reaches the SQL.
function clean(string $table, array $input, bool $isNew): array {
    $clean = [];
    foreach (FIELDS[$table] as $field => $type) {
        if (array_key_exists($field, $input)) $clean[$field] = cleanValue($field, $type, $input[$field]);
        elseif ($isNew && !in_array($field, OPTIONAL, true)) fail("$field is required.");
    }
    return $clean;
}

// --------------------------------------------------------------------- login

// Read from the database every time, so a changed role applies immediately.
function currentUser(PDO $db): ?array {
    if (!isset($_SESSION['user_id'])) return null;
    return fetchOne($db, 'SELECT user_id, username, role FROM `USER` WHERE user_id = ?', [$_SESSION['user_id']]) ?: null;
}

function startSession(int $userId): void {
    session_regenerate_id(true);
    $_SESSION['user_id'] = $userId;
}

// The sample users have placeholder hashes, so nobody can log in at first.
// Returns the administrator who must choose a password, or null if one has.
function adminWithoutPassword(PDO $db): ?array {
    $admins = $db->query("SELECT user_id, username, password_hash FROM `USER` WHERE role = 'Admin' ORDER BY user_id")->fetchAll();
    foreach ($admins as $admin) {
        if (password_get_info($admin['password_hash'])['algo']) return null;
    }
    return $admins[0] ?? null;
}

function setUp(PDO $db, array $input): void {
    $admin = adminWithoutPassword($db);
    if (!$admin) fail('Setup is already done. Please log in.', 409);
    if (!in_array($_SERVER['REMOTE_ADDR'], ['127.0.0.1', '::1'], true)) {
        fail('First-time setup must be done on the computer that runs the server.', 403);
    }
    $password = cleanValue('password', 'password', $input['password'] ?? null);
    execute($db, 'UPDATE `USER` SET password_hash = ? WHERE user_id = ?', [password_hash($password, PASSWORD_DEFAULT), $admin['user_id']]);
    startSession((int)$admin['user_id']);
}

function logIn(PDO $db, array $input): void {
    $username = $input['username'] ?? null;
    $password = $input['password'] ?? null;
    if (!is_string($username) || !is_string($password)) fail('Username and password are required.');
    $user = fetchOne($db, 'SELECT user_id, password_hash FROM `USER` WHERE username = ?', [trim($username)]);
    if (!$user || !password_verify($password, $user['password_hash'])) fail('Invalid username or password.', 401);
    startSession((int)$user['user_id']);
}

// ------------------------------------------------------------------- records

function allTables(PDO $db): array {
    $result = [];
    foreach (TABLES as $table) {
        $columns = $table === 'USER' ? 'user_id, username, role' : '*';
        $result[$table] = $db->query("SELECT $columns FROM `$table`")->fetchAll();
    }
    return $result;
}

function changeRecord(PDO $db, array $me, string $method, array $input): void {
    $table = $_GET['table'] ?? '';
    if (!is_string($table) || !isset(FIELDS[$table])) fail('Invalid table.');
    if ($me['role'] !== 'Admin' && !in_array($method, ANALYST_RIGHTS[$table] ?? [], true)) {
        fail('Your role is not allowed to do this.', 403);
    }
    $key = array_key_first(FIELDS[$table]);
    $id = cleanValue($key, 'id', $method === 'DELETE' ? ($_GET['id'] ?? null) : ($input[$key] ?? null));
    if ($method !== 'POST' && !fetchOne($db, "SELECT 1 FROM `$table` WHERE `$key` = ?", [$id])) fail('Record not found.', 404);

    if ($method === 'DELETE') {
        if ($table === 'USER') deleteUser($db, $me, $id);
        else execute($db, "DELETE FROM `$table` WHERE `$key` = ?", [$id]);
        return;
    }
    $isNew = $method === 'POST';
    if ($table === 'USER') {
        saveUser($db, $me, $id, $input, $isNew);
        return;
    }
    $data = clean($table, $input, $isNew);
    if (!$isNew) unset($data[$key]);
    if (!$data) fail('There is nothing to update.');
    if ($table === 'TRANSACTION' && $isNew) $data['user_id'] = $me['user_id'];

    $set = array_map(fn($column) => "`$column` = ?", array_keys($data));
    $values = array_values($data);
    if ($table === 'TRANSACTION' && isset($data['transaction_date'])) {
        // Keep the time on the transaction's own date, so entering old records
        // one after another does not look like repeated transactions.
        $set[] = 'transaction_datetime = TIMESTAMP(?, ' . ($isNew ? 'CURRENT_TIME(6)' : 'TIME(transaction_datetime)') . ')';
        $values[] = $data['transaction_date'];
    }
    $set = implode(', ', $set);
    if ($isNew) execute($db, "INSERT INTO `$table` SET $set", $values);
    else execute($db, "UPDATE `$table` SET $set WHERE `$key` = ?", [...$values, $id]);
}

// Saves the USER row and its one ADMIN or ANALYST row together.
function saveUser(PDO $db, array $me, int $id, array $input, bool $isNew): void {
    if (!$isNew && ($input['password'] ?? '') === '') unset($input['password']);
    $data = clean('USER', $input, $isNew);
    $role = $data['role'] ?? fetchOne($db, 'SELECT role FROM `USER` WHERE user_id = ?', [$id])['role'];
    if ($id === (int)$me['user_id'] && $role !== $me['role']) fail('You cannot change your own role.', 409);
    [$profile, $column] = $role === 'Admin' ? ['ADMIN', 'admin_level'] : ['ANALYST', 'department'];
    if (!isset($data[$column])) fail("$column is required for the role $role.");

    $user = array_intersect_key($data, ['username' => 1, 'role' => 1]);
    if (isset($data['password'])) $user['password_hash'] = password_hash($data['password'], PASSWORD_DEFAULT);
    $set = implode(', ', array_map(fn($name) => "`$name` = ?", array_keys($user)));

    inTransaction($db, function () use ($db, $id, $isNew, $user, $set, $profile, $column, $data) {
        if ($isNew) execute($db, "INSERT INTO `USER` SET $set, user_id = ?", [...array_values($user), $id]);
        elseif ($user) execute($db, "UPDATE `USER` SET $set WHERE user_id = ?", [...array_values($user), $id]);
        execute($db, 'DELETE FROM ADMIN WHERE user_id = ?', [$id]);
        execute($db, 'DELETE FROM ANALYST WHERE user_id = ?', [$id]);
        execute($db, "INSERT INTO $profile (user_id, $column) VALUES (?, ?)", [$id, $data[$column]]);
    });
}

function deleteUser(PDO $db, array $me, int $id): void {
    if ($id === (int)$me['user_id']) fail('You cannot delete your own user.', 409);
    inTransaction($db, function () use ($db, $id) {
        foreach (['ADMIN', 'ANALYST', 'USER'] as $table) execute($db, "DELETE FROM `$table` WHERE user_id = ?", [$id]);
    });
}

// ------------------------------------------------------------------ requests

function describeDatabaseError(PDOException $e): array {
    if (!extension_loaded('pdo_mysql')) {
        return [500, 'PHP needs its pdo_mysql extension. Enable it in php.ini and restart the server.'];
    }
    $code = (int)($e->errorInfo[1] ?? $e->getCode());
    return match ($code) {
        1045 => [500, 'MySQL rejected the username or password. README.md explains how to set them.'],
        2002 => [500, 'Cannot connect to MySQL. Check that it is running and that config.php is correct.'],
        1062 => [409, 'A record with that ID or unique value already exists.'],
        1451 => [409, 'This record cannot be deleted because other records refer to it. Delete those first.'],
        1452 => [400, 'The record refers to an ID that does not exist.'],
        1406 => [400, 'One of the values is too long.'],
        1644 => [409, $e->errorInfo[2]], // raised by our own triggers
        default => [500, "Database error $code. See the PHP error log for details."],
    };
}

function handle(PDO $db, string $method, string $action, array $input): mixed {
    $me = currentUser($db);
    switch ("$method $action") {
        case 'GET session':
            return ['user' => $me, 'setup_username' => $me ? null : (adminWithoutPassword($db)['username'] ?? null)];
        case 'POST setup':
            setUp($db, $input);
            return currentUser($db);
        case 'POST login':
            logIn($db, $input);
            return currentUser($db);
        case 'POST logout':
            $_SESSION = [];
            session_destroy();
            return null;
    }
    if (!$me) fail('Please log in first.', 401);
    switch ("$method $action") {
        case 'GET all':
            return allTables($db);
        case 'GET query':
            $key = $_GET['key'] ?? '';
            if (!is_string($key) || !isset(QUERIES[$key])) fail('Unknown query.');
            return $db->query(QUERIES[$key])->fetchAll();
        case 'POST reset':
            if ($me['role'] !== 'Admin') fail('Your role is not allowed to do this.', 403);
            resetSampleData($db);
            return null;
        case 'POST crud':
        case 'PUT crud':
        case 'DELETE crud':
            changeRecord($db, $me, $method, $input);
            return null;
    }
    fail('Unknown API request.', 404);
}

ini_set('display_errors', '0'); // errors go to the PHP log, not into the JSON
try {
    $method = $_SERVER['REQUEST_METHOD'];
    $input = [];
    if ($method !== 'GET') {
        // Other websites cannot send this content type here without permission,
        // so they cannot make changes using a logged-in user's browser.
        if (!str_starts_with(strtolower($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json')) fail('Changes must be sent as JSON.', 415);
        $input = json_decode(file_get_contents('php://input') ?: '{}', true);
        if (!is_array($input)) fail('The request is not valid JSON.');
    }
    session_name('bankguard');
    session_set_cookie_params(['httponly' => true, 'samesite' => 'Strict']);
    session_start();
    respond(200, true, handle(connect(), $method, (string)($_GET['action'] ?? ''), $input));
} catch (UserError $e) {
    respond($e->getCode(), false, null, $e->getMessage());
} catch (PDOException $e) {
    error_log((string)$e);
    [$status, $message] = describeDatabaseError($e);
    respond($status, false, null, $message);
} catch (Throwable $e) {
    error_log((string)$e);
    respond(500, false, null, 'Server error. See the PHP error log for details.');
}
