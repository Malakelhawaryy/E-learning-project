const { QueryCommand, GetCommand, PutCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, jsonResponse, getUserFromEvent } = require('../lib/aws');

const PROGRESS_TABLE = process.env.PROGRESS_TABLE;
const COURSES_TABLE = process.env.COURSES_TABLE;

exports.handler = async (event) => {
  const method = event.requestContext?.http?.method || event.httpMethod;
  const user = getUserFromEvent(event);

  try {
    if (method === 'GET') {
      const { Items } = await docClient.send(
        new QueryCommand({
          TableName: PROGRESS_TABLE,
          KeyConditionExpression: 'userId = :uid',
          ExpressionAttributeValues: { ':uid': user.userId },
        })
      );
      return jsonResponse(200, { progress: Items || [] });
    }

    if (method === 'POST') {
      const courseId = event.pathParameters?.courseId;
      const body = JSON.parse(event.body || '{}');
      const { lessonId, completed = true, lastPositionSec = 0 } = body;

      if (!courseId || !lessonId) {
        return jsonResponse(400, { message: 'courseId and lessonId are required.' });
      }

      const [{ Item: course }, { Item: existing }] = await Promise.all([
        docClient.send(new GetCommand({ TableName: COURSES_TABLE, Key: { courseId } })),
        docClient.send(
          new GetCommand({
            TableName: PROGRESS_TABLE,
            Key: { userId: user.userId, courseId },
          })
        ),
      ]);

      if (!course) {
        return jsonResponse(404, { message: 'Course not found.' });
      }

      const completedSet = new Set(existing?.completedLessons || []);
      if (completed) {
        completedSet.add(lessonId);
      } else {
        completedSet.delete(lessonId);
      }

      const totalLessons = (course.lessons || []).length || 1;
      const completedLessons = Array.from(completedSet);
      const quizPassed = Boolean(existing?.quizPassed);
      const lessonWeight = 80;
      const quizWeight = 20;
      const percentComplete = Math.min(
        100,
        Math.round((completedLessons.length / totalLessons) * lessonWeight) +
          (quizPassed ? quizWeight : 0)
      );

      const updated = {
        userId: user.userId,
        courseId,
        completedLessons,
        lastLessonId: lessonId,
        lastPositionSec,
        quizPassed,
        quizScore: existing?.quizScore ?? null,
        percentComplete,
        updatedAt: new Date().toISOString(),
      };

      await docClient.send(
        new PutCommand({
          TableName: PROGRESS_TABLE,
          Item: updated,
        })
      );

      return jsonResponse(200, {
        progress: updated,
        encouragement:
          completedLessons.length === totalLessons
            ? 'You finished every lesson! Take the quick quiz to unlock your certificate.'
            : `Nice work — ${completedLessons.length} of ${totalLessons} lessons done.`,
      });
    }

    return jsonResponse(405, { message: 'Method not allowed.' });
  } catch (err) {
    console.error('progress.handler error:', err);
    return jsonResponse(500, { message: 'Could not update your learning progress.' });
  }
};
