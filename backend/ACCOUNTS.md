# Dual-account identity system — implementation report

Updated 2026-12-08. The later [official identity / reserved UID extension](OFFICIAL-IDENTITIES.md) adds a non-login system principal, explicit roles and controlled UID retirement. That report governs reserved IDs and privileged operations. This report supersedes the previous single eight-digit UID design. Local implementation and verification are complete; production configuration/deployment are pending.

## 1. Architecture and data safety

Internal UUIDs remain immutable and never recycled. All sessions, comments, replies, Likes, feedback and credentials reference that internal ID. Public UIDs are strings: Guest `0000`–`9999`; ordinary Permanent `00000011`–`99999999` (00000000 is system-only; 00000001–00000010 are reserved). A public UID is never an authentication credential or an ownership lookup key.

Before changing schema, remote read-only inspection confirmed **0 users, 0 comments, 0 sessions**, with migrations 0001/0002. Local development data was retained rather than assumed disposable. Both databases were exported to ignored `private/backups/account-refactor-2026-12-08/local-before.sql` and `remote-before.sql`; backup files were verified nonempty. No remote migration or user-data mutation was executed. Keep backups private and out of `frontend` and Git.

## 2. Database and migrations

The existing database name, UUID and `DB` binding remain unchanged. The current logical tables are:

| Table | Purpose |
|---|---|
| users | Immutable ID, current public UID/type/profile, last activity, expiry, disabled/tombstone state |
| guest_uid_slots | 10,000 reusable four-digit slots, unique active owner |
| permanent_uid_ledger | Non-recyclable reserved/assigned/retired UID history; active owner index |
| identity_grants / official_actions | Private append-only privileged-assignment and actual official-operator audit |
| account_credentials | Verified unique normalized email and salted password hash |
| account_tokens | Hashed expiring single-use verification/reset requests |
| sessions | Hashed random server-managed session secrets and expiry |
| comments / comment_likes / presentation_likes | Existing content and relationships, always keyed by internal ID |
| moderation_rules / moderation_reviews / moderation_audit | Existing private moderation and administrator records |
| comment_submission_claims / comment_submission_state | Transactional duplicate protection and accepted-submission cooldown |
| rate_limits | Short-lived hashed abuse counters |

New migrations:

- `0004_dual_identity_lifecycle.sql`: replace the old eight-digit-only users constraint through deferred foreign keys, retaining every internal ID and association. Existing verified permanent UIDs are preserved; legacy guests receive four-digit UIDs. Adds slot pool, permanent ledger, lifecycle fields and atomic upgrade/anonymization triggers. If a legacy database contains more than 10,000 guests, migration fails rather than silently dropping users; resolve capacity before retrying.
- `0005_identity_invariants_and_indexes.sql`: protect the permanent ledger and historical internal identities, reject missing active UIDs, and index cleanup/ownership queries.
- `0006_active_identity_writes.sql`: reject comments/Likes from disabled/expired identities at write time, including cleanup races.

Migrations 0001–0007 are applied **locally**. Remote still has only 0001/0002. Previously added 0003 and these new migrations require separate production authorization. Schema/foreign-key checks passed locally. Migrations 0004–0006 are pre-launch, uncommitted migration files; no existing user records were reset.

## 3. Guest UID allocation and expiration

`backend/identities.mjs` defines the 72-hour lifetime and five-minute activity-write coalescing interval. Allocation uses rejection-sampled cryptographic randomness to choose a starting slot, then selects a free slot; an atomic SQL trigger reserves it with the new immutable identity. Concurrent collisions retry, and pool exhaustion returns a localized 503 offering retry/permanent registration. Production Turnstile and existing IP registration throttling remain required.

A guest becomes unauthorized when its server-side `expires` is reached, even before cleanup. `/api/me` cannot restore it. The hourly Cron Trigger (`17 * * * *`, UTC) processes bounded batches of 200, up to the whole 10,000-slot pool. Registration also reclaims expired slots; an expired authenticated request cleans its own tombstone. Cron is configured locally but is not active in Cloudflare until deployment.

Successful initial Interactive Note entry, explicit account-interface interaction, accepted comments/replies/private feedback, actual Like changes and changed profile saves can refresh activity. Reads (`me`, profile/feed, slides/media), visibility/focus refresh, invalid writes, identical Like retries and unchanged profile saves do not renew it. Activity timestamps use server time, are coalesced for up to five minutes, and the explicit activity endpoint is same-origin/authenticated and capped at six requests/hour. This is not a claim that a server can prove every explicit HTTP action was performed by a human; retain Cloudflare bot controls/Turnstile in production.

