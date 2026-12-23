import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  orderBy,
  limit,
  serverTimestamp,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  ExplanationStep,
  FlashcardItem,
  KeyTerm,
  SavedStudySession,
  StudyMaterial,
  VideoJobMetadata,
  VideoPlan,
} from '../types';
import { BLUEPRINT_LIMITS, clampString } from '../utils/validation';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

function toIsoString(val: unknown): string {
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as Timestamp).toDate === 'function') {
    return (val as Timestamp).toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  await upsertUserProfile(result.user);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await firebaseSignOut(auth);
}

export async function upsertUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const displayName = clampString(
    user.displayName || user.email?.split('@')[0] || 'Student Scholar',
    BLUEPRINT_LIMITS.DISPLAY_NAME_MAX_LEN,
  );
  const email = user.email ? clampString(user.email, BLUEPRINT_LIMITS.EMAIL_MAX_LEN) : undefined;
  const photoURL = user.photoURL ? clampString(user.photoURL, BLUEPRINT_LIMITS.PHOTO_URL_MAX_LEN) : undefined;

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        uid: user.uid,
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (email) payload.email = email;
      if (photoURL) payload.photoURL = photoURL;
      await setDoc(ref, payload);
    } else {
      const payload: Record<string, unknown> = {
        displayName,
        updatedAt: serverTimestamp(),
      };
      if (email) payload.email = email;
      if (photoURL) payload.photoURL = photoURL;
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveStudySessionToFirestore(
  user: User,
  material: StudyMaterial,
  videoJob: VideoJobMetadata | null,
  videoWatched: boolean,
  lastQuizScore: number | null,
  existingId?: string,
): Promise<SavedStudySession> {
  await upsertUserProfile(user);

  const sessionId =
    existingId && BLUEPRINT_LIMITS.UID_PATTERN.test(existingId)
      ? existingId
      : `sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const path = `users/${user.uid}/studySessions/${sessionId}`;
  const ref = doc(db, 'users', user.uid, 'studySessions', sessionId);

  const topic = clampString(material.topic || `${material.subject} Lesson`, BLUEPRINT_LIMITS.TOPIC_MAX_LEN);
  const studentDoubt = clampString(material.studentDoubt || topic, BLUEPRINT_LIMITS.DOUBT_MAX_LEN);
  const summary = clampString(material.summary, BLUEPRINT_LIMITS.SUMMARY_MAX_LEN);
  const explanationSteps: ExplanationStep[] = material.explanationSteps
    .slice(0, BLUEPRINT_LIMITS.EXPLANATION_STEPS_MAX)
    .map((s) => ({ heading: s.heading.trim(), content: s.content.trim() }));
  const keyTerms: KeyTerm[] = material.keyTerms
    .slice(0, BLUEPRINT_LIMITS.KEY_TERMS_MAX)
    .map((k) => ({ term: k.term.trim(), definition: k.definition.trim() }));
  const keyTakeaways = material.keyTakeaways.slice(0, BLUEPRINT_LIMITS.KEY_TAKEAWAYS_EXACT).map((s) => s.trim());
  const videoPlan: VideoPlan = {
    title: material.videoPlan.title.trim(),
    targetDurationSeconds: material.videoPlan.targetDurationSeconds,
    narration: material.videoPlan.narration.trim(),
    scenes: material.videoPlan.scenes.slice(0, BLUEPRINT_LIMITS.VIDEO_SCENES_MAX),
  };
  const flashcards = material.flashcards.slice(0, BLUEPRINT_LIMITS.FLASHCARDS_MAX).map((c) => ({
    question: c.question.trim(),
    answer: c.answer.trim(),
    status: c.status ?? 'unseen',
  }));
  const quiz = material.quiz.slice(0, BLUEPRINT_LIMITS.QUIZ_EXACT).map((q) => ({
    question: q.question.trim(),
    ...(Array.isArray(q.options) && q.options.length === 4
      ? {
          options: q.options.map((opt) => opt.trim()),
          correctIndex:
            typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex <= 3
              ? q.correctIndex
              : 0,
        }
      : {}),
    expectedAnswer: q.expectedAnswer.trim(),
    keywords: q.keywords.slice(0, 6).map((k) => k.trim()),
    explanation: q.explanation.trim(),
  }));

  const safeScore = lastQuizScore !== null ? Math.max(0, Math.min(3, lastQuizScore)) : null;

  try {
    const existingSnap = existingId ? await getDoc(ref) : null;
    if (existingSnap && existingSnap.exists()) {
      await updateDoc(ref, {
        lastQuizScore: safeScore,
        flashcards,
        videoWatched,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: user.uid,
        topic,
        studentDoubt,
        subject: material.subject,
        classLevel: material.classLevel,
        summary,
        explanationSteps,
        keyTerms,
        analogy: material.analogy.trim(),
        realWorldExample: material.realWorldExample.trim(),
        keyTakeaways,
        videoPlan,
        videoJob: videoJob
          ? {
              jobId: videoJob.jobId,
              status: videoJob.status,
              provider: videoJob.provider,
              isBuiltInPreview: videoJob.isBuiltInPreview,
              newtonLaw: videoJob.newtonLaw ?? null,
              videoUrl: videoJob.videoUrl,
              posterUrl: null,
              transcriptUrl: videoJob.transcriptUrl,
              durationSeconds: videoJob.durationSeconds,
              errorMessage: videoJob.errorMessage,
            }
          : null,
        videoWatched,
        flashcards,
        quiz,
        lastQuizScore: safeScore,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const nowIso = new Date().toISOString();
    return {
      id: sessionId,
      ownerId: user.uid,
      topic,
      studentDoubt,
      subject: material.subject,
      classLevel: material.classLevel,
      summary,
      explanationSteps,
      keyTerms,
      analogy: material.analogy.trim(),
      realWorldExample: material.realWorldExample.trim(),
      keyTakeaways,
      videoPlan,
      videoJob,
      videoWatched,
      flashcards,
      quiz,
      lastQuizScore: safeScore,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listUserStudySessions(uid: string): Promise<SavedStudySession[]> {
  const path = `users/${uid}/studySessions`;
  try {
    const colRef = collection(db, 'users', uid, 'studySessions');
    const q = query(colRef, orderBy('updatedAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      // Gracefully map any older paragraph-based sessions without crashing
      const legacyNotes = Array.isArray(d.shortNotes) ? (d.shortNotes as string[]) : [];
      const legacyCheat = Array.isArray(d.cheatSheet) ? (d.cheatSheet as string[]) : [];
      const explanationSteps: ExplanationStep[] = Array.isArray(d.explanationSteps)
        ? (d.explanationSteps as ExplanationStep[])
        : legacyNotes.map((n, idx) => ({ heading: `Point ${idx + 1}`, content: String(n) }));
      const keyTakeaways: string[] = Array.isArray(d.keyTakeaways)
        ? (d.keyTakeaways as string[])
        : legacyCheat.slice(0, 3);
      const summary = typeof d.summary === 'string' && d.summary.trim()
        ? d.summary
        : legacyCheat[0] || String(d.originalParagraph ?? '');
      const studentDoubt = typeof d.studentDoubt === 'string' && d.studentDoubt.trim()
        ? d.studentDoubt
        : String(d.topic ?? '');
      const fallbackPlan: VideoPlan = {
        title: String(d.topic ?? 'Saved Lesson'),
        targetDurationSeconds: 60,
        narration: summary,
        scenes: [
          {
            sceneNumber: 1,
            onScreenText: String(d.topic ?? 'Key Concept'),
            visualDescription: 'Summary view of your saved lesson.',
            narration: summary || 'Review your saved study notes below.',
            diagramOrMotionNotes: 'Title card fade in.',
            durationSeconds: 15,
          },
        ],
      };

      return {
        id: docSnap.id,
        ownerId: String(d.ownerId ?? uid),
        topic: String(d.topic ?? 'Untitled Lesson'),
        studentDoubt,
        subject: d.subject,
        classLevel: d.classLevel,
        summary,
        explanationSteps,
        keyTerms: Array.isArray(d.keyTerms) ? (d.keyTerms as KeyTerm[]) : [],
        analogy: typeof d.analogy === 'string' ? d.analogy : '',
        realWorldExample: typeof d.realWorldExample === 'string' ? d.realWorldExample : '',
        keyTakeaways,
        videoPlan:
          d.videoPlan && typeof d.videoPlan === 'object' && Array.isArray((d.videoPlan as VideoPlan).scenes)
            ? (d.videoPlan as VideoPlan)
            : fallbackPlan,
        videoJob: (d.videoJob as VideoJobMetadata | null | undefined) ?? null,
        videoWatched: Boolean(d.videoWatched),
        flashcards: Array.isArray(d.flashcards) ? (d.flashcards as FlashcardItem[]) : [],
        quiz: Array.isArray(d.quiz) ? d.quiz : [],
        lastQuizScore: typeof d.lastQuizScore === 'number' ? d.lastQuizScore : null,
        createdAt: toIsoString(d.createdAt),
        updatedAt: toIsoString(d.updatedAt),
      } as SavedStudySession;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateSessionScore(
  uid: string,
  sessionId: string,
  score: number,
  flashcards?: FlashcardItem[],
  videoWatched?: boolean,
): Promise<void> {
  const path = `users/${uid}/studySessions/${sessionId}`;
  const ref = doc(db, 'users', uid, 'studySessions', sessionId);
  try {
    const updateData: Record<string, unknown> = {
      lastQuizScore: Math.max(0, Math.min(3, score)),
      updatedAt: serverTimestamp(),
    };
    if (typeof videoWatched === 'boolean') {
      updateData.videoWatched = videoWatched;
    }
    if (flashcards && flashcards.length >= BLUEPRINT_LIMITS.FLASHCARDS_MIN) {
      updateData.flashcards = flashcards.slice(0, BLUEPRINT_LIMITS.FLASHCARDS_MAX).map((c) => ({
        question: c.question.trim(),
        answer: c.answer.trim(),
        status: c.status ?? 'unseen',
      }));
    }
    await updateDoc(ref, updateData);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserStudySession(uid: string, sessionId: string): Promise<void> {
  const path = `users/${uid}/studySessions/${sessionId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'studySessions', sessionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
