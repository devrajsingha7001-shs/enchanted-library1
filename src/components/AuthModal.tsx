import { useState } from 'react';
import { BookOpen, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onGoogleSignIn: () => Promise<void>;
  onContinueGuest: () => void;
}

export function AuthModal({ open, onClose, onGoogleSignIn, onContinueGuest }: AuthModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogle = async () => {
    setError(null);
    setLoading(true);
    try {
      await onGoogleSignIn();
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to complete sign-in.';
      if (/popup-closed-by-user/i.test(msg)) {
        setError('Sign-in popup was closed before completing.');
      } else if (/unauthorized-domain/i.test(msg)) {
        setError('This domain is not yet authorized in Firebase Authentication settings.');
      } else {
        setError('Could not sign in right now. Please try again or continue in Guest Mode.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-dialog-title"
        >
          <motion.div
            initial={{ opacity: 0, rotateY: -18, scale: 0.96 }}
            animate={{ opacity: 1, rotateY: 0, scale: 1 }}
            exit={{ opacity: 0, rotateY: 14, scale: 0.96 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="relative max-w-2xl w-full grid grid-cols-1 md:grid-cols-2 border border-[#D4AF67]/50 shadow-2xl overflow-hidden"
          >
            {/* Left leather cover panel */}
            <div className="bg-[#39251C] text-[#F3E5C8] p-8 flex flex-col justify-between border-b md:border-b-0 md:border-r border-[#D4AF67]/30">
              <div>
                <div className="w-11 h-11 border border-[#D4AF67]/60 flex items-center justify-center text-[#D4AF67] mb-6">
                  <BookOpen className="w-5 h-5" />
                </div>
                <p className="text-xs tracking-[0.18em] text-[#D4AF67]">PERSONAL ARCHIVE</p>
                <h2 id="auth-dialog-title" className="font-display text-3xl font-semibold mt-2 leading-tight">
                  Keep every chapter you master.
                </h2>
                <p className="text-sm text-[#F3E5C8]/80 mt-4 leading-relaxed">
                  Sign in to save topic explanations, animated lesson storyboards, flashcards, and quiz scores across devices.
                </p>
              </div>
              <p className="text-xs text-[#D4AF67]/80 mt-8">
                Every great learning journey begins with a single page.
              </p>
            </div>

            {/* Right parchment page panel */}
            <div className="parchment-surface p-8 flex flex-col justify-center relative">
              <button
                type="button"
                onClick={onClose}
                aria-label="Close sign-in dialog"
                className="absolute top-4 right-4 p-2 text-[#5C4334] hover:text-[#2B1B14] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <h3 className="font-display text-2xl font-semibold text-[#2B1B14]">Open Your Library Card</h3>
              <p className="text-sm text-[#5C4334] mt-2 leading-relaxed">
                Use your Google account for secure cloud saves, or step straight inside as a guest.
              </p>

              {error && (
                <div className="mt-4 p-3 border border-[#7C2838]/40 bg-[#7C2838]/10 text-xs text-[#5B1E2A]">
                  {error}
                </div>
              )}

              <div className="mt-6 space-y-3">
                <button
                  type="button"
                  onClick={handleGoogle}
                  disabled={loading}
                  className="w-full py-3 px-4 bg-[#173D35] text-[#F3E5C8] text-sm font-semibold hover:bg-[#215247] disabled:opacity-60 transition-colors flex items-center justify-center gap-3 cursor-pointer"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#F3E5C8"
                      d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z"
                    />
                  </svg>
                  <span>{loading ? 'Signing in...' : 'Continue with Google'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onContinueGuest();
                    onClose();
                  }}
                  className="w-full py-3 px-4 border border-[#39251C]/35 text-[#2B1B14] text-sm font-medium hover:bg-[#39251C]/10 transition-colors cursor-pointer"
                >
                  Explore in Guest Mode
                </button>
              </div>

              <p className="text-[11px] text-[#5C4334]/90 mt-5 leading-relaxed">
                Guest Mode includes full live AI study generation, flashcards, quiz grading, and Bookie tutoring without requiring registration.
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