Comment insertion and activity refresh are one D1 batch. Profile updates and actual Like changes also refresh activity atomically. Database write guards prevent a request racing cleanup from recreating expired activity.

## 4. Guest retention policy

Expiration atomically:

- Revokes sessions and pending email requests.
- Frees the four-digit UID.
- Erases nickname/avatar and disables authentication.
- Deletes the guest's private feedback, private moderation review copies, presentation Likes, comment Likes and submission state.
- Retains public comments/replies (including their existing moderation status) linked to the original non-authenticatable internal tombstone.

Public feeds immediately mask expired authors even if cron has not run. Retained comments display localized **Deleted Guest**, a neutral circular avatar and no recycled UID. Reply mention targets are anonymized too. Another visitor reusing the four-digit UID gets a new internal ID, no prior sessions, no activity ownership and no previous Likes. Other visitors' replies and Likes on retained public discussion remain associated with their original owners.

The exact three-day disclosure is present during guest registration and in My Profile/Settings in all five languages. Cookie sessions retain their normal security expiration; losing a guest session cannot be repaired using a UID. Upgrade while signed in to retain continuity.

## 5. Permanent UID and upgrade

Verified accounts receive a cryptographically allocated unique eight-digit UID, including leading zeros. The ledger reserves it permanently. Ordinary profile changes cannot edit it; only an authorized Owner operation can move a verified account to an unused reserved UID while retiring its previous UID forever. Controlled database transitions and delete/replace guards protect allocation history. Permanent accounts do not expire due to inactivity.

Upgrade requires the valid original guest session when requesting and completing email verification. The token claim, account-type/UID change, permanent ledger insertion, guest-slot release, credential binding and session rotation occur in one D1 transaction. The internal ID, profile, creation time, comments/replies, private feedback and both Like types remain unchanged. Failed verification or email collision does not remove the guest or merge accounts. Successful upgrade replaces the four-digit public UID with a new eight-digit UID, as required by this specification.

## 6. Email and password security

Existing secure signup, verification, login and forgot-password flows remain in place. Verification expires in one hour; reset in 30 minutes. Tokens are stored as SHA-256 hashes, consumed once through guarded batches, and invalidated on successful reset/upgrade. Email links carry the secret only in a fragment; the account page removes it immediately and uses `no-referrer`. Signup/upgrade verification also confirms the chosen password to prevent unsolicited-signup pre-hijacking.

`@noble/hashes` PBKDF2-HMAC-SHA256 uses 600,000 iterations, fresh random 16-byte salt and a 32-byte derived key. Verification uses native HMAC verification for safe comparison. Passwords support Unicode, require at least six code points, reject a small common-password set and are never truncated, logged or stored in plaintext. The 4096 UTF-8 byte bound is a documented request-abuse limit, not a short conventional password limit. This is not a comprehensive breached-password corpus.

Keep adequate Worker CPU budget: pure-JavaScript PBKDF2 is CPU intensive (the unchanged hash path previously measured around 2.7 seconds end to end in local workerd). Use a compatible paid CPU allowance, consider `limits.cpu_ms: 30000`, and benchmark staging load. No billing or CPU plan setting was changed.

HttpOnly/Secure/SameSite=Lax host cookies contain random 32-byte secrets; only hashes are in D1. Independent devices have independent sessions; logout revokes the current one. Reset, upgrade and authenticated password change revoke old sessions. Password change requires the current password and matching new confirmation; concurrent stale changes cannot revoke a winning replacement session. Login, reset/email requests, password changes, explicit activity and registrations are server-rate-limited. CSRF Origin checks, bounded JSON, parameterized SQL and safe text-node rendering remain in force. Generic email/login responses avoid public account enumeration. Public accounts never gain Cloudflare Access administrator privileges.

