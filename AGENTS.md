# Sandy Cox App

Independent agency workforce PWA. Mobile-first, red/white/charcoal, accessible. Never imply official insurer endorsement.

Public repository: never commit employee records, payroll, confidential rate schedules, credentials or service account keys. Use synthetic tests only. Firebase client configuration through environment variables. Deny access by default; server-authorized membership and role checks. No self-assigned admin roles. No sensitive offline caches. No customer PII.

Use integer cents for money, effective-dated pay plans, America/Chicago display and UTC timestamps. Distinguish estimates from approved earnings. Preserve audit trails. No automatic payroll submission. Do not assume PTO, overtime, commission eligibility or owner rates. Trusted backend and security rules must be tested before real data.

Use pull requests and required CI checks. Auto-merge only trusted routine changes after checks; manual review for payroll, authentication, security, workflow or infrastructure changes. Never run privileged workflows on untrusted PR code. Cloudflare Pages hosts main; Firebase separate deployment. Document setup and limitations.
