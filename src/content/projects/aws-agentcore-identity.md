---
title: "Agent identity on AWS: AgentCore Identity, on-behalf-of and outbound access"
summary: "An AI agent on Amazon Bedrock AgentCore that authenticates users with Entra ID, calls an API on their behalf with scoped-down tokens, and reaches SaaS tools without stored secrets."
order: 6
date: "December 2026"
stack: [Amazon Bedrock AgentCore, Microsoft Entra ID, OAuth 2.0 token exchange, AWS KMS, GitHub Actions OIDC, AWS CloudTrail]
status: planned
plan:
  - "The agent rejects calls without a valid Entra ID token"
  - "The API receives an on-behalf-of token naming the user and the agent, with read access only"
  - "GitHub access through the token vault after a single consent"
  - "Deployment with zero long-lived AWS keys"
---

## The problem

## Architecture

## Key decisions

## Implementation

## Incidents and fixes

| Symptom | Root cause | Fix | Prevention |
| --- | --- | --- | --- |

## What I would change in production
