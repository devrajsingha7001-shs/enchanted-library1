import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import type { User } from 'firebase/auth';
import type { AppStage } from '../types';

interface NavbarProps {
  stage: AppStage;
  user: User | null;
  isGuest: boolean;
  onNavigate: (stage: AppStage) => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
}

const NAV_ITEMS: Array<{ id: AppStage; label: string }> = [
  { id: 'welcome', label: 'Home' },
  { id: 'library', label: 'Library' },
  { id: 'my-library', label: 'My Library' },
  { id: 'about', label: 'About' },
  { id: 'help', label: 'Help' },
];

export function Navbar({ stage, user, isGuest, onNavigate, onOpenAuth, onSignOut }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (target: AppStage) => {
    setMobileOpen(false);
    onNavigate(target);
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-[#1C120E]/92 border-b border-[#D4AF67]/20">
      <div className="max-w-7xl mx-auto h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => handleNav('welcome')}
          className="font-display text-xl sm:text-2xl font-semibold tracking-wide text-[#F3E5C8] hover:text-[#D4AF67] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Enchanted Library
        </button>

        {/* Zone 2: Clean single-line text nav links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const active =
              stage === item.id ||
              (item.id === 'library' && (stage === 'input' || stage === 'study' || stage === 'thankyou'));
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`text-sm font-medium pb-0.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b ${
                  active
                    ? 'text-[#D4AF67] border-[#D4AF67]'
                    : 'text-[#F3E5C8]/80 border-transparent hover:text-[#F3E5C8] hover:border-[#D4AF67]/40'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary auth action */}
        <div className="hidden md:flex items-center gap-4 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              className="flex items-center gap-2.5 text-sm text-[#F3E5C8] hover:text-[#D4AF67] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Sign out"
            >
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Student'}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full border border-[#D4AF67]/60 object-cover"
                />
              ) : (
                <span className="w-7 h-7 rounded-full bg-[#542B40] border border-[#D4AF67]/60 flex items-center justify-center text-xs font-semibold text-[#F3E5C8]">
                  {(user.displayName || 'S').charAt(0).toUpperCase()}
                </span>
              )}
              <span className="whitespace-nowrap">Sign Out</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-5 py-2 bg-[#D4AF67] text-[#1C120E] text-sm font-semibold hover:bg-[#E5C98B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isGuest ? 'Sign In' : 'Sign In'}
            </button>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="md:hidden p-2 text-[#F3E5C8] hover:text-[#D4AF67] transition-colors cursor-pointer"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-[#241712] border-t border-[#D4AF67]/20 px-4 py-4 space-y-2">
          {NAV_ITEMS.map((item) => {
            const active = stage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`block w-full text-left py-2.5 px-3 text-sm font-medium transition-colors ${
                  active ? 'text-[#D4AF67] bg-[#39251C]' : 'text-[#F3E5C8]/85 hover:bg-[#39251C]/60'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <div className="pt-2 border-t border-[#D4AF67]/15">
            {user ? (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onSignOut();
                }}
                className="w-full py-2.5 px-3 text-left text-sm font-medium text-[#D4AF67]"
              >
                Sign Out ({user.displayName?.split(' ')[0] || 'Scholar'})
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenAuth();
                }}
                className="w-full py-2.5 bg-[#D4AF67] text-[#1C120E] text-sm font-semibold"
              >
                Sign In with Google
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
