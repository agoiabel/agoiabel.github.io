---
title: "Active Directory on Azure: a tiered domain built from PowerShell"
summary: "An Active Directory domain for Kestrel, designed and built entirely from PowerShell on an Azure VM: an OU structure ready for Entra ID sync, AGDLP groups, a Tier 0 admin model, fine-grained password policies and group managed service accounts."
order: 2
stack: [Active Directory, PowerShell, Group Policy, Microsoft Azure, Azure Bastion, Windows Server 2022]
repo: https://github.com/agoiabel/hybrid-ad-entra-lab
status: done
---

## The problem

Kestrel kept separate accounts in Active Directory and in the cloud, so staff had two passwords, and leavers disabled on-premises stayed active in Microsoft 365. Helpdesk staff were Domain Admins, only so they could reset passwords. Synchronising a directory like that to Entra ID would copy its problems into the cloud.

So the first phase rebuilds the directory on purpose: access follows groups, admin rights are separated from day-to-day accounts, services stop relying on hand-set passwords, and the whole build can be repeated from a repository. Synchronising to Microsoft Entra ID is the next phase.

| Requirement | How it is met |
| --- | --- |
| The domain can be rebuilt from code | Every step is a PowerShell script in Git; passwords are prompted at run time, never stored |
| Staff, admins and service accounts are kept apart | One OU per account type under `OU=Kestrel`, with staff split by department |
| Permissions follow groups, never people | AGDLP: people in Global groups, Global groups in Domain Local groups, permissions on the Domain Local group |
| Admin rights are not used day to day | A separate Tier 0 account per admin, in Protected Users and never delegated |
| Admin passwords are stronger than staff passwords | A fine-grained password policy for Domain Admins on top of the domain policy |
| Services don't run on hand-set passwords | Group managed service accounts, with passwords AD creates and rotates |
| Only the right objects reach the cloud | OU design that lets the sync scope be `Users` and `Groups` only |

## Architecture

<figure>
  <img src="/img/hybrid-ad/architecture.svg" alt="DC01 on an Azure VNet with no inbound ports, reached through Azure Bastion, hosting corp.agoiabel.com with OU=Kestrel containing Users, Groups, Admins, ServiceAccounts, Computers and Disabled; password policies and an AGDLP Finance share hang off it; PowerShell scripts in Git build it; Entra ID Cloud Sync is shown as the next phase." />
  <figcaption>One domain controller on Azure, reached only through Bastion. Everything inside <code>OU=Kestrel</code> is created by the scripts.</figcaption>
</figure>

## How it is built

### 1. The domain controller on Azure

DC01 is a Windows Server 2022 VM on a private VNet with a static address (172.16.0.4), which is also the VNet's DNS server. There are no inbound ports: administration is over RDP through Azure Bastion in the browser. The first script installs AD DS and DNS and creates a new forest, `corp.agoiabel.com`, with the NetBIOS name `KESTREL`.

<figure>
  <img src="/img/hybrid-ad/domain-ready.png" alt="PowerShell: Get-ADDomain shows DNSRoot corp.agoiabel.com, NetBIOSName KESTREL, DomainMode Windows2016Domain." loading="lazy" />
  <figcaption>The new domain, checked from PowerShell.</figcaption>
</figure>

<figure>
  <img src="/img/hybrid-ad/server-manager-roles.png" alt="Server Manager dashboard on DC01 showing the AD DS, DNS and File and Storage Services roles." loading="lazy" />
  <figcaption>DC01 running AD DS and DNS.</figcaption>
</figure>

### 2. An OU design that follows account types

Everything Kestrel owns lives under one OU, `OU=Kestrel`, split by what the account is: `Users` (with one OU per department), `Groups`, `Admins`, `ServiceAccounts`, `Computers` and `Disabled`. That split is what makes the rest possible: policies, delegation and the future sync scope each target an OU, not a list of names.

The script also adds the UPN suffix `kestrel.agoiabel.com`, so staff already have the sign-in name they will use in Entra ID.

<figure>
  <img src="/img/hybrid-ad/ou-structure.png" alt="Active Directory Users and Computers: corp.agoiabel.com, Kestrel OU with Admins, Computers, Disabled, Groups, ServiceAccounts and Users; Users has Engineering, Finance and IT; Finance contains Ana Costa, Ben Ortiz and Leo Marsh." loading="lazy" />
  <figcaption>The Kestrel OU tree. Finance staff sit in their department's OU.</figcaption>
</figure>

### 3. Staff from an HR file, access through groups

Staff are created from a CSV export (first name, last name, department, title). Each person gets a consistent username, a UPN on `kestrel.agoiabel.com`, their department and title, and lands in their department's OU. The script skips people who already exist, so running it again is also the joiner process.

Groups follow **AGDLP**. Each department has a Global group (`GG-Finance`). Resources have a Domain Local group (`DL-FinanceShare-Modify`). The Global group is nested in the Domain Local group, and only the Domain Local group gets the permission.

<figure>
  <img src="/img/hybrid-ad/import-users-groups.png" alt="PowerShell: 03-Import-Users.ps1 creates eight users in the Engineering, IT and Finance OUs; 04-New-Groups.ps1 creates GG-Engineering, GG-Finance, GG-IT, GG-Helpdesk and DL-FinanceShare-Modify, which contains GG-Finance." loading="lazy" />
  <figcaption>Eight staff created from the CSV, then the groups and the nesting.</figcaption>
