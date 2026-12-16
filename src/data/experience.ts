// Work history, newest first. Used by the home page (title, org, when, summary)
// and the experience page (everything). Write each point as an outcome.
export interface Role {
  title: string;
  org: string;
  when: string;
  where: string;
  summary: string;
  points: string[];
  identity?: boolean; // shown on the home page
}

export const roles: Role[] = [
  {
    title: 'Co-Founder & CTO (Solutions Architecture & Identity)',
    org: 'Propel GmbH',
    identity: true,
    when: 'Jan 2020 – Present',
    where: 'Remote, Europe',
    summary: 'Own the identity model on Google Workspace and the Microsoft 365 / Entra ID tenant: SAML SSO into AWS and SaaS, enforced MFA and Conditional Access, role-based least-privilege access and the joiner–mover–leaver lifecycle.',
    points: [
      'Own the company identity model on Google Workspace as the central identity provider, applying zero-trust and least-privilege principles: enforced 2-Step Verification, password and session policies, and group- and role-based access to cloud accounts, servers, repositories and production.',
      'Configured Google Workspace as the SAML SSO identity provider into AWS, GitHub, Slack and other SaaS tools, giving every user one verified identity across the stack.',
      'Administered the Microsoft 365 and Microsoft Entra ID tenant: users, groups and licence assignment, enforced MFA, and Conditional Access policies.',
      'Ran Azure subscriptions with least-privilege Azure RBAC, managed identities for workloads instead of stored credentials, and secrets held in Azure Key Vault.',
      'Run the joiner, mover and leaver lifecycle: access provisioned on onboarding, adjusted as roles change, and revoked immediately on offboarding, with accounts suspended and data transferred.',
      'Designed the platform architecture across AWS, Azure and Hetzner, with VPC design, network segmentation and strict separation of development, staging and production.',
      'Built CI/CD pipelines for application and infrastructure changes, and monitoring and alerting for uptime, errors and performance.',
      'Lead an engineering team of 5 to 8: technical direction, code reviews, hiring, and access and tooling standards.',
    ],
  },
  {
    title: 'Cloud Security & Solutions Architect',
    org: 'InternPulse (contract)',
    identity: true,
    when: 'May 2026 – Oct 2026',
    where: 'Remote, United Kingdom',
    summary: 'Re-platformed a live payments system onto AWS in Terraform, with OIDC federation instead of long-lived keys, least-privilege IAM and private-by-default networking.',
    points: [
      'Re-platformed a live, payments-handling edtech system onto AWS, fully defined in Terraform and designed around zero-trust principles.',
      'Replaced long-lived CI credentials with GitHub Actions OIDC federation to AWS, and least-privilege IAM roles throughout.',
      'Moved secrets into AWS Secrets Manager, injected at runtime, with a documented rotation process.',
      'Kept workloads and the database in private subnets behind a single TLS-terminated load balancer; encrypted RDS PostgreSQL, blocked public S3 access, and stored Terraform state encrypted and versioned.',
      'Re-architected from EKS to ECS Fargate to cut running costs, completing the DNS cutover with zero failed health checks.',
      'Operate the self-hosted Supabase auth layer (GoTrue, Kong, PostgREST) on ECS.',
    ],
  },
  {
    title: 'Identity & Solutions Architect',
    org: 'TS Academy (contract)',
    identity: true,
    when: 'Mar 2026 – May 2026',
    where: 'Remote',
    summary: 'Built a central OAuth 2.0 identity provider federating sign-in across Thinkific and Circle, with event-driven provisioning and a zero-disruption user migration.',
    points: [
      'Made the certificate system the single identity provider and source of truth across Thinkific and Circle, with an OAuth 2.0 authorization server federating sign-in: one identity, one credential and SSO across all three systems.',
      'Built event-driven provisioning: an enrollment creates a new identity or extends an existing one, preventing duplicate accounts.',
      'Mapped each course to a Circle group, with an admin sync against the Circle API that removed manual access assignment.',
      'Retired each platform’s own password and reset flows, and migrated the existing user base by matching and pre-provisioning accounts, with no access lost or wrongly granted.',
    ],
  },
  {
    title: 'Frontend Developer',
    org: 'POP (contract)',
    when: 'Jul 2021 – Mar 2023',
    where: 'Remote, Netherlands',
    summary: 'React application development, performance and accessibility.',
    points: [
      'Led development of React applications, including state management, API integration, performance and WCAG-compliant components, and set the team’s linting, testing and component-library practices.',
    ],
  },
  {
    title: 'Full Stack Engineer',
    org: 'Syracuse Africa',
    when: 'Jan 2017 – Jun 2019',
    where: 'Lagos, Nigeria',
    summary: 'Full-stack web applications and campaign platforms.',
    points: [
      'Built full-stack web applications, CMS-driven sites and API integrations for digital marketing campaigns, with analytics tracking and performance and SEO optimisation.',
    ],
  },
  {
    title: 'Full Stack Engineer',
    org: 'NaHere',
    when: 'Jan 2015 – Apr 2017',
    where: 'Lagos, Nigeria',
    summary: 'Full-stack product engineering, APIs and production operations.',
    points: [
      'Built product features across frontend, backend and databases, designed APIs, and owned deployments and production stability.',
    ],
  },
];
