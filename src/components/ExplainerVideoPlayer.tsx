import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Captions,
  Download,
  FileText,
  Info,
  Loader2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ClassLevel, NewtonLawKey, SubjectName, VideoJobMetadata, VideoPlan } from '../types';
import { renderCartoonExplainerFrame } from '../utils/cartoonRenderer';

interface ExplainerVideoPlayerProps {
  topic: string;
  subject: SubjectName;
  classLevel: ClassLevel;
  videoPlan: VideoPlan;
  videoJob: VideoJobMetadata | null;
  reduceMotion: boolean;
  onRetryVideo: (forceBuiltIn?: boolean) => Promise<void>;
  onSwitchNewtonLaw?: (law: NewtonLawKey) => void;
  onVideoWatched: () => void;
  showTranscriptDefault?: boolean;
}

const NEWTON_LAW_OPTIONS: Array<{ law: NewtonLawKey; label: string }> = [
  { law: 'first', label: '1st Law · Inertia' },
  { law: 'second', label: '2nd Law · F = m × a' },
  { law: 'third', label: '3rd Law · Action & Reaction' },
];

function formatTime(sec: number): string {
  const clamped = Math.max(0, Math.floor(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function ExplainerVideoPlayer({
  topic,
  subject,
  classLevel,
  videoPlan,
  videoJob,
  reduceMotion,
  onRetryVideo,
  onSwitchNewtonLaw,
  onVideoWatched,
  showTranscriptDefault = false,
}: ExplainerVideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const externalVideoRef = useRef<HTMLVideoElement | null>(null);
  const narrationAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioCacheRef = useRef<Map<string, string>>(new Map());
  const inflightFetchRef = useRef<Map<string, Promise<string | null>>>(new Map());
  const activeVoiceReqIdRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const lastTickRef = useRef<number | null>(null);
  const spokenSceneRef = useRef<number>(-1);
  const watchedFiredRef = useRef(false);
  const currentTimeRef = useRef(0);
  const voiceLoadingRef = useRef(false);
  const isVoiceSpeakingRef = useRef(false);
  const voiceSourceRef = useRef<'gemini' | 'browser' | null>(null);
  const voiceLoadingSinceRef = useRef<number | null>(null);
  const voiceStartedAtRef = useRef<number | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [muted, setMuted] = useState(false);
  const [captionsOn, setCaptionsOn] = useState(true);
  const [showTranscript, setShowTranscript] = useState(showTranscriptDefault);
  const [showProviderNote, setShowProviderNote] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [mediaDuration, setMediaDuration] = useState<number | null>(null);
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [isVoiceSpeaking, setIsVoiceSpeaking] = useState(false);
  const [voiceSource, setVoiceSource] = useState<'gemini' | 'browser' | null>(null);
  const [audioRatio, setAudioRatio] = useState<number | null>(null);

  useEffect(() => {
    currentTimeRef.current = currentTime;
  }, [currentTime]);

  useEffect(() => {
    voiceLoadingRef.current = voiceLoading;
    voiceLoadingSinceRef.current = voiceLoading ? performance.now() : null;
  }, [voiceLoading]);

  useEffect(() => {
    isVoiceSpeakingRef.current = isVoiceSpeaking;
    voiceStartedAtRef.current = isVoiceSpeaking ? performance.now() : null;
  }, [isVoiceSpeaking]);

  useEffect(() => {
    voiceSourceRef.current = voiceSource;
  }, [voiceSource]);

  useEffect(() => {
    setShowTranscript(showTranscriptDefault);
  }, [showTranscriptDefault]);

  // Compute scene timeline boundaries from videoPlan
  const sceneTimeline = useMemo(() => {
    const scenes = videoPlan.scenes.length > 0 ? videoPlan.scenes : [];
    const fallbackDur = Math.max(10, Math.round((videoPlan.targetDurationSeconds || 60) / Math.max(1, scenes.length)));
    let cursor = 0;
    return scenes.map((scene) => {
      const dur = Math.max(6, scene.durationSeconds ?? fallbackDur);
      const entry = { scene, start: cursor, end: cursor + dur, duration: dur };
      cursor += dur;
      return entry;
    });
  }, [videoPlan]);

  const isCuratedNewton = Boolean(videoJob?.provider === 'library-curated-video' && videoJob?.videoUrl);
  const externalReady = Boolean(videoJob && !videoJob.isBuiltInPreview && videoJob.status === 'ready' && videoJob.videoUrl);
  const totalDuration = useMemo(() => {
    if (externalReady && mediaDuration && mediaDuration > 0) return mediaDuration;
    if (externalReady && videoJob?.durationSeconds && videoJob.durationSeconds > 0) {
      return videoJob.durationSeconds;
    }
    if (sceneTimeline.length === 0) return Math.max(10, videoPlan.targetDurationSeconds || 60);
    return sceneTimeline[sceneTimeline.length - 1].end;
  }, [externalReady, mediaDuration, videoJob?.durationSeconds, sceneTimeline, videoPlan.targetDurationSeconds]);

  const activeEntryIndex = useMemo(() => {
    if (sceneTimeline.length === 0) return 0;
    const found = sceneTimeline.findIndex((s) => currentTime >= s.start && currentTime < s.end);
    return found === -1 ? sceneTimeline.length - 1 : found;
  }, [sceneTimeline, currentTime]);

  const activeEntry = sceneTimeline[activeEntryIndex] ?? null;
  const isJobPending = Boolean(
    videoJob && (videoJob.status === 'queued' || videoJob.status === 'preparing_scenes' || videoJob.status === 'rendering'),
  );
  const isJobFailed = Boolean(videoJob && videoJob.status === 'failed');

  const stopSpeech = useCallback(() => {
    activeVoiceReqIdRef.current += 1;
    if (narrationAudioRef.current) {
      narrationAudioRef.current.onended = null;
      narrationAudioRef.current.ontimeupdate = null;
      narrationAudioRef.current.onerror = null;
      narrationAudioRef.current.pause();
      narrationAudioRef.current.currentTime = 0;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    voiceLoadingRef.current = false;
    isVoiceSpeakingRef.current = false;
    voiceLoadingSinceRef.current = null;
    voiceStartedAtRef.current = null;
    setVoiceLoading(false);
    setIsVoiceSpeaking(false);
    setAudioRatio(null);
  }, []);

  const pickIndianEnglishVoice = useCallback((): SpeechSynthesisVoice | null => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return null;
    const exactIn = voices.find((v) => v.lang.toLowerCase() === 'en-in');
    if (exactIn) return exactIn;
    const namedIn = voices.find((v) =>
      /india|rishi|veena|heera|neerja|prabhat|lekha|aditi|raveena|en[-_]in/i.test(
        `${v.name} ${v.lang}`,
      ),
    );
    if (namedIn) return namedIn;
    return voices.find((v) => v.lang.toLowerCase().startsWith('en')) ?? null;
  }, []);

  const fetchSceneNarrationUrl = useCallback(async (text: string): Promise<string | null> => {
    const trimmed = text.trim();
    if (!trimmed) return null;
    const cached = audioCacheRef.current.get(trimmed);
    if (cached) return cached;
    const inflight = inflightFetchRef.current.get(trimmed);
    if (inflight) return inflight;

    const task = (async () => {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 8000);
      try {
        const res = await fetch('/api/video/narrate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: trimmed }),
          signal: controller.signal,
        });
        if (!res.ok) return null;
        const blob = await res.blob();
        if (!blob || blob.size < 200) return null;
        const objectUrl = URL.createObjectURL(blob);
        audioCacheRef.current.set(trimmed, objectUrl);
        return objectUrl;
      } catch {
        return null;
      } finally {
        window.clearTimeout(timeoutId);
        inflightFetchRef.current.delete(trimmed);
      }
    })();

    inflightFetchRef.current.set(trimmed, task);
    return task;
  }, []);

  const speakWithBrowserFallback = useCallback(
    (sceneIdx: number, narrationText: string, reqId: number) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      if (activeVoiceReqIdRef.current !== reqId) return;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(narrationText);
      const inVoice = pickIndianEnglishVoice();
      if (inVoice) {
        utterance.voice = inVoice;
        utterance.lang = inVoice.lang;
      } else {
        utterance.lang = 'en-IN';
      }
      utterance.rate = 1.03;
      utterance.pitch = 1.05;
      utterance.onstart = () => {
        if (activeVoiceReqIdRef.current === reqId) {
          setVoiceSource('browser');
          setIsVoiceSpeaking(true);
        }
      };
      utterance.onend = () => {
        if (activeVoiceReqIdRef.current !== reqId) return;
        isVoiceSpeakingRef.current = false;
        setIsVoiceSpeaking(false);
        const nextEntry = sceneTimeline[sceneIdx + 1];
        if (nextEntry) {
          currentTimeRef.current = nextEntry.start;
          setCurrentTime(nextEntry.start);
        } else {
          currentTimeRef.current = totalDuration;
          setCurrentTime(totalDuration);
          setIsPlaying(false);
        }
      };
      utterance.onerror = () => {
        if (activeVoiceReqIdRef.current === reqId) {
          setIsVoiceSpeaking(false);
        }
      };
      window.speechSynthesis.speak(utterance);
    },
    [pickIndianEnglishVoice, sceneTimeline, totalDuration],
  );

  const speakScene = useCallback(
    async (sceneIdx: number) => {
      if (muted) return;
      const entry = sceneTimeline[sceneIdx];
      if (!entry?.scene?.narration) return;

      const reqId = activeVoiceReqIdRef.current + 1;
      activeVoiceReqIdRef.current = reqId;
      setVoiceLoading(true);
      setAudioRatio(null);

      // Prefetch next scene narration silently for smooth transitions
      const nextEntry = sceneTimeline[sceneIdx + 1];
      if (nextEntry?.scene?.narration) {
        void fetchSceneNarrationUrl(nextEntry.scene.narration);
      }

      const wavUrl = await fetchSceneNarrationUrl(entry.scene.narration);
      if (activeVoiceReqIdRef.current !== reqId) return;
      setVoiceLoading(false);

      if (!wavUrl) {
        speakWithBrowserFallback(sceneIdx, entry.scene.narration, reqId);
        return;
      }

      let audio = narrationAudioRef.current;
      if (!audio) {
        audio = new Audio();
        narrationAudioRef.current = audio;
      } else {
        audio.pause();
      }
      audio.src = wavUrl;
      audio.currentTime = 0;

      audio.ontimeupdate = () => {
        if (activeVoiceReqIdRef.current !== reqId) return;
        if (Number.isFinite(audio!.duration) && audio!.duration > 0) {
          setAudioRatio(Math.min(1, audio!.currentTime / audio!.duration));
        }
      };
      audio.onended = () => {
        if (activeVoiceReqIdRef.current !== reqId) return;
        isVoiceSpeakingRef.current = false;
        setIsVoiceSpeaking(false);
        setAudioRatio(1);
        const upcoming = sceneTimeline[sceneIdx + 1];
        if (upcoming) {
          currentTimeRef.current = upcoming.start;
          setCurrentTime(upcoming.start);
        } else {
          currentTimeRef.current = totalDuration;
          setCurrentTime(totalDuration);
          setIsPlaying(false);
        }
      };
      audio.onerror = () => {
        if (activeVoiceReqIdRef.current !== reqId) return;
        speakWithBrowserFallback(sceneIdx, entry.scene.narration, reqId);
      };

      try {
        await audio.play();
        if (activeVoiceReqIdRef.current === reqId) {
          setVoiceSource('gemini');
          setIsVoiceSpeaking(true);
        }
      } catch {
        speakWithBrowserFallback(sceneIdx, entry.scene.narration, reqId);
      }
    },
    [fetchSceneNarrationUrl, muted, sceneTimeline, speakWithBrowserFallback, totalDuration],
  );

  // Stop speech when unmounting or pausing/muting
  useEffect(() => {
    if (!isPlaying || muted || externalReady) {
      stopSpeech();
      spokenSceneRef.current = -1;
    }
    return stopSpeech;
  }, [isPlaying, muted, externalReady, stopSpeech]);

  // Speak new scene narration in sync as timeline enters each scene
  useEffect(() => {
    if (!isPlaying || muted || externalReady || isJobPending || isJobFailed) return;
    if (spokenSceneRef.current !== activeEntryIndex) {
      spokenSceneRef.current = activeEntryIndex;
      void speakScene(activeEntryIndex);
    }
  }, [isPlaying, muted, externalReady, isJobPending, isJobFailed, activeEntryIndex, speakScene]);

  // Clear cached WAV blob URLs when lesson changes or unmounts
  useEffect(() => {
    const cache = audioCacheRef.current;
    return () => {
      for (const url of cache.values()) {
        URL.revokeObjectURL(url);
      }
      cache.clear();
    };
  }, [topic, videoPlan.title]);

  // Reset playback state when lesson or video source changes
  useEffect(() => {
    setIsPlaying(false);
    currentTimeRef.current = 0;
    setCurrentTime(0);
    setMediaDuration(null);
    voiceSourceRef.current = null;
    setVoiceSource(null);
    spokenSceneRef.current = -1;
    watchedFiredRef.current = false;
    stopSpeech();
  }, [topic, videoPlan.title, videoJob?.videoUrl, stopSpeech]);

  // Track watched state after brief engagement
  useEffect(() => {
    if (!watchedFiredRef.current && currentTime >= 3) {
      watchedFiredRef.current = true;
      onVideoWatched();
    }
  }, [currentTime, onVideoWatched]);

  // Animation loop for built-in storyboard explainer
  useEffect(() => {
    if (!isPlaying || externalReady || isJobPending || isJobFailed) {
      lastTickRef.current = null;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    const tick = (now: number) => {
      if (lastTickRef.current === null) lastTickRef.current = now;
      const dt = Math.min(0.25, Math.max(0, (now - lastTickRef.current) / 1000));
      lastTickRef.current = now;

      const prev = currentTimeRef.current;
      let next = prev + dt;

      if (activeEntry) {
        const loadingElapsed =
          voiceLoadingRef.current && voiceLoadingSinceRef.current !== null
            ? (now - voiceLoadingSinceRef.current) / 1000
            : 0;
        const speakingElapsed =
          isVoiceSpeakingRef.current && voiceStartedAtRef.current !== null
            ? (now - voiceStartedAtRef.current) / 1000
            : 0;

        // While narration loads, keep visual motion flowing inside the opening beat instead of freezing frame 0
        if (voiceLoadingRef.current && loadingElapsed < 3.5) {
          const loadCap = activeEntry.start + Math.min(2.2, activeEntry.duration * 0.25);
          next = Math.min(next, Math.max(prev, loadCap));
        } else if (isVoiceSpeakingRef.current) {
          const audioEl = narrationAudioRef.current;
          const geminiActive =
            voiceSourceRef.current === 'gemini' && audioEl && !audioEl.paused && !audioEl.ended;
          const browserActive =
            voiceSourceRef.current === 'browser' &&
            typeof window !== 'undefined' &&
            'speechSynthesis' in window &&
            window.speechSynthesis.speaking;
          const maxHoldSec = Math.max(activeEntry.duration * 1.4, 24);

          if ((geminiActive || browserActive) && speakingElapsed < maxHoldSec) {
            const cap = Math.max(activeEntry.start, activeEntry.end - 0.15);
            next = Math.min(cap, next);
          } else {
            // Audio finished or dropped its end event — resume timeline cleanly
            isVoiceSpeakingRef.current = false;
            setIsVoiceSpeaking(false);
          }
        }
      }

      if (next >= totalDuration) {
        currentTimeRef.current = totalDuration;
        setCurrentTime(totalDuration);
        setIsPlaying(false);
        stopSpeech();
        rafRef.current = null;
        return;
      }

      currentTimeRef.current = next;
      setCurrentTime(next);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      lastTickRef.current = null;
    };
  }, [isPlaying, externalReady, isJobPending, isJobFailed, activeEntry, totalDuration, stopSpeech]);

  // Render Hybrid 2D Cartoon Educational Explainer frame on 16:9 Canvas
  useEffect(() => {
    if (externalReady || isJobPending || isJobFailed) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 1280;
    const H = 720;
    if (canvas.width !== W) canvas.width = W;
    if (canvas.height !== H) canvas.height = H;

    const scene = activeEntry?.scene;
    if (!scene) return;

    const timelineLocalProgress = activeEntry
      ? Math.min(1, Math.max(0, (currentTime - activeEntry.start) / Math.max(0.01, activeEntry.duration)))
      : 0;
    const localProgress =
      isVoiceSpeaking && audioRatio !== null ? Math.max(timelineLocalProgress * 0.25, audioRatio) : timelineLocalProgress;
    const overallProgress = totalDuration > 0 ? Math.min(1, currentTime / totalDuration) : 0;
    const sceneBoundaries = sceneTimeline.map((item) =>
      totalDuration > 0 ? item.start / totalDuration : 0,
    );

    try {
      renderCartoonExplainerFrame(ctx, W, H, {
        subject,
        classLevel,
        topic,
        scene,
        sceneIndex: activeEntryIndex,
        sceneCount: sceneTimeline.length,
        localProgress,
        overallProgress,
        elapsedTime: currentTime,
        isPlaying,
        isSpeaking: isVoiceSpeaking,
        captionsOn,
        reduceMotion,
        sceneBoundaries,
      });
    } catch (err) {
      console.error('Cartoon explainer frame render error:', err);
    }
  }, [
    activeEntry,
    activeEntryIndex,
    audioRatio,
    captionsOn,
    classLevel,
    currentTime,
    externalReady,
    isJobFailed,
    isJobPending,
    isPlaying,
    isVoiceSpeaking,
    reduceMotion,
    sceneTimeline,
    subject,
    topic,
    totalDuration,
    videoJob?.status,
  ]);

  const handleTogglePlay = () => {
    if (externalReady && externalVideoRef.current) {
      if (externalVideoRef.current.paused) {
        void externalVideoRef.current.play();
        setIsPlaying(true);
      } else {
        externalVideoRef.current.pause();
        setIsPlaying(false);
      }
      return;
    }
    if (currentTimeRef.current >= totalDuration) {
      currentTimeRef.current = 0;
      setCurrentTime(0);
      spokenSceneRef.current = -1;
    }
    setIsPlaying((prev) => !prev);
  };

  const handleReplay = () => {
    if (externalReady && externalVideoRef.current) {
      externalVideoRef.current.currentTime = 0;
      void externalVideoRef.current.play();
      setIsPlaying(true);
      return;
    }
    stopSpeech();
    spokenSceneRef.current = -1;
    currentTimeRef.current = 0;
    setCurrentTime(0);
    setIsPlaying(true);
  };

  const handleSeek = (val: number) => {
    if (externalReady && externalVideoRef.current) {
      externalVideoRef.current.currentTime = val;
      currentTimeRef.current = val;
      setCurrentTime(val);
      return;
    }
    stopSpeech();
    spokenSceneRef.current = -1;
    currentTimeRef.current = val;
    setCurrentTime(val);
  };

  const handleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Fullscreen optional in sandboxed iframes
    }
  };

  const handleDownloadTranscript = () => {
    const lines = [
      `${videoPlan.title || topic}`,
      `${subject} · ${classLevel}`,
      `Duration: ~${Math.round(totalDuration)} seconds`,
      `Mode: ${externalReady ? 'Provider-generated video' : 'Built-in animated explainer'}`,
      '',
      '=== SCENE-BY-SCENE STORYBOARD & TRANSCRIPT ===',
      ...videoPlan.scenes.flatMap((s) => [
        '',
        `Scene ${s.sceneNumber}: ${s.onScreenText}`,
        `Visual: ${s.visualDescription}`,
        `Motion Notes: ${s.diagramOrMotionNotes}`,
        `Narration: ${s.narration}`,
      ]),
    ].join('\n');
    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${subject.toLowerCase().replace(/\s+/g, '-')}-explainer-transcript.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleRetry = async (forceBuiltIn = false) => {
    setRetrying(true);
    try {
      await onRetryVideo(forceBuiltIn);
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div className="border border-[#39251C]/25 bg-[#1C120E] text-[#F3E5C8] shadow-xl overflow-hidden">
      {/* Top Status & Transparency Bar */}
      <div className="px-4 py-2.5 bg-[#2A1B14] border-b border-[#D4AF67]/25 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="font-display text-lg font-semibold text-[#F3E5C8] truncate">
            {videoPlan.title || `Animated Lesson: ${topic}`}
          </span>
          <span className="px-2 py-0.5 text-[10px] font-semibold tracking-wider uppercase border border-[#D4AF67]/50 text-[#D4AF67] bg-[#1C120E] whitespace-nowrap shrink-0">
            {isCuratedNewton
              ? 'Saved Physics Video'
              : externalReady
                ? 'Generated Video'
                : 'Hybrid 2D Cartoon · en-IN'}
          </span>
        </div>

        <div className="flex items-center gap-2 text-xs text-[#F3E5C8]/75">
          {!externalReady && (
            <button
              type="button"
              onClick={() => setShowProviderNote((v) => !v)}
              className="inline-flex items-center gap-1 hover:text-[#D4AF67] cursor-pointer"
              title="About video rendering mode"
            >
              <Info className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Mode Info</span>
            </button>
          )}
          <span className="tabular-nums">{formatTime(totalDuration)}</span>
        </div>
      </div>

      {showProviderNote && !externalReady && (
        <div className="px-4 py-2.5 bg-[#39251C] border-b border-[#D4AF67]/25 text-xs text-[#F3E5C8]/90 leading-relaxed">
          Playing the <strong>Hybrid 2D Cartoon Educational Explainer</strong> with subject-adaptive visuals, comic transitions, consistent study-buddy characters, and energetic <strong>Indian-English (en-IN)</strong> narration synced with subtitles.
          {voiceSource === 'browser' && (
            <span className="block mt-1 text-[#D4AF67]">
              Currently using browser en-IN fallback voice.
            </span>
          )}
          {videoJob?.credentialsHint && (
            <span className="block mt-1 text-[#D4AF67]/85">{videoJob.credentialsHint}</span>
          )}
        </div>
      )}

      {/* 16:9 Stage */}
      <div ref={containerRef} className="relative w-full aspect-video bg-[#140C09]">
        {isJobPending ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#1C120E]">
            <Loader2 className="w-9 h-9 text-[#D4AF67] animate-spin mb-4" />
            <p className="font-display text-2xl text-[#F3E5C8]">
              {videoJob?.status === 'queued'
                ? 'Preparing Your Animated Lesson'
                : videoJob?.status === 'preparing_scenes'
                  ? 'Arranging Visual Scenes'
                  : 'Rendering Motion & Captions'}
            </p>
            <p className="text-xs sm:text-sm text-[#D4AF67]/90 mt-2 max-w-md">
              {videoJob?.statusMessage || 'Building your storyboard explainer...'}
            </p>
            <p className="text-xs text-[#F3E5C8]/55 mt-4">
              You can read the written explanation below while this finishes.
            </p>
          </div>
        ) : isJobFailed ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#1C120E]">
            <p className="font-display text-2xl text-[#F3E5C8]">Video Generation Paused</p>
            <p className="text-xs sm:text-sm text-[#F3E5C8]/75 mt-2 max-w-md">
              {videoJob?.errorMessage || 'Could not finish rendering this video right now.'}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                disabled={retrying}
                onClick={() => void handleRetry(false)}
                className="px-4 py-2 bg-[#D4AF67] text-[#1C120E] text-xs font-semibold hover:bg-[#E5C98B] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${retrying ? 'animate-spin' : ''}`} />
                <span>Retry Video</span>
              </button>
              <button
                type="button"
                disabled={retrying}
                onClick={() => void handleRetry(true)}
                className="px-4 py-2 border border-[#D4AF67]/50 text-[#F3E5C8] text-xs font-medium hover:bg-[#39251C] cursor-pointer"
              >
                Use Built-in Explainer
              </button>
            </div>
          </div>
        ) : externalReady && videoJob?.videoUrl ? (
          <video
            key={videoJob.videoUrl}
            ref={externalVideoRef}
            src={videoJob.videoUrl}
            poster={videoJob.posterUrl ?? undefined}
            controls
            playsInline
            muted={muted}
            onLoadedMetadata={(e) => {
              const dur = e.currentTarget.duration;
              if (Number.isFinite(dur) && dur > 0) setMediaDuration(dur);
            }}
            onPlay={() => {
              setIsPlaying(true);
              if (!watchedFiredRef.current) {
                watchedFiredRef.current = true;
                onVideoWatched();
              }
            }}
            onPause={() => setIsPlaying(false)}
            onEnded={() => setIsPlaying(false)}
            onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            className="w-full h-full object-contain bg-black"
          >
            <track kind="captions" label="English" />
          </video>
        ) : (
          <>
            <canvas
              ref={canvasRef}
              onClick={handleTogglePlay}
              className="w-full h-full object-contain cursor-pointer"
              aria-label={`Animated explainer lesson for ${topic}`}
            />
            {!isPlaying && currentTime === 0 && (
              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label="Play animated explainer"
                className="absolute inset-0 flex items-center justify-center bg-black/25 hover:bg-black/15 transition-colors cursor-pointer group"
              >
                <span className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#D4AF67] text-[#1C120E] flex items-center justify-center shadow-2xl group-hover:scale-105 transition-transform">
                  <Play className="w-7 h-7 sm:w-8 sm:h-8 ml-1 fill-current" />
                </span>
              </button>
            )}
          </>
        )}
      </div>

      {/* Controls Bar */}
      <div className="px-4 py-3 bg-[#241611] border-t border-[#D4AF67]/25 space-y-2.5">
        {!externalReady && (
          <div className="flex items-center gap-3">
            <span className="text-[11px] tabular-nums text-[#F3E5C8]/80 w-10">
              {formatTime(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={totalDuration}
              step={0.1}
              value={Math.min(currentTime, totalDuration)}
              onChange={(e) => handleSeek(Number(e.target.value))}
              aria-label="Seek animated lesson timeline"
              className="flex-1 accent-[#D4AF67] h-1.5 cursor-pointer"
            />
            <span className="text-[11px] tabular-nums text-[#F3E5C8]/80 w-10 text-right">
              {formatTime(totalDuration)}
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isJobPending || isJobFailed}
              onClick={handleTogglePlay}
              className="px-3.5 py-1.5 bg-[#D4AF67] text-[#1C120E] text-xs font-semibold hover:bg-[#E5C98B] inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isPlaying ? 'Pause' : 'Play'}</span>
            </button>
            <button
              type="button"
              disabled={isJobPending || isJobFailed}
              onClick={handleReplay}
              aria-label="Replay explainer"
              className="p-1.5 border border-[#D4AF67]/35 text-[#F3E5C8] hover:text-[#D4AF67] disabled:opacity-50 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setMuted((v) => !v)}
              aria-label={muted ? 'Unmute voice-over' : 'Mute voice-over'}
              className="p-1.5 border border-[#D4AF67]/35 text-[#F3E5C8] hover:text-[#D4AF67] cursor-pointer"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => setCaptionsOn((v) => !v)}
              aria-label={captionsOn ? 'Hide captions' : 'Show captions'}
              className={`px-2 py-1.5 border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer ${
                captionsOn
                  ? 'border-[#D4AF67] text-[#D4AF67] bg-[#D4AF67]/10'
                  : 'border-[#D4AF67]/30 text-[#F3E5C8]/70'
              }`}
            >
              <Captions className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">CC</span>
            </button>
            {voiceLoading && !externalReady && (
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#D4AF67] px-1">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span className="hidden sm:inline">Preparing Indian-English voice…</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {externalReady && videoJob?.videoUrl && (
              <a
                href={videoJob.videoUrl}
                download
                className="px-2.5 py-1.5 border border-[#D4AF67]/30 text-[#F3E5C8]/85 hover:text-[#D4AF67] text-[11px] font-medium inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Video</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => setShowTranscript((v) => !v)}
              className={`px-2.5 py-1.5 border text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                showTranscript
                  ? 'border-[#D4AF67] bg-[#D4AF67]/15 text-[#D4AF67]'
                  : 'border-[#D4AF67]/30 text-[#F3E5C8]/85 hover:text-[#D4AF67]'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Transcript</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadTranscript}
              className="px-2.5 py-1.5 border border-[#D4AF67]/30 text-[#F3E5C8]/85 hover:text-[#D4AF67] text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Script</span>
            </button>
            <button
              type="button"
              onClick={() => void handleFullscreen()}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              className="p-1.5 border border-[#D4AF67]/30 text-[#F3E5C8]/85 hover:text-[#D4AF67] cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Newton's Laws Quick Video Switcher (shown whenever a Newton's Law video is active) */}
        {isCuratedNewton && onSwitchNewtonLaw && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[10px] tracking-wider uppercase text-[#D4AF67]/80 mr-1">
              Newton&apos;s Laws Videos:
            </span>
            {NEWTON_LAW_OPTIONS.map((opt) => {
              const active = videoJob?.newtonLaw === opt.law;
              return (
                <button
                  key={opt.law}
                  type="button"
                  onClick={() => onSwitchNewtonLaw(opt.law)}
                  className={`px-2.5 py-1 text-[11px] border whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#D4AF67] text-[#1C120E] border-[#D4AF67] font-semibold'
                      : 'bg-[#1C120E] text-[#F3E5C8]/80 border-[#D4AF67]/30 hover:border-[#D4AF67]/70'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Scene Quick-Jump Strip */}
        {sceneTimeline.length > 0 && !externalReady && (
          <div className="flex gap-1.5 overflow-x-auto pt-1">
            {sceneTimeline.map((item, idx) => (
              <button
                key={item.scene.sceneNumber}
                type="button"
                onClick={() => handleSeek(item.start)}
                className={`px-2.5 py-1 text-[11px] border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  idx === activeEntryIndex
                    ? 'bg-[#D4AF67] text-[#1C120E] border-[#D4AF67] font-semibold'
                    : 'bg-[#1C120E] text-[#F3E5C8]/75 border-[#D4AF67]/25 hover:border-[#D4AF67]/60'
                }`}
              >
                {idx + 1}. {item.scene.onScreenText.slice(0, 26)}
                {item.scene.onScreenText.length > 26 ? '…' : ''}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Expandable Readable Transcript & Storyboard */}
      {showTranscript && (
        <div className="px-5 py-4 bg-[#FAF3E3] text-[#2B1B14] border-t border-[#D4AF67]/40 max-h-64 overflow-y-auto space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xl font-semibold">Video Transcript &amp; Storyboard</h3>
            <span className="text-[11px] text-[#5C4334]">{videoPlan.scenes.length} Scenes</span>
          </div>
          {videoPlan.scenes.map((scene) => (
            <div
              key={scene.sceneNumber}
              className="p-3 border border-[#39251C]/15 bg-white/55 text-xs leading-relaxed"
            >
              <p className="font-semibold text-[#2B1B14]">
                Scene {scene.sceneNumber}: {scene.onScreenText}
              </p>
              <p className="mt-1 text-[#2B1B14]">{scene.narration}</p>
              <p className="mt-1 text-[11px] text-[#5C4334]">
                Visual note: {scene.visualDescription}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
