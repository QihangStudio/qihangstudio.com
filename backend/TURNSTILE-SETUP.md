# Turnstile configuration and verification

Inspected and tested 2026-12-08. Owner confirms production widget for `qihangstudio.com` has already been created. Do not recreate it or request its secret in chat. This task changed only tests/documentation, not production validation or configuration.

## Exact settings and data flow

| Setting | Where to configure | Consumer |
| --- | --- | --- |
| `TURNSTILE_SITE_KEY` | Production Worker Text variable; actual widget's Site Key | Worker `/api/config` exposes it as `turnstileSiteKey`; frontend renders widget with it |
| `TURNSTILE_SECRET` | Production Worker Secret; paired widget Secret Key | Only Worker `env.TURNSTILE_SECRET`, sent server-to-server to Siteverify |
| `IP_SALT` | Production Worker Secret; privately generated high-entropy random value | Required outside loopback development for **all write API requests**, including guest/signup/login; salts the general IP rate-limit hash |

These names differ from some Cloudflare example names (`TURNSTILE_SECRET_KEY`, `TURNSTILE_SITEKEY`); use the exact names above for this repository.

`frontend/assets/interactive/identity.js` requests public `GET /api/config` through the existing `api('config')` helper. The Worker returns `turnstileSiteKey`, `registrationAvailable`, avatars and email-availability flags; it never returns `TURNSTILE_SECRET` or `IP_SALT`. The frontend loads `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit`, renders with `sitekey: config.turnstileSiteKey` and `action: 'register'`, then submits `turnstile: window.turnstile.getResponse(turnstileId)` in registration JSON. The frontend does not read process environment variables or embed the secret in static assets.

The Worker receives both settings via environment bindings, supplied by Cloudflare at runtime after production configuration is activated. Local `.dev.vars` is ignored by Git and does not configure production. The current repository `wrangler.jsonc` has no Turnstile values; no production keys were added by this task, and widget creation alone does not connect keys to a Worker. Dashboard configuration was not independently re-inventoried in this task.

## Backend routes

| Operation | Backend behavior |
| --- | --- |
| New Guest: `POST /api/register` | Calls `challenge()` before creating identity/session; existing authenticated user can retain its current identity without new registration |
| New Permanent: `POST /api/account/signup` | Requires email service readiness, validates fields/limits, calls `challenge()` before password hashing, pending token or email; permanent identity exists only after email verification |
| Guest upgrade: `POST /api/account/upgrade` | Requires its existing authenticated guest identity and email verification; does not perform a second Turnstile challenge |
| Ordinary password login | Uses server rate limiting; no Turnstile challenge currently |

Outside development, `challenge()` makes a real POST to `https://challenges.cloudflare.com/turnstile/v0/siteverify` with `secret`, `response`, and `remoteip` from `CF-Connecting-IP`. Acceptance requires all three: `success`, `hostname === request URL hostname`, `action === 'register'`. A matching token alone is insufficient. Missing configuration, network failure, failed token or mismatched metadata cannot publish an account. The UI's availability booleans are presence checks, not proof a widget/domain/secret works.

The existing loopback development bypass applies only when `LOCAL_DEV === 'true'` and hostname is `localhost`, `127.0.0.1`, or `[::1]`. Production must not set `LOCAL_DEV=true`. Tests below deliberately disable that bypass so the real challenge branch executes.

## Local test evidence

### Actual official test-key Siteverify calls

Command explicitly contacts Cloudflare with **public dummy credentials**, not your production keys:

```sh
node tools/test-turnstile-official.mjs
```

Uses official visible-pass Site Key `1x00000000000000000000AA`, dummy token `XXXX.DUMMY.TOKEN.XXXX`, and the following public Secret Keys. It runs the actual Worker handler with isolated local SQLite-backed D1, challenge bypass disabled, captured-only email and no remote D1.

| Public test Secret Key | Real Siteverify result | Guest and Permanent registration result |
| --- | --- | --- |
| `1x0000000000000000000000000000000AA` | `success: true`, hostname `example.com`, **no action** | Both 403: required action absent |
| `2x0000000000000000000000000000000AA` | `success: false`, `invalid-input-response` | Both 403 |
| `3x0000000000000000000000000000000AA` | `success: false`, `timeout-or-duplicate` | Both 403 |

