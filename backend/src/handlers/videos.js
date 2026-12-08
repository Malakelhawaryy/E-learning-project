const { GetCommand } = require('@aws-sdk/lib-dynamodb');
const { HeadObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { docClient, s3Client, jsonResponse } = require('../lib/aws');

const COURSES_TABLE = process.env.COURSES_TABLE;
const MEDIA_BUCKET = process.env.MEDIA_BUCKET;

exports.getStreamUrl = async (event) => {
  try {
    const { courseId, lessonId } = event.pathParameters || {};
    if (!courseId || !lessonId) {
      return jsonResponse(400, { message: 'courseId and lessonId are required.' });
    }

    const { Item: course } = await docClient.send(
      new GetCommand({
        TableName: COURSES_TABLE,
        Key: { courseId },
      })
    );

    if (!course) {
      return jsonResponse(404, { message: 'Course not found.' });
    }

    const lesson = (course.lessons || []).find((l) => l.lessonId === lessonId);
    if (!lesson) {
      return jsonResponse(404, { message: 'Lesson not found.' });
    }

    let streamUrl = lesson.fallbackVideoUrl;
    let deliveredVia = 'HTTPS Video Stream';

    if (lesson.s3Key && MEDIA_BUCKET) {
      try {
        await s3Client.send(
          new HeadObjectCommand({ Bucket: MEDIA_BUCKET, Key: lesson.s3Key })
        );
        streamUrl = await getSignedUrl(
          s3Client,
          new GetObjectCommand({ Bucket: MEDIA_BUCKET, Key: lesson.s3Key }),
          { expiresIn: 3600 }
        );
        deliveredVia = 'Amazon S3 Presigned HTTPS Stream';
      } catch {
        // Video not uploaded to S3 yet; fall back cleanly to sample stream
      }
    }

    return jsonResponse(200, {
      lessonId,
      title: lesson.title,
      streamUrl,
      deliveredVia,
    });
  } catch (err) {
    console.error('videos.getStreamUrl error:', err);
    return jsonResponse(500, { message: 'Unable to prepare video stream right now.' });
  }
};
