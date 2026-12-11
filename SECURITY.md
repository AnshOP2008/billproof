# Security

## Reporting a problem

Please report vulnerabilities privately through
[GitHub security advisories](https://github.com/AnshOP2008/receipts-to-report/security/advisories/new).
Do not open a public issue.

## Threat model

The table grows with each feature; every row names the test that proves the mitigation.

| Asset        | Threat                                        | Mitigation                                                                                                            | Test                                                                                          |
| ------------ | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| The page     | Clickjacking, injected scripts, MIME sniffing | Strict headers and a Content-Security-Policy on every response; API responses get `default-src 'none'` and `no-store` | [`headers.test.ts`](src/lib/security/headers.test.ts), [`e2e/home.spec.ts`](e2e/home.spec.ts) |
| API keys     | Leaking through the repo or its history       | Keys live only in server environment variables; `.env*` is git-ignored; gitleaks scans the full history in CI         | [`ci.yml`](.github/workflows/ci.yml) `secrets` job                                            |
| Dependencies | Known vulnerable packages                     | `npm audit --audit-level=high` in CI, CodeQL static analysis, Dependabot alerts                                       | [`ci.yml`](.github/workflows/ci.yml), [`codeql.yml`](.github/workflows/codeql.yml)            |
