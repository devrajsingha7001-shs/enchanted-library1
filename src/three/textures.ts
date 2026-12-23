import * as THREE from 'three';
import type { BookMeta } from '../types';

export function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function canCreateWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function drawLeatherGrain(ctx: CanvasRenderingContext2D, w: number, h: number, baseHex: string) {
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  // Subtle vignette so edges look hand-rubbed and rich
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.45, w * 0.12, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
  vig.addColorStop(0, 'rgba(255, 240, 210, 0.08)');
  vig.addColorStop(0.65, 'rgba(0, 0, 0, 0.04)');
  vig.addColorStop(1, 'rgba(0, 0, 0, 0.36)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // Deterministic organic grain stipple
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < Math.floor((w * h) / 140); i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 0.8 + rand() * 2.1;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.055)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawEmblem(ctx: CanvasRenderingContext2D, emblem: BookMeta['emblem'], cx: number, cy: number, r: number, color: string) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(2, r * 0.06);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Delicate outer medallion circle
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, r * 1.0, 0, Math.PI * 2);
  ctx.globalAlpha = 0.5;
  ctx.stroke();
  ctx.globalAlpha = 1;

  switch (emblem) {
    case 'leaf':
      ctx.beginPath();
      ctx.moveTo(0, r * 0.65);
      ctx.quadraticCurveTo(r * 0.62, r * 0.05, 0, -r * 0.68);
      ctx.quadraticCurveTo(-r * 0.62, r * 0.05, 0, r * 0.65);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, r * 0.65);
      ctx.lineTo(0, -r * 0.5);
      ctx.stroke();
      break;
    case 'atom':
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 3);
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.68, r * 0.25, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'scales':
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.58);
      ctx.lineTo(0, r * 0.56);
      ctx.moveTo(-r * 0.42, r * 0.56);
      ctx.lineTo(r * 0.42, r * 0.56);
      ctx.moveTo(-r * 0.56, -r * 0.34);
      ctx.lineTo(r * 0.56, -r * 0.34);
      ctx.stroke();
      [-0.56, 0.56].forEach((side) => {
        ctx.beginPath();
        ctx.moveTo(r * side, -r * 0.34);
        ctx.lineTo(r * (side - 0.18), r * 0.12);
        ctx.lineTo(r * (side + 0.18), r * 0.12);
        ctx.closePath();
        ctx.stroke();
      });
      break;
    case 'globe':
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.26, r * 0.56, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.56, 0);
      ctx.lineTo(r * 0.56, 0);
      ctx.stroke();
      break;
    case 'flask':
      ctx.beginPath();
      ctx.moveTo(-r * 0.18, -r * 0.58);
      ctx.lineTo(r * 0.18, -r * 0.58);
      ctx.moveTo(-r * 0.14, -r * 0.58);
      ctx.lineTo(-r * 0.14, -r * 0.15);
      ctx.lineTo(-r * 0.52, r * 0.52);
      ctx.lineTo(r * 0.52, r * 0.52);
      ctx.lineTo(r * 0.14, -r * 0.15);
      ctx.lineTo(r * 0.14, -r * 0.58);
      ctx.stroke();
      break;
    case 'compass':
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.62);
      ctx.lineTo(-r * 0.44, r * 0.56);
      ctx.moveTo(0, -r * 0.62);
      ctx.lineTo(r * 0.44, r * 0.56);
      ctx.moveTo(-r * 0.26, r * 0.12);
      ctx.lineTo(r * 0.26, r * 0.12);
      ctx.stroke();
      break;
    case 'pillar':
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, -r * 0.28);
      ctx.lineTo(0, -r * 0.58);
      ctx.lineTo(r * 0.55, -r * 0.28);
      ctx.closePath();
      ctx.stroke();
      [-0.36, 0, 0.36].forEach((px) => {
        ctx.beginPath();
        ctx.moveTo(r * px, -r * 0.26);
        ctx.lineTo(r * px, r * 0.42);
        ctx.stroke();
      });
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, r * 0.42);
      ctx.lineTo(r * 0.55, r * 0.42);
      ctx.stroke();
      break;
    case 'scroll':
      ctx.strokeRect(-r * 0.42, -r * 0.48, r * 0.84, r * 0.96);
      ctx.beginPath();
      ctx.moveTo(-r * 0.24, -r * 0.2);
      ctx.lineTo(r * 0.24, -r * 0.2);
      ctx.moveTo(-r * 0.24, 0);
      ctx.lineTo(r * 0.24, 0);
      ctx.moveTo(-r * 0.24, r * 0.2);
      ctx.lineTo(r * 0.1, r * 0.2);
      ctx.stroke();
      break;
    default:
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.58);
      ctx.lineTo(r * 0.46, 0);
      ctx.lineTo(0, r * 0.58);
      ctx.lineTo(-r * 0.46, 0);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      break;
  }

  ctx.restore();
}

