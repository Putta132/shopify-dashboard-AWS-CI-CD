# Ryders Arena — Shopify BI Dashboard & AWS CI/CD Pipeline

[![Next.js](https://img.shields.io/badge/Next.js-16.4-black?logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Docker](https://img.shields.io/badge/Docker-Multi--Stage%20Alpine-2496ED?logo=docker)](https://www.docker.com/)
[![GitHub Actions](https://img.shields.io/badge/CI%2FCD-GitHub%20Actions-2088FF?logo=github-actions)](https://github.com/features/actions)
[![AWS](https://img.shields.io/badge/AWS-ECR%20%2B%20EC2%20%2B%20IAM%20OIDC-FF9900?logo=amazon-aws)](https://aws.amazon.com/)

A production-grade **Business Intelligence & Shopify Analytics Dashboard** for **Ryders Arena** (`rydersarena.in`), paired with an automated **DevSecOps CI/CD Pipeline** using **GitHub Actions, Gitleaks, Vitest, Multi-Stage Docker, Passwordless AWS IAM OIDC, Amazon ECR, and AWS EC2**.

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

## Key Engineering & DevSecOps Highlights

- **Zero Static AWS Keys (IAM OIDC):** GitHub Actions authenticates to AWS using short-lived OpenID Connect tokens (`aws-actions/configure-aws-credentials@v4`), eliminating long-lived `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` secrets.
- **Shift-Left Security Gate:** Every commit and PR is scanned with **Gitleaks** (blocks leaked Shopify/AWS credentials) and `npm audit --omit=dev --audit-level=high`.
- **Automated Quality & Testing:** Runs **ESLint**, **TypeScript (`tsc --noEmit`)**, **Vitest** unit tests (INR currency helpers, Shopify config validation, `/api/health` route), and **Next.js `standalone` build** before any deployment.
- **Hardened Multi-Stage Docker Image:** Uses `node:22-alpine` with `output: "standalone"`, a non-root `nextjs` user (UID `1001`), and a built-in container `HEALTHCHECK` polling `/api/health`.
- **Post-Deploy Verification:** Automatically probes `http://<EC2_HOST>:3000/api/health` and verifies `"status":"ok"` after container startup.

---

## Dashboard Features
- **8 Full Analytics Modules:** Overview, Sales Analytics, Product Analytics, Inventory Management, Orders, Customer Analytics, CSV Reports, and Settings.
- **Server-Side Shopify Admin GraphQL API:** Clean switch between deterministic `MockDataProvider` (`DATA_SOURCE=mock`) and live `ShopifyAdminClient` (`DATA_SOURCE=shopify`) via environment variables.
- **Large Catalog & Indian Context:** Server-side pagination/filtering across 4,000+ SKUs, Indian Rupee (`₹` / `en-IN`) formatting (`Cr`, `L`, `K`), and PII-safe read-only analytics.

---

## Tech Stack
- **Frontend & API:** Next.js 16.4 (App Router, Turbopack), React 19, TypeScript 5, Tailwind CSS 4, Recharts, Lucide Icons
- **Testing & Linting:** Vitest 3, ESLint 9, `tsc --noEmit`
- **Containerization:** Docker (Multi-stage Alpine, non-root runtime)
- **CI/CD & Security:** GitHub Actions, Gitleaks, `npm audit`, Docker Buildx cache
- **Cloud Infrastructure:** AWS IAM OIDC, Amazon ECR, AWS EC2 (Ubuntu + Docker), Vercel (alternate zero-cost preview)

---

## Running Locally & Testing

```bash
# 1. Configure environment
cp .env.example .env.local

# 2. Install dependencies
npm ci

# 3. Run quality checks & unit tests
npm run lint
npm run typecheck
npm test

# 4. Run development server
npm run dev
```

### Run via Docker Locally
```bash
docker build -t ryders-arena-dashboard:local .
docker run -d -p 3000:3000 --name ryders-dashboard ryders-arena-dashboard:local
curl http://localhost:3000/api/health
```

---

## AWS Infrastructure & Deployment Guide
Step-by-step instructions for provisioning **Amazon ECR, AWS EC2, and IAM OIDC** along with environment configuration and resource cleanup are documented in [docs/AWS_CICD_SETUP.md](docs/AWS_CICD_SETUP.md).
