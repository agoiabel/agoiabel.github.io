---
title: "Hybrid identity: Active Directory designed for Microsoft Entra ID"
summary: "Moving CodeNest from a traditional Active Directory to Microsoft Entra ID without breaking anyone's sign-in: an AD domain on Azure designed around what should and shouldn't reach the cloud, synchronised with Entra Cloud Sync and password hash sync, and proven with joiner, mover and leaver changes flowing from AD to Entra ID."
order: 2
stack: [Microsoft Entra ID, Microsoft Entra Cloud Sync, Password hash sync, Active Directory, Group Policy, DNS, Microsoft Azure]
repo: https://github.com/agoiabel/hybrid-ad-entra-lab
featured: true
status: done
---

## The problem

CodeNest has about ten staff across Engineering, IT, Finance and Sales, plus one contractor. It runs a traditional Active Directory and is moving to Microsoft Entra ID for Microsoft 365, SaaS single sign-on and Conditional Access, without breaking anyone's sign-in. CodeNest is a fictional company, built end to end on Azure and a real Microsoft Entra tenant.

That is the situation most organisations are in: Active Directory stays the source of identity, and Entra ID is layered on top. Synchronising a directory copies its decisions into the cloud, good and bad. So the work starts in AD, and every AD decision is judged by one question: **what will this put in the cloud?**

| AD decision | What it decides in Entra ID |
| --- | --- |
| OU design | **Sync scope.** Where an account lives decides whether it becomes a cloud identity. |
| UPN suffix | **Sign-in name.** A routable, verified suffix means `dana.cole@codenest.agoiabel.com`; without one, users land as `@tenant.onmicrosoft.com`. |
| Admin tiering | **Cloud attack surface.** On-premises admin accounts never sync, so a cloud compromise can't reach the domain, and the reverse. |
| Groups | **Cloud access.** Synced groups drive app assignments and licensing in Entra ID. |
| DNS | **Whether sync works at all.** Hybrid sync fails quietly when the domain controller can't resolve Microsoft's endpoints. |

## Architecture

<figure>
  <img src="/img/hybrid-ad/architecture.svg" alt="DC01 on an Azure VNet, reached only through Azure Bastion, hosting corp.agoiabel.com. OU=CodeNest contains Users (Staff, Contractors) and Groups, which are in the sync scope, and Computers, Admins, ServiceAccounts and Disabled, which stay in AD. The Cloud Sync agent on DC01 provisions them to Entra ID on the verified domain codenest.agoiabel.com, with password hash sync." />
  <figcaption>Only <code>Users</code> and <code>Groups</code> synchronise to Entra ID. Everything else stays in AD by design.</figcaption>
</figure>

## How it is built

### 1. Designed before building

Before touching a server I wrote down the OU tree, the sync scope, the naming rules, the group model and the admin tiers. The decision everything else follows: **only `OU=Users` and `OU=Groups` will sync.** Admin accounts, service accounts, computers and disabled users live in sibling OUs, never under them, so they can't sync by accident when someone widens a scope or moves an object.

### 2. Azure foundation

A resource group, a VNet (172.16.0.0/16) and one Windows Server VM, DC01, in Sweden Central. There is no public RDP port: the server is reached only through Azure Bastion in the browser. A €5 budget alert and an auto-shutdown at 19:00 keep the cost under control.

### 3. Domain controller and DNS

DC01 was promoted to a new forest, `corp.agoiabel.com` (NetBIOS `CODENEST`), with integrated DNS. The VNet hands out DC01 as its DNS server, and DC01 forwards internet lookups to Azure DNS.

<figure>
  <img src="/img/hybrid-ad/server-manager.png" alt="Server Manager dashboard on DC01: AD DS, DNS, File and Storage Services, Local Server and All Servers all healthy." loading="lazy" />
  <figcaption>DC01 running AD DS and DNS, all roles healthy.</figcaption>
</figure>

<figure>
  <img src="/img/hybrid-ad/dc-ipconfig.png" alt="ipconfig /all on DC01: host DC01, primary DNS suffix corp.agoiabel.com, IPv4 172.16.0.4, DNS servers ::1 and 127.0.0.1." loading="lazy" />
  <figcaption>DC01 at 172.16.0.4, in <code>corp.agoiabel.com</code>, using itself for DNS.</figcaption>
