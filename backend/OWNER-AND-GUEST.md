# Owner and Guest opening policy

2026-12-08: owner requests that only their reserved Owner account and Guest access be opened. Implemented locally; not deployed or applied to remote configuration/D1.

## Current policy

- `PERMANENT_REGISTRATION=owner-only` is the repository configuration and safe server default. Only the normalized email in server `OWNER_EMAIL` can submit permanent signup or guest upgrade. Missing Owner email and unknown policy values reject permanent signup. Guest creation is unchanged and requires production Turnstile/IP_SALT, not email.
- Both initial requests and consumption of existing signup/upgrade verification links check this policy. Older pending public requests cannot bypass a later restriction. Blocked requests create no credentials or mail and do not upgrade/change the guest.
- Public `/api/config` exposes the policy, never the Owner email. The five-language interface labels registration/upgrade as creator-only and explains Guest access. Server enforcement remains authoritative.
- The approved email still must verify and initially receives an ordinary permanent UID/role. The existing protected one-time bootstrap assigns `00000001`; no first-registration privilege, public UID assignment or moderation exemption is added. `00000000` remains the non-login official system identity.
- Existing permanent credentials, login, password recovery and content are not deleted or invalidated by this registration policy. No additional permanent human account is created by it. Future staff provisioning remains a separate authorized action.

## Before production activation

1. Set server Secret `OWNER_EMAIL` to the intended verified Owner email (previously proposed `qihangstudio@gmail.com`), directly in Cloudflare. Never expose it through the public config. This task did not set it remotely.
2. Keep `PERMANENT_REGISTRATION=owner-only`; repository already declares it. Public registration can only be reopened by an explicit future server setting `open`. Do not enable this unintentionally.
3. Guest access needs the configured Turnstile pair, IP salt, latest compatible D1 schema and deployed Worker. It does not require real email delivery or a new permanent account per visitor.
4. Owner signup still needs email delivery to the designated address and sufficient CPU for the unchanged password hashing. Workers Free restricts native mail to verified destinations and its CPU allowance remains a separate constraint; limiting account count does not change the per-request CPU allowance. No paid-plan change was made.
5. Follow `OFFICIAL-IDENTITIES.md` / `PRODUCTION-AUTH-CHECKLIST.md` for verified-email + Cloudflare Access + one-time bootstrap. Keep bootstrap disabled until authorized. Reserved UID is not a credential.
6. Production backup/migrations, config activation, deployment and bootstrap remain separately authorized actions. No remote D1 writes, real mail, bootstrap, deploy, commit or push were performed here.

## Local verification

`tests/registration-policy.test.mjs` covers direct signup/upgrade bypass attempts, blocked old verification links, unchanged guest identity, Owner email normalization, verification without automatic privileges, missing Owner config and unknown policy, and public config privacy. The generic test fixture explicitly selects `open` to continue exercising all prior multi-account/security scenarios. Native isolated email tests also explicitly select `open`; those fixture-only settings do not change production configuration.

Controlled future remote-mail preparation restricts its local-only Owner email to the explicitly approved recipient, in addition to EMAIL destination allowlisting; the helper still does not authorize/start a real send or deploy.

Validation: all 59 automated tests pass, including four new policy groups; isolated native workerd/D1/simulated-email integration and Wrangler dry-run build pass. No actual email sent.
