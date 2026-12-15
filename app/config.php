<?php
// MySQL connection. The defaults match a new XAMPP installation.
// If your MySQL root user has a password, set the environment variable
// BANKGUARD_DB_PASSWORD. Only write it in 'pass' if this copy is not in Git.
return [
    'host' => getenv('BANKGUARD_DB_HOST') ?: '127.0.0.1',
    'port' => getenv('BANKGUARD_DB_PORT') ?: '3306',
    'user' => getenv('BANKGUARD_DB_USER') ?: 'root',
    'pass' => getenv('BANKGUARD_DB_PASSWORD') ?: '',
    'name' => 'BankingFraudDetection',
];
