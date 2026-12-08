const { GetCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, jsonResponse } = require('../lib/aws');

const COURSES_TABLE = process.env.COURSES_TABLE;
const MEDIA_CDN_DOMAIN = process.env.MEDIA_CDN_DOMAIN;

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

    // If the lesson specifies an S3 key under videos/, stream through CloudFront CDN.
    // Falls back to an external demo video URL when seeding without uploaded MP4s.
    const streamUrl =
      lesson.s3Key && MEDIA_CDN_DOMAIN
        ? `https://${MEDIA_CDN_DOMAIN}/${lesson.s3Key.replace(/^\/+/, '')}`
        : lesson.fallbackVideoUrl;

    return jsonResponse(200, {
      lessonId,
      title: lesson.title,
      streamUrl,
      deliveredVia: lesson.s3Key ? 'Amazon CloudFront CDN' : 'Demo Fallback Stream',
    });
  } catch (err) {
    console.error('videos.getStreamUrl error:', err);
    return jsonResponse(500, { message: 'Unable to prepare video stream right now.' });
  }
};
