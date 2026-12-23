import { motion } from 'framer-motion';
import { BookOpen, Library, RotateCcw, Sparkles } from 'lucide-react';
import { LIBRARY_IMAGES } from '../data/assets';
import { getBookBySubject } from '../data/books';
import type { ClassLevel, SubjectName } from '../types';
import { BookHero3D } from './BookHero3D';

interface ThankYouPageProps {
  topic?: string;
  subject: SubjectName;
  classLevel: ClassLevel;
  score: number;
  videoWatched?: boolean;
  reduceMotion: boolean;
  onReturnLibrary: () => void;
  onReviseAgain: () => void;
  onStartNewDoubt: () => void;
  onViewSaved: () => void;
}

export function ThankYouPage({
  topic,
  subject,
  classLevel,
  score,
  videoWatched = false,
  reduceMotion,
  onReturnLibrary,
  onReviseAgain,
  onStartNewDoubt,
  onViewSaved,
}: ThankYouPageProps) {
  const book = getBookBySubject(subject);
  const message =
    score >= 2.5
      ? 'Remarkable mastery! You captured the core concepts accurately.'
      : score >= 1.5
        ? 'Solid progress! A quick flashcard review will lock these ideas in.'
        : 'A thoughtful first pass! Revisiting your 3 key takeaways and explainer will make it stick.';

  return (
    <section className="relative min-h-[calc(100vh-4rem)] w-full overflow-hidden flex items-center justify-center">
      <div className="absolute inset-0">
        <img
          src={LIBRARY_IMAGES.grandHall}
          alt="Warmly lit vintage library hall"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at center, rgba(28,18,14,0.48) 0%, rgba(28,18,14,0.86) 72%, rgba(18,11,8,0.96) 100%)',
          }}
        />
      </div>

      {/* Closing 3D Book */}
      <div className="absolute inset-0 z-10 pointer-events-none opacity-80">
        <BookHero3D
          mode="finale"
          coverColor={book.coverColor}
          title={subject}
          subtitle={classLevel}
          romanIndex={book.romanIndex}
          reduceMotion={reduceMotion}
        />
      </div>

      <div className="relative z-20 max-w-2xl mx-auto px-6 py-14 text-center">
        <p className="text-xs tracking-[0.22em] text-[#D4AF67] mb-3">
          {subject} · {classLevel}
          {topic ? ` · ${topic}` : ''}
        </p>

        <motion.h1
          animate={reduceMotion ? undefined : { y: [0, -8, 0] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
          className="font-display text-5xl sm:text-7xl font-semibold text-[#F3E5C8]"
          style={{ textShadow: '0 4px 24px rgba(14,8,5,0.9)' }}
        >
          Thank You!
        </motion.h1>

        <p className="text-lg font-display italic text-[#D4AF67] mt-2">
          One concept closer to mastery.
        </p>

        <div className="mt-7 inline-flex flex-col items-center px-8 py-5 bg-[#1C120E]/85 border border-[#D4AF67]/45">
          <span className="text-xs text-[#F3E5C8]/70">Final Quiz Score</span>
          <span className="font-display text-5xl font-semibold text-[#D4AF67] tabular-nums mt-1">
            {score} / 3
          </span>
          <p className="text-sm text-[#F3E5C8]/85 mt-3 max-w-sm leading-relaxed">{message}</p>
          <p className="text-[11px] text-[#D4AF67]/80 mt-2">
            Animated explainer: {videoWatched ? 'Watched' : 'Available anytime in your lesson'}
          </p>
        </div>

        <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onReturnLibrary}
            className="px-5 py-2.5 bg-[#D4AF67] text-[#1C120E] text-sm font-semibold hover:bg-[#E5C98B] inline-flex items-center gap-2 cursor-pointer"
          >
            <Library className="w-4 h-4" />
            <span>Return to Library</span>
          </button>
          <button
            type="button"
            onClick={onReviseAgain}
            className="px-5 py-2.5 bg-[#1C120E]/85 border border-[#D4AF67]/55 text-[#F3E5C8] text-sm font-medium hover:bg-[#39251C] inline-flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Revise This Topic</span>
          </button>
          <button
            type="button"
            onClick={onStartNewDoubt}
            className="px-5 py-2.5 bg-[#1C120E]/85 border border-[#D4AF67]/55 text-[#F3E5C8] text-sm font-medium hover:bg-[#39251C] inline-flex items-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Ask a New Doubt</span>
          </button>
          <button
            type="button"
            onClick={onViewSaved}
            className="px-5 py-2.5 bg-[#1C120E]/85 border border-[#D4AF67]/55 text-[#F3E5C8] text-sm font-medium hover:bg-[#39251C] inline-flex items-center gap-2 cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            <span>View Saved Lessons</span>
          </button>
        </div>
      </div>
    </section>
  );
}
