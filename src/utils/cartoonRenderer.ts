import type {
  ClassLevel,
  SubjectName,
  VideoCharacterMood,
  VideoScene,
  VideoTransitionStyle,
  VideoVisualType,
} from '../types';

export interface SubjectCartoonTheme {
  bgTop: string;
  bgBottom: string;
  primary: string;
  accent: string;
  soft: string;
  ink: string;
  motif: 'grid' | 'leaf' | 'lab' | 'parchment' | 'pillar' | 'dots' | 'chart' | 'topo' | 'circuit' | 'lines';
}

export const SUBJECT_CARTOON_THEMES: Record<SubjectName, SubjectCartoonTheme> = {
  Physics: { bgTop: '#E4EFFC', bgBottom: '#F8FBFF', primary: '#1D4ED8', accent: '#F59E0B', soft: '#DBEAFE', ink: '#172033', motif: 'grid' },
  Mathematics: { bgTop: '#ECEFFA', bgBottom: '#FAFBFD', primary: '#3730A3', accent: '#E11D48', soft: '#E0E7FF', ink: '#172033', motif: 'grid' },
  Biology: { bgTop: '#E5F5EB', bgBottom: '#FAFDFA', primary: '#15803D', accent: '#F97316', soft: '#DCFCE7', ink: '#16261E', motif: 'leaf' },
  Chemistry: { bgTop: '#E2F5F5', bgBottom: '#F9FEFE', primary: '#0F766E', accent: '#E11D48', soft: '#CCFBF1', ink: '#152527', motif: 'lab' },
  History: { bgTop: '#F6ECE0', bgBottom: '#FDF9F2', primary: '#9A3412', accent: '#0F766E', soft: '#FFEDD5', ink: '#291E16', motif: 'parchment' },
  'Political Science': { bgTop: '#F5EAE4', bgBottom: '#FCFAF8', primary: '#7C2D12', accent: '#1D4ED8', soft: '#FEE2E2', ink: '#241B19', motif: 'pillar' },
  Sociology: { bgTop: '#F3EAF7', bgBottom: '#FCFAFD', primary: '#7E22CE', accent: '#EA580C', soft: '#F3E8FF', ink: '#22182B', motif: 'dots' },
  Economics: { bgTop: '#E6F4EE', bgBottom: '#F9FCFA', primary: '#047857', accent: '#D97706', soft: '#D1FAE5', ink: '#15241F', motif: 'chart' },
  'Business Studies': { bgTop: '#EAF1F8', bgBottom: '#FAFBFD', primary: '#0F4C81', accent: '#D97706', soft: '#DBEAFE', ink: '#17202E', motif: 'chart' },
  Geography: { bgTop: '#E3F2F6', bgBottom: '#F9FCFC', primary: '#0369A1', accent: '#CA8A04', soft: '#E0F2FE', ink: '#14242E', motif: 'topo' },
  'Computer Science': { bgTop: '#E7EBF9', bgBottom: '#F8F9FD', primary: '#4338CA', accent: '#059669', soft: '#E0E7FF', ink: '#15192B', motif: 'circuit' },
  English: { bgTop: '#F7EFE5', bgBottom: '#FEFBF7', primary: '#6B21A8', accent: '#B45309', soft: '#F3E8FF', ink: '#261B21', motif: 'lines' },
};

export interface CartoonFrameState {
  subject: SubjectName;
  classLevel: ClassLevel;
  topic: string;
  scene: VideoScene;
  sceneIndex: number;
  sceneCount: number;
  localProgress: number; // 0..1 inside active scene
  overallProgress: number; // 0..1 across whole video
  elapsedTime: number; // seconds
  isPlaying: boolean;
  isSpeaking: boolean;
  captionsOn: boolean;
  reduceMotion: boolean;
  sceneBoundaries: number[]; // normalized 0..1 markers
}

function clamp(n: number, min = 0, max = 1): number {
  return Math.max(min, Math.min(max, n));
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const x = clamp(t);
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - clamp(t), 3);
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawComicCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  ink: string,
  shadowOffset = 5,
  lineWidth = 3,
) {
  if (shadowOffset > 0) {
    ctx.fillStyle = ink;
    roundRectPath(ctx, x + shadowOffset, y + shadowOffset, w, h, r);
    ctx.fill();
  }
  ctx.fillStyle = fill;
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = String(text ?? '').split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length >= maxLines - 1) break;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  const usedCount = lines.join(' ').split(/\s+/).filter(Boolean).length;
  if (usedCount < words.length && lines.length > 0) {
    lines[lines.length - 1] = lines[lines.length - 1].replace(/[.,;:!?]*$/, '') + '…';
  }
  return lines.slice(0, maxLines);
}

function resolveVisualType(scene: VideoScene, sceneIndex: number): VideoVisualType {
  if (scene.visualType) return scene.visualType;
  const fallbackCycle: VideoVisualType[] = [
    'concept_flow',
    'formula_spotlight',
    'comparison_scale',
    'cycle_loop',
    'real_life_example',
    'timeline',
  ];
  return fallbackCycle[sceneIndex % fallbackCycle.length];
}

