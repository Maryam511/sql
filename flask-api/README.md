# Flask API

A separate version of the fraud detection API, written in Python with Flask and SQLite. It needs no MySQL and no web server. The web app in `app/` does not use it, and the two do not share any data.

## Run it on Windows

Open PowerShell in this folder:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt

$env:ADMIN_USERNAME = "admin"
$env:ADMIN_PASSWORD = "choose your own password"
python app.py
```

Then open <http://127.0.0.1:5000/api/health>. It should answer with the status `ok`.

If PowerShell blocks the activation script, use Command Prompt instead: run `.venv\Scripts\activate.bat`, and set the variables with `set ADMIN_USERNAME=admin` and `set ADMIN_PASSWORD=...`.

The first run creates the database file `BankingFraudDetection.db` next to `app.py`, with the five fraud rules and this administrator. The two variables are only used while there are no users.

## Optional settings

| Environment variable | Effect |
|---|---|
| `SECRET_KEY` | Set it to a long random value to keep people logged in when the API restarts. Never share it |
| `FLASK_DEBUG=1` | Turns on debug mode. Only for development |

## Endpoints

Send data as JSON. Everything except `health` and `login` requires a login.

| Request | Allowed for | Purpose |
|---|---|---|
| `GET /api/health` | Everyone | Check that the API is running |
| `POST /api/login` | Everyone | Log in with `username` and `password` |
| `POST /api/logout` | Any user | Log out |
| `GET /api/me` | Any user | The user who is logged in |
| `POST /api/users` | Admin | Create a user |
| `POST /api/accounts` | Admin | Create an account |
| `GET /api/transactions` | Any user | List transactions |
| `POST /api/transactions` | Any user | Save a transaction and check it for fraud |
| `GET /api/transactions/<id>` | Any user | One transaction with its detection results |
| `GET /api/alerts` | Any user | List alerts |
| `PATCH /api/alerts/<id>` | Any user | Mark an alert as `Read` or `Unread` |
| `GET /api/fraud-rules` | Any user | List the fraud rules |
| `PATCH /api/fraud-rules/<id>` | Admin | Switch a rule on or off |
| `GET /api/reports/summary` | Any user | Totals for transactions, alerts and detections |

## Use it from a web page

Put the page in a folder named `static` next to `app.py` and open `http://127.0.0.1:5000/static/yourpage.html`. The page can then call `fetch("/api/...")`, and the browser sends the login cookie by itself. A page opened as a file or from another port cannot use this API, because browsers block it.
