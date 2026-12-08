const { ScanCommand, GetCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, jsonResponse } = require('../lib/aws');

const COURSES_TABLE = process.env.COURSES_TABLE;

function sanitizeCourseForLearner(course) {
  if (!course) return null;
  return {
    ...course,
    quiz: course.quiz
      ? {
          ...course.quiz,
          questions: (course.quiz.questions || []).map(({ correctIndex, ...q }) => q),
        }
      : null,
  };
}

exports.listCourses = async (event) => {
  try {
    const courseId = event.pathParameters?.courseId;

    if (courseId) {
      const { Item } = await docClient.send(
        new GetCommand({
          TableName: COURSES_TABLE,
          Key: { courseId },
        })
      );
      if (!Item) {
        return jsonResponse(404, { message: 'We could not find that course.' });
      }
      return jsonResponse(200, { course: sanitizeCourseForLearner(Item) });
    }

    const { Items } = await docClient.send(
      new ScanCommand({
        TableName: COURSES_TABLE,
      })
    );

    const courses = (Items || []).map(sanitizeCourseForLearner);
    return jsonResponse(200, { courses });
  } catch (err) {
    console.error('courses.listCourses error:', err);
    return jsonResponse(500, { message: 'Something went wrong loading courses.' });
  }
};
