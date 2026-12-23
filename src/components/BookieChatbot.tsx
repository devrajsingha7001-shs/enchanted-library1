import { useEffect, useRef, useState } from 'react';
import { Loader2, Send, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { AppStage, ChatMessage, ClassLevel, NewtonLawKey, SubjectName } from '../types';
import { RobotAssistant } from './RobotAssistant';

interface BookieChatbotProps {
  stage: AppStage;
  subject: SubjectName | null;
  classLevel: ClassLevel;
  topic: string;
  studentDoubt: string;
  lessonContext: string;
  videoTranscript: string;
  isQuizActive: boolean;
  activeQuizQuestion: string;
  reduceMotion?: boolean;
}

const DEFAULT_SUGGESTIONS: Record<string, string[]> = {
  welcome: ['How do I use this library?', 'Show me the 3-minute demo flow'],
  library: ['Which subject should I start with?', 'How do I open a 3D book?'],
  input: ['Give me a good doubt to ask', 'How does the animated explainer work?'],
  study: ['Simplify this topic differently', 'Explain Scene 2 of the video', 'Give me another example'],
  quiz: ['Give me a gentle hint without the answer', 'Explain the key term in this question'],
  default: ['How can you help me revise?', 'What should I study next?'],
};

const INITIAL_BOOKIE_MESSAGE: ChatMessage = {
  id: 'welcome-bookie',
  role: 'assistant',
  content:
    'Hey there! 👋 I am Bookie, your study companion. I can explain tough concepts, simplify textbook terms, give quiz hints, or guide you around the library.',
};

export function BookieChatbot({
  stage,
  subject,
  classLevel,
  topic,
  studentDoubt,
  lessonContext,
  videoTranscript,
  isQuizActive,
  activeQuizQuestion,
  reduceMotion = false,
}: BookieChatbotProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_BOOKIE_MESSAGE]);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
  }, [messages, loading, open, reduceMotion]);

  const suggestions = isQuizActive
    ? DEFAULT_SUGGESTIONS.quiz
    : DEFAULT_SUGGESTIONS[stage] ?? DEFAULT_SUGGESTIONS.default;

  const sendMessage = async (textToSend?: string) => {
    const content = (textToSend ?? input).trim();
    if (!content || loading) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/chat/bookie', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: content,
          stage,
          subject: subject ?? '',
          classLevel,
          topic,
          studentDoubt,
          lessonContext,
          videoTranscript,
          isQuizActive,
          activeQuizQuestion,
          history: nextHistory
            .filter((m) => m.id !== 'welcome-bookie')
            .slice(-6)
            .map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const json = (await res.json()) as {
        reply?: string;
        message?: string;
        videoUrl?: string | null;
        videoTitle?: string | null;
        videoLaw?: NewtonLawKey | null;
      };
      const replyText =
        res.ok && json.reply
          ? json.reply
          : json.message || 'I lost my bookmark for a moment. Please ask again.';

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          content: replyText,
          videoUrl: res.ok ? (json.videoUrl ?? null) : null,
          videoTitle: res.ok ? (json.videoTitle ?? null) : null,
          videoLaw: res.ok ? (json.videoLaw ?? null) : null,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'assistant',
          content: 'I could not reach the library desk right now. Please try again in a moment.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const chatDrawer = (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 12, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduceMotion ? undefined : { opacity: 0, y: 10, scale: 0.96 }}
          transition={{ duration: 0.2 }}
          className="w-[min(23rem,calc(100vw-24px))] h-[410px] max-h-[var(--bookie-dialog-max-h,calc(100dvh-145px))] border border-[#D4AF67]/60 shadow-2xl flex flex-col overflow-hidden"
          role="dialog"
          aria-label="Bookie AI Study Assistant"
        >
          {/* Header */}
          <div className="bg-[#39251C] text-[#F3E5C8] px-4 py-3 flex items-center justify-between border-b border-[#D4AF67]/30 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-2.5 h-2.5 rounded-full bg-[#2EE86E] shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-display text-lg font-semibold leading-none truncate">Bookie</p>
                <p className="text-[11px] text-[#D4AF67] truncate mt-0.5">
                  {isQuizActive
                    ? 'Hint-only mode during quiz'
                    : subject
                      ? `${classLevel} · ${subject}`
                      : 'AI Study Companion'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() =>
                  setMessages([
                    {
                      id: 'welcome-bookie',
                      role: 'assistant',
                      content: 'Fresh page! What concept or term would you like to explore?',
                    },
                  ])
                }
                title="Clear conversation"
                aria-label="Clear conversation"
                className="p-1.5 text-[#F3E5C8]/70 hover:text-[#D4AF67] transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Minimize Bookie"
                className="p-1.5 text-[#F3E5C8]/70 hover:text-[#D4AF67] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="parchment-surface flex-1 overflow-y-auto px-4 py-3 space-y-3">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#39251C] text-[#F3E5C8]'
                      : 'bg-[#FAF3E3] border border-[#39251C]/20 text-[#2B1B14]'
                  }`}
                >
                  <div>{msg.content}</div>
                  {msg.videoUrl && (
                    <div className="mt-2.5 pt-2 border-t border-[#39251C]/15">
                      {msg.videoTitle && (
                        <p className="text-[11px] font-semibold text-[#173D35] mb-1.5">
                          {msg.videoTitle}
                        </p>
                      )}
                      <video
                        src={msg.videoUrl}
                        controls
                        playsInline
                        preload="metadata"
                        className="w-full rounded bg-black aspect-video"
                      />
                    </div>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-2 text-xs text-[#5C4334] px-1">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Bookie is thinking...</span>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Suggested Prompts */}
          <div className="bg-[#EAD8B4] border-t border-[#39251C]/15 px-3 py-2 flex gap-1.5 overflow-x-auto shrink-0">
            {suggestions.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => void sendMessage(q)}
                disabled={loading}
                className="px-2.5 py-1 text-[11px] bg-[#FAF3E3] border border-[#39251C]/25 text-[#2B1B14] hover:bg-[#39251C] hover:text-[#F3E5C8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="bg-[#39251C] p-2.5 flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={isQuizActive ? 'Ask Bookie for a hint...' : 'Ask Bookie anything...'}
              aria-label="Message Bookie"
              className="flex-1 bg-[#FAF3E3] text-[#2B1B14] placeholder:text-[#5C4334]/60 text-xs px-3 py-2 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className="w-9 h-9 bg-[#D4AF67] text-[#1C120E] hover:bg-[#E5C98B] disabled:opacity-50 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <RobotAssistant
      name="Bookie"
      reduceMotion={reduceMotion}
      isOpen={open}
      onToggle={() => setOpen((prev) => !prev)}
      customDialog={chatDrawer}
    />
  );
}