export function createBookCoverTexture(
  title: string,
  subtitle: string,
  baseColor: string,
  accentColor: string,
  romanIndex: string,
  emblem: BookMeta['emblem'],
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const w = 512;
  const h = 768;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  drawLeatherGrain(ctx, w, h, baseColor);

  // Subtle recessed gold border frame
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 40, w - 72, h - 80);

  ctx.lineWidth = 1.5;
  ctx.globalAlpha = 0.72;
  ctx.strokeRect(52, 56, w - 104, h - 112);
  ctx.globalAlpha = 1;

  // Corner ornaments
  const corners: [number, number][] = [
    [36, 40],
    [w - 36, 40],
    [36, h - 40],
    [w - 36, h - 40],
  ];
  corners.forEach(([x, y]) => {
    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
  });

  // Roman numeral header
  ctx.fillStyle = accentColor;
  ctx.font = '600 28px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`VOLUME ${romanIndex}`, w / 2, 128);

  // Thin rule
  ctx.strokeStyle = accentColor;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(w * 0.28, 150);
  ctx.lineTo(w * 0.72, 150);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Emblem
  drawEmblem(ctx, emblem, w / 2, 310, 74, accentColor);

  // Embossed subject title (wrap gracefully if long)
  ctx.fillStyle = '#F5DFB0';
  ctx.font = '700 54px "Cormorant Garamond", Georgia, serif';
  const words = title.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > w - 135 && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  const startY = lines.length > 1 ? 495 : 518;
  lines.forEach((line, idx) => {
    ctx.fillText(line, w / 2, startY + idx * 58);
  });

  // Subtitle / Class label
  ctx.fillStyle = accentColor;
  ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(subtitle, w / 2, h - 108);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createBookSpineTexture(
  title: string,
  classLabel: string,
  baseColor: string,
  accentColor: string,
  romanIndex: string,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const w = 160;
  const h = 768;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  drawLeatherGrain(ctx, w, h, baseColor);

  // Raised gold binding bands
  const bandYs = [88, 122, h - 122, h - 88];
  bandYs.forEach((y) => {
    const grad = ctx.createLinearGradient(0, y - 6, 0, y + 6);
    grad.addColorStop(0, 'rgba(0,0,0,0.4)');
    grad.addColorStop(0.5, accentColor);
    grad.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y - 4, w, 8);
  });

  // Outer vertical gold trim
  ctx.strokeStyle = accentColor;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 20, w - 20, h - 40);
  ctx.globalAlpha = 1;

  // Roman numeral at top
  ctx.fillStyle = accentColor;
  ctx.font = '700 26px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(romanIndex, w / 2, 62);

  // Vertical embossed title
  ctx.save();
  ctx.translate(w / 2, h / 2 - 4);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#F5DFB0';
  const fontSize = title.length > 14 ? 32 : title.length > 10 ? 38 : 42;
  ctx.font = `700 ${fontSize}px "Cormorant Garamond", Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 0, 0);
  ctx.restore();

  // Class label at bottom
  ctx.fillStyle = accentColor;
  ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(classLabel.replace('Class ', 'C-'), w / 2, h - 48);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createPageEdgeTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, '#D9C398');
  grad.addColorStop(0.5, '#F2E3C2');
  grad.addColorStop(1, '#CEB584');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  for (let y = 0; y < h; y += 3) {
    const shade = y % 6 === 0 ? 'rgba(92, 67, 52, 0.22)' : 'rgba(255, 250, 238, 0.35)';
    ctx.fillStyle = shade;
    ctx.fillRect(0, y, w, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createParchmentPageTexture(maxAnisotropy = 4, side: 'left' | 'right' = 'right'): THREE.CanvasTexture {
  const w = 512;
  const h = 720;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const baseGrad = ctx.createLinearGradient(side === 'left' ? w : 0, 0, side === 'left' ? 0 : w, 0);
  baseGrad.addColorStop(0, '#E3CFA6');
  baseGrad.addColorStop(0.14, '#F4E7CC');
  baseGrad.addColorStop(0.88, '#F6ECD4');
  baseGrad.addColorStop(1, '#E7D5B0');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // Delicate double border
  ctx.strokeStyle = 'rgba(130, 96, 52, 0.32)';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 40, w - 72, h - 80);

  // Subtle decorative script lines hinting at classical textbook typography
  ctx.fillStyle = 'rgba(72, 48, 32, 0.20)';
  ctx.font = 'italic 600 26px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(side === 'left' ? 'Chapter Notes' : 'Enchanted Folio', w / 2, 102);

  ctx.strokeStyle = 'rgba(130, 96, 52, 0.25)';
  ctx.beginPath();
  ctx.moveTo(96, 122);
  ctx.lineTo(w - 96, 122);
  ctx.stroke();

  ctx.fillStyle = 'rgba(72, 48, 32, 0.14)';
  for (let i = 0; i < 16; i++) {
    const lineW = i === 15 ? w * 0.42 : w - 160 - ((i * 23) % 42);
    ctx.fillRect(80, 160 + i * 28, lineW, 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createWalnutWoodTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#362117';
  ctx.fillRect(0, 0, w, h);

  let seed = 42;
  const rand = () => {
    seed = (seed * 48271) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let y = 0; y < h; y += 2) {
    const wave = Math.sin(y * 0.045) * 0.5 + 0.5;
    const tone = Math.floor(38 + wave * 24 + (rand() - 0.5) * 14);
    const r = Math.min(82, tone + 22);
    const g = Math.min(54, Math.floor(tone * 0.65) + 6);
    const b = Math.min(38, Math.floor(tone * 0.45));
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, y, w, 2);
  }

  // Subtle horizontal streaks
  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(20, 10, 6, 0.22)' : 'rgba(130, 86, 52, 0.09)';
    const y = rand() * h;
    ctx.fillRect(0, y, w, 1 + rand() * 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createDustSpriteTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 232, 174, 1)');
  grad.addColorStop(0.35, 'rgba(212, 175, 103, 0.65)');
  grad.addColorStop(1, 'rgba(212, 175, 103, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
