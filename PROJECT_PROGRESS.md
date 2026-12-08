# Qihang Studio — resumable account implementation state

Updated 2026-12-08. Local implementation phases 1–6 and the official-identity/reserved-UID extension are complete. Agent tasks have not committed, pushed, deployed or migrated remote D1. Later read-only inspection confirmed owner-initiated earlier production deployments; see the reconciliation below for the actual current production state.

## Deployment configuration reconciliation — 2026-12-08

- Added local `keep_vars: true` to preserve Dashboard-managed TURNSTILE_SITE_KEY alongside the four repo vars; retained encrypted Secrets. Codified verified existing custom domain qihangstudio.com, workers_dev=true and preview_urls=true, preserving remote domain previews=false default. Worker/main/DB/assets/date/Cron unchanged.
- Fresh read-only metadata: active Dashboard version d273caa5-4e90-4456-8ead-c4f5f0690b7b (12:06:39 PM America/Detroit) has DB/ASSETS/Site Key/IP_SALT/TURNSTILE_SECRET. EMAIL/four repo vars/OWNER_EMAIL are not yet present. Previous successful Wrangler version 74f349ea-4368-4e43-937e-f977ed7f622f (10:39:14 AM) had DB/ASSETS only. The 12:16 PM stopped command made no upload/deployment write.
- Remote migrations freshly confirmed **0001/0002 only**, 0003–0007 pending. This blocks production deployment of latest backend. No remote schema changes were made. Local dry-run passes, including EMAIL and four vars; it skips the real remote-diff check, whose generic warning can remain even with keep_vars.
- Exact evidence, variable precedence, safe stop-before-write procedure and remaining CPU/Owner/email constraints: `backend/DEPLOYMENT-SAFETY.md`. This task made only local config/docs changes and read-only remote requests; no deployment, migration, secret mutation, mail, commit or push.

## Cloudflare Email Sending integration — 2026-12-08

- Owner confirms sending-domain onboarding/DNS completed for `qihangstudio.com`, and **Workers Free**. Do not ask for domain reactivation. Free's verified-destination-only mail allowance and 10ms CPU budget mean unrestricted public permanent-account registration is not production-ready.
- `wrangler.jsonc` now declares `EMAIL` with `allowed_sender_addresses: ["accounts@qihangstudio.com"]`, `EMAIL_PROVIDER=cloudflare`, `EMAIL_FROM=Qihang Studio <accounts@qihangstudio.com>`, `SITE_ORIGIN=https://qihangstudio.com`. Existing main/name/DB/assets/compatibility/Cron remain intact. Local example matches; no production secrets added.
- `backend/auth-email.mjs` adds five-language responsive HTML/plain-text verification/reset messages. `accounts.mjs` uses native structured sending by default; Resend requires explicit selection, with no automatic fallback. Shared signup/upgrade/recovery paths and re-submission mail quotas remain. Owner/bootstrap/UID architecture unchanged.
- **51 automated tests passed** with the account suite now using captured native EMAIL by default; new tests cover localization, HTML/text, escaping/canonical links, sender/recipient, resend limits and no fallback. A separate native workerd/D1/simulated-email run passed French verification/guest upgrade/reset, immutable identity/comment, single-use link, session revocation, foreign keys and Owner reservation. Fixtures use isolated temporary D1, leaving existing local content intact. Worker dry-run build passed and recognized EMAIL/DB/ASSETS/settings. No actual recipient delivery is claimed.
- `tools/test-email-local.mjs` reproduces the native isolated simulation. `tools/prepare-email-remote-test.mjs` only prepares a recipient-restricted, ignored, loopback config for a later **explicitly authorized** real remote-binding test; it does not start a server, send mail or deploy. No real recipient was selected or test message sent.
- Current instructions: `backend/EMAIL-SENDING.md`. Earlier `PRODUCTION-AUTH-CHECKLIST.md` snapshot is annotated with this update. Remote D1 still awaits separately approved 0003–0007 application; no remote D1 writes, Owner initialization, Access changes, deployment, commit or push were performed.

## Owner and Guest opening policy — 2026-12-08

- New local registration policy `PERMANENT_REGISTRATION=owner-only` is configured in Wrangler and is the safe backend default. Signup, guest upgrade and pending signup/upgrade verification require the configured `OWNER_EMAIL`. Missing Owner email/unknown policy reject requests. Guest access remains available; Owner privilege/00000001 still requires the existing verified-account + Access bootstrap. No new real Owner is created.
- Public config exposes only the policy; five-language labels identify creator-only registration/upgrade without disclosing the email. No existing content/credentials or recovery are removed. Generic regression fixtures explicitly use `open` to exercise prior multi-account behavior.
- Four new policy test groups pass; all 59 automated tests, isolated native workerd/D1/simulated-mail integration and Wrangler dry-run build pass. Setup details: `backend/OWNER-AND-GUEST.md`. `OWNER_EMAIL` must be set privately on the real Worker before permitted Owner registration; it was not set remotely here. Workers Free per-request CPU constraints remain for Owner password operations; Guest requires no email.
- No production setting activation, remote D1 migration, real mail, Owner bootstrap, deployment, commit or push.

