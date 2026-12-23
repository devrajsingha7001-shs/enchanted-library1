import { Accessibility, ArrowRight, Volume2, VolumeX } from 'lucide-react';
import { LIBRARY_IMAGES } from '../data/assets';

interface AboutPageProps {
  onEnterLibrary: () => void;
}

export function AboutPage({ onEnterLibrary }: AboutPageProps) {
  return (
    <section className="relative min-h-[calc(100vh-4rem)] w-full py-12 px-4 sm:px-6 lg:px-8">
      <div className="fixed inset-0 -z-10">
        <img
          src={LIBRARY_IMAGES.archAlcove}
          alt="Antique wooden library hallway"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-[#1C120E]/88" />
      </div>

      <div className="max-w-4xl mx-auto parchment-surface border border-[#D4AF67]/50 p-8 sm:p-12 shadow-2xl">
        <p className="text-xs tracking-[0.2em] text-[#5C4334]">ABOUT THE LIBRARY</p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#2B1B14] mt-2 leading-tight">
          Built for deep focus, grounded memory, and calmer revision.
        </h1>

        <div className="mt-6 space-y-5 text-[15px] text-[#2B1B14] leading-relaxed">
          <p>
            Students often know a chapter name but feel stuck on a specific concept or question. The Enchanted Learning Library pairs the quiet focus of a classic reading room with structured AI tutoring so every doubt turns into a clear, class-appropriate lesson.
          </p>
          <p>
            Simply pick your subject book and class level, type any topic or question, and receive a concise summary, step-by-step explanation, key terms, real-life analogy, an interactive animated explainer with captions and voice-over, flip flashcards, and a three-question quiz graded semantically for meaning.
          </p>
        </div>

        <div className="mt-8 pt-6 border-t border-[#39251C]/20 grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#2B1B14]">12 Curated Volumes</h2>
            <p className="text-xs text-[#5C4334] mt-1 leading-relaxed">
              Interactive 3D leather hardcovers covering Science, Commerce, and Humanities subjects.
            </p>
          </div>
          <div>
            <h2 className="font-display text-xl font-semibold text-[#2B1B14]">Clarity First</h2>
            <p className="text-xs text-[#5C4334] mt-1 leading-relaxed">
              Vague or ambiguous doubts prompt one quick clarifying question instead of guessing what you meant.
            </p>
          </div>
          <div>
            <h2 className="font-display text-xl font-semibold text-[#2B1B14]">Private Cloud Archive</h2>
            <p className="text-xs text-[#5C4334] mt-1 leading-relaxed">
              Google Sign-In saves your chapters, flashcards, and quiz scores privately inside Firestore.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onEnterLibrary}
          className="mt-9 px-7 py-3 bg-[#39251C] text-[#F3E5C8] text-sm font-semibold hover:bg-[#542B40] inline-flex items-center gap-2 cursor-pointer"
        >
          <span>Enter the Library</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </section>
  );
}

interface HelpPageProps {
  reduceMotion: boolean;
  soundEnabled: boolean;
  onToggleReduceMotion: () => void;
  onToggleSound: () => void;
  onTryDemo: () => void;
}

export function HelpPage({
  reduceMotion,
  soundEnabled,
  onToggleReduceMotion,
  onToggleSound,
  onTryDemo,
}: HelpPageProps) {
  return (
    <section className="relative min-h-[calc(100vh-4rem)] w-full py-12 px-4 sm:px-6 lg:px-8">
      <div className="fixed inset-0 -z-10">
        <img
          src={LIBRARY_IMAGES.readingDesk}
          alt="Warm library study desk"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-[#1C120E]/88" />
      </div>

      <div className="max-w-4xl mx-auto parchment-surface border border-[#D4AF67]/50 p-8 sm:p-12 shadow-2xl">
        <p className="text-xs tracking-[0.2em] text-[#5C4334]">READER GUIDE</p>
        <h1 className="font-display text-4xl font-semibold text-[#2B1B14] mt-2">
          How to Use the Enchanted Library
        </h1>

        <ol className="mt-6 space-y-4 text-sm text-[#2B1B14] leading-relaxed">
          <li className="flex gap-3">
            <span className="font-semibold text-[#542B40] tabular-nums shrink-0">01.</span>
            <span>Enter the interactive 3D bookshelf, filter by subject or class (Class 11 / 12), and click any book spine to reveal its cover.</span>
          </li>
          <li className="flex gap-3">
            <span className="font-semibold text-[#542B40] tabular-nums shrink-0">02.</span>
            <span>Click Open Book to type a topic or describe your doubt, click an example prompt, or select a Try Demo topic.</span>
          </li>
          <li className="flex gap-3">
            <span className="font-semibold text-[#542B40] tabular-nums shrink-0">03.</span>
            <span>Click Explain This &amp; Create Video to receive a clear summary, step-by-step explanation, 3 key takeaways, animated explainer lesson, flip flashcards, and a 3-question quiz evaluated for meaning.</span>
          </li>
          <li className="flex gap-3">
            <span className="font-semibold text-[#542B40] tabular-nums shrink-0">04.</span>
            <span>Click or drag Bookie anywhere on screen for simplified explanations, video scene walkthroughs, extra examples, or gentle hints during an active quiz without spoiling the answer.</span>
          </li>
          <li className="flex gap-3">
            <span className="font-semibold text-[#542B40] tabular-nums shrink-0">05.</span>
            <span>Sign in with Google to save complete learning sessions, animated storyboards, flashcard mastery, and quiz scores in My Library.</span>
          </li>
        </ol>

        <div className="mt-8 pt-6 border-t border-[#39251C]/20 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onToggleSound}
              className="px-4 py-2 border border-[#39251C]/30 text-xs font-semibold text-[#2B1B14] inline-flex items-center gap-2 hover:bg-[#39251C]/10 cursor-pointer"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              <span>Page-Turn Sound: {soundEnabled ? 'On' : 'Muted'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleReduceMotion}
              className="px-4 py-2 border border-[#39251C]/30 text-xs font-semibold text-[#2B1B14] inline-flex items-center gap-2 hover:bg-[#39251C]/10 cursor-pointer"
            >
              <Accessibility className="w-4 h-4" />
              <span>Reduce Animations: {reduceMotion ? 'On' : 'Off'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onTryDemo}
            className="px-6 py-2.5 bg-[#173D35] text-[#F3E5C8] text-sm font-semibold hover:bg-[#215247] cursor-pointer"
          >
            Try a Demo Topic
          </button>
        </div>
      </div>
    </section>
  );
}