</figure>

The check that matters for hybrid is that **both** worlds resolve from the domain controller: the internal domain, and Microsoft's sign-in endpoints the sync agent will call.

<figure>
  <img src="/img/hybrid-ad/dns-resolution.png" alt="PowerShell: Resolve-DnsName corp.agoiabel.com returns 172.16.0.4; Resolve-DnsName login.microsoftonline.com resolves through login.mso.msidentity.com and ak.privatelink.msidentity.com to public addresses." loading="lazy" />
  <figcaption>The internal domain resolves to DC01, and <code>login.microsoftonline.com</code> resolves through the forwarder.</figcaption>
</figure>

### 4. Directory structure, users and groups

This layer was built in the AD management consoles, with a PowerShell version of each step kept in the repository for a repeatable rebuild.

- **OU tree:** `CodeNest › Users (Staff, Contractors) · Computers (Laptops, Shared) · Groups · Admins · ServiceAccounts · Disabled`. Staff and contractors are split because their lifecycles differ.
- **UPN suffixes:** a routable suffix, `codenest.agoiabel.com`, so sign-in names match in the cloud. And a non-routable one, `codenest.local`, which Entra ID can never verify: a user synced on it would arrive with an `onmicrosoft.com` sign-in name, which is why every synced user is on the routable suffix.
- **Ten users** with department and title filled in. The contractor's account has an expiry date.
- **AGDLP groups:** role groups (`GG-Engineering`, `GG-Finance`, `GG-IT`, `GG-Helpdesk`, `GG-Sales`, `GG-Contractors`) are nested into a resource group, `DL-FinanceShare-Modify`, and only that group holds permissions on the Finance share.

<figure>
  <img src="/img/hybrid-ad/new-user-staff.png" alt="New Object - User: Dana Cole created in corp.agoiabel.com/CodeNest/Users/Staff with logon name dana.cole@codenest.agoiabel.com and pre-Windows 2000 name CODENEST\dana.cole." loading="lazy" />
  <figcaption>A staff account on the routable suffix: the sign-in name Dana will also use in Entra ID.</figcaption>
</figure>

### 5. Least privilege

- **Helpdesk delegation.** `GG-Helpdesk` can reset passwords and unlock accounts in `OU=Users`, and nothing else, checked with `dsacls`. This replaces the common shortcut of making helpdesk staff Domain Admins.
- **Admin tiering.** Sara has an everyday account and a separate Tier 0 admin account, `adm-t0-sara.lind`. The admin account sits outside the sync scope, uses the forest's own suffix (`@corp.agoiabel.com`) so it has no cloud sign-in name, is marked *sensitive and cannot be delegated*, and is in **Protected Users**.
- **Both tested.** The helpdesk can reset a staff password, and is refused on the Tier 0 account.

### 6. Policy

The domain password policy requires 14 characters, remembers 24 passwords, and locks an account for 15 minutes after 5 failed attempts. I confirmed it two ways: the effective domain policy, and the settings in the Default Domain Policy GPO itself.

<figure>
  <img src="/img/hybrid-ad/password-policy.png" alt="PowerShell: gpupdate /force, then Get-ADDefaultDomainPasswordPolicy shows MinPasswordLength 14 and LockoutThreshold 5; the Default Domain Policy GPO report shows LockoutBadCount 5, LockoutDuration 15, MinimumPasswordLength 14, PasswordHistorySize 24." loading="lazy" />
  <figcaption>The effective policy and the GPO agree.</figcaption>
</figure>

A second GPO, linked to the `Laptops` OU, sets a 10-minute screen lock. It shows GPO precedence: the policy linked closest to the computer wins.

### 7. Cloud Sync to Entra ID

With `codenest.agoiabel.com` verified as a custom domain in Entra ID, the Microsoft Entra Cloud Sync agent runs on DC01. It needs no inbound ports: it reaches Entra ID over outbound HTTPS. The configuration is healthy, with **password hash sync on**, and device sync and Exchange hybrid writeback off because CodeNest doesn't need them.

<figure>
  <img src="/img/hybrid-ad/cloud-sync-overview.png" alt="Entra admin center, Cloud Sync configuration for corp.agoiabel.com: status Healthy, password hash sync Enabled, device sync and Exchange hybrid writeback Disabled, 1 agent enabled, current cycle 7 groups and 10 users." loading="lazy" />
  <figcaption>Healthy configuration, one agent, password hash sync on: 7 groups and 10 users in the current cycle.</figcaption>
