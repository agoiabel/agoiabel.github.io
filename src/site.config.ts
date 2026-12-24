// Everything personal lives here. Edit these values; the pages read them.

export type Skill = string | { name: string; project: string };

// Roadmap projects, by file name in src/content/projects/.
const P1 = 'okta-entra-sso-scim';
const P2 = 'hybrid-identity';
const P3 = 'pim-sentinel';
const P4 = 'jml-automation';
const P5 = 'entra-agent-id';
const P6 = 'aws-agentcore-identity';
const P7 = 'identity-governance';
export const site = {
  name: 'Agoi Abel',
  role: 'Identity & Access Management Engineer',
  photo: '/img/me.jpg', // square image in public/img/. Empty ('') hides it.
  location: 'Aveiro, Portugal',
  // One sentence, used as the headline on the home page and in search results.
  tagline:
    'I design identity for cloud and SaaS: who gets access, how it is granted, and how it is removed.',
  // A short paragraph under the headline.
  intro:
    'IAM engineer with 12 years in technology, the last seven as Co-Founder & CTO of Propel GmbH. I work across Microsoft Entra ID, AWS IAM and Google Workspace: single sign-on and federation, identity governance and the joiner–mover–leaver lifecycle, privileged and zero-trust access, and identity for workloads and AI agents.',
  // Leave empty ('') to hide the line.
  availability: 'Open to IAM Engineer and IAM Consultant roles · on-site, hybrid or remote',
  email: 'agoiabeladeyemi@gmail.com',
  linkedin: 'https://www.linkedin.com/in/agoi-abel/',
  github: 'https://github.com/agoiabel',
  certifications: [
    {
      name: 'Microsoft Certified: Identity and Access Administrator Associate (SC-300)',
      issuer: 'Microsoft · issued Dec 2026',
      url: 'https://learn.microsoft.com/api/credentials/share/en-us/abelagoi-4154/ACF51B398B68D71B',
    },
    {
      name: 'AWS Certified Solutions Architect – Associate',
      issuer: 'Amazon Web Services · issued Oct 2026',
      url: 'https://www.credly.com/badges/425c27f5-71b4-4783-92ad-c4839b086e52',
    },
  ],
  // Grouped skills on the experience page, ordered by what IAM job ads ask for most.
  // A plain string always shows. { name, project } shows only once that project
  // (a file name in src/content/projects/) is published, and links to it as proof.
  skills: [
    { group: 'Identity platforms', items: [
      'Microsoft Entra ID', { name: 'Okta', project: P1 }, 'AWS IAM', 'Google Workspace',
      { name: 'Active Directory', project: P2 }, { name: 'Group Policy', project: P2 },
      // Add back with the Entra ID sync phase of Project 2: { name: 'Microsoft Entra Cloud Sync', project: P2 },
      { name: 'Microsoft Entra ID Governance', project: P4 }, { name: 'AWS IAM Identity Center', project: P4 },
      { name: 'midPoint', project: P7 },
    ] },
    { group: 'Identity governance (IGA)', items: [
      'Joiner–mover–leaver lifecycle', 'Automated provisioning', 'Role-based access control (RBAC)', 'Access reviews', 'Entitlement management', 'Identity migration',
      { name: 'Lifecycle workflows', project: P4 }, { name: 'ServiceNow access requests', project: P4 }, { name: 'Audit evidence (ISO 27001, SOX)', project: P4 },
      { name: 'Separation of duties', project: P7 }, { name: 'Certification campaigns', project: P7 }, { name: 'SailPoint concepts', project: P7 },
    ] },
    { group: 'Authentication and SSO', items: [
      'SSO and federation', 'SAML 2.0', { name: 'OpenID Connect with PKCE', project: P1 }, 'OAuth 2.0', { name: 'SCIM 2.0', project: P1 },
      { name: 'JWT validation', project: P1 }, 'MFA', 'Conditional Access', // Kerberos, LDAP: parked in Project 2; add back once there is evidence
    ] },
    { group: 'Privileged access and detection', items: [
      'Privileged access with Entra PIM', 'Just-in-time access', 'Least privilege', 'Zero trust',
      { name: 'AD admin tiering', project: P2 }, { name: 'Delegated administration', project: P2 },
      // gMSA: parked in Project 2: { name: 'Group managed service accounts (gMSA)', project: P2 },
      { name: 'Break-glass accounts', project: P3 }, { name: 'Microsoft Sentinel', project: P3 }, { name: 'KQL detections', project: P3 }, { name: 'CyberArk concepts', project: P3 },
    ] },
    { group: 'Workload and agent identity', items: [
      'OIDC workload federation', 'AI agent identity', 'Secrets management',
      { name: 'Microsoft Entra Agent ID', project: P5 }, { name: 'Okta Cross App Access', project: P5 },
      { name: 'Amazon Bedrock AgentCore Identity', project: P6 }, { name: 'On-behalf-of token exchange (RFC 8693)', project: P6 }, { name: 'OAuth token vault', project: P6 },
    ] },
    { group: 'Identity as code and automation', items: [
      { name: 'Terraform', project: P1 }, 'Infrastructure as code', 'GitHub Actions', 'CI/CD', 'REST APIs', 'Git',
      { name: 'PowerShell', project: P2 }, { name: 'Microsoft Graph PowerShell', project: P4 }, { name: 'Python', project: P4 },
    ] },
    { group: 'Programming', items: ['PHP', 'JavaScript', 'React', 'SQL / MySQL'] },
    { group: 'Cloud', items: [
      'AWS', 'Microsoft Azure', 'Amazon ECS', 'AWS Secrets Manager', 'CloudWatch', 'Docker',
      { name: 'AWS CloudTrail', project: P3 }, { name: 'AWS KMS', project: P6 },
    ] },
  ] as { group: string; items: Skill[] }[],
  education: [
    {
      degree: "Bachelor's Degree, Computer Science",
      school: 'Federal University of Agriculture, Abeokuta',
      when: '2009 – 2013',
    },
  ],
  focus: [
    {
      title: 'SSO and federation',
      text: 'Microsoft Entra ID, Google Workspace, AWS IAM and Okta: SSO with SAML, OIDC and OAuth 2.0, MFA and Conditional Access, federation between identity providers and into SaaS.',
    },
    {
      title: 'Identity governance (IGA)',
      text: 'Joiner–mover–leaver lifecycle driven by HR data, SCIM and automated provisioning, role-based access, access reviews and entitlement management, with access removed immediately when people leave.',
    },
    {
      title: 'Privileged access',
      text: 'Least privilege and zero trust in practice: just-in-time admin roles with Entra PIM, approval and MFA on activation, and role-based access to cloud accounts, servers, repositories and production.',
    },
    {
      title: 'Workload and agent identity',
      text: 'OIDC federation instead of long-lived keys, least-privilege IAM, on-behalf-of token exchange for AI agents, and identity configuration in Terraform.',
    },
  ],
};
