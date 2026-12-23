import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import { X } from 'lucide-react';

export interface RobotChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

export interface RobotAssistantProps {
  /** Display name for the floating robot companion. */
  name?: string;
  /** Path to the static transparent PNG image (place inside public/assets/robot/). */
  idleSrc?: string;
  /** Path to the smooth eye-blinking GIF animation (place inside public/assets/robot/). */
  blinkingSrc?: string;
  /** Greeting displayed inside the default welcome popup if no customDialog is supplied. */
  welcomeMessage?: string;
  /** Optional override syncing with the app's Reduce Animations preference. */
  reduceMotion?: boolean;
  /** Controlled open state when paired with a full chatbot drawer like Bookie. */
  isOpen?: boolean;
  /** Controlled toggle callback when paired with a full chatbot drawer. */
  onToggle?: () => void;
  /** Optional full chat drawer replacing the default welcome bubble. */
  customDialog?: ReactNode;
  /** Optional slot mounted inside the default welcome popup for future chat UI. */
  chatPanelSlot?: ReactNode;
  onPopupChange?: (isOpen: boolean) => void;
}

/**
 * Duration (ms) a single eye-blink cycle remains visible before returning to idle PNG.
 * Adjust this value to match the length of your `robot-blinking-animation.gif`.
 */
const BLINK_DURATION_MS = 650;
const IDLE_BLINK_MIN_MS = 3200;
const IDLE_BLINK_MAX_MS = 6800;
const DOUBLE_BLINK_CHANCE = 0.22;
const DOUBLE_BLINK_GAP_MS = 220;

const EDGE_MARGIN = 12;
const DRAG_THRESHOLD_PX = 5;
const STORAGE_KEY = 'bookie_robot_pos_v1';

interface Position {
  x: number;
  y: number;
}

function getRobotSizeEstimate(): { width: number; height: number } {
  if (typeof window === 'undefined') return { width: 88, height: 126 };
  if (window.innerWidth >= 1024) return { width: 88, height: 128 };
  if (window.innerWidth >= 640) return { width: 78, height: 116 };
  return { width: 68, height: 102 };
}

function clampPosition(pos: Position, width: number, height: number): Position {
  if (typeof window === 'undefined') return pos;
  const maxX = Math.max(EDGE_MARGIN, window.innerWidth - width - EDGE_MARGIN);
  const maxY = Math.max(EDGE_MARGIN, window.innerHeight - height - EDGE_MARGIN);
  return {
    x: Math.min(Math.max(EDGE_MARGIN, pos.x), maxX),
    y: Math.min(Math.max(EDGE_MARGIN, pos.y), maxY),
  };
}

function getInitialPosition(): Position {
  const { width, height } = getRobotSizeEstimate();
  const fallback: Position =
    typeof window !== 'undefined'
      ? {
          x: window.innerWidth - width - 20,
          y: window.innerHeight - height - 20,
        }
      : { x: 24, y: 24 };

  if (typeof window === 'undefined') return fallback;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Position>;
      if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
        return clampPosition({ x: parsed.x, y: parsed.y }, width, height);
      }
    }
  } catch {
    // Ignore storage read errors and use bottom-right default
  }

  return clampPosition(fallback, width, height);
}

