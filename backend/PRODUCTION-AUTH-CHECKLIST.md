# Production authentication setup checklist

Inspected 2026-12-08. This is a setup plan, not a deployment record. No production secrets were generated, email sent, remote D1 changed, Owner initialized, or code deployed by this inspection.

**Later local integration update:** the owner has activated Cloudflare Email Sending for `qihangstudio.com` and confirmed Workers Free. The repository now declares `EMAIL`, `EMAIL_PROVIDER=cloudflare`, the agreed sender and origin. See [EMAIL-SENDING.md](EMAIL-SENDING.md) for the current state and tests; the inspection table below records the earlier snapshot, not the updated repository configuration. Do not repeat sending-domain onboarding. Free still restricts recipients to verified destinations; no real delivery or production deployment has been performed.

The platform setup below is done once. Ordinary visitors then register, receive email verification, and log in themselves. Only the site's administrators need Cloudflare Access; ordinary users do not need dashboard entries or manual UID assignment.

## 1. Evidence and current status

| Item | Actual inspected state |
| --- | --- |
| Worker | `qihangstudio`; entry `backend/worker.mjs` |
| Static site | `./frontend`, binding `ASSETS`, `run_worker_first: true` |
| D1 | Binding `DB`, database `qihangstudio-db`, ID `7b196899-91de-4605-9da3-5c4b8823d935` |
| Remote migrations | Fresh read-only `SELECT name FROM d1_migrations ORDER BY id`: **0001, 0002 only**; response reports zero rows written and `changed_db: false` |
| Pending remote migrations | `0003_accounts_and_submission_guards.sql`, `0004_dual_identity_lifecycle.sql`, `0005_identity_invariants_and_indexes.sql`, `0006_active_identity_writes.sql`, `0007_official_identity_and_roles.sql` |
| Worker secrets | `wrangler secret list` for this config returned `[]`. This establishes no secrets on that target; it does not inventory dashboard plaintext variables, other Workers, or named environments. |
| Repository production values | No `vars`, custom-domain routes, `send_email`, or explicit CPU limits in `wrangler.jsonc`; `.dev.vars.example` is only an example, not production configuration. Live domain routing/plaintext variables/plan/Access widgets were not inspected in the dashboard. |
| Local databases | Read-only SQLite inspection found `c06738…65f1.sqlite` at 0001–0007, and legacy `9ba2b0…4248.sqlite` at 0001/0002, under `.wrangler/state/v3/d1/miniflare-D1DatabaseObject/`. Both have no foreign-key violations. Confirm the intended config/persistence directory before local testing. |
| Local Wrangler check | `migrations list --local` was blocked by sandbox loopback/log permissions; the local status above was independently read directly with SQLite `mode=ro`. |
| Live email/Turnstile/Access/Owner | Not end-to-end verified by this inspection. No live Owner bootstrap performed. |

Source of truth: `wrangler.jsonc`, `backend/worker.mjs`, `backend/accounts.mjs`, `backend/passwords.mjs`, `backend/permissions.mjs`, `backend/privileged.mjs`, `frontend/assets/interactive/identity.js`, and migrations. Earlier reports record 47 passing automated tests and an isolated native D1 integration; those are historical results, not a fresh full test run here.

## 2. Worker settings — exact names

Set these on the **production Worker**, normally Workers & Pages → `qihangstudio` → Settings → Variables and Secrets. Use Secret type for credentials; non-secret settings can be Text. Setting them in a local `.dev.vars` file does not configure production. CLI secret updates are also possible later with authorization, so dashboard entry is not a technical requirement.

