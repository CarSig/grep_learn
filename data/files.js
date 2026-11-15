// Mock project files searched by the trainer. Path -> content.
(function () {
  const f = (s) => s.replace(/^\n/, '');

  window.MOCK_FILES = {
    'logs/server.log': f(String.raw`
2026-10-01 08:00:01 INFO  [web] GET /index.html 200 192.168.1.10 12ms
2026-10-01 08:00:03 INFO  [web] GET /css/main.css 200 192.168.1.10 4ms
2026-10-01 08:00:07 INFO  [api] GET /api/users 200 10.0.0.5 48ms
2026-10-01 08:01:15 WARN  [db] Slow query on table orders 1532ms
2026-10-01 08:01:16 INFO  [api] GET /api/orders 200 10.0.0.5 1610ms
2026-10-01 08:02:44 ERROR [api] POST /api/login 500 172.16.4.21 Database connection timeout
2026-10-01 08:02:45 INFO  [db] Reconnecting to database (attempt 1)
2026-10-01 08:02:47 INFO  [db] Connection restored
2026-10-01 08:03:10 INFO  [web] GET /about.html 200 192.168.1.33 9ms
2026-10-01 08:04:02 WARN  [web] GET /old-page.html 404 192.168.1.33 3ms
2026-10-01 08:05:30 INFO  [api] POST /api/orders 201 10.0.0.7 87ms
2026-10-01 08:06:12 ERROR [payment] Card declined for order 10452
2026-10-01 08:06:13 INFO  [payment] Retry scheduled for order 10452
2026-10-01 08:07:55 INFO  [api] GET /api/products 200 10.0.0.5 33ms
2026-10-01 08:09:01 WARN  [cache] Cache miss rate above 40%
2026-10-01 08:10:20 INFO  [web] GET /index.html 200 203.0.113.8 11ms
2026-10-01 08:11:42 ERROR [web] GET /admin 403 203.0.113.8 Forbidden
2026-10-01 08:11:43 ERROR [web] GET /admin/config 403 203.0.113.8 Forbidden
2026-10-01 08:12:05 INFO  [api] DELETE /api/orders/10452 204 10.0.0.7 21ms
2026-10-01 08:13:30 INFO  [scheduler] Nightly backup started
2026-10-01 08:15:59 INFO  [scheduler] Nightly backup finished in 149s
2026-10-01 08:16:00 WARN  [disk] Disk usage at 85% on /var
2026-10-01 08:17:21 INFO  [api] GET /api/users/42 200 10.0.0.5 15ms
2026-10-01 08:18:03 ERROR [db] Deadlock detected on table orders
2026-10-01 08:18:04 INFO  [db] Transaction retried successfully
2026-10-01 08:19:00 INFO  [api] client reported error code E42 (ignored)
2026-10-01 08:20:10 INFO  [web] GET /contact.html 200 192.168.1.47 8ms
2026-10-01 08:21:37 WARN  [auth] Token expires in 5 minutes for user mila
2026-10-01 08:22:50 INFO  [api] PUT /api/users/42 200 10.0.0.5 40ms
2026-10-01 08:24:18 ERROR [api] GET /api/reports 500 10.0.0.9 NullPointerException in ReportService
2026-10-01 08:25:00 INFO  [scheduler] Cleanup job started
2026-10-01 08:25:02 INFO  [scheduler] Cleanup job finished in 2s
2026-10-01 08:26:44 WARN  [disk] Disk usage at 91% on /var
2026-10-01 08:27:30 INFO  [web] GET /index.html 200 192.168.1.10 10ms
2026-10-01 08:28:15 ERROR [disk] Disk full on /var/log
2026-10-01 08:28:16 INFO  [disk] Rotating logs
2026-10-01 08:29:00 INFO  [monitor] ERRORS in last hour: 6
2026-10-01 08:30:00 INFO  [web] Server shutting down for maintenance
`),

    'logs/auth.log': f(String.raw`
Oct 01 07:58:12 sshd[2101]: Accepted password for ana from 192.168.1.10 port 52144
Oct 01 08:02:31 sshd[2133]: Failed password for root from 45.33.12.9 port 40112
Oct 01 08:02:33 sshd[2133]: Failed password for root from 45.33.12.9 port 40114
Oct 01 08:02:36 sshd[2133]: Failed password for admin from 45.33.12.9 port 40120
Oct 01 08:05:02 sshd[2150]: Accepted publickey for mila from 10.0.0.7 port 60001
Oct 01 08:09:47 sudo: mila : TTY=pts/0 ; PWD=/home/mila ; USER=root ; COMMAND=/usr/bin/systemctl restart nginx
Oct 01 08:11:05 sshd[2177]: Failed password for invalid user test from 203.0.113.8 port 33010
Oct 01 08:11:09 sshd[2177]: Failed password for invalid user oracle from 203.0.113.8 port 33012
Oct 01 08:14:20 sshd[2190]: Accepted password for ivan from 192.168.1.33 port 51520
Oct 01 08:20:55 sudo: ivan : 3 incorrect password attempts ; TTY=pts/1 ; USER=root ; COMMAND=/bin/cat /etc/shadow
Oct 01 08:23:40 sshd[2210]: Accepted publickey for ana from 192.168.1.10 port 52190
Oct 01 08:26:01 sshd[2101]: session closed for user ana
Oct 01 08:29:13 sshd[2231]: Failed password for root from 45.33.12.9 port 40388
Oct 01 08:30:30 sshd[2150]: session closed for user mila
`),

    'users.csv': f(String.raw`
id,name,email,role,country
1,Ana Kovac,ana.kovac@example.com,admin,HR
2,Ivan Horvat,ivan.horvat@example.com,developer,HR
3,Mila Novak,mila@example.org,developer,SI
4,John Smith,john.smith@example.com,support,US
5,Emma Brown,emma.b@example.co.uk,manager,UK
6,Luka Babic,luka.babic@example.com,developer,HR
7,Sara Jones,sara.jones@example,support,US
8,Marko Petrov,marko@example.com,admin,RS
9,Lena Fischer,lena.fischer@example.de,developer,DE
10,Tom Admin,tom@example.com,intern,US
11,Nina Lukic,nina@example.com,sysadmin,HR
`),

    'notes/todo.txt': f(String.raw`
Shopping list and work notes
============================

TODO: renew SSL certificate before Nov 15
todo: buy coffee beans
Call the bank about card 4111-1111-1111-1111
FIXME: login page crashes on empty password
Todo - book dentist appointment
Meeting with Ana on 2026-10-14 at 10:30
DONE: migrate database to new server
TODO: write blog post about grep

Phone: +385 91 234 5678
Backup phone: 091-234-5679
Remember: the colour of the new logo is #3366ff
FIXME: typo in footer (color vs colour)
`),

    'src/app.py': f(String.raw`
import os
import sys
from utils import load_config, parse_date

# TODO: move to settings
DEBUG = True
PORT = 8080


def main():
    config = load_config("config/app.conf")
    if DEBUG:
        print("Starting in debug mode")
    start_server(config, PORT)


def start_server(config, port):
    # FIXME: handle port already in use
    print(f"Listening on {port}")


def handle_request(request):
    try:
        return route(request)
    except Exception as error:
        print("error:", error)
        return 500


if __name__ == "__main__":
    main()
`),

    'src/utils.py': f(String.raw`
import json
import re
from datetime import datetime


def load_config(path):
    config = {}
    with open(path) as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            key, value = line.split("=", 1)
            config[key.strip()] = value.strip()
    return config


def parse_date(text):
    # TODO: support more formats
    return datetime.strptime(text, "%Y-%m-%d")


def is_valid_email(email):
    return re.match(r"[^@]+@[^@]+\.[a-z]+", email) is not None
`),

    'config/app.conf': f(String.raw`
# Application configuration
# Lines starting with # are comments

app_name = ShopDemo
environment = production
debug = false

# Server
host = 0.0.0.0
port = 8080
admin_port = 8080
workers = 4

# Database
db_host = 10.0.0.20
db_port = 5432
db_user = shop
db_password = changeme
# db_password = old_secret

# Features
enable_cache = true
enable_payments = true
#enable_beta = true
`),

    // ---- added for glob practice
    '.env': f(String.raw`
DB_PASSWORD=supersecret
API_KEY=sk_test_51abc
`),

    // ---- git: files matching these are not tracked (see data/repo.js)
    '.gitignore': f(String.raw`
# Not tracked by git
logs/
.env
__pycache__/
`),

    'logs/crash.log': f(String.raw`
2026-10-01 09:14:06 INFO  [app] Starting in debug mode
2026-10-01 09:14:07 CRITICAL [app] Unhandled exception, shutting down
Traceback (most recent call last):
  File "src/app.py", line 31, in <module>
    main()
  File "src/app.py", line 11, in main
    config = load_config("config/app.conf")
  File "src/utils.py", line 13, in load_config
    key, value = line.split("=", 1)
ValueError: not enough values to unpack (expected 2, got 1)
`),

    'logs/auth.log.1': f(String.raw`
Sep 30 22:10:04 sshd[1987]: Accepted password for ana from 192.168.1.10 port 50122
Sep 30 23:41:17 sshd[2004]: Failed password for root from 45.33.12.9 port 39001
Sep 30 23:59:58 sshd[1987]: session closed for user ana
`),

    'reports/2026-08.csv': f(String.raw`
day,orders,revenue
2026-08-01,112,4380.50
2026-08-02,98,3912.00
`),

    'reports/2026-09.csv': f(String.raw`
day,orders,revenue
2026-09-01,131,5120.75
2026-09-02,127,4987.10
`),

    'reports/2026-10.csv': f(String.raw`
day,orders,revenue
2026-10-01,140,5544.20
`),

    'reports/summary.txt': f(String.raw`
Monthly summary: orders grew every month since August.
`),

    'src/test_app.py': f(String.raw`
from app import handle_request


def test_handle_request_returns_500_on_error():
    assert handle_request(None) == 500
`),

    'src/test_utils.py': f(String.raw`
from utils import parse_date


def test_parse_date():
    assert parse_date("2026-10-01").day == 1
`),
  };
})();