</figure>

The scope is the design decision from step 1, enforced: **only the `Users` and `Groups` OUs**. The cycle count confirms it. The 10 users are the staff and contractor accounts, and the 7 groups are the six role groups and the Finance resource group. No admin, service or computer account appears.

<figure>
  <img src="/img/hybrid-ad/scoping-filters.png" alt="Cloud Sync scoping filters: Sync selected organizational units, with OU=Users,OU=CodeNest,DC=corp,DC=agoiabel,DC=com and OU=Groups,OU=CodeNest,DC=corp,DC=agoiabel,DC=com." loading="lazy" />
  <figcaption>The sync scope: two OUs, by distinguished name.</figcaption>
</figure>

Before enabling the configuration I tested the scope in both directions with **Provision on demand**, which runs the sync for a single object and shows every step. Dana, in `OU=Users`, was created in Entra ID. Sara's Tier 0 account, in `OU=Admins`, couldn't even be imported: the agent only reads inside the scoped OUs, so the admin account is invisible to the cloud.

<figure>
  <img src="/img/hybrid-ad/scope-negative-test.png" alt="Provision on demand for the Tier 0 admin account: Import object failed, error ResourceNotFound, the object does not exist or is out of scope for sync." loading="lazy" />
  <figcaption>The negative test: the Tier 0 account is out of scope, so the sync can't read it.</figcaption>
</figure>

The attribute mapping decides what each AD attribute becomes in Entra ID. The one that matters most for security is `AccountEnabled`, which is computed from AD's `userAccountControl`: disabling an account in AD is what blocks it in the cloud.

<figure>
  <img src="/img/hybrid-ad/attribute-mapping.png" alt="Cloud Sync attribute mapping for Users / InetOrgPersons: AccountEnabled from an expression on userAccountControl, Company from Trim(company), Department from Trim(department), DisplayName, mailNickname and other mappings." loading="lazy" />
  <figcaption><code>AccountEnabled</code> is derived from <code>userAccountControl</code>, so an AD disable becomes a cloud block.</figcaption>
</figure>

### 8. One identity, one password

Dana Cole signs in to Microsoft My Apps as `dana.cole@codenest.agoiabel.com` with the AD password: the same sign-in name and the same password, on-premises and in the cloud.

Then I reset Dana's password in AD. Minutes later the old password failed in the cloud with error 50126 (invalid credentials) and the new one worked: password hash sync carried the change, with nothing done in Entra ID.

<figure>
  <img src="/img/hybrid-ad/myapps-dana.png" alt="Microsoft My Apps dashboard signed in as Dana Cole, dana.cole@codenest.agoiabel.com." loading="lazy" />
  <figcaption>A synced user in My Apps, signed in with AD credentials.</figcaption>
</figure>

<figure>
  <img src="/img/hybrid-ad/signin-events.png" alt="Entra sign-in logs: Dana Cole signing in to My Apps and My Profile, with a failure (50126) for the old password after the reset in AD, a 'stay signed in' interruption (50140), then success with the new password." loading="lazy" />
  <figcaption>After the password reset in AD: the old password fails (50126), the new one succeeds.</figcaption>
</figure>

<figure>
  <img src="/img/hybrid-ad/signin-details.png" alt="Sign-in activity details: Dana Cole, username dana.cole@codenest.agoiabel.com, status Success, application My Apps, user type Member." loading="lazy" />
  <figcaption>The successful sign-in, with the synced username.</figcaption>
</figure>

Synced users are owned by AD. In Entra ID their attributes are read-only, so a change has to be made at the source, and nobody can create a mismatch by editing the cloud copy.

<figure>
  <img src="/img/hybrid-ad/entra-readonly.png" alt="Entra ID properties for Dana Cole, Job Information tab: job title, company and department are greyed out and cannot be edited." loading="lazy" />
  <figcaption>Job information on a synced user can't be edited in Entra ID: AD is the source of authority.</figcaption>
</figure>

### 9. Joiner, mover and leaver

Every lifecycle change is made once, in AD. I pushed each one with Provision on demand, which shows the import, scope, match and action steps for that object, and confirmed it in the provisioning logs; the scheduled cycle does the same within minutes.

