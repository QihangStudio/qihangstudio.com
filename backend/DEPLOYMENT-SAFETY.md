# Deployment configuration reconciliation

Read-only production inspection and local configuration fix: 2026-12-08, America/Detroit. No deploy, remote D1 write, commit, push, secret mutation, or mail was performed.

## Conflict and local fix

The stopped `wrangler deploy` log (`wrangler-2026-12-08_17-16-22_662.log`, UTC filename) shows a remote/local diff that would remove Dashboard-only `TURNSTILE_SITE_KEY` and add the four local variables. `keep_vars` was absent (default false). The log contains no version upload or deployment write request for this attempt.

`wrangler.jsonc` now declares **`keep_vars: true`**. This retains Dashboard plaintext/JSON variables, including `TURNSTILE_SITE_KEY`, while the explicitly declared repository variables remain authoritative for their own names:

- `PERMANENT_REGISTRATION=owner-only`
- `EMAIL_PROVIDER=cloudflare`
- `EMAIL_FROM=Qihang Studio <accounts@qihangstudio.com>`
- `SITE_ORIGIN=https://qihangstudio.com`

Do not duplicate `TURNSTILE_SECRET` or `IP_SALT` in `vars`; both remain encrypted production Secrets. No secret values were retrieved. `keep_vars` is for regular variables, not a way to protect other binding types or avoid applying code/configuration changes. Normal Wrangler deployments retain Secrets separately; never declare plaintext variables with the same names as Secrets. A deliberately declared local variable can override a same-name Dashboard value even with `keep_vars`.

The public widget Site Key remains Dashboard-managed, rather than copying it into Git and risking stale local values overriding a later rotation. Verify `/api/config` after a future authorized deployment.