## Completed phases

Turnstile follow-up (2026-12-08): production widget creation is owner-confirmed; keys remain private/unconfigured by this task. Inspected exact variables `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET`, mandatory production `IP_SALT`, public `/api/config` handoff, frontend `register` action, and Guest/Permanent Siteverify paths. Added `backend/TURNSTILE-SETUP.md`, four passing offline test groups in `tests/turnstile.test.mjs`, and `tools/test-turnstile-official.mjs`. Six actual official dummy-key checks passed: pass key returns example.com/no action and is correctly rejected by strict action validation; fail/spent keys rejected for both routes. Mocked production-compatible metadata separately verified Guest 201 / pending Permanent 202. No production validation changes, secret retrieval, actual email, remote D1 changes, deployment, commit or push. These tests do not certify the production widget or claim successful registration with official dummy keys.

1. Inspected current schema/data. Remote users/comments/sessions were all zero; remote schema has 0001/0002. Backed up both databases to ignored `private/backups/account-refactor-2026-12-08/` before changes. Preserve these exports privately.
2. Implemented four-digit guest UID pool, immutable internal UUIDs, 72-hour inactivity, coalesced explicit activity, expired-request rejection, hourly Cron cleanup and historical author anonymization. Added write-time race guards. Public content stays linked to its original tombstone; recycled UIDs transfer no ownership.
3. Extended verified permanent accounts and guest upgrades: eight-digit non-recyclable allocation ledger, original internal ID/content preserved, new permanent public UID issued, guest UID freed atomically. Existing secure signup/reset/login retained; current-password change added. Both email provider transport contracts have mocked tests.
4. Added compact circular avatar/actual nickname/chevron, exact three-action dropdown, My Profile activity panel, Settings/profile editing/security, muted rose Logout and circular avatars throughout identity UI. Five-language copy merged into the existing lifecycle.
5. Retained 24h duplicate detection, accepted-submission 12/90/600-second cooldowns and centered 180+2000+500ms warning. Activity refresh participates in the same comment transaction. No presentation artwork/essay redesign.
6. **47 automated tests pass.** Local D1 migrations/foreign-key and pool checks pass. Worker dry-run build passes. Browser checks: 320/375/390/430/768/820/1024/1280/1440px, menu alignment/no clipping, both themes, five-language Settings, successful and rejected profile edits, My Profile activity, keyboard/Escape/Logout, public homepage with no auth modal, and duplicate-reply draft/privacy/target/slide preservation. Toast center error <1px; circular header/dropdown/comment avatars checked.

## Current schema

Existing: users, sessions, comments, comment_likes, presentation_likes, moderation_rules/reviews/audit, rate_limits, account_credentials, account_tokens, comment_submission_claims/state.
New: guest_uid_slots (10,000 unique slots), permanent_uid_ledger (immutable allocations). users includes account_type, last_activity, expires; deleted identities retain an internal tombstone with no public UID/profile. Local migrations: 0001–0007. Remote: 0001/0002 only.

## Changed files

New: backend/identities.mjs; migrations/0004_dual_identity_lifecycle.sql, 0005_identity_invariants_and_indexes.sql, 0006_active_identity_writes.sql; frontend/assets/interactive/account-panel.js, lifecycle-copy.js; tests/lifecycle.test.mjs; this document.

Modified: backend/accounts.mjs, submissions.mjs, worker.mjs, ACCOUNTS.md, README.md, D1-SETUP.md, verify-d1.sql; wrangler.jsonc; .dev.vars.example; DEVLOG.md; frontend/assets/interactive/identity.js, copy.js, note.js, styles.css; frontend/notes/lake-of-art-loch-of-memory/index.html access copy; tests/accounts.test.mjs, helpers.mjs, interactive.test.mjs, toast.test.mjs.

## Known limits / remaining setup

