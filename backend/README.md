# Interactive Notes: local implementation and deployment handoff

Current mail configuration: [Cloudflare Email Sending integration and test procedure](EMAIL-SENDING.md). Sending domain activation is owner-confirmed; Workers Free still limits recipients. No actual inbox delivery or production deployment is claimed.

The ordinary site remains public. Only the interactive experience and its data/media endpoints require a guest or permanent-account session. See [permanent accounts and anti-spam handoff](ACCOUNTS.md) for the current extension and production prerequisites. The real D1 database has now been created and initialized; the Worker/site has not been deployed. See [D1 setup report](D1-SETUP.md).

## Files for this extension

- `worker.mjs`: Worker API, static routing, sessions, D1 reads/writes, privacy boundaries, Access JWT verification, request validation, Turnstile, throttling.
- `moderation.mjs`: server-only Unicode normalization, mixed-script/obfuscation matching, multilingual severe-abuse policy, contextual review and spam rules.
- `migrations/0001_interactive.sql`, `migrations/0002_deduplicate.sql`: users, sessions, work Likes, public/private comments and replies, comment Likes, rules, review records, audit records, rate counters and constraints.
- `../frontend/notes/lake-of-art-loch-of-memory/index.html`: interactive experience shell.
- `../frontend/notes/lake-of-art-loch-of-memory/slides.json`: 12 object-level slides extracted from the PPTX; this URL is protected and the UI loads it via `/api/slides`.
- `../frontend/notes/lake-of-art-loch-of-memory/translations.json`: visible slide text in five languages, preserving the English source; loaded through authenticated `/api/slide-translations`.
- `../frontend/notes/lake-of-art-loch-of-memory/media/*`: 11 extracted images, addressed via authenticated `/api/media`.
- `../frontend/assets/interactive/identity.js`, `copy.js`, `note.js`, `admin.js`, `styles.css`(all in the same directory): identity, shared localized interface copy, playback/social behavior, admin interface and scoped styling.
- `../frontend/admin/index.html`: administrator UI, protected at the Worker layer.
- `../frontend/assets/notes-landing.css`: a restrained arrow for the now-available first card.
- `../frontend/notes/README.md`: link the content maintenance notes to this backend handoff.
- `../frontend/notes/index.html`: existing first card becomes an ordinary link to the implemented experience; other cards and the notes list are preserved.
- Existing public HTML files: one relative module-script addition loads the shared Login/profile control immediately after the language selector. Existing content is retained.
- `../tools/interactive-notes/extract_lalm.py`: reproducible source extraction (requires `python-pptx`); it never exports speaker notes or original document downloads.
- `../tests/interactive.test.mjs`: Worker tests against real in-memory SQLite with a D1-compatible adapter, plus privacy/auth/moderation assertions.
- `../package.json`, `../package-lock.json`, `../wrangler.jsonc`, `../.gitignore`, `../frontend/.assetsignore`: local toolchain, bindings and private source exclusion.

## Local setup

Requires Node 24+ (tests use `node:sqlite`) and npm.

```sh
npm ci
npx wrangler d1 migrations apply qihangstudio-db --local
npx wrangler dev --local --ip 127.0.0.1 --port 8785 --var LOCAL_DEV:true
npm test
```

Open `http://127.0.0.1:8785/notes/lake-of-art-loch-of-memory/?slide=4`. Login resumes on slide 4. `file://` and a plain static server cannot provide real sessions, private feedback or the API; ordinary static pages still work.

`LOCAL_DEV=true` bypasses Turnstile only for a loopback hostname. It never enables administrator access, and it has no effect on a public hostname. Do not configure it in production. The four-digit guest UID and eight-digit permanent UID are never authentication credentials. HttpOnly/Secure/SameSite=Lax cookies contain random server-issued tokens; only their SHA-256 hashes are stored. Session security expiry is 30 days; guest identities additionally expire after 72 hours of inactivity. Guests receive reusable four-digit UIDs, permanent accounts receive ledger-protected eight-digit UIDs, and upgrades preserve the internal ID while replacing the public UID. See `ACCOUNTS.md` for retention, Cron and the complete current architecture. Losing a guest session cannot be repaired by knowing its UID.

