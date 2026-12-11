---
title: "Okta and Entra ID federation with SSO, API authorization and SCIM provisioning"
summary: "A reference implementation of onboarding an internal app to Okta, with MFA, token-protected API access, HR-driven joiner–mover–leaver provisioning, partner federation from Microsoft Entra ID, and the configuration managed in Terraform."
order: 1
date: "December 2026"
stack: [Okta, Microsoft Entra ID, OIDC, OAuth 2.0, SCIM 2.0, SAML, Terraform, Docker]
repo: https://github.com/your-username/okta-entra-sso-scim-lab
featured: true
status: in-progress
---

## The problem

Propel's internal Reports portal had its own user database: separate passwords, no MFA, an API anyone could call, and accounts that stayed active after people left. A partner company, Kestrel, also needed access, and Kestrel runs on Microsoft Entra ID.

The goal was to put the portal behind the corporate identity provider without changing its access model by hand for each person.

| Requirement | How it is met |
| --- | --- |
| Only Engineering may sign in, with MFA | App assignment to a group, plus an app sign-in policy requiring a second factor |
| The API trusts only Okta-issued tokens with the right permission | Custom authorization server, scopes `reports.read` and `reports.write`, audience check |
| Accounts follow HR data automatically | Department-based group rule driving SCIM provisioning |
| Partner staff use their own accounts | Entra as an OIDC identity provider, with routing and just-in-time creation |
| Every change is reviewable and repeatable | Okta configuration in Terraform |

## Architecture

<figure>
  <img src="/img/okta-entra/architecture.svg" alt="People sign in through Okta, which federates Kestrel users to Entra ID, issues tokens to the Reports portal, and provisions accounts into it over SCIM; Terraform manages the Okta configuration." />
  <figcaption>Three flows: ① sign-in through Okta, ② the app calling its API with an access token, ③ Okta provisioning accounts over SCIM.</figcaption>
</figure>

## Key decisions

- **OIDC with the authorization code flow** for the web app, with the client secret kept server-side. The browser never handles tokens directly.
- **A custom authorization server** rather than the org server, so the API gets its own audience and custom scopes.
- **Scopes for what the app may do, roles for what the user may do.** Okta rejects a whole token request if the access policy doesn't allow every requested scope, so scopes stay the same for everyone and the user's groups travel in a `groups` claim for the API to check.
- **Group-based assignment, never individual.** Access follows group membership, so removing someone from Engineering removes their access and deactivates their account in the app.
- **Deactivate, don't delete, on leave.** The app keeps the account for audit; SCIM sends `active: false`.
- **A custom OIDC identity provider for Entra** instead of Okta's built-in Microsoft option, which uses Microsoft's `/common` endpoint and would accept any tenant. The custom IdP uses Kestrel's tenant-specific issuer.
- **Provisioning and sign-in as separate integrations** in this build, to keep each concern testable. In production I would combine them in one app.

## Implementation

**Sign-in and API authorization.** The app integration uses the authorization code flow; the authorization server issues an ID token for the app (audience = client ID, `groups`, `amr`) and an access token for the API (audience `api://default`, `scp`). The API validates signature, issuer, audience and scope, and returns 401 for a missing or invalid token and 403 for a valid token without the required scope.

<!-- Evidence: lab06-tokens.png and lab06-call-api-200-403-401.png -->

**MFA.** An app sign-in policy allows Engineering after password plus another factor and denies everyone else with the catch-all rule. Users authenticate with a passkey or Okta Verify.

<!-- Evidence: lab07-policy-rules.png -->

**Lifecycle (joiner, mover, leaver).** A group rule places users in Engineering from their HR department attribute. Engineering is assigned to the SCIM integration, so Okta creates, updates and deactivates accounts in the app.

| Event | Trigger in Okta | SCIM calls to the app |
| --- | --- | --- |
| Joiner | User added to Engineering | `GET /Users?filter=userName eq …`, then `POST /Users` |
| Mover | Profile attribute changed | `PATCH /Users/{id}` |
| Leaver | Department changed, group rule removes membership | `PATCH /Users/{id}` with `active: false` |

<!-- Evidence: lab08-provisioning-to-app.png and lab08-directory-before-after-leaver.png -->

**Federation.** A routing rule sends users from Kestrel's domain to Entra. On first sign-in Okta creates the user just in time and places them in Engineering, so the same MFA policy and provisioning apply to them.

<!-- Evidence: lab09-routing-rule.png and lab09-jit-user-in-okta.png -->

**Configuration as code.** Groups, the group rule, an OIDC app, its assignment and a scope are defined in Terraform. `terraform plan` detects changes made by hand in the console.

<!-- Evidence: lab11-terraform-drift.txt as a code block -->

## Incidents and fixes

| Symptom | Root cause | Fix | Prevention |
| --- | --- | --- | --- |
| `groups` claim missing from tokens | Claim filter left on *Starts with* `.*`, which matches no group names | Changed the filter to *Matches regex* | Verify every claim in Token Preview before releasing |
| Provisioning failed: `Error authenticating: null` | The temporary tunnel exposing the SCIM endpoint had expired (`Tunnel not found`) | Recreated the tunnel and updated the base URL | Health-check the SCIM endpoint; use a stable hostname in production |
| Federated sign-in failed: `jit_failure_missing_fields` | Entra omits `given_name` and `family_name` from ID tokens unless requested | Added the optional claims and completed the users' profiles | Include required profile claims in the IdP onboarding checklist |
| MFA test plan didn't match the admin account | The admin account was enrolled with a passkey, not Okta Verify | Tested Okta Verify enrollment with a fresh test user | Test policies with dedicated test users, never the admin account |

## What I would change in production

- Store client secrets and the SCIM token in a secrets manager, and rotate them.
- Authenticate Terraform with an OAuth service app scoped to what it manages, not an API token.
- Filter the `groups` claim to application groups only.
- Run the SCIM endpoint on a stable, monitored hostname, and alert on provisioning failures.
- Feed the department attribute from the HR system rather than editing it in Okta.
