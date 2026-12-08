# Lumina Learn — E-Learning Platform on AWS

**Course:** Cloud Computing (SET 472) — Egyptian Chinese University  
**Topic:** E-Learning Platform (Video Streaming via CDN, Quizzes, Progress Tracking, and Certificates)

## Overview
Lumina Learn is a serverless e-learning web application deployed on Amazon Web Services (AWS). Students can sign in, stream course videos through Amazon CloudFront, take auto-graded quizzes, track their progress across lessons, and download PDF completion certificates.

## Architecture & AWS Services
- **Frontend Hosting:** Amazon S3 (private bucket, AES-256 encryption) + Amazon CloudFront (HTTPS with Origin Access Control)
- **Video Streaming CDN:** Amazon S3 media bucket + Amazon CloudFront
- **Backend API:** Amazon API Gateway (HTTP API) + AWS Lambda (Node.js 20)
- **Database:** Amazon DynamoDB (`Courses`, `Progress`, `Certificates` tables with encryption at rest)
- **Authentication & Security:** Amazon Cognito User Pool (JWT Authorizer, `Students` and `Instructors` groups) + least-privilege IAM roles per Lambda function
- **Monitoring & Alerts:** Amazon CloudWatch Dashboard, CloudWatch Alarms, Amazon SNS email notifications, and an AWS Monthly Budget alert
- **Automation:** AWS SAM (`infra/template.yaml`) and GitHub Actions (`.github/workflows/deploy.yml`)

## Repository Structure
```text
├── frontend/               # React + Vite web application
├── backend/                # Node.js 20 Lambda handlers and DynamoDB seed script
├── infra/                  # AWS SAM (CloudFormation) infrastructure template
├── load-test/              # k6 load testing script
└── .github/workflows/      # GitHub Actions CI/CD workflow
```

## Deployment

### Prerequisites
- Node.js 20+
- AWS CLI and AWS SAM CLI
- An AWS account with an IAM user configured for deployment

### 1. Deploy via GitHub Actions (CI/CD)
Add the following repository secrets under **Settings → Secrets and variables → Actions**:
- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`
- `ALERT_EMAIL`

Pushing to `main` automatically builds and deploys the AWS SAM stack, builds the React frontend with the generated stack outputs, syncs the build to S3, and invalidates the CloudFront cache.

### 2. Deploy Manually with AWS SAM
```bash
aws configure

cd backend
npm install --omit=dev

cd ../infra
sam build --template-file template.yaml
sam deploy --guided
```

Seed the DynamoDB `Courses` table:
```bash
cd ../backend
COURSES_TABLE=lumina-courses-prod AWS_REGION=eu-central-1 npm run seed
```

Build and upload the frontend:
```bash
cd ../frontend
cp .env.example .env
# Populate VITE_API_URL, VITE_COGNITO_CLIENT_ID, and VITE_MEDIA_CDN_URL from stack outputs
npm install
npm run build
aws s3 sync dist s3://<FrontendBucketName> --delete
aws cloudfront create-invalidation --distribution-id <FrontendDistributionId> --paths "/*"
```

## Load Testing
Run the k6 load test against the deployed API Gateway endpoint:
```bash
k6 run -e API_URL=https://<ApiEndpoint> load-test/load_test.js
```
Metrics and alerts can be observed in the CloudWatch dashboard (`Lumina-ELearning-Dashboard-prod`).

## Teardown
To remove all AWS resources after evaluation:
```bash
aws s3 rm s3://<FrontendBucketName> --recursive
aws s3 rm s3://<MediaBucketName> --recursive
sam delete --stack-name lumina-elearning-prod
```
