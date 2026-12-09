# E-Learning Platform on AWS

**Course:** Cloud Computing (SET 472) — Egyptian Chinese University  
**Topic:** E-Learning Platform (Topic #12)  
**Region:** Europe (Stockholm) `eu-north-1`

## Overview
A serverless E-Learning web application deployed on Amazon Web Services (AWS). Students can sign up with email verification, browse and search courses by category, watch video lectures, take graded quizzes, track their progress, and download PDF completion certificates. Instructors can publish new courses, upload `.mp4` videos directly to private Amazon S3 storage, and remove courses they created.

## Architecture & AWS Services
- **Frontend Hosting:** Amazon S3 Static Website Hosting (React + Vite SPA, AES-256 encryption at rest)
- **Private Media & Certificates:** Amazon S3 private bucket (`MediaBucket`, AES-256 encryption, public access blocked) accessed via short-lived HTTPS presigned URLs
- **Backend API & Compute:** Amazon API Gateway (HTTP API with JWT Authorizer) + 6 AWS Lambda functions (Node.js 20):
  - `courses.js` — `GET /courses`, `GET /courses/{courseId}`
  - `videos.js` — `GET /courses/{courseId}/lessons/{lessonId}/video`
  - `progress.js` — `GET /progress`, `POST /progress/{courseId}`
  - `quizzes.js` — `POST /courses/{courseId}/quiz`
  - `certificates.js` — `POST /courses/{courseId}/certificate`, `GET /certificates`
  - `instructor.js` — `POST /courses`, `DELETE /courses/{courseId}` (owner-only), `POST /instructor/upload-url`
- **Database:** Amazon DynamoDB (`Courses`, `Progress`, `Certificates` tables, `PAY_PER_REQUEST`, encryption at rest)
- **Authentication & Security:** Amazon Cognito User Pool (6-digit email verification, JWT auth) + least-privilege IAM roles per Lambda function
- **Monitoring & Alerts:** Amazon CloudWatch Dashboard (`Lumina-ELearning-Dashboard-prod`), CloudWatch Alarms (`lumina-high-api-requests-prod`, `lumina-lambda-errors-prod`), and Amazon SNS email notifications
- **Automation:** AWS SAM (`infra/template.yaml`) and GitHub Actions CI/CD (`.github/workflows/deploy.yml`)

## Repository Structure
```text
├── frontend/                  # React + Vite web application
├── backend/                   # Node.js 20 Lambda handlers and DynamoDB seed script (9 courses)
├── infra/                     # AWS SAM (CloudFormation) template and config
├── load-test/                 # k6 load testing script
└── .github/workflows/         # GitHub Actions CI/CD deployment pipeline
```

## Deployment

### 1. Automated Deployment (GitHub Actions)
Add the following repository secrets under **Settings → Secrets and variables → Actions**:
- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`
- `ALERT_EMAIL`

Pushing to `main` builds and deploys the AWS SAM stack in `eu-north-1`, seeds the 9 courses into DynamoDB, builds the React frontend with the stack outputs, syncs the build to S3, and prints the live public URL.

### 2. Manual Deployment (AWS SAM CLI)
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
COURSES_TABLE=lumina-courses-prod AWS_REGION=eu-north-1 npm run seed
```

Build and upload the frontend:
```bash
cd ../frontend
cp .env.example .env
# Populate VITE_API_URL, VITE_AWS_REGION, and VITE_COGNITO_CLIENT_ID from CloudFormation Outputs
npm install
npm run build
aws s3 sync dist s3://<FrontendBucketName> --delete
```

## Load Testing
Run 250 concurrent requests against `GET /courses` from Windows PowerShell:
```powershell
Add-Type -AssemblyName System.Net.Http
$client = New-Object System.Net.Http.HttpClient
$url = "https://<ApiEndpoint>/courses"
$tasks = 1..250 | ForEach-Object { $client.GetAsync($url) }
[System.Threading.Tasks.Task]::WaitAll($tasks)
($tasks | Where-Object { $_.Result.IsSuccessStatusCode }).Count
```

Or run the k6 script:
```bash
k6 run -e API_URL=https://<ApiEndpoint> load-test/load_test.js
```

Metrics and alarm transitions can be viewed in Amazon CloudWatch (`Lumina-ELearning-Dashboard-prod`).

## Teardown
To remove all AWS resources after evaluation:
```bash
aws s3 rm s3://<FrontendBucketName> --recursive
aws s3 rm s3://<MediaBucketName> --recursive
sam delete --stack-name lumina-elearning-prod --region eu-north-1
```
