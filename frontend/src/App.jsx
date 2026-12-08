import React, { useEffect, useState } from 'react';
import {
  confirmSignUpWithCognito,
  fetchCourses,
  fetchLessonVideo,
  fetchProgress,
  isLiveAwsConfigured,
  requestCertificate,
  resendConfirmationCode,
  saveLessonProgress,
  signInWithCognito,
  signUpWithCognito,
  submitCourseQuiz,
} from './services/api';

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authMode, setAuthMode] = useState('signin'); // signin | signup | confirm
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '', code: '' });
  const [authError, setAuthError] = useState('');

  const [courses, setCourses] = useState([]);
  const [progressMap, setProgressMap] = useState({});
  const [view, setView] = useState('home'); // home | lesson | quiz | certificate
  const [activeCourse, setActiveCourse] = useState(null);
  const [activeLesson, setActiveLesson] = useState(null);
  const [videoInfo, setVideoInfo] = useState(null);
  const [notes, setNotes] = useState('');

  const [quizAnswers, setQuizAnswers] = useState({});
  const [quizResult, setQuizResult] = useState(null);
  const [certificate, setCertificate] = useState(null);
  const [toast, setToast] = useState('');

  function showToast(message) {
    setToast(message);
    setTimeout(() => setToast(''), 3500);
  }

  useEffect(() => {
    if (!user) return;
    Promise.all([fetchCourses(user), fetchProgress(user)])
      .then(([courseList, progress]) => {
        setCourses(courseList);
        setProgressMap(progress);
      })
      .catch(() => showToast('Could not load your courses right now.'));
  }, [user]);

  useEffect(() => {
    if (!activeLesson) return;
    const saved = localStorage.getItem(`lumina_note_${activeLesson.lessonId}`) || '';
    setNotes(saved);
  }, [activeLesson]);

  async function handleAuthSubmit(e) {
    e.preventDefault();
    setAuthError('');
    try {
      if (authMode === 'signup') {
        await signUpWithCognito(authForm.name, authForm.email, authForm.password);
        showToast('We sent a 6-digit verification code to your email.');
        setAuthMode('confirm');
      } else if (authMode === 'confirm') {
        await confirmSignUpWithCognito(authForm.email, authForm.code);
        showToast('Email verified! Signing you in...');
        if (authForm.password) {
          const signedIn = await signInWithCognito(authForm.email, authForm.password);
          setUser(signedIn);
        } else {
          setAuthMode('signin');
        }
      } else {
        const signedIn = await signInWithCognito(authForm.email, authForm.password);
        setUser(signedIn);
      }
    } catch (err) {
      if (err.message && err.message.toLowerCase().includes('not confirmed')) {
        setAuthMode('confirm');
        setAuthError('Your account is waiting for the 6-digit code sent to your email.');
      } else {
        setAuthError(err.message);
      }
    }
  }

  async function handleResendCode() {
    setAuthError('');
    try {
      await resendConfirmationCode(authForm.email);
      showToast('A fresh verification code was sent to your email.');
    } catch (err) {
      setAuthError(err.message);
    }
  }

  function enterPreviewMode() {
    setUser({
      name: authForm.name.trim() || 'Malak',
      email: authForm.email.trim() || 'malak@ecu.edu.eg',
      mode: 'preview',
    });
  }

  async function openLesson(course, lesson) {
    setActiveCourse(course);
    setActiveLesson(lesson);
    setQuizResult(null);
    setView('lesson');
    try {
      const info = await fetchLessonVideo(user, course.courseId, lesson);
      setVideoInfo(info);
    } catch {
      setVideoInfo({
        streamUrl: lesson.fallbackVideoUrl,
        deliveredVia: 'Fallback Video Stream',
      });
    }
  }

  async function handleCompleteLesson() {
    if (!activeCourse || !activeLesson) return;
    const data = await saveLessonProgress(user, activeCourse, activeLesson.lessonId, progressMap);
    setProgressMap((prev) => ({ ...prev, [activeCourse.courseId]: data.progress }));
    showToast(data.encouragement);
  }

  async function handleQuizSubmit(e) {
    e.preventDefault();
    const res = await submitCourseQuiz(user, activeCourse, quizAnswers, progressMap);
    setQuizResult(res);
    setProgressMap((prev) => ({ ...prev, [activeCourse.courseId]: res.progress }));
    showToast(res.message);
  }

  async function handleOpenCertificate(course) {
    setActiveCourse(course);
    try {
      const res = await requestCertificate(user, course);
      setCertificate(res.certificate);
      setView('certificate');
      showToast(res.message);
    } catch (err) {
      showToast(err.message);
    }
  }

  // Welcome / Sign-in Screen
  if (!user) {
    return (
      <div className="app-shell">
        <div className="container" style={{ maxWidth: 480, paddingTop: 72 }}>
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18 }}>
              <div className="brand-mark">L</div>
              <div>
                <h2 style={{ margin: 0 }}>Lumina Learn</h2>
                <span style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
                  A calm space to learn cloud & design at your own pace
                </span>
              </div>
            </div>

            {isLiveAwsConfigured ? (
              <form onSubmit={handleAuthSubmit} style={{ display: 'grid', gap: 12 }}>
                {authMode === 'signup' && (
                  <input
                    className="input-field"
                    placeholder="Your first name"
                    value={authForm.name}
                    onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                    required
                  />
                )}
                <input
                  className="input-field"
                  type="email"
                  placeholder="University email"
                  value={authForm.email}
                  onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                  required
                />
                {authMode !== 'confirm' && (
                  <input
                    className="input-field"
                    type="password"
                    placeholder="Password (min 8 chars, upper + number)"
                    value={authForm.password}
                    onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                    required
                  />
                )}
                {authMode === 'confirm' && (
                  <input
                    className="input-field"
                    placeholder="Enter 6-digit verification code from email"
                    value={authForm.code}
                    onChange={(e) => setAuthForm({ ...authForm, code: e.target.value })}
                    required
                  />
                )}
                {authError && (
                  <div className="feedback-banner hint">{authError}</div>
                )}
                <button className="btn btn-primary" type="submit">
                  {authMode === 'signup'
                    ? 'Create my account'
                    : authMode === 'confirm'
                    ? 'Verify email & continue'
                    : 'Sign in'}
                </button>
                {authMode === 'confirm' ? (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={handleResendCode}
                  >
                    Resend verification code
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => setAuthMode(authMode === 'signin' ? 'signup' : 'signin')}
                  >
                    {authMode === 'signin' ? 'New here? Create an account' : 'Already have an account? Sign in'}
                  </button>
                )}
              </form>
            ) : (
              <div style={{ display: 'grid', gap: 14 }}>
                <p style={{ margin: 0, color: 'var(--ink-muted)', fontSize: 14 }}>
                  Tell us your name so we can personalize your learning journey and certificates.
                </p>
                <input
                  className="input-field"
                  placeholder="What should we call you? (e.g. Malak)"
                  value={authForm.name}
                  onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                />
                <button className="btn btn-primary" onClick={enterPreviewMode}>
                  Start learning
                </button>
                <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                  Running in local preview mode. Add your AWS Cognito & API Gateway values to{' '}
                  <code>.env</code> to connect to live AWS.
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Pick a course to feature in the "Continue Learning" hero
  const featuredCourse = courses[0];
  const featuredProgress = featuredCourse ? progressMap[featuredCourse.courseId] : null;
  const nextLesson =
    featuredCourse?.lessons.find(
      (l) => !(featuredProgress?.completedLessons || []).includes(l.lessonId)
    ) || featuredCourse?.lessons[0];

  return (
    <div className="app-shell">
      <header className="top-nav">
        <button className="brand" onClick={() => setView('home')}>
          <span className="brand-mark">L</span>
          <span className="brand-name">Lumina Learn</span>
        </button>

        <div className="nav-actions">
          <span className="pill-badge">
            {user.mode === 'aws' ? 'Live AWS CloudFront + Lambda' : 'Interactive Preview'}
          </span>
          <span style={{ fontSize: 14, color: 'var(--ink-muted)' }}>Hi, {user.name}</span>
          <button className="btn btn-outline" onClick={() => setUser(null)}>
            Sign out
          </button>
        </div>
      </header>

      <main className="container">
        {view === 'home' && (
          <>
            <div style={{ marginBottom: 28 }}>
              <h1 style={{ fontSize: 34, marginBottom: 6 }}>
                {getGreeting()}, {user.name}.
              </h1>
              <p style={{ margin: 0, color: 'var(--ink-muted)', fontSize: 16 }}>
                Take a breath and pick up right where you left off. Small, steady sessions add up.
              </p>
            </div>

            {featuredCourse && nextLesson && (
              <section className="hero-card">
                <div style={{ maxWidth: 600 }}>
                  <span className="pill-badge warm">Continue Learning</span>
                  <h2 style={{ fontSize: 26, margin: '12px 0 6px' }}>{featuredCourse.title}</h2>
                  <p style={{ margin: '0 0 14px', color: 'var(--ink-muted)' }}>
                    Up next: <strong>{nextLesson.title}</strong> ({nextLesson.durationMin} min)
                  </p>
                  <div className="progress-track" style={{ maxWidth: 340, marginBottom: 8 }}>
                    <div
                      className="progress-fill"
                      style={{ width: `${featuredProgress?.percentComplete || 0}%` }}
                    />
                  </div>
                  <span style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
                    {featuredProgress?.completedLessons?.length || 0} of{' '}
                    {featuredCourse.lessons.length} lessons complete •{' '}
                    {featuredProgress?.percentComplete || 0}% overall
                  </span>
                </div>
                <button
                  className="btn btn-primary"
                  onClick={() => openLesson(featuredCourse, nextLesson)}
                >
                  Resume lesson →
                </button>
              </section>
            )}

            <h2 style={{ fontSize: 22, marginBottom: 16 }}>Your Courses</h2>
            <div className="course-grid">
              {courses.map((course) => {
                const prog = progressMap[course.courseId];
                const pct = prog?.percentComplete || 0;
                const doneCount = prog?.completedLessons?.length || 0;
                const remainingMin = course.lessons
                  .filter((l) => !(prog?.completedLessons || []).includes(l.lessonId))
                  .reduce((sum, l) => sum + (l.durationMin || 5), 0);

                return (
                  <article key={course.courseId} className="card course-card">
                    <div>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginBottom: 10,
                        }}
                      >
                        <span className="pill-badge">{course.level}</span>
                        <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                          {remainingMin > 0 ? `~${remainingMin} mins left` : 'All lessons watched'}
                        </span>
                      </div>
                      <h3 style={{ fontSize: 21, marginBottom: 6 }}>{course.title}</h3>
                      <p style={{ fontSize: 14, color: 'var(--ink-muted)', marginBottom: 14 }}>
                        {course.subtitle}
                      </p>
                      <span style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
                        Taught by <strong>{course.instructor}</strong>
                      </span>
                    </div>

                    <div>
                      <div className="progress-track" style={{ marginBottom: 8 }}>
                        <div className="progress-fill" style={{ width: `${pct}%` }} />
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          fontSize: 13,
                          color: 'var(--ink-muted)',
                          marginBottom: 14,
                        }}
                      >
                        <span>
                          {doneCount} of {course.lessons.length} lessons
                        </span>
                        <span>{pct}%</span>
                      </div>

                      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                        <button
                          className="btn btn-primary"
                          onClick={() => openLesson(course, course.lessons[0])}
                        >
                          {doneCount > 0 ? 'Continue' : 'Start course'}
                        </button>
                        {pct >= 100 && (
                          <button
                            className="btn btn-warm"
                            onClick={() => handleOpenCertificate(course)}
                          >
                            View certificate
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}

        {view === 'lesson' && activeCourse && activeLesson && (
          <div>
            <button
              className="btn btn-ghost"
              style={{ marginBottom: 18 }}
              onClick={() => setView('home')}
            >
              ← Back to courses
            </button>

            <div className="lesson-layout">
              <div className="card">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 8,
                    marginBottom: 14,
                  }}
                >
                  <span className="pill-badge">
                    {videoInfo?.deliveredVia || 'Amazon CloudFront CDN'}
                  </span>
                  <span style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
                    {activeLesson.durationMin} min lesson
                  </span>
                </div>

                <div className="video-frame">
                  <video
                    key={videoInfo?.streamUrl || activeLesson.lessonId}
                    controls
                    src={videoInfo?.streamUrl || activeLesson.fallbackVideoUrl}
                  />
                </div>

                <h2 style={{ fontSize: 26, margin: '20px 0 8px' }}>{activeLesson.title}</h2>
                <p style={{ color: 'var(--ink-muted)', marginTop: 0 }}>{activeLesson.summary}</p>

                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 18 }}>
                  <button className="btn btn-primary" onClick={handleCompleteLesson}>
                    {(progressMap[activeCourse.courseId]?.completedLessons || []).includes(
                      activeLesson.lessonId
                    )
                      ? '✓ Completed'
                      : 'Mark lesson complete'}
                  </button>
                  <button
                    className="btn btn-warm"
                    onClick={() => {
                      setQuizAnswers({});
                      setQuizResult(null);
                      setView('quiz');
                    }}
                  >
                    Take course quiz →
                  </button>
                </div>

                <div style={{ marginTop: 26 }}>
                  <label
                    htmlFor="learner-notes"
                    style={{ display: 'block', fontWeight: 600, fontSize: 14, marginBottom: 8 }}
                  >
                    Your personal notes (saved privately in this browser)
                  </label>
                  <textarea
                    id="learner-notes"
                    className="notes-area"
                    placeholder="Jot down a key takeaway or question for later..."
                    value={notes}
                    onChange={(e) => {
                      setNotes(e.target.value);
                      localStorage.setItem(`lumina_note_${activeLesson.lessonId}`, e.target.value);
                    }}
                  />
                </div>
              </div>

              <aside className="card">
                <h3 style={{ fontSize: 19, marginBottom: 6 }}>{activeCourse.title}</h3>
                <p style={{ fontSize: 13, color: 'var(--ink-muted)', marginTop: 0 }}>
                  {progressMap[activeCourse.courseId]?.percentComplete || 0}% complete
                </p>

                {activeCourse.lessons.map((lesson, idx) => {
                  const isDone = (
                    progressMap[activeCourse.courseId]?.completedLessons || []
                  ).includes(lesson.lessonId);
                  const isActive = lesson.lessonId === activeLesson.lessonId;
                  return (
                    <button
                      key={lesson.lessonId}
                      className={`syllabus-item ${isActive ? 'active' : ''}`}
                      onClick={() => openLesson(activeCourse, lesson)}
                    >
                      <span className={`check-dot ${isDone ? 'done' : ''}`}>
                        {isDone ? '✓' : idx + 1}
                      </span>
                      <span>
                        <strong style={{ display: 'block', fontSize: 14 }}>{lesson.title}</strong>
                        <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                          {lesson.durationMin} mins
                        </span>
                      </span>
                    </button>
                  );
                })}

                <hr style={{ border: 'none', borderTop: '1px solid var(--border-warm)', margin: '16px 0' }} />

                <button
                  className="btn btn-outline"
                  style={{ width: '100%', marginBottom: 10 }}
                  onClick={() => setView('quiz')}
                >
                  Course Quiz{' '}
                  {progressMap[activeCourse.courseId]?.quizPassed ? '✓ Passed' : ''}
                </button>

                <button
                  className="btn btn-warm"
                  style={{ width: '100%' }}
                  disabled={(progressMap[activeCourse.courseId]?.percentComplete || 0) < 100}
                  onClick={() => handleOpenCertificate(activeCourse)}
                >
                  {(progressMap[activeCourse.courseId]?.percentComplete || 0) >= 100
                    ? 'Claim PDF Certificate'
                    : 'Finish lessons & quiz for certificate'}
                </button>
              </aside>
            </div>
          </div>
        )}

        {view === 'quiz' && activeCourse && (
          <div style={{ maxWidth: 720, margin: '0 auto' }}>
            <button
              className="btn btn-ghost"
              style={{ marginBottom: 18 }}
              onClick={() => setView('lesson')}
            >
              ← Back to lessons
            </button>

            <div className="card">
              <span className="pill-badge warm">Quick Check-In</span>
              <h2 style={{ fontSize: 28, margin: '10px 0 6px' }}>{activeCourse.title} Quiz</h2>
              <p style={{ color: 'var(--ink-muted)', marginTop: 0 }}>
                No pressure — you can retry as many times as you need. Score{' '}
                {activeCourse.quiz.passingScore || 70}% or higher to pass.
              </p>

              <form onSubmit={handleQuizSubmit}>
                {activeCourse.quiz.questions.map((q, idx) => {
                  const fb = quizResult?.feedback?.find((f) => f.questionId === q.id);
                  return (
                    <div key={q.id} style={{ marginBottom: 24 }}>
                      <p style={{ fontWeight: 600, marginBottom: 10 }}>
                        {idx + 1}. {q.prompt}
                      </p>
                      {q.options.map((opt, optIdx) => {
                        const selected = Number(quizAnswers[q.id]) === optIdx;
                        return (
                          <label
                            key={opt}
                            className={`quiz-option ${selected ? 'selected' : ''}`}
                          >
                            <input
                              type="radio"
                              name={q.id}
                              checked={selected}
                              onChange={() =>
                                setQuizAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                              }
                              required
                            />
                            <span>{opt}</span>
                          </label>
                        );
                      })}
                      {fb && (
                        <div className={`feedback-banner ${fb.isCorrect ? 'ok' : 'hint'}`}>
                          {fb.hint}
                        </div>
                      )}
                    </div>
                  );
                })}

                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                  <button className="btn btn-primary" type="submit">
                    Check my answers
                  </button>
                  {(progressMap[activeCourse.courseId]?.percentComplete || 0) >= 100 && (
                    <button
                      type="button"
                      className="btn btn-warm"
                      onClick={() => handleOpenCertificate(activeCourse)}
                    >
                      Claim my certificate →
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>
        )}

        {view === 'certificate' && certificate && (
          <div style={{ maxWidth: 820, margin: '0 auto' }}>
            <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 18 }}>
              <button className="btn btn-ghost" onClick={() => setView('home')}>
                ← Back to courses
              </button>
              <div style={{ display: 'flex', gap: 10 }}>
                {certificate.downloadUrl ? (
                  <a
                    className="btn btn-primary"
                    href={certificate.downloadUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{ textDecoration: 'none' }}
                  >
                    Download S3 PDF
                  </a>
                ) : (
                  <button className="btn btn-primary" onClick={() => window.print()}>
                    Print / Save as PDF
                  </button>
                )}
              </div>
            </div>

            <div className="certificate-frame">
              <p
                style={{
                  letterSpacing: 3,
                  fontSize: 12,
                  fontWeight: 700,
                  color: 'var(--sage)',
                  textTransform: 'uppercase',
                  marginBottom: 24,
                }}
              >
                Lumina Learn • Certificate of Completion
              </p>
              <p style={{ color: 'var(--ink-muted)', marginBottom: 6 }}>
                This certifies with pride that
              </p>
              <h1 style={{ fontSize: 42, margin: '8px 0 18px' }}>{certificate.learnerName}</h1>
              <p style={{ color: 'var(--ink-muted)', marginBottom: 8 }}>
                has thoughtfully completed all lessons and assessments for
              </p>
              <h2 style={{ fontSize: 26, color: 'var(--terracotta)', marginBottom: 32 }}>
                {certificate.courseTitle}
              </h2>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-around',
                  borderTop: '1px solid var(--border-warm)',
                  paddingTop: 22,
                  fontSize: 14,
                  color: 'var(--ink-muted)',
                  flexWrap: 'wrap',
                  gap: 16,
                }}
              >
                <div>
                  <strong>Instructor</strong>
                  <div>{certificate.instructor}</div>
                </div>
                <div>
                  <strong>Issued On</strong>
                  <div>{certificate.issuedDate}</div>
                </div>
                <div>
                  <strong>Verification ID</strong>
                  <div>{certificate.certificateId}</div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