All six assertions passed against the real official endpoint. No human identity, pending account token, or mail was created. These are **successful fail-closed tests**, not successful registration with a production widget. The request hostname was deliberately `example.com` in the local handler, matching the documented dummy response; missing `action` still correctly prevents activation. Even a pass dummy key cannot provide a production-valid action response. Test keys must not be configured on production.

### Isolated registration tests (mocked Siteverify metadata)

```sh
node --test tests/turnstile.test.mjs
```

Four groups passed:

1. Public configuration exposes Site Key, not Secret Key/IP salt.
2. Guest and Permanent registration each POST the expected secret/token/IP to Siteverify. A mocked valid `example.com` / `register` response produces Guest **201** and Permanent signup **202** (pending email verification); no premature permanent credentials.
3. Failed verification, missing action, wrong hostname, and wrong action produce 403 without identities, mail or pending tokens.
4. Missing IP salt, Secret Key or token fail before Siteverify; simulated provider/network failure fails closed.

Only official dummy-key cases contact the network. The four offline test groups use mocks for production-like response metadata; they do not establish that the real production widget is configured correctly. Existing code/security checks were not relaxed to accept dummy results. No frontend widget challenge was automatically solved, no real authentication email sent, no remote D1 changed, and no deploy/commit/push performed.

## Remaining production setup steps

1. In Cloudflare, open the existing production widget and verify allowed hostnames include the actual canonical `qihangstudio.com`. If another hostname also serves signup, authorize that hostname or redirect it to the canonical site. Do not add localhost to the production widget merely for these dummy-key tests.
2. Open Workers & Pages → `qihangstudio` → Settings → Variables and Secrets. Prepare Text `TURNSTILE_SITE_KEY` from that widget and Secret `TURNSTILE_SECRET` from the same widget. Enter the actual values **directly in Cloudflare**, not chat, source files, logs or screenshots. No frontend rebuild with an embedded site key is required; `/api/config` supplies it at runtime.
3. Prepare Secret `IP_SALT` using a password manager or local cryptographically secure generator (e.g. at least 32 random bytes). Keep it private and stable. No production value was generated by this task. Do not leave the example placeholder in use.
4. Activate the reviewed settings/code only as a separately approved production change. This task has not saved, activated or deployed remote settings. The existing root config targets Worker `qihangstudio` (no named environment); if using a named staging/production environment, configure that target explicitly rather than another Worker.
5. Keep ordinary public pages and `/api/config`, `/api/register`, `/api/account/*` outside Cloudflare Access. Admin-only Access paths remain `/admin`, `/admin/*`, `/api/admin/*`.
6. Before an authorized live registration test, finish the separate database/runtime prerequisites: backup and apply pending remote 0003–0007 only with permission; review/deploy current Worker only with permission; confirm real native email binding/config is active. On the owner-confirmed Workers Free plan, arbitrary-recipient mail and the current password-hash CPU budget remain blockers for unrestricted Permanent registration (see `EMAIL-SENDING.md`). Turnstile itself does not solve those constraints.
7. After authorized activation, anonymously request `/api/config` on the canonical site: check the correct public Site Key and `registrationAvailable: true`, with no secret exposed. Test a real Guest signup and, when email/CPU are ready, a Permanent signup using the production widget as a human. Confirm missing/invalid token rejection as well. Permanent testing must use an approved recipient and separately authorized real email sending; no live receipt claim is made here.

For private local manual UI testing, an ignored `.dev.vars` may hold official public test keys. However normal `LOCAL_DEV=true` bypasses Siteverify, while strict validation rejects official dummy metadata even without the bypass. Therefore a passing local form with the bypass is **not** a Turnstile verification test. Use the explicit test commands above; use an authorized staging hostname and real widget for complete positive integration. No new test-mode flag or public bypass was added.

References: [official dummy keys and metadata behavior](https://developers.cloudflare.com/turnstile/troubleshooting/testing/), [server-side Siteverify validation](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/).