| Name | Production value / source | Storage and purpose |
| --- | --- | --- |
| `IP_SALT` | Privately generated high-entropy random value; no sample secret provided | Secret. Required for all non-GET/HEAD API requests outside loopback development. |
| `SITE_ORIGIN` | Exact canonical HTTPS origin, e.g. `https://qihangstudio.com` **only if that is the chosen live origin** | Text or Secret. No trailing slash, path, credentials, or fragment. Forms and APIs must share this origin. |
| `EMAIL_PROVIDER` | `resend` (recommended existing default), or `cloudflare` | Text. Only choose one route below. Any non-`cloudflare` value currently takes the Resend branch; use the explicit valid value. |
| `EMAIL_FROM` | Sender at an actually verified sending domain, e.g. `Qihang Studio <accounts@qihangstudio.com>` after verification | Text or Secret. A user's Gmail login address is not the website's verified sending domain. |
| `RESEND_API_KEY` | Actual Resend sending key for the verified domain | Secret; required only for Resend. |
| `TURNSTILE_SITE_KEY` | Site key of the production widget | Text; public, returned by `/api/config`. |
| `TURNSTILE_SECRET` | Secret key paired with that same widget | Secret; server Siteverify validation. |
| `ACCESS_ISSUER` | Exact team URL `https://<your-team>.cloudflareaccess.com` | Text or Secret. The code accepts this host format, not your website URL or a custom Access login domain. |
| `ACCESS_AUD` | Application Audience (AUD) tag of the admin Access application | Text or Secret. One exact string, not the app ID, account ID, or a comma-separated list. |
| `ADMIN_EMAILS` | Comma-separated approved administrator email addresses | Prefer Secret. Include `qihangstudio@gmail.com` if that remains your chosen Owner. Entries are trimmed/lowercased. |
| `OWNER_EMAIL` | Exact verified permanent-account email for the intended Owner; proposed: `qihangstudio@gmail.com` | Prefer Secret. Must match the Access email and website credential email. |
| `OWNER_BOOTSTRAP_ENABLED` | Absent or literal string `false` normally; literal string `true` only during approved initialization | Prefer Secret. Disable/remove immediately after successful bootstrap. |
| `LOCAL_DEV` | **Absent in production** | Local-only override works only when value is `true` AND hostname is loopback. Do not use it to bypass production checks. |

Bindings are not text variables: retain `DB` and `ASSETS`. Optional native mail requires `EMAIL` as a `send_email` binding. `MAILER` is an injected local test function, not a production setting. There is no `JWT_SECRET`, password pepper, user OAuth client, or UID setting to add for the current implementation: opaque session secrets are hashed in D1.

## 3. One-time domain, runtime, and account setup — owner/dashboard

- [ ] Confirm which domain is canonical and route that hostname to this **Worker + Assets** application, not a separate static-only deployment. The repo does not declare a custom domain route. All `/api/*`, `/account/`, public content, and `/admin/*` must reach this same app.
- [ ] Redirect any alternate hostname to the canonical host. Cookies are host-only (`__Host-studio`, Secure, HttpOnly, SameSite=Lax); apex and `www` do not share a session automatically. Add Access protection on any alternate hostname that continues serving the Worker.
- [ ] Confirm a suitable Workers plan/CPU allowance before enabling password authentication. Current code runs pure-JS PBKDF2-SHA256 at 600,000 iterations. Workers Free has a 10ms CPU allowance; paid HTTP requests default to 30 seconds. Current hashing is not suitable to assume working within the free allowance. Plan/billing changes require the owner's decision; benchmark real staging CPU before launch. A reviewed `limits.cpu_ms: 30000` can be made explicit locally but is not present now. [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
- [ ] Retain hourly Cron `17 * * * *` (UTC) for expired guest cleanup. It is in the repo config; confirm deployed trigger after an authorized deployment. No per-visitor cleanup setup is needed.
- [ ] Enter production settings from section 2 and preserve them across later deployments. Do not paste keys into Git, frontend JavaScript, screenshots, or chat.

## 4. Email — choose one provider

### A. Resend: already implemented, no additional SDK required

Owner actions:

