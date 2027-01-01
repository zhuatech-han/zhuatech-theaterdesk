[中文](README.md) | [English](README.en.md)

# TheaterDesk · Reserved seating and theater ticketing

[ZhiHua Technology (Shanghai Rujing Zhihua Information Technology Co., Ltd.)](https://www.zhuatech.cn/) · v1.1.0 · Spring Boot 4, Vue 3 and MySQL 8.4

Publish performances, sell numbered seats at the box office or accept reservations on mobile. The desk records offline payments and refunds. One QR ticket admits everyone on the same order.

**Source available for non-commercial study.** For licensing and customization contact [han@zhuatech.cn](mailto:han@zhuatech.cn) or [jack@zhuatech.cn](mailto:jack@zhuatech.cn). WhatsApp [+86 17521234993](https://wa.me/8617521234993).

![Seat map and total](docs/images/seats.png)

## Choose a performance and seats

Each auditorium has 2–18 rows of eight seats with a center aisle. Pick up to six seats per order, subject to the show's limit. Prices depend on the row. The server checks each seat and recalculates the total when an order arrives. If another buyer took one seat, the whole request fails.

![Performances and availability](docs/images/apply.png)

<img src="docs/images/mobile.png" width="224" alt="Shows"> <img src="docs/images/phone-seats.png" width="224" alt="Seat selection"> <img src="docs/images/form.png" width="224" alt="Order review">

## Issue and scan tickets

Pending orders occupy seats. Approval issues a free ticket immediately. For paid orders, staff have up to 15 minutes after approval to record payment. Unpaid holds expire by show end. Guests can open their ticket in the original browser. Staff can decode a QR image locally or enter the 12-character code.

<img src="docs/images/pending.png" width="224" alt="Pending review"> <img src="docs/images/pass.png" width="224" alt="Ticket"> <img src="docs/images/inside.png" width="224" alt="Checked in"> <img src="docs/images/departed.png" width="224" alt="Checked out">

![Admission desk](docs/images/desk.png)

![Verify seats and ticket](docs/images/verify.png)

## Schedule shows and manage sales

Copy a performance, set its booking window and prices, then share its link by QR. The same auditorium cannot host overlapping performances. Pause sales, block seats or reopen them. Use automatic approval, team review or administrator review. Staff record offline payments and full refunds.

![Show schedule](docs/images/manage.png)

![New performance](docs/images/editor.png)

![Block seats](docs/images/reserve.png)

![Record offline payment](docs/images/payment.png)

## Reports and access

Filter by performance date, show ID, team and status. The CSV contains aggregate figures only. Separate permissions control reviews, admissions, reports and exports.

![Attendance and receipts](docs/images/stats.png)

![Theater settings](docs/images/site.png)

<details>
<summary>Front desk, restricted numbers, staff access and audit screenshots</summary>

#### Box office sales

![Box office sales](docs/images/counter.png)

#### Restricted numbers

![Restricted numbers](docs/images/blocks.png)

#### Sign-in

![Sign-in](docs/images/login.png)

#### Staff accounts

![Staff accounts](docs/images/accounts.png)

Search by name or account and filter by status. View or edit an employee without losing your place in the list.

![Employee details](docs/images/staff-detail.png)

![Edit employee](docs/images/staff-edit.png)

<img src="docs/images/staff-phone.png" width="224" alt="Staff list"> <img src="docs/images/staff-view.png" width="224" alt="Details"> <img src="docs/images/staff-form.png" width="224" alt="Edit">

#### Roles

![Roles](docs/images/roles.png)

#### Create a role

![Create a role](docs/images/permission.png)

#### Departments

![Departments](docs/images/orgs.png)

#### Menu settings

![Menu settings](docs/images/menus.png)

#### Audit log

![Audit log](docs/images/audit.png)

</details>

## Installation

Use Node.js 24.19, Docker Compose v2 and BuildKit. Allow access to npm, Maven Central and container registries. Run from the repository root on a fresh installation.

```sh
node scripts/init-env.js
docker compose config --quiet
docker compose up -d --build --wait --wait-timeout 180
curl -fsS http://127.0.0.1:4341/api/health
```

After the health check returns UP, open the [performances](http://127.0.0.1:4341/#apply), [my tickets](http://127.0.0.1:4341/#mine), [staff desk](http://127.0.0.1:4341/#desk), [restricted numbers](http://127.0.0.1:4341/#blocks) or [console](http://127.0.0.1:4341/admin.html). Sign in as admin using ADMIN_PASSWORD in the local `.env` and change it. Existing accounts retain their passwords.

[Configuration](.env.example) covers WEB_PORT, COOKIE_SECURE, initial admin and MySQL passwords and ENGINE_SECRET. First startup provisions zhuatech_theaterdesk with four ticketing teams, four roles, seven menus and no shows or orders. Publish your first show from [show management](http://127.0.0.1:4341/#manage) after signing in.

## Architecture and directory

| Module | Purpose |
| --- | --- |
| [frontend/src](frontend/src) and [public](public) | Vue 3, Vite and local Wind assets for participants, staff and administrators |
| [backend](backend) | Java 21, Spring Boot 4, Spring Security, BCrypt, JPA and JDBC. A site lock serializes writes to entries, reporting rows and audit records within a transaction |
| [entries.js](entries.js) and [engine.js](engine.js) | Internal Node.js 24 service for seat allocation, pricing, approvals, single-use passes and participant isolation. The UI polls every six seconds |
| [Database migrations](backend/src/main/resources/db/migration) | Flyway V1–V4 create the directory, site snapshot, entries, audit records, attendance constraints, seat keys and indexes |
| [compose.yaml](compose.yaml) and [scripts](scripts) | Nginx, API, rules service and MySQL. Secret generation, backup and restore |

## Verification and deployment

Use an isolated empty database for [tests](test). They create staff accounts and sample entries. Docker builds check Vue formatting, lint, compilation and backend tests. Screenshots are saved locally under review/enterprise.

```sh
npm ci --ignore-scripts
npm run verify
npx playwright install chromium
WEB_PORT=15532 node scripts/init-env.js .env.qa
docker compose -p theaterdeskqa --env-file .env.qa up -d --build --wait --wait-timeout 180
CHANNEL=chromium QUEUE_TEST_ENV=.env.qa npm run test:enterprise
CHANNEL=chromium QUEUE_TEST_ENV=.env.qa node test/console.js
docker compose -p theaterdeskqa --env-file .env.qa stop
```

- Use same-origin HTTPS with COOKIE_SECURE enabled and isolate internal services. Check `docker compose ps` and `docker compose logs --tail=80 backend` if startup fails. Run `npm run backup` before upgrades. Start MySQL alone in a fresh project and run `node scripts/database.js restore-new FILE.sql` with the matching checksum. Verify before switching over. See the [operations guide in Chinese](docs/operations.md).
- Access to personal tickets depends on a 30-day cookie in the original browser. Each group uses one pass for joint entry and exit. Verify identity at the desk. Possession of a pass or phone number does not establish identity.
- Single-site learning edition. Includes web-based reviews and local QR decoding. No online payments, SMS or WeChat notifications, ID or face verification, turnstiles or multi-site synchronization. Review permissions are assigned by team. The snapshot grows with history. Restrict access, define retention rules and keep configuration and backups private.

## Support and terms

Include versions, steps and sanitized screenshots in [issues](https://github.com/zhuatech-han/zhuatech-theaterdesk/issues). Include regression tests with contributions. Report security concerns privately to [han@zhuatech.cn](mailto:han@zhuatech.cn).

The source is available for personal study, technical research and non-commercial exchange. Commercial use, enterprise deployment and custom development require prior written authorization. Provided as is without warranty under the [ZhuaTech Non-Commercial Source License](LICENSE). [Third-party terms](vendor/README.md) remain in effect. Design process adapted from [unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky (@heydamir), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