function resolveMood(scene: VideoScene, sceneIndex: number): VideoCharacterMood {
  if (scene.characterMood) return scene.characterMood;
  const moods: VideoCharacterMood[] = ['explaining', 'curious', 'thinking', 'excited', 'celebrating'];
  return moods[sceneIndex % moods.length];
}

function resolveTransition(scene: VideoScene, sceneIndex: number): VideoTransitionStyle {
  if (scene.transitionStyle) return scene.transitionStyle;
  const styles: VideoTransitionStyle[] = ['halftone_wipe', 'diagonal_slice', 'panel_pop', 'zoom_burst'];
  return styles[sceneIndex % styles.length];
}

function deriveLabels(scene: VideoScene, fallbackTopic: string): string[] {
  if (Array.isArray(scene.diagramLabels) && scene.diagramLabels.length >= 2) {
    const cleaned = scene.diagramLabels.slice(0, 4).map((l) => String(l ?? '').trim()).filter(Boolean);
    if (cleaned.length >= 2) return cleaned;
  }
  const chunks = String(scene.onScreenText ?? '')
    .split(/[:,→\-–—/|]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 3);
  if (chunks.length >= 3) return chunks.slice(0, 3);
  const words = String(fallbackTopic ?? '').split(/\s+/).filter(Boolean).slice(0, 3).join(' ');
  return [chunks[0] || words || 'Concept', 'How It Works', 'Key Takeaway'];
}

