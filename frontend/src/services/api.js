import { DEMO_COURSES } from '../data/demoCourses';

const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const AWS_REGION = import.meta.env.VITE_AWS_REGION || 'eu-north-1';
const COGNITO_CLIENT_ID = import.meta.env.VITE_COGNITO_CLIENT_ID || '';

export const isLiveAwsConfigured = Boolean(API_URL && COGNITO_CLIENT_ID);

async function cognitoRequest(target, payload) {
  const res = await fetch(`https://cognito-idp.${AWS_REGION}.amazonaws.com/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-amz-json-1.1',
      'X-Amz-Target': `AWSCognitoIdentityProviderService.${target}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || data.__type || 'Authentication failed');
  }
  return data;
}

export async function signInWithCognito(email, password) {
  const data = await cognitoRequest('InitiateAuth', {
    AuthFlow: 'USER_PASSWORD_AUTH',
    ClientId: COGNITO_CLIENT_ID,
    AuthParameters: { USERNAME: email, PASSWORD: password },
  });
  const idToken = data.AuthenticationResult?.IdToken;
  const payload = JSON.parse(atob(idToken.split('.')[1]));
  return {
    token: idToken,
    name: payload.name || email.split('@')[0],
    email: payload.email || email,
    mode: 'aws',
  };
}

export async function signUpWithCognito(name, email, password) {
  return cognitoRequest('SignUp', {
    ClientId: COGNITO_CLIENT_ID,
    Username: email,
    Password: password,
    UserAttributes: [
      { Name: 'email', Value: email },
      { Name: 'name', Value: name },
    ],
  });
}

export async function confirmSignUpWithCognito(email, code) {
  return cognitoRequest('ConfirmSignUp', {
    ClientId: COGNITO_CLIENT_ID,
    Username: email,
    ConfirmationCode: code.trim(),
  });
}

export async function resendConfirmationCode(email) {
  return cognitoRequest('ResendConfirmationCode', {
    ClientId: COGNITO_CLIENT_ID,
    Username: email,
  });
}

async function apiFetch(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || 'Request failed');
  }
  return data;
}

export async function fetchCourses(user) {
  if (user?.mode === 'aws') {
    const data = await apiFetch('/courses');
    return data.courses || [];
  }
  return DEMO_COURSES;
}

export async function fetchProgress(user) {
  if (user?.mode === 'aws') {
    const data = await apiFetch('/progress', { token: user.token });
    const map = {};
    for (const item of data.progress || []) {
      map[item.courseId] = item;
    }
    return map;
  }
  return JSON.parse(localStorage.getItem('lumina_progress') || '{}');
}

export async function fetchLessonVideo(user, courseId, lesson) {
  if (user?.mode === 'aws') {
    return apiFetch(`/courses/${courseId}/lessons/${lesson.lessonId}/video`, {
      token: user.token,
    });
  }
  return {
    lessonId: lesson.lessonId,
    title: lesson.title,
    streamUrl: lesson.fallbackVideoUrl,
    deliveredVia: 'Preview Stream (CloudFront when deployed)',
  };
}

export async function saveLessonProgress(user, course, lessonId, currentMap) {
  if (user?.mode === 'aws') {
    const data = await apiFetch(`/progress/${course.courseId}`, {
      method: 'POST',
      token: user.token,
      body: { lessonId, completed: true },
    });
    return data;
  }

  const existing = currentMap[course.courseId] || {
    courseId: course.courseId,
    completedLessons: [],
    quizPassed: false,
    quizScore: null,
  };
  const set = new Set(existing.completedLessons || []);
  set.add(lessonId);
  const completedLessons = Array.from(set);
  const percentComplete = Math.min(
    100,
    Math.round((completedLessons.length / course.lessons.length) * 80) +
      (existing.quizPassed ? 20 : 0)
  );
  const updated = {
    ...existing,
    completedLessons,
    lastLessonId: lessonId,
    percentComplete,
    updatedAt: new Date().toISOString(),
  };
  const nextMap = { ...currentMap, [course.courseId]: updated };
  localStorage.setItem('lumina_progress', JSON.stringify(nextMap));
  return {
    progress: updated,
    encouragement:
      completedLessons.length === course.lessons.length
        ? 'You finished every lesson! Take the quick quiz to unlock your certificate.'
        : `Nice work — ${completedLessons.length} of ${course.lessons.length} lessons done.`,
  };
}

export async function submitCourseQuiz(user, course, answers, currentMap) {
  if (user?.mode === 'aws') {
    return apiFetch(`/courses/${course.courseId}/quiz`, {
      method: 'POST',
      token: user.token,
      body: { answers },
    });
  }

  let correctCount = 0;
  const feedback = course.quiz.questions.map((q) => {
    const isCorrect = Number(answers[q.id]) === Number(q.correctIndex);
    if (isCorrect) correctCount += 1;
    return {
      questionId: q.id,
      isCorrect,
      hint: isCorrect ? q.praise : q.hint,
    };
  });

  const total = course.quiz.questions.length;
  const score = Math.round((correctCount / total) * 100);
  const passed = score >= (course.quiz.passingScore || 70);
  const existing = currentMap[course.courseId] || {
    courseId: course.courseId,
    completedLessons: [],
  };
  const quizPassed = Boolean(existing.quizPassed || passed);
  const percentComplete = Math.min(
    100,
    Math.round(((existing.completedLessons || []).length / course.lessons.length) * 80) +
      (quizPassed ? 20 : 0)
  );
  const updated = {
    ...existing,
    quizPassed,
    quizScore: Math.max(score, existing.quizScore || 0),
    percentComplete,
    updatedAt: new Date().toISOString(),
  };
  const nextMap = { ...currentMap, [course.courseId]: updated };
  localStorage.setItem('lumina_progress', JSON.stringify(nextMap));

  return {
    score,
    correctCount,
    totalQuestions: total,
    passed,
    feedback,
    message: passed
      ? `Well done! You scored ${score}% and passed the quiz.`
      : `You scored ${score}% — almost there! Review the hints below and try again.`,
    progress: updated,
  };
}

export async function requestCertificate(user, course) {
  if (user?.mode === 'aws') {
    return apiFetch(`/courses/${course.courseId}/certificate`, {
      method: 'POST',
      token: user.token,
    });
  }
  const certId = `LUM-${Math.random().toString(16).slice(2, 10).toUpperCase()}`;
  return {
    certificate: {
      certificateId: certId,
      learnerName: user.name,
      courseTitle: course.title,
      instructor: course.instructor,
      issuedDate: new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }),
      downloadUrl: null,
    },
    message: 'Congratulations! Your certificate is ready.',
  };
}
