import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookText,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FilePlus2,
  FileText,
  HelpCircle,
  Layers,
  Lightbulb,
  Loader2,
  RotateCcw,
  Shuffle,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { LIBRARY_IMAGES } from '../data/assets';
import { getBookBySubject } from '../data/books';
import type {
  FlashcardItem,
  NewtonLawKey,
  QuizEvaluation,
  StudyMaterial,
  VideoJobMetadata,
} from '../types';
import { playPageTurnSound, playSoftChime } from '../utils/audio';
import { ExplainerVideoPlayer } from './ExplainerVideoPlayer';

type StudyTab = 'notes' | 'flashcards' | 'quiz';

interface StudyZonePageProps {
  material: StudyMaterial;
  videoJob: VideoJobMetadata | null;
  initialTab?: StudyTab;
  savedSessionId: string | null;
  isAuthenticated: boolean;
  soundEnabled: boolean;
  reduceMotion: boolean;
  onUpdateFlashcards: (cards: FlashcardItem[]) => void;
  onSaveToLibrary: () => Promise<void>;
  onQuizComplete: (finalScore: number) => void;
  onAskAnotherDoubt: () => void;
  onRetryVideo: (forceBuiltIn?: boolean) => Promise<void>;
  onSwitchNewtonLaw?: (law: NewtonLawKey) => void;
  onVideoWatched: () => void;
  onQuizContextChange: (ctx: { isQuizActive: boolean; activeQuizQuestion: string }) => void;
}