function drawSubjectBackdrop(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  theme: SubjectCartoonTheme,
  t: number,
  reduceMotion: boolean,
) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, theme.bgTop);
  grad.addColorStop(1, theme.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative subject motif (low-contrast, never distracting)
  ctx.save();
  ctx.strokeStyle = theme.primary;
  ctx.fillStyle = theme.primary;
  ctx.globalAlpha = 0.08;

  if (theme.motif === 'grid') {
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y < H; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
  } else if (theme.motif === 'circuit') {
    ctx.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      const y = 90 + i * 68;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(140 + (i % 3) * 110, y);
      ctx.lineTo(180 + (i % 3) * 110, y + 26);
      ctx.lineTo(360 + (i % 4) * 90, y + 26);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(360 + (i % 4) * 90, y + 26, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (theme.motif === 'topo') {
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(220, 460, 140 + i * 75, 70 + i * 42, -0.18, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.ellipse(1090, 160, 110 + i * 65, 58 + i * 35, 0.25, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (theme.motif === 'leaf') {
    for (let i = 0; i < 6; i++) {
      const lx = 80 + i * 230;
      const ly = i % 2 === 0 ? 110 : 540;
      ctx.beginPath();
      ctx.ellipse(lx, ly, 65, 28, i % 2 === 0 ? -0.45 : 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (theme.motif === 'lab') {
    for (let i = 0; i < 8; i++) {
      const bx = 90 + i * 160;
      const drift = reduceMotion ? 0 : Math.sin(t * 0.9 + i) * 10;
      ctx.beginPath();
      ctx.arc(bx, 180 + (i % 3) * 140 + drift, 20 + (i % 3) * 12, 0, Math.PI * 2);
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  } else if (theme.motif === 'chart') {
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 520);
    for (let x = 0; x <= W; x += 120) {
      ctx.lineTo(x, 510 - (x / W) * 160 - Math.sin(x * 0.015) * 32);
    }
    ctx.stroke();
  } else if (theme.motif === 'lines') {
    ctx.lineWidth = 1.5;
    for (let y = 76; y < H; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
  } else {
    // subtle halftone dots
    for (let x = 36; x < W; x += 56) {
      for (let y = 36; y < H; y += 56) {
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Comic halftone corner cluster (top-left & bottom-right)
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = theme.accent;
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 5; col++) {
      const r = Math.max(1.5, 6 - (row + col) * 0.7);
      ctx.beginPath();
      ctx.arc(28 + col * 18, 28 + row * 18, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(W - 28 - col * 18, H - 28 - row * 18, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Studio floor strip beneath character
  ctx.fillStyle = theme.soft;
  ctx.fillRect(0, 540, W, H - 540);
  ctx.strokeStyle = theme.ink;
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 540);
  ctx.lineTo(W, 540);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Outer comic border
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, W - 28, H - 28);
}

function drawStudyBuddyCharacter(
  ctx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  mood: VideoCharacterMood,
  theme: SubjectCartoonTheme,
  t: number,
  isSpeaking: boolean,
  reduceMotion: boolean,
) {
  const bob = reduceMotion ? 0 : Math.sin(t * (isSpeaking ? 5.2 : 2.1)) * (isSpeaking ? 4 : 2.5);
  const blinkCycle = t % 4.1;
  const isBlinking = !reduceMotion && blinkCycle > 3.92;
  const ink = theme.ink;

  ctx.save();
  ctx.translate(baseX, baseY + bob);

  // Soft ground shadow
  ctx.fillStyle = 'rgba(23, 32, 51, 0.16)';
  ctx.beginPath();
  ctx.ellipse(0, 128 - bob * 0.4, 72, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Torso / smart casual study jacket
  ctx.fillStyle = theme.primary;
  roundRectPath(ctx, -56, -8, 112, 130, 28);
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Inner cream t-shirt V panel
  ctx.fillStyle = '#FFFDF7';
  ctx.beginPath();
  ctx.moveTo(-22, -8);
  ctx.lineTo(22, -8);
  ctx.lineTo(14, 74);
  ctx.lineTo(-14, 74);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Accent hoodie drawstrings & pocket stripe
  ctx.fillStyle = theme.accent;
  roundRectPath(ctx, -40, 44, 22, 6, 3);
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-10, -2);
  ctx.lineTo(-10, 28);
  ctx.moveTo(10, -2);
  ctx.lineTo(10, 28);
  ctx.stroke();

  // Left arm (relaxed or raised for celebrating/excited)
  ctx.save();
  const leftAngle =
    mood === 'celebrating'
      ? -0.85 + (reduceMotion ? 0 : Math.sin(t * 7) * 0.1)
      : mood === 'excited'
        ? -0.55
        : 0.25;
  ctx.translate(-52, 16);
  ctx.rotate(leftAngle);
  ctx.fillStyle = theme.primary;
  roundRectPath(ctx, -18, 0, 26, 68, 13);
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.2;
  ctx.stroke();
  // Hand
  ctx.fillStyle = '#C98E62';
  ctx.beginPath();
  ctx.arc(-5, 70, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Right arm (points toward the academic board on right!)
  ctx.save();
  const rightWave = reduceMotion ? 0 : Math.sin(t * 4.5) * 0.08;
  const rightAngle =
    mood === 'explaining'
      ? -1.25 + rightWave
      : mood === 'excited' || mood === 'celebrating'
        ? -1.95 + rightWave
        : mood === 'thinking'
          ? -2.25
          : -1.05 + rightWave;
  ctx.translate(50, 14);
  ctx.rotate(rightAngle);
  ctx.fillStyle = theme.primary;
  roundRectPath(ctx, -10, 0, 26, 72, 13);
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.2;
  ctx.stroke();
  // Hand + subtle pointer finger
  ctx.fillStyle = '#C98E62';
  ctx.beginPath();
  ctx.arc(3, 74, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (mood === 'explaining' || mood === 'curious') {
    roundRectPath(ctx, 1, 80, 7, 18, 3.5);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Neck
  ctx.fillStyle = '#B87D52';
  roundRectPath(ctx, -15, -30, 30, 28, 8);
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Ears
  ctx.fillStyle = '#C98E62';
  ctx.beginPath();
  ctx.arc(-52, -74, 13, 0, Math.PI * 2);
  ctx.arc(52, -74, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.fillStyle = '#C98E62';
  ctx.beginPath();
  ctx.ellipse(0, -78, 52, 56, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Subtle warm cheek blush
  ctx.fillStyle = 'rgba(225, 92, 92, 0.22)';
  ctx.beginPath();
  ctx.ellipse(-30, -64, 10, 6, 0, 0, Math.PI * 2);
  ctx.ellipse(30, -64, 10, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Expressive dark hair with crisp highlight sweep
  ctx.fillStyle = '#1E1A22';
  ctx.beginPath();
  ctx.moveTo(-52, -80);
  ctx.quadraticCurveTo(-56, -138, 0, -142);
  ctx.quadraticCurveTo(56, -138, 52, -80);
  ctx.quadraticCurveTo(36, -108, 12, -108);
  ctx.quadraticCurveTo(-8, -98, -28, -110);
  ctx.quadraticCurveTo(-44, -104, -52, -80);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Hair shine
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(-4, -92, 32, -Math.PI * 0.8, -Math.PI * 0.45);
  ctx.stroke();

  // Eyebrows based on mood
  ctx.strokeStyle = '#1E1A22';
  ctx.lineWidth = 3.5;
  const browLift = mood === 'excited' || mood === 'curious' ? -5 : mood === 'thinking' ? -2 : 0;
  ctx.beginPath();
  ctx.moveTo(-28, -97 + browLift);
  ctx.quadraticCurveTo(-18, -102 + browLift, -8, -96 + browLift);
  ctx.moveTo(8, -96 + (mood === 'thinking' ? -6 : browLift));
  ctx.quadraticCurveTo(18, -102 + (mood === 'thinking' ? -7 : browLift), 28, -97 + browLift);
  ctx.stroke();

  // Eyes (natural blink + looking slightly right at diagram)
  if (isBlinking) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-26, -78);
    ctx.quadraticCurveTo(-18, -72, -10, -78);
    ctx.moveTo(10, -78);
    ctx.quadraticCurveTo(18, -72, 26, -78);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(-18, -78, 10, 11, 0, 0, Math.PI * 2);
    ctx.ellipse(18, -78, 10, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#1E1A22';
    ctx.beginPath();
    ctx.arc(-15, -77, 5, 0, Math.PI * 2);
    ctx.arc(21, -77, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-13.5, -79, 2, 0, Math.PI * 2);
    ctx.arc(22.5, -79, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Friendly nose
  ctx.strokeStyle = '#8F5838';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(2, -73);
  ctx.quadraticCurveTo(6, -65, 1, -63);
  ctx.stroke();

  // Animated talking mouth
  const talkOpen =
    isSpeaking && !reduceMotion ? Math.abs(Math.sin(t * 15)) * 9 + 2 : 0;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  if (talkOpen > 2.5) {
    ctx.fillStyle = '#6E2626';
    ctx.beginPath();
    ctx.ellipse(0, -49, 12, talkOpen * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (mood === 'thinking') {
    ctx.beginPath();
    ctx.moveTo(-10, -48);
    ctx.quadraticCurveTo(0, -51, 10, -47);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-14, -52);
    ctx.quadraticCurveTo(0, mood === 'celebrating' || mood === 'excited' ? -36 : -40, 14, -52);
    ctx.stroke();
  }

  // Thought/spark mood icon near head
  if (mood === 'thinking') {
    ctx.fillStyle = theme.accent;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(-62, -124, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.font = '800 18px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('?', -62, -118);
  } else if (mood === 'excited' || mood === 'celebrating') {
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 4;
    for (let i = 0; i < 3; i++) {
      const ang = -2.5 + i * 0.45;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * 62, -110 + Math.sin(ang) * 62);
      ctx.lineTo(Math.cos(ang) * 78, -110 + Math.sin(ang) * 78);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawMiniBookieSidekick(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  theme: SubjectCartoonTheme,
  t: number,
  reduceMotion: boolean,
) {
  const hoverY = reduceMotion ? 0 : Math.sin(t * 3.1 + 1.2) * 6;
  const blink = !reduceMotion && t % 3.6 > 3.45;
  const ink = theme.ink;

  ctx.save();
  ctx.translate(x, y + hoverY);

  // Antenna
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, -28);
  ctx.lineTo(0, -40);
  ctx.stroke();
  ctx.fillStyle = '#2EE86E';
  ctx.beginPath();
  ctx.arc(0, -43, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Body (white robot echo of Bookie!)
  ctx.fillStyle = '#FFFFFF';
  roundRectPath(ctx, -28, -28, 56, 48, 16);
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Visor screen
  ctx.fillStyle = '#172033';
  roundRectPath(ctx, -21, -18, 42, 24, 9);
  ctx.fill();

  // Glowing green eyes
  if (blink) {
    ctx.strokeStyle = '#2EE86E';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-14, -6);
    ctx.lineTo(-4, -6);
    ctx.moveTo(4, -6);
    ctx.lineTo(14, -6);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#2EE86E';
    ctx.beginPath();
    ctx.arc(-9, -6, 5, 0, Math.PI * 2);
    ctx.arc(9, -6, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Little hovering torso pill
  ctx.fillStyle = theme.accent;
  roundRectPath(ctx, -18, 22, 36, 16, 8);
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.restore();
}

function drawSubjectPropIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  theme: SubjectCartoonTheme,
  subject: SubjectName,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = 3;

  // Circle badge backdrop
  ctx.fillStyle = theme.accent;
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  if (subject === 'Biology') {
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 24, 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-12, 14);
    ctx.lineTo(12, -14);
    ctx.stroke();
  } else if (subject === 'Chemistry') {
    ctx.beginPath();
    ctx.moveTo(-9, -20);
    ctx.lineTo(9, -20);
    ctx.lineTo(9, -6);
    ctx.lineTo(22, 18);
    ctx.lineTo(-22, 18);
    ctx.lineTo(-9, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (subject === 'Physics' || subject === 'Mathematics') {
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 11, 0.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 11, -0.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = theme.ink;
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (subject === 'Computer Science') {
    roundRectPath(ctx, -20, -14, 40, 28, 4);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = theme.primary;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-10, -4);
    ctx.lineTo(-4, 2);
    ctx.lineTo(-10, 8);
    ctx.moveTo(0, 8);
    ctx.lineTo(10, 8);
    ctx.stroke();
  } else {
    // Open storybook emblem for humanities / economics / geography / English
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(-22, -18);
    ctx.lineTo(-22, 14);
    ctx.lineTo(0, 18);
    ctx.lineTo(22, 14);
    ctx.lineTo(22, -18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(0, 18);
    ctx.stroke();
  }
  ctx.restore();
}

function drawAcademicDiagram(
  ctx: CanvasRenderingContext2D,
  visualType: VideoVisualType,
  area: { x: number; y: number; w: number; h: number },
  labels: string[],
  highlightText: string,
  scene: VideoScene,
  theme: SubjectCartoonTheme,
  subject: SubjectName,
  p: number,
  t: number,
  reduceMotion: boolean,
) {
  const { x, y, w, h } = area;
  const ink = theme.ink;
  const animP = reduceMotion ? 1 : p;

  if (visualType === 'concept_flow') {
    const count = Math.min(3, Math.max(2, labels.length));
    const cardW = count === 3 ? 218 : 300;
    const cardH = 128;
    const gap = count === 3 ? 52 : 76;
    const startX = x + (w - (cardW * count + gap * (count - 1))) / 2;
    const cardY = y + (h - cardH) / 2;
    const fills = [theme.primary, '#FFFFFF', theme.accent];
    const textColors = ['#FFFFFF', ink, ink];

    for (let i = 0; i < count; i++) {
      const reveal = reduceMotion ? 1 : easeOutBack(clamp((animP - i * 0.16) / 0.28));
      const cx = startX + i * (cardW + gap);
      const scale = 0.72 + 0.28 * reveal;

      ctx.save();
      ctx.translate(cx + cardW / 2, cardY + cardH / 2);
      ctx.scale(scale, scale);
      ctx.globalAlpha = clamp(reveal * 1.4);

      drawComicCard(ctx, -cardW / 2, -cardH / 2, cardW, cardH, 16, fills[i % 3], ink, 5, 3);

      // Step badge
      ctx.fillStyle = ink;
      roundRectPath(ctx, -cardW / 2 + 12, -cardH / 2 - 14, 40, 26, 8);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`0${i + 1}`, -cardW / 2 + 32, -cardH / 2 + 4);

      ctx.fillStyle = textColors[i % 3];
      ctx.font = '700 20px "Plus Jakarta Sans", system-ui, sans-serif';
      const lines = wrapLines(ctx, labels[i], cardW - 28, 3);
      lines.forEach((ln, li) => {
        ctx.fillText(ln, 0, -((lines.length - 1) * 13) + li * 26 + 8);
      });
      ctx.restore();

      if (i < count - 1) {
        const ax1 = cx + cardW + 8;
        const ax2 = ax1 + gap - 16;
        const ay = cardY + cardH / 2;
        const arrowVis = reduceMotion ? 1 : clamp((animP - (i * 0.16 + 0.18)) / 0.2);
        ctx.save();
        ctx.globalAlpha = arrowVis;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(ax1, ay);
        ctx.lineTo(ax1 + (ax2 - ax1) * arrowVis, ay);
        ctx.stroke();
        if (arrowVis > 0.75) {
          ctx.fillStyle = ink;
          ctx.beginPath();
          ctx.moveTo(ax2, ay);
          ctx.lineTo(ax2 - 12, ay - 9);
          ctx.lineTo(ax2 - 12, ay + 9);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    }
    return;
  }

  if (visualType === 'formula_spotlight') {
    const scale = reduceMotion ? 1 : 0.88 + 0.12 * easeOutBack(clamp(animP / 0.3));
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2 - 18);
    ctx.scale(scale, scale);

    // Chalkboard / spotlight card
    drawComicCard(ctx, -330, -90, 660, 128, 18, ink, theme.accent, 6, 3.5);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 32px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    const formulaText = highlightText || labels[0] || scene.onScreenText;
    const fLines = wrapLines(ctx, formulaText, 600, 2);
    fLines.forEach((ln, idx) => {
      ctx.fillText(ln, 0, fLines.length === 1 ? -14 : -32 + idx * 40);
    });
    ctx.restore();

    // Supporting breakdown pills below formula
    const chipCount = Math.min(3, labels.length);
    const chipW = 210;
    const gap = 24;
    const startX = x + (w - (chipCount * chipW + (chipCount - 1) * gap)) / 2;
    for (let i = 0; i < chipCount; i++) {
      const vis = reduceMotion ? 1 : clamp((animP - 0.25 - i * 0.14) / 0.22);
      const cy = y + h - 68 + (1 - easeOutCubic(vis)) * 18;
      ctx.save();
      ctx.globalAlpha = vis;
      drawComicCard(ctx, startX + i * (chipW + gap), cy, chipW, 46, 12, theme.soft, ink, 3, 2.5);
      ctx.fillStyle = ink;
      ctx.font = '700 15px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(wrapLines(ctx, labels[i], chipW - 18, 1)[0] || '', startX + i * (chipW + gap) + chipW / 2, cy + 28);
      ctx.restore();
    }
    return;
  }

  if (visualType === 'comparison_scale') {
    const tilt = reduceMotion ? 0 : Math.sin(t * 2.2) * 0.04;
    const leftText = labels[0] || 'Concept A';
    const rightText = labels[1] || 'Concept B';

    // Central fulcrum triangle
    const cx = x + w / 2;
    const base = y + h - 18;
    ctx.fillStyle = theme.accent;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, base - 42);
    ctx.lineTo(cx - 28, base);
    ctx.lineTo(cx + 28, base);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tilting beam
    ctx.save();
    ctx.translate(cx, base - 44);
    ctx.rotate(tilt);
    ctx.fillStyle = ink;
    roundRectPath(ctx, -250, -7, 500, 14, 7);
    ctx.fill();
    ctx.restore();

    // Left comparison card
    const revealL = reduceMotion ? 1 : easeOutBack(clamp(animP / 0.28));
    drawComicCard(
      ctx,
      x + 42,
      y + 38 + (1 - revealL) * 20,
      320,
      138,
      16,
      theme.soft,
      ink,
      5,
      3,
    );
    ctx.fillStyle = theme.primary;
    ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('SIDE A', x + 64, y + 66);
    ctx.fillStyle = ink;
    ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
    wrapLines(ctx, leftText, 276, 3).forEach((ln, idx) => {
      ctx.fillText(ln, x + 64, y + 100 + idx * 28);
    });

    // VS badge
    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.arc(cx, y + 106, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.font = '800 16px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('VS', cx, y + 112);

    // Right comparison card
    const revealR = reduceMotion ? 1 : easeOutBack(clamp((animP - 0.16) / 0.28));
    drawComicCard(
      ctx,
      x + w - 362,
      y + 38 + (1 - revealR) * 20,
      320,
      138,
      16,
      '#FFFFFF',
      ink,
      5,
      3,
    );
    ctx.fillStyle = theme.accent;
    ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('SIDE B', x + w - 340, y + 66);
    ctx.fillStyle = ink;
    ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
    wrapLines(ctx, rightText, 276, 3).forEach((ln, idx) => {
      ctx.fillText(ln, x + w - 340, y + 100 + idx * 28);
    });
    return;
  }

  if (visualType === 'cycle_loop') {
    const cx = x + w / 2;
    const cy = y + h / 2 + 4;
    const rx = 205;
    const ry = 82;

    // Animated ring
    ctx.strokeStyle = theme.primary;
    ctx.lineWidth = 6;
    ctx.setLineDash([14, 10]);
    ctx.lineDashOffset = reduceMotion ? 0 : -t * 36;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Center cycle badge
    ctx.fillStyle = theme.accent;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CYCLE', cx, cy + 5);

    const nodes = labels.slice(0, 3);
    while (nodes.length < 3) nodes.push(`Step ${nodes.length + 1}`);
    const angles = [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6];

    nodes.forEach((lbl, idx) => {
      const vis = reduceMotion ? 1 : easeOutBack(clamp((animP - idx * 0.16) / 0.28));
      const nx = cx + Math.cos(angles[idx]) * rx;
      const ny = cy + Math.sin(angles[idx]) * ry;
      const nw = 196;
      const nh = 58;
      ctx.save();
      ctx.translate(nx, ny);
      ctx.scale(0.75 + 0.25 * vis, 0.75 + 0.25 * vis);
      drawComicCard(ctx, -nw / 2, -nh / 2, nw, nh, 14, idx === 0 ? theme.primary : '#FFFFFF', ink, 4, 2.8);
      ctx.fillStyle = idx === 0 ? '#FFFFFF' : ink;
      ctx.font = '700 15px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(wrapLines(ctx, lbl, nw - 20, 2)[0] || lbl, 0, 5);
      ctx.restore();
    });
    return;
  }

  if (visualType === 'chart_bars') {
    const chartX = x + 90;
    const chartY = y + 26;
    const chartW = w - 180;
    const chartH = h - 72;

    // Axes
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(chartX, chartY);
    ctx.lineTo(chartX, chartY + chartH);
    ctx.lineTo(chartX + chartW, chartY + chartH);
    ctx.stroke();

    const items = labels.slice(0, 3);
    while (items.length < 3) items.push(`Factor ${items.length + 1}`);
    const ratios = [0.46, 0.86, 0.65];
    const barColors = [theme.soft, theme.primary, theme.accent];
    const barW = 130;
    const gap = (chartW - items.length * barW) / (items.length + 1);

    items.forEach((lbl, idx) => {
      const grow = reduceMotion ? 1 : easeOutCubic(clamp((animP - idx * 0.14) / 0.35));
      const bh = chartH * ratios[idx] * grow;
      const bx = chartX + gap + idx * (barW + gap);
      const by = chartY + chartH - bh;
      drawComicCard(ctx, bx, by, barW, Math.max(12, bh), 10, barColors[idx % 3], ink, 4, 3);

      ctx.fillStyle = ink;
      ctx.font = '700 15px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(wrapLines(ctx, lbl, barW + 24, 1)[0] || lbl, bx + barW / 2, chartY + chartH + 28);
    });
    return;
  }

  if (visualType === 'timeline') {
    const lineY = y + h / 2 + 12;
    const lineX1 = x + 64;
    const lineX2 = x + w - 64;
    const progress = reduceMotion ? 1 : easeOutCubic(clamp(animP / 0.55));

    ctx.strokeStyle = 'rgba(23, 32, 51, 0.2)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(lineX1, lineY);
    ctx.lineTo(lineX2, lineY);
    ctx.stroke();

    ctx.strokeStyle = theme.primary;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(lineX1, lineY);
    ctx.lineTo(lineX1 + (lineX2 - lineX1) * progress, lineY);
    ctx.stroke();

    const items = labels.slice(0, 3);
    while (items.length < 3) items.push(`Phase ${items.length + 1}`);
    items.forEach((lbl, idx) => {
      const mx = lineX1 + ((lineX2 - lineX1) / (items.length + 1)) * (idx + 1);
      const vis = reduceMotion ? 1 : easeOutBack(clamp((animP - idx * 0.16) / 0.25));
      ctx.save();
      ctx.translate(mx, lineY);
      ctx.scale(0.8 + 0.2 * vis, 0.8 + 0.2 * vis);

      ctx.fillStyle = idx === 1 ? theme.accent : theme.primary;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 14px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${idx + 1}`, 0, 5);

      const above = idx % 2 === 0;
      const boxY = above ? -102 : 34;
      drawComicCard(ctx, -104, boxY, 208, 66, 12, '#FFFFFF', ink, 4, 2.5);
      ctx.fillStyle = ink;
      ctx.font = '700 15px "Plus Jakarta Sans", system-ui, sans-serif';
      wrapLines(ctx, lbl, 184, 2).forEach((ln, li, arr) => {
        ctx.fillText(ln, 0, boxY + (arr.length === 1 ? 38 : 26 + li * 21));
      });
      ctx.restore();
    });
    return;
  }

  // real_life_example — Illustrated comic vignette card
  drawComicCard(ctx, x + 36, y + 24, w - 72, h - 42, 18, theme.soft, ink, 5, 3);
  drawSubjectPropIcon(ctx, x + 124, y + h / 2 + 2, theme, subject);

  ctx.fillStyle = theme.primary;
  ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('REAL-LIFE CONNECTION', x + 196, y + 66);

  ctx.fillStyle = ink;
  ctx.font = '700 24px "Plus Jakarta Sans", system-ui, sans-serif';
  wrapLines(ctx, scene.visualDescription || scene.onScreenText || scene.narration, w - 266, 3).forEach((ln, idx) => {
    ctx.fillText(ln, x + 196, y + 104 + idx * 32);
  });

  // Compact keyword tag strip
  let tagX = x + 196;
  labels.slice(0, 3).forEach((lbl) => {
    ctx.font = '700 13px "Plus Jakarta Sans", system-ui, sans-serif';
    const tw = Math.min(180, ctx.measureText(lbl).width + 24);
    if (tagX + tw > x + w - 54) return;
    drawComicCard(ctx, tagX, y + h - 68, tw, 30, 8, '#FFFFFF', ink, 2, 2);
    ctx.fillStyle = ink;
    ctx.fillText(wrapLines(ctx, lbl, tw - 16, 1)[0] || lbl, tagX + 12, y + h - 48);
    tagX += tw + 12;
  });
}

function drawComicTransition(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  style: VideoTransitionStyle,
  localProgress: number,
  theme: SubjectCartoonTheme,
) {
  if (localProgress >= 0.11) return;
  const p = clamp(localProgress / 0.11);

  ctx.save();
  if (style === 'halftone_wipe') {
    const cover = (1 - easeOutCubic(p)) * W;
    ctx.fillStyle = theme.primary;
    ctx.fillRect(W - cover, 0, cover, H);
    ctx.fillStyle = theme.accent;
    ctx.fillRect(W - cover - 14, 0, 14, H);
  } else if (style === 'diagonal_slice') {
    const offset = easeOutCubic(p) * (W + 400);
    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.moveTo(offset - 240, 0);
    ctx.lineTo(W + 200, 0);
    ctx.lineTo(W + 200, H);
    ctx.lineTo(offset - 440, H);
    ctx.closePath();
    ctx.fill();
  } else if (style === 'zoom_burst') {
    ctx.globalAlpha = (1 - p) * 0.4;
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 8;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(W / 2 + Math.cos(a) * (180 + p * 380), H / 2 + Math.sin(a) * (180 + p * 380));
      ctx.lineTo(W / 2 + Math.cos(a) * 860, H / 2 + Math.sin(a) * 860);
      ctx.stroke();
    }
  } else {
    // panel_pop subtle flash border
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = (1 - p) * 24;
    ctx.strokeRect(14, 14, W - 28, H - 28);
  }
  ctx.restore();
}

export function renderCartoonExplainerFrame(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  state: CartoonFrameState,
) {
  const {
    subject,
    classLevel,
    topic,
    scene,
    sceneIndex,
    sceneCount,
    localProgress,
    overallProgress,
    elapsedTime,
    isPlaying,
    isSpeaking,
    captionsOn,
    reduceMotion,
    sceneBoundaries,
  } = state;

  const theme = SUBJECT_CARTOON_THEMES[subject] ?? SUBJECT_CARTOON_THEMES.Physics;
  const visualType = resolveVisualType(scene, sceneIndex);
  const mood = resolveMood(scene, sceneIndex);
  const transition = resolveTransition(scene, sceneIndex);
  const labels = deriveLabels(scene, topic);
  // Show a crisp, fully revealed diagram on the initial paused thumbnail frame
  const isInitialPreview = !isPlaying && elapsedTime <= 0.01 && localProgress <= 0.01;
  const displayProgress = isInitialPreview ? 1 : localProgress;

  drawSubjectBackdrop(ctx, W, H, theme, elapsedTime, reduceMotion);

  // Header strip: Subject pill + Class + Scene Counter
  drawComicCard(ctx, 42, 32, 230, 40, 10, theme.ink, theme.accent, 3, 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 14px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${subject.toUpperCase()} · ${classLevel.toUpperCase()}`, 157, 57);

  ctx.fillStyle = theme.ink;
  ctx.font = '700 15px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(wrapLines(ctx, topic, 580, 1)[0] || topic, 294, 57);

  drawComicCard(ctx, W - 188, 32, 146, 40, 10, theme.accent, theme.ink, 3, 2.5);
  ctx.fillStyle = theme.ink;
  ctx.font = '800 14px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`SCENE ${sceneIndex + 1} / ${Math.max(1, sceneCount)}`, W - 115, 57);

  // Left Cartoon Cast Stage (consistent characters across every scene!)
  drawMiniBookieSidekick(ctx, 276, 224, theme, elapsedTime, reduceMotion);
  drawStudyBuddyCharacter(ctx, 162, 412, mood, theme, elapsedTime, isSpeaking, reduceMotion);

  // Right Academic Visual Panel
  const panelX = 342;
  const panelY = 98;
  const panelW = 896;
  const panelH = 442;
  const popScale =
    reduceMotion || isInitialPreview ? 1 : 0.96 + 0.04 * easeOutCubic(clamp(displayProgress / 0.16));

  ctx.save();
  ctx.translate(panelX + panelW / 2, panelY + panelH / 2);
  ctx.scale(popScale, popScale);
  ctx.translate(-(panelX + panelW / 2), -(panelY + panelH / 2));

  drawComicCard(ctx, panelX, panelY, panelW, panelH, 22, '#FFFFFF', theme.ink, 7, 3.5);

  // Scene headline inside board
  ctx.fillStyle = theme.ink;
  ctx.font = '800 30px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'left';
  const headline = wrapLines(ctx, scene.onScreenText, 610, 2);
  headline.forEach((ln, idx) => {
    ctx.fillText(ln, panelX + 34, panelY + 50 + idx * 34);
  });

  // Popping Highlight Keyword / Formula Badge
  if (scene.highlightText) {
    ctx.font = '800 15px "Plus Jakarta Sans", system-ui, sans-serif';
    const badgeLabel = wrapLines(ctx, scene.highlightText, 240, 1)[0] || scene.highlightText;
    const bw = Math.min(268, Math.max(120, ctx.measureText(badgeLabel).width + 32));
    const bx = panelX + panelW - bw - 28;
    const by = panelY + 26;
    drawComicCard(ctx, bx, by, bw, 38, 10, theme.accent, theme.ink, 3, 2.5);
    ctx.fillStyle = theme.ink;
    ctx.textAlign = 'center';
    ctx.fillText(badgeLabel, bx + bw / 2, by + 24);
  }

  // Divider inside academic panel
  ctx.strokeStyle = theme.soft;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(panelX + 28, panelY + 94);
  ctx.lineTo(panelX + panelW - 28, panelY + 94);
  ctx.stroke();

  // Animated Concept Demonstration Area
  drawAcademicDiagram(
    ctx,
    visualType,
    {
      x: panelX + 26,
      y: panelY + 108,
      w: panelW - 52,
      h: 274,
    },
    labels,
    scene.highlightText || '',
    scene,
    theme,
    subject,
    displayProgress,
    elapsedTime,
    reduceMotion,
  );

  // Subtle motion / key visual takeaway footer inside panel
  ctx.fillStyle = 'rgba(23, 32, 51, 0.65)';
  ctx.font = '600 14px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'left';
  const noteLine = wrapLines(ctx, scene.diagramOrMotionNotes || scene.visualDescription, panelW - 68, 1)[0];
  if (noteLine) {
    ctx.fillText(noteLine, panelX + 34, panelY + panelH - 22);
  }
  ctx.restore();

  // Synchronized Subtitle Bar (word-by-word highlight progression)
  if (captionsOn && scene.narration) {
    const capX = 62;
    const capY = H - 140;
    const capW = W - 124;
    const capH = 78;
    drawComicCard(ctx, capX, capY, capW, capH, 16, theme.ink, theme.accent, 0, 3);

    const words = scene.narration.split(/\s+/).filter(Boolean);
    const activeWordIdx = Math.min(
      words.length - 1,
      Math.floor(clamp(localProgress) * words.length),
    );
    ctx.font = '600 20px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';

    // Show a clean 2-line caption window around the currently spoken word
    const allLines = wrapLines(ctx, scene.narration, capW - 68, 2);
    const baseY = allLines.length === 1 ? capY + 46 : capY + 33;
    allLines.forEach((ln, li) => {
      ctx.fillStyle = li === 0 && activeWordIdx < words.length * 0.52 ? '#FFFFFF' : '#F8E39A';
      ctx.fillText(ln, W / 2, baseY + li * 28);
    });
  }

  // Bottom Timeline Strip with Scene Notches
  const barX = 42;
  const barY = H - 42;
  const barW = W - 84;
  ctx.fillStyle = 'rgba(23, 32, 51, 0.16)';
  roundRectPath(ctx, barX, barY, barW, 10, 5);
  ctx.fill();
  ctx.fillStyle = theme.primary;
  roundRectPath(ctx, barX, barY, Math.max(10, barW * clamp(overallProgress)), 10, 5);
  ctx.fill();
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = 2;
  ctx.strokeRect(barX, barY, barW, 10);

  for (const pct of sceneBoundaries) {
    if (pct <= 0.01 || pct >= 0.99) continue;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(barX + barW * pct - 1.5, barY - 2, 3, 14);
  }

  // Comic Transition Overlay only when actively entering a subsequent scene
  if (!reduceMotion && isPlaying && sceneIndex > 0 && localProgress > 0 && localProgress < 0.11) {
    drawComicTransition(ctx, W, H, transition, localProgress, theme);
  }
}
