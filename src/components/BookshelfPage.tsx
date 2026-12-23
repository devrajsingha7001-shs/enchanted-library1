import { useMemo, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { motion } from 'framer-motion';
import { SUBJECT_BOOKS } from '../data/books';
import { LIBRARY_IMAGES } from '../data/assets';
import type { BookMeta, ClassLevel, SubjectName } from '../types';
import { Bookshelf3D } from './Bookshelf3D';
import { ClassSelectorButton } from './ClassSelectorButton';

interface BookshelfPageProps {
  selectedSubject: SubjectName | null;
  classLevel: ClassLevel;
  reduceMotion: boolean;
  onClassChange: (cls: ClassLevel) => void;
  onOpenBook: (subject: SubjectName, classLevel: ClassLevel) => void;
}

export function BookshelfPage({
  selectedSubject,
  classLevel,
  reduceMotion,
  onClassChange,
  onOpenBook,
}: BookshelfPageProps) {
  const [filterSubject, setFilterSubject] = useState<'All' | SubjectName>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SUBJECT_BOOKS.filter((book) => {
      const matchesSubject = filterSubject === 'All' || book.subject === filterSubject;
      const matchesSearch =
        !q ||
        book.subject.toLowerCase().includes(q) ||
        book.tagline.toLowerCase().includes(q);
      return matchesSubject && matchesSearch;
    });
  }, [filterSubject, searchQuery]);

  const initialId = useMemo(() => {
    if (selectedSubject) {
      const match = SUBJECT_BOOKS.find((b) => b.subject === selectedSubject);
      if (match) return match.id;
    }
    return 'biology';
  }, [selectedSubject]);

  const [activeBookId, setActiveBookId] = useState<string>(initialId);

  const activeBook: BookMeta | null = useMemo(() => {
    return (
      filteredBooks.find((b) => b.id === activeBookId) ??
      filteredBooks[0] ??
      null
    );
  }, [filteredBooks, activeBookId]);

  const hoveredBook = useMemo(
    () => (hoveredId ? filteredBooks.find((b) => b.id === hoveredId) ?? null : null),
    [hoveredId, filteredBooks],
  );

  const stepBook = (dir: -1 | 1) => {
    if (filteredBooks.length === 0) return;
    const idx = Math.max(
      0,
      filteredBooks.findIndex((b) => b.id === activeBook?.id),
    );
    const nextIdx = (idx + dir + filteredBooks.length) % filteredBooks.length;
    setActiveBookId(filteredBooks[nextIdx].id);
  };

  const handleOpen = () => {
    if (!activeBook) return;
    if (reduceMotion) {
      onOpenBook(activeBook.subject, classLevel);
      return;
    }
    setOpeningId(activeBook.id);
    window.setTimeout(() => {
      setOpeningId(null);
      onOpenBook(activeBook.subject, classLevel);
    }, 680);
  };

  return (
    <section className="relative min-h-[calc(100vh-4rem)] w-full overflow-hidden flex flex-col">
      {/* Arch alcove library background */}
      <div className="absolute inset-0">
        <img
          src={LIBRARY_IMAGES.archAlcove}
          alt="Quiet antique wooden library alcove"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(24,15,11,0.88) 0%, rgba(28,18,14,0.78) 52%, rgba(20,12,9,0.95) 100%)',
          }}
        />
      </div>

      <div className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 flex flex-col">
        {/* Heading */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[#D4AF67]/20">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#F3E5C8]">
              Choose Your Subject Volume
            </h1>
            <p className="text-sm text-[#D4AF67]/90 italic mt-1">
              Every great learning journey begins with a single page.
            </p>
          </div>

          {/* Class segmented toggle & Search */}
          <div className="flex flex-wrap items-center gap-3">
            <ClassSelectorButton
              value={classLevel}
              onChange={onClassChange}
              variant="dark"
            />

            <div className="relative">
              <Search className="w-4 h-4 text-[#D4AF67]/70 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search books..."
                aria-label="Search subject books"
                className="pl-9 pr-3 py-2 w-48 sm:w-56 bg-[#241611] border border-[#D4AF67]/25 text-sm text-[#F3E5C8] placeholder:text-[#F3E5C8]/45 focus:outline-none focus:border-[#D4AF67]"
              />
            </div>
          </div>
        </div>

        {/* Clean Subject Filter Strip */}
        <div className="flex items-center gap-2 overflow-x-auto py-3.5 scrollbar-none">
          <button
            type="button"
            onClick={() => setFilterSubject('All')}
            className={`px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 border cursor-pointer ${
              filterSubject === 'All'
                ? 'bg-[#D4AF67] text-[#1C120E] border-[#D4AF67]'
                : 'bg-[#241611]/80 text-[#F3E5C8]/80 border-[#D4AF67]/20 hover:border-[#D4AF67]/60'
            }`}
          >
            All Subjects
          </button>
          {SUBJECT_BOOKS.map((b) => {
            const active = filterSubject === b.subject;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => {
                  setFilterSubject(b.subject);
                  setActiveBookId(b.id);
                }}
                className={`px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 border cursor-pointer ${
                  active
                    ? 'bg-[#D4AF67] text-[#1C120E] border-[#D4AF67]'
                    : 'bg-[#241611]/80 text-[#F3E5C8]/80 border-[#D4AF67]/20 hover:border-[#D4AF67]/60'
                }`}
              >
                {b.subject}
              </button>
            );
          })}
        </div>

        {/* Interactive 3D Shelf Viewport */}
        {filteredBooks.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center py-20 text-center">
            <p className="font-display text-2xl text-[#F3E5C8]">No matching volumes on this shelf</p>
            <button
              type="button"
              onClick={() => {
                setFilterSubject('All');
                setSearchQuery('');
              }}
              className="mt-4 px-5 py-2 border border-[#D4AF67]/60 text-sm text-[#D4AF67] hover:bg-[#39251C] cursor-pointer"
            >
              Show All 12 Subjects
            </button>
          </div>
        ) : (
          <div className="relative flex-1 flex flex-col justify-center">
            <div className="relative">
              <Bookshelf3D
                books={filteredBooks}
                selectedBookId={activeBook?.id ?? null}
                classLevel={classLevel}
                openingBookId={openingId}
                reduceMotion={reduceMotion}
                onSelectBook={(id) => setActiveBookId(id)}
                onHoverBook={(id) => setHoveredId(id)}
              />

              {/* Left / Right shelf arrows */}
              {filteredBooks.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => stepBook(-1)}
                    aria-label="Previous book"
                    className="absolute left-1 sm:left-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 bg-[#1C120E]/85 border border-[#D4AF67]/45 text-[#F3E5C8] hover:bg-[#39251C] hover:border-[#D4AF67] flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepBook(1)}
                    aria-label="Next book"
                    className="absolute right-1 sm:right-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 bg-[#1C120E]/85 border border-[#D4AF67]/45 text-[#F3E5C8] hover:bg-[#39251C] hover:border-[#D4AF67] flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            {/* Featured book action dock anchored neatly below shelf */}
            {activeBook && (
              <motion.div
                key={activeBook.id}
                initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
                className="mt-2 bg-[#241611]/95 border border-[#D4AF67]/35 px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-[#D4AF67]">
                    <span>Volume {activeBook.romanIndex}</span>
                    <span aria-hidden="true">·</span>
                    <span>{classLevel}</span>
                    {hoveredBook && hoveredBook.id !== activeBook.id && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#F3E5C8]/65">Hovering: {hoveredBook.subject}</span>
                      </>
                    )}
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F3E5C8] mt-0.5 truncate">
                    {activeBook.subject}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#F3E5C8]/75 mt-0.5">
                    {activeBook.tagline}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={handleOpen}
                    disabled={openingId !== null}
                    className="px-7 py-3 bg-[#D4AF67] text-[#1C120E] text-sm font-semibold hover:bg-[#E5C98B] transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <BookOpen className="w-4 h-4" />
                    <span>{openingId ? 'Opening Book...' : 'Open Book'}</span>
                  </button>
                </div>
              </motion.div>
            )}

            <p className="text-center text-xs text-[#F3E5C8]/55 mt-3">
              Drag the shelf, use the arrows, or click any spine to bring its cover forward.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
