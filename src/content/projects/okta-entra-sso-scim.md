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

The goal: put the portal behind Okta, so access follows group membership instead of being set by hand.

| Requirement | How it is met |
| --- | --- |
| Only Engineering may sign in, with MFA | App assigned to the Engineering group, plus an app sign-in policy requiring a second factor |
| The API trusts only Okta tokens with the right permission | Authorization server with `reports.read` and `reports.write` scopes, and an audience check |
| Accounts follow group membership automatically | SCIM provisioning: create, update and deactivate |
| Partner staff use their own accounts | Entra ID as an external identity provider, with a routing rule |
| Every change is reviewable and repeatable | Okta configuration in Terraform |

## Architecture

<figure>
  <img src="/img/okta-entra/architecture.svg" alt="People sign in through Okta, which federates Kestrel users to Entra ID, issues tokens to the Reports portal, and provisions accounts into it over SCIM; Terraform manages the Okta configuration." />
  <figcaption>Three flows: ① sign-in through Okta, ② the app calling its API with an access token, ③ Okta provisioning accounts over SCIM.</figcaption>
</figure>

## How it is built

### 1. Access follows the group

The app is assigned to the **Engineering** group, never to individuals. Join the group and you get access; leave it and access is removed.

<figure>
  <img src="/img/okta-entra/app-group-assignment.png" alt="Okta app Identity Lab, Assignments tab, showing the Engineering group assigned." loading="lazy" />
  <figcaption>The Identity Lab app is assigned to one group: Engineering.</figcaption>
</figure>

### 2. Sign-in with OIDC

The app uses the **authorization code flow**, with the client secret kept on the server, so the browser never handles tokens. Refresh tokens are enabled and user consent is required.

<figure>
  <img src="/img/okta-entra/oidc-app-settings.png" alt="Okta OIDC app settings: Authorization Code and Refresh Token grants, Require consent, sign-in redirect to localhost callback." loading="lazy" />
  <figcaption>Grant types, refresh token behaviour, consent and redirect URIs for the app.</figcaption>
</figure>

### 3. Protecting the API

The authorization server issues access tokens with two scopes, `reports.read` and `reports.write`. A `groups` claim tells the API who the user is in the organisation. An access policy limits token issuance to the Identity Lab app.

The API checks the signature, issuer, audience and scope. It returns **401** for a missing or invalid token and **403** for a valid token without the right scope.

<figure>
  <img src="/img/okta-entra/auth-server-scopes.png" alt="Okta authorization server Scopes tab with reports.read and reports.write." loading="lazy" />
  <figcaption>Custom scopes: what the app may do.</figcaption>
</figure>

<figure>
  <img src="/img/okta-entra/auth-server-claims.png" alt="Okta authorization server Claims tab with sub and groups claims; groups uses matches regex .*" loading="lazy" />
  <figcaption>The <code>groups</code> claim: who the user is. The filter must be <em>Matches regex</em> (see incidents).</figcaption>
</figure>

<figure>
  <img src="/img/okta-entra/access-policy.png" alt="Okta access policy Identity Lab policy, assigned to the Identity Lab client, with one rule Allow code flow." loading="lazy" />
  <figcaption>Only the Identity Lab app can get tokens from this server.</figcaption>
</figure>

### 4. Provisioning with SCIM

Okta creates, updates and deactivates accounts in the app over SCIM 2.0. Passwords are never sent: people sign in through Okta.

| Event | In Okta | SCIM call to the app |
| --- | --- | --- |
| Joiner | User added to Engineering | `POST /Users` |
| Mover | Profile attribute changed | `PATCH /Users/{id}` |
| Leaver | Removed from Engineering or deactivated | `PATCH /Users/{id}` with `active: false` |

<figure>
  <img src="/img/okta-entra/provisioning-settings.png" alt="Okta provisioning settings: Create Users, Update User Attributes and Deactivate Users enabled; Sync Password disabled." loading="lazy" />
  <figcaption>Create, update and deactivate on; password sync off.</figcaption>
</figure>

<figure>
  <img src="/img/okta-entra/scim-directory.png" alt="The app's SCIM directory page listing two active users created through SCIM." loading="lazy" />
  <figcaption>The app's side: accounts Okta created through SCIM.</figcaption>
</figure>

### 5. Partner sign-in through Entra ID

A routing rule sends anyone signing in with Kestrel's domain to **Entra ID**. Okta creates them on first sign-in (just in time), and they then get the same group-based access, MFA and provisioning as everyone else.

<figure>
  <img src="/img/okta-entra/routing-rule.png" alt="Okta routing rule Kestrel to Entra: users matching domain propel2026.onmicrosoft.com use identity provider Entra (Kestrel)." loading="lazy" />
  <figcaption>Routing rule: Kestrel's domain goes to Entra ID; everyone else signs in with Okta.</figcaption>
</figure>

<figure>
  <img src="/img/okta-entra/user-app-assignments.png" alt="Okta user Lisa Weber, a Kestrel user, assigned to Identity Lab and Identity Lab SCIM through the Engineering group." loading="lazy" />
  <figcaption>A Kestrel user gets both apps through the Engineering group, not a direct assignment.</figcaption>
</figure>

### 6. MFA and configuration as code

- **MFA:** an app sign-in policy allows Engineering after a password and a second factor (passkey or Okta Verify), and denies everyone else.
- **Terraform:** groups, the group rule, the OIDC app, its assignment and a scope are defined in code. `terraform plan` shows any change made by hand in the console.

## Key decisions

- **Authorization code flow, secret on the server.** No tokens in the browser.
- **Scopes for the app, groups for the user.** Scopes stay the same for everyone; the API checks the `groups` claim for what each user may do.
- **Groups, never individual assignments.** Access is removed by removing group membership.
- **Deactivate, don't delete.** The app keeps the account for audit; SCIM sends `active: false`.
- **A tenant-specific Entra identity provider.** Okta's built-in Microsoft option uses the `/common` endpoint and would accept any Microsoft tenant; a custom OIDC provider accepts only Kestrel's.

## Incidents and fixes

| Symptom | Root cause | Fix |
| --- | --- | --- |
| `groups` claim missing from tokens | Claim filter set to *Starts with* `.*`, which matches nothing | Changed the filter to *Matches regex* |
| Provisioning failed: `Error authenticating: null` | The tunnel exposing the SCIM endpoint had expired | Recreated the tunnel and updated the base URL |
| Partner sign-in failed: `jit_failure_missing_fields` | Entra leaves out `given_name` and `family_name` unless asked | Added them as optional claims in Entra |
| MFA test didn't match the plan | The admin account used a passkey, not Okta Verify | Tested with a fresh test user, not the admin |

## What I would change in production

- Keep the client secret and SCIM token in a secrets manager, and rotate them.
- Rotate refresh tokens on every use instead of a persistent token.
- Use HTTPS redirect URIs on a real hostname, and a stable, monitored SCIM endpoint.
- Authenticate Terraform with a scoped OAuth service app instead of an API token.
- Limit the `groups` claim to application groups only.
- Feed the department attribute from the HR system instead of editing it in Okta.
