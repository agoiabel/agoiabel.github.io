---
title: "Hybrid identity: Active Directory designed for Microsoft Entra ID"
summary: "Moving CodeNest from a traditional Active Directory to Microsoft Entra ID without breaking anyone's sign-in: an AD domain on Azure where every design decision, from OUs to UPN suffixes to admin tiers, is made for what should and shouldn't reach the cloud, then synchronised with Entra Cloud Sync."
order: 2
stack: [Active Directory, Microsoft Entra ID, Microsoft Entra Cloud Sync, Group Policy, DNS, Microsoft Azure, Azure Bastion]
repo: https://github.com/agoiabel/hybrid-ad-entra-lab
featured: true
status: in-progress
---

## The problem

CodeNest has about ten staff across Engineering, IT, Finance and Sales, plus one contractor. It runs a traditional Active Directory and is moving to Microsoft Entra ID for Microsoft 365, SaaS single sign-on and Conditional Access, without breaking anyone's sign-in.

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
  <img src="/img/hybrid-ad/architecture.svg" alt="DC01 on an Azure VNet, reached only through Azure Bastion, hosting corp.agoiabel.com. OU=CodeNest contains Users (Staff, Contractors) and Groups, which are in the sync scope, and Computers, Admins, ServiceAccounts and Disabled, which stay in AD. Entra ID with the verified domain codenest.agoiabel.com and the Cloud Sync agent is the next phase." />
  <figcaption>Only <code>Users</code> and <code>Groups</code> are in the sync scope. Everything else stays in AD by design.</figcaption>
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
- **UPN suffixes:** a routable suffix, `codenest.agoiabel.com`, so sign-in names match in the cloud. And a non-routable one, `codenest.local`, kept as a test case for the most common hybrid sign-in failure.
- **Ten users** with department, title and manager filled in. The contractor's account has an expiry date.
- **AGDLP groups:** role groups (`GG-Engineering`, `GG-Finance`, `GG-IT`, `GG-Helpdesk`, `GG-Sales`, `GG-Contractors`) are nested into a resource group, `DL-FinanceShare-Modify`, and only that group holds permissions on the Finance share.

<figure>
  <img src="/img/hybrid-ad/new-user-staff.png" alt="New Object - User: Dana Cole created in corp.agoiabel.com/CodeNest/Users/Staff with logon name dana.cole@codenest.agoiabel.com and pre-Windows 2000 name CODENEST\dana.cole." loading="lazy" />
  <figcaption>A staff account on the routable suffix: the sign-in name Dana will also use in Entra ID.</figcaption>
</figure>

<figure>
  <img src="/img/hybrid-ad/new-user-contractor.png" alt="New Object - User: Omar Haddad created in corp.agoiabel.com/CodeNest/Users/Contractors with logon name omar.haddad@codenest.agoiabel.com." loading="lazy" />
  <figcaption>The contractor goes to <code>Users\Contractors</code>, inside the sync scope but with its own lifecycle.</figcaption>
</figure>

<figure>
  <img src="/img/hybrid-ad/copy-user-template.png" alt="Copy Object - User: Mia Novak created in CodeNest/Users/Staff by copying Ravi Shah, logon name mia.novak@codenest.agoiabel.com." loading="lazy" />
  <figcaption>A new hire copied from a colleague in the same role, so groups and attributes come with the template.</figcaption>
</figure>

### 5. Least privilege

- **Helpdesk delegation.** `GG-Helpdesk` can reset passwords and unlock accounts in `OU=Users`, and nothing else, checked with `dsacls`. This replaces the common shortcut of making helpdesk staff Domain Admins.
- **Admin tiering.** Sara has an everyday account and a separate Tier 0 admin account, `adm-t0-sara.lind`. The admin account sits outside the sync scope, uses the internal UPN suffix, is marked *sensitive and cannot be delegated*, and is in **Protected Users**.
- **Both tested.** The helpdesk can reset a staff password, and is refused on the Tier 0 account.

### 6. Policy

The domain password policy requires 14 characters, remembers 24 passwords, and locks an account for 15 minutes after 5 failed attempts. I confirmed it two ways: the effective domain policy, and the settings in the Default Domain Policy GPO itself.

<figure>
  <img src="/img/hybrid-ad/password-policy.png" alt="PowerShell: gpupdate /force, then Get-ADDefaultDomainPasswordPolicy shows MinPasswordLength 14 and LockoutThreshold 5; the Default Domain Policy GPO report shows LockoutBadCount 5, LockoutDuration 15, MinimumPasswordLength 14, PasswordHistorySize 24." loading="lazy" />
  <figcaption>The effective policy and the GPO agree.</figcaption>
</figure>

A second GPO, linked to the `Laptops` OU, sets a 10-minute screen lock. It shows GPO precedence: the policy linked closest to the computer wins.

## Key decisions

- **Sync scope decided first.** The OU tree is built around it, not adjusted afterwards.
- **Sibling OUs for everything that must stay on-premises.** Admins, service accounts, computers and leavers can't be pulled into sync by a scope change or a careless move.
- **A routable UPN suffix from day one,** plus a non-routable one, so the most common hybrid sign-in failure is tested and its fix documented.
- **Tier 0 accounts never sync,** and use the internal suffix, so they have no cloud sign-in name at all.
- **Delegation instead of Domain Admins** for helpdesk work, tested in both directions.
- **DNS verified before sync,** because a domain controller that can't resolve Microsoft's endpoints makes sync fail without a clear error.
- **Scoped to what reaches the cloud.** Group managed service accounts, fine-grained password policies and Kerberos and LDAP hardening don't change what synchronises to Entra ID, so they sit outside this phase.

## Incidents and fixes

| Symptom | Root cause | Fix |
| --- | --- | --- |
| The VM size couldn't be deployed in the first region tried | The subscription had no B-series (Bsv2) vCPU quota in Australia East, and the quota increase request was refused | Built in Sweden Central instead, where quota was available |

<figure>
  <img src="/img/hybrid-ad/quota-refused.png" alt="Azure New Quota Request: unsuccessful, Australia East, Standard Bsv2 Family vCPUs, received 0 of 4." loading="lazy" />
  <figcaption>The refused quota request for B-series vCPUs in Australia East.</figcaption>
</figure>

## What I would change in production

- At least two domain controllers, in different availability zones.
- Remove the build account from Domain Admins, keep the group otherwise empty, and grant admin rights just in time.
- Tier 0 admin work only from dedicated admin workstations.
- Group managed service accounts for every service, and a fine-grained password policy for admins.
- Forward the security log to a SIEM, and define the VM and network as code.

## Next: the connection to Entra ID

The directory exists to make this part meaningful:

1. **Verify** `codenest.agoiabel.com` as a custom domain in Entra ID.
2. **Install** the Entra Cloud Sync agent on DC01 and scope it to `OU=Users` and `OU=Groups` only.
3. **Sync**, then confirm the users and groups in Entra ID, and that admin and service accounts did not sync.
4. **UPN mismatch:** show how a user on the non-routable `codenest.local` suffix arrives with the wrong cloud sign-in name, and correct it.
5. **Joiner, mover and leaver:** a new hire, a department move and a leaver in AD, each followed through to Entra ID.
