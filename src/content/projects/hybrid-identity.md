---
title: "Hybrid identity: on-premises Active Directory synced to Entra ID"
summary: "An Active Directory domain built from PowerShell scripts, secured with admin tiering and managed service accounts, and synchronised to Microsoft Entra ID with Cloud Sync."
order: 2
date: "December 2026"
stack: [Active Directory, Microsoft Entra Cloud Sync, PowerShell, Group Policy, Kerberos, LDAP]
status: planned
plan:
  - "The domain is built from scripts and can be rebuilt from the repository"
  - "Users in scoped OUs sync to Entra ID, and changes in AD flow through"
  - "A helpdesk role can reset passwords and do nothing else"
  - "A stale-account report runs from one PowerShell command"
---

## The problem

## Architecture

## Key decisions

## Implementation

## Incidents and fixes

| Symptom | Root cause | Fix | Prevention |
| --- | --- | --- | --- |

## What I would change in production
