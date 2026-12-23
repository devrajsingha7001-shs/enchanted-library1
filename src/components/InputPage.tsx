import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  Eraser,
  HelpCircle,
  Loader2,
  Mic,
  MicOff,
  Sparkles,
} from 'lucide-react';
import { motion } from 'framer-motion';
import {
  DEMO_TOPICS,
  SUBJECT_EXAMPLE_PROMPTS,
  SUBJECT_LIST,
  getBookBySubject,
} from '../data/books';
import { LIBRARY_IMAGES } from '../data/assets';
import type {
  ClassLevel,
  ClarificationResponse,
  StudyMaterial,
  SubjectName,
  VideoJobMetadata,
} from '../types';
import { BLUEPRINT_LIMITS } from '../utils/validation';
import { ClassSelectorButton } from './ClassSelectorButton';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

interface InputPageProps {
  subject: SubjectName;
  classLevel: ClassLevel;
  initialPrompt: string;
  reduceMotion: boolean;
  onBackToShelf: () => void;
  onClassChange: (cls: ClassLevel) => void;
  onSubjectChange: (subject: SubjectName) => void;
  onLessonReady: (material: StudyMaterial, videoJob: VideoJobMetadata | null) => void;
}

const LOADING_MESSAGES = [
  'Understanding your doubt...',
  'Preparing a simple explanation...',
  'Planning the animated lesson...',
  'Creating your learning video...',
];