</figure>

<figure>
  <img src="/img/hybrid-ad/agdlp-share-permissions.png" alt="PowerShell: DL-FinanceShare-Modify contains GG-Finance; the C:\Shares\Finance NTFS ACL grants Modify to KESTREL\DL-FinanceShare-Modify; the Finance SMB share grants Change to the same group." loading="lazy" />
  <figcaption>The Finance share: both the folder and the share grant access to one Domain Local group, and nobody by name.</figcaption>
</figure>

### 4. Tier 0 admin accounts

Admins never use their everyday account for admin work. Sara, a systems administrator, keeps `sara.lind` for email and browsing, which is only in `Domain Users` and `GG-IT`. Her admin work uses a separate account, `adm-t0-sara.lind`, in the `Admins` OU. That account is:

- a member of **Protected Users**, so its credentials are not cached and it can't use weaker authentication such as NTLM;
- marked **sensitive and cannot be delegated**, so no service can impersonate it.

<figure>
  <img src="/img/hybrid-ad/admin-tiering.png" alt="PowerShell: 06-Admin-Tiering.ps1 output. Domain Admins: kadmin, adm-t0-sara.lind. Protected Users: adm-t0-sara.lind. sara.lind (day-to-day) is in Domain Users and GG-IT." loading="lazy" />
  <figcaption>The admin account holds the rights; the day-to-day account holds none.</figcaption>
</figure>

### 5. Password and lockout policies

The domain policy, set in the Default Domain Policy GPO, requires 14-character passwords and locks an account for 15 minutes after 5 failed attempts. Admin accounts need more, but tightening the whole domain would punish every user for an admin risk. Instead, a **fine-grained password policy** applies to Domain Admins only: 20 characters, 24 remembered passwords, and lockout after 3 attempts.

<figure>
  <img src="/img/hybrid-ad/lockout-policy.png" alt="Group Policy Management Editor, Account Lockout Policy: lockout duration 15 minutes, threshold 5 invalid logon attempts, reset counter after 15 minutes." loading="lazy" />
  <figcaption>Domain-wide lockout policy in the Default Domain Policy.</figcaption>
</figure>

<figure>
  <img src="/img/hybrid-ad/admin-password-policy.png" alt="PowerShell: 08-Set-AdminPasswordPolicy.ps1 output. Domain policy 14 characters, lockout 5, 15 minutes. adm-t0-sara.lind gets 20 characters and lockout 3. dana.cole gets the domain policy." loading="lazy" />
  <figcaption>The resultant policy: the admin account gets the stricter one, a staff account gets the domain default.</figcaption>
</figure>

### 6. Group managed service accounts

A service that runs on a hand-set password is a credential someone has to store, share and remember to rotate. A **group managed service account** (gMSA) has a password that AD generates and changes every 30 days, and only named servers can retrieve it. The script creates `gmsa-report` for DC01, and next to it a legacy account, `svc-legacy-backup`, with a password that never expires, as the pattern to replace.

<figure>
  <img src="/img/hybrid-ad/gmsa.png" alt="PowerShell: 07-New-ServiceAccounts.ps1 output. Test-ADServiceAccount gmsa-report: True. gmsa-report can be retrieved by DC01, with a managed password interval of 30 days." loading="lazy" />
  <figcaption><code>gmsa-report</code> works on DC01, and its password rotates every 30 days.</figcaption>
</figure>

## Key decisions

- **Everything in scripts, nothing by hand.** The scripts can be run again safely: existing objects are skipped. Passwords are typed in when a script runs and never stored.
- **OUs by account type, then by department.** Policies, delegation and sync scope target OUs, so where an account lives decides what applies to it.
- **AGDLP, even in a small domain.** Adding a person to `GG-Finance` gives them every Finance resource; a resource's permissions never list people.
- **A separate Tier 0 account per admin.** Admin credentials are never used on everyday work, and Protected Users removes the weaker authentication paths an attacker would use.
- **A fine-grained policy, not a stricter domain.** Admins get 20 characters and a 3-attempt lockout without forcing that on every user.
- **gMSAs for services.** No service password for a person to know.
- **Designed for sync before syncing.** The UPN suffix is one Entra ID can verify, and admin and service accounts sit outside the OUs that will be synchronised, so they never reach the cloud.

## What I would change in production

- At least two domain controllers, in different availability zones.
- Remove the build account (`kadmin`) from Domain Admins once the build is done, keep Domain Admins otherwise empty, and grant admin rights just in time.
- Tier 0 admin work only from dedicated admin workstations.
- Create the KDS root key and wait for replication, instead of back-dating it as a single-DC lab shortcut.
- LDAPS for anything that binds to the directory, and forward the security log to a SIEM.
- Define the VM and network as code, alongside the scripts.

## Next phase: synchronising to Entra ID

The domain is ready for the hybrid step, which I will document as it is built:

- Microsoft Entra Cloud Sync with password hash sync, scoped to `Users` and `Groups` only, so admin and service accounts never leave AD.
- Proving the joiner, mover and leaver flow end to end: a leaver disabled in AD is blocked in Entra ID within minutes.
- Helpdesk delegation limited to password resets and unlocks on staff accounts, tested from a helpdesk account.
- Stale-account and security-event reports from a single command.