References: [noble-hashes](https://github.com/paulmillr/noble-hashes), [OWASP password storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).

## 7. Email provider status and exact setup

The active repository configuration now uses **Cloudflare Email Sending**, sender `Qihang Studio <accounts@qihangstudio.com>`, and the native `EMAIL` binding. The owner reports domain onboarding complete and confirms Workers Free, which restricts delivery to verified destinations. See [current integration, tests and controlled real-test procedure](EMAIL-SENDING.md). Resend is an explicit alternative only, with no automatic fallback. Historical setup instructions below remain for reference; actual recipient delivery has **not** been tested.

Cloudflare Email Sending is available through a Workers binding. Arbitrary public recipients require an appropriate paid plan; the free plan is restricted to verified destinations. The repository now declares the sender-restricted native binding; production deployment and unrestricted sending allowance remain pending. See [Cloudflare Email Service](https://developers.cloudflare.com/email-service/) and [native send API](https://developers.cloudflare.com/email-service/api/send-emails/workers-api/).

Choose one provider before a separately authorized staging/production deployment:

**Resend**

1. Add and verify a sending domain in Resend using its requested DNS records.
2. Create a domain-scoped sending key.
3. Set Worker secrets interactively: `wrangler secret put RESEND_API_KEY`, `EMAIL_FROM`, `SITE_ORIGIN`. Set `EMAIL_PROVIDER=resend` or leave its default.
4. Use a verified sender such as `Qihang Studio <accounts@qihangstudio.com>` and exact canonical HTTPS `SITE_ORIGIN` with no path/trailing slash.

**Cloudflare native Email Sending**

1. In Cloudflare Compute → Email Service → Email Sending, onboard the domain and finish sender/DNS verification. Confirm account/recipient/plan eligibility.
2. Add the reviewed `send_email` binding, for example `[{"name":"EMAIL","allowed_sender_addresses":["accounts@qihangstudio.com"]}]`, with the appropriate account configuration. Do not enable remote bindings during local tests unintentionally.
3. Set `EMAIL_PROVIDER=cloudflare`, `EMAIL_FROM=accounts@qihangstudio.com` and the exact canonical HTTPS `SITE_ORIGIN`. Resend credentials are unnecessary for this choice.

Provider failures or missing configuration fail closed with localized messages; guest access still works. Local tests use a loopback-only injected capturing mail function, or mocked native/Resend calls. No test email was sent externally, no delivery was fabricated, and no key was added to Git. Verify real inbox/spam delivery, expiry, reset and cross-device login in staging after setup.

## 8. Header, dropdown, My Profile and Settings

The existing Login control remains immediately after the language selector with its established typography. Authenticated state shows a real circular 28px avatar, actual truncated nickname and restrained chevron. Narrow screens reduce visible nickname width rather than clipping the control; the full nickname remains its accessible name.

The right-aligned compact dropdown has a circular 42px avatar, nickname, account type and correctly formatted UID, followed by exactly three primary icon actions: My Profile, Settings, Logout. Outside click, Escape, keyboard arrows/Home/End and touch work. Logout uses muted rose text/background in both themes and calls the real revocation endpoint. Menu transitions respect reduced motion.

My Profile is an authenticated private panel with an 80px avatar, identity/type/expiry/verified status, own public comments, replies, presentation Likes and comment Likes. Data is queried only by the server-authenticated internal ID, never a selected UID. Lists are bounded to 100 per category (pagination is not implemented). No private feedback appears in public APIs or another user's profile.

Settings separates profile editing from account security. It provides a nickname field, the existing 12 circular avatars, selection/preview, one Save Changes action, guest expiry/upgrade or permanent verified email/password change. Nickname validation counts grapheme clusters with Intl.Segmenter (2–24), allows duplicates and applies existing abuse/impersonation moderation. UID/type/internal ID are not editable. Errors retain the unsaved name/avatar; success updates the header, dropdown, panels and server-joined comment/reply author displays. All user avatars have equal width/height, 50% border radius and object-fit cover; source artwork is unchanged.

## 9. Comments, warnings and unrelated features

Existing moderation, 24-hour NFKC/whitespace/case-normalized duplicate prevention and 12/90/600-second accepted-submission cooldowns are retained, with actual HTTP 429 Retry-After values. Atomic claims/state prevent parallel bypass. The one clearly defined `COMMENT_POLICY` remains in `submissions.mjs`.

The same one-per-panel black 85%/ivory warning overlay remains centered in the entire Audience Thoughts panel. It fades in for 180ms, holds 2000ms, fades out 500ms, replaces existing warnings and respects reduced motion. It preserves draft, privacy, reply target, panel, slide and focus. The bottom composer, 280-character limit and small square Send immediately beside the counter remain intact.

English, Simplified/Traditional Chinese, Japanese and French all use the existing copy dictionaries, saved preference and language-change lifecycle. User comments are not translated. Presentation artwork, object layout, animations, essays, other page designs, theme behavior and scroll indicator were not redesigned. Ordinary public pages remain public; only Interactive Notes require guest or permanent identity.

## 10. Account deletion implementation path

Guest expiration is fully implemented. Self-service permanent deletion is **not exposed** yet; this is the explicitly permitted documented implementation path:

1. Add a same-origin authenticated deletion request requiring a fresh current-password check and a short-lived, single-use confirmation challenge; rate-limit it. Never authorize by public UID.
2. In one guarded D1 batch, revoke all sessions/tokens, remove verified credentials and personal profile/private feedback/review copies/owned Likes, and change the existing row to disabled `deleted_permanent` with `uid=NULL` and blank profile. Keep the internal tombstone and `permanent_uid_ledger` untouched; its delete/update protections must remain.
3. Retain public discussion using the same ownership-isolated historical model, and add a localized Deleted Account label for permanent tombstones rather than calling them guests. Preserve other authors' replies/Likes.
4. Clear frontend identity after confirmation and test replay, CSRF, stale-session races, content visibility and the ledger's refusal to reuse the retired permanent UID. Never delete the users row or allocation ledger as a shortcut.

This workflow needs implementation and acceptance tests before offering self-service deletion; no deletion endpoint/button is claimed complete.

## 11. Validation actually performed

- `npm test`: **47 tests passed**, including secure signup/reset/login, original-session upgrade, internal identity/content/Like preservation with new permanent UID, leading zeros, final-slot concurrency/exhaustion, ledger immutability, 72-hour expiration, read/idempotent-write non-renewal, throttled activity, cron cleanup, recycled-UID isolation, anonymity/retention, cleanup/write races, profile ownership/validation, password change/session revocation, both mocked mail transports, existing multilingual moderation/admin protection, cooldowns/duplicates/concurrency, and toast timing/replacement/reduced motion/keyboard-area math.
- Local D1 migrations through 0006 and read-only foreign-key/schema/pool checks passed; no orphan foreign keys. A dry-run Worker build passed with the original DB/assets binding. Cron handler is exercised with a controlled test clock; it is not deployed remotely.
- Browser menu checks at **320, 375, 390, 430, 768, 820, 1024, 1280, 1440px**: header/menu in viewport, exactly three actions, right-edge alignment, no horizontal overflow. The initial 320px clipping issue was fixed and retested.
- Settings at mobile/tablet/desktop: 12 circular avatars, visible fields within the dialog, successful nickname/avatar persistence, failed impersonation name retaining draft/selection, five-language form copy, keyboard/Escape and real Logout. My Profile returned actual synthetic local comments and both Like categories after submitting them.
- Duplicate reply browser tests retained draft, public mode, reply target and slide 4. Toast center error was under 0.01px horizontally, 0px vertically on desktop/tablet and under 1px mobile rounding. Composer remained at the bottom; public comment avatars measured 34×34px circles. Both themes were checked. Logged-out homepage rendered normally without an auth modal.
- Screenshots saved outside the repository under `/private/tmp/qihang-account-menu-*.jpg`, `/private/tmp/qihang-settings-*.jpg`, `/private/tmp/qihang-lifecycle-toast-*.jpg`.

Not claimed tested: real recipient email delivery, physical cross-device login, physical iPhone/iPad keyboard, live Turnstile, real administrator Access login, production cron or production migration/deployment. Permanent password flows are covered by server/API tests with independent cookie jars and captured mail; browser tests exercised a synthetic local guest. Physical OS reduced-motion/keyboard behavior remains staging acceptance beyond component/viewport tests.

## 12. Files and next steps

New: `identities.mjs`, migrations 0004/0005/0006, `frontend/assets/interactive/account-panel.js`, `lifecycle-copy.js`, `tests/lifecycle.test.mjs`, root `PROJECT_PROGRESS.md`.

Updated: `accounts.mjs`, `submissions.mjs`, `worker.mjs`, `wrangler.jsonc`, frontend identity/copy/note/styles, Interactive Note access copy, test helpers/account/interactive/toast suites, `.dev.vars.example`, README, D1 verification/setup documents and DEVLOG.

Next: review this implementation; configure the mail provider, Worker CPU budget, Turnstile and Cloudflare Access; obtain explicit authorization before applying pending remote migrations 0003–0007 and deployment. Take a fresh private backup before that later operation, since today's empty remote counts may change. Verify production/staging email, scheduled cleanup, physical devices and security controls. No commit, push, deployment or remote migration was performed in this task.

The protected initial Owner procedure and administrative authorization now require both verified Cloudflare Access identity and explicit application authorization; follow OFFICIAL-IDENTITIES.md before enabling moderation. No actual human Owner has been initialized.