Official behavior: [Wrangler configuration](https://developers.cloudflare.com/workers/wrangler/configuration/), [Secrets](https://developers.cloudflare.com/workers/configuration/secrets/). Installed Wrangler `4.171.1` schema supports `keep_vars`; its upload implementation adds `plain_text` and `json` to `keep_bindings` when this flag is set and retains Secrets separately.

## Verified local and remote inventory

| Item | Local deployment intent | Actual remote state at inspection |
| --- | --- | --- |
| Worker / entry | `qihangstudio` / `backend/worker.mjs` | Existing Worker `qihangstudio`, production environment |
| Runtime | Compatibility `2026-10-20` | Same date |
| D1 binding | `DB` → `qihangstudio-db`, ID `7b196899-91de-4605-9da3-5c4b8823d935` | Active version uses that exact D1 ID |
| Migration directory | `backend/migrations`, files 0001–0007 | Only 0001/0002 applied; **0003–0007 pending** |
| Static assets | `./frontend`, binding `ASSETS`, Worker-first enabled | `ASSETS` bound; `raw_run_worker_first: true`, direct serving disabled |
| Scheduled trigger | `17 * * * *` (UTC) | Exact same Cron found through GET schedules |
| Zone path routes | No wildcard route added | Remote path-route list empty |
| Custom domain | Explicit `{ "pattern": "qihangstudio.com", "custom_domain": true }` now mirrors existing domain | `qihangstudio.com` enabled on this Worker/production |
| workers.dev / previews | Explicit `workers_dev: true`, `preview_urls: true` now preserve existing state rather than changed defaults from adding a local route | Both enabled remotely |
| `TURNSTILE_SITE_KEY` | Dashboard value preserved with `keep_vars` | Nonempty plaintext binding present; value not reproduced |
| `TURNSTILE_SECRET`, `IP_SALT` | No local plaintext overrides | Both confirmed `secret_text` by secret-name list AND active version bindings |
| `OWNER_EMAIL` | Set privately before permitted Owner signup | Not present in production Secret inventory; no plaintext Owner binding in active version |
| Four local runtime vars | Declared as above | Absent in current active version; will be added by a later authorized deployment |
| Native mail | `send_email` binding `EMAIL`, allowed sender `accounts@qihangstudio.com`; no `remote:true` | **Absent** from active production version |

The native mail declaration is:

```json
"send_email": [
  {
    "name": "EMAIL",
    "allowed_sender_addresses": ["accounts@qihangstudio.com"]
  }
]
```

The earlier successful deployment's output listed only `DB` and `ASSETS` because that version actually had only those bindings. It was not evidence that the current local EMAIL declaration is invalid. Current dry-run recognizes EMAIL, DB, ASSETS and all four local vars. Its label “unrestricted - senders: accounts@qihangstudio.com” means there is no binding recipient allowlist; **it does not remove Workers Free's platform restriction to verified destinations**.

## What happened to production previously?

Times below use America/Detroit (UTC−5 on this date).

- **10:39:14 AM:** prior successful Wrangler deployment activated version `74f349ea-4368-4e43-937e-f977ed7f622f` at 100%. Its immutable version record contains only DB and ASSETS bindings. This was a real production deployment, not a dry run; the log confirms upload and trigger publication.
- **12:03–12:06 PM:** later Dashboard deployments added configuration. Current active version is `d273caa5-4e90-4456-8ead-c4f5f0690b7b`, activated **12:06:39 PM**, source `dash`, 100%. It has DB, ASSETS, the Site Key and the two encrypted Secrets. Its script etag matches the prior successful Wrangler version, consistent with configuration changes without a different script bundle.
- **12:16 PM attempt:** the stopped Wrangler command produced the override warning but made no version upload or deployment write. Remote deployment history still ends at the Dashboard version above. No evidence the stopped attempt changed production configuration.

Therefore the prior successful command **did affect production**, but the current Turnstile values are present after subsequent Dashboard changes. There is no basis to claim the stopped command erased them, nor to reconstruct earlier secret values. This inspection only checks secret names/types, never their contents.

Remote D1 ledger was queried read-only (`SELECT name FROM d1_migrations ORDER BY id`); response reported zero rows written and `changed_db: false`. The previous successful deployment did **not** complete pending D1 migrations. Deployment does not apply them automatically.

## Safe procedure — stop before any production writes

1. Review this local config/diff and the current source changes. Keep `keep_vars: true`; verify no plaintext entries shadow secret names. Do not upload the ignored private remote-mail-test config.
2. Read-only recheck immediately before a future approved operation:

```sh
npx wrangler secret list
npx wrangler deployments list --json
npx wrangler d1 migrations list qihangstudio-db --remote
```

3. **STOP if migrations are pending. They are pending now.** Obtain explicit permission before a fresh private remote D1 export/backup and ordered application of 0003–0007. Review reserved-UID migration conflicts and do not overwrite accounts. Run the SELECT/PRAGMA checks from `backend/verify-d1.sql` only after the remote schema reaches 0007. No remote migration command was run by this task.
4. Configure missing `OWNER_EMAIL` privately if enabling Owner signup; keep `PERMANENT_REGISTRATION=owner-only` and `OWNER_BOOTSTRAP_ENABLED` disabled/absent. Confirm Owner email is an eligible verified mail destination on Workers Free. These would be separately authorized production setting changes, not part of this local fix.
5. Resolve/approve the unchanged Owner password-hash CPU constraint before claiming Owner login works on Free. Guest creation does not need email, but it does need a compatible deployed schema, Turnstile and IP salt. Do not initialize Owner to test a deployment.
6. Local-only build check:

```sh
npx wrangler deploy --dry-run --outdir /private/tmp/qihang-safe-deployment-build
```

This passed after the local config change. It performs no upload/deployment and does **not** run remote configuration-diff, mail eligibility, billing/CPU, or live Turnstile checks. Existing prior task's 59 automated tests remain the latest full-suite result; this task changes configuration/docs only and did not rerun unrelated application tests.
7. Only after migrations/other blockers are cleared **and deployment is explicitly authorized**, run `npx wrangler deploy` interactively from this repository root. Do not use `--yes` to bypass an unexplained warning. Check every binding/route/variable change; abort unexpected removals. Never paste credentials into the command/chat. Retain the active version ID and private backup for recovery; a code rollback does not undo a schema migration.
8. After an authorized deployment, read the active version bindings and `/api/config` to verify preserved Site Key, encrypted secret names, four runtime vars, owner-only policy and native mail availability. Recheck domain, workers.dev/previews and Cron. Availability flags alone do not establish real mail receipt or a successful challenge. Test Guest without real email; any Owner verification mail/bootstrap needs its own authorization.

## Remaining warnings and blockers

- **Blocking:** remote D1 lacks 0003–0007. Do not deploy latest backend against this schema.
- **Expected future changes:** EMAIL and four local variables will be added; the new code/owner-only policy is not yet active remotely. `OWNER_EMAIL` is absent; Owner signup will fail closed until privately configured.
- **Wrangler comparison warning may persist:** the installed CLI's pre-upload Dashboard diff is separate from upload `keep_vars` semantics and dry-run skips that API check. A diff can still display Dashboard-only variables even when upload preserves them. Do not claim the warning has disappeared without seeing a later authorized real pre-upload check. Keep_vars fixes the retention behavior; it does not make every local/remote setting identical. Do not accept an offered patch that would replace the four intended local values with an older Dashboard config.
- **Platform readiness:** Workers Free restricts native mail recipients and has the unchanged low per-request CPU allowance. Domain activation/binding declaration do not prove delivery or Owner password operation readiness. No billing changes or real delivery tests were made.
- Custom-domain/preview settings were codified from live metadata, not guessed; no new domain or public wildcard Access gate was added.

No request in this checklist authorizes deployment, remote migration, Owner bootstrap, real mail, commit or push.
