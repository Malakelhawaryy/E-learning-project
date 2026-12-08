const { GetCommand, PutCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, jsonResponse, getUserFromEvent } = require('../lib/aws');

const COURSES_TABLE = process.env.COURSES_TABLE;
const PROGRESS_TABLE = process.env.PROGRESS_TABLE;

exports.submitQuiz = async (event) => {
  try {
    const user = getUserFromEvent(event);
    const courseId = event.pathParameters?.courseId;
    const body = JSON.parse(event.body || '{}');
    const answers = body.answers || {};

    if (!courseId) {
      return jsonResponse(400, { message: 'courseId is required.' });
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

    if (!course || !course.quiz) {
      return jsonResponse(404, { message: 'Quiz not found for this course.' });
    }

    const questions = course.quiz.questions || [];
    let correctCount = 0;

    const feedback = questions.map((q) => {
      const selectedIndex = answers[q.id];
      const isCorrect = Number(selectedIndex) === Number(q.correctIndex);
      if (isCorrect) correctCount += 1;

      return {
        questionId: q.id,
        isCorrect,
        hint: isCorrect
          ? q.praise || 'Spot on!'
          : q.hint || 'Revisit the lesson notes and give it another try.',
      };
    });

    const total = questions.length || 1;
    const score = Math.round((correctCount / total) * 100);
    const passingScore = course.quiz.passingScore || 70;
    const passed = score >= passingScore;

    const completedLessons = existing?.completedLessons || [];
    const totalLessons = (course.lessons || []).length || 1;
    const quizPassed = Boolean(existing?.quizPassed || passed);
    const percentComplete = Math.min(
      100,
      Math.round((completedLessons.length / totalLessons) * 80) + (quizPassed ? 20 : 0)
    );

    const updatedProgress = {
      userId: user.userId,
      courseId,
      completedLessons,
      lastLessonId: existing?.lastLessonId || course.lessons?.[0]?.lessonId,
      lastPositionSec: existing?.lastPositionSec || 0,
      quizPassed,
      quizScore: Math.max(score, existing?.quizScore || 0),
      percentComplete,
      updatedAt: new Date().toISOString(),
    };

    await docClient.send(
      new PutCommand({
        TableName: PROGRESS_TABLE,
        Item: updatedProgress,
      })
    );

    return jsonResponse(200, {
      score,
      correctCount,
      totalQuestions: total,
      passed,
      passingScore,
      feedback,
      message: passed
        ? `Well done! You scored ${score}% and passed the quiz.`
        : `You scored ${score}% — almost there! Review the hints below and try again.`,
      progress: updatedProgress,
    });
  } catch (err) {
    console.error('quizzes.submitQuiz error:', err);
    return jsonResponse(500, { message: 'Unable to grade your quiz right now.' });
  }
};
