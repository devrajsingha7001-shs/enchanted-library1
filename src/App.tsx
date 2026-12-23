import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AnimatePresence, motion } from 'framer-motion';
import {
  auth,
  deleteUserStudySession,
  listUserStudySessions,
  saveStudySessionToFirestore,
  signInWithGoogle,
  signOutUser,
  updateSessionScore,
} from './lib/firebase';
import { DEMO_TOPICS } from './data/books';
import type {
  AppStage,
  ClassLevel,
  FlashcardItem,
  NewtonLawKey,
  SavedStudySession,
  StudyMaterial,
  SubjectName,
  VideoJobMetadata,
} from './types';
import { playPageTurnSound, playSoftChime } from './utils/audio';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { AuthModal } from './components/AuthModal';
import { WelcomePage } from './components/WelcomePage';
import { BookshelfPage } from './components/BookshelfPage';
import { InputPage } from './components/InputPage';
import { StudyZonePage } from './components/StudyZonePage';
import { ThankYouPage } from './components/ThankYouPage';
import { MyLibraryPage } from './components/MyLibraryPage';
import { AboutPage, HelpPage } from './components/AboutHelpPages';
import { BookieChatbot } from './components/BookieChatbot';

function LibraryApp() {
  const [stage, setStage] = useState<AppStage>('welcome');
  const [selectedSubject, setSelectedSubject] = useState<SubjectName>('Biology');
  const [classLevel, setClassLevel] = useState<ClassLevel>('Class 12');
  const [draftPrompt, setDraftPrompt] = useState('');
  const [studyMaterial, setStudyMaterial] = useState<StudyMaterial | null>(null);
  const [videoJob, setVideoJob] = useState<VideoJobMetadata | null>(null);
  const [videoWatched, setVideoWatched] = useState(false);
  const [studyInitialTab, setStudyInitialTab] = useState<'notes' | 'flashcards' | 'quiz'>('notes');
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [finalQuizScore, setFinalQuizScore] = useState(0);

  // Auth & saved sessions
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isGuest, setIsGuest] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [savedSessions, setSavedSessions] = useState<SavedStudySession[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);

  // Accessibility & sound preferences (sound muted by default)
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [reduceMotion, setReduceMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  });

  // Live quiz context for Bookie hint-only guard
  const [quizCtx, setQuizCtx] = useState({ isQuizActive: false, activeQuizQuestion: '' });
  const handleQuizContextChange = useCallback(
    (ctx: { isQuizActive: boolean; activeQuizQuestion: string }) => {
      setQuizCtx((prev) =>
        prev.isQuizActive === ctx.isQuizActive && prev.activeQuizQuestion === ctx.activeQuizQuestion
          ? prev
          : ctx,
      );
    },
    [],
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        setIsGuest(false);
      }
    });
    return unsub;
  }, []);

  // Load saved Firestore sessions when signed in
  useEffect(() => {
    if (!authReady) return;
    if (!user) return;
    let cancelled = false;
    setSessionsLoading(true);
    listUserStudySessions(user.uid)
      .then((list) => {
        if (!cancelled) setSavedSessions(list);
      })
      .catch(() => {
        // Error already logged cleanly by handleFirestoreError
      })
      .finally(() => {
        if (!cancelled) setSessionsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  // Poll backend video job status while queued / preparing / rendering
  useEffect(() => {
    if (
      !videoJob ||
      (videoJob.status !== 'queued' &&
        videoJob.status !== 'preparing_scenes' &&
        videoJob.status !== 'rendering')
    ) {
      return;
    }

    let cancelled = false;
    const poll = async () => {
      try {
        const res = await fetch(`/api/video/jobs/${encodeURIComponent(videoJob.jobId)}`);
        if (res.status === 404) {
          if (!cancelled) {
            setVideoJob((prev) =>
              prev
                ? {
                    ...prev,
                    status: 'ready',
                    provider: 'built-in-animated-explainer',
                    isBuiltInPreview: true,
                    statusMessage: 'Built-in Hybrid 2D Cartoon explainer is ready to play.',
                  }
                : prev,
            );
          }
          return;
        }
        if (!res.ok) return;
        const nextJob = (await res.json()) as VideoJobMetadata;
        if (!cancelled && nextJob?.jobId) {
          setVideoJob(nextJob);
        }
      } catch {
        // Transient network hiccup; next interval will retry
      }
    };

    const timer = window.setInterval(() => {
      void poll();
    }, 850);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [videoJob]);

  // Apply reduced-motion class cleanly to root
  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reduceMotion);
  }, [reduceMotion]);

  const navigate = (next: AppStage) => {
    if (next === stage) return;
    playPageTurnSound(soundEnabled);
    setStage(next);
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  };

  const handleTryDemo = () => {
    const demo = DEMO_TOPICS[0];
    setSelectedSubject(demo.subject);
    setClassLevel(demo.classLevel);
    setDraftPrompt(demo.prompt);
    setActiveSessionId(null);
    playPageTurnSound(soundEnabled);
    setStage('input');
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  };

  const handleOpenBook = (subject: SubjectName, cls: ClassLevel) => {
    setSelectedSubject(subject);
    setClassLevel(cls);
    setActiveSessionId(null);
    playSoftChime(soundEnabled);
    setStage('input');
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  };

  const handleLessonReady = (material: StudyMaterial, initialJob: VideoJobMetadata | null) => {
    setStudyMaterial(material);
    setVideoJob(initialJob);
    setVideoWatched(false);
    setDraftPrompt(material.studentDoubt);
    setSelectedSubject(material.subject);
    setClassLevel(material.classLevel);
    setStudyInitialTab('notes');
    setActiveSessionId(null);
    setFinalQuizScore(0);
    playSoftChime(soundEnabled);
    setStage('study');
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  };

  const handleRetryVideo = async (forceBuiltIn = false) => {
    if (!studyMaterial) return;
    try {
      if (videoJob?.jobId) {
        const res = await fetch(`/api/video/jobs/${encodeURIComponent(videoJob.jobId)}/retry`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ forceBuiltIn }),
        });
        if (res.ok) {
          const updated = (await res.json()) as VideoJobMetadata;
          setVideoJob(updated);
          return;
        }
      }
      // Fallback: recreate fresh job from the lesson storyboard
      const res = await fetch('/api/video/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: studyMaterial.topic,
          subject: studyMaterial.subject,
          classLevel: studyMaterial.classLevel,
          videoPlan: studyMaterial.videoPlan,
          forceBuiltIn,
        }),
      });
      if (res.ok) {
        const created = (await res.json()) as VideoJobMetadata;
        setVideoJob(created);
      }
    } catch {
      // Leave written explanation intact if retry request fails
    }
  };

  const handleSwitchNewtonLaw = (law: NewtonLawKey) => {
    const labels: Record<NewtonLawKey, string> = {
      first: "Playing saved Physics video: Newton's First Law (Law of Inertia).",
      second: "Playing saved Physics video: Newton's Second Law (F = m × a).",
      third: "Playing saved Physics video: Newton's Third Law (Action & Reaction).",
    };
    setVideoJob((prev) => ({
      jobId: prev?.jobId ?? `newton_${law}_${Date.now()}`,
      status: 'ready',
      provider: 'library-curated-video',
      isBuiltInPreview: false,
      newtonLaw: law,
      statusMessage: labels[law],
      videoUrl: `/api/media/newton/${law}`,
      posterUrl: null,
      transcriptUrl: prev?.transcriptUrl ?? null,
      durationSeconds: 10,
      errorMessage: null,
      credentialsHint: null,
    }));
  };

  const handleSaveToLibrary = async () => {
    if (!studyMaterial) return;
    if (user) {
      const saved = await saveStudySessionToFirestore(
        user,
        studyMaterial,
        videoJob,
        videoWatched,
        finalQuizScore > 0 ? finalQuizScore : null,
        activeSessionId ?? undefined,
      );
      setActiveSessionId(saved.id);
      setSavedSessions((prev) => {
        const without = prev.filter((s) => s.id !== saved.id);
        return [saved, ...without];
      });
    } else {
      const nowIso = new Date().toISOString();
      const guestId = activeSessionId ?? `guest_${Date.now()}`;
      const localItem: SavedStudySession = {
        ...studyMaterial,
        id: guestId,
        ownerId: 'guest',
        videoJob,
        videoWatched,
        lastQuizScore: finalQuizScore > 0 ? finalQuizScore : null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setActiveSessionId(guestId);
      setSavedSessions((prev) => [localItem, ...prev.filter((s) => s.id !== guestId)]);
    }
  };

  const handleQuizComplete = async (score: number) => {
    setFinalQuizScore(score);
    playSoftChime(soundEnabled);
    if (user && activeSessionId && !activeSessionId.startsWith('guest_')) {
      try {
        await updateSessionScore(user.uid, activeSessionId, score, studyMaterial?.flashcards, videoWatched);
        setSavedSessions((prev) =>
          prev.map((s) => (s.id === activeSessionId ? { ...s, lastQuizScore: score, videoWatched } : s)),
        );
      } catch {
        // Non-blocking score sync
      }
    } else if (activeSessionId) {
      setSavedSessions((prev) =>
        prev.map((s) => (s.id === activeSessionId ? { ...s, lastQuizScore: score, videoWatched } : s)),
      );
    }
    setStage('thankyou');
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  };

  const handleUpdateFlashcards = (cards: FlashcardItem[]) => {
    setStudyMaterial((prev) => (prev ? { ...prev, flashcards: cards } : prev));
  };

  const handleOpenSavedSession = (session: SavedStudySession, tab: 'notes' | 'flashcards') => {
    setStudyMaterial({
      topic: session.topic,
      studentDoubt: session.studentDoubt,
      subject: session.subject,
      classLevel: session.classLevel,
      summary: session.summary,
      explanationSteps: session.explanationSteps,
      keyTerms: session.keyTerms,
      analogy: session.analogy,
      realWorldExample: session.realWorldExample,
      keyTakeaways: session.keyTakeaways,
      videoPlan: session.videoPlan,
      flashcards: session.flashcards,
      quiz: session.quiz,
    });
    setVideoJob(
      session.videoJob ?? {
        jobId: `saved_${session.id}`,
        status: 'ready',
        provider: 'built-in-animated-explainer',
        isBuiltInPreview: true,
        videoUrl: null,
        posterUrl: null,
        transcriptUrl: null,
        durationSeconds: session.videoPlan.targetDurationSeconds,
        errorMessage: null,
      },
    );
    setVideoWatched(Boolean(session.videoWatched));
    setSelectedSubject(session.subject);
    setClassLevel(session.classLevel);
    setDraftPrompt(session.studentDoubt);
    setActiveSessionId(session.id);
    setFinalQuizScore(session.lastQuizScore ?? 0);
    setStudyInitialTab(tab);
    playPageTurnSound(soundEnabled);
    setStage('study');
  };

  const handleDeleteSession = async (sessionId: string) => {
    if (user && !sessionId.startsWith('guest_')) {
      await deleteUserStudySession(user.uid, sessionId);
    }
    setSavedSessions((prev) => prev.filter((s) => s.id !== sessionId));
    if (activeSessionId === sessionId) setActiveSessionId(null);
  };

  const handleSignOut = async () => {
    await signOutUser();
    setSavedSessions([]);
    setActiveSessionId(null);
  };

  // Compact context strings for Bookie (keeps exact robot Bookie experience intact)
  const bookieLessonContext = useMemo(() => {
    if (!studyMaterial) return '';
    return [
      studyMaterial.summary,
      ...studyMaterial.explanationSteps.map((s, i) => `${i + 1}. ${s.heading}: ${s.content}`),
      `Key terms: ${studyMaterial.keyTerms.map((k) => `${k.term} (${k.definition})`).join('; ')}`,
    ].join('\n');
  }, [studyMaterial]);

  const bookieVideoTranscript = useMemo(() => {
    if (!studyMaterial?.videoPlan?.scenes?.length) return '';
    return studyMaterial.videoPlan.scenes
      .map((s) => `Scene ${s.sceneNumber} [${s.onScreenText}]: ${s.narration}`)
      .join('\n');
  }, [studyMaterial]);

  return (
    <div className="min-h-screen flex flex-col bg-[#1C120E] text-[#F3E5C8]">
      <Navbar
        stage={stage}
        user={user}
        isGuest={isGuest}
        onNavigate={navigate}
        onOpenAuth={() => setAuthModalOpen(true)}
        onSignOut={() => void handleSignOut()}
      />

      <main className="flex-1 flex flex-col">
        <AnimatePresence mode="wait">
          <motion.div
            key={stage}
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="flex-1 flex flex-col"
          >
            {stage === 'welcome' && (
              <WelcomePage
                onEnterLibrary={() => navigate('library')}
                onTryDemo={handleTryDemo}
                reduceMotion={reduceMotion}
                soundEnabled={soundEnabled}
                onToggleReduceMotion={() => setReduceMotion((v) => !v)}
                onToggleSound={() => setSoundEnabled((v) => !v)}
              />
            )}

            {stage === 'library' && (
              <BookshelfPage
                selectedSubject={selectedSubject}
                classLevel={classLevel}
                reduceMotion={reduceMotion}
                onClassChange={setClassLevel}
                onOpenBook={handleOpenBook}
              />
            )}

            {stage === 'input' && (
              <InputPage
                subject={selectedSubject}
                classLevel={classLevel}
                initialPrompt={draftPrompt}
                reduceMotion={reduceMotion}
                onBackToShelf={() => navigate('library')}
                onClassChange={setClassLevel}
                onSubjectChange={setSelectedSubject}
                onLessonReady={handleLessonReady}
              />
            )}

            {stage === 'study' && studyMaterial && (
              <StudyZonePage
                material={studyMaterial}
                videoJob={videoJob}
                initialTab={studyInitialTab}
                savedSessionId={activeSessionId}
                isAuthenticated={Boolean(user)}
                soundEnabled={soundEnabled}
                reduceMotion={reduceMotion}
                onUpdateFlashcards={handleUpdateFlashcards}
                onSaveToLibrary={handleSaveToLibrary}
                onQuizComplete={(score) => void handleQuizComplete(score)}
                onAskAnotherDoubt={() => {
                  setDraftPrompt('');
                  setActiveSessionId(null);
                  navigate('input');
                }}
                onRetryVideo={handleRetryVideo}
                onSwitchNewtonLaw={handleSwitchNewtonLaw}
                onVideoWatched={() => setVideoWatched(true)}
                onQuizContextChange={handleQuizContextChange}
              />
            )}

            {stage === 'thankyou' && (
              <ThankYouPage
                topic={studyMaterial?.topic}
                subject={selectedSubject}
                classLevel={classLevel}
                score={finalQuizScore}
                videoWatched={videoWatched}
                reduceMotion={reduceMotion}
                onReturnLibrary={() => navigate('library')}
                onReviseAgain={() => {
                  if (studyMaterial) {
                    setStudyInitialTab('notes');
                    navigate('study');
                  } else {
                    navigate('library');
                  }
                }}
                onStartNewDoubt={() => {
                  setDraftPrompt('');
                  setActiveSessionId(null);
                  navigate('input');
                }}
                onViewSaved={() => navigate('my-library')}
              />
            )}

            {stage === 'my-library' && (
              <MyLibraryPage
                user={user}
                sessions={savedSessions}
                loading={sessionsLoading}
                onOpenSession={handleOpenSavedSession}
                onDeleteSession={handleDeleteSession}
                onOpenAuth={() => setAuthModalOpen(true)}
                onGoToShelf={() => navigate('library')}
              />
            )}

            {stage === 'about' && <AboutPage onEnterLibrary={() => navigate('library')} />}

            {stage === 'help' && (
              <HelpPage
                reduceMotion={reduceMotion}
                soundEnabled={soundEnabled}
                onToggleReduceMotion={() => setReduceMotion((v) => !v)}
                onToggleSound={() => setSoundEnabled((v) => !v)}
                onTryDemo={handleTryDemo}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onGoogleSignIn={async () => {
          await signInWithGoogle();
        }}
        onContinueGuest={() => setIsGuest(true)}
      />

      <BookieChatbot
        stage={stage}
        subject={stage === 'welcome' ? null : selectedSubject}
        classLevel={classLevel}
        topic={studyMaterial?.topic ?? ''}
        studentDoubt={studyMaterial?.studentDoubt ?? draftPrompt}
        lessonContext={bookieLessonContext}
        videoTranscript={bookieVideoTranscript}
        isQuizActive={quizCtx.isQuizActive}
        activeQuizQuestion={quizCtx.activeQuizQuestion}
        reduceMotion={reduceMotion}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LibraryApp />
    </ErrorBoundary>
  );
}
