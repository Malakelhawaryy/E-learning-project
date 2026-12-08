const crypto = require('crypto');
const { GetCommand, PutCommand } = require('@aws-sdk/lib-dynamodb');
const { PutObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { docClient, s3Client, jsonResponse, getUserFromEvent } = require('../lib/aws');

const COURSES_TABLE = process.env.COURSES_TABLE;
const MEDIA_BUCKET = process.env.MEDIA_BUCKET;

function slugify(str) {
  return (
    String(str || 'course')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 36) +
    '-' +
    crypto.randomBytes(2).toString('hex')
  );
}

exports.handler = async (event) => {
  const path = event.rawPath || event.requestContext?.http?.path || '';
  const user = getUserFromEvent(event);

  try {
    const body = JSON.parse(event.body || '{}');

    // 1. Generate a presigned S3 PUT URL for uploading a course MP4 video
    if (path.endsWith('/instructor/upload-url')) {
      const { courseId = 'general', fileName = 'lesson.mp4', contentType = 'video/mp4' } = body;
      const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
      const s3Key = `videos/${courseId}/${Date.now()}-${safeName}`;

      const uploadUrl = await getSignedUrl(
        s3Client,
        new PutObjectCommand({
          Bucket: MEDIA_BUCKET,
          Key: s3Key,
          ContentType: contentType,
        }),
        { expiresIn: 600 }
      );

      return jsonResponse(200, {
        uploadUrl,
        s3Key,
        expiresIn: 600,
      });
    }

    // 2. Add a lesson to an existing course
    if (event.pathParameters?.courseId && path.includes('/lessons')) {
      const courseId = event.pathParameters.courseId;
      const { title, durationMin = 8, summary = '', s3Key = '', videoUrl = '' } = body;

      if (!title) {
        return jsonResponse(400, { message: 'Lesson title is required.' });
      }

      const { Item: course } = await docClient.send(
        new GetCommand({ TableName: COURSES_TABLE, Key: { courseId } })
      );

      if (!course) {
        return jsonResponse(404, { message: 'Course not found.' });
      }

      const newLesson = {
        lessonId: `les-${crypto.randomBytes(3).toString('hex')}`,
        title: title.trim(),
        durationMin: Number(durationMin) || 8,
        summary: summary.trim() || 'Instructor uploaded lesson.',
        ...(s3Key ? { s3Key } : {}),
        ...(videoUrl ? { fallbackVideoUrl: videoUrl.trim() } : {}),
      };

      const updatedCourse = {
        ...course,
        lessons: [...(course.lessons || []), newLesson],
        estimatedMinutes:
          (course.estimatedMinutes || 0) + (Number(durationMin) || 8),
      };

      await docClient.send(
        new PutCommand({ TableName: COURSES_TABLE, Item: updatedCourse })
      );

      return jsonResponse(200, {
        course: updatedCourse,
        lesson: newLesson,
        message: 'Lesson added to course successfully!',
      });
    }

    // 3. Create a brand new course
    if (path.endsWith('/courses')) {
      const {
        title,
        subtitle = '',
        category = 'Cloud Computing',
        level = 'Beginner',
        thumbnail = 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=900&q=80',
        firstLessonTitle = 'Welcome & Course Overview',
        firstLessonSummary = 'Introduction to the core topics you will master in this course.',
        firstLessonS3Key = '',
        firstLessonVideoUrl = '',
        quizQuestion = '',
        quizOptions = [],
        quizCorrectIndex = 0,
      } = body;

      if (!title) {
        return jsonResponse(400, { message: 'Course title is required.' });
      }

      const courseId = slugify(title);
      const newCourse = {
        courseId,
        title: title.trim(),
        subtitle: subtitle.trim() || 'Hands-on course created in Lumina Instructor Studio.',
        category,
        partner: 'Egyptian Chinese University',
        instructor: user.name || 'Instructor',
        rating: 4.9,
        learnersCount: '120',
        level,
        estimatedMinutes: 10,
        thumbnail,
        lessons: [
          {
            lessonId: `${courseId}-1`,
            title: firstLessonTitle.trim(),
            durationMin: 10,
            summary: firstLessonSummary.trim(),
            ...(firstLessonS3Key ? { s3Key: firstLessonS3Key } : {}),
            fallbackVideoUrl:
              firstLessonVideoUrl.trim() ||
              'https://www.youtube.com/embed/ulprqHHWlng',
          },
        ],
        quiz: {
          passingScore: 70,
          questions:
            quizQuestion && quizOptions.length >= 2
              ? [
                  {
                    id: 'q1',
                    prompt: quizQuestion.trim(),
                    options: quizOptions,
                    correctIndex: Number(quizCorrectIndex) || 0,
                    praise: 'Great job! You got it right.',
                    hint: 'Review the first lesson and try again.',
                  },
                ]
              : [
                  {
                    id: 'q1',
                    prompt: `Which statement best describes the main goal of "${title.trim()}"?`,
                    options: [
                      'Applying practical concepts through hands-on lessons',
                      'Skipping all assessments',
                      'Ignoring cloud security best practices',
                    ],
                    correctIndex: 0,
                    praise: 'Spot on!',
                    hint: 'Think about the core learning objective of this course.',
                  },
                ],
        },
        createdAt: new Date().toISOString(),
      };

      await docClient.send(
        new PutCommand({ TableName: COURSES_TABLE, Item: newCourse })
      );

      return jsonResponse(201, {
        course: newCourse,
        message: 'Course published! Students can now enroll and watch.',
      });
    }

    return jsonResponse(404, { message: 'Route not found.' });
  } catch (err) {
    console.error('instructor.handler error:', err);
    return jsonResponse(500, { message: 'Instructor action failed. Please try again.' });
  }
};
