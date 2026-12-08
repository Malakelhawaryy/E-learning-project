/**
 * Seeds 6 university courses, lessons, and quizzes into DynamoDB.
 * Usage: COURSES_TABLE=lumina-courses-prod AWS_REGION=eu-north-1 npm run seed
 */
const { PutCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient } = require('../src/lib/aws');

const COURSES_TABLE = process.env.COURSES_TABLE || 'lumina-courses-prod';

const sampleCourses = [
  {
    courseId: 'cloud-foundations',
    title: 'CS50 Cloud Architecture & Serverless Systems',
    subtitle: 'Design scalable cloud applications with Lambda, API Gateway, DynamoDB, S3, and CloudWatch.',
    category: 'Cloud Computing',
    partner: 'Harvard University',
    instructor: 'Prof. David J. Malan',
    rating: 4.9,
    learnersCount: '42.8k',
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
          praise: 'Correct! CloudFront caches media at edge locations worldwide.',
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
          praise: 'Correct — never commit secrets to Git.',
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
    title: 'Cybersecurity & Zero-Trust Cloud Defense',
    subtitle: 'Master authentication, encryption in transit and at rest, and least-privilege access control.',
    category: 'Cybersecurity',
    partner: 'University of Oxford',
    instructor: 'Prof. Eleanor Vance',
    rating: 4.9,
    learnersCount: '29.4k',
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
          praise: 'Correct! AES-256 encrypts stored data at rest.',
          hint: 'Review Lesson 2 on encryption at rest.',
        },
      ],
    },
  },
  {
    courseId: 'fullstack-react-node',
    title: 'Full-Stack Web Engineering & Distributed APIs',
    subtitle: 'Build fast single-page applications and REST APIs ready for cloud deployment.',
    category: 'Web Development',
    partner: 'MIT',
    instructor: 'Prof. Marcus Chen',
    rating: 4.9,
    learnersCount: '38.1k',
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
            'It only runs on legacy servers',
            'It removes CSS from the project',
          ],
          correctIndex: 0,
          praise: 'Correct — Vite produces optimized static assets ideal for S3 hosting.',
          hint: 'Review Lesson 1 on static frontend builds.',
        },
      ],
    },
  },
  {
    courseId: 'applied-ml-ai',
    title: 'Applied Machine Learning & Neural Systems',
    subtitle: 'From supervised models to deploying AI services in production cloud pipelines.',
    category: 'AI & Data',
    partner: 'Stanford University',
    instructor: 'Dr. Clara Sterling',
    rating: 4.9,
    learnersCount: '51.2k',
    level: 'Beginner',
    estimatedMinutes: 20,
    thumbnail: 'https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=900&q=80',
    lessons: [
      {
        lessonId: 'ai-1',
        title: 'How Neural Networks Learn from Data',
        durationMin: 10,
        summary: 'Build intuition for weights, gradients, and evaluation metrics.',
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
          praise: 'Correct! Unseen test data measures true generalization.',
          hint: 'Revisit Lesson 1 on model evaluation.',
        },
      ],
    },
  },
  {
    courseId: 'devops-cicd',
    title: 'DevOps, Containers & Automated CI/CD',
    subtitle: 'Automate infrastructure with AWS SAM, Terraform, and GitHub Actions workflows.',
    category: 'Cloud Computing',
    partner: 'University of Cambridge',
    instructor: 'Dr. Arthur Pendelton',
    rating: 4.8,
    learnersCount: '22.5k',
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
          praise: 'Correct! IaC makes deployments reproducible and auditable.',
          hint: 'Review Lesson 1 on IaC benefits.',
        },
      ],
    },
  },
  {
    courseId: 'human-centered-ui',
    title: 'Human-Centered Interaction & Design Systems',
    subtitle: 'Craft clean layouts, accessible typography, and engaging digital learning products.',
    category: 'UI/UX Design',
    partner: 'Yale University',
    instructor: 'Prof. Sophia Laurent',
    rating: 4.9,
    learnersCount: '31.0k',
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
        summary: 'Replace robotic alerts with clear, actionable feedback that keeps learners engaged.',
        s3Key: 'videos/human-ui-2.mp4',
        fallbackVideoUrl: 'https://www.youtube.com/embed/_Hp_dI0DzY4',
      },
    ],
    quiz: {
      passingScore: 70,
      questions: [
        {
          id: 'u1',
          prompt: 'Which message is the best example of clear quiz feedback?',
          options: [
            'ERR_QUIZ_FAIL_400',
            'Wrong answer.',
            'Close! Revisit Lesson 1 and give it another try.',
            'Invalid submission detected.',
          ],
          correctIndex: 2,
          praise: 'Correct! Actionable feedback encourages learners to retry.',
          hint: 'Think about which message helps the learner know what to do next.',
        },
      ],
    },
  },
  {
    courseId: 'distributed-systems-princeton',
    title: 'Distributed Systems & High Availability',
    subtitle: 'Design fault-tolerant microservices, consensus protocols, and resilient cloud backends.',
    category: 'Cloud Computing',
    partner: 'Princeton University',
    instructor: 'Prof. Robert Hale',
    rating: 4.9,
    learnersCount: '19.8k',
    level: 'Advanced',
    estimatedMinutes: 22,
    thumbnail: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=900&q=80',
    lessons: [
      {
        lessonId: 'pr-1',
        title: 'Replication, Partitioning & CAP Theorem',
        durationMin: 11,
        summary: 'Understand consistency vs availability tradeoffs in global cloud databases.',
        s3Key: 'videos/pr-1.mp4',
        fallbackVideoUrl: 'https://www.youtube.com/embed/k-Yaq8AHlFA',
      },
      {
        lessonId: 'pr-2',
        title: 'Load Balancing & Horizontal Auto-Scaling',
        durationMin: 11,
        summary: 'How distributed cloud systems absorb sudden traffic spikes without downtime.',
        s3Key: 'videos/pr-2.mp4',
        fallbackVideoUrl: 'https://www.youtube.com/embed/K0Ta65OqQkY',
      },
    ],
    quiz: {
      passingScore: 70,
      questions: [
        {
          id: 'p1',
          prompt: 'What does horizontal scaling mean in cloud computing?',
          options: [
            'Adding more compute instances or concurrent executions to handle load',
            'Turning off monitoring during traffic spikes',
            'Storing all data in browser cookies',
            'Removing load balancers',
          ],
          correctIndex: 0,
          praise: 'Correct! Horizontal scaling adds capacity across multiple instances.',
          hint: 'Review Lesson 2 on auto-scaling.',
        },
      ],
    },
  },
  {
    courseId: 'data-engineering-eth',
    title: 'Cloud Data Engineering & NoSQL Modeling',
    subtitle: 'Model high-throughput DynamoDB tables, data lakes on S3, and real-time analytics.',
    category: 'AI & Data',
    partner: 'ETH Zurich',
    instructor: 'Prof. Lukas Weber',
    rating: 4.8,
    learnersCount: '16.5k',
    level: 'Intermediate',
    estimatedMinutes: 18,
    thumbnail: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=900&q=80',
    lessons: [
      {
        lessonId: 'eth-1',
        title: 'NoSQL Partition Keys & DynamoDB Design',
        durationMin: 9,
        summary: 'Design single-digit millisecond queries with partition keys, sort keys, and GSIs.',
        s3Key: 'videos/eth-1.mp4',
        fallbackVideoUrl: 'https://www.youtube.com/embed/2k2GINpO308',
      },
      {
        lessonId: 'eth-2',
        title: 'Building Scalable Data Lakes on S3',
        durationMin: 9,
        summary: 'Organize, encrypt, and query structured and unstructured datasets in object storage.',
        s3Key: 'videos/eth-2.mp4',
        fallbackVideoUrl: 'https://www.youtube.com/embed/77lMCiiMilo',
      },
    ],
    quiz: {
      passingScore: 70,
      questions: [
        {
          id: 'e1',
          prompt: 'Which DynamoDB billing mode automatically scales read/write capacity per request?',
          options: ['PAY_PER_REQUEST (On-Demand)', 'Manual Tape Backup', 'Static Local Disk', 'FTP Only'],
          correctIndex: 0,
          praise: 'Correct! On-demand mode scales instantly with traffic.',
          hint: 'Review Lesson 1 on DynamoDB capacity.',
        },
      ],
    },
  },
  {
    courseId: 'cloud-networking-imperial',
    title: 'Cloud Networking, APIs & Edge Security',
    subtitle: 'Master HTTP APIs, CORS, TLS certificates, VPC isolation, and CDN edge routing.',
    category: 'Cybersecurity',
    partner: 'Imperial College London',
    instructor: 'Dr. Oliver Bennett',
    rating: 4.9,
    learnersCount: '21.3k',
    level: 'Intermediate',
    estimatedMinutes: 20,
    thumbnail: 'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?auto=format&fit=crop&w=900&q=80',
    lessons: [
      {
        lessonId: 'imp-1',
        title: 'REST & HTTP APIs with API Gateway',
        durationMin: 10,
        summary: 'Route requests securely with JWT authorizers, rate limiting, and CORS policies.',
        s3Key: 'videos/imp-1.mp4',
        fallbackVideoUrl: 'https://www.youtube.com/embed/lsMQRaeKNDk',
      },
      {
        lessonId: 'imp-2',
        title: 'HTTPS, TLS Handshakes & Presigned URLs',
        durationMin: 10,
        summary: 'Keep media buckets private while granting temporary signed access to verified users.',
        s3Key: 'videos/imp-2.mp4',
        fallbackVideoUrl: 'https://www.youtube.com/embed/j9QmMEWmcfo',
      },
    ],
    quiz: {
      passingScore: 70,
      questions: [
        {
          id: 'i1',
          prompt: 'Why are presigned S3 URLs used for private course videos and certificates?',
          options: [
            'They grant temporary, expiring HTTPS access without making the bucket public',
            'They permanently disable bucket encryption',
            'They remove authentication from the API',
            'They compress PDFs into plain text',
          ],
          correctIndex: 0,
          praise: 'Correct! Presigned URLs keep private objects secure.',
          hint: 'Revisit Lesson 2 on presigned URLs.',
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
  console.log('Done seeding DynamoDB with 9 courses!');
}

run().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
