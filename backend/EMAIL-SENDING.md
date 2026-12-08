# Cloudflare authentication email integration

Updated 2026-12-08. The owner reports `qihangstudio.com` Email Sending onboarding/DNS is complete. Do not repeat domain activation. The owner confirmed **Workers Free**; account eligibility was not independently queried. This integration changes local source/configuration only.

## Changed files

- Configuration: `wrangler.jsonc`, `.dev.vars.example`.
- Server implementation: `backend/accounts.mjs`, new `backend/auth-email.mjs`.
- Tests: `tests/accounts.test.mjs`, new `tests/auth-email.test.mjs`.
- Local tools: new `tools/test-email-local.mjs`, `tools/prepare-email-remote-test.mjs`.
- Documentation: this new report, `backend/ACCOUNTS.md`, `backend/README.md`, the integration update in `backend/PRODUCTION-AUTH-CHECKLIST.md`, `PROJECT_PROGRESS.md`, `DEVLOG.md`. The production checklist was already untracked from the preceding inspection; this task added its current-state annotation.

Validation completed: all **51 automated tests passed**, the native isolated local email/D1 integration passed, and Wrangler dry-run build passed. No full-suite failures remain. These are simulated email results; no real send/receipt was tested.

## Active configuration

`wrangler.jsonc` preserves Worker `qihangstudio`, `backend/worker.mjs`, compatibility date `2026-10-20`, `DB`, its database ID, `ASSETS`, Worker-first routing and hourly Cron. No routes/custom-domain entries existed in this file to overwrite; dashboard routes were not changed.

```json
"vars": {
  "EMAIL_PROVIDER": "cloudflare",
  "EMAIL_FROM": "Qihang Studio <accounts@qihangstudio.com>",
  "SITE_ORIGIN": "https://qihangstudio.com"
},
"send_email": [
  {
    "name": "EMAIL",
    "allowed_sender_addresses": ["accounts@qihangstudio.com"]
  }
]
```

This uses structured `env.EMAIL.send({from,to,subject,html,text})`. There is no `remote:true` in the active config: development mail is simulated. `accounts@qihangstudio.com` is only a transactional sender; no receiving inbox, reply handling, or Email Routing is assumed.

Cloudflare is also the server's default if `EMAIL_PROVIDER` is omitted. Resend remains an explicit `EMAIL_PROVIDER=resend` alternative requiring `RESEND_API_KEY`; it is never an automatic fallback. Unknown providers fail closed. Native binding failures return localized `mailUnavailable`, remove the newly created pending token and do not verify/activate an account. The loopback-only `MAILER` test injection remains available.

## Account flows

| Flow | Existing API and behavior |
| --- | --- |
| Registration | `POST /api/account/signup`; validated password/email/profile, random 32-byte verification token, hashed token and pending request only; native email; no permanent user until successful verification |
| Verification | `POST /api/account/verify`; one-hour single-use token, requires chosen password; creates verified credentials and ordinary permanent UID atomically |
| Guest upgrade | `POST /api/account/upgrade` then verification in original signed-in browser; same internal UUID, nickname/avatar/content; frees guest slot, permanent UID, no guest expiry; role stays `user` |
| Verification resend | No separate resend endpoint/button currently exists. Re-submit signup/upgrade with its required fields to send a fresh verification link. Same server mail quotas apply. Concurrent/old links cannot create duplicate verified identities. |
| Recovery | `POST /api/account/forgot`; same native sender; generic response avoids account enumeration; 30-minute reset token |
| Reset | `POST /api/account/reset`; single-use hashed token, password policy unchanged, previous sessions revoked; UID and content preserved |

Mail requests: four per normalized email/hour and twelve per IP/hour, plus general write limits. New signup and guest creation retain production Turnstile; upgrade requires its authenticated guest. Tokens/passwords are never added to production logs. Native local simulation may persist development email bodies/link tokens in temporary files; treat these as private test artifacts, never use production tokens in simulation or commit captures.

`auth-email.mjs` contains English, Simplified Chinese, Traditional Chinese, Japanese and French messages selected by the existing request language. Emails include HTML and text, purpose, action link, one-hour/30-minute expiry, ignore notice, and guest-browser/password instructions. Layout is responsive with a 560px maximum column, off-white background, charcoal text, neutral action/separators, system editorial fonts, and no remote images/fonts/tracking. All interpolated HTML is escaped. Links are built only from configured exact origin and validated hex token, never an arbitrary request redirect. Production origin is HTTPS; local tests may deliberately use loopback HTTP. The email's language does not override the website's existing language preference.

## Local testing

```sh
npm test
node tools/test-email-local.mjs
```