The existing 12 `.webp` geometric avatars are used by validated basename identifier, never a client URL. Public responses contain the nickname/avatar/public UID, never session tokens. Nicknames can repeat; replies resolve their recipient from the parent comment’s server-stored author ID.

Likes use explicit desired state and composite unique keys. Identical normalized text from the same account across all slides/visibility/threads in the same presentation is rejected within a rolling 24 hours, with concurrency-safe claims. Accepted submissions share 12-second / 90-second / 600-second cooldowns. Private content is never automatically republished. See `submissions.mjs` and `ACCOUNTS.md`. The feed is bounded to 200 recent approved comments; pagination is not implemented in this version.

## Production setup status

1. Completed with owner authorization: `qihangstudio-db`, UUID `7b196899-91de-4605-9da3-5c4b8823d935`, binding `DB`. Migrations 0001 and 0002 are applied locally and remotely. Migrations 0003–0007 (accounts, dual UID lifecycle and write guards) are applied locally only; remote application requires separate authorization and a fresh backup.
2. Configure `TURNSTILE_SITE_KEY` and secret `TURNSTILE_SECRET`. Registration verifies success, hostname and action `register` at Cloudflare’s verification endpoint. Missing configuration fails closed.
3. Set a long random secret `IP_SALT` to hash IP-based rate-limit identifiers. Raw IP addresses are not persisted. Expired rate counters and sessions are cleaned during mutations.
4. Configure Cloudflare Access for **both** `/admin/*` (and `/admin`) and `/api/admin/*`. Set `ACCESS_ISSUER` (the exact `https://TEAM.cloudflareaccess.com` issuer), `ACCESS_AUD` (application audience), and comma-separated `ADMIN_EMAILS` (explicit owner allowlist). Worker code verifies the RS256 signature against issuer JWKS, expiration, issuer, audience and email. A UID or an unverified Access header never grants administration. Missing Access config denies access. The allowlisted Access email must also resolve to a verified enabled permanent account with the required explicit application role. Follow `OFFICIAL-IDENTITIES.md` for the protected one-time Owner bootstrap; neither UID nor Access alone grants a role.
5. D1 initialization and read-only verification are complete. Deploy the updated Worker/site only after owner review; no deployment has been performed.

Keep secrets in Cloudflare secret bindings or ignored `.dev.vars`, never in HTML, source JSON or Git. `frontend/.assetsignore` also excludes raw presentation/video/Word/Photoshop files if they are accidentally placed under the static root later. Static assets remain rooted at `frontend`, excluding `private/`, backend code, speaker script, PPTX and MP4. The Worker runs first to prevent encoded-path bypasses, then serves ordinary pages without authentication. Protected presentation responses are `private, no-store`.

## Moderation and privacy

All registration/profile/comment/reply/private-feedback writes are checked on the server. Layers include field/schema limits; NFKC and invisible-character normalization; selected Cyrillic/Greek confusable handling; punctuation/spacing and common leetspeak normalization; word boundaries for Latin languages; targeted Chinese/Japanese expressions; contextual review; duplicate detection; mention/link limits; per-account/IP throttles; and production Turnstile for identity creation.

Severe matches are rejected. Ambiguous personal abuse, potentially harmful scholarly quotations, and spam signals go to review. Ordinary criticism and harmless substring collisions are allowed; strong disagreement alone is not an abuse classification. This policy is a maintained rules/context/human-review system, **not a claim of comprehensive semantic detection of every abuse in every language**. Administrators must periodically review false negatives/positives and update rules. Custom UI rules are literal terms (escaped server-side to avoid regex injection); English/French terms get word boundaries. Code-level defaults support carefully reviewed regex patterns. Disabling or overriding a default uses the same rule ID.

