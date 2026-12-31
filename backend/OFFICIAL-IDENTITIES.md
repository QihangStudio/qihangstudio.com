# Official principal, reserved UIDs and administrative roles

Implemented and tested locally on 2026-12-08. Migration 0007 is applied locally only. Production remains unchanged. No actual human Owner or administrator has been initialized.

## UID and principal model

| Public UID | Principal | State after local migration |
|---|---|---|
| 00000000 | Qihang Studio | Seeded non-login system principal |
| 00000001 | Primary human Owner | Reserved, unassigned |
| 00000002–00000030 | Approved future administrators/moderators | Reserved, unassigned |
| 00000031–09999999 | Excluded from new allocations | Existing identities retained |
| 10000000–99999999 | Ordinary permanent registrations/upgrades | Sequentially allocated, never recycled |
| 0000–9999 | Guests | Existing independent recyclable namespace |

All UIDs remain strings. Immutable internal UUIDs are the only ownership/foreign-key identity. Roles are explicit `user`, `moderator`, `admin`, `owner` fields, separate from `account_type`. The system principal has no human role, no password credentials, no sessions, no expiry and a fixed name/avatar record. Its UID/name/type cannot be changed through application APIs or ordinary database updates.

The public permanent allocator uses a transactional cursor starting at 10000000, skipping assigned and retired numbers. Database insert guards reject reserved UIDs and elevated roles on ordinary account creation; guest conversion must remain role `user` and choose a regular UID. All 31 reserved ledger entries exist before registration can run. If migration finds a conflicting pre-existing low UID, it fails and rolls back rather than overwriting a user. Resolve such a conflict only through a separately reviewed migration and backup; current local/remote data had no such permanent accounts.

`permanent_uid_ledger` now records `reserved`, `assigned`, `retired`, allocation time and retirement time. UID rows cannot be deleted. Only a matching, unconsumed server-created administrative grant can transition an assigned UID to retired or claim a reserved UID. A partial unique index permits only one currently assigned UID per internal user while retaining all retired allocations forever. Once assigned, a reserved UID cannot be allocated to a different internal identity, even after demotion or deletion.

## Access and application authorization

Every privileged request first validates the Cloudflare Access RS256 JWT signature against the configured issuer's JWKS, exact issuer, audience, expiration, not-before and normalized email allowlist. It then resolves that email to a verified, enabled permanent account and checks its explicit application role. A normal cookie/email-password login alone, a nickname, an eight-digit UID or JSON `role` parameter never grants administration.

| Application role | Privileged permissions, additionally requiring valid Access |
|---|---|
| user | None |
| moderator | Public moderation queue; approve/hide public human comments |
| admin | Public/private moderation; moderation rule management |
| owner | All above; reserved identity/role assignment; official publishing/editing/approval/removal |
| system | Not a login identity or administrative operator |

Static `/admin` and `/admin/*` also require the verified application mapping. Moderator responses exclude private feedback, private review records and official moderation controls. Admin cannot assign roles or publish as Qihang Studio. Existing admin UI hides unavailable rule controls; server checks remain authoritative. Ordinary website pages remain public.

The first Owner bootstrap is the sole provisioning exception to an existing administrative role: it requires an explicitly enabled server flag, configured exact Owner email, valid allowlisted Access identity, and an already verified permanent account for that same email. It never uses registration order or a supplied UID.

## One-time Owner bootstrap — not performed yet

No Owner email was supplied/configured in this task, and real mail/Access provisioning is still pending. Therefore `00000001` remains reserved in the actual project database. Test Owners were created only in isolated test databases.

After a separately authorized deployment/staging setup:

1. Configure the chosen email provider, `SITE_ORIGIN` and normal signup/verification. Create or upgrade the intended human account and verify its email. It initially receives a regular UID and role `user`; this does not grant administration.
2. Configure Cloudflare Access protection for `/admin`, `/admin/*` and `/api/admin/*`. Set `ACCESS_ISSUER`, `ACCESS_AUD`, and `ADMIN_EMAILS` including the intended owner's verified email. Do not put credentials or JWTs in URLs, frontend files or Git.
3. Explicitly set server secret `OWNER_EMAIL` to that exact verified email, and temporarily set `OWNER_BOOTSTRAP_ENABLED` to string `true`. Use interactive Worker secret configuration, not hardcoded personal values. Default is disabled.
4. Authenticate as that same email through Cloudflare Access. From an approved same-origin administrative HTTP client/session, send **POST `/api/admin/bootstrap-owner`**, JSON body `{}`, with the normal same-origin `Origin` and JSON content type. Access supplies its verified assertion; ordinary app cookies or client-provided email/UID/role cannot substitute for it. The protected endpoint has no public signup button.
5. On success, the original internal ID, password/email, profile and content stay intact. Its old UID is retired, `00000001` is assigned with explicit `owner` role, the one-time grant is audited/consumed, and old normal application sessions are revoked. Sign in again with the existing verified email/password. Public recovery/cross-device login retain the same Owner identity and role, but admin requests still require Access.
6. Disable/remove `OWNER_BOOTSTRAP_ENABLED` immediately. The database already prevents another bootstrap even if the flag is accidentally left enabled. Check the assigned ledger row and consumed `identity_grants` audit. Do not reset the ledger to repeat bootstrap.

If any gate fails, no UID/role/retirement/session changes are committed. There is no first-registrant promotion, unverified-email promotion, UID-only recovery or fallback Owner password.

## Future assignments and demotion

An initialized Owner with valid Access may POST `/api/admin/identity` with JSON:

