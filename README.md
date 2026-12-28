# Ryders Arena — Shopify BI Dashboard & AWS DevSecOps CI/CD Pipeline

[![Next.js](https://img.shields.io/badge/Next.js-16.4-black?logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Docker](https://img.shields.io/badge/Docker-Multi--Stage%20Alpine-2496ED?logo=docker)](https://www.docker.com/)
[![GitHub Actions](https://img.shields.io/badge/CI%2FCD-GitHub%20Actions-2088FF?logo=github-actions)](https://github.com/features/actions)
[![AWS](https://img.shields.io/badge/AWS-ECR%20%2B%20EC2%20%2B%20IAM%20OIDC-FF9900?logo=amazon-aws)](https://aws.amazon.com/)
[![Terraform](https://img.shields.io/badge/Terraform-IaC-7B42BC?logo=terraform)](https://www.terraform.io/)
[![Docker Hub](https://img.shields.io/badge/Docker%20Hub-puttapratik%2Fryders--arena--dashboard-2496ED?logo=docker)](https://hub.docker.com/r/puttapratik/ryders-arena-dashboard)
[![Vitest](https://img.shields.io/badge/Tested%20with-Vitest-6E9F18?logo=vitest)](https://vitest.dev/)

## Executive Summary

An enterprise-grade **Business Intelligence & Shopify Analytics Platform** engineered for **Ryders Arena** (`rydersarena.in`), paired with a fully automated **DevSecOps CI/CD Pipeline** on **GitHub Actions** and **AWS (IAM OIDC + Amazon ECR + EC2)**.

### Problem Solved
- **Deployment Risk:** Manual deployments risk pushing broken TypeScript builds, failing API routes, or accidentally committing Shopify Admin API secrets to source control.
- **Credential Exposure:** Traditional CI/CD pipelines rely on long-lived static AWS IAM access keys stored in repository secrets.
- **Solution:** Implemented a 4-stage automated pipeline with shift-left secret scanning (**Gitleaks**), strict static analysis & unit testing (**ESLint + TypeScript + Vitest**), hardened multi-stage **Docker** packaging, **passwordless AWS IAM OIDC** authentication, immutable **Amazon ECR** image releases, and post-deployment **`/api/health` smoke verification**.

---

## Architecture Diagram

```mermaid
flowchart TD
    DEV["Developer Push / PR (main)"] --> GHA["GitHub Actions Runner"]

    GHA --> CI

    subgraph CI["CI Gate — Automated Security & Quality"]
        direction LR
        SEC["1. Security Scan\nGitleaks + npm audit"] --> QUAL["2. Lint, Typecheck & Test\nESLint + tsc + Vitest"] --> BUILD["3. Production Build\nnext build (standalone)"]
    end

    CI -->|"All Checks Pass"| CD

    subgraph CD["CD Pipeline — Passwordless AWS Deployment (main)"]
        direction LR
        OIDC["4. AWS IAM OIDC\nShort-Lived Token"] --> DOCKER["5. Multi-Stage Docker\nnode:22-alpine"] --> ECR["6. Amazon ECR\nPush :git-sha & :latest"] --> EC2["7. AWS EC2 Deploy\nContainer Swap"] --> SMOKE["8. Live Smoke Test\ncurl /api/health"]
    end
```

---

## CI/CD Pipeline Stages

Defined in [`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml) with `concurrency` cancellation for stale PR runs:

| Job | Trigger | Tools & Checks | Gate Behavior |
| :--- | :--- | :--- | :--- |
| **`security-scan`** | Every `push` & `pull_request` | `Gitleaks` full git history secret scan + `npm audit --omit=dev --audit-level=high` | Blocks pipeline immediately if any API key/secret or high-severity production vulnerability is detected |
| **`ci-quality-and-test`** | Every `push` & `pull_request` | `npm ci`, `ESLint`, `tsc --noEmit`, `Vitest`, `next build` (Turbopack standalone) | Verifies strict types, code quality, unit/API tests, and production bundle compilation |
| **`docker-build-verify`** | `pull_request` only | Docker Buildx + GitHub Actions layer cache (`push: false`) | Guarantees `Dockerfile` builds cleanly before merging into `main` |
| **`docker-hub-push`** | `main` branch (`push` / `workflow_dispatch`) | Docker Buildx + `docker/login-action@v3` | Publishes multi-stage `:latest` & `:github.sha` image to Docker Hub (`puttapratik/ryders-arena-dashboard`) |
| **`cd-deploy-aws`** | `main` branch (`push` / `workflow_dispatch`) | AWS IAM OIDC ➔ Amazon ECR push (`:github.sha` & `:latest`) ➔ EC2 SSH deploy ➔ `curl /api/health` | Deploys container only after all security & quality gates pass, then verifies `"status":"ok"` |

---

## DevSecOps & Cloud Engineering Decisions

- **Passwordless AWS Authentication (IAM OIDC):** Uses `aws-actions/configure-aws-credentials@v4` with OpenID Connect (`token.actions.githubusercontent.com`) to mint short-lived 15-minute STS tokens scoped strictly to `main` — zero static `AWS_ACCESS_KEY_ID` or `AWS_SECRET_ACCESS_KEY` stored in GitHub.
- **Hardened Multi-Stage Docker Image:** Uses `node:22-alpine` with Next.js `output: "standalone"` to strip dev dependencies, runs as a non-root `nextjs` user (UID `1001`), and embeds a native `HEALTHCHECK` polling `http://127.0.0.1:3000/api/health`.
- **Immutable Release Tagging & Cleanup:** Every production image pushed to **Amazon ECR** is tagged with `${{ github.sha }}` for deterministic rollbacks alongside `:latest`, and EC2 runs `docker image prune -f` after each swap to prevent disk exhaustion.
- **Infrastructure as Code (Terraform):** Full AWS environment (`VPC`, `Public Subnet`, `IGW`, `Security Group`, `ECR`, `IAM OIDC Role`, `EC2`) codified in [`infra/`](infra/) for repeatable provisioning and clean lifecycle management.
- **Automated Post-Deploy Smoke Test:** The pipeline retries `http://<EC2_HOST>:3000/api/health` up to 10 times with `--retry-connrefused` and asserts `"status":"ok"` before marking the deployment green.

---

## Engineering Challenges & Troubleshooting

| Challenge Encountered | Root Cause | Resolution Implemented |
| :--- | :--- | :--- |
| **`npm install` `ERESOLVE` conflict when adding Vitest** | `vitest@5` required `@types/node@^22`, conflicting with the project's `@types/node@^20` lock | Pinned `vitest@^3.2.4` with explicit `@/` path alias in `vitest.config.ts` for clean CI installs |
| **Gitleaks Action licensing limitation on Org repos** | `gitleaks/gitleaks-action@v2` requires a commercial `GITLEAKS_LICENSE` for organization repositories | Switched to open-source `gitleaks` CLI (`v8.24.2`) directly inside the GitHub Actions Linux runner |
| **Heavy Next.js Docker runtime image** | Default `.next` build bundles full `node_modules` into the container image | Enabled `output: "standalone"` in `next.config.ts` with a 3-stage `node:22-alpine` non-root `Dockerfile` |
| **Safe CI execution without active AWS targets** | Running CD on forks or pre-provisioning branches causes false pipeline failures | Added `vars.AWS_DEPLOY_ENABLED == 'true'` guard so CI gates stay green across both org and personal repos |
| **GitHub Org OIDC `sub` claim mismatch** | GitHub org OIDC tokens include `@<org_id>` & `@<repo_id>` segments | Updated IAM OIDC trust policy in `infra/main.tf` to match both classic and `@id`-suffixed `sub` claims |
| **Ubuntu 24.04 EC2 bootstrap & `curl` race** | `awscli` removed from Ubuntu 24.04 `apt` repos; `curl --retry` exits on connection refused | Installed official AWS CLI v2 bundle in `user_data` and added `--retry-connrefused` to smoke check |

---

## Application & API Architecture

### Core BI Capabilities
- **8 Analytics Modules:** Overview, Sales Analytics, Product Analytics, Inventory Management, Orders, Customer Analytics, CSV Reports, and Settings.
- **Dual Data Provider Pattern:** Clean abstraction between `MockDataProvider` (`DATA_SOURCE=mock`) and server-side `ShopifyAdminClient` (`DATA_SOURCE=shopify`) GraphQL API with rate limiting and TTL caching.
- **Indian E-Commerce Localization:** INR (`₹` / `en-IN`) formatting (`Cr`, `L`, `K`), 4,000+ SKU server-side pagination, and PII-masked read-only customer analytics.

### Server-Side API Routes & Automated Test Coverage
- **Endpoints:** `/api/health`, `/api/dashboard`, `/api/sales`, `/api/orders`, `/api/products`, `/api/inventory`, `/api/customers`, `/api/reports`, `/api/shopify/test`, `/api/auth/login`, `/api/auth/logout`
- **Unit & Contract Tests (`Vitest`):** Located in [`src/lib/__tests__/dashboard.test.ts`](src/lib/__tests__/dashboard.test.ts) covering INR currency formatting/parsing, Shopify configuration & read-scope validation, and `/api/health` HTTP `200` contract verification.

---

## Repository Structure

```text
├── .github/workflows/ci-cd.yml          # 4-stage DevSecOps CI/CD pipeline
├── docs/
│   ├── AWS_CICD_SETUP.md                # AWS ECR, EC2, and IAM OIDC provisioning runbook
│   └── Ryders_Arena_CICD_Architecture.pdf # Executive 1-page architecture brief
├── infra/
│   ├── main.tf                          # Terraform IaC: VPC, IGW, EC2, ECR, IAM OIDC
│   ├── variables.tf                     # Parameterized region, instance type & GitHub org/repo
│   └── outputs.tf                       # Role ARN, ECR URI, and EC2 host outputs
├── src/
│   ├── app/api/                         # Server-side Next.js API routes & /api/health
│   ├── app/dashboard/                   # 8 BI dashboard views
│   ├── lib/shopify/                     # Rate-limited Shopify Admin GraphQL client
│   └── lib/__tests__/                   # Vitest automated test suite
├── Dockerfile                           # Multi-stage non-root Alpine production image
├── .dockerignore
├── next.config.ts                       # Configured with output: "standalone"
└── vitest.config.ts
```

---

## Architecture & Operations Documentation
- **Executive Architecture Brief (PDF):** [docs/Ryders_Arena_CICD_Architecture.pdf](docs/Ryders_Arena_CICD_Architecture.pdf)
- **AWS Infrastructure & Deployment Runbook:** [docs/AWS_CICD_SETUP.md](docs/AWS_CICD_SETUP.md) — Covers Amazon ECR provisioning, EC2 compute setup, passwordless IAM OIDC federation, and runtime environment configuration.