Public comments are exposed only when `visibility='public' AND status='approved'`; replies also require a visible parent. Private feedback stays private even when pending, flagged or approved by an administrator. Approval never changes visibility. Private feedback and review records are returned only by verified admin endpoints and never included in public feeds or totals. Blocked text can be retained in the private moderation review log. Client-provided author IDs/status/recipient IDs are ignored; replies bind to server-resolved authors. HTML is displayed via text nodes, parameterized SQL is used, and JSON mutations require same-origin Origin and bounded request bodies.

## Presentation fidelity and localization

Source: `private/interactive-notes/lake-of-art-loch-of-memory/LALM.pptx`, `private/interactive-notes/lake-of-art-loch-of-memory/Video.mp4` and `private/interactive-notes/lake-of-art-loch-of-memory/Presentation.docx`, preserved unchanged. PPTX canvas is 1280 × 720. Object bounds, text runs/font sizes/style/tracking, RGB/alpha fills, pictures/crops, rotations, line endpoints/dashes, ellipses, triangles and rounded rectangles are extracted. English visible text is preserved. Simplified/Traditional Chinese, Japanese and French text remains editable and is translated from the source; proper names/numbers are retained where appropriate.

Source animations are extracted by target, entrance/exit, click group, after-effect, duration and transition kind. Click groups finish before next-slide advancement. Play/pause controls effects within the current slide, never automatically advances slides. Navigation ignores typing fields and dialogs. Language changes retain slide and click step, preserve the comment panel and draft, and settle ongoing effects to the corresponding state. Native fullscreen is requested with error reporting; keyboard/swipe and deep links are implemented.

Known fidelity differences: browser Aptos/Calibri availability affects line metrics (Georgia is used where specified); browser text auto-fit for translations can change line breaks; PowerPoint theme-specific line widths/rounding and animation background subtargets are approximated; Morph uses occurrence-aware shape-name matching and object position/size/rotation interpolation rather than PowerPoint’s proprietary path matching. Text-run paragraph reveals are approximated at object level; switching language during a transition settles that effect. Pixel-perfect/effect-perfect equivalence is **not** claimed.

The MP4 is 53.13 seconds, 852×480, with no audio stream. Frames at approximately 2/6/10/14/18/22/26/30/34/38/42/46/50 seconds were extracted and visually compared to the reconstruction (especially slides 4, 9 and 10). No narrated audio/subtitles are fabricated. Third-party artwork (including Picasso imagery) still needs the owner’s rights/attribution review before public deployment; no claim of a new license is made.

## Validation actually performed

- Local migrations passed during feature development. The subsequent authorized real-D1 setup and read-only verification are documented in `D1-SETUP.md`.
- Original regression coverage (now extended to 47 total tests; see `ACCOUNTS.md`): severe/benign multilingual examples, case/Unicode/evasion patterns, sessions/UIDs, forged UID denial, logout, idempotent Likes, replies, private/pending isolation, duplicates, length/rate/CSRF/avatar checks, signed and forged admin JWTs, private approval staying private, encoded route bypasses.
- Browser registration selected an existing avatar, created a guest UID, resumed slide 4, persisted after reload; two independent host-cookie sessions (`127.0.0.1` and `localhost`, same local D1) with identical nicknames saw the same public feed and could reply without revealing private feedback.
- All 12 deep links rendered with object counts matching the source (11, 7, 7, 6, 11, 11, 6, 5, 40, 78, 17, 11).
- Five languages at 320/375/390/430/768/820/1024/1280/1440/1920px: no horizontal overflow. Responsive comment panel/composer tested; desktop height was reduced and the feed minimum height removed after finding the composer below the viewport. A 375×850px mobile sheet displayed the Send control within the viewport.
- Draft/current-slide/open-panel state survived language switching; work Likes and comment/reply submissions persisted. Public/private feeds and comment Like uniqueness are also covered at API level.
- The embedded test browser denied native fullscreen with `not granted`; the failure is shown rather than pretending success. Real iPad/iPhone keyboard behavior, native share targets, production Turnstile and real Cloudflare Access credentials still require deployment/staging checks. Native admin UI cannot be opened locally without valid Access configuration; cryptographic admin behavior was tested with a generated test key/JWT.

