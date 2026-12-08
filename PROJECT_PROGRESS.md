# Qihang Studio — resumable account implementation state

Updated 2026-12-08. Local implementation phases 1–6 are complete. **No commit, push, production deployment or remote migration has been performed.**

## Completed phases

1. Inspected current schema/data. Remote users/comments/sessions were all zero; remote schema has 0001/0002. Backed up both databases to ignored `private/backups/account-refactor-2026-12-08/` before changes. Preserve these exports privately.
2. Implemented four-digit guest UID pool, immutable internal UUIDs, 72-hour inactivity, coalesced explicit activity, expired-request rejection, hourly Cron cleanup and historical author anonymization. Added write-time race guards. Public content stays linked to its original tombstone; recycled UIDs transfer no ownership.
3. Extended verified permanent accounts and guest upgrades: eight-digit non-recyclable allocation ledger, original internal ID/content preserved, new permanent public UID issued, guest UID freed atomically. Existing secure signup/reset/login retained; current-password change added. Both email provider transport contracts have mocked tests.
4. Added compact circular avatar/actual nickname/chevron, exact three-action dropdown, My Profile activity panel, Settings/profile editing/security, muted rose Logout and circular avatars throughout identity UI. Five-language copy merged into the existing lifecycle.
5. Retained 24h duplicate detection, accepted-submission 12/90/600-second cooldowns and centered 180+2000+500ms warning. Activity refresh participates in the same comment transaction. No presentation artwork/essay redesign.
6. **37 automated tests pass.** Local D1 migrations/foreign-key and pool checks pass. Worker dry-run build passes. Browser checks: 320/375/390/430/768/820/1024/1280/1440px, menu alignment/no clipping, both themes, five-language Settings, successful and rejected profile edits, My Profile activity, keyboard/Escape/Logout, public homepage with no auth modal, and duplicate-reply draft/privacy/target/slide preservation. Toast center error <1px; circular header/dropdown/comment avatars checked.

## Current schema

Existing: users, sessions, comments, comment_likes, presentation_likes, moderation_rules/reviews/audit, rate_limits, account_credentials, account_tokens, comment_submission_claims/state.
New: guest_uid_slots (10,000 unique slots), permanent_uid_ledger (immutable allocations). users includes account_type, last_activity, expires; deleted identities retain an internal tombstone with no public UID/profile. Local migrations: 0001–0006. Remote: 0001/0002 only.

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
3. Obtain explicit authorization before any remote migration/deployment. Recheck remote counts and take a fresh private backup since new data may arrive. Apply pending 0003–0006 in order, then run backend/verify-d1.sql against the upgraded schema.
4. Deploy only with authorization; verify live scheduled cleanup and retention/UID isolation. Keep secrets and private exports out of source control.

The backend/ACCOUNTS.md report is authoritative for the current dual-UID model; older DEVLOG entries describe historical iterations.
