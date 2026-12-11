# Sandy Cox App

Initial preview (0.1.0). React/Vite, Firebase email/password authentication, generic commission estimator and feature navigation. No live workforce or payroll records are supported yet. Firestore rules deny all access. Do not enter real employee data. Public repository: no confidential agency rates or credentials.

Local: copy .env.example to .env.local, set Firebase web configuration, npm install, npm test, npm run dev. Cloudflare Pages: npm run build, dist, main; configure VITE_FIREBASE_* build variables. Add actual Pages hostname to Firebase authorized domains. The service worker intentionally does not cache sensitive data. PWA installability on physical devices remains untested.

Before merging: require CI / validate on main via GitHub rulesets. Enroll trusted routine PRs in native auto-merge only after required checks exist. Security, workflow and payroll changes require manual review. No privileged automation on arbitrary public PRs. Before launch, implement trusted backend, membership, data rules, rules tests and payroll workflows; deploy and verify separately. No actual compensation schedules in source.
