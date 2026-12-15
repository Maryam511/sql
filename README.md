# BankGuard: Banking Fraud Detection System

BankGuard stores banking transactions, checks each one against five fraud rules, and raises an alert for every rule it breaks. It is a web app written in PHP with a MySQL database. The requirements and the database design are in the [project report](docs/DBMS_Report_v1.0.docx).

## Try it without installing anything

Open `app/index.html` in a browser. This demo has the same screens and fraud rules, but no login, and it keeps its data in your browser instead of MySQL. Use **View as** at the top to switch between Admins and Analysts.

## Run the full app

### With XAMPP

1. Copy the `app` folder to `C:\xampp\htdocs\` and rename the copy to `bankguard`.
2. Start Apache and MySQL in the XAMPP Control Panel.
3. Open <http://localhost/bankguard/>.

A new XAMPP installation has no MySQL password. If you have set one, put it in `config.php` in that copy.

### With PHP and MySQL installed separately

You need MySQL 8.0, and PHP 8.1 or newer with its `pdo_mysql` extension enabled. In PowerShell, in this folder:

```powershell
$env:BANKGUARD_DB_PASSWORD = "your MySQL root password"
php -S 127.0.0.1:8000 -t app
```

Then open <http://127.0.0.1:8000/>.

This is the setup the app was tested with (PHP 8.4, MySQL 8.0). XAMPP uses MariaDB instead of MySQL, and the app has not been tested on it yet.

### First login

On first use the app creates the `BankingFraudDetection` database with the report's tables and sample data. It then asks you to choose a password for the administrator `admin_ali`. This step only works on the computer that runs the server.

The other sample users can log in once an Admin gives them a password under **Users & Roles → Edit**.

### The database

- You can also create the database yourself by running `database/BankingFraudDetection.sql` in MySQL Workbench. The app then uses it.
- A database made by an earlier version of this project is updated when the app first opens it. Its records are kept.
- To bring back the sample data, an Admin can choose **Database Explorer → Reset sample data**. This deletes all other records.

## What is in this folder

| Path | Contents |
|---|---|
| `app/` | The web app, and the only folder needed to run it |
| `app/index.html`, `app/assets/` | The interface. `demo.js` takes the place of the server in the demo |
| `app/api.php` | Login, permissions, input checks and all database requests |
| `app/database.php` | Connects to MySQL and creates or updates the database |
| `app/routines.sql` | The fraud detection itself, as stored procedures and triggers |
| `app/config.php` | Connection settings |
| `database/` | The complete database as one script, including the report's queries |
| `docs/` | The project report |
| `flask-api/` | A separate API written in Python with SQLite. The web app does not use it |

## Roles

| | Admin | Analyst |
|---|---|---|
| View all records | Yes | Yes |
| Add transactions | Yes | Yes |
| Record detection results, review alerts | Yes | Yes |
| Edit or delete transactions | Yes | No |
| Manage accounts, users and fraud rules | Yes | No |

## Fraud rules

| Rule | Flags a transaction when | Result |
|---|---|---|
| 1. Amount limit | the amount is above 100,000 | Potentially Fraudulent |
| 2. Repeated transaction | it is at least the 2nd on the account within 10 minutes | Potentially Suspicious |
| 3. Unusual location | the location is not Islamabad, Rawalpindi, Lahore, Karachi or Unknown | Potentially Suspicious |
| 4. Very high amount | the amount is above 200,000 | Potentially Fraudulent |
| 5. Unknown location | the location is Unknown | Potentially Suspicious |

An Admin can change the limits of rules 1, 2 and 4 and switch any rule on or off.

## Where the report's requirements are met

| Requirement | Where |
|---|---|
| FR-01 Authorized access | Login page. Permissions are checked in `app/api.php` |
| FR-02, FR-03 Enter and validate transactions | **Transactions → Insert transaction**. Checked by `cleanValue` in `app/api.php` |
| FR-04 to FR-07 Analyze, flag and classify | `detect_fraud` in `app/routines.sql`, run by triggers on every insert and edit |
| FR-08 Show alerts | Right after saving, on the Overview page and under **Fraud Alerts** |
| FR-09 Transaction details with detection results | The **View** button on any transaction, alert or detection |
