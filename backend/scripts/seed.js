/**
 * Seeds 6 realistic university courses, lessons, and quizzes into DynamoDB.
 * Usage: COURSES_TABLE=lumina-courses-prod AWS_REGION=eu-north-1 npm run seed
 */
const { PutCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient } = require('../src/lib/aws');

const COURSES_TABLE = process.env.COURSES_TABLE || 'lumina-courses-prod';

const sampleCourses = [
  {
    courseId: 'cloud-foundations',
    title: 'AWS Cloud Architecture & Serverless',
    subtitle: 'Design scalable cloud applications with Lambda, API Gateway, DynamoDB, S3, and CloudWatch.',
    category: 'Cloud Computing',
    partner: 'Egyptian Chinese University',
    instructor: 'Dr. Cherry Aly',
    rating: 4.9,
    learnersCount: '14.2k',
    level: 'Beginner',
    estimatedMinutes: 24,
    thumbnail: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=900&q=80',
    lessons: [
      {
        lessonId: 'cf-1',
        title: 'AWS Cloud & Serverless Fundamentals',
        durationMin: 8,
        summary: 'Understand IaaS, PaaS, and FaaS models and how AWS Lambda scales automatically under load.',
        s3Key: 'videos/cloud-foundations-1.mp4',
        fallbackVideoUrl: 'https://www.youtube.com/embed/ulprqHHWlng',
      },
      {
        lessonId: 'cf-2',
        title: 'Object Storage, CDNs & Global Delivery',
        durationMin: 8,
        summary: 'Store encrypted media in Amazon S3 and deliver low-latency video streams globally.',
        s3Key: 'videos/cloud-foundations-2.mp4',
        fallbackVideoUrl: 'https://www.youtube.com/embed/77lMCiiMilo',
      },
      {
        lessonId: 'cf-3',
        title: 'IAM Least-Privilege & Cloud Monitoring',
        durationMin: 8,
        summary: 'Secure cloud resources with IAM roles, Cognito authentication, and CloudWatch alarms.',
        s3Key: 'videos/cloud-foundations-3.mp4',
        fallbackVideoUrl: 'https://www.youtube.com/embed/iF9fs8f4-lM',
      },
    ],
    quiz: {
      passingScore: 70,
      questions: [
        {
          id: 'q1',
          prompt: 'Which AWS service delivers private S3 videos from edge locations close to learners?',
          options: ['Amazon CloudFront', 'Amazon SNS', 'AWS Budgets', 'Amazon DynamoDB'],
          correctIndex: 0,
          praise: 'Exactly! CloudFront caches media at edge locations worldwide.',
          hint: 'Revisit Lesson 2 on global edge caching.',
        },
        {
          id: 'q2',
          prompt: 'Where should API keys or credentials be stored in a cloud project?',
          options: [
            'Hardcoded in frontend JavaScript',
            'Committed to a public GitHub repository',
            'AWS Secrets Manager / SSM Parameter Store or CI/CD Secrets',
            'Inside an HTML comment',
          ],
          correctIndex: 2,
          praise: 'Great security instinct — never commit secrets to Git.',
          hint: 'Review Lesson 3 on cloud security best practices.',
        },
        {
          id: 'q3',
          prompt: 'Why does AWS Lambda satisfy automatic scalability?',
          options: [
            'It requires manually launching virtual machines',
            'It scales concurrent executions automatically with demand',
            'It only handles one user at a time',
            'It disables encryption',
          ],
          correctIndex: 1,
          praise: 'Spot on! Lambda scales automatically as traffic rises.',
          hint: 'Check Lesson 1 on serverless concurrency.',
        },
      ],
    },
  },
  {
    courseId: 'cybersecurity-essentials',
    title: 'Cybersecurity & Cloud IAM Essentials',
    subtitle: 'Master authentication, encryption in transit and at rest, and zero-trust access control.',
    category: 'Cybersecurity',
    partner: 'ECU Security Lab',
    instructor: 'Prof. Kareem Hassan',
    rating: 4.8,
    learnersCount: '9.6k',
    level: 'Intermediate',
    estimatedMinutes: 20,
    thumbnail: 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=900&q=80',
    lessons: [
      {
        lessonId: 'sec-1',
        title: 'Authentication, JWTs & Amazon Cognito',
        durationMin: 10,
        summary: 'How modern web apps authenticate users securely without managing raw password hashes.',
        s3Key: 'videos/sec-1.mp4',
        fallbackVideoUrl: 'https://www.youtube.com/embed/7Q17ubqLfaM',
      },
      {
        lessonId: 'sec-2',
        title: 'Encryption at Rest & TLS in Transit',
        durationMin: 10,
        summary: 'Protect sensitive user data using AES-256 server-side encryption and HTTPS.',
        s3Key: 'videos/sec-2.mp4',
        fallbackVideoUrl: 'https://www.youtube.com/embed/j9QmMEWmcfo',
      },
    ],
    quiz: {
      passingScore: 70,
      questions: [
        {
          id: 's1',
          prompt: 'What does the principle of least privilege mean in IAM?',
          options: [
            'Give every service full AdministratorAccess',
            'Grant only the minimum permissions needed to perform a task',
            'Disable authentication for internal APIs',
            'Share one root password across the team',
          ],
          correctIndex: 1,
          praise: 'Correct! Least privilege minimizes blast radius.',
          hint: 'Think about restricting each Lambda role to only the tables/buckets it uses.',
        },
        {
          id: 's2',
          prompt: 'Which encryption standard protects S3 buckets and DynamoDB tables at rest?',
          options: ['Plaintext UTF-8', 'AES-256 Server-Side Encryption', 'Base64 encoding', 'ROT13'],
          correctIndex: 1,
          praise: 'Yes! AES-256 encrypts stored data at rest.',
          hint: 'Review Lesson 2 on encryption at rest.',
        },
      ],
    },
  },
  {
    courseId: 'fullstack-react-node',
    title: 'Full-Stack React & Node.js Engineering',
    subtitle: 'Build fast single-page applications and REST APIs ready for cloud deployment.',
    category: 'Web Development',
    partner: 'ECU Engineering',
    instructor: 'Eng. Omar Tarek',
    rating: 4.9,
    learnersCount: '18.4k',
    level: 'Intermediate',
    estimatedMinutes: 22,
    thumbnail: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=900&q=80',
    lessons: [
      {
        lessonId: 'fs-1',
        title: 'Modern React Architecture with Vite',
        durationMin: 11,
        summary: 'Structure components, state, and API services for snappy cloud-hosted frontends.',
        s3Key: 'videos/fs-1.mp4',
        fallbackVideoUrl: 'https://www.youtube.com/embed/Tn6-PIqc4UM',
      },
      {
        lessonId: 'fs-2',
        title: 'Building Clean Node.js Serverless APIs',
        durationMin: 11,
        summary: 'Design RESTful endpoints with CORS, validation, and structured JSON responses.',
        s3Key: 'videos/fs-2.mp4',
        fallbackVideoUrl: 'https://www.youtube.com/embed/Oe421EPjeBE',
      },
    ],
    quiz: {
      passingScore: 70,
      questions: [
        {
          id: 'f1',
          prompt: 'Why is Vite popular for React SPAs deployed to S3?',
          options: [
            'It compiles into fast, lightweight static bundles',
            'It requires a dedicated SQL database to build',
            'It only runs on Windows XP',
            'It removes CSS from the project',
          ],
          correctIndex: 0,
          praise: 'Exactly — Vite produces optimized static assets ideal for S3 hosting.',
          hint: 'Review Lesson 1 on static frontend builds.',
        },
      ],
    },
  },
  {
    courseId: 'applied-ml-ai',
    title: 'Applied Machine Learning & AI Foundations',
    subtitle: 'From supervised models to deploying AI services in production cloud pipelines.',
    category: 'AI & Data',
    partner: 'ECU AI Research',
    instructor: 'Dr. Salma Nabil',
    rating: 4.8,
    learnersCount: '11.9k',
    level: 'Beginner',
    estimatedMinutes: 20,
    thumbnail: 'https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=900&q=80',
    lessons: [
      {
        lessonId: 'ai-1',
        title: 'How Neural Networks Learn from Data',
        durationMin: 10,
        summary: 'Build intuition for weights, gradients, and evaluation metrics without heavy math.',
        s3Key: 'videos/ai-1.mp4',
        fallbackVideoUrl: 'https://www.youtube.com/embed/aircAruvnKk',
      },
      {
        lessonId: 'ai-2',
        title: 'Serving ML Models with Cloud APIs',
        durationMin: 10,
        summary: 'Connect managed AI endpoints to web applications safely and cost-effectively.',
        s3Key: 'videos/ai-2.mp4',
        fallbackVideoUrl: 'https://www.youtube.com/embed/ad79nYk2keg',
      },
    ],
    quiz: {
      passingScore: 70,
      questions: [
        {
          id: 'a1',
          prompt: 'What is the main purpose of a test dataset in machine learning?',
          options: [
            'To evaluate how well a trained model generalizes to unseen data',
            'To replace the training dataset completely',
            'To slow down inference',
            'To delete missing values',
          ],
          correctIndex: 0,
          praise: 'Spot on! Unseen test data measures true generalization.',
          hint: 'Revisit Lesson 1 on model evaluation.',
        },
      ],
    },
  },
  {
    courseId: 'devops-cicd',
    title: 'DevOps, Docker & CI/CD Pipelines',
    subtitle: 'Automate infrastructure with AWS SAM, Terraform, and GitHub Actions workflows.',
    category: 'Cloud Computing',
    partner: 'ECU Cloud Lab',
    instructor: 'Eng. Youssef Sherif',
    rating: 4.9,
    learnersCount: '8.3k',
    level: 'Intermediate',
    estimatedMinutes: 18,
    thumbnail: 'https://images.unsplash.com/photo-1618401471353-b98afee0b2eb?auto=format&fit=crop&w=900&q=80',
    lessons: [
      {
        lessonId: 'dev-1',
        title: 'Infrastructure as Code with SAM & CloudFormation',
        durationMin: 9,
        summary: 'Define every cloud resource reproducibly in YAML instead of clicking manually.',
        s3Key: 'videos/dev-1.mp4',
        fallbackVideoUrl: 'https://www.youtube.com/embed/POPP2ota-8I',
      },
      {
        lessonId: 'dev-2',
        title: 'Automated Deployments with GitHub Actions',
        durationMin: 9,
        summary: 'Trigger builds, tests, and cloud sync automatically on every git push.',
        s3Key: 'videos/dev-2.mp4',
        fallbackVideoUrl: 'https://www.youtube.com/embed/R8_veQiYBjI',
      },
    ],
    quiz: {
      passingScore: 70,
      questions: [
        {
          id: 'd1',
          prompt: 'What is the biggest benefit of Infrastructure as Code (IaC)?',
          options: [
            'Repeatable, version-controlled cloud environments without manual drift',
            'Eliminating the need for version control',
            'Running code without an internet connection',
            'Turning off monitoring dashboards',
          ],
          correctIndex: 0,
          praise: 'Exactly! IaC makes deployments reproducible and auditable.',
          hint: 'Review Lesson 1 on IaC benefits.',
        },
      ],
    },
  },
  {
    courseId: 'human-centered-ui',
    title: 'Human-Centered UI/UX Design Systems',
    subtitle: 'Craft clean layouts, accessible typography, and engaging digital learning products.',
    category: 'UI/UX Design',
    partner: 'ECU Design Studio',
    instructor: 'Nourhan Adel',
    rating: 4.9,
    learnersCount: '12.7k',
    level: 'Beginner',
    estimatedMinutes: 16,
    thumbnail: 'https://images.unsplash.com/photo-1561070791-2526d30994b5?auto=format&fit=crop&w=900&q=80',
    lessons: [
      {
        lessonId: 'ui-1',
        title: 'Visual Hierarchy & Design Systems',
        durationMin: 8,
        summary: 'Use spacing, contrast, and typography to guide learner focus effortlessly.',
        s3Key: 'videos/human-ui-1.mp4',
        fallbackVideoUrl: 'https://www.youtube.com/embed/c9Wg6Cb_YlU',
      },
      {
        lessonId: 'ui-2',
        title: 'Microcopy & Motivating Feedback Loops',
        durationMin: 8,
        summary: 'Replace robotic alerts with clear, encouraging feedback that keeps learners engaged.',
        s3Key: 'videos/human-ui-2.mp4',
        fallbackVideoUrl: 'https://www.youtube.com/embed/_Hp_dI0DzY4',
      },
    ],
    quiz: {
      passingScore: 70,
      questions: [
        {
          id: 'u1',
          prompt: 'Which message is the best example of humanized quiz feedback?',
          options: [
            'ERR_QUIZ_FAIL_400',
            'Wrong answer.',
            'Close! Revisit Lesson 1 and give it another try.',
            'Invalid submission detected.',
          ],
          correctIndex: 2,
          praise: 'Yes! Kind, actionable feedback encourages learners to retry.',
          hint: 'Think about which message helps the learner know what to do next.',
        },
        {
          id: 'u2',
          prompt: 'How should course progress be communicated to feel motivating?',
          options: [
            'Raw database IDs',
            'Clear lessons completed + percentage progress bar',
            'Hidden until the end',
            'Flashing red banners',
          ],
          correctIndex: 1,
          praise: 'Exactly — clear progress makes the finish line feel reachable.',
          hint: 'Review Lesson 1 on reducing learner cognitive load.',
        },
      ],
    },
  },
];

async function run() {
  for (const course of sampleCourses) {
    await docClient.send(
      new PutCommand({
        TableName: COURSES_TABLE,
        Item: course,
      })
    );
    console.log(`Seeded course: ${course.courseId}`);
  }
  console.log('Done seeding DynamoDB with 6 courses!');
}

run().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
