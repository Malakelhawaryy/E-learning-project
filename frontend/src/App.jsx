import React, { useEffect, useMemo, useState } from 'react';
import {
  addInstructorLesson,
  confirmSignUpWithCognito,
  createInstructorCourse,
  deleteInstructorCourse,
  fetchCourses,
  fetchLessonVideo,
  fetchProgress,
  isEmbedVideo,
  isLiveAwsConfigured,
  normalizeVideoUrl,
  requestCertificate,
  resendConfirmationCode,
  saveLessonProgress,
  signInWithCognito,
  signUpWithCognito,
  submitCourseQuiz,
  uploadVideoToS3,
} from './services/api';

const CATEGORIES = [
  'All',
  'Cloud Computing',
  'Cybersecurity',
  'Web Development',
  'AI & Data',
  'UI/UX Design',
];

export default function App() {
  const [user, setUser] = useState(null);
  const [authMode, setAuthMode] = useState('signin'); // signin | signup | confirm
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '', code: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');

  const [courses, setCourses] = useState([]);
  const [progressMap, setProgressMap] = useState({});
  const [view, setView] = useState('explore'); // explore | my-learning | studio | lesson | quiz | certificate
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  const [activeCourse, setActiveCourse] = useState(null);
  const [activeLesson, setActiveLesson] = useState(null);
  const [videoInfo, setVideoInfo] = useState(null);
  const [lessonTab, setLessonTab] = useState('overview');
  const [notes, setNotes] = useState('');

  const [quizAnswers, setQuizAnswers] = useState({});
  const [quizResult, setQuizResult] = useState(null);
  const [certificate, setCertificate] = useState(null);
  const [toast, setToast] = useState('');

  // Instructor Studio State
  const [newCourseForm, setNewCourseForm] = useState({
    title: '',
    subtitle: '',
    category: 'Cloud Computing',
    level: 'Beginner',
    firstLessonTitle: 'Lesson 1: Introduction',
    firstLessonSummary: '',
    firstLessonVideoUrl: '',
  });
  const [newCourseFile, setNewCourseFile] = useState(null);
  const [lessonTargetCourseId, setLessonTargetCourseId] = useState('');
  const [newLessonForm, setNewLessonForm] = useState({
    title: '',
    durationMin: 8,
    summary: '',
    videoUrl: '',
  });
  const [newLessonFile, setNewLessonFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  function showToast(message) {
    setToast(message);
    setTimeout(() => setToast(''), 3800);
  }

  const myPublishedCourses = useMemo(() => {
    if (!user) return [];
    return courses.filter((c) => c.createdBy && c.createdBy === user.userId);
  }, [courses, user]);

  async function refreshCatalogAndProgress(currentUser = user) {
    if (!currentUser) return;
    const [courseList, progress] = await Promise.all([
      fetchCourses(currentUser),
      fetchProgress(currentUser),
    ]);
    setCourses(courseList);
    setProgressMap(progress);
    const owned = courseList.filter((c) => c.createdBy && c.createdBy === currentUser.userId);
    if (owned.length > 0 && !owned.some((c) => c.courseId === lessonTargetCourseId)) {
      setLessonTargetCourseId(owned[0].courseId);
    }
  }

  useEffect(() => {
    if (!user) return;
    refreshCatalogAndProgress(user).catch(() =>
      showToast('Could not load courses right now.')
    );
  }, [user]);

  useEffect(() => {
    if (!activeLesson) return;
    setNotes(localStorage.getItem(`elearning_note_${activeLesson.lessonId}`) || '');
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

  async function openLesson(course, lesson) {
    setActiveCourse(course);
    setActiveLesson(lesson);
    setLessonTab('overview');
    setQuizResult(null);
    setView('lesson');
    setVideoInfo({
      streamUrl: normalizeVideoUrl(lesson.fallbackVideoUrl),
      deliveredVia: 'Loading stream...',
    });

    try {
      const info = await fetchLessonVideo(user, course.courseId, lesson);
      setVideoInfo({
        ...info,
        streamUrl: normalizeVideoUrl(info.streamUrl || lesson.fallbackVideoUrl),
      });
    } catch {
      setVideoInfo({
        streamUrl: normalizeVideoUrl(lesson.fallbackVideoUrl),
        deliveredVia: 'HTTPS Video Stream',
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

  async function handleCreateCourse(e) {
    e.preventDefault();
    setUploading(true);
    try {
      let firstLessonS3Key = '';
      let firstLessonVideoUrl = newCourseForm.firstLessonVideoUrl;

      if (newCourseFile) {
        showToast('Uploading video to Amazon S3...');
        const up = await uploadVideoToS3(user, 'new-course', newCourseFile);
        if (up.s3Key) firstLessonS3Key = up.s3Key;
        if (up.localVideoUrl) firstLessonVideoUrl = up.localVideoUrl;
      }

      const res = await createInstructorCourse(user, {
        ...newCourseForm,
        firstLessonS3Key,
        firstLessonVideoUrl,
      });

      showToast(res.message || 'Course published!');
      setNewCourseForm({
        title: '',
        subtitle: '',
        category: 'Cloud Computing',
        level: 'Beginner',
        firstLessonTitle: 'Lesson 1: Introduction',
        firstLessonSummary: '',
        firstLessonVideoUrl: '',
      });
      setNewCourseFile(null);
      await refreshCatalogAndProgress();
    } catch (err) {
      showToast(err.message || 'Failed to publish course.');
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteCourse(courseId, title) {
    if (!window.confirm(`Remove your course "${title}"?`)) return;
    try {
      const res = await deleteInstructorCourse(user, courseId);
      showToast(res.message || 'Course removed.');
      await refreshCatalogAndProgress();
    } catch (err) {
      showToast(err.message || 'Could not remove course.');
    }
  }

  async function handleAddLesson(e) {
    e.preventDefault();
    if (!lessonTargetCourseId) return;
    setUploading(true);
    try {
      let s3Key = '';
      let videoUrl = newLessonForm.videoUrl;

      if (newLessonFile) {
        showToast('Uploading video to Amazon S3...');
        const up = await uploadVideoToS3(user, lessonTargetCourseId, newLessonFile);
        if (up.s3Key) s3Key = up.s3Key;
        if (up.localVideoUrl) videoUrl = up.localVideoUrl;
      }

      const res = await addInstructorLesson(user, lessonTargetCourseId, {
        ...newLessonForm,
        s3Key,
        videoUrl,
      });

      showToast(res.message || 'Video lesson added!');
      setNewLessonForm({ title: '', durationMin: 8, summary: '', videoUrl: '' });
      setNewLessonFile(null);
      await refreshCatalogAndProgress();
    } catch (err) {
      showToast(err.message || 'Failed to add lesson.');
    } finally {
      setUploading(false);
    }
  }

  const filteredCourses = useMemo(() => {
    return courses.filter((c) => {
      const matchesCat =
        selectedCategory === 'All' || (c.category || 'Cloud Computing') === selectedCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        c.title.toLowerCase().includes(q) ||
        (c.subtitle || '').toLowerCase().includes(q) ||
        (c.instructor || '').toLowerCase().includes(q) ||
        (c.partner || '').toLowerCase().includes(q) ||
        (c.category || '').toLowerCase().includes(q);
      const matchesTab =
        view !== 'my-learning' ||
        Boolean(progressMap[c.courseId]?.completedLessons?.length);
      return matchesCat && matchesQuery && matchesTab;
    });
  }, [courses, selectedCategory, searchQuery, view, progressMap]);

  const totalCompletedLessons = Object.values(progressMap).reduce(
    (sum, p) => sum + (p?.completedLessons?.length || 0),
    0
  );
  const completedCoursesCount = Object.values(progressMap).filter(
    (p) => (p?.percentComplete || 0) >= 100
  ).length;

  // Sign-In / Sign-Up Split Screen
  if (!user) {
    return (
      <div className="auth-split">
        <div className="auth-brand-panel">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 28 }}>
            <div className="brand-mark" style={{ width: 44, height: 44, fontSize: 22, background: '#fff', color: '#09090b' }}>
              E
            </div>
            <span style={{ fontSize: 24, fontWeight: 800 }}>E-Learning</span>
          </div>
          <h1 style={{ fontSize: 40, lineHeight: 1.15, marginBottom: 16 }}>
            World-class university courses, engineered for focus.
          </h1>
          <p style={{ fontSize: 16, color: '#d4d4d8', maxWidth: 460, lineHeight: 1.7 }}>
            Learn from Harvard, Oxford, MIT, Stanford, Cambridge, and Yale faculty — or publish your
            own video courses in Instructor Studio and earn verified PDF certificates.
          </p>
        </div>

        <div className="auth-form-panel">
          <div className="card" style={{ width: '100%', maxWidth: 430 }}>
            <h2 style={{ fontSize: 24, marginBottom: 6 }}>
              {authMode === 'signup'
                ? 'Create your account'
                : authMode === 'confirm'
                ? 'Verify your email'
                : 'Sign in to E-Learning'}
            </h2>
            <p style={{ margin: '0 0 20px', color: 'var(--ink-muted)', fontSize: 14 }}>
              {authMode === 'confirm'
                ? 'Enter the 6-digit code sent to your inbox.'
                : 'Access courses, assessments, certificates, and Instructor Studio.'}
            </p>

            {isLiveAwsConfigured ? (
              <form onSubmit={handleAuthSubmit} className="form-stack">
                {authMode === 'signup' && (
                  <div>
                    <label className="field-label">Full name</label>
                    <input
                      className="input-field"
                      placeholder="Your full name"
                      value={authForm.name}
                      onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                      required
                    />
                  </div>
                )}

                <div>
                  <label className="field-label">Email address</label>
                  <input
                    className="input-field"
                    type="email"
                    placeholder="name@university.edu"
                    value={authForm.email}
                    onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                    required
                  />
                </div>

                {authMode !== 'confirm' && (
                  <div>
                    <label className="field-label">Password</label>
                    <div className="password-wrap">
                      <input
                        className="input-field"
                        type={showPassword ? 'text' : 'password'}
                        placeholder="Min 8 chars, uppercase & number"
                        value={authForm.password}
                        onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                        required
                      />
                      <button
                        type="button"
                        className="password-toggle"
                        onClick={() => setShowPassword((prev) => !prev)}
                      >
                        {showPassword ? 'Hide' : 'Show'}
                      </button>
                    </div>
                  </div>
                )}

                {authMode === 'confirm' && (
                  <div>
                    <label className="field-label">6-digit verification code</label>
                    <input
                      className="input-field"
                      placeholder="123456"
                      value={authForm.code}
                      onChange={(e) => setAuthForm({ ...authForm, code: e.target.value })}
                      required
                    />
                  </div>
                )}

                {authError && <div className="feedback-banner hint">{authError}</div>}

                <button className="btn btn-primary" type="submit" style={{ marginTop: 4 }}>
                  {authMode === 'signup'
                    ? 'Create account'
                    : authMode === 'confirm'
                    ? 'Verify email & sign in'
                    : 'Sign in'}
                </button>

                {authMode === 'confirm' ? (
                  <button type="button" className="btn btn-outline" onClick={handleResendCode}>
                    Resend verification code
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => {
                      setAuthError('');
                      setAuthMode(authMode === 'signin' ? 'signup' : 'signin');
                    }}
                  >
                    {authMode === 'signin'
                      ? 'New here? Create an account'
                      : 'Already have an account? Sign in'}
                  </button>
                )}
              </form>
            ) : (
              <div className="form-stack">
                <input
                  className="input-field"
                  placeholder="Enter your name"
                  value={authForm.name}
                  onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                />
                <button
                  className="btn btn-primary"
                  onClick={() =>
                    setUser({
                      userId: 'preview-user',
                      name: authForm.name.trim() || 'Student',
                      email: 'student@university.edu',
                      mode: 'preview',
                    })
                  }
                >
                  Enter E-Learning
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const featuredCourse = courses[0];
  const featuredProgress = featuredCourse ? progressMap[featuredCourse.courseId] : null;
  const nextLesson =
    featuredCourse?.lessons?.find(
      (l) => !(featuredProgress?.completedLessons || []).includes(l.lessonId)
    ) || featuredCourse?.lessons?.[0];

  return (
    <div className="app-shell">
      <header className="top-nav">
        <div className="nav-left">
          <button className="brand" onClick={() => setView('explore')}>
            <span className="brand-mark">E</span>
            <span className="brand-name">E-Learning</span>
          </button>

          <div className="search-box">
            <span className="search-icon">🔍</span>
            <input
              placeholder="Search Harvard, Oxford, MIT, Cloud..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (view !== 'explore' && view !== 'my-learning') setView('explore');
              }}
            />
          </div>

          <nav className="nav-tabs">
            <button
              className={`nav-tab ${view === 'explore' ? 'active' : ''}`}
              onClick={() => setView('explore')}
            >
              Explore
            </button>
            <button
              className={`nav-tab ${view === 'my-learning' ? 'active' : ''}`}
              onClick={() => setView('my-learning')}
            >
              My Learning
            </button>
            <button
              className={`nav-tab ${view === 'studio' ? 'active' : ''}`}
              onClick={() => setView('studio')}
            >
              Instructor Studio
            </button>
          </nav>
        </div>

        <div className="nav-right">
          <div className="avatar-pill">
            <span className="avatar-circle">{user.name.slice(0, 1).toUpperCase()}</span>
            <span>{user.name}</span>
          </div>
          <button className="btn btn-outline" onClick={() => setUser(null)}>
            Sign out
          </button>
        </div>
      </header>

      <main className="container">
        {/* EXPLORE & MY LEARNING */}
        {(view === 'explore' || view === 'my-learning') && (
          <>
            {view === 'explore' && (
              <section className="hero-banner">
                <div>
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: 1.4,
                      color: '#a1a1aa',
                    }}
                  >
                    Harvard • Oxford • MIT • Stanford • Cambridge • Yale
                  </span>
                  <h1 style={{ fontSize: 34, margin: '8px 0 10px' }}>
                    Welcome back, {user.name}
                  </h1>
                  <p style={{ margin: 0, color: '#d4d4d8', maxWidth: 520 }}>
                    Master computer science, cloud engineering, and AI through structured lectures,
                    graded quizzes, and verified certificates.
                  </p>
                  <div className="hero-stats">
                    <div className="stat-chip">
                      <strong>{courses.length}</strong>
                      <span>Courses</span>
                    </div>
                    <div className="stat-chip">
                      <strong>{totalCompletedLessons}</strong>
                      <span>Lessons Completed</span>
                    </div>
                    <div className="stat-chip">
                      <strong>{completedCoursesCount}</strong>
                      <span>Certificates</span>
                    </div>
                  </div>
                </div>

                {featuredCourse && nextLesson && (
                  <div className="hero-continue">
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        color: 'var(--ink-muted)',
                        textTransform: 'uppercase',
                        letterSpacing: 0.8,
                      }}
                    >
                      Continue Learning • {featuredCourse.partner}
                    </span>
                    <h3 style={{ fontSize: 18, margin: '6px 0 4px' }}>{featuredCourse.title}</h3>
                    <p style={{ fontSize: 13, color: 'var(--ink-secondary)', margin: '0 0 12px' }}>
                      Next: {nextLesson.title} ({nextLesson.durationMin} min)
                    </p>
                    <div className="progress-track" style={{ marginBottom: 14 }}>
                      <div
                        className="progress-fill"
                        style={{ width: `${featuredProgress?.percentComplete || 0}%` }}
                      />
                    </div>
                    <div style={{ display: 'flex', gap: 10 }}>
                      <button
                        className="btn btn-primary"
                        style={{ flex: 1 }}
                        onClick={() => openLesson(featuredCourse, nextLesson)}
                      >
                        Resume Course →
                      </button>
                      <button className="btn btn-outline" onClick={() => setView('studio')}>
                        Instructor
                      </button>
                    </div>
                  </div>
                )}
              </section>
            )}

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
                marginBottom: 16,
              }}
            >
              <h2 style={{ fontSize: 24, margin: 0 }}>
                {view === 'my-learning' ? 'My Enrolled Courses' : 'Explore Courses'}
              </h2>
              <button className="btn btn-outline" onClick={() => setView('studio')}>
                + Instructor Studio
              </button>
            </div>

            <div className="category-bar">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  className={`cat-pill ${selectedCategory === cat ? 'active' : ''}`}
                  onClick={() => setSelectedCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>

            {filteredCourses.length === 0 ? (
              <div className="card" style={{ textAlign: 'center', padding: 48 }}>
                <h3>No courses match your filter</h3>
                <p style={{ color: 'var(--ink-muted)' }}>
                  {view === 'my-learning'
                    ? 'Start watching any course from Explore to see it appear here.'
                    : 'Try clearing your search or publish a new course in Instructor Studio.'}
                </p>
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    setSelectedCategory('All');
                    setSearchQuery('');
                    setView('explore');
                  }}
                >
                  Browse all courses
                </button>
              </div>
            ) : (
              <div className="course-grid">
                {filteredCourses.map((course) => {
                  const prog = progressMap[course.courseId];
                  const pct = prog?.percentComplete || 0;
                  const doneCount = prog?.completedLessons?.length || 0;
                  const isOwnedByMe = Boolean(course.createdBy && course.createdBy === user.userId);
                  return (
                    <article key={course.courseId} className="course-card">
                      <div className="course-thumb-wrap">
                        <img
                          className="course-thumb"
                          src={
                            course.thumbnail ||
                            'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=900&q=80'
                          }
                          alt={course.title}
                        />
                        <span className="course-cat-tag">
                          {course.category || 'Cloud Computing'}
                        </span>
                      </div>

                      <div className="course-body">
                        <div>
                          <div className="partner-row">
                            <span>{course.partner || 'University Course'}</span>
                            <span className="rating-badge">★ {course.rating || '4.9'}</span>
                          </div>
                          <h3 style={{ fontSize: 18, margin: '8px 0 6px' }}>{course.title}</h3>
                          <p
                            style={{
                              fontSize: 13,
                              color: 'var(--ink-secondary)',
                              margin: '0 0 10px',
                            }}
                          >
                            {course.subtitle}
                          </p>
                          <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                            {course.instructor} • {course.level} •{' '}
                            {(course.lessons || []).length} lessons
                          </div>
                        </div>

                        <div>
                          <div className="progress-track" style={{ marginBottom: 6 }}>
                            <div className="progress-fill" style={{ width: `${pct}%` }} />
                          </div>
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              fontSize: 12,
                              color: 'var(--ink-muted)',
                              marginBottom: 12,
                            }}
                          >
                            <span>
                              {doneCount}/{(course.lessons || []).length} lessons
                            </span>
                            <span>{pct}% complete</span>
                          </div>

                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            <button
                              className="btn btn-primary"
                              style={{ flex: 1 }}
                              onClick={() => openLesson(course, course.lessons[0])}
                            >
                              {doneCount > 0 ? 'Continue' : 'Start Course'}
                            </button>
                            {pct >= 100 && (
                              <button
                                className="btn btn-success"
                                onClick={() => handleOpenCertificate(course)}
                              >
                                Certificate
                              </button>
                            )}
                            {isOwnedByMe && (
                              <button
                                className="btn btn-danger"
                                onClick={() => handleDeleteCourse(course.courseId, course.title)}
                              >
                                Remove
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* INSTRUCTOR STUDIO */}
        {view === 'studio' && (
          <div>
            <div style={{ marginBottom: 24 }}>
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: 'var(--ink-muted)',
                  textTransform: 'uppercase',
                  letterSpacing: 1,
                }}
              >
                Instructor Studio • Amazon S3 & DynamoDB
              </span>
              <h1 style={{ fontSize: 30, margin: '6px 0' }}>Manage Your Courses</h1>
              <p style={{ color: 'var(--ink-secondary)', margin: 0 }}>
                Publish your own courses, upload MP4 or YouTube lessons, and remove courses you
                created. University catalog courses are protected and cannot be removed.
              </p>
            </div>

            {/* Owned Courses Management */}
            <div className="card" style={{ marginBottom: 24 }}>
              <h2 style={{ fontSize: 18, marginBottom: 12 }}>
                Your Published Courses ({myPublishedCourses.length})
              </h2>
              {myPublishedCourses.length === 0 ? (
                <p style={{ margin: 0, fontSize: 14, color: 'var(--ink-muted)' }}>
                  You haven&apos;t published any courses yet. Create your first course below — once
                  published, you can add lessons to it or remove it anytime.
                </p>
              ) : (
                myPublishedCourses.map((c) => (
                  <div key={c.courseId} className="owned-course-row">
                    <div>
                      <strong style={{ display: 'block', fontSize: 15 }}>{c.title}</strong>
                      <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                        {c.category} • {c.level} • {(c.lessons || []).length} lessons
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        className="btn btn-outline"
                        onClick={() => openLesson(c, c.lessons[0])}
                      >
                        Preview
                      </button>
                      <button
                        className="btn btn-danger"
                        onClick={() => handleDeleteCourse(c.courseId, c.title)}
                      >
                        Remove Course
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="studio-grid">
              {/* Card 1: Publish New Course */}
              <div className="card">
                <h2 style={{ fontSize: 20, marginBottom: 14 }}>1. Publish a New Course</h2>
                <form onSubmit={handleCreateCourse} className="form-stack">
                  <div>
                    <label className="field-label">Course Title</label>
                    <input
                      className="input-field"
                      placeholder="e.g. Distributed Systems Engineering"
                      value={newCourseForm.title}
                      onChange={(e) =>
                        setNewCourseForm({ ...newCourseForm, title: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div>
                    <label className="field-label">Short Description</label>
                    <input
                      className="input-field"
                      placeholder="What will students learn?"
                      value={newCourseForm.subtitle}
                      onChange={(e) =>
                        setNewCourseForm({ ...newCourseForm, subtitle: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div>
                      <label className="field-label">Category</label>
                      <select
                        className="select-field"
                        value={newCourseForm.category}
                        onChange={(e) =>
                          setNewCourseForm({ ...newCourseForm, category: e.target.value })
                        }
                      >
                        {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="field-label">Difficulty</label>
                      <select
                        className="select-field"
                        value={newCourseForm.level}
                        onChange={(e) =>
                          setNewCourseForm({ ...newCourseForm, level: e.target.value })
                        }
                      >
                        <option value="Beginner">Beginner</option>
                        <option value="Intermediate">Intermediate</option>
                        <option value="Advanced">Advanced</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="field-label">First Lesson Title</label>
                    <input
                      className="input-field"
                      value={newCourseForm.firstLessonTitle}
                      onChange={(e) =>
                        setNewCourseForm({ ...newCourseForm, firstLessonTitle: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div className="upload-box">
                    <label className="field-label">
                      Upload Lesson MP4 Video directly to Amazon S3
                    </label>
                    <input
                      type="file"
                      accept="video/mp4,video/webm"
                      onChange={(e) => setNewCourseFile(e.target.files?.[0] || null)}
                    />
                    <div style={{ margin: '10px 0 6px', color: 'var(--ink-muted)' }}>
                      — OR paste a YouTube / MP4 link —
                    </div>
                    <input
                      className="input-field"
                      placeholder="https://www.youtube.com/watch?v=..."
                      value={newCourseForm.firstLessonVideoUrl}
                      onChange={(e) =>
                        setNewCourseForm({
                          ...newCourseForm,
                          firstLessonVideoUrl: e.target.value,
                        })
                      }
                    />
                  </div>
                  <button className="btn btn-primary" type="submit" disabled={uploading}>
                    {uploading ? 'Uploading & Publishing...' : 'Publish Course'}
                  </button>
                </form>
              </div>

              {/* Card 2: Add a Lesson ONLY to Your Own Courses */}
              <div className="card">
                <h2 style={{ fontSize: 20, marginBottom: 14 }}>
                  2. Add Video Lesson to Your Course
                </h2>
                {myPublishedCourses.length === 0 ? (
                  <p style={{ color: 'var(--ink-muted)', fontSize: 14 }}>
                    Publish a course on the left first to add more video lessons to it. (You can
                    only add lessons to courses you created.)
                  </p>
                ) : (
                  <form onSubmit={handleAddLesson} className="form-stack">
                    <div>
                      <label className="field-label">Select Your Course</label>
                      <select
                        className="select-field"
                        value={lessonTargetCourseId}
                        onChange={(e) => setLessonTargetCourseId(e.target.value)}
                        required
                      >
                        {myPublishedCourses.map((c) => (
                          <option key={c.courseId} value={c.courseId}>
                            {c.title}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 10 }}>
                      <div>
                        <label className="field-label">Lesson Title</label>
                        <input
                          className="input-field"
                          placeholder="e.g. Lecture 2: Architecture"
                          value={newLessonForm.title}
                          onChange={(e) =>
                            setNewLessonForm({ ...newLessonForm, title: e.target.value })
                          }
                          required
                        />
                      </div>
                      <div>
                        <label className="field-label">Minutes</label>
                        <input
                          className="input-field"
                          type="number"
                          min="1"
                          value={newLessonForm.durationMin}
                          onChange={(e) =>
                            setNewLessonForm({ ...newLessonForm, durationMin: e.target.value })
                          }
                        />
                      </div>
                    </div>
                    <div>
                      <label className="field-label">Lesson Summary</label>
                      <input
                        className="input-field"
                        placeholder="Brief overview of this lecture"
                        value={newLessonForm.summary}
                        onChange={(e) =>
                          setNewLessonForm({ ...newLessonForm, summary: e.target.value })
                        }
                      />
                    </div>
                    <div className="upload-box">
                      <label className="field-label">Upload MP4 Video to Amazon S3</label>
                      <input
                        type="file"
                        accept="video/mp4,video/webm"
                        onChange={(e) => setNewLessonFile(e.target.files?.[0] || null)}
                      />
                      <div style={{ margin: '10px 0 6px', color: 'var(--ink-muted)' }}>
                        — OR paste a YouTube / MP4 link —
                      </div>
                      <input
                        className="input-field"
                        placeholder="https://www.youtube.com/watch?v=..."
                        value={newLessonForm.videoUrl}
                        onChange={(e) =>
                          setNewLessonForm({ ...newLessonForm, videoUrl: e.target.value })
                        }
                      />
                    </div>
                    <button className="btn btn-primary" type="submit" disabled={uploading}>
                      {uploading ? 'Uploading Video...' : 'Upload & Add Lesson'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        )}

        {/* COURSE THEATER */}
        {view === 'lesson' && activeCourse && activeLesson && (
          <div>
            <button
              className="btn btn-outline"
              style={{ marginBottom: 16 }}
              onClick={() => setView('explore')}
            >
              ← Back to Catalog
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
                    marginBottom: 12,
                  }}
                >
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      color: 'var(--ink-primary)',
                      background: 'var(--mono-soft)',
                      border: '1px solid var(--border-light)',
                      padding: '4px 10px',
                      borderRadius: 999,
                    }}
                  >
                    {videoInfo?.deliveredVia || 'Video Stream'}
                  </span>
                  <span style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
                    {activeLesson.durationMin} min • {activeCourse.instructor} ({activeCourse.partner})
                  </span>
                </div>

                <div className="video-frame">
                  {isEmbedVideo(videoInfo?.streamUrl || '') ? (
                    <iframe
                      key={videoInfo.streamUrl}
                      src={videoInfo.streamUrl}
                      title={activeLesson.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                    <video
                      key={videoInfo?.streamUrl || activeLesson.lessonId}
                      controls
                      playsInline
                      src={videoInfo?.streamUrl || activeLesson.fallbackVideoUrl}
                    />
                  )}
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 12,
                    marginTop: 18,
                  }}
                >
                  <h2 style={{ fontSize: 22, margin: 0 }}>{activeLesson.title}</h2>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button className="btn btn-primary" onClick={handleCompleteLesson}>
                      {(progressMap[activeCourse.courseId]?.completedLessons || []).includes(
                        activeLesson.lessonId
                      )
                        ? '✓ Completed'
                        : 'Mark as Complete'}
                    </button>
                    <button
                      className="btn btn-outline"
                      onClick={() => {
                        setQuizAnswers({});
                        setQuizResult(null);
                        setView('quiz');
                      }}
                    >
                      Take Quiz →
                    </button>
                  </div>
                </div>

                <div className="tab-strip">
                  <button
                    className={`tab-btn ${lessonTab === 'overview' ? 'active' : ''}`}
                    onClick={() => setLessonTab('overview')}
                  >
                    Overview
                  </button>
                  <button
                    className={`tab-btn ${lessonTab === 'notes' ? 'active' : ''}`}
                    onClick={() => setLessonTab('notes')}
                  >
                    My Notes
                  </button>
                </div>

                {lessonTab === 'overview' ? (
                  <p style={{ color: 'var(--ink-secondary)', margin: 0 }}>
                    {activeLesson.summary}
                  </p>
                ) : (
                  <textarea
                    className="notes-area"
                    rows={4}
                    placeholder="Write your notes for this lecture..."
                    value={notes}
                    onChange={(e) => {
                      setNotes(e.target.value);
                      localStorage.setItem(`elearning_note_${activeLesson.lessonId}`, e.target.value);
                    }}
                  />
                )}
              </div>

              <aside className="card">
                <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase' }}>
                  {activeCourse.partner}
                </span>
                <h3 style={{ fontSize: 17, margin: '4px 0' }}>{activeCourse.title}</h3>
                <div className="progress-track" style={{ margin: '10px 0 6px' }}>
                  <div
                    className="progress-fill"
                    style={{ width: `${progressMap[activeCourse.courseId]?.percentComplete || 0}%` }}
                  />
                </div>
                <p style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 0 }}>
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
                        <strong style={{ display: 'block', fontSize: 13 }}>{lesson.title}</strong>
                        <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                          Video • {lesson.durationMin} min
                        </span>
                      </span>
                    </button>
                  );
                })}

                <hr style={{ border: 'none', borderTop: '1px solid var(--border-light)', margin: '14px 0' }} />

                <button
                  className="btn btn-outline"
                  style={{ width: '100%', marginBottom: 10 }}
                  onClick={() => setView('quiz')}
                >
                  Graded Course Quiz{' '}
                  {progressMap[activeCourse.courseId]?.quizPassed ? '✓ Passed' : ''}
                </button>

                <button
                  className="btn btn-primary"
                  style={{ width: '100%' }}
                  disabled={(progressMap[activeCourse.courseId]?.percentComplete || 0) < 100}
                  onClick={() => handleOpenCertificate(activeCourse)}
                >
                  {(progressMap[activeCourse.courseId]?.percentComplete || 0) >= 100
                    ? 'Claim Verified Certificate'
                    : 'Complete course for Certificate'}
                </button>
              </aside>
            </div>
          </div>
        )}

        {/* QUIZ VIEW */}
        {view === 'quiz' && activeCourse && (
          <div style={{ maxWidth: 740, margin: '0 auto' }}>
            <button
              className="btn btn-outline"
              style={{ marginBottom: 16 }}
              onClick={() => setView('lesson')}
            >
              ← Back to Course
            </button>

            <div className="card">
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: 'var(--ink-muted)',
                  textTransform: 'uppercase',
                }}
              >
                Graded Assessment
              </span>
              <h2 style={{ fontSize: 26, margin: '8px 0 6px' }}>{activeCourse.title} Quiz</h2>
              <p style={{ color: 'var(--ink-muted)', marginTop: 0 }}>
                Score {activeCourse.quiz.passingScore || 70}% or higher to unlock your PDF
                certificate.
              </p>

              <form onSubmit={handleQuizSubmit}>
                {activeCourse.quiz.questions.map((q, idx) => {
                  const fb = quizResult?.feedback?.find((f) => f.questionId === q.id);
                  return (
                    <div key={q.id} style={{ marginBottom: 22 }}>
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
                    Submit Quiz
                  </button>
                  {(progressMap[activeCourse.courseId]?.percentComplete || 0) >= 100 && (
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => handleOpenCertificate(activeCourse)}
                    >
                      Claim Certificate →
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>
        )}

        {/* CERTIFICATE VIEW */}
        {view === 'certificate' && certificate && (
          <div style={{ maxWidth: 820, margin: '0 auto' }}>
            <div
              className="no-print"
              style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 18 }}
            >
              <button className="btn btn-outline" onClick={() => setView('explore')}>
                ← Back to Courses
              </button>
              {certificate.downloadUrl ? (
                <a
                  className="btn btn-primary"
                  href={certificate.downloadUrl}
                  target="_blank"
                  rel="noreferrer"
                  style={{ textDecoration: 'none' }}
                >
                  Download PDF Certificate
                </a>
              ) : (
                <button className="btn btn-primary" onClick={() => window.print()}>
                  Print / Save as PDF
                </button>
              )}
            </div>

            <div className="certificate-frame">
              <p
                style={{
                  letterSpacing: 3,
                  fontSize: 12,
                  fontWeight: 700,
                  color: 'var(--ink-secondary)',
                  textTransform: 'uppercase',
                  marginBottom: 20,
                }}
              >
                E-Learning • Verified Certificate of Completion
              </p>
              <p style={{ color: 'var(--ink-muted)', marginBottom: 6 }}>This certifies that</p>
              <h1 style={{ fontSize: 40, margin: '8px 0 16px' }}>{certificate.learnerName}</h1>
              <p style={{ color: 'var(--ink-muted)', marginBottom: 8 }}>
                has successfully completed all lessons and graded assessments for
              </p>
              <h2 style={{ fontSize: 26, color: 'var(--ink-primary)', marginBottom: 32 }}>
                {certificate.courseTitle}
              </h2>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-around',
                  borderTop: '1px solid var(--border-light)',
                  paddingTop: 22,
                  fontSize: 14,
                  color: 'var(--ink-secondary)',
                  flexWrap: 'wrap',
                  gap: 16,
                }}
              >
                <div>
                  <strong>Instructor</strong>
                  <div>{certificate.instructor}</div>
                </div>
                <div>
                  <strong>Date Issued</strong>
                  <div>{certificate.issuedDate}</div>
                </div>
                <div>
                  <strong>Certificate ID</strong>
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