**Joiner.** Nina Park, a new Finance analyst, is created in `Users\Staff` with department, title and routable UPN, and added to `GG-Finance`. The account appears in Entra ID as a member with the same sign-in name.

<figure>
  <img src="/img/hybrid-ad/joiner-ad.png" alt="PowerShell: New-ADUser creates Nina Park in OU=Staff,OU=Users,OU=CodeNest with UPN nina.park@codenest.agoiabel.com, department Finance, title Analyst; Add-ADGroupMember adds the account to GG-Finance, whose members are now Leo Marsh, Ana Costa, Ben Ortiz and Nina Park." loading="lazy" />
  <figcaption>The joiner, created in AD and placed in the role group.</figcaption>
</figure>

<figure>
  <img src="/img/hybrid-ad/joiner-entra.png" alt="Entra ID user Nina Park, nina.park@codenest.agoiabel.com, member, account enabled, created on 27 December 2026." loading="lazy" />
  <figcaption>The same account in Entra ID after provisioning, account enabled.</figcaption>
</figure>

**Mover.** Dana Cole is promoted in AD. The new title reaches Entra ID, and the on-premises distinguished name, SAM account name and security identifier show where the record comes from. Ravi Shah's move from Engineering to Finance arrives the same way.

<figure>
  <img src="/img/hybrid-ad/mover-ad-title.png" alt="PowerShell: Set-ADUser dana.cole -Title Senior Platform Engineer." loading="lazy" />
  <figcaption>The change, made once in AD.</figcaption>
</figure>

<figure>
  <img src="/img/hybrid-ad/mover-entra-title.png" alt="Entra ID user Dana Cole: job title Senior Platform Engineer, company CodeNest, department Engineering; on-premises sync enabled, last sync 27 December 2026, distinguished name CN=Dana Cole,OU=Staff,OU=Users,OU=CodeNest." loading="lazy" />
  <figcaption>Entra ID shows the new title, with on-premises sync enabled.</figcaption>
</figure>

<figure>
  <img src="/img/hybrid-ad/mover-entra-dept.png" alt="Entra ID user Ravi Shah, ravi.shah@codenest.agoiabel.com: job title Financial Analyst, department Finance, on-premises sync enabled." loading="lazy" />
  <figcaption>Ravi Shah after the move: Finance, Financial Analyst.</figcaption>
</figure>

**Leaver.** Mia Novak's account is disabled in AD, stamped with the leaving date, and removed from every group except Domain Users. Once synced, the Entra ID account is disabled, so it can no longer sign in to anything that trusts Entra ID.

<figure>
  <img src="/img/hybrid-ad/leaver-ad.png" alt="PowerShell: Disable-ADAccount mia.novak, Set-ADUser description Leaver 2026-12-27, remove from all groups except Domain Users; Get-ADUser shows Enabled False, description Leaver 2026-12-27." loading="lazy" />
  <figcaption>The leaver process in AD: disable, record, remove access.</figcaption>
</figure>

<figure>
  <img src="/img/hybrid-ad/leaver-entra-disabled.png" alt="Entra ID user Mia Novak, mia.novak@codenest.agoiabel.com: account status Disabled." loading="lazy" />
  <figcaption>The same account in Entra ID: disabled.</figcaption>
</figure>

When the account then leaves the sync scope, Cloud Sync deletes the cloud account. It goes to Deleted users, where it can be restored for 30 days, and every step is in the provisioning logs.

<figure>
  <img src="/img/hybrid-ad/provisioning-logs.png" alt="Cloud Sync provisioning logs: updates from Active Directory to Microsoft Entra ID for Mia Novak, Ravi Shah and others, all successful, followed by a Delete action for Mia Novak at 3:19 AM." loading="lazy" />
  <figcaption>The provisioning logs: each change from AD to Entra ID, ending with Mia Novak's deletion.</figcaption>
</figure>

<figure>
  <img src="/img/hybrid-ad/leaver-entra-deleted.png" alt="Entra ID Deleted users: Mia Novak, member, deleted 27 December 2026, permanent deletion on 26 January 2027." loading="lazy" />
  <figcaption>Soft-deleted, recoverable for 30 days.</figcaption>
</figure>

## How it was verified

