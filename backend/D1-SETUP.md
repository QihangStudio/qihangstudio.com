# Cloudflare D1 setup — 2026-12-08

Database: `qihangstudio-db`  
UUID: `7b196899-91de-4605-9da3-5c4b8823d935`  
Worker binding: `DB`  
Region: ENAM

Existing Wrangler OAuth authentication was used. The account's D1 list was empty before creation, so no duplicate database was created. Remote schema inspection showed only Cloudflare's internal table before initialization.

## Configuration and migrations

- `wrangler.jsonc`: changed only the existing D1 database name and UUID; preserved `DB`, `backend/worker.mjs`, compatibility date, asset directory/binding and Worker-first routing.
- `package.json`: local migration script now targets `qihangstudio-db`.
- Reused `backend/migrations/0001_interactive.sql` and `0002_deduplicate.sql` unchanged. Both applied successfully to local D1 and the new remote database.
- Added `backend/verify-d1.sql`: SELECT, PRAGMA and EXPLAIN only. For CLI `--command`, remove its leading comment or pass SQL beginning with SELECT; alternatively execute its individual statements.
- Updated README, backend handoff and DEVLOG. No frontend or application API code was changed for this setup.

Initialized application tables: `users`, `sessions`, `presentation_likes`, `comments`, `comment_likes`, `moderation_rules`, `moderation_reviews`, `moderation_audit`, `rate_limits`. Wrangler also maintains `d1_migrations`; Cloudflare has internal metadata tables.

UID uniqueness, composite Like primary keys, comment fingerprint uniqueness, visibility/moderation CHECK constraints and foreign keys remain in the original schema. Private feedback and replies are stored in `comments` with their existing visibility and parent/recipient fields, not in duplicate new tables.

## Verification results

- `wrangler d1 info`: confirmed the name/UUID/region of the real database.
- Local and remote read-only verification: 11 checks succeeded, including `SELECT 1`, schema/migration lists, counts, index inspection, foreign-key check, and session/comment query plans.
- All nine application table counts were zero after initialization. No production users, comments, Likes, private feedback or moderation fixtures were inserted.
- `PRAGMA foreign_key_check`: no violations.
- Unique indexes confirmed for public UIDs, presentation Likes, comment Likes and duplicate comment fingerprints.
- Actual Worker code was executed locally using a strictly SELECT-only D1 adapter that delegated bound session queries to the remote database via Wrangler. An intentionally invalid opaque token produced `/api/me` → 200 `{user:null}` and `/api/comments` → 401. The probe made two remote reads and no writes.
- This is not a claim that the new Worker has already been deployed. Authenticated production Login/comment end-to-end tests were intentionally not performed because they would create production activity and require the separate anti-abuse configuration. Existing local API/security integration tests passed: 8 groups covering registration/session/UID behavior, Likes, replies/privacy, moderation, CSRF/rate limits, admin JWT validation, path access and presentation resources.
- Wrangler configuration/type generation passed with `DB: D1Database` and `ASSETS: Fetcher`; generated verification types stayed in `/private/tmp`.
- The placeholder UUID is removed from active configuration. No conflicting `DB` bindings or redundant schema initialization were introduced.

## Still required before putting interactive features into service

- Set production `IP_SALT`, `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET` for registration/anti-abuse.
- Configure Cloudflare Access, `ACCESS_ISSUER`, `ACCESS_AUD` and `ADMIN_EMAILS` for owner administration.
- Review the updated site, then authorize deployment. These settings were not fabricated or weakened to make Login appear active.

The D1-not-found error 10181 caused by the former placeholder should no longer occur with this configuration/account. Other missing feature settings will still fail closed with their own errors.

When the owner approves publication, the exact deployment command from the repository root is:

```sh
npx wrangler deploy
```

That command has **not** been run. No commit or push has been performed. Database IDs are identifiers, not secrets; OAuth/API tokens remain in Wrangler's existing external credential store and were not copied into the project.

## 2026-12-08 account refactor follow-up

Remote was rechecked read-only: users/comments/sessions are zero and migrations remain 0001/0002. A private remote export and local export were saved before refactoring. Local now has migrations 0001–0006; remote application of pending 0003–0006 still requires separate authorization and a fresh backup. No deployment was performed. `verify-d1.sql` now requires the latest local schema and must not be run against the old remote schema before migration. See `ACCOUNTS.md` and root `PROJECT_PROGRESS.md` for current UID/lifecycle/UI rules and setup requirements.

## Official identity follow-up

The latest read-only remote check still finds users=0, comments=0 and only migrations 0001/0002. Local migration 0007 now adds the fixed system principal and 11 protected UID ledger entries. Only 00000000 is assigned; the Owner/staff slots remain reserved and there are no privileged human accounts in the actual project database. Local backup is under ignored `private/backups/official-identities-2026-12-08/`. Pending remote 0003–0007 require explicit authorization; no remote mutation/deployment was performed. The verification script now requires 0007. Follow `OFFICIAL-IDENTITIES.md` rather than treating an Access allowlist entry as sufficient application authorization.
