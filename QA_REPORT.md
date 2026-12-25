# TrekIndia release check

The local checks passed against an isolated copy of the catalog. No deployment or change to the existing application database was made. The website uses Express for its own pages, local fonts, browser libraries and API. Opening an HTML file directly will bypass those services.

## What passed

| Area | Coverage |
| --- | --- |
| API and accounts | 88 HTTP responses checked, including expected errors. Registration, login, email verification, single-use password reset, account deletion, role checks, session invalidation and WebSocket disconnection after reset were exercised with temporary accounts. |
| Catalog and planning | Search plus state filters, results pagination after refresh, map filters, bookmarks, completion and undo, badges, checklist, public reviews, recommendations, cost breakdowns, multi-day vegan meals and offline guide retrieval. |
| Community | Four additional database checks covered posts, authors, likes and active stories. Account isolation was tested for drafts, completed trail history, conversations, meal plans and incident records. The browser saved a draft, reopened it after reload, tagged a trail, published a post, and opened its direct link. |
| Messages | Delivery between two accounts using WebSocket fallback, conversation reuse, empty inbox for an unrelated account, mobile chat reload, profile sharing and sending a trail card for Roopkund. |
| Browser | Headless Chrome checked registration, home, trek detail, saved profile, community and messages at 320, 375, 768, 1024 and 1366 CSS pixels. An offline reload opened a previously saved Roopkund guide. Other checks included dark mode, training download, newsletter signup, packing list, story upload and login redirects. |
| Photo search | The two supplied reference images ranked Roopkund and Valley of Flowers first. This checks image indexing and retrieval. It does not establish accuracy on unfamiliar photos. |
| Code | JavaScript syntax checks, installed Node dependencies and Git whitespace checks passed. |

## Running locally

1. Use Node.js 24 and run `npm ci` when installing from the lockfile. The existing checkout already has dependencies installed.
2. Keep the existing local `.env`. For another installation, use `.env.example` and supply a unique session secret, the database settings and the site origin. The site requires the existing TrekIndia base schema and catalog with PostgreSQL and PostGIS. Feature migrations alone do not populate an empty database.
3. Run `npm start` and open the site at the configured origin, normally [localhost on port 5000](http://localhost:5000). The JSON status endpoint is [the health check](http://localhost:5000/api/health).
4. For photo matching, install the Python packages listed in [backend/requirements.txt](backend/requirements.txt) in the environment used by the server. Testing used Python 3.13 with CPU PyTorch, cached MobileNetV3-Small weights and the existing 576-dimensional reference embeddings. The optional `npm run ai:start` worker can serve repeated requests. The CLI fallback processes one request at a time.

### Regression commands

Run these commands one at a time. Both need port 5179, a local PostgreSQL account that can create a disposable database, and matching `pg_dump` and `psql` tools on PATH or in `PG_BIN`. The runner detects the standard Windows PostgreSQL 18 directory.

- `npm test` runs API, database, WebSocket and local photo retrieval checks.
- `npm run test:browser` runs the API, database and WebSocket checks followed by browser journeys. It uses Playwright Core with installed Chrome. Set `CHROME_CHANNEL` to select another installed Chromium channel.

The harness copies schema, selected public catalog tables and official reference vectors. It creates test accounts, intercepts test mail in memory and drops its temporary database at the end. Expected authorization and validation failures appear in the server log. Browser tests block external assets.

## Before public release

- **Protect the database backup.** An existing tracked SQL backup under `DataBase/` contains account data. The application now serves an explicit public file list. Keep the checkout and Git history private, exclude database exports from deployment artifacts and arrange a reviewed cleanup of any shared history. The new ignore patterns only apply to future untracked exports.
- **Prepare the target database.** Back it up and rehearse startup on a staging copy. Startup records feature migrations in `trek_schema_migrations`. Migration 009 is excluded because it targets named development records. Migration 010 preserves old vectors. Migrations 011 and 012 add account links, subscriptions, private post drafts and reports.
- **Configure hosting.** Use HTTPS, set `NODE_ENV=production`, `CLIENT_URL` to the actual site origin and a unique `SESSION_SECRET`. Route WebSocket upgrades for `/ws/messages` to the same service. Production cookies and offline storage require a secure origin.
- **Connect email.** Configure `SMTP_URL` and `SMTP_FROM` and verify delivery with an authorized mailbox. Signups and preferences are stored. Newsletter campaigns, automated recommendations and moderation staffing are separate operational tasks. Reports are recorded in `community_post_reports`.
- **Check live dependencies.** Verify map backgrounds, operator and shop links, any remote images, optional Kafka delivery and optional Gemini explanations with the target configuration. Tests used direct WebSocket delivery and local planning. No live SMTP provider, hosted environment, external image service or broker was certified.
- **Review content.** Cover scenery is illustrative. Rates, trek data and access conditions need local confirmation. There is no live weather feed. Meal suggestions do not screen for allergens. A saved guide includes details and coordinates, while map tiles require connectivity.
- **Keep emergency limits visible.** The SOS form saves an incident and prepares text for manual sharing. It sends no alert to a contact or rescue service. The emergency call link opens the phone dialer. No emergency calls were placed during testing. The UI links to [India’s emergency response service](https://mha.gov.in/index.php/nirbhayaerss-section) and [CDC guidance for high-altitude travel](https://www.cdc.gov/yellow-book/hcp/environmental-hazards-risks/high-altitude-travel-and-altitude-illness.html).
- **Finish external review.** The site notice is a draft for owner review. Test representative physical phones, Safari and Firefox, accessibility with assistive technology, and production traffic before making a broad compatibility or reliability claim.