```json
{"email":"approved-person@example.test","uid":"00000002","role":"moderator"}
```

The target must already be a verified enabled permanent account. The server resolves its immutable ID from the verified email, creates a one-use grant, changes UID/role atomically, retires the old permanent UID, consumes the audit grant and revokes target sessions. Comments, replies, Likes, profile and credentials retain their original internal owner.

Supported elevated target roles are `moderator` and `admin` in slots 00000002–00000030. Role `user` demotes an existing holder **without changing or freeing its reserved UID**. An already used/retired UID cannot be transferred to another account. Concurrent claims produce one winner; losing transactions restore the target's old UID/role/ledger and leave no pending grant. Moving an administrator between unused reserved slots retires the previous slot permanently.

Role assignment does not edit Cloudflare Access policies or `ADMIN_EMAILS`. Add the approved staff identity to those independent gates through the owner's normal configuration process before expecting admin access. Demotion immediately fails the application-role check even if the person's Access session remains valid.

No role controls were added to ordinary Settings. No generic account-deletion or Owner-transfer bypass was introduced. Do not apply a future generic deletion flow to the last Owner without a separately designed authorized transfer/recovery procedure. The earlier permanent-deletion implementation path must remain role-aware: preserve tombstones, grants and the UID ledger; never reclaim an Owner UID by deleting records.

## Official comments and audit

No announcements, notification feeds, dashboards or official sample posts were seeded. Existing comment rendering can display `Qihang Studio` with its logo and restrained localized `UID 00000000 · Official` badge. The badge comes only from the server's system-author classification, never a client flag or nickname. Human Owner comments remain human comments unless the dedicated official operation is used.

Owner + Access operations:

- **POST `/api/admin/official-comment`**: `{ "text": "…", "slide": 1 }`; optional public `parent` comment ID. The author is fixed to the system principal; private parents/visibility are rejected.
- **PUT `/api/admin/official-comment`**: `{ "id": "…", "text": "…" }`; edits only existing system-authored content.
- Existing **PUT `/api/admin/comment`** approval/removal additionally requires Owner permission for system-authored rows.

Creation obeys the same 280-character validation, server moderation, normalized duplicates and accepted-submission cooldowns as visitor comments. Severe abuse is rejected, uncertain official submissions remain pending, edits re-run moderation, and edits cannot restore removed content. Private visitor feedback is never automatically republished.

`official_actions` records the real immutable operator ID, verified Access email, target comment, action and server time. Create grants/audit, submission claim, comment and cooldown updates are one D1 batch, with a deferred FK to the comment created in that batch. Database guards allow the otherwise non-login system author only when the exact authorized create audit exists. Operator eligibility is rechecked in SQL. Edits/approval/removal add immutable audit rows too. Public APIs return no operator email or private audit details.

`identity_grants` similarly records exact old/new UID/role, target ID, operator ID/email, action/time and single-use consumption. Public APIs never expose these records or use them as login credentials.

## Files and migration

New: `backend/permissions.mjs`, `backend/privileged.mjs`, `backend/migrations/0007_official_identity_and_roles.sql`, `frontend/assets/interactive/official-copy.js`, `tests/privileged-helpers.mjs`, `tests/privileged.test.mjs`, this report.

Updated: public UID allocator; account role projection; Worker admin/feed paths; official transactional submission support; role-aware existing admin controls; own-profile/dropdown role labels; official badge rendering/styles/localization; auth/lifecycle/test helpers; configuration examples and handoff documents.

The existing D1 name/UUID/binding are unchanged. Before migration, a new local export was saved to ignored `private/backups/official-identities-2026-12-08/local-before.sql`. A fresh remote read-only check again found 0 users/0 comments and migrations 0001/0002 only. No production data was changed. Local human/comment/Like records were preserved; the only seeded identity is the system principal. Browser regression added one synthetic local guest, not an Owner.

## Verification and remaining work

- **47 automated tests pass**, including all prior lifecycle/auth/comment regressions and new system restrictions, reserved range, first-user non-promotion, configured/verified one-time bootstrap, concurrent bootstrap/assignment, explicit roles, forged-role denial, dual Access/application gates, Moderator/Admin privacy boundaries, immutable/retired allocations, privileged audit, official moderation/cooldowns/edit/remove, Owner password login/reset/session revocation, and safe migration rollback on a conflicting reserved UID.
- A separate isolated Miniflare/workerd D1 integration applied all migrations and executed the real application bootstrap and official audit/claim/comment transactions against the native D1 engine; foreign keys stayed valid. This invoked application operations with synthetic actors in an ephemeral test database, not a real Access login or the project Owner.
- Local migration 0007 and foreign-key checks passed. Pre-migration data counts were compared to current local data; comments and both Like tables remain intact. Dry-run Worker build passed without upload/deployment.
- Browser checks retained the real-avatar/nickname/chevron and three-item menu across all nine widths, resumed slide 4, showed no Owner label for an ordinary guest, denied the admin page, and preserved public browsing/logout. Official badge and role keys are localized in English, Simplified/Traditional Chinese, Japanese and French. No real official content was fabricated for browser screenshots.
- Access cryptography is tested with generated test keys/JWTs; actual Cloudflare Access enrollment, verified real Owner email, real mail delivery and live production role operations have not been performed. Owner bootstrap remains uninitialized. Prior mail/CPU/Turnstile/Access configuration requirements remain in `ACCOUNTS.md`.

Remote application of pending migrations 0003–0007, deployment, commit and push all still require explicit authorization. Take a fresh private backup before any later authorized remote operation. `PROJECT_PROGRESS.md` records the resumable state.
