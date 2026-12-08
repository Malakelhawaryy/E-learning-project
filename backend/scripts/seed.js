/**
 * Seeds sample courses, lessons, and quizzes into DynamoDB.
 * Usage: COURSES_TABLE=lumina-courses-prod AWS_REGION=eu-central-1 npm run seed
 */
const { PutCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient } = require('../src/lib/aws');

const COURSES_TABLE = process.env.COURSES_TABLE || 'lumina-courses-prod';

const sampleCourses = [
  {
    courseId: 'cloud-foundations',
    title: 'Cloud Architecture for Humans',
    subtitle: 'Understand AWS services, CDNs, and serverless scaling without the jargon.',
    instructor: 'Dr. Cherry Aly',
    level: 'Beginner Friendly',
    estimatedMinutes: 18,
    accentColor: '#2D6A4F',
    lessons: [
      {
        lessonId: 'cf-1',
        title: 'Why Serverless Changes How We Scale',
        durationMin: 6,
        summary: 'See how Lambda and API Gateway absorb traffic spikes automatically without idle servers.',
        s3Key: 'videos/cloud-foundations-1.mp4',
        fallbackVideoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
      },
      {
        lessonId: 'cf-2',
        title: 'Streaming Video Globally with CloudFront',
        durationMin: 7,
        summary: 'Learn how edge locations cache video chunks closer to learners and keep S3 buckets private.',
        s3Key: 'videos/cloud-foundations-2.mp4',
        fallbackVideoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
      },
      {
        lessonId: 'cf-3',
        title: 'Least-Privilege IAM & Encryption Essentials',
        durationMin: 5,
        summary: 'Lock down access rules, encrypt data in transit and at rest, and keep secrets out of Git.',
        s3Key: 'videos/cloud-foundations-3.mp4',
        fallbackVideoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
      },
    ],
    quiz: {
      passingScore: 70,
      questions: [
        {
          id: 'q1',
          prompt: 'Which AWS service delivers private S3 videos from edge locations close to students?',
          options: ['Amazon CloudFront', 'Amazon SNS', 'AWS Budgets', 'Amazon DynamoDB'],
          correctIndex: 0,
          praise: 'Exactly! CloudFront caches media at edge locations worldwide.',
          hint: 'Revisit Lesson 2 around the 01:30 mark on global edge caching.',
        },
        {
          id: 'q2',
          prompt: 'What is the safest place to store API keys or signing secrets in an AWS project?',
          options: [
            'Hardcoded in frontend JavaScript',
            'Committed to a public GitHub repo',
            'AWS SSM Parameter Store or Secrets Manager',
            'Inside an HTML comment',
          ],
          correctIndex: 2,
          praise: 'Great security instinct — never commit secrets to Git.',
          hint: 'Check Lesson 3 on keeping credentials out of source control.',
        },
        {
          id: 'q3',
          prompt: 'Why does AWS Lambda satisfy the scalability requirement out of the box?',
          options: [
            'It requires manually launching EC2 instances',
            'It scales concurrent executions automatically with demand',
            'It only serves one user at a time',
            'It disables HTTPS',
          ],
          correctIndex: 1,
          praise: 'Spot on! Lambda scales automatically as traffic rises.',
          hint: 'Review Lesson 1 on serverless concurrency.',
        },
      ],
    },
  },
  {
    courseId: 'human-centered-ui',
    title: 'Designing Calm, Human Interfaces',
    subtitle: 'Craft warm typography, kind microcopy, and distraction-free learning flows.',
    instructor: 'Nourhan Adel',
    level: 'Intermediate',
    estimatedMinutes: 14,
    accentColor: '#C26D3A',
    lessons: [
      {
        lessonId: 'ui-1',
        title: 'Warm Palettes & Visual Breathing Room',
        durationMin: 7,
        summary: 'Why soft off-white surfaces and generous spacing lower cognitive load for learners.',
        s3Key: 'videos/human-ui-1.mp4',
        fallbackVideoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
      },
      {
        lessonId: 'ui-2',
        title: 'Writing Encouraging Microcopy',
        durationMin: 7,
        summary: 'Turn robotic error alerts into helpful, motivating guidance that keeps students going.',
        s3Key: 'videos/human-ui-2.mp4',
        fallbackVideoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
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
            'Close! Revisit 02:15 in Lesson 1 and give it another try.',
            'Invalid submission detected.',
          ],
          correctIndex: 2,
          praise: 'Yes! Kind, actionable feedback encourages learners to retry.',
          hint: 'Think about which message helps the learner know what to do next.',
        },
        {
          id: 'u2',
          prompt: 'How should progress be communicated to feel motivating?',
          options: [
            'Raw database IDs',
            'Clear lessons completed + estimated minutes left',
            'Hidden until the end',
            'Flashing red banners',
          ],
          correctIndex: 1,
          praise: 'Exactly — showing time left makes the finish line feel reachable.',
          hint: 'Review Lesson 1 on reducing learner anxiety.',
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
  console.log('Done seeding DynamoDB!');
}

run().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