- Real inbox delivery is unconfigured/untested. Default Resend needs verified sender/domain, RESEND_API_KEY, EMAIL_FROM and canonical SITE_ORIGIN. Optional EMAIL_PROVIDER=cloudflare needs onboarded domain, EMAIL binding and eligible plan for public recipients. See backend/ACCOUNTS.md for exact steps and official references.
- Pure-JS PBKDF2 600k requires adequate paid Worker CPU budget; benchmark staging. Billing/settings were not changed.
- Production Turnstile and Cloudflare Access still need actual owner configuration/acceptance.
- Cron is configured in wrangler.jsonc at minute 17 each hour (UTC), not deployed. Tests invoke the actual scheduled handler with a controlled clock, not a live cloud schedule.
- Physical iPhone/iPad keyboard/OS reduced motion, real cross-device login and actual admin Access login were not performed. Browser tests used viewport sizes and a synthetic local guest; API account tests used separate cookie jars and captured/mocked email.
- Self-service permanent deletion is not exposed. A precise authenticated, confirmed, transactional tombstone/retention implementation path is documented in backend/ACCOUNTS.md. Permanent UID ledger must never be deleted/reused.
- My Activity lists are bounded to 100 per category; pagination is not implemented. Activity writes are coalesced within five minutes. Explicit activity is authenticated/rate-limited, not a claim of perfect bot/human detection.

## Exact next steps

1. Review backend/ACCOUNTS.md and changes. Run `npm test` if modifying code; `npm run dev`/Wrangler local preview is the authenticated test environment, not a static server.
2. Configure a mail provider and verify actual delivery/reset/upgrade on staging; confirm CPU budget, Turnstile, Access and physical devices.
3. Obtain explicit authorization before any remote migration/deployment. Recheck remote counts and take a fresh private backup since new data may arrive. Apply pending 0003–0007 in order, then run backend/verify-d1.sql against the upgraded schema.
4. Deploy only with authorization; verify live scheduled cleanup and retention/UID isolation. Keep secrets and private exports out of source control.

The backend/ACCOUNTS.md report is authoritative for the current dual-UID model; older DEVLOG entries describe historical iterations.

## Official identity extension — latest state

- Implemented `backend/migrations/0007_official_identity_and_roles.sql`, applied locally only after backup. users now has explicit human role and audited identity-operation pointer, plus a fixed disabled/non-login system type. Ledger has reserved/assigned/retired states and one active allocation per internal user. Replace/delete guards retain identity/allocation history. Session and comment author internal bindings cannot be reassigned.
- Local UID 00000000 belongs to Qihang Studio. 00000001–00000010 remain unassigned/reserved. No real Owner email, human administrator or official content was created. Do not infer any role from a UID.
- Added `backend/permissions.mjs` (verified Access + application role) and `privileged.mjs` (protected one-time Owner bootstrap, owner-only staff assignment/demotion and official comments). Bootstrap defaults disabled and requires configured OWNER_EMAIL matching a verified permanent account and allowlisted Access identity. Assignment revokes target sessions, keeps internal ownership and retires old UID. Moderator sees public human moderation only; admin additionally sees private feedback/manages rules; only owner assigns staff or publishes/edits/approves/removes official content.
- New private audit tables: identity_grants, official_actions. Official content keeps system author and real verified operator separately; moderation/cooldowns still apply. No notification feed/dashboard/sample official post was added. Five-language Official/role strings and subtle badge added; three-item menu preserved.
- New files: backend/OFFICIAL-IDENTITIES.md, permissions.mjs, privileged.mjs, migration 0007, frontend/assets/interactive/official-copy.js, tests/privileged-helpers.mjs and privileged.test.mjs. Existing auth/allocator/submission/Worker/admin/profile/feed styles and regression tests were extended. Configuration example adds blank OWNER_EMAIL and disabled OWNER_BOOTSTRAP_ENABLED.
- All 47 tests pass, including concurrent Owner/staff claims, public-role forgery, reserved range, permanent UID retirement, migration collision rollback, role/Access separation, system non-login and actual operator audit. Generated JWTs and mail capture are test fixtures, not live Access/email. An extra ephemeral Miniflare/workerd D1 run validated actual bootstrap and official audit transactions; it did not initialize the project's Owner.
- Native local migration, foreign-key/pool checks and dry-run build passed. Backup/current counts retain pre-existing comments and both Like tables. Browser checks at all nine widths preserved ordinary guest menu and deep link; a normal guest has no Owner label and cannot enter admin. No live Owner/admin UI or real official publishing was tested because actual Owner remains uninitialized.
- Before future initialization, read backend/OFFICIAL-IDENTITIES.md. Configure real mail and verified permanent account, protected Access issuer/audience/allowlist, OWNER_EMAIL, and deliberately enable bootstrap once. Then POST the protected administrative initialization as that verified Access user; turn the flag off afterward. This has not been executed on project/production data. Production migrations 0003–0007, deployment, commit and push remain unauthorized.