export function InputPage({
  subject,
  classLevel,
  initialPrompt,
  reduceMotion,
  onBackToShelf,
  onClassChange,
  onSubjectChange,
  onLessonReady,
}: InputPageProps) {
  const bookMeta = getBookBySubject(subject);
  const [doubt, setDoubt] = useState(initialPrompt);
  const [error, setError] = useState<string | null>(null);
  const [clarification, setClarification] = useState<ClarificationResponse | null>(null);
  const [generating, setGenerating] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);

  // Voice-to-text state for Topic or Doubt textarea
  const [isListening, setIsListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const baseDraftRef = useRef('');
  const finalTranscriptRef = useRef('');

  const stopVoiceInput = () => {
    const rec = recognitionRef.current;
    if (rec) {
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.stop();
      } catch {
        // Already stopped
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
  };

  const toggleVoiceInput = () => {
    if (isListening) {
      stopVoiceInput();
      setVoiceNote(null);
      return;
    }

    const RecognitionCtor = getSpeechRecognitionCtor();
    if (!RecognitionCtor) {
      setVoiceNote('Voice-to-text is not supported in this browser. Try Chrome or Edge.');
      return;
    }

    try {
      const recognition = new RecognitionCtor();
      recognition.lang = 'en-IN';
      recognition.continuous = true;
      recognition.interimResults = true;

      baseDraftRef.current = doubt.trim();
      finalTranscriptRef.current = '';

      recognition.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const chunk = result[0]?.transcript ?? '';
          if (result.isFinal) {
            finalTranscriptRef.current += `${chunk} `;
          } else {
            interim += chunk;
          }
        }
        const spoken = `${finalTranscriptRef.current}${interim}`.trim();
        const combined = baseDraftRef.current ? `${baseDraftRef.current} ${spoken}`.trim() : spoken;
        setDoubt(combined.slice(0, BLUEPRINT_LIMITS.DOUBT_MAX_LEN));
        setError(null);
        setClarification(null);
      };

      recognition.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setVoiceNote('Microphone access was blocked. Allow microphone permission to speak your doubt.');
        } else if (event.error === 'no-speech') {
          setVoiceNote('No speech detected. Tap Voice and try again.');
        } else if (event.error !== 'aborted') {
          setVoiceNote('Could not capture voice right now. Please try again or type your doubt.');
        }
        setIsListening(false);
        recognitionRef.current = null;
      };

      recognition.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      setVoiceNote('Listening… speak your topic or doubt clearly.');
      setIsListening(true);
      recognition.start();
    } catch {
      setVoiceNote('Could not start the microphone. Please check browser permissions.');
      setIsListening(false);
    }
  };

  useEffect(() => {
    return () => {
      stopVoiceInput();
    };
  }, []);

  // Sync draft when navigated from Try Demo
  useEffect(() => {
    if (initialPrompt) {
      setDoubt(initialPrompt);
    }
  }, [initialPrompt]);

  // Cycle book-themed progress messages while AI prepares explanation & storyboard
  useEffect(() => {
    if (!generating) return;
    setLoadingStep(0);
    const id = window.setInterval(() => {
      setLoadingStep((prev) => (prev + 1) % LOADING_MESSAGES.length);
    }, 1600);
    return () => window.clearInterval(id);
  }, [generating]);

  const examples = SUBJECT_EXAMPLE_PROMPTS[subject] ?? SUBJECT_EXAMPLE_PROMPTS.Biology;

  const handleSubmit = async (overrideText?: string) => {
    if (isListening) {
      stopVoiceInput();
      setVoiceNote(null);
    }
    const trimmed = (overrideText ?? doubt).trim();
    if (trimmed.length < BLUEPRINT_LIMITS.DOUBT_MIN_LEN) {
      setError('Please type a topic name or describe your doubt before continuing.');
      setClarification(null);
      return;
    }
    if (trimmed.length > BLUEPRINT_LIMITS.DOUBT_MAX_LEN) {
      setError(`Please keep your topic or doubt under ${BLUEPRINT_LIMITS.DOUBT_MAX_LEN} characters.`);
      setClarification(null);
      return;
    }

    setError(null);
    setClarification(null);
    setGenerating(true);

    try {
      const res = await fetch('/api/study/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topicOrDoubt: trimmed,
          subject,
          classLevel,
        }),
      });
      const json = (await res.json()) as {
        status?: 'ready' | 'clarification';
        question?: string;
        suggestedTopics?: string[];
        explanation?: StudyMaterial;
        videoJob?: VideoJobMetadata;
        message?: string;
      };

      if (!res.ok) {
        setError(json.message || 'Could not prepare your explanation right now. Please retry.');
        return;
      }

      if (json.status === 'clarification') {
        setClarification({
          status: 'clarification',
          question:
            json.question ||
            `Could you clarify which specific ${subject} concept you would like to understand?`,
          suggestedTopics: Array.isArray(json.suggestedTopics) ? json.suggestedTopics : [],
        });
        return;
      }

      if (
        !json.explanation ||
        !json.explanation.summary ||
        !json.explanation.explanationSteps?.length ||
        !json.explanation.keyTakeaways ||
        json.explanation.keyTakeaways.length !== 3 ||
        !json.explanation.videoPlan ||
        !json.explanation.flashcards?.length ||
        json.explanation.quiz?.length !== 3
      ) {
        setError('Received an incomplete lesson from the server. Please retry.');
        return;
      }

      onLessonReady(json.explanation, json.videoJob ?? null);
    } catch {
      setError('Unable to reach the AI study service right now. Please check your connection and retry.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <section className="relative min-h-[calc(100vh-4rem)] w-full py-8 px-4 sm:px-6 lg:px-8 flex flex-col justify-center">
      {/* Warm scholar desk backdrop (unchanged) */}
      <div className="fixed inset-0 -z-10">
        <img
          src={LIBRARY_IMAGES.readingDesk}
          alt="Dark walnut study desk illuminated by brass lamp"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(22,14,10,0.82) 0%, rgba(28,18,14,0.72) 55%, rgba(18,11,8,0.9) 100%)',
          }}
        />
      </div>

      <div className="max-w-5xl w-full mx-auto">
        <button
          type="button"
          onClick={onBackToShelf}
          className="inline-flex items-center gap-1.5 text-sm text-[#D4AF67] hover:text-[#E5C98B] mb-5 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back to Bookshelf</span>
        </button>

        {/* Realistic Open Parchment Book Spread (exact same styling & layout) */}
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="relative p-2 sm:p-3 shadow-2xl border border-[#D4AF67]/40"
          style={{ backgroundColor: bookMeta.coverColor }}
        >
          <div className="parchment-surface relative grid grid-cols-1 lg:grid-cols-12 min-h-[520px] shadow-inner">
            {/* Subtle center book spine gutter */}
            <div className="hidden lg:block absolute inset-y-0 left-[41.66%] w-12 -translate-x-1/2 book-gutter pointer-events-none z-10" />

            {/* Left Page: Book Metadata, Class & Subject Selectors, Demo Topics */}
            <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between border-b lg:border-b-0 border-[#2B1B14]/15">
              <div>
                <div className="flex items-center gap-2 text-xs text-[#5C4334]">
                  <span>Volume {bookMeta.romanIndex}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-[#2B1B14]">{subject}</span>
                </div>

                <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2B1B14] mt-2 leading-tight">
                  What Would You Like to Understand?
                </h1>
                <p className="text-sm text-[#5C4334] mt-2 leading-relaxed">
                  Type a topic or describe the doubt that&apos;s confusing you.
                </p>

                {/* Class Selector */}
                <div className="mt-6">
                  <span className="block text-xs font-semibold text-[#5C4334] mb-2">Class Level</span>
                  <ClassSelectorButton
                    value={classLevel}
                    onChange={onClassChange}
                    variant="parchment"
                  />
                </div>

                {/* Subject Switcher (preserves entered doubt) */}
                <div className="mt-5">
                  <label htmlFor="subject-selector" className="block text-xs font-semibold text-[#5C4334] mb-2">
                    Subject Book
                  </label>
                  <select
                    id="subject-selector"
                    value={subject}
                    onChange={(e) => {
                      onSubjectChange(e.target.value as SubjectName);
                      setClarification(null);
                    }}
                    className="w-full px-3.5 py-2.5 bg-[#FAF3E3] border border-[#39251C]/25 text-sm font-medium text-[#2B1B14] focus:outline-none focus:border-[#39251C]"
                  >
                    {SUBJECT_LIST.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Try Demo quick-load topics */}
              <div className="mt-8 pt-5 border-t border-[#39251C]/15">
                <p className="text-xs font-semibold text-[#5C4334] mb-2.5">Try Demo Topics</p>
                <div className="flex flex-wrap gap-1.5">
                  {DEMO_TOPICS.map((demo) => (
                    <button
                      key={demo.subject}
                      type="button"
                      onClick={() => {
                        onSubjectChange(demo.subject);
                        onClassChange(demo.classLevel);
                        setDoubt(demo.prompt);
                        setError(null);
                        setClarification(null);
                      }}
                      className="px-2.5 py-1 text-xs border border-[#39251C]/30 text-[#2B1B14] hover:bg-[#39251C] hover:text-[#F3E5C8] transition-colors cursor-pointer"
                    >
                      {demo.subject}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Page: Clean Topic / Doubt Input Surface */}
            <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between">
              <div className="flex flex-col flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <label htmlFor="topic-doubt-input" className="text-xs font-semibold text-[#5C4334]">
                    Topic or Doubt ({classLevel} · {subject})
                  </label>
                  <div className="flex items-center gap-2.5 text-xs text-[#5C4334] tabular-nums">
                    <button
                      type="button"
                      onClick={toggleVoiceInput}
                      disabled={generating}
                      aria-label={isListening ? 'Stop voice typing' : 'Speak topic or doubt'}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 border text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                        isListening
                          ? 'bg-[#7C2838] border-[#7C2838] text-[#F3E5C8]'
                          : 'bg-[#FAF3E3] border-[#39251C]/30 text-[#2B1B14] hover:bg-[#39251C] hover:text-[#F3E5C8]'
                      }`}
                    >
                      {isListening ? (
                        <>
                          <MicOff className="w-3.5 h-3.5" />
                          <span>Stop</span>
                        </>
                      ) : (
                        <>
                          <Mic className="w-3.5 h-3.5" />
                          <span>Voice</span>
                        </>
                      )}
                    </button>
                    <span>
                      {doubt.length.toLocaleString()} / {BLUEPRINT_LIMITS.DOUBT_MAX_LEN.toLocaleString()} chars
                    </span>
                    {doubt.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          if (isListening) stopVoiceInput();
                          setDoubt('');
                          setError(null);
                          setVoiceNote(null);
                          setClarification(null);
                        }}
                        className="inline-flex items-center gap-1 text-[#542B40] hover:underline cursor-pointer"
                      >
                        <Eraser className="w-3.5 h-3.5" />
                        <span>Clear</span>
                      </button>
                    )}
                  </div>
                </div>

                {voiceNote && (
                  <p
                    className={`mb-2 text-[11px] font-medium inline-flex items-center gap-1.5 ${
                      isListening ? 'text-[#7C2838]' : 'text-[#5C4334]'
                    }`}
                  >
                    {isListening && (
                      <span className="w-2 h-2 rounded-full bg-[#7C2838] animate-pulse shrink-0" aria-hidden="true" />
                    )}
                    <span>{voiceNote}</span>
                  </p>
                )}

                <textarea
                  id="topic-doubt-input"
                  value={doubt}
                  onChange={(e) => {
                    setDoubt(e.target.value);
                    if (clarification) setClarification(null);
                  }}
                  placeholder="Type or click Voice to speak your topic or doubt... e.g. Explain Newton's First Law in simple words."
                  rows={8}
                  className="flex-1 w-full p-4 bg-[#FAF3E3] border border-[#39251C]/25 text-sm sm:text-[15px] text-[#2B1B14] placeholder:text-[#5C4334]/55 leading-relaxed focus:outline-none focus:border-[#39251C] resize-y"
                />

                {/* Clickable Example Prompts for Selected Subject (fills input, does not auto-submit) */}
                <div className="mt-4">
                  <p className="text-[11px] font-semibold text-[#5C4334] mb-2">
                    Example {subject} prompts (click to fill):
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {examples.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => {
                          setDoubt(prompt);
                          setError(null);
                          setClarification(null);
                        }}
                        className="px-2.5 py-1 text-left text-[11px] bg-[#FAF3E3] border border-[#39251C]/25 text-[#2B1B14] hover:bg-[#39251C] hover:text-[#F3E5C8] transition-colors cursor-pointer"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Clarification banner for vague/ambiguous inputs */}
              {clarification && (
                <div className="mt-4 p-4 border border-[#9E8048]/55 bg-[#FAF3E3] text-sm text-[#2B1B14]">
                  <div className="flex items-start gap-2">
                    <HelpCircle className="w-4 h-4 text-[#542B40] mt-0.5 shrink-0" />
                    <div>
                      <p className="font-semibold text-[#542B40]">A quick clarification</p>
                      <p className="mt-1 text-xs sm:text-sm leading-relaxed">{clarification.question}</p>
                      {clarification.suggestedTopics.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {clarification.suggestedTopics.map((suggestion) => (
                            <button
                              key={suggestion}
                              type="button"
                              onClick={() => {
                                setDoubt(suggestion);
                                setClarification(null);
                              }}
                              className="px-2.5 py-1 text-xs border border-[#39251C]/35 bg-[#E9D7B2]/60 text-[#2B1B14] hover:bg-[#39251C] hover:text-[#F3E5C8] transition-colors cursor-pointer"
                            >
                              {suggestion}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Error banner with retry */}
              {error && (
                <div className="mt-4 p-3 border border-[#7C2838]/40 bg-[#7C2838]/10 text-xs sm:text-sm text-[#5B1E2A] flex items-center justify-between gap-3">
                  <span>{error}</span>
                  <button
                    type="button"
                    onClick={() => void handleSubmit()}
                    className="text-xs font-semibold underline shrink-0 cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              )}

              {/* Primary Action / Progress Bar */}
              <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                {generating ? (
                  <div className="flex items-center gap-3 text-sm font-medium text-[#173D35]">
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span>{LOADING_MESSAGES[loadingStep]}</span>
                  </div>
                ) : (
                  <p className="text-xs text-[#5C4334]">
                    Generates explanation, animated lesson, flashcards &amp; 3-question quiz.
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => void handleSubmit()}
                  disabled={generating}
                  className="px-7 py-3 bg-[#173D35] text-[#F3E5C8] text-sm font-semibold hover:bg-[#215247] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-4 h-4 text-[#D4AF67]" />
                  <span>{generating ? 'Preparing...' : 'Explain This & Create Video'}</span>
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
