# Permanent accounts and comment submission guards

Implemented locally on 2026-12-08. The existing `qihangstudio-db` / `DB` binding and database UUID are unchanged. No remote migration, deployment, commit, or push was performed.

## Files

Added: `backend/accounts.mjs`, `backend/passwords.mjs`, `backend/submissions.mjs`, `backend/migrations/0003_accounts_and_submission_guards.sql`, `frontend/account/index.html`, `frontend/assets/interactive/account-copy.js`, `frontend/assets/interactive/warning-toast.js`, `tests/helpers.mjs`, `tests/accounts.test.mjs`, `tests/submissions.test.mjs`, `tests/toast.test.mjs`, and this report.

Updated: `backend/worker.mjs`, `frontend/assets/interactive/identity.js`, `copy.js`, `note.js`, `styles.css`, `package.json`, `package-lock.json`, `tests/interactive.test.mjs`, `.dev.vars.example`, `backend/README.md`, `backend/verify-d1.sql`, and `DEVLOG.md`. The pre-existing Login font fix was retained.

## Authentication

- Existing guest registration and secure server-side sessions remain available. Public pages and written essays have no authentication gate. A guest can enter the Interactive Note and resume its original `?slide=` deep link.
- The existing dialog now offers Log In, Sign Up, Continue as Guest, Forgot Password, and Make Account Permanent. The compact header control stays after the language selector. Forms use the existing themes and language lifecycle.
- Signup stores a pending, moderated nickname/avatar request with a salted password hash. It creates a permanent identity only after email verification and confirmation of the password chosen for that request. Merely receiving a link from an unsolicited signup cannot grant an attacker access.
- Guest upgrade requires the original authenticated guest session both when requesting and completing verification. The existing internal user ID and public eight-digit UID remain unchanged. Foreign keys preserve comments, replies, private feedback, both kinds of Likes and creation history.
- Email collisions return the same generic message and never merge identities. No UID-based recovery exists. Guest sessions still expire after 30 days; users must retain the original session until upgrade finishes.
- Email is normalized by trimming and lowercasing (no provider-specific dot/plus rewriting). Public feeds never expose it; only the authenticated account's `/api/me` and profile responses include its own email.
- Session secrets are random 32-byte tokens; D1 stores SHA-256 token hashes. Cookies are HttpOnly, Secure, SameSite=Lax, host-only and expire in 30 days. Password authentication rotates the current browser session, while independent devices can remain signed in. Upgrade/reset revoke all old sessions for that identity. Logout revokes the current session.
- Verification tokens expire in one hour; reset tokens in 30 minutes. Only SHA-256 digests are stored. A guarded consumption operation and all credential/session changes run in one atomic D1 batch. Concurrent consumption produces one winner. Verification/reset invalidates other pending requests for that user and clears the consumed pending password/profile payload. Expired records are removed during writes.
- Existing same-origin Origin checks, JSON size/type validation, Turnstile registration checks, and admin Access validation remain in force. Permanent accounts do not gain administrator privileges; administration still requires the existing signed Cloudflare Access JWT and explicit email allowlist.

## Password implementation and Worker budget

`@noble/hashes` is pinned to 2.0.1. Its PBKDF2-HMAC-SHA256 implementation uses 600,000 iterations, a fresh 16-byte cryptographic random salt and a 32-byte derived key. The encoded record includes algorithm/version parameters, salt and digest. Passwords are never plaintext, reversibly encrypted, logged, silently truncated or Unicode-normalized. Verification compares derived bytes through native WebCrypto HMAC verification rather than string equality.

Unicode passwords need at least six code points; the documented upper limit is 4096 UTF-8 bytes. A small maintained set of common weak passwords is rejected. This is not a comprehensive leaked-password database. Login failure responses do not reveal whether an email exists; unknown emails perform a dummy derivation. Account/IP limits run before expensive hashing (10 login attempts per email per 15 minutes; 30 per IP per 15 minutes). Email requests share limits of four per email/hour and twelve per IP/hour. Production signup also requires Turnstile.

