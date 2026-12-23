import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  canCreateWebGL,
  createBookCoverTexture,
  createBookSpineTexture,
  createDustSpriteTexture,
  createPageEdgeTexture,
  createParchmentPageTexture,
  detectSoftwareGl,
} from '../three/textures';

interface BookHero3DProps {
  mode: 'welcome' | 'finale';
  coverColor?: string;
  title?: string;
  subtitle?: string;
  romanIndex?: string;
  reduceMotion?: boolean;
  onAnimationComplete?: () => void;
}

export function BookHero3D({
  mode,
  coverColor = '#542B40',
  title = 'Enchanted Library',
  subtitle = 'Class 11 & 12',
  romanIndex = 'I',
  reduceMotion = false,
  onAnimationComplete,
}: BookHero3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onCompleteRef = useRef(onAnimationComplete);
  onCompleteRef.current = onAnimationComplete;
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    if (reduceMotion) {
      setFallback(true);
      onCompleteRef.current?.();
      return;
    }

    if (!canCreateWebGL()) {
      setFallback(true);
      onCompleteRef.current?.();
      return;
    }

    setFallback(false);
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 60);
    camera.position.set(0, 0.55, 6.2);
    camera.lookAt(0, 0.05, 0);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Warm 3-point library lighting
    const hemi = new THREE.HemisphereLight(0xf6e6c8, 0x261812, 0.72);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffdfb0, 2.2);
    key.position.set(3.2, 5.2, 4.5);
    key.castShadow = !isSoftwareGl;
    if (key.castShadow) {
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.bias = -0.0005;
      key.shadow.normalBias = 0.02;
    }
    scene.add(key);

    const rim = new THREE.DirectionalLight(0xd4af67, 1.0);
    rim.position.set(-4.0, 2.2, -3.5);
    scene.add(rim);

    // Subtle golden light emerging from inside the open pages
    const pageGlowLight = new THREE.PointLight(0xffcc66, mode === 'welcome' ? 0.0 : 2.6, 5.5, 1.8);
    pageGlowLight.position.set(0, 0.6, 1.05);
    scene.add(pageGlowLight);

    // Textures
    const coverTex = createBookCoverTexture(title, subtitle, coverColor, '#D4AF67', romanIndex, 'scroll', maxAniso);
    const spineTex = createBookSpineTexture(title, subtitle, coverColor, '#D4AF67', romanIndex, maxAniso);
    const pageEdgeTex = createPageEdgeTexture(maxAniso);
    const leftPageTex = createParchmentPageTexture(maxAniso, 'left');
    const rightPageTex = createParchmentPageTexture(maxAniso, 'right');
    const dustTex = createDustSpriteTexture();

    // Materials
    const leatherMat = new THREE.MeshStandardMaterial({
      color: coverColor,
      roughness: 0.72,
      metalness: 0.08,
    });
    const frontCoverMat = new THREE.MeshStandardMaterial({
      map: coverTex,
      roughness: 0.58,
      metalness: 0.14,
    });
    const spineMat = new THREE.MeshStandardMaterial({
      map: spineTex,
      roughness: 0.62,
      metalness: 0.15,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xd4af67,
      roughness: 0.28,
      metalness: 0.88,
    });
    const pageBlockMat = new THREE.MeshStandardMaterial({
      map: pageEdgeTex,
      roughness: 0.88,
      metalness: 0.0,
    });
    const leftPageMat = new THREE.MeshStandardMaterial({
      map: leftPageTex,
      roughness: 0.85,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    const rightPageMat = new THREE.MeshStandardMaterial({
      map: rightPageTex,
      roughness: 0.85,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    const ribbonMat = new THREE.MeshStandardMaterial({
      color: 0x7c2838,
      roughness: 0.65,
      metalness: 0.05,
    });

    // Composite multi-part 3D Book
    const bookRoot = new THREE.Group();
    scene.add(bookRoot);

    const bookW = 1.95;
    const bookH = 2.68;
    const boardT = 0.075;
    const spineT = 0.42;
    const pageT = (spineT - boardT * 2) * 0.48;

    // Back cover group (hinged at x = 0 spine)
    const backCoverPivot = new THREE.Group();
    const backBoardGeo = new THREE.BoxGeometry(bookW, bookH, boardT);
    const backBoard = new THREE.Mesh(backBoardGeo, leatherMat);
    backBoard.position.set(bookW / 2, 0, -spineT / 2 + boardT / 2);
    backBoard.castShadow = true;
    backBoard.receiveShadow = true;
    backCoverPivot.add(backBoard);

    // Right page block
    const rightBlockGeo = new THREE.BoxGeometry(bookW - 0.12, bookH - 0.14, pageT);
    const rightBlock = new THREE.Mesh(rightBlockGeo, [
      pageBlockMat,
      pageBlockMat,
      pageBlockMat,
      pageBlockMat,
      rightPageMat,
      pageBlockMat,
    ]);
    rightBlock.position.set((bookW - 0.12) / 2 + 0.03, 0, -spineT / 2 + boardT + pageT / 2);
    backCoverPivot.add(rightBlock);

    // Gold corner clasps on back board
    const cornerGeo = new THREE.BoxGeometry(0.16, 0.16, boardT + 0.015);
    const c1 = new THREE.Mesh(cornerGeo, goldMat);
    c1.position.set(bookW - 0.07, bookH / 2 - 0.07, -spineT / 2 + boardT / 2);
    const c2 = c1.clone();
    c2.position.y = -bookH / 2 + 0.07;
    backCoverPivot.add(c1, c2);

    bookRoot.add(backCoverPivot);

    // Front cover pivot (hinged at spine x = 0)
    const frontCoverPivot = new THREE.Group();
    const frontBoardGeo = new THREE.BoxGeometry(bookW, bookH, boardT);
    const frontBoard = new THREE.Mesh(frontBoardGeo, [
      leatherMat,
      leatherMat,
      leatherMat,
      leatherMat,
      frontCoverMat,
      leatherMat,
    ]);
    frontBoard.position.set(bookW / 2, 0, spineT / 2 - boardT / 2);
    frontBoard.castShadow = true;
    frontBoard.receiveShadow = true;
    frontCoverPivot.add(frontBoard);

    // Left page block attached inside front cover
    const leftBlockGeo = new THREE.BoxGeometry(bookW - 0.12, bookH - 0.14, pageT);
    const leftBlock = new THREE.Mesh(leftBlockGeo, [
      pageBlockMat,
      pageBlockMat,
      pageBlockMat,
      pageBlockMat,
      pageBlockMat,
      leftPageMat,
    ]);
    leftBlock.position.set((bookW - 0.12) / 2 + 0.03, 0, spineT / 2 - boardT - pageT / 2);
    frontCoverPivot.add(leftBlock);

    // Brass corner protectors on front cover
    const fc1 = new THREE.Mesh(cornerGeo, goldMat);
    fc1.position.set(bookW - 0.07, bookH / 2 - 0.07, spineT / 2 - boardT / 2);
    const fc2 = fc1.clone();
    fc2.position.y = -bookH / 2 + 0.07;
    frontCoverPivot.add(fc1, fc2);

    bookRoot.add(frontCoverPivot);

    // Rounded spine with gold bands
    const spineGeo = new THREE.BoxGeometry(0.11, bookH, spineT + 0.02);
    const spineMesh = new THREE.Mesh(spineGeo, spineMat);
    spineMesh.position.set(-0.04, 0, 0);
    bookRoot.add(spineMesh);

    const bandGeo = new THREE.BoxGeometry(0.13, 0.06, spineT + 0.04);
    [-1.02, -0.5, 0.5, 1.02].forEach((by) => {
      const band = new THREE.Mesh(bandGeo, goldMat);
      band.position.set(-0.045, by, 0);
      bookRoot.add(band);
    });

    // Silk ribbon bookmark
    const ribbonGeo = new THREE.BoxGeometry(0.11, bookH + 0.42, 0.014);
    const ribbon = new THREE.Mesh(ribbonGeo, ribbonMat);
    ribbon.position.set(0.45, -0.18, 0.02);
    bookRoot.add(ribbon);

    // Animated turning parchment leaves (3 curved thin sheets)
    const leafGeo = new THREE.PlaneGeometry(bookW - 0.18, bookH - 0.18, 12, 1);
    leafGeo.translate((bookW - 0.18) / 2, 0, 0);
    const leaves: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const leaf = new THREE.Mesh(leafGeo, i % 2 === 0 ? rightPageMat : leftPageMat);
      leaf.position.set(0.02, 0, 0.01 * (i - 1));
      bookRoot.add(leaf);
      leaves.push(leaf);
    }

    // Soft floating golden dust particles
    const particleCount = 64;
    const pPositions = new Float32Array(particleCount * 3);
    const pSpeeds = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      pPositions[i * 3] = (Math.random() - 0.5) * 8.2;
      pPositions[i * 3 + 1] = (Math.random() - 0.5) * 5.0;
      pPositions[i * 3 + 2] = (Math.random() - 0.5) * 4.0;
      pSpeeds[i] = 0.12 + Math.random() * 0.28;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const dustMat = new THREE.PointsMaterial({
      map: dustTex,
      size: 0.14,
      transparent: true,
      opacity: mode === 'welcome' ? 0.65 : 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const dustPoints = new THREE.Points(dustGeo, dustMat);
    scene.add(dustPoints);

    // Initial book positioning
    if (mode === 'welcome') {
      bookRoot.position.set(-0.95, 3.6, -0.5);
      bookRoot.rotation.set(0.28, -0.35, 0.08);
      frontCoverPivot.rotation.y = 0;
    } else {
      bookRoot.position.set(0, 0.18, 0.2);
      bookRoot.rotation.set(-0.18, 0, 0);
      frontCoverPivot.rotation.y = -Math.PI * 0.92;
    }

    let elapsed = 0;
    let notified = false;
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setFallback(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const handleResize = () => {
      if (disposed || !container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function easeOutCubic(t: number): number {
      return 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
    }

    function animate() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      if (mode === 'welcome') {
        // Phase 1 (0 -> 1.5s): Book descends gently into center
        const descend = easeOutCubic(elapsed / 1.45);
        // Phase 2 (1.35 -> 2.8s): Book opens realistic pages + golden glow
        const openT = easeOutCubic((elapsed - 1.25) / 1.55);

        const targetX = THREE.MathUtils.lerp(-0.98, 0.02, openT);
        const targetY = THREE.MathUtils.lerp(3.5, 0.14, descend) + Math.sin(elapsed * 1.15) * 0.075 * descend;
        const targetZ = THREE.MathUtils.lerp(-0.8, 0.15, descend);

        bookRoot.position.set(targetX, targetY, targetZ);
        bookRoot.rotation.set(
          THREE.MathUtils.lerp(0.32, -0.14, descend) + Math.sin(elapsed * 0.7) * 0.025,
          THREE.MathUtils.lerp(-0.34, 0.04, openT) + Math.cos(elapsed * 0.55) * 0.035,
          THREE.MathUtils.lerp(0.08, 0.0, descend),
        );

        frontCoverPivot.rotation.y = THREE.MathUtils.lerp(0, -Math.PI * 0.9, openT);
        backCoverPivot.rotation.y = THREE.MathUtils.lerp(0, -0.06, openT);
        pageGlowLight.intensity = openT * 2.8 + Math.sin(elapsed * 1.8) * 0.25 * openT;

        leaves.forEach((leaf, idx) => {
          const offset = 1.45 + idx * 0.22;
          const lt = easeOutCubic((elapsed - offset) / 1.05);
          const extraFlutter = openT > 0.95 ? Math.sin(elapsed * 1.1 + idx * 1.2) * 0.04 : 0;
          const angle = THREE.MathUtils.lerp(-0.08, -Math.PI * (0.85 - idx * 0.09), lt) + extraFlutter;
          leaf.rotation.y = angle;
          leaf.visible = openT > 0.04;
        });

        if (elapsed > 2.25 && !notified) {
          notified = true;
          onCompleteRef.current?.();
        }
      } else {
        // Finale mode: open book gently closes and floats quietly to center
        const closeT = easeOutCubic(elapsed / 2.2);
        const floatY = 0.18 + Math.sin(elapsed * 1.0) * 0.07;

        bookRoot.position.set(
          THREE.MathUtils.lerp(0, -0.92, closeT),
          floatY,
          THREE.MathUtils.lerp(0.25, -0.15, closeT),
        );
        bookRoot.rotation.set(
          THREE.MathUtils.lerp(-0.18, 0.08, closeT),
          THREE.MathUtils.lerp(0.0, 0.34, closeT) + Math.sin(elapsed * 0.5) * 0.05,
          0,
        );
        frontCoverPivot.rotation.y = THREE.MathUtils.lerp(-Math.PI * 0.9, 0, closeT);
        backCoverPivot.rotation.y = THREE.MathUtils.lerp(-0.06, 0, closeT);
        pageGlowLight.intensity = THREE.MathUtils.lerp(2.5, 0.15, closeT);
        dustMat.opacity = THREE.MathUtils.lerp(0.72, 0.14, closeT);

        leaves.forEach((leaf, idx) => {
          const lt = easeOutCubic((elapsed - idx * 0.14) / 1.4);
          leaf.rotation.y = THREE.MathUtils.lerp(-Math.PI * (0.78 - idx * 0.09), -0.02, lt);
          leaf.visible = closeT < 0.92;
        });

        if (elapsed > 1.8 && !notified) {
          notified = true;
          onCompleteRef.current?.();
        }
      }

      // Drift dust particles gently upward
      const posAttr = dustGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < particleCount; i++) {
        let py = posAttr.getY(i) + pSpeeds[i] * dt;
        let px = posAttr.getX(i) + Math.sin(elapsed * 0.4 + i) * 0.0025;
        if (py > 2.8) {
          py = -2.6;
          px = (Math.random() - 0.5) * 8.2;
        }
        posAttr.setXY(i, px, py);
      }
      posAttr.needsUpdate = true;

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(animate);
      } else {
        frameId = requestAnimationFrame(animate);
      }
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      coverTex.dispose();
      spineTex.dispose();
      pageEdgeTex.dispose();
      leftPageTex.dispose();
      rightPageTex.dispose();
      dustTex.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      backBoardGeo.dispose();
      frontBoardGeo.dispose();
      rightBlockGeo.dispose();
      leftBlockGeo.dispose();
      cornerGeo.dispose();
      spineGeo.dispose();
      bandGeo.dispose();
      ribbonGeo.dispose();
      leafGeo.dispose();
      leatherMat.dispose();
      frontCoverMat.dispose();
      spineMat.dispose();
      goldMat.dispose();
      pageBlockMat.dispose();
      leftPageMat.dispose();
      rightPageMat.dispose();
      ribbonMat.dispose();
      renderer.dispose();
    };
  }, [mode, coverColor, title, subtitle, romanIndex, reduceMotion]);

  if (fallback) {
    return (
      <div className="pointer-events-none flex items-center justify-center w-full h-full">
        <div
          className="relative w-52 h-72 sm:w-60 sm:h-80 rounded-r-md rounded-l-sm border border-[#D4AF67]/60 shadow-2xl flex flex-col items-center justify-between p-6 text-center"
          style={{
            background: `linear-gradient(145deg, ${coverColor} 0%, #241418 100%)`,
          }}
        >
          <span className="text-[11px] tracking-[0.22em] text-[#D4AF67]">VOLUME {romanIndex}</span>
          <div className="w-16 h-16 rounded-full border border-[#D4AF67]/70 flex items-center justify-center">
            <div className="w-8 h-8 rotate-45 border border-[#D4AF67]" />
          </div>
          <div>
            <p className="font-display text-2xl font-semibold text-[#F3E5C8] leading-tight">{title}</p>
            <p className="text-xs text-[#D4AF67] mt-1">{subtitle}</p>
          </div>
        </div>
      </div>
    );
  }

  return <div ref={mountRef} className="w-full h-full pointer-events-none" aria-hidden="true" />;
}