The automated account suite now uses a captured native `EMAIL.send()` by default, exercising signup, verification, upgrade, recovery, expiration, reuse, rate limits and provider failures. Explicit Resend adapter tests remain mocked. Additional email tests verify five languages, HTML/text, origin/token validation, escaping, correct sender/recipient, repeated sends, and no fallback. No external provider request is made.

The native script bundles the existing Worker and runs installed Miniflare/workerd with the actual `send_email` simulator, an **isolated temporary local D1** migrated 0001–0007, and private temporary mail captures. It does not modify the existing local preview database. It checks French HTML/text, guest upgrade preserving internal ID/comment, single-use verification, reset/session revocation, foreign keys and Owner reservation. This isolates test fixtures from real local content. The existing local D1/preview is retained unchanged. Results are simulation only, not inbox delivery.

## Controlled real test — prepared, not authorized or run

Installed Wrangler `4.171.1` supports `send_email.remote`; its installed schema and current Cloudflare documentation confirm remote email bindings. **Do not use `wrangler dev --remote`**, which would change the scope beyond the mail binding.

1. Obtain explicit authorization for one real test, identifying the recipient. On Workers Free that exact address must already be a verified destination in the Cloudflare account. No default/assumed recipient is provided.
2. Prepare the private, loopback-only overlay by running `node tools/prepare-email-remote-test.mjs APPROVED_VERIFIED_ADDRESS`. Replace the argument with the actually approved address; do not use the literal text. This command only writes ignored private files and sends nothing.
3. The generated config uses the existing Worker, `EMAIL.remote=true`, restricts `destination_address` to that recipient, forces `DB.remote=false`, uses loopback `SITE_ORIGIN`, removes routes/Cron, and retains the sender. **Never deploy this private configuration.**
4. Only after approval, initialize a separate local test store and start the existing app with the generated config:

```sh
npx wrangler d1 migrations apply qihangstudio-db --local --config private/email-remote-test/wrangler.jsonc --persist-to private/email-remote-test/state
npx wrangler dev --config private/email-remote-test/wrangler.jsonc --persist-to private/email-remote-test/state
```

5. Open `http://127.0.0.1:8791/account/` and submit one normal signup to the approved recipient. No new public test-email endpoint exists; only the existing signup endpoint on loopback is used. This sends **real email**, with a **local** verification link whose token lives only in isolated local D1. It cannot verify a production account. The human should enter their chosen test password themselves.
6. Inspect Cloudflare Email Sending activity for acceptance/failure, and ask the recipient to confirm actual inbox/spam receipt. Acceptance/message ID alone is not receipt. Verify the link on the same computer while the local server runs; then test recovery only if additional real sends are authorized.
7. Stop Wrangler; retain/delete private captures according to the owner's preference. Do not publish screenshots with tokens. Do not migrate remote D1, initialize Owner or deploy to test mail.

The helper does not check verification status in Cloudflare or authorize delivery; those remain operator prerequisites. No real-test config has been generated with a real recipient, and no live mail was sent by this integration.

## Public registration readiness: blocked on Workers Free

Per current [Cloudflare email limits](https://developers.cloudflare.com/email-service/platform/limits/), Workers Free with an onboarded sending domain can send only to pre-verified destinations; Workers Paid with an onboarded sending domain can send to arbitrary recipients, subject to quotas/account standing. Domain activation alone does not remove this restriction. The owner confirms Free, so unrestricted public email registration is **not ready**. Do not manually enroll every user as a verified destination.

The unchanged pure-JS PBKDF2 at 600,000 iterations also requires an appropriate CPU allowance: Free's 10ms request budget is unsuitable to assume this path will complete. Approve an appropriate Workers plan/CPU budget and benchmark staging, or separately authorize a suitable alternative architecture/provider. Switching mail providers alone does not solve the password CPU issue. [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)

Before public launch: confirm arbitrary-recipient allowance/quotas, perform an authorized real receipt test, configure production `IP_SALT` and Turnstile, review/apply pending remote migrations 0003–0007 after backup/approval, and authorize deployment of reviewed code/config. For Owner, configure Access/allowlist/verified account and follow [the one-time bootstrap checklist](PRODUCTION-AUTH-CHECKLIST.md#8-secure-one-time-owner-bootstrap--uid-00000001); do not run it automatically. System `00000000` and reserved human Owner `00000001` remain separate.

Official references: [structured Workers API](https://developers.cloudflare.com/email-service/api/send-emails/workers-api/), [local simulation and remote binding](https://developers.cloudflare.com/email-service/observability/local-development/sending/). Mail integration requires no new D1 migration. No production resources, billing settings, secret values, Access policies or Owner records were modified.