- [ ] Create/use a Resend account and add a sending domain you control.
- [ ] Add the exact DNS records requested by Resend in Cloudflare DNS and wait for domain verification.
- [ ] Create a sending-only key scoped to that domain where supported. Store it as Worker secret `RESEND_API_KEY`.
- [ ] Set `EMAIL_PROVIDER=resend`, verified `EMAIL_FROM`, and canonical `SITE_ORIGIN`.
- [ ] Ensure the provider account is enabled for real public recipients and sufficient transactional volume, rather than only test recipients.

Existing code calls `POST https://api.resend.com/emails` with Bearer authentication and a plain-text verification/reset email. Verification links use `/account/#verify=…`; password reset uses `/account/#reset=…`. No additional OAuth or SMTP password is used. API acceptance is not proof of inbox delivery. [Resend Workers setup](https://resend.com/docs/send-with-cloudflare-workers)

### B. Cloudflare Email Sending: optional implemented transport

Owner actions:

- [ ] In Cloudflare Email Service → Email Sending, onboard/verify the sending domain and its required DNS records.
- [ ] Confirm eligibility to send to arbitrary visitor email addresses. Currently Workers Paid with a sending domain can send to any recipient; Free is limited to verified destination addresses. **Do not manually add every website user as a verified destination**; that restricted mode does not meet public registration needs. [Email limits](https://developers.cloudflare.com/email-service/platform/limits/)
- [ ] Set `EMAIL_PROVIDER=cloudflare`, `EMAIL_FROM`, `SITE_ORIGIN`. `RESEND_API_KEY` is unnecessary for this route.

Local preparation I can make after provider choice: add this reviewed binding to `wrangler.jsonc` and test the adapter without delivery (this binding is **not currently present**):

```json
"send_email": [
  {
    "name": "EMAIL",
    "allowed_sender_addresses": ["accounts@qihangstudio.com"]
  }
]
```

The address above is a proposed sender, not a claim it exists or is verified. Use the actual verified sender. Do not restrict destinations to the Owner if ordinary users must register. The existing adapter calls structured `env.EMAIL.send()`; merely enabling inbound Email Routing is not equivalent to unrestricted transactional Email Sending. [Native API and binding](https://developers.cloudflare.com/email-service/api/send-emails/workers-api/)

## 5. Turnstile — owner/dashboard

- [ ] Create a production Turnstile widget (Managed mode is suitable) and authorize the hostname actually serving the website. Configure staging separately if used.
- [ ] Copy its site key to `TURNSTILE_SITE_KEY`, paired secret to `TURNSTILE_SECRET`.
- [ ] Keep the existing client action `register`; it is supplied by `identity.js`, not an extra environment variable.
- [ ] Verify a real registration from the live hostname. Backend requires Siteverify `success`, **hostname equal to the request hostname**, and **action equal to `register`**.
- [ ] Confirm missing, invalid, expired, and replayed challenge submissions are rejected. Challenge is required for a new guest or a fresh signup; authenticated guest upgrade uses its existing session. Ordinary password login uses server rate limits, not this challenge.

The code already validates tokens server-side at `https://challenges.cloudflare.com/turnstile/v0/siteverify`. Cloudflare's dummy test keys cannot prove this production path works: test responses do not carry the same production action/hostname combination required by this backend. Use mocks for isolated tests, real widget on authorized staging for integration. [Server validation](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/), [test-key behavior](https://developers.cloudflare.com/turnstile/troubleshooting/testing/)

## 6. Cloudflare Access — administrators only

Owner/dashboard actions in Zero Trust → Access controls → Applications:

- [ ] Create one self-hosted application for the management surface, with these hostname/path destinations on the canonical site:

| Path | Purpose |
| --- | --- |
| `/admin` | Bare admin entry |
| `/admin/*` | Admin page/resources below that path |
| `/api/admin/*` | All privileged APIs, including `/api/admin/bootstrap-owner` |

- [ ] Keep these destinations in the **same Access application**, sharing the same AUD. The backend currently accepts only one `ACCESS_AUD`. If your dashboard path rules cover descendants automatically, verify all three concrete cases rather than relying on wildcard assumptions.
- [ ] Add an **Allow** policy for exact approved human email addresses, initially your Owner email. Configure an identity provider such as Google or Access email one-time PIN. Do not use an Everyone/Bypass policy or treat website registration as Access enrollment.
- [ ] Set `ACCESS_ISSUER` to the team URL, `ACCESS_AUD` to this application's Audience tag, and `ADMIN_EMAILS` to the same approved emails. Access supplies `Cf-Access-Jwt-Assertion`; never fabricate that header/token.
- [ ] Verify the chosen IdP returns the same email used by the website permanent account, and consider administrator MFA/session duration.
- [ ] **Do not protect `/*`, `/api/*`, `/account/*`, or the entire domain with Access.** Homepage, Solutions, Gallery, About, Notes index, essays, registration and ordinary login remain public. Interactive-note identity gating is handled by the application, not Access.

The Worker checks RS256 signature against issuer `/cdn-cgi/access/certs`, issuer, expiration, not-before, audience, email allowlist, then a verified enabled permanent account with explicit role. UID/nickname or ordinary website cookies do not grant management access. A website account is materialized in `account_credentials` only after email verification. [Access application setup and AUD](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/)

## 7. D1 upgrade and deployment — separate approval required

Do not create another database or replace the current database ID.

- [ ] Before any authorized change, recheck remote migration state and privately export a fresh backup; data may have changed since this inspection.
- [ ] Review pending migrations 0003–0007 against current remote data, including reserved UID conflicts; do not overwrite an existing identity to make a migration pass.
- [ ] After explicit approval, apply the pending migrations in order to `qihangstudio-db`, then execute read-only checks from `backend/verify-d1.sql` against the upgraded schema. That verification script expects 0007 and is not suitable for the current old remote schema.
- [ ] Deploy the reviewed Worker/config after approval; confirm `DB`, `ASSETS`, Worker-first routing, canonical domain, variables, secrets, CPU budget and Cron.

Commands documented for **later authorized use only**, not executed by this inspection:

```sh
npx wrangler d1 export qihangstudio-db --remote --output /private/tmp/qihangstudio-before-auth.sql
npx wrangler d1 migrations apply qihangstudio-db --remote
npx wrangler deploy
```

Protect and retain the backup privately. A successful database migration does not deploy new Worker code; a Worker deployment does not apply D1 migrations automatically.

## 8. Secure one-time Owner bootstrap — UID `00000001`

Perform only after the latest schema/code and real mail, Turnstile and Access are validated. This changes real account privileges and needs explicit authorization.

- [ ] Register your intended account through the public website, e.g. `qihangstudio@gmail.com`, and verify the email using the chosen password. It initially receives an ordinary permanent UID (`00000011` or above). Use a personal nickname such as `Qihang` or `启航`: current `backend/moderation.mjs` deliberately blocks `Qihang Studio` in all public nickname submissions as impersonation, including pre-bootstrap signup. A prior conversational statement that this brand nickname could be registered was incorrect. There is currently no Owner-specific nickname exception; a future controlled feature would be required, without weakening public registration checks.
- [ ] Confirm `OWNER_EMAIL`, `ADMIN_EMAILS`, Access policy and verified credential email all identify that same human account.
- [ ] Temporarily set `OWNER_BOOTSTRAP_ENABLED` to the exact string `true` on the production Worker. Keep the window brief.
- [ ] Obtain a genuine Access application session as that email by navigating to a protected destination on the same site. Before promotion, `/admin/` can return application-level **403 after successful Access authentication** because the account is still a normal user. This is expected; do not weaken the role check to obtain an admin page.
- [ ] From the canonical website origin, using an approved authenticated browser/admin client, issue **POST `/api/admin/bootstrap-owner`** with JSON `{}`, `Content-Type: application/json`, and matching `Origin`. Browser cookies/Access assertion must come from the real Access flow. A manually supplied user email, UID, role, or ordinary login cookie is insufficient.

For a human operator using the browser console on the canonical site **after** real Access sign-in, this same-origin request avoids copying authentication tokens into a command or URL:

```js
const response = await fetch('/api/admin/bootstrap-owner', {
  method: 'POST',
  credentials: 'same-origin',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({})
});
console.log(response.status, await response.json());
```

The browser supplies `Origin`; do not try to set that forbidden header manually. No public bootstrap button currently exists. A GET cannot initialize Owner. If the response is Access login HTML or a redirect rather than JSON, finish authenticating the protected application first; never bypass its policy.

- [ ] Expect HTTP 200 `{ "ok": true }`. The server atomically grants `owner`, assigns `00000001`, retains the immutable internal identity/profile/content, retires the previous permanent UID, records a consumed grant, and revokes existing website sessions.
- [ ] Immediately disable/remove `OWNER_BOOTSTRAP_ENABLED`, including in any future deployment config. Do not reset ledger/grant records to repeat bootstrap.
- [ ] Log into the website again using the same verified email/password; confirm `/api/me` reports UID `00000001`, role `owner`, and permanent account type. Confirm Access-protected admin operations work.
- [ ] Privately verify `permanent_uid_ledger` has `00000001` assigned to that same internal user, its prior UID retired, and `identity_grants` contains the consumed `bootstrap` audit. No database UPDATE is required to initialize Owner.
- [ ] Confirm another bootstrap is denied and an ordinary user cannot access management routes.

The first registrant is never automatically Owner. `00000000` remains a non-login system principal with no password; the Owner operates official publishing through privileged APIs. Future staff need individually approved Access/email allowlisting plus application roles; ordinary visitors need none of that.

## 9. Responsibilities and acceptance checks

| Work | Owner/platform action | What I can do locally |
| --- | --- | --- |
| Domain, DNS, provider account | Confirm domain, verify DNS, choose provider/plan | Prepare exact configuration/diffs; check same-origin paths |
| Secret values | Obtain actual provider/widget secrets; store privately in production | Validate names/presence without exposing values; no fabricated credentials |
| Turnstile | Create widget and authorize real hostname | Verify payload/action handling and rejection behavior with mocks |
| Access | Set up app paths, policy, IdP, AUD/issuer | Test signed synthetic JWTs, roles and denials without weakening checks |
| Runtime/CPU | Approve appropriate paid allowance and budget | Prepare limits and benchmark local hashing; staging CPU remains separate |
| D1 | Authorize backup/migration | Review SQL, exercise isolated/local databases and foreign keys |
| Deployment / Owner | Explicitly approve live changes; perform sensitive login/credential entry | Prepare commands and reviewable result; execute only within authorization |
| Email delivery | Use an authorized real test recipient and inspect inbox/spam/provider activity | Test adapters with captured mail; cannot establish inbox delivery with mocks |

Before declaring production ready:

- [ ] New anonymous visitor browses all ordinary pages without a login gate; Interactive Note deep link requests identity then resumes the original slide.
- [ ] New guest succeeds with real Turnstile, without email; permanent signup receives a real verification email, verifies, logs out/in, and works on a second device.
- [ ] Reset mail is actually received, the link succeeds once, and expired/reused tokens fail. Password change and logout revoke the expected sessions.
- [ ] `/api/config` has a real site key, `registrationAvailable: true`, and `emailAvailable: true`. These are presence checks only, **not proof of DNS, delivery, Turnstile success, schema readiness, or CPU sufficiency**.
- [ ] Owner role is correct, ordinary users are denied admin APIs, private feedback remains private, and bootstrap is disabled.
- [ ] Server moderation, duplicate/cooldown protection and guest cleanup work on the deployed runtime. Check actual Worker errors/CPU and provider delivery failures without logging passwords, cookies, or email-link tokens.

No commit, push, deployment, remote schema modification, or live bootstrap is authorized merely by completing this checklist.
