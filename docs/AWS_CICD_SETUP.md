# AWS + GitHub Actions CI/CD Setup & Zero-Cost Teardown Guide

## Architecture
1. **CI (Every Push & PR):** Gitleaks Secret Scan + `npm audit` + ESLint + TypeScript (`tsc --noEmit`) + Vitest + `next build` + PR Docker build check.
2. **CD (`main` branch when `AWS_DEPLOY_ENABLED == 'true'`):** Passwordless AWS IAM OIDC -> Build & Push Docker image to **Amazon ECR** -> Deploy container to **AWS EC2 (Free Tier)** -> Live `/api/health` smoke test.

---

## Step 1: Create Amazon ECR Repository (ap-south-1)
```bash
aws ecr create-repository --repository-name ryders-arena-dashboard --region ap-south-1
```

## Step 2: Launch EC2 Free Tier Instance (`t2.micro` / `t3.micro`, Ubuntu 24.04)
- **Security Group Inbound Rules:**
  - `SSH (22)` from your IP / GitHub runner
  - `Custom TCP (3000)` from `0.0.0.0/0` (for dashboard + `/api/health` smoke check)
- **IAM Instance Profile:** Attach `AmazonEC2ContainerRegistryReadOnly` so EC2 can run `aws ecr get-login-password` + `docker pull` without static keys.
- **Bootstrap EC2 (run once via SSH):**
```bash
sudo apt-get update && sudo apt-get install -y docker.io awscli
sudo systemctl enable --now docker
sudo usermod -aG docker ubuntu
# Create runtime env file (keep DATA_SOURCE=mock or add Shopify keys)
cat << 'EOF' > /home/ubuntu/.env.ryders-dashboard
DATA_SOURCE=mock
DASHBOARD_AUTH_ENABLED=false
EOF
```

## Step 3: Create GitHub OIDC Role in AWS IAM
1. IAM -> Identity providers -> Add provider -> **OpenID Connect**:
   - Provider URL: `https://token.actions.githubusercontent.com`
   - Audience: `sts.amazonaws.com`
2. Create IAM Role (Web Identity -> `token.actions.githubusercontent.com`, GitHub org `pk-digital-agency`, repo `ryders-arena-dashboard`) with `AmazonEC2ContainerRegistryPowerUser` permission.
3. Copy the Role ARN (`arn:aws:iam::<ACCOUNT_ID>:role/<ROLE_NAME>`).

## Step 4: Add GitHub Repository Variables & Secrets
In GitHub Repo -> **Settings -> Secrets and variables -> Actions**:
- **Variables:**
  - `AWS_DEPLOY_ENABLED` = `true`
  - `AWS_REGION` = `ap-south-1`
- **Secrets:**
  - `AWS_ROLE_ARN` = `<your IAM OIDC Role ARN>`
  - `EC2_HOST` = `<EC2 Public IPv4>`
  - `EC2_USER` = `ubuntu`
  - `EC2_SSH_KEY` = `<contents of your .pem private key>`

---

## Step 5: Teardown All AWS Resources (₹0 Ongoing Bill)
After recording your portfolio demo video & screenshots:
1. Set GitHub Variable `AWS_DEPLOY_ENABLED` = `false` (keeps CI Green without deploying).
2. Terminate the **EC2 Instance** in AWS Console (or `aws ec2 terminate-instances --instance-ids <ID>`).
3. Delete the **ECR Repository**:
```bash
aws ecr delete-repository --repository-name ryders-arena-dashboard --force --region ap-south-1
```
4. Delete the **IAM OIDC Role** (and unused Security Group / Key Pair if desired).
