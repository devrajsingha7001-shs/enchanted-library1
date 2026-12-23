export type SubjectName =
  | 'History'
  | 'Economics'
  | 'Biology'
  | 'Physics'
  | 'Chemistry'
  | 'Mathematics'
  | 'Geography'
  | 'Computer Science'
  | 'Political Science'
  | 'Sociology'
  | 'Business Studies'
  | 'English';

export type ClassLevel =
  | 'Class 5'
  | 'Class 6'
  | 'Class 7'
  | 'Class 8'
  | 'Class 9'
  | 'Class 10'
  | 'Class 11'
  | 'Class 12';

export const CLASS_LEVELS: ClassLevel[] = [
  'Class 5',
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12',
];

export type AppStage =
  | 'welcome'
  | 'library'
  | 'input'
  | 'study'
  | 'thankyou'
  | 'my-library'
  | 'about'
  | 'help';

export type FlashcardStatus = 'unseen' | 'known' | 'revise';

export interface FlashcardItem {
  question: string;
  answer: string;
  status?: FlashcardStatus;
}

export interface QuizQuestion {
  question: string;
  options?: string[];
  correctIndex?: number;
  expectedAnswer: string;
  keywords: string[];
  explanation: string;
}

export interface QuizEvaluation {
  verdict: 'correct' | 'partial' | 'incorrect';
  isCorrect: boolean;
  scoreContribution: number;
  feedback: string;
  matchedKeywords: string[];
  missingKeywords: string[];
  explanation: string;
  expectedAnswer: string;
  studentAnswer: string;
}

export interface ExplanationStep {
  heading: string;
  content: string;
}

export interface KeyTerm {
  term: string;
  definition: string;
}

export type VideoVisualType =
  | 'concept_flow'
  | 'formula_spotlight'
  | 'comparison_scale'
  | 'cycle_loop'
  | 'chart_bars'
  | 'real_life_example'
  | 'timeline';

export type VideoCharacterMood =
  | 'explaining'
  | 'excited'
  | 'thinking'
  | 'celebrating'
  | 'curious';

export type VideoTransitionStyle =
  | 'halftone_wipe'
  | 'diagonal_slice'
  | 'panel_pop'
  | 'zoom_burst';

export interface VideoScene {
  sceneNumber: number;
  visualDescription: string;
  onScreenText: string;
  narration: string;
  diagramOrMotionNotes: string;
  durationSeconds?: number;
  visualType?: VideoVisualType;
  highlightText?: string;
  characterMood?: VideoCharacterMood;
  transitionStyle?: VideoTransitionStyle;
  diagramLabels?: string[];
}

export interface VideoPlan {
  title: string;
  targetDurationSeconds: number;
  narration: string;
  scenes: VideoScene[];
}

export type VideoJobStatus = 'queued' | 'preparing_scenes' | 'rendering' | 'ready' | 'failed';

export type NewtonLawKey = 'first' | 'second' | 'third';

export interface VideoJobMetadata {
  jobId: string;
  status: VideoJobStatus;
  provider: string;
  isBuiltInPreview: boolean;
  newtonLaw?: NewtonLawKey | null;
  statusMessage?: string;
  videoUrl: string | null;
  posterUrl: string | null;
  transcriptUrl: string | null;
  durationSeconds: number | null;
  errorMessage: string | null;
  credentialsHint?: string | null;
}

export interface StudyMaterial {
  topic: string;
  studentDoubt: string;
  subject: SubjectName;
  classLevel: ClassLevel;
  summary: string;
  explanationSteps: ExplanationStep[];
  keyTerms: KeyTerm[];
  analogy: string;
  realWorldExample: string;
  keyTakeaways: string[];
  videoPlan: VideoPlan;
  flashcards: FlashcardItem[];
  quiz: QuizQuestion[];
}

export interface ClarificationResponse {
  status: 'clarification';
  question: string;
  suggestedTopics: string[];
}

export interface SavedStudySession extends StudyMaterial {
  id: string;
  ownerId: string;
  videoJob?: VideoJobMetadata | null;
  videoWatched?: boolean;
  lastQuizScore: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface BookMeta {
  id: string;
  subject: SubjectName;
  defaultClass: ClassLevel;
  coverColor: string;
  spineAccent: string;
  tagline: string;
  romanIndex: string;
  emblem:
    | 'scroll'
    | 'scales'
    | 'leaf'
    | 'atom'
    | 'flask'
    | 'compass'
    | 'globe'
    | 'circuit'
    | 'pillar'
    | 'users'
    | 'briefcase'
    | 'quill';
}

export interface DemoTopic {
  subject: SubjectName;
  classLevel: ClassLevel;
  title: string;
  prompt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  videoUrl?: string | null;
  videoTitle?: string | null;
  videoLaw?: NewtonLawKey | null;
}