export function StudyZonePage({
  material,
  videoJob,
  initialTab = 'notes',
  savedSessionId,
  isAuthenticated,
  soundEnabled,
  reduceMotion,
  onUpdateFlashcards,
  onSaveToLibrary,
  onQuizComplete,
  onAskAnotherDoubt,
  onRetryVideo,
  onSwitchNewtonLaw,
  onVideoWatched,
  onQuizContextChange,
}: StudyZonePageProps) {
  const bookMeta = getBookBySubject(material.subject);
  const [activeTab, setActiveTab] = useState<StudyTab>(initialTab);
  const [transcriptOpen, setTranscriptOpen] = useState(false);

  // Study tools feedback
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Flashcards state
  const [cards, setCards] = useState<FlashcardItem[]>(material.flashcards);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    setCards(material.flashcards);
    setCardIndex(0);
    setFlipped(false);
  }, [material]);

  // MCQ Quiz state (instant feedback on click)
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedOptions, setSelectedOptions] = useState<Array<number | null>>([null, null, null]);
  const [evaluations, setEvaluations] = useState<Array<QuizEvaluation | null>>([null, null, null]);

  useEffect(() => {
    setQuizIndex(0);
    setSelectedOptions([null, null, null]);
    setEvaluations([null, null, null]);
  }, [material]);

  const currentQuestion = material.quiz[quizIndex];
  const currentSelectedOption = selectedOptions[quizIndex];
  const currentEval = evaluations[quizIndex];

  // Build 4 clean MCQ choices (with graceful fallback for older saved non-MCQ lessons)
  const mcqOptions = useMemo(() => {
    if (!currentQuestion) return { options: [] as string[], correctIndex: 0 };
    if (Array.isArray(currentQuestion.options) && currentQuestion.options.length === 4) {
      const safeIdx =
        typeof currentQuestion.correctIndex === 'number' &&
        currentQuestion.correctIndex >= 0 &&
        currentQuestion.correctIndex <= 3
          ? currentQuestion.correctIndex
          : Math.max(
              0,
              currentQuestion.options.findIndex(
                (opt) => opt.trim().toLowerCase() === currentQuestion.expectedAnswer.trim().toLowerCase(),
              ),
            );
      return { options: currentQuestion.options, correctIndex: safeIdx };
    }
    // Fallback for older saved sessions created before MCQ update
    const correct = currentQuestion.expectedAnswer.trim();
    const distractorPool = [
      ...material.quiz
        .filter((_, idx) => idx !== quizIndex)
        .map((q) => q.expectedAnswer.trim()),
      ...material.keyTerms.map((k) => k.definition.trim()),
      'None of the other options apply here.',
      'Cannot be determined from this concept.',
    ].filter((d) => d && d.toLowerCase() !== correct.toLowerCase());
    const uniqueDistractors: string[] = [];
    for (const item of distractorPool) {
      if (!uniqueDistractors.some((u) => u.toLowerCase() === item.toLowerCase())) {
        uniqueDistractors.push(item);
      }
      if (uniqueDistractors.length === 3) break;
    }
    const targetIdx = quizIndex % 4;
    const built = [...uniqueDistractors];
    built.splice(targetIdx, 0, correct);
    return { options: built.slice(0, 4), correctIndex: targetIdx };
  }, [currentQuestion, material.keyTerms, material.quiz, quizIndex]);

  // Keep Bookie aware whether a quiz question is currently unanswered
  useEffect(() => {
    const active = activeTab === 'quiz' && Boolean(currentQuestion) && currentEval === null;
    onQuizContextChange({
      isQuizActive: active,
      activeQuizQuestion: active ? currentQuestion.question : '',
    });
    return () => {
      onQuizContextChange({ isQuizActive: false, activeQuizQuestion: '' });
    };
  }, [activeTab, currentQuestion, currentEval, onQuizContextChange]);

  // Stop speech when leaving page
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const totalScore = useMemo(() => {
    return evaluations.reduce((sum, ev) => sum + (ev ? ev.scoreContribution : 0), 0);
  }, [evaluations]);

  const allAnswered = evaluations.every((ev) => ev !== null);

  const knownCount = useMemo(
    () => cards.filter((c) => c.status === 'known').length,
    [cards],
  );

  const buildNotesText = () => {
    return [
      material.topic,
      `${material.subject} · ${material.classLevel}`,
      `Doubt: ${material.studentDoubt}`,
      '',
      '=== QUICK SUMMARY ===',
      material.summary,
      '',
      '=== STEP-BY-STEP EXPLANATION ===',
      ...material.explanationSteps.map((s, i) => `${i + 1}. ${s.heading}\n   ${s.content}`),
      '',
      '=== KEY TERMS ===',
      ...material.keyTerms.map((k) => `• ${k.term}: ${k.definition}`),
      '',
      '=== 3 KEY TAKEAWAYS ===',
      ...material.keyTakeaways.map((t, i) => `${i + 1}. ${t}`),
      '',
      '=== ANALOGY ===',
      material.analogy,
      '',
      '=== REAL-LIFE EXAMPLE ===',
      material.realWorldExample,
      '',
      '=== ANIMATED EXPLAINER TRANSCRIPT ===',
      ...material.videoPlan.scenes.map((s) => `Scene ${s.sceneNumber} (${s.onScreenText}): ${s.narration}`),
      '',
      '=== FLASHCARDS ===',
      ...cards.map((f, i) => `Q${i + 1}: ${f.question}\nA${i + 1}: ${f.answer}`),
    ].join('\n');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildNotesText());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setSaveMessage('Clipboard unavailable in this browser.');
    }
  };

  const handleDownload = () => {
    const blob = new Blob([buildNotesText()], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${material.subject.toLowerCase().replace(/\s+/g, '-')}-${material.topic
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 32)}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleSpeak = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSaveMessage('Text-to-speech is not supported in this browser.');
      return;
    }
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    const text = [
      `${material.topic}.`,
      material.summary,
      ...material.explanationSteps.map((s) => `${s.heading}. ${s.content}`),
      'Key takeaways.',
      ...material.keyTakeaways,
    ].join(' ');
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.96;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveMessage(null);
    try {
      await onSaveToLibrary();
      setSaveMessage(
        isAuthenticated
          ? 'Saved to My Library.'
          : 'Saved for this session. Sign in with Google to keep it permanently.',
      );
      window.setTimeout(() => setSaveMessage(null), 3500);
    } catch {
      setSaveMessage('Could not save right now. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const markCard = (status: 'known' | 'revise') => {
    const next = cards.map((c, idx) => (idx === cardIndex ? { ...c, status } : c));
    setCards(next);
    onUpdateFlashcards(next);
    if (cardIndex < cards.length - 1) {
      setFlipped(false);
      setCardIndex((i) => i + 1);
      playPageTurnSound(soundEnabled);
    }
  };

  const shuffleCards = () => {
    const next = [...cards];
    for (let i = next.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [next[i], next[j]] = [next[j], next[i]];
    }
    setCards(next);
    setCardIndex(0);
    setFlipped(false);
    playPageTurnSound(soundEnabled);
  };

  const handleSelectOption = (optionIndex: number) => {
    if (!currentQuestion || currentEval !== null) return;
    const isCorrect = optionIndex === mcqOptions.correctIndex;
    const chosenText = mcqOptions.options[optionIndex] ?? '';
    const rightText = mcqOptions.options[mcqOptions.correctIndex] ?? currentQuestion.expectedAnswer;
    const nextEval: QuizEvaluation = {
      verdict: isCorrect ? 'correct' : 'incorrect',
      isCorrect,
      scoreContribution: isCorrect ? 1 : 0,
      feedback: isCorrect
        ? 'Great job! You picked the right answer.'
        : `Not quite. The correct answer is: ${rightText}`,
      matchedKeywords: isCorrect ? currentQuestion.keywords : [],
      missingKeywords: isCorrect ? [] : currentQuestion.keywords,
      explanation: currentQuestion.explanation,
      expectedAnswer: rightText,
      studentAnswer: chosenText,
    };
    setSelectedOptions((prev) => prev.map((item, idx) => (idx === quizIndex ? optionIndex : item)));
    setEvaluations((prev) => prev.map((item, idx) => (idx === quizIndex ? nextEval : item)));
    playSoftChime(soundEnabled);
  };

  const handleRetryQuiz = () => {
    setSelectedOptions([null, null, null]);
    setEvaluations([null, null, null]);
    setQuizIndex(0);
  };

  const currentCard = cards[cardIndex];

  return (
    <section className="relative min-h-[calc(100vh-4rem)] w-full py-8 px-4 sm:px-6 lg:px-8">
      <div className="fixed inset-0 -z-10">
        <img
          src={LIBRARY_IMAGES.readingDesk}
          alt="Antique wooden library study desk"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(22,14,10,0.85) 0%, rgba(28,18,14,0.78) 60%, rgba(18,11,8,0.94) 100%)',
          }}
        />
      </div>

      <div className="max-w-5xl mx-auto">
        {/* Leather-bordered Parchment Notebook (exact existing styling) */}
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="p-2 sm:p-3 border border-[#D4AF67]/45 shadow-2xl"
          style={{ backgroundColor: bookMeta.coverColor }}
        >
          <div className="parchment-surface p-6 sm:p-9">
            {/* Header & Metadata */}
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-6 border-b border-[#39251C]/20">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-[#5C4334]">
                  <span>{material.subject}</span>
                  <span aria-hidden="true">·</span>
                  <span>{material.classLevel}</span>
                  <span aria-hidden="true">·</span>
                  <span>AI Learning Studio</span>
                </div>
                <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2B1B14] mt-1 leading-tight">
                  {material.topic}
                </h1>
              </div>

              {/* Clean Tab Navigation */}
              <div className="flex items-center bg-[#E7D4AF] border border-[#39251C]/20 p-1 shrink-0">
                {[
                  { id: 'notes' as const, label: 'Explanation & Video', icon: BookText },
                  { id: 'flashcards' as const, label: `Flashcards (${cards.length})`, icon: Layers },
                  { id: 'quiz' as const, label: 'Quiz (3)', icon: HelpCircle },
                ].map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setActiveTab(id);
                      playPageTurnSound(soundEnabled);
                    }}
                    className={`px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                      activeTab === id
                        ? 'bg-[#39251C] text-[#F3E5C8]'
                        : 'text-[#5C4334] hover:text-[#2B1B14]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Study Tools Bar (Section H) */}
            <div className="flex flex-wrap items-center justify-between gap-3 py-4 border-b border-[#39251C]/15">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="px-3 py-1.5 text-xs font-medium border border-[#39251C]/30 text-[#2B1B14] hover:bg-[#39251C]/10 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-[#173D35]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy Explanation'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="px-3 py-1.5 text-xs font-medium border border-[#39251C]/30 text-[#2B1B14] hover:bg-[#39251C]/10 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Notes</span>
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="px-3 py-1.5 text-xs font-medium border border-[#173D35] bg-[#173D35] text-[#F3E5C8] hover:bg-[#215247] inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Bookmark className="w-3.5 h-3.5" />}
                  <span>{savedSessionId ? 'Update Saved' : 'Save to My Library'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSpeak}
                  className="px-3 py-1.5 text-xs font-medium border border-[#39251C]/30 text-[#2B1B14] hover:bg-[#39251C]/10 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {isSpeaking ? <Square className="w-3.5 h-3.5 text-[#542B40]" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span>{isSpeaking ? 'Stop Audio' : 'Listen'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('notes');
                    setTranscriptOpen((v) => !v);
                  }}
                  className="px-3 py-1.5 text-xs font-medium border border-[#39251C]/30 text-[#2B1B14] hover:bg-[#39251C]/10 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Transcript</span>
                </button>
              </div>

              <button
                type="button"
                onClick={onAskAnotherDoubt}
                className="px-3 py-1.5 text-xs font-medium text-[#542B40] hover:text-[#2B1B14] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                <span>Ask Another Doubt</span>
              </button>
            </div>

            {saveMessage && (
              <div className="mt-4 px-4 py-2 bg-[#173D35]/10 border border-[#173D35]/30 text-xs font-medium text-[#173D35]">
                {saveMessage}
              </div>
            )}

            {/* TAB 1: EXPLANATION, ANIMATED VIDEO, KEY TERMS, ANALOGY */}
            {activeTab === 'notes' && (
              <div className="mt-6 space-y-8">
                {/* Section A: Quick Summary */}
                <div className="p-5 border border-[#39251C]/20 bg-[#FAF3E3]">
                  <p className="text-[11px] font-semibold tracking-[0.16em] text-[#5C4334] uppercase">
                    Quick Summary
                  </p>
                  <p className="mt-2 text-[15px] sm:text-base text-[#2B1B14] leading-relaxed font-medium">
                    {material.summary}
                  </p>
                </div>

                {/* Section E: Animated Explainer Video */}
                <div>
                  <h2 className="font-display text-2xl font-semibold text-[#2B1B14] mb-3">
                    Animated Explainer Video
                  </h2>
                  <ExplainerVideoPlayer
                    topic={material.topic}
                    subject={material.subject}
                    classLevel={material.classLevel}
                    videoPlan={material.videoPlan}
                    videoJob={videoJob}
                    reduceMotion={reduceMotion}
                    onRetryVideo={onRetryVideo}
                    onSwitchNewtonLaw={onSwitchNewtonLaw}
                    onVideoWatched={onVideoWatched}
                    showTranscriptDefault={transcriptOpen}
                  />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                  {/* Section B: Understand It Step by Step */}
                  <div className="lg:col-span-7 space-y-6">
                    <div>
                      <h2 className="font-display text-2xl font-semibold text-[#2B1B14] pb-2 border-b border-[#39251C]/20">
                        Understand It Step by Step
                      </h2>
                      <ol className="mt-4 space-y-4">
                        {material.explanationSteps.map((step, idx) => (
                          <li key={idx} className="flex items-start gap-3">
                            <span className="w-6 h-6 bg-[#39251C] text-[#F3E5C8] text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                              {idx + 1}
                            </span>
                            <div>
                              <h3 className="text-sm font-bold text-[#2B1B14]">{step.heading}</h3>
                              <p className="text-[14px] text-[#39251C] leading-relaxed mt-1">
                                {step.content}
                              </p>
                            </div>
                          </li>
                        ))}
                      </ol>
                    </div>

                    {/* Section D: Real-Life Example & Analogy */}
                    <div className="p-5 border border-[#542B40]/30 bg-[#542B40]/[0.06] space-y-4">
                      <div className="flex items-center gap-2">
                        <Lightbulb className="w-4 h-4 text-[#542B40]" />
                        <h2 className="font-display text-2xl font-semibold text-[#542B40]">
                          Analogy &amp; Real-Life Example
                        </h2>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold tracking-wider uppercase text-[#542B40]">
                          Illustrative Analogy
                        </p>
                        <p className="text-sm text-[#2B1B14] leading-relaxed mt-1">
                          {material.analogy}
                        </p>
                      </div>
                      <div className="pt-3 border-t border-[#542B40]/15">
                        <p className="text-[11px] font-semibold tracking-wider uppercase text-[#542B40]">
                          Real-World Application
                        </p>
                        <p className="text-sm text-[#2B1B14] leading-relaxed mt-1">
                          {material.realWorldExample}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Section C: Key Terms & Exactly 3 Key Takeaways */}
                  <div className="lg:col-span-5 space-y-6">
                    <div className="p-5 border border-[#173D35]/30 bg-[#173D35]/[0.06]">
                      <h2 className="font-display text-2xl font-semibold text-[#173D35]">
                        3 Key Takeaways
                      </h2>
                      <p className="text-xs text-[#5C4334] mt-0.5">Quickest revision before exams.</p>
                      <ul className="mt-4 space-y-3">
                        {material.keyTakeaways.slice(0, 3).map((point, idx) => (
                          <li key={idx} className="flex items-start gap-2.5 text-sm font-medium text-[#2B1B14] leading-relaxed">
                            <span className="text-[#173D35] font-bold shrink-0">•</span>
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="p-5 border border-[#39251C]/20 bg-[#FAF3E3]">
                      <h2 className="font-display text-2xl font-semibold text-[#2B1B14] pb-2 border-b border-[#39251C]/15">
                        Key Terms
                      </h2>
                      <dl className="mt-4 space-y-3">
                        {material.keyTerms.map((item, idx) => (
                          <div key={idx} className="text-sm leading-relaxed">
                            <dt className="font-bold text-[#2B1B14]">{item.term}</dt>
                            <dd className="text-[#5C4334] mt-0.5 text-[13px]">{item.definition}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  </div>
                </div>

                {/* Guided transition to Flashcards */}
                <div className="pt-4 border-t border-[#39251C]/15 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab('flashcards')}
                    className="px-6 py-2.5 bg-[#39251C] text-[#F3E5C8] text-sm font-semibold hover:bg-[#542B40] transition-colors inline-flex items-center gap-2 cursor-pointer"
                  >
                    <span>Practice Flashcards</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* TAB 2: INTERACTIVE 3D FLASHCARDS */}
            {activeTab === 'flashcards' && currentCard && (
              <div className="mt-8 flex flex-col items-center">
                <div className="w-full max-w-xl flex items-center justify-between text-xs text-[#5C4334] mb-4 tabular-nums">
                  <span>
                    Card {cardIndex + 1} of {cards.length}
                  </span>
                  <span>
                    {knownCount} Known · {cards.length - knownCount} Remaining
                  </span>
                  <button
                    type="button"
                    onClick={shuffleCards}
                    className="inline-flex items-center gap-1 text-[#2B1B14] hover:text-[#542B40] font-medium cursor-pointer"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    <span>Shuffle</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setFlipped((prev) => !prev);
                    playPageTurnSound(soundEnabled);
                  }}
                  aria-label={flipped ? 'Show question side' : 'Reveal answer side'}
                  className="perspective-1200 w-full max-w-xl h-72 sm:h-80 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF67]"
                >
                  <div
                    className={`relative w-full h-full preserve-3d transition-transform duration-500 ${
                      flipped ? 'rotate-y-180' : ''
                    }`}
                  >
                    <div className="absolute inset-0 backface-hidden border border-[#D4AF67]/60 bg-[#39251C] text-[#F3E5C8] p-8 flex flex-col items-center justify-between text-center shadow-xl">
                      <span className="text-xs tracking-[0.2em] text-[#D4AF67]">QUESTION</span>
                      <p className="font-display text-2xl sm:text-3xl font-medium leading-snug">
                        {currentCard.question}
                      </p>
                      <span className="text-xs text-[#F3E5C8]/65">Click card to reveal answer</span>
                    </div>

                    <div className="absolute inset-0 backface-hidden rotate-y-180 border border-[#39251C]/35 bg-[#FAF3E3] text-[#2B1B14] p-8 flex flex-col items-center justify-between text-center shadow-xl">
                      <span className="text-xs tracking-[0.2em] text-[#173D35] font-semibold">ANSWER</span>
                      <p className="text-base sm:text-lg font-medium leading-relaxed">
                        {currentCard.answer}
                      </p>
                      <span className="text-xs text-[#5C4334]">Click card to flip back</span>
                    </div>
                  </div>
                </button>

                <div className="mt-6 w-full max-w-xl flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={cardIndex === 0}
                      onClick={() => {
                        setFlipped(false);
                        setCardIndex((i) => Math.max(0, i - 1));
                      }}
                      className="px-3.5 py-2 border border-[#39251C]/30 text-sm text-[#2B1B14] disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>Previous</span>
                    </button>
                    <button
                      type="button"
                      disabled={cardIndex === cards.length - 1}
                      onClick={() => {
                        setFlipped(false);
                        setCardIndex((i) => Math.min(cards.length - 1, i + 1));
                      }}
                      className="px-3.5 py-2 border border-[#39251C]/30 text-sm text-[#2B1B14] disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => markCard('revise')}
                      className={`px-4 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
                        currentCard.status === 'revise'
                          ? 'bg-[#542B40] text-[#F3E5C8] border-[#542B40]'
                          : 'border-[#542B40]/45 text-[#542B40] hover:bg-[#542B40]/10'
                      }`}
                    >
                      Revise Again
                    </button>
                    <button
                      type="button"
                      onClick={() => markCard('known')}
                      className={`px-4 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
                        currentCard.status === 'known'
                          ? 'bg-[#173D35] text-[#F3E5C8] border-[#173D35]'
                          : 'border-[#173D35]/45 text-[#173D35] hover:bg-[#173D35]/10'
                      }`}
                    >
                      Mark as Known
                    </button>
                  </div>
                </div>

                <div className="mt-8 pt-4 w-full border-t border-[#39251C]/15 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setActiveTab('quiz')}
                    className="px-6 py-2.5 bg-[#39251C] text-[#F3E5C8] text-sm font-semibold hover:bg-[#542B40] transition-colors inline-flex items-center gap-2 cursor-pointer"
                  >
                    <span>Take 3-Question Quiz</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* TAB 3: THREE-QUESTION INSTANT-FEEDBACK MCQ QUIZ */}
            {activeTab === 'quiz' && currentQuestion && (
              <div className="mt-8 max-w-2xl mx-auto">
                <div className="flex items-center justify-between text-xs text-[#5C4334] mb-4 tabular-nums">
                  <span className="font-semibold text-[#2B1B14]">
                    Question {quizIndex + 1} of 3
                  </span>
                  <span>Current Score: {totalScore} / 3</span>
                </div>

                <div className="w-full h-1.5 bg-[#39251C]/15 mb-6">
                  <div
                    className="h-full bg-[#173D35] transition-all duration-300"
                    style={{ width: `${((quizIndex + (currentEval ? 1 : 0)) / 3) * 100}%` }}
                  />
                </div>

                <div className="p-6 sm:p-8 border border-[#39251C]/20 bg-[#FAF3E3]">
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#2B1B14] leading-snug">
                    {currentQuestion.question}
                  </h2>

                  <div
                    className="mt-6 space-y-3"
                    role="radiogroup"
                    aria-label="Multiple choice options"
                  >
                    {mcqOptions.options.map((optionText, optIdx) => {
                      const letter = String.fromCharCode(65 + optIdx);
                      const isAnswered = currentEval !== null;
                      const isChosen = currentSelectedOption === optIdx;
                      const isRightOption = optIdx === mcqOptions.correctIndex;

                      let cardStyle =
                        'bg-white/85 border-[#39251C]/25 text-[#2B1B14] hover:border-[#39251C] hover:bg-[#F3E5C8]/65 cursor-pointer';
                      let badgeStyle = 'bg-[#E7D4AF] text-[#2B1B14] border-[#39251C]/25';

                      if (isAnswered) {
                        if (isRightOption) {
                          cardStyle = 'bg-[#173D35]/12 border-[#173D35] text-[#12332C] cursor-default';
                          badgeStyle = 'bg-[#173D35] text-[#F3E5C8] border-[#173D35]';
                        } else if (isChosen && !isRightOption) {
                          cardStyle = 'bg-[#542B40]/12 border-[#542B40] text-[#461F34] cursor-default';
                          badgeStyle = 'bg-[#542B40] text-[#F3E5C8] border-[#542B40]';
                        } else {
                          cardStyle = 'bg-white/45 border-[#39251C]/15 text-[#5C4334]/75 cursor-default';
                          badgeStyle = 'bg-[#E7D4AF]/60 text-[#5C4334] border-[#39251C]/15';
                        }
                      }

                      return (
                        <button
                          key={`${quizIndex}-${letter}`}
                          type="button"
                          role="radio"
                          aria-checked={isChosen}
                          disabled={isAnswered}
                          onClick={() => handleSelectOption(optIdx)}
                          className={`w-full px-4 py-3.5 border text-left transition-colors flex items-center justify-between gap-3 ${cardStyle}`}
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <span
                              className={`w-7 h-7 border text-xs font-bold flex items-center justify-center shrink-0 ${badgeStyle}`}
                            >
                              {letter}
                            </span>
                            <span className="text-sm sm:text-[15px] leading-snug pt-0.5">
                              {optionText}
                            </span>
                          </div>
                          {isAnswered && isRightOption && (
                            <Check className="w-4 h-4 text-[#173D35] shrink-0" aria-label="Correct option" />
                          )}
                          {isAnswered && isChosen && !isRightOption && (
                            <X className="w-4 h-4 text-[#542B40] shrink-0" aria-label="Incorrect option" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {!currentEval ? (
                    <p className="mt-5 text-xs text-[#5C4334]">
                      Click an option to check instantly. Need a gentle clue? Click Bookie anytime for a hint.
                    </p>
                  ) : (
                    <div className="mt-6 space-y-4 pt-5 border-t border-[#39251C]/15">
                      <div
                        className={`p-4 border text-sm ${
                          currentEval.verdict === 'correct'
                            ? 'border-[#173D35]/40 bg-[#173D35]/10 text-[#12332C]'
                            : 'border-[#542B40]/45 bg-[#542B40]/10 text-[#461F34]'
                        }`}
                      >
                        <p className="font-semibold">
                          {currentEval.verdict === 'correct'
                            ? 'Correct (+1)'
                            : 'Needs Revision (0)'}
                        </p>
                        <p className="mt-1 leading-relaxed">{currentEval.feedback}</p>
                      </div>

                      <div className="text-sm text-[#2B1B14] space-y-2">
                        <p>
                          <span className="font-semibold">Explanation: </span>
                          {currentEval.explanation}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                        <button
                          type="button"
                          onClick={handleRetryQuiz}
                          className="text-xs font-medium text-[#5C4334] hover:text-[#2B1B14] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Retry Quiz</span>
                        </button>

                        {quizIndex < 2 ? (
                          <button
                            type="button"
                            onClick={() => {
                              setQuizIndex((i) => i + 1);
                              playPageTurnSound(soundEnabled);
                            }}
                            className="px-6 py-2.5 bg-[#39251C] text-[#F3E5C8] text-sm font-semibold hover:bg-[#542B40] inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <span>Next Question</span>
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onQuizComplete(totalScore)}
                            disabled={!allAnswered}
                            className="px-6 py-2.5 bg-[#D4AF67] text-[#1C120E] text-sm font-semibold hover:bg-[#E5C98B] inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <span>Finish &amp; Close Book</span>
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