Pure JavaScript PBKDF2 avoids the Workers native PBKDF2 iteration ceiling. It costs CPU: one local workerd unknown-account login measured approximately 2.7 seconds end to end. **Use a Workers plan with adequate CPU allowance, set an appropriate `limits.cpu_ms` (for example 30000 on a compatible paid plan), and benchmark hashing under staging load before production. Do not assume the free Worker CPU allowance is sufficient.** No billing/plan setting was changed. Argon2id was not added because this repository has no established compatible native/WASM password runtime.

References: [noble-hashes implementation and audit information](https://github.com/paulmillr/noble-hashes), [OWASP password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html), [Workers Web Crypto](https://developers.cloudflare.com/workers/runtime-apis/web-crypto/).

## Email: implemented integration, configuration still required

The server implements the [Resend send-email API](https://resend.com/docs/api-reference/emails/send-email). No live provider key or verified sender was supplied/configured in this task, so real inbox delivery has **not** been tested. Missing configuration or a rejected provider request returns a localized 503; failed delivery removes its unusable pending token. Guest access remains available.

Before a separately authorized deployment:

1. In Resend, add the sending domain, publish the requested DNS verification records and wait for its verified status. Create a sending API key scoped to that domain.
2. Set Worker secrets (enter values interactively, never paste them into source):

   ```sh
   npx wrangler secret put RESEND_API_KEY
   npx wrangler secret put EMAIL_FROM
   npx wrangler secret put SITE_ORIGIN
   ```

   `EMAIL_FROM` must be an authorized sender, for example `Qihang Studio <accounts@qihangstudio.com>`. `SITE_ORIGIN` must be the exact canonical HTTPS origin, for example `https://qihangstudio.com` with no trailing slash or path. Links use that configured origin, never an untrusted request host.
3. Retain/configure `IP_SALT`, `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET` and the existing Access issuer/audience/admin allowlist. Do not enable `LOCAL_DEV` on production.
4. Review the Worker CPU plan/budget above. Test on staging: actual verification delivery, upgrade in the original browser, login in another physical device, reset delivery, old-session revocation, expiration and provider failure handling.

Email links carry tokens in the URL fragment (`/account/#verify=…` or `#reset=…`), so they are not sent in HTTP paths or referrers. The account page removes the fragment immediately and uses `no-referrer`. The link-opening tab follows the website's saved language preference. Existing Interactive Note tabs refresh identity when returning to the tab, preserving the current slide.

Local API tests inject an in-process capturing `MAILER` function, accepted only on loopback with `LOCAL_DEV=true`. This is not a production HTTP route, email bypass, console token log or fake inbox. A separate mocked Resend request checks its actual HTTP transport contract without sending mail externally.

## Migration and production boundary

`0003_accounts_and_submission_guards.sql` adds credentials, hashed email/reset tokens, accepted-submission claims and cooldown state. Existing tables/rows/UIDs remain unchanged. The obsolete permanent `(user_id,fingerprint)` unique index is replaced by an indexed rolling-window scheme; historical comments remain intact and are normalized on read for duplicate checks. Their timestamps also contribute to the initial cooldown. Atomic triggers enforce submission claims and cooldown state for every new comment.

The migration was applied successfully with:

```sh
npx wrangler d1 migrations apply qihangstudio-db --local
```

**It was not applied remotely.** The remote database remains on its previous migrations. Never deploy this code against the old schema without the separately authorized production migration. Before any authorized remote change, create a private remote D1 export/backup, verify it exists, check current table counts and migration history, then apply the additive migration and read-only verification. Keep backups under ignored `private/`, outside `frontend`; do not commit user records. The updated `verify-d1.sql` expects the new schema and must be run only after migration.

## Comment rules

`backend/submissions.mjs` contains the single `COMMENT_POLICY` object:

| Successful activity | Next submission wait |
|---|---:|
| Every accepted comment/reply/private submission | 12 seconds |
| Four accepted submissions in the rolling previous 120 seconds | 90 seconds |
| Eight accepted submissions in the rolling previous 600 seconds | 600 seconds |

The fourth/eighth accepted submission triggers the restriction on subsequent requests. All rules count only successfully inserted rows, including pending-review and private submissions. Their longest cooldown wins. State is keyed by the internal user ID, so slide switches, reloads, tabs and devices cannot reset it. HTTP 429 includes the actual remaining `retryAfter` and `Retry-After` seconds. Invalid, duplicate, blocked and throttled attempts do not increment accepted counts.

Duplicate comparison uses NFKC, standardized line endings, whitespace trim/collapse and lowercase. The same normalized message is rejected from the same account anywhere in the same presentation during a rolling 24-hour window, across visibility/slides/replies. It can be used again after the window. SHA-256 fingerprints are distinct from the moderation normalization; no fuzzy duplicate matching is used. A claim insert, SQL trigger checks, state update and comment insert are one D1 transaction. Concurrent identical/different requests cannot reserve extra accepted rows; transaction failure rolls back the claim/state too.

A separate attempt limiter, hashed short-lived IP counters, per-network repeated-text limits, existing registration Turnstile and multilingual moderation handle additional abuse. Severe content is still blocked; uncertain content is privately queued. Approval never changes private visibility. Raw IPs and invasive fingerprints are not stored.

## Warning UI and localization

A dedicated, pointer-transparent overlay is appended inside the entire Audience Thoughts panel. It does not participate in layout or the feed's scroll position. Its center uses the panel's content bounds; mobile positioning intersects those bounds with `visualViewport` to account for the visible keyboard area. The composer remains at the bottom with 280-character counting and the existing square Send control.

The single warning has an 8px radius, black 85% background and warm ivory text. It fades in for 180ms, holds for 2000ms after that, fades out for 500ms and is hidden. Replacement cancels old timers; warnings never stack. Reduced motion removes the fades while retaining the two-second reading time. An atomic polite live region announces errors without moving focus. Draft, privacy, reply target, panel state and slide are untouched on failure.

New copy merges into the existing dictionaries and localization event lifecycle: English, Simplified Chinese, Traditional Chinese, Japanese and French. No second selector/preference store or translation of user comments is introduced.

## Verification performed

- 25 automated tests pass across existing regression coverage and account/submission/toast suites. They use real SQLite migrations and transaction semantics with independent cookie jars plus a captured mail transport. Covered: Unicode/salted hashing, short/common-password rejection, pending signup, hashed single-use tokens and concurrent consumption, expired verification/reset, separate-browser-session login, logout, guest UID/content/Like preservation, reset and old-session revocation, email collisions/generic responses, provider failures, Resend request contract, CSRF, private/pending isolation, moderation, signed/forged admin JWTs, all cooldown thresholds, actual remaining seconds, cross-slide/privacy duplicates, 24-hour reuse, parallel requests, no extra rows, additive data preservation, toast timing/replacement/reduced motion/keyboard-area math, and five-language key coverage.
- Local Wrangler migration succeeded. `wrangler deploy --dry-run` built the Worker and verified the original DB/assets bindings without upload/deployment. A real local workerd login executed the complete hash path and returned the expected generic 401. A real local D1 parallel submission test returned exactly `[201, 409, 409]`, then a different immediate message returned 429 with `Retry-After: 12`. Local read-only schema/index/foreign-key checks also passed.
- Browser UI checks at desktop 1440×1000, iPad 820×1180, and mobile 390×844: no horizontal overflow; bottom composer and counter/Send arrangement retained; duplicate warning centered in the entire panel (desktop/tablet center error less than 0.01px horizontally and 0px vertically; mobile subpixel rounding under 1px). Duplicate rejection preserved the private draft and current slide 4. All five language upgrade forms rendered correctly. Light/dark UI and the ordinary public site remain compatible.
- Screenshots were saved outside the repository under `/private/tmp/qihang-*.jpg`.

Limits of this validation: no production deployment/migration, actual recipient inbox delivery, real provider credentials, physical cross-device login, physical iOS keyboard, live Turnstile or real administrator Access login were performed. Account flow tests use separate API cookie jars; responsive tests use browser viewport sizes. Reduced-motion/timer and keyboard intersection cases are automated component tests; physical OS/device checks remain part of staging acceptance. Password hashes have a meaningful CPU cost and need the explicit production budget check above.
