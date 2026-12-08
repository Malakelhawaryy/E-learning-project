# Lumina Learn — Cloud-Native E-Learning Platform (SET 472, Idea 12)

A humanized, serverless e-learning platform built on **AWS** featuring **CloudFront CDN video streaming**, **quizzes with encouraging feedback**, **progress tracking**, and **automated PDF certificates**.

## AWS Architecture Overview
| Requirement | AWS Service | Implementation |
| :--- | :--- | :--- |
| **Live Deployment (Frontend)** | **Amazon S3 + CloudFront** | Private S3 bucket (AES-256) served globally over HTTPS via CloudFront OAC |
| **Video Streaming CDN** | **Amazon S3 + CloudFront** | Private Media bucket (`videos/*`) delivered via CloudFront CDN |
| **Backend Compute (FaaS)** | **API Gateway + AWS Lambda** | Node.js 20 serverless API (`courses`, `videos`, `progress`, `quizzes`, `certificates`) |
| **Managed Database** | **Amazon DynamoDB** | On-demand tables (`Courses`, `Progress`, `Certificates`) with encryption at rest |
| **Security & Auth** | **Amazon Cognito + IAM** | Cognito User Pool JWT Authorizer + least-privilege IAM policy per Lambda |
| **Monitoring & Alerts** | **CloudWatch + SNS + Budgets** | Custom CloudWatch Dashboard, High-Traffic & Error Alarms → SNS email, `$5` monthly AWS Budget |
| **Automation** | **AWS SAM + GitHub Actions** | Full Infrastructure as Code (`infra/template.yaml`) + CI/CD (`.github/workflows/deploy.yml`) |

---

## Project Structure
```text
├── frontend/                  # Humanized React + Vite SPA
├── backend/                   # Node.js 20 AWS Lambda handlers + DynamoDB seed script
├── infra/                     # AWS SAM (CloudFormation) IaC template
├── load-test/                 # k6 load test script for scalability proof
└── .github/workflows/         # GitHub Actions CI/CD pipeline
```

---

## Deployment Guide

### Option 1: Automated Deployment via GitHub Actions (Recommended — No Local AWS CLI Needed)
1. Create a **least-privilege IAM user** in AWS Console (or use your student IAM credentials) and generate an Access Key.
2. Push this folder to a **GitHub repository**.
3. In GitHub → **Settings → Secrets and variables → Actions**, add:
   - `AWS_ACCESS_KEY_ID`
   - `AWS_SECRET_ACCESS_KEY`
   - `ALERT_EMAIL` (your email for CloudWatch + Budget alerts)
4. Push to `main` (or trigger **Deploy Lumina E-Learning to AWS** in the **Actions** tab).
5. Confirm the **SNS subscription email** AWS sends you so alerts work during the demo.

### Option 2: Manual Deployment from Your Computer
Install [Node.js 20](https://nodejs.org/), [AWS CLI](https://aws.amazon.com/cli/), and [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html), then run:

```powershell
# 1. Authenticate locally (never commit keys to Git)
aws configure

# 2. Install backend packages & deploy AWS stack
cd backend
npm install --omit=dev
cd ..\infra
sam build --template-file template.yaml
sam deploy --guided

# 3. Seed DynamoDB with sample courses & quizzes
cd ..\backend
$env:COURSES_TABLE="lumina-courses-prod"
$env:AWS_REGION="eu-central-1"
npm run seed

# 4. Upload sample MP4 videos to the Media S3 bucket (optional; fallback streams work automatically)
aws s3 cp your-video.mp4 s3://<MediaBucketName>/videos/cloud-foundations-1.mp4

# 5. Build & upload the frontend to S3 + invalidate CloudFront
cd ..\frontend
copy .env.example .env   # Fill in ApiEndpoint, CognitoClientId, MediaCdnUrl from sam deploy outputs
npm install
npm run build
aws s3 sync dist s3://<FrontendBucketName> --delete
aws cloudfront create-invalidation --distribution-id <FrontendDistributionId> --paths "/*"
```

---

## Proving Scalability (Load Test for Report & Live Demo)
Install [k6](https://k6.io/) and run:
```powershell
k6 run -e API_URL=https://<ApiEndpoint> load-test/load_test.js
```
Open **Amazon CloudWatch → Dashboards → `Lumina-ELearning-Dashboard-prod`** to capture screenshots of:
- API Gateway request spike
- Lambda automatic concurrency scaling
- `lumina-high-api-requests-prod` alarm entering `ALARM` state and emailing you via SNS

---

## Clean Up After Grading (Rule 5)
Empty the two S3 buckets first, then delete the CloudFormation stack:
```powershell
aws s3 rm s3://<FrontendBucketName> --recursive
aws s3 rm s3://<MediaBucketName> --recursive
sam delete --stack-name lumina-elearning-prod
```
