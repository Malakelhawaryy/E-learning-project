import { DEMO_COURSES } from '../data/demoCourses';

const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const AWS_REGION = import.meta.env.VITE_AWS_REGION || 'eu-north-1';
const COGNITO_CLIENT_ID = import.meta.env.VITE_COGNITO_CLIENT_ID || '';

export const isLiveAwsConfigured = Boolean(API_URL && COGNITO_CLIENT_ID);

export function normalizeVideoUrl(url = '') {
  const trimmed = url.trim();
  if (!trimmed) return '';
  const watchMatch = trimmed.match(/youtube\.com\/watch\?v=([a-zA-Z0-9_-]+)/);
  if (watchMatch) return `https://www.youtube.com/embed/${watchMatch[1]}`;
  const shortMatch = trimmed.match(/youtu\.be\/([a-zA-Z0-9_-]+)/);
  if (shortMatch) return `https://www.youtube.com/embed/${shortMatch[1]}`;
  return trimmed;
}

export function isEmbedVideo(url = '') {
  return /youtube\.com\/embed|vimeo\.com\/video/i.test(url);
}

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
    userId: payload.sub,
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
  const custom = JSON.parse(localStorage.getItem('lumina_custom_courses') || '[]');
  return [...custom, ...DEMO_COURSES];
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
    streamUrl: normalizeVideoUrl(lesson.fallbackVideoUrl),
    deliveredVia: 'Preview Video Stream',
  };
}

export async function saveLessonProgress(user, course, lessonId, currentMap) {
  if (user?.mode === 'aws') {
    return apiFetch(`/progress/${course.courseId}`, {
      method: 'POST',
      token: user.token,
      body: { lessonId, completed: true },
    });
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
        ? 'All lessons completed! Take the quiz to earn your certificate.'
        : `Great progress — ${completedLessons.length} of ${course.lessons.length} lessons completed.`,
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
      : `You scored ${score}% — review the hints below and try again.`,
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

export async function uploadVideoToS3(user, courseId, file) {
  if (user?.mode === 'aws') {
    const { uploadUrl, s3Key } = await apiFetch('/instructor/upload-url', {
      method: 'POST',
      token: user.token,
      body: {
        courseId: courseId || 'instructor-course',
        fileName: file.name,
        contentType: file.type || 'video/mp4',
      },
    });

    const uploadRes = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': file.type || 'video/mp4' },
      body: file,
    });

    if (!uploadRes.ok) {
      throw new Error('Failed to upload video file to Amazon S3.');
    }

    return { s3Key };
  }

  // Local preview fallback using object URL
  return { localVideoUrl: URL.createObjectURL(file) };
}

export async function createInstructorCourse(user, payload) {
  const normalizedPayload = {
    ...payload,
    firstLessonVideoUrl: normalizeVideoUrl(payload.firstLessonVideoUrl),
  };

  if (user?.mode === 'aws') {
    return apiFetch('/courses', {
      method: 'POST',
      token: user.token,
      body: normalizedPayload,
    });
  }

  const courseId = `custom-${Date.now()}`;
  const newCourse = {
    courseId,
    title: normalizedPayload.title,
    subtitle: normalizedPayload.subtitle || 'Created in Instructor Studio.',
    category: normalizedPayload.category || 'Cloud Computing',
    partner: 'Egyptian Chinese University',
    instructor: user.name,
    rating: 4.9,
    learnersCount: '1',
    level: normalizedPayload.level || 'Beginner',
    estimatedMinutes: 10,
    thumbnail:
      normalizedPayload.thumbnail ||
      'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=900&q=80',
    lessons: [
      {
        lessonId: `${courseId}-1`,
        title: normalizedPayload.firstLessonTitle || 'Lesson 1',
        durationMin: 10,
        summary: normalizedPayload.firstLessonSummary || 'Course introduction.',
        fallbackVideoUrl:
          normalizedPayload.firstLessonVideoUrl ||
          'https://www.youtube.com/embed/ulprqHHWlng',
      },
    ],
    quiz: {
      passingScore: 70,
      questions: [
        {
          id: 'q1',
          prompt: `What is the core focus of ${normalizedPayload.title}?`,
          options: [
            'Hands-on mastery of the course concepts',
            'Skipping lessons',
            'Unrelated topics',
          ],
          correctIndex: 0,
          praise: 'Correct!',
          hint: 'Review Lesson 1.',
        },
      ],
    },
  };
  const existing = JSON.parse(localStorage.getItem('lumina_custom_courses') || '[]');
  localStorage.setItem('lumina_custom_courses', JSON.stringify([newCourse, ...existing]));
  return { course: newCourse, message: 'Course published!' };
}

export async function deleteInstructorCourse(user, courseId) {
  if (user?.mode === 'aws') {
    return apiFetch(`/courses/${courseId}`, {
      method: 'DELETE',
      token: user.token,
    });
  }

  const existing = JSON.parse(localStorage.getItem('lumina_custom_courses') || '[]');
  const next = existing.filter((c) => c.courseId !== courseId);
  localStorage.setItem('lumina_custom_courses', JSON.stringify(next));
  return { deletedCourseId: courseId, message: 'Course removed successfully.' };
}

export async function addInstructorLesson(user, courseId, payload) {
  const normalizedPayload = {
    ...payload,
    videoUrl: normalizeVideoUrl(payload.videoUrl),
  };

  if (user?.mode === 'aws') {
    return apiFetch(`/courses/${courseId}/lessons`, {
      method: 'POST',
      token: user.token,
      body: normalizedPayload,
    });
  }

  return { message: 'Lesson added in preview mode!' };
}
