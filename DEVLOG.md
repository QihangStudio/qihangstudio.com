# Development Log

## 2026-10-03
- Initiate qihangstudio.com.

## 2026-10-20

Focus
Continued refinement of the Qihang Studio homepage, with emphasis on theme behavior, multilingual localization, responsive typography, procedural graphics, and the custom scroll indicator.

Homepage / Visual Direction
- Continued moving the homepage away from a generic AI / SaaS landing-page aesthetic and toward a more editorial, architectural, research-studio identity.
- Preserved the existing neutral editorial layout, spectrum color system, large display typography, and restrained UI.
- Current English hero title:
  Data, image, and stories
  in conversation.
- Hero title and supporting paragraph were aligned to the same left edge.
- Slightly increased title line spacing for a less compressed composition.
- Continued exploring localized hero wording, including:
  Chinese: 数据成形，影像显现，叙事赋义。
  Chinese section-title direction: 三径通幽。

Dark / Light Mode
- Added a complete System / Light / Dark theme system.
- Theme preference is persisted with localStorage.
- System mode follows prefers-color-scheme.
- Added an early theme initializer in <head> to prevent light-mode flashing during page load.
- Dark mode background was progressively deepened to a near-black gallery tone (#090909).
- Adjusted dark-mode surfaces, borders, menus, muted text, and spectrum colors for visibility.
- Appearance button behavior was later refined:
  - Left click directly switches between light and dark mode.
  - Right click opens the full appearance selection menu.
  - Mobile supports long-press for the menu.
- Unified theme transition timing across the page, header, and menus:
  0.28s, same easing, no transition delay.
- Existing visual fade behavior and menu animation were preserved.

Procedural Histogram
- Replaced the large set of hard-coded SVG <rect> elements with a procedural JavaScript generator.
- The histogram keeps the same visual personality:
  - low columns on the left
  - increasing visual weight toward the right
  - controlled irregularity rather than pure randomness
- Individual columns vary slightly on every page load.
- The final columns remain relatively tall so the composition stays visually weighted to the right.
- All squares continue to sample one shared spectrum gradient.
- Clicking an empty area of the hero regenerates the histogram.
- Removed the earlier fade / translate shuffle animation.
- Histogram distribution now changes immediately on click for a harder, more data-like transition.

Scroll Indicator
- Converted the original decorative vertical line into a functional scroll indicator.
- Final interaction uses:
  - a thin gray vertical rail
  - one small moving segment inside the rail
  - segment width exactly matches the rail width
  - segment never extends beyond the rail
- The moving segment changes color according to its vertical position in the Qihang Studio spectrum.
- Light mode uses a more saturated scroll spectrum.
- Dark mode uses a brighter spectrum for visibility against the near-black background.
- The gray rail is synchronized with the corresponding theme divider-line color.
- Positioning was repeatedly adjusted to avoid two problems:
  - overlapping content on smaller desktop widths
  - drifting too far inward on very wide monitors
- Current positioning follows the page/content gutter rather than using a single fixed viewport offset.
- Mobile portrait hides the custom scroll indicator.

Multilingual Localization
- Implemented localization directly inside the existing shared frontend.
- No separate language pages or routes were introduced.
- The site remains one unified interface.
- Supported languages:
  - English
  - Simplified Chinese
  - Japanese
  - French
- A local JavaScript translation dictionary now drives visible copy using data-i18n attributes.
- Language switching:
  - replaces visible text immediately
  - changes <html lang="">
  - updates accessibility labels
  - updates the language-menu checkmark
  - persists the preference using localStorage
- Saved language is restored on reload.
- English remains the default.
- Translation uses textContent rather than unsafe arbitrary HTML injection.
- Manifesto emphasis remains semantic through the existing <em> structure.
- 28 translation keys were added across:
  meta
  nav
  appearance
  language
  hero
  practice
  solutions
  gallery
  about
  manifesto
  footer
- “Solutions” was localized interpretively rather than literally:
  Chinese: 方法
  Japanese: アプローチ
  French: Approches

Localized Typography
- English and French retain the existing typography:
  Display: Cormorant Garamond
  Body / UI: Manrope
- Chinese display typography uses a light Song-style serif stack:
  Songti SC
  STSong
  Noto Serif SC
  SimSun
- Chinese body/UI typography uses a light sans-serif stack:
  PingFang SC
  Noto Sans SC
  Microsoft YaHei
- Japanese display typography uses a light Mincho stack:
  Yu Mincho
  Hiragino Mincho ProN
  Hiragino Mincho Pro
  Noto Serif JP
- Japanese body/UI typography uses:
  Hiragino Sans
  Yu Gothic
  Noto Sans JP
- CJK display sizes, line heights, and letter spacing were tuned independently rather than forcing Latin typography metrics.

Responsive / Mobile Work
- Fixed multiple portrait-mobile collisions between hero copy, histogram, footer metadata, and other elements.
- Adjusted narrow-screen title sizing and spacing.
- Adjusted histogram size and placement on mobile.
- Footer metadata now reflows more safely on narrow screens.
- Practice-list spacing was reduced where necessary for mobile.
- Added localized wrapping rules:
  - Hero-title phrases should not break in the middle of an unfinished phrase between punctuation marks.
  - On narrow screens, the title may reduce in size rather than split awkwardly.
  - Colored / emphasized text in body copy should remain together on one line where possible and move as a unit when wrapping.
- Checked layouts across approximately 320–1440 px widths.

Code Cleanup
- Removed the large hard-coded histogram SVG block.
- Fixed malformed pasted-Markdown artifacts that had entered earlier HTML versions, including broken CSS property names, escaped JavaScript syntax, malformed href values, and SVG syntax.
- Removed excessive blank lines and trailing whitespace from the HTML.
- Kept the project frontend-only with HTML, CSS, and vanilla JavaScript.
- No backend, framework, API, or database was introduced.

Validation
- JavaScript syntax checks passed.
- Browser console checks passed.
- CSS structure checks passed.
- All four languages were tested.
- Language preference persists after reload.
- Light / Dark / System theme persistence works.
- Histogram regeneration continues to work after language changes.
- Scroll indicator remains synchronized with scrolling and theme state.
- Responsive layouts were checked across desktop and mobile widths.
- No deployment configuration was changed.
- No commit, push, or deployment was performed as part of the latest localization / responsive pass.

### Notes

The homepage is still a prototype.  
Next steps:
- refine histogram composition
- improve responsive layout
- begin Solutions / Gallery page structure

## 2026-12-07

Catch-up record of work since the previous log entry, followed by the current folder organization and validation.

### Personal Notes and Gallery

- Moved Personal Notes from About to `/notes/`, preserving the creator introduction and existing essay routes. Added Notes to the existing navigation.
- Published essays 05 and 06 in English, Simplified/Traditional Chinese, Japanese and French. Preserved source paragraph order, Chinese two-character indentation and justified body text.
- Set English/French bylines to Qihang. Applied italics to the final quotation in all five versions of essay 06.
- Extended the existing Chinese fallback font character coverage without changing the chosen body font.
- Refined Notes cards against the supplied reference and generated four independent geometric previews; Gallery artwork is no longer used for those cards.
- Added Gallery category filtering and grid/list views, filled 16:9 previews, full-image viewing, and logo-coordinated colors.
- Made Notes navigation explicitly target `index.html` for direct local-file compatibility.

### Interactive Note: Lake of Art, Loch of Memory

- Reconstructed 12 PPTX slides as editable browser objects, preserving source text, images/crops, geometry and object bounds. Added localized text, Fade/Morph-like transitions, click groups, keyboard/swipe navigation, progress, effect playback and deep links.
- Used the original PPTX, silent 53.13-second MP4 and speaker script for inspection; original production files were not published or modified.
- Added the existing twelve geometric avatars, Unicode nicknames, unique eight-digit server-generated UIDs and hashed server-side sessions with HttpOnly/Secure/SameSite cookies.
- Added work Likes, independent comment Likes, two-level replies, sharing and a bottom composer. Private feedback is the default and is excluded from public feeds and counts, including after administrative approval.
- Kept ordinary website pages public. Only the interactive experience and its data/media require a visitor session. Login appears after the language selector.
- Added server-side Unicode/evasion normalization, language-aware severe-abuse matching, contextual review, moderation queues, configurable rules, duplicate checks, rate limits and production Turnstile verification.
- Protected administration with verified Cloudflare Access JWT signature, issuer, audience, expiry and owner allowlist. No visitor UID or frontend password grants admin access.
- Added Worker/D1 configuration, two migrations, local tooling, secret examples and deployment handoff documentation. Production bindings/resources have not been created or migrated.

### Folder organization

- Consolidated browser modules in `frontend/assets/interactive/`: `identity.js`, `copy.js`, `note.js`, `admin.js`, `styles.css`.
- Moved presentation sources into `private/interactive-notes/lake-of-art-loch-of-memory/`; kept original PPTX, MP4 and DOCX filenames.
- Moved the extractor to `tools/interactive-notes/extract_lalm.py`; source/output paths are based on the repository root rather than the current shell directory.
- Preserved public URLs, extracted media locations, Worker entry point and D1 migration paths. Updated imports, HTML references, README and backend handoff documentation.
- Kept dependencies and emulator state in their conventional ignored locations. Added static-asset source-file exclusions; retained unrelated working files.

### Validation and remaining setup

- Eight automated test groups passed: multilingual moderation/benign phrases, public access boundaries, sessions/UIDs, Likes, replies/private isolation, CSRF/rate/field checks, signed/forged admin JWTs, encoded-path protections, and presentation/avatar manifests.
- Both migrations applied to an existing and a fresh local D1 environment. No production database was touched.
- Browser checks covered all 12 slides and five languages at 320–1920px widths, two independent cookie sessions, same-nickname/different-UID replies, draft preservation, profile updates, logout/public browsing and theme/language persistence.
- Checked mobile comment-sheet and desktop composer placement. Real iPhone/iPad keyboard behavior, native share targets, production Turnstile and actual Cloudflare Access still require staging/device checks.
- The embedded browser denied native fullscreen; error handling was verified, successful real-device fullscreen was not claimed.
- Morph matching, translated line wrapping and missing Aptos/Calibri metrics remain approximations; perfect PowerPoint equivalence is not claimed. Artwork rights/attribution need owner review before public deployment.
- No commit, push or deployment performed.

## 2026-12-08

### Interactive Note opening layout

- Fixed a progressive-loading issue: essential interactive-page CSS was only injected by the identity ES module. A direct file preview could block that module and leave the title behind the fixed header with an effectively blank page.
- Added direct stylesheet links to the interactive and admin document heads; kept identity-module CSS loading as a deduplicated fallback for other public pages.
- Added readable static Login/title content and a localized classic-script explanation for `file://` previews. No guest session is simulated and the authentication requirement is not bypassed.
- Verified the HTTP login gate clears the header, then registered a local test visitor and confirmed the presentation renders after Login. Direct file rendering could not be visually checked because the browser tool disallows the file protocol; stylesheet paths and fallback markup were checked directly.


### Real Cloudflare D1 setup

- Verified the existing Wrangler OAuth account and confirmed its D1 list was empty before creation.
- Created `qihangstudio-db` in ENAM, UUID `7b196899-91de-4605-9da3-5c4b8823d935`.
- Replaced the placeholder binding with that real UUID; kept binding name `DB`, Worker entry point, compatibility date, static assets and other settings unchanged.
- Reused `0001_interactive.sql` and `0002_deduplicate.sql`; both passed locally and on the newly created remote database.
- Added `backend/verify-d1.sql` for read-only schema, row-count, constraint, foreign-key and query-plan verification. Adapted the verification query to D1's compound-SELECT limit; no application SQL/schema changes were required.
- Confirmed nine application tables plus migration metadata, zero application records, no foreign-key violations, and the expected unique UID/Like/duplicate indexes.
- Executed the existing Worker's session lookup through a local read-only Wrangler adapter backed by the real remote D1: `/api/me` returned 200 with no user for an invalid token, and `/api/comments` returned 401 rather than a database/schema error.
- Eight local integration/security test groups passed. Did not insert production test activity, expose secrets, deploy, commit or push.
- Deployment error 10181 from the placeholder ID is addressed in the current configuration. Turnstile, IP_SALT and Cloudflare Access remain separate production setup items; the currently deployed Worker has not been updated.

## 2026-12-08 — Permanent accounts and comment anti-spam

Extended the existing guest/session/D1 system with optional email/password accounts, single-use email verification and reset, cross-session login, and authenticated guest upgrades preserving the original user ID, eight-digit UID and associated content/Likes. Passwords use pinned noble-hashes PBKDF2-HMAC-SHA256, 600,000 iterations and random salts. Resend integration is implemented but live sender credentials/delivery remain unconfigured; the Worker CPU allowance must be reviewed before deployment.

Added local-only migration 0003, rolling 24-hour normalized duplicate detection and transactional accepted-submission guards. Every accepted comment/reply/private submission shares the configurable 12-second base interval, four-in-two-minutes/90-second wait, and eight-in-ten-minutes/600-second wait. Rejections preserve drafts/privacy/replies and return actual Retry-After seconds. Existing multilingual server moderation, admin Access and public-page access remain intact.

Added Log In / Sign Up / Continue as Guest / Make Account Permanent to the existing dialog with English, Simplified/Traditional Chinese, Japanese and French copy. Added one centered black/ivory warning overlay within the entire comment panel: 180ms fade in, 2000ms hold, 500ms fade out, no motion transforms, replacement behavior and reduced-motion support. Desktop/iPad/mobile browser layouts and all five upgrade forms were checked; the square Send control and bottom composer remain unchanged.

Validation: 25 automated tests, local D1 migration, dry-run Worker build and real local workerd password-hash execution. Account/email tests use independent cookie jars and a capturing/mocked mail transport; actual recipient mail and physical-device/OS acceptance remain pending. No remote migration, commit, push or deployment. Full manifest, setup requirements, security behavior and test boundaries are in `backend/ACCOUNTS.md`.

## 2026-12-08 — Dual UID guest lifecycle and account interface

Verified the remote D1 has zero users/comments/sessions and exported local/remote backups to ignored private storage. Added local-only migrations 0004–0006: four-digit recyclable guest slots, eight-digit immutable permanent allocation ledger, 72-hour inactivity metadata, historical identity tombstones, cleanup indexes and active-author write guards. Existing internal IDs and associations survive migration and upgrade. A verified upgrade now replaces the guest public UID with a permanent UID while preserving its internal ownership.

Guests expire on authenticated requests and through a configured hourly Cron handler. Public discussion is retained with localized deleted-guest attribution and no recycled UID; sessions, pending credentials, profile, private feedback, review copies and owned Likes are cleared. Passive reads, idempotent Likes and unchanged profile saves do not extend activity. Successful meaningful writes refresh activity transactionally with five-minute write coalescing.

Added actual-avatar/nickname/chevron header, a right-aligned three-action dropdown (My Profile / Settings / Logout), private activity panel, separate profile/security Settings, circular avatars and muted rose Logout. Profile saves synchronize current author displays and retain drafts on rejection. Added authenticated current-password change and optional native Cloudflare Email transport alongside Resend. Updated five-language copy and the Interactive Note access prompt; artwork, essays and other page designs remain unchanged.

37 automated tests passed. Browser checks covered all nine requested widths, both themes, five-language settings, profile persistence/error state, keyboard/Escape, real logout, ordinary public access and centered duplicate-reply toasts preserving draft/privacy/target/slide. Fixed narrow-screen header clipping and a click-bubbling menu dismissal discovered during testing. Local schema/foreign-key checks and dry-run build passed. Real email/physical devices/live security services and production Cron/migrations/deployment remain pending. No commit, push or deployment. Full report: `backend/ACCOUNTS.md`; resumable state: `PROJECT_PROGRESS.md`.

## 2026-12-08 — Official system identity and reserved administrator UIDs

Added local-only migration 0007 after private backup and read-only remote inspection. Qihang Studio is seeded as immutable, non-login system UID 00000000; 00000001–00000010 remain reserved, with no actual human Owner initialized. Public permanent allocation now starts at 00000011. Extended allocation history with protected reserved/assigned/retired transitions; promotion keeps the internal UUID/content/profile, retires the old UID and revokes sessions. Session and comment author identities cannot be reassigned.

Separated explicit user/moderator/admin/owner roles from account type and public UID. Privileged requests require verified Cloudflare Access plus the relevant verified application identity/permission. Added protected, explicitly configured one-time Owner bootstrap and owner-only staff assignment/demotion. Moderator access excludes private feedback and official management; admin can manage moderation but cannot grant roles or speak as the studio.

Official comment creation/editing/approval/removal remains owner-authorized, moderated and audited to the actual Access operator, separate from system authorship. Added a restrained five-language Official badge and optional own-profile Owner label while preserving the avatar/nickname/chevron header and exact three-action dropdown. No announcements, feeds, dashboards or official sample content were seeded.

47 automated tests pass; an additional isolated native workerd D1 test passed bootstrap/audit transactions. Local migration, data-count/foreign-key checks and dry-run build passed. Browser guest/deep-link/public-access/admin-denial/menu checks passed at all nine widths. Real Owner email/Access setup, actual bootstrap and real official publishing remain unperformed. Remote database remains unchanged on migrations 0001/0002. No commit, push or deployment. Full setup and authorization model: backend/OFFICIAL-IDENTITIES.md; resumable state: PROJECT_PROGRESS.md.


## 2026-12-08 — Native Cloudflare authentication email

Integrated the already-activated sending domain through sender-restricted EMAIL binding, explicit cloudflare provider, accounts@qihangstudio.com and canonical origin. Added five-language responsive HTML/text verification and recovery emails. No automatic Resend fallback; retained explicit alternative adapter and existing account security/UID/upgrade semantics.

51 automated tests passed with captured native mail; isolated native workerd/D1/email simulation passed upgrade, verification and reset. Dry-run build passed. Real delivery remains untested and unauthorized. Owner confirmed Workers Free: verified-destination-only sending and the password CPU budget remain production blockers. Added controlled remote-binding test preparation without running it, current email handoff, and PROJECT_PROGRESS update. No remote D1 changes, Owner bootstrap, deployment, commit or push.


## 2026-12-08 — Turnstile inspection and official dummy-key testing

Confirmed site-key handoff through public /api/config, secret-only server binding, required production IP_SALT, and server Siteverify calls for Guest/Permanent signup. Added exact setup handoff and four passing isolated test groups. Six real official Siteverify dummy-key tests passed fail-closed assertions for both routes: official pass response lacks required action and remains rejected; failing/spent keys also rejected. Positive registration (201/202) is separately tested with explicitly mocked production-compatible metadata. No application bypass or validation changes; no production secrets, real mail, remote D1 writes, deployment, commit or push.


## 2026-12-08 — Owner-only permanent registration with Guest access

Added safe-default owner-only server policy covering signup, guest upgrades and pending verification links, with normalized configured Owner email. Preserved Guest and secure separate reserved-UID bootstrap. Updated five-language registration/upgrade labels and public policy flag without exposing Owner email. Four new policy test groups pass; generic historical fixtures explicitly select open registration. See backend/OWNER-AND-GUEST.md and PROJECT_PROGRESS.md. Local implementation only: no remote configuration/database mutation, email delivery, bootstrap, deployment, commit or push.


## 2026-12-08 — Preserve Dashboard variables during future deployments

Added keep_vars=true and explicitly mirrored the existing custom domain, workers.dev and preview state after read-only API verification. Confirmed encrypted Turnstile/IP Secrets, exact D1/assets/Cron and current/previous version bindings. Stopped deploy had no version/deployment write; earlier successful production version is real and later Dashboard edits retain its script etag. Current production lacks EMAIL/four local vars/Owner email; remote schema remains 0001/0002, blocking latest backend deployment until separately authorized migrations. Local dry-run passes; no claim that dry-run verifies remote warning disappearance. Added backend/DEPLOYMENT-SAFETY.md and updated PROJECT_PROGRESS.md. No remote changes, commit, push or deployment.