export function RobotAssistant({
  name = 'Bookie',
  idleSrc = '/assets/robot/robot-assistant.png',
  blinkingSrc = '/assets/robot/robot-blinking-animation.gif',
  welcomeMessage = 'Hey there! 👋 Need any help?',
  reduceMotion = false,
  isOpen: controlledOpen,
  onToggle,
  customDialog,
  chatPanelSlot,
  onPopupChange,
}: RobotAssistantProps) {
  const [isBlinking, setIsBlinking] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [internalOpen, setInternalOpen] = useState(false);
  const [isTabVisible, setIsTabVisible] = useState(true);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [position, setPosition] = useState<Position>(getInitialPosition);
  const [isDragging, setIsDragging] = useState(false);

  // Track asset availability cleanly so we never display broken image icons
  const [idleFailed, setIdleFailed] = useState(false);
  const [blinkFailed, setBlinkFailed] = useState(false);

  const isControlled = controlledOpen !== undefined;
  const isPopupOpen = isControlled ? controlledOpen : internalOpen;

  // Refs prevent duplicate blink triggers and keep drag tracking smooth
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const suppressNextClickRef = useRef(false);
  const hoverBlinkLockedRef = useRef(false);
  const idleTimerRef = useRef<number | null>(null);
  const blinkEndTimerRef = useRef<number | null>(null);
  const doubleBlinkTimerRef = useRef<number | null>(null);
  const isBlinkingRef = useRef(false);
  const isHoveredRef = useRef(false);
  const isTabVisibleRef = useRef(true);
  const motionDisabledRef = useRef(false);

  const motionDisabled = reduceMotion || prefersReducedMotion;

  const getActualSize = useCallback(() => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (rect && rect.width > 0 && rect.height > 0) {
      return { width: rect.width, height: rect.height };
    }
    return getRobotSizeEstimate();
  }, []);

  // Re-clamp robot inside viewport on resize
  useEffect(() => {
    const handleResize = () => {
      const { width, height } = getActualSize();
      setPosition((prev) => clampPosition(prev, width, height));
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [getActualSize]);

  useEffect(() => {
    isBlinkingRef.current = isBlinking;
  }, [isBlinking]);

  useEffect(() => {
    isHoveredRef.current = isHovered;
  }, [isHovered]);

  useEffect(() => {
    isTabVisibleRef.current = isTabVisible;
  }, [isTabVisible]);

  useEffect(() => {
    motionDisabledRef.current = motionDisabled;
  }, [motionDisabled]);

  useEffect(() => {
    setIdleFailed(false);
  }, [idleSrc]);

  useEffect(() => {
    setBlinkFailed(false);
  }, [blinkingSrc]);

  // Respect OS-level prefers-reduced-motion preference
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setPrefersReducedMotion(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // Pause unnecessary timers/animations when the browser tab is hidden
  useEffect(() => {
    const handleVisibility = () => {
      setIsTabVisible(!document.hidden);
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  const clearAllTimers = useCallback(() => {
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
    if (blinkEndTimerRef.current !== null) {
      window.clearTimeout(blinkEndTimerRef.current);
      blinkEndTimerRef.current = null;
    }
    if (doubleBlinkTimerRef.current !== null) {
      window.clearTimeout(doubleBlinkTimerRef.current);
      doubleBlinkTimerRef.current = null;
    }
  }, []);

  const triggerBlink = useCallback((allowDouble = false) => {
    if (motionDisabledRef.current || !isTabVisibleRef.current) return;
    if (isBlinkingRef.current) return;

    setIsBlinking(true);
    isBlinkingRef.current = true;

    if (blinkEndTimerRef.current !== null) {
      window.clearTimeout(blinkEndTimerRef.current);
    }

    blinkEndTimerRef.current = window.setTimeout(() => {
      setIsBlinking(false);
      isBlinkingRef.current = false;

      if (
        allowDouble &&
        !isHoveredRef.current &&
        isTabVisibleRef.current &&
        !motionDisabledRef.current &&
        Math.random() < DOUBLE_BLINK_CHANCE
      ) {
        doubleBlinkTimerRef.current = window.setTimeout(() => {
          triggerBlink(false);
        }, DOUBLE_BLINK_GAP_MS);
      }
    }, BLINK_DURATION_MS);
  }, []);

  // Randomized natural idle blinking loop
  useEffect(() => {
    clearAllTimers();

    if (motionDisabled || !isTabVisible) {
      setIsBlinking(false);
      return;
    }

    const scheduleNextIdleBlink = () => {
      const delay =
        IDLE_BLINK_MIN_MS + Math.random() * (IDLE_BLINK_MAX_MS - IDLE_BLINK_MIN_MS);
      idleTimerRef.current = window.setTimeout(() => {
        if (!isHoveredRef.current && isTabVisibleRef.current && !motionDisabledRef.current) {
          triggerBlink(true);
        }
        scheduleNextIdleBlink();
      }, delay);
    };

    scheduleNextIdleBlink();

    return clearAllTimers;
  }, [motionDisabled, isTabVisible, triggerBlink, clearAllTimers]);

  const handleClosePopup = useCallback(() => {
    if (isControlled) {
      if (controlledOpen) onToggle?.();
    } else {
      setInternalOpen(false);
    }
    onPopupChange?.(false);
  }, [isControlled, controlledOpen, onToggle, onPopupChange]);

  // Close popup on Escape key
  useEffect(() => {
    if (!isPopupOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClosePopup();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPopupOpen, handleClosePopup]);

  const handlePointerEnter = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType !== 'mouse') return;
    setIsHovered(true);
    if (!hoverBlinkLockedRef.current) {
      hoverBlinkLockedRef.current = true;
      triggerBlink(false);
    }
  };

  const handlePointerLeave = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType !== 'mouse') return;
    setIsHovered(false);
    hoverBlinkLockedRef.current = false;
  };

  const handlePointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    // Only drag on primary mouse button or touch/pen
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    suppressNextClickRef.current = false;
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: position.x,
      originY: position.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    const state = dragStateRef.current;
    if (!state || state.pointerId !== e.pointerId) return;

    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;

    if (!state.moved && Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX) {
      state.moved = true;
      setIsDragging(true);
    }

    if (state.moved) {
      const { width, height } = getActualSize();
      const next = clampPosition(
        { x: state.originX + dx, y: state.originY + dy },
        width,
        height,
      );
      setPosition(next);
    }
  };

  const finishDrag = (e: PointerEvent<HTMLButtonElement>) => {
    const state = dragStateRef.current;
    if (!state || state.pointerId !== e.pointerId) return;

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (state.moved) {
      suppressNextClickRef.current = true;
      setIsDragging(false);
      const { width, height } = getActualSize();
      const finalPos = clampPosition(
        {
          x: state.originX + (e.clientX - state.startX),
          y: state.originY + (e.clientY - state.startY),
        },
        width,
        height,
      );
      setPosition(finalPos);
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(finalPos));
      } catch {
        // Ignore storage write errors
      }
    }

    dragStateRef.current = null;
  };

  const handleTogglePopup = () => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    triggerBlink(false);
    if (isControlled) {
      onToggle?.();
      onPopupChange?.(!controlledOpen);
    } else {
      setInternalOpen((prev) => {
        const next = !prev;
        onPopupChange?.(next);
        return next;
      });
    }
  };

  const useRealAssets = !idleFailed;
  const showGifLayer = isBlinking && !blinkFailed;

  // Keep dialog cleanly inside the viewport from any dragged coordinate
  const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const viewportH = typeof window !== 'undefined' ? window.innerHeight : 800;
  const { width: estW, height: estH } = getRobotSizeEstimate();
  const spaceAbove = position.y - EDGE_MARGIN - 8;
  const spaceBelow = viewportH - (position.y + estH) - EDGE_MARGIN - 8;
  const openBelow = spaceBelow > spaceAbove;
  const maxDialogHeight = Math.max(200, Math.floor(openBelow ? spaceBelow : spaceAbove));

  const estDialogWidth = Math.min(368, viewportW - EDGE_MARGIN * 2);
  const centerX = position.x + estW / 2;
  const preferredLeft =
    centerX < viewportW / 2 ? position.x : position.x + estW - estDialogWidth;
  const clampedDialogLeft = Math.min(
    Math.max(EDGE_MARGIN, preferredLeft),
    Math.max(EDGE_MARGIN, viewportW - estDialogWidth - EDGE_MARGIN),
  );

  const dialogPositionClass = [
    'pointer-events-auto absolute z-10',
    openBelow ? 'top-full mt-2' : 'bottom-full mb-2',
  ].join(' ');

  const dialogStyle = {
    left: `${clampedDialogLeft - position.x}px`,
    '--bookie-dialog-max-h': `${maxDialogHeight}px`,
  } as CSSProperties;

  return (
    <div
      style={{ left: `${position.x}px`, top: `${position.y}px` }}
      className="fixed z-[45] pointer-events-none select-none"
      data-robot-state={
        isDragging ? 'dragging' : isBlinking ? 'blinking' : isHovered ? 'hover' : 'idle'
      }
    >
      <div className="relative">
        {/* Full Custom Dialog (e.g., Bookie AI Study Tutor) OR Default Welcome Popup */}
        {customDialog ? (
          <div className={dialogPositionClass} style={dialogStyle}>
            {customDialog}
          </div>
        ) : (
          isPopupOpen && (
            <div
              role="dialog"
              aria-label={`${name} AI assistant`}
              style={dialogStyle}
              className={`${dialogPositionClass} robot-popup w-[240px] sm:w-[264px] max-w-[calc(100vw-24px)] rounded-xl bg-[#FAF3E3] text-[#2B1B14] border border-[#D4AF67]/65 shadow-2xl overflow-hidden`}
            >
              <div className="px-4 py-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold leading-snug">{welcomeMessage}</p>
                </div>
                <button
                  type="button"
                  onClick={handleClosePopup}
                  aria-label={`Close ${name} greeting`}
                  className="p-1 text-[#5C4334] hover:text-[#2B1B14] transition-colors shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {chatPanelSlot && (
                <div className="border-t border-[#39251C]/15">{chatPanelSlot}</div>
              )}
            </div>
          )
        )}

        {/* Compact, Draggable Floating Robot Named Bookie */}
        <button
          ref={buttonRef}
          type="button"
          onClick={handleTogglePopup}
          onPointerEnter={handlePointerEnter}
          onPointerLeave={handlePointerLeave}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          title={`Click to chat with ${name} • Drag to move`}
          aria-label={
            isPopupOpen
              ? `Close ${name} assistant (drag to move)`
              : `Open ${name} AI study assistant (drag to move)`
          }
          aria-expanded={isPopupOpen}
          className={`pointer-events-auto relative flex flex-col items-center bg-transparent border-0 p-0 touch-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF67] rounded-xl ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          } ${
            isHovered && !isDragging && !motionDisabled && isTabVisible
              ? 'robot-hover-active'
              : 'robot-idle'
          }`}
        >
          <div className="relative w-[68px] sm:w-[78px] lg:w-[88px] aspect-[4/5]">
            {useRealAssets ? (
              <>
                <img
                  src={idleSrc}
                  alt={`${name} AI robot assistant`}
                  draggable={false}
                  decoding="async"
                  onError={() => setIdleFailed(true)}
                  className={`absolute inset-0 w-full h-full object-contain object-bottom drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)] transition-opacity duration-75 ${
                    showGifLayer ? 'opacity-0' : 'opacity-100'
                  }`}
                />
                {!blinkFailed && (
                  <img
                    src={blinkingSrc}
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    decoding="async"
                    onError={() => setBlinkFailed(true)}
                    className={`absolute inset-0 w-full h-full object-contain object-bottom drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)] transition-opacity duration-75 ${
                      showGifLayer ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                )}
              </>
            ) : (
              <FallbackRobotSprite name={name} isBlinking={isBlinking} />
            )}
          </div>
          <span className="mt-0.5 px-1.5 py-px bg-[#1C120E]/88 border border-[#D4AF67]/55 text-[9px] font-semibold tracking-[0.14em] text-[#F3E5C8] uppercase shadow-md leading-tight">
            {name}
          </span>
        </button>
      </div>
    </div>
  );
}

/**
 * Preview sprite rendered only while `public/assets/robot/robot-assistant.png`
 * has not yet been placed in the project. Mirrors the exact idle/blink state machine.
 */
function FallbackRobotSprite({ name, isBlinking }: { name: string; isBlinking: boolean }) {
  return (
    <svg
      viewBox="0 0 180 220"
      className="w-full h-full drop-shadow-[0_12px_24px_rgba(0,0,0,0.5)]"
      aria-label={`${name} AI robot assistant`}
      role="img"
    >
      <defs>
        <linearGradient id="robotBodyGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="65%" stopColor="#ECEFF2" />
          <stop offset="100%" stopColor="#CFD6DC" />
        </linearGradient>
        <linearGradient id="robotVisorGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1B2326" />
          <stop offset="100%" stopColor="#0E1416" />
        </linearGradient>
        <radialGradient id="robotEyeGlow" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor="#8BFFB2" />
          <stop offset="55%" stopColor="#2EE86E" />
          <stop offset="100%" stopColor="#18A84C" />
        </radialGradient>
      </defs>

      <ellipse cx="90" cy="204" rx="44" ry="8" fill="rgba(0,0,0,0.32)" />
      <line x1="90" y1="24" x2="90" y2="44" stroke="#CFD6DC" strokeWidth="4" strokeLinecap="round" />
      <circle cx="90" cy="20" r="7" fill="url(#robotEyeGlow)" />
      <rect x="26" y="68" width="12" height="32" rx="6" fill="#DCE2E7" />
      <rect x="142" y="68" width="12" height="32" rx="6" fill="#DCE2E7" />
      <rect x="34" y="42" width="112" height="84" rx="34" fill="url(#robotBodyGrad)" />
      <rect x="46" y="57" width="88" height="50" rx="22" fill="url(#robotVisorGrad)" />

      <g className={isBlinking ? 'robot-eye robot-eye-closed' : 'robot-eye'}>
        <ellipse cx="72" cy="82" rx="10" ry="12" fill="url(#robotEyeGlow)" />
        <ellipse cx="108" cy="82" rx="10" ry="12" fill="url(#robotEyeGlow)" />
        <circle cx="69" cy="77" r="2.6" fill="#E8FFF0" opacity="0.9" />
        <circle cx="105" cy="77" r="2.6" fill="#E8FFF0" opacity="0.9" />
      </g>

      <rect x="76" y="124" width="28" height="10" rx="4" fill="#B8C2CA" />
      <path
        d="M46 142 C32 146 28 168 36 184"
        fill="none"
        stroke="url(#robotBodyGrad)"
        strokeWidth="15"
        strokeLinecap="round"
      />
      <path
        d="M134 142 C148 146 152 168 144 184"
        fill="none"
        stroke="url(#robotBodyGrad)"
        strokeWidth="15"
        strokeLinecap="round"
      />
      <rect x="48" y="132" width="84" height="62" rx="26" fill="url(#robotBodyGrad)" />
      <rect x="76" y="152" width="28" height="16" rx="8" fill="#182124" />
      <circle cx="90" cy="160" r="4.5" fill="url(#robotEyeGlow)" />
    </svg>
  );
}
