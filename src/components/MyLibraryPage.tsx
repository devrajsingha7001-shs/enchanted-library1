import { useMemo, useState } from 'react';
import { BookOpen, Layers, Search, Trash2 } from 'lucide-react';
import type { User } from 'firebase/auth';
import { LIBRARY_IMAGES } from '../data/assets';
import { SUBJECT_LIST } from '../data/books';
import { CLASS_LEVELS, type ClassLevel, type SavedStudySession, type SubjectName } from '../types';

interface MyLibraryPageProps {
  user: User | null;
  sessions: SavedStudySession[];
  loading: boolean;
  onOpenSession: (session: SavedStudySession, tab: 'notes' | 'flashcards') => void;
  onDeleteSession: (sessionId: string) => Promise<void>;
  onOpenAuth: () => void;
  onGoToShelf: () => void;
}

export function MyLibraryPage({
  user,
  sessions,
  loading,
  onOpenSession,
  onDeleteSession,
  onOpenAuth,
  onGoToShelf,
}: MyLibraryPageProps) {
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<'All' | SubjectName>('All');
  const [classFilter, setClassFilter] = useState<'All' | ClassLevel>('All');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sessions.filter((s) => {
      const matchSub = subjectFilter === 'All' || s.subject === subjectFilter;
      const matchCls = classFilter === 'All' || s.classLevel === classFilter;
      const matchQ =
        !q ||
        s.topic.toLowerCase().includes(q) ||
        s.subject.toLowerCase().includes(q) ||
        s.studentDoubt.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q);
      return matchSub && matchCls && matchQ;
    });
  }, [sessions, search, subjectFilter, classFilter]);

  const handleConfirmDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDeleteSession(id);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="relative min-h-[calc(100vh-4rem)] w-full py-10 px-4 sm:px-6 lg:px-8">
      <div className="fixed inset-0 -z-10">
        <img
          src={LIBRARY_IMAGES.archAlcove}
          alt="Private wooden library reading alcove"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center"
        />
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(180deg, rgba(22,14,10,0.88) 0%, rgba(28,18,14,0.84) 55%, rgba(18,11,8,0.96) 100%)',
          }}
        />
      </div>

      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#D4AF67]/25">
          <div>
            <h1 className="font-display text-4xl font-semibold text-[#F3E5C8]">My Personal Library</h1>
            <p className="text-sm text-[#F3E5C8]/75 mt-1">
              {user
                ? `Saved topic lessons for ${user.displayName || user.email || 'Scholar'}.`
                : 'Sign in with Google to save your lessons, animated explainers, flashcards, and quiz scores across devices.'}
            </p>
          </div>

          {!user && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-5 py-2.5 bg-[#D4AF67] text-[#1C120E] text-sm font-semibold hover:bg-[#E5C98B] cursor-pointer whitespace-nowrap"
            >
              Sign In with Google
            </button>
          )}
        </div>

        {/* Filter Controls */}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-[#D4AF67]/70 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search saved topics or explanations..."
              className="w-full pl-9 pr-3 py-2 bg-[#241611] border border-[#D4AF67]/25 text-sm text-[#F3E5C8] placeholder:text-[#F3E5C8]/45 focus:outline-none focus:border-[#D4AF67]"
            />
          </div>

          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value as 'All' | SubjectName)}
            aria-label="Filter by subject"
            className="px-3 py-2 bg-[#241611] border border-[#D4AF67]/25 text-sm text-[#F3E5C8] focus:outline-none focus:border-[#D4AF67]"
          >
            <option value="All">All Subjects</option>
            {SUBJECT_LIST.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>

          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value as 'All' | ClassLevel)}
            aria-label="Filter by class"
            className="px-3 py-2 bg-[#241611] border border-[#D4AF67]/25 text-sm text-[#F3E5C8] focus:outline-none focus:border-[#D4AF67]"
          >
            <option value="All">All Classes</option>
            {CLASS_LEVELS.map((cls) => (
              <option key={cls} value={cls}>
                {cls}
              </option>
            ))}
          </select>
        </div>

        {/* Content Grid */}
        {loading ? (
          <div className="py-20 text-center text-[#F3E5C8]/75 text-sm">Loading your saved folios...</div>
        ) : filtered.length === 0 ? (
          <div className="mt-10 parchment-surface p-10 text-center border border-[#D4AF67]/40">
            <BookOpen className="w-9 h-9 text-[#5C4334] mx-auto mb-3" />
            <h2 className="font-display text-2xl font-semibold text-[#2B1B14]">
              {sessions.length === 0 ? 'Your shelf is ready for its first folio' : 'No saved notes match your filter'}
            </h2>
            <p className="text-sm text-[#5C4334] mt-2 max-w-md mx-auto">
              Open a subject textbook, ask a doubt to generate a lesson and animated explainer, and click Save to My Library to store it here.
            </p>
            <button
              type="button"
              onClick={onGoToShelf}
              className="mt-6 px-6 py-2.5 bg-[#39251C] text-[#F3E5C8] text-sm font-semibold hover:bg-[#542B40] cursor-pointer"
            >
              Browse Bookshelf
            </button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((session) => (
              <article
                key={session.id}
                className="parchment-surface border border-[#D4AF67]/45 p-6 flex flex-col justify-between shadow-lg"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#5C4334]">
                    <span>
                      {session.subject} · {session.classLevel}
                    </span>
                    <span className="tabular-nums font-semibold text-[#173D35]">
                      {session.lastQuizScore !== null ? `Score: ${session.lastQuizScore}/3` : 'No quiz yet'}
                    </span>
                  </div>
                  <h3 className="font-display text-2xl font-semibold text-[#2B1B14] mt-2 leading-snug">
                    {session.topic}
                  </h3>
                  <p className="text-xs text-[#5C4334] mt-2 line-clamp-3 leading-relaxed">
                    {session.summary || session.studentDoubt}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-[#39251C]/15 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenSession(session, 'notes')}
                      className="px-3.5 py-1.5 bg-[#39251C] text-[#F3E5C8] text-xs font-semibold hover:bg-[#542B40] cursor-pointer"
                    >
                      Open Lesson
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenSession(session, 'flashcards')}
                      className="px-3 py-1.5 border border-[#39251C]/30 text-[#2B1B14] text-xs font-medium hover:bg-[#39251C]/10 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Cards</span>
                    </button>
                  </div>

                  {confirmDeleteId === session.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={deletingId === session.id}
                        onClick={() => void handleConfirmDelete(session.id)}
                        className="px-2 py-1 bg-[#7C2838] text-[#F3E5C8] text-[11px] font-medium cursor-pointer"
                      >
                        {deletingId === session.id ? '...' : 'Confirm'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1 text-[11px] text-[#5C4334] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(session.id)}
                      aria-label={`Delete ${session.topic}`}
                      className="p-1.5 text-[#5C4334] hover:text-[#7C2838] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
