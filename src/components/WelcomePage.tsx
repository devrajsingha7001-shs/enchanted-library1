import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Sparkles, Volume2, VolumeX, Accessibility } from 'lucide-react';
import { LIBRARY_IMAGES } from '../data/assets';
import { BookHero3D } from './BookHero3D';

interface WelcomePageProps {
  onEnterLibrary: () => void;
  onTryDemo: () => void;
  reduceMotion: boolean;
  soundEnabled: boolean;
  onToggleReduceMotion: () => void;
  onToggleSound: () => void;
}

export function WelcomePage({
  onEnterLibrary,
  onTryDemo,
  reduceMotion,
  soundEnabled,
  onToggleReduceMotion,
  onToggleSound,
}: WelcomePageProps) {
  const [textRevealed, setTextRevealed] = useState(reduceMotion);

  return (
    <section className="relative min-h-[calc(100vh-4rem)] w-full overflow-hidden flex items-center justify-center">
      {/* Atmospheric grand library background */}
      <div className="absolute inset-0">
        <img
          src={LIBRARY_IMAGES.grandHall}
          alt="Illuminated vintage wooden library hall"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at center, rgba(28,18,14,0.34) 0%, rgba(28,18,14,0.78) 72%, rgba(20,12,9,0.94) 100%)',
          }}
        />
      </div>

      {/* 3D Descending & Opening Hardcover Book */}
      <div className="absolute inset-0 z-10 pointer-events-none opacity-85 sm:opacity-95">
        <BookHero3D
          mode="welcome"
          coverColor="#542B40"
          title="Enchanted Library"
          subtitle="Class 11 & 12"
          romanIndex="I"
          reduceMotion={reduceMotion}
          onAnimationComplete={() => setTextRevealed(true)}
        />
      </div>

      {/* Semantic Foreground Typography Overlay */}
      <div className="relative z-20 max-w-3xl mx-auto px-6 py-16 text-center flex flex-col items-center">
        {/* Soft feathered radial parchment veil for crisp dark-ink readability without a hard card box */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-10 -inset-y-8 -z-10 bg-[radial-gradient(ellipse_at_center,rgba(243,229,200,0.88)_0%,rgba(243,229,200,0.66)_44%,rgba(243,229,200,0)_76%)]"
        />

        <motion.p
          initial={reduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: reduceMotion ? 0 : 0.25 }}
          className="text-xs tracking-[0.26em] text-[#5C4334] font-semibold mb-4"
        >
          CLASS 11 &amp; CLASS 12 · INTERACTIVE STUDY FOLIO
        </motion.p>

        <motion.h1
          initial={reduceMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: textRevealed || reduceMotion ? 1 : 0.94, y: 0 }}
          transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
          className="font-display text-4xl sm:text-6xl lg:text-[4.1rem] font-bold text-[#2B1B14] leading-[1.08] tracking-tight"
          style={{ textWrap: 'balance' }}
        >
          Welcome to the Enchanted Learning Library
        </motion.h1>

        <motion.p
          initial={reduceMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: reduceMotion ? 0 : 0.4 }}
          className="mt-5 text-base sm:text-lg font-medium text-[#39251C] max-w-xl leading-relaxed"
        >
          Turn every difficult topic into a clear explanation and an animated learning experience.
        </motion.p>

        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: reduceMotion ? 0 : 0.55 }}
          className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-4"
        >
          <button
            type="button"
            onClick={onEnterLibrary}
            className="px-8 py-3.5 bg-[#2B1B14] text-[#F3E5C8] text-sm sm:text-base font-semibold hover:bg-[#542B40] transition-colors flex items-center gap-2.5 shadow-xl cursor-pointer whitespace-nowrap"
          >
            <span>Enter the Library</span>
            <ArrowRight className="w-4 h-4 text-[#D4AF67]" />
          </button>

          <button
            type="button"
            onClick={onTryDemo}
            className="px-7 py-3.5 bg-[#F3E5C8]/80 border border-[#39251C]/45 text-[#2B1B14] text-sm sm:text-base font-semibold hover:bg-[#39251C] hover:text-[#F3E5C8] transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap group"
          >
            <Sparkles className="w-4 h-4 text-[#542B40] group-hover:text-[#D4AF67] transition-colors" />
            <span>Try Demo</span>
          </button>
        </motion.div>

        {/* Quiet accessibility & audio bar */}
        <div className="mt-10 flex items-center justify-center gap-6 text-xs font-medium text-[#4A3326]">
          <button
            type="button"
            onClick={onToggleSound}
            className="inline-flex items-center gap-1.5 hover:text-[#542B40] transition-colors cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span>Page Sound: {soundEnabled ? 'On' : 'Muted'}</span>
          </button>
          <span aria-hidden="true" className="text-[#5C4334]/50">
            ·
          </span>
          <button
            type="button"
            onClick={onToggleReduceMotion}
            className="inline-flex items-center gap-1.5 hover:text-[#542B40] transition-colors cursor-pointer"
          >
            <Accessibility className="w-3.5 h-3.5" />
            <span>{reduceMotion ? 'Animations Reduced' : 'Reduce Animations'}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