| Test | Expected | Result |
| --- | --- | --- |
| Helpdesk account resets a staff password | Allowed | ✓ |
| Helpdesk account resets the Tier 0 account | Access is denied | ✓ |
| Domain password policy | 14 characters, lockout after 5 for 15 minutes, in both the GPO and the effective policy | ✓ |
| Provision on demand, staff user | Created in Entra ID with the routable sign-in name | ✓ |
| Provision on demand, Tier 0 admin | Not imported: out of scope | ✓ |
| Password reset in AD | Old password fails in Entra ID (50126), new one succeeds | ✓ |
| Edit a synced attribute in Entra ID | Read-only: AD is the source of authority | ✓ |
| Joiner, mover, leaver | Create, Update, Update (disabled), then Delete in the provisioning logs | ✓ |

## Key decisions

- **Sync scope decided first.** The OU tree is built around it, not adjusted afterwards.
- **Sibling OUs for everything that must stay on-premises.** Admins, service accounts, computers and leavers can't be pulled into sync by a scope change or a careless move.
- **A routable UPN suffix from day one,** so every synced user arrives in Entra ID with the sign-in name they already use, not an `onmicrosoft.com` fallback.
- **Tier 0 accounts never sync,** and use the forest's own suffix, `corp.agoiabel.com`, so they have no cloud sign-in name at all.
- **Delegation instead of Domain Admins** for helpdesk work, tested in both directions.
- **DNS verified before sync,** because a domain controller that can't resolve Microsoft's endpoints makes sync fail without a clear error.
- **Cloud Sync, not Connect Sync.** A lightweight agent with no inbound ports and its configuration in the cloud fits a single-forest directory; nothing here needs Connect Sync's extra features.
- **Password hash sync for sign-in.** Users keep one password, and sign-in doesn't depend on the domain controller being reachable.
- **AD as the source of authority.** Every joiner, mover and leaver change is made in AD; Entra ID follows and can't drift.
- **Scoped to what reaches the cloud.** Group managed service accounts, fine-grained password policies and Kerberos and LDAP hardening don't change what synchronises to Entra ID, so they are out of scope here.

## Incidents and fixes

| Symptom | Root cause | Fix |
| --- | --- | --- |
| After setting the domain lockout threshold to 5, the effective policy still showed 3 | The edit to the Default Domain Policy hadn't been saved | Compared the GPO report with `Get-ADDefaultDomainPasswordPolicy`, found the mismatch, re-applied the setting and confirmed both agree |
| The sign-in page in the provisioning agent's setup wizard was blocked | Internet Explorer Enhanced Security Configuration on the server blocks Microsoft's sign-in pages, which the wizard uses | Turned Enhanced Security off for administrators and trusted the Microsoft sign-in domains for the install; in production it goes back on straight afterwards |
| A title changed in AD hadn't reached Entra ID after several minutes | The scheduled cycle hadn't picked the change up yet | Provision on demand for that user showed an Update with the new title; the provisioning logs confirmed it |
| Narrowing the sync scope didn't remove the out-of-scope objects | A scope change is applied by a full synchronisation, not the incremental cycle | Restarted provisioning; the full sync removed them, soft-deleting the users |
| The VM size couldn't be deployed in the first region tried | No B-series vCPU quota in Australia East, and the increase was refused | Built in Sweden Central instead |

## What I would change in production

- At least two domain controllers, in different availability zones.
- Remove the build account from Domain Admins, keep the group otherwise empty, and grant admin rights just in time.
- Tier 0 admin work only from dedicated admin workstations.
- Group managed service accounts for every service, and a fine-grained password policy for admins.
- No forced password expiry: length, banned passwords and MFA instead, as NIST SP 800-63B recommends.
- Conditional Access requiring MFA for every user. The synced users here signed in with a single factor.
- A second Cloud Sync agent on another server for high availability, and an accidental-deletion threshold.
- Forward the security log and the provisioning logs to a SIEM, and define the VM and network as code.

## Outcome

- Only the `Users` and `Groups` OUs synchronise: 10 users and 7 groups, and no admin, service or computer accounts.
- Synced users sign in to Entra ID with the same sign-in name and password they use in AD.
- A joiner, a mover and a leaver made in AD each reached Entra ID through the sync, and every change is in the provisioning logs.
- A leaver disabled in AD is disabled in Entra ID, then soft-deleted when the account leaves the sync scope.