No changes were committed, pushed or deployed. Test feedback exists only in ignored local D1 state, never as fabricated production fixtures.

## Exact frontend file manifest

Header identity integration was added to these existing documents (content otherwise preserved except the explicitly connected Notes card):

- `frontend/about/index.html`
- `frontend/gallery/index.html`
- `frontend/index.html`
- `frontend/notes/arts-got-problems/index.html`
- `frontend/notes/before-the-next-stroke/index.html`
- `frontend/notes/falling-into-the-oceanic-expanse-of-memory/index.html`
- `frontend/notes/index.html`
- `frontend/notes/me-and-art/index.html`
- `frontend/notes/the-signifiers-here-are-chained/index.html`
- `frontend/notes/though-the-past-leaves-a-trail-the-future-wears-a-veil/index.html`
- `frontend/notes/whither-shall-my-next-stroke-fall/index.html`
- `frontend/notes/within-the-mist/index.html`
- `frontend/solutions/index.html`

Extracted presentation media:

- `frontend/notes/lake-of-art-loch-of-memory/media/0c4209aa0f136dfc.jpg`
- `frontend/notes/lake-of-art-loch-of-memory/media/3243dea5d05c28bf.png`
- `frontend/notes/lake-of-art-loch-of-memory/media/40752664f0d36ae9.png`
- `frontend/notes/lake-of-art-loch-of-memory/media/4ab94c937f9ef825.jpg`
- `frontend/notes/lake-of-art-loch-of-memory/media/6fadcb1606925c6c.png`
- `frontend/notes/lake-of-art-loch-of-memory/media/85666903a042ea90.jpg`
- `frontend/notes/lake-of-art-loch-of-memory/media/90beec56a9b4d644.jpg`
- `frontend/notes/lake-of-art-loch-of-memory/media/b6ab66d8559e195e.png`
- `frontend/notes/lake-of-art-loch-of-memory/media/e32bc65618dcefcd.jpg`
- `frontend/notes/lake-of-art-loch-of-memory/media/edab07ba37bd0c26.jpg`
- `frontend/notes/lake-of-art-loch-of-memory/media/f6bdaea5b8f2a10f.jpg`

`.dev.vars.example` documents empty configuration fields; real secrets are not in this repository. Existing avatar PNG/WebP source files were already supplied by the owner and were not regenerated or replaced.

## Folder organization

Interactive browser modules now live together in `frontend/assets/interactive/`. The source extractor is `tools/interactive-notes/extract_lalm.py`, with repository-relative paths resolved from the script rather than the shell working directory. Author source files live only in `private/interactive-notes/lake-of-art-loch-of-memory/` and retain their original filenames and contents. Public presentation assets remain in their existing route directory; Worker/D1 paths remain unchanged.

## Direct-file preview fallback

The presentation/admin documents load their essential stylesheet directly in `<head>`, independently of ES module execution. `frontend/assets/interactive/file-preview.js` is a classic script that explains the static-only limitation in all five languages when the presentation is opened with `file://`. Login remains unavailable in that mode; use Wrangler HTTP preview for real identity and interactive data. The browser test tool prohibits file-protocol navigation, so file rendering is not claimed as visually verified.

## Official identity and reserved UIDs

The 0007 and 0010 migration sequence seeds Qihang Studio UID 00000000 as a fixed non-login principal, reserves human staff UIDs 00000001–00000030 and allocates public permanent UIDs only from 10000000 upward. Owner initialization is not performed until an explicitly configured verified email passes protected Access setup. See [official identity handoff](OFFICIAL-IDENTITIES.md) for role boundaries, exact procedures, immutable audit and current test status. No announcement feed or sample official content was added.
