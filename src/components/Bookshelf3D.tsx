import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { BookMeta, ClassLevel } from '../types';
import {
  canCreateWebGL,
  createBookCoverTexture,
  createBookSpineTexture,
  createDustSpriteTexture,
  createPageEdgeTexture,
  createWalnutWoodTexture,
  detectSoftwareGl,
} from '../three/textures';

interface Bookshelf3DProps {
  books: BookMeta[];
  selectedBookId: string | null;
  classLevel: ClassLevel;
  openingBookId: string | null;
  reduceMotion: boolean;
  onSelectBook: (bookId: string) => void;
  onHoverBook?: (bookId: string | null) => void;
}

interface BookMeshEntry {
  meta: BookMeta;
  group: THREE.Group;
  frontPivot: THREE.Group;
  spineHighlight: THREE.Mesh;
  textures: THREE.Texture[];
  currentX: number;
  currentY: number;
  currentZ: number;
  currentRotY: number;
  currentRotX: number;
  currentScale: number;
}

export function Bookshelf3D({
  books,
  selectedBookId,
  classLevel,
  openingBookId,
  reduceMotion,
  onSelectBook,
  onHoverBook,
}: Bookshelf3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);

  const selectedRef = useRef(selectedBookId);
  selectedRef.current = selectedBookId;
  const openingRef = useRef(openingBookId);
  openingRef.current = openingBookId;
  const onSelectRef = useRef(onSelectBook);
  onSelectRef.current = onSelectBook;
  const onHoverRef = useRef(onHoverBook);
  onHoverRef.current = onHoverBook;

  // Carousel scroll offset managed smoothly inside the Three.js loop
  const scrollTargetRef = useRef(0);
  const scrollCurrentRef = useRef(0);

  // Center selected book whenever selection changes
  useEffect(() => {
    const idx = books.findIndex((b) => b.id === selectedBookId);
    if (idx >= 0) {
      const spacing = 0.72;
      const halfSpan = ((books.length - 1) * spacing) / 2;
      scrollTargetRef.current = -(idx * spacing - halfSpan);
    } else {
      scrollTargetRef.current = 0;
    }
  }, [selectedBookId, books]);

  useEffect(() => {
    if (!canCreateWebGL()) {
      setFallback(true);
      return;
    }
    setFallback(false);

    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = container.clientWidth || 960;
    const height = container.clientHeight || 460;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 60);
    camera.position.set(0, 0.42, width < 640 ? 9.8 : 7.6);
    camera.lookAt(0, 0.05, 0);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Warm library lighting rig
    const hemi = new THREE.HemisphereLight(0xf6e6c8, 0x261710, 0.8);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffdfb0, 2.35);
    key.position.set(3.5, 6.2, 6.8);
    key.castShadow = !isSoftwareGl;
    if (key.castShadow) {
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.bias = -0.0005;
    }
    scene.add(key);

    const warmFill = new THREE.PointLight(0xd4af67, 1.5, 16, 1.5);
    warmFill.position.set(0, 2.2, 3.8);
    scene.add(warmFill);

    const rim = new THREE.DirectionalLight(0xb8d0d6, 0.55);
    rim.position.set(-4.5, 2.5, -3.5);
    scene.add(rim);

    // Physical Walnut Bookshelf Cabinet
    const walnutTex = createWalnutWoodTexture(maxAniso);
    walnutTex.repeat.set(3, 1);
    const walnutMat = new THREE.MeshStandardMaterial({
      map: walnutTex,
      roughness: 0.55,
      metalness: 0.06,
    });
    const darkBackMat = new THREE.MeshStandardMaterial({
      color: 0x22140d,
      roughness: 0.85,
      metalness: 0.02,
    });
    const brassTrimMat = new THREE.MeshStandardMaterial({
      color: 0xd4af67,
      roughness: 0.3,
      metalness: 0.85,
    });

    const shelfGroup = new THREE.Group();
    const shelfSpan = Math.max(9.6, books.length * 0.78 + 2.4);

    // Bottom wooden plank
    const bottomPlank = new THREE.Mesh(new THREE.BoxGeometry(shelfSpan, 0.28, 2.5), walnutMat);
    bottomPlank.position.set(0, -1.42, -0.35);
    bottomPlank.receiveShadow = true;
    shelfGroup.add(bottomPlank);

    // Brass inlay strip along front edge of shelf plank
    const frontBrass = new THREE.Mesh(new THREE.BoxGeometry(shelfSpan - 0.1, 0.035, 0.04), brassTrimMat);
    frontBrass.position.set(0, -1.36, 0.91);
    shelfGroup.add(frontBrass);

    // Top cornice plank
    const topPlank = new THREE.Mesh(new THREE.BoxGeometry(shelfSpan + 0.4, 0.3, 2.7), walnutMat);
    topPlank.position.set(0, 1.85, -0.35);
    shelfGroup.add(topPlank);

    // Recessed dark walnut back panel
    const backPanel = new THREE.Mesh(new THREE.BoxGeometry(shelfSpan, 3.25, 0.14), darkBackMat);
    backPanel.position.set(0, 0.22, -1.52);
    shelfGroup.add(backPanel);

    // Side pilasters
    const leftSide = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.45, 2.5), walnutMat);
    leftSide.position.set(-shelfSpan / 2, 0.22, -0.35);
    const rightSide = leftSide.clone();
    rightSide.position.x = shelfSpan / 2;
    shelfGroup.add(leftSide, rightSide);

    scene.add(shelfGroup);

    // Shared book geometries
    const pageEdgeTex = createPageEdgeTexture(maxAniso);
    const pageEdgeMat = new THREE.MeshStandardMaterial({
      map: pageEdgeTex,
      roughness: 0.9,
      metalness: 0.0,
    });

    const bookW = 1.62;
    const bookH = 2.48;
    const bookT = 0.48;
    const boardT = 0.055;

    const spineGeo = new THREE.BoxGeometry(bookT, bookH, 0.06);
    const pageBlockGeo = new THREE.BoxGeometry(bookT - boardT * 2, bookH - 0.12, bookW - 0.09);
    const boardGeo = new THREE.BoxGeometry(boardT, bookH, bookW);
    const highlightGeo = new THREE.BoxGeometry(bookT + 0.05, bookH + 0.05, 0.03);
    const highlightMat = new THREE.MeshBasicMaterial({
      color: 0xd4af67,
      transparent: true,
      opacity: 0.0,
    });

    const entries: BookMeshEntry[] = [];
    const clickableMeshes: THREE.Object3D[] = [];
    const booksParent = new THREE.Group();
    scene.add(booksParent);

    books.forEach((meta, idx) => {
      const group = new THREE.Group();
      const spineTex = createBookSpineTexture(meta.subject, classLevel, meta.coverColor, '#D4AF67', meta.romanIndex, maxAniso);
      const coverTex = createBookCoverTexture(meta.subject, classLevel, meta.coverColor, '#D4AF67', meta.romanIndex, meta.emblem, maxAniso);

      const leatherMat = new THREE.MeshStandardMaterial({
        color: meta.coverColor,
        roughness: 0.68,
        metalness: 0.1,
      });
      const spineMat = new THREE.MeshStandardMaterial({
        map: spineTex,
        roughness: 0.56,
        metalness: 0.18,
      });
      const coverMat = new THREE.MeshStandardMaterial({
        map: coverTex,
        roughness: 0.52,
        metalness: 0.18,
      });

      // Spine faces +Z toward viewer when resting in shelf
      const spineMesh = new THREE.Mesh(spineGeo, spineMat);
      spineMesh.position.set(0, 0, bookW / 2 - 0.03);
      spineMesh.userData.bookId = meta.id;
      spineMesh.castShadow = true;
      group.add(spineMesh);
      clickableMeshes.push(spineMesh);

      // Page block tucked behind spine
      const pageBlock = new THREE.Mesh(pageBlockGeo, pageEdgeMat);
      pageBlock.position.set(0, 0, -0.02);
      pageBlock.userData.bookId = meta.id;
      group.add(pageBlock);
      clickableMeshes.push(pageBlock);

      // Rear board
      const backBoard = new THREE.Mesh(boardGeo, leatherMat);
      backBoard.position.set(-bookT / 2 + boardT / 2, 0, 0);
      backBoard.userData.bookId = meta.id;
      group.add(backBoard);
      clickableMeshes.push(backBoard);

      // Front cover hinged along the spine edge (right side when rotated out)
      const frontPivot = new THREE.Group();
      frontPivot.position.set(bookT / 2, 0, bookW / 2);
      const frontBoard = new THREE.Mesh(boardGeo, [
        coverMat, // +X outward embossed front cover
        leatherMat,
        leatherMat,
        leatherMat,
        leatherMat,
        leatherMat,
      ]);
      frontBoard.position.set(-boardT / 2, 0, -bookW / 2);
      frontBoard.userData.bookId = meta.id;
      frontPivot.add(frontBoard);
      clickableMeshes.push(frontBoard);
      group.add(frontPivot);

      // Subtle gold highlight edge frame
      const hMesh = new THREE.Mesh(highlightGeo, highlightMat.clone());
      hMesh.position.set(0, 0, bookW / 2 + 0.01);
      group.add(hMesh);

      const spacing = 0.72;
      const halfSpan = ((books.length - 1) * spacing) / 2;
      const restX = idx * spacing - halfSpan;
      group.position.set(restX, -0.04, -0.25);

      booksParent.add(group);
      entries.push({
        meta,
        group,
        frontPivot,
        spineHighlight: hMesh,
        textures: [spineTex, coverTex],
        currentX: restX,
        currentY: -0.04,
        currentZ: -0.25,
        currentRotY: 0,
        currentRotX: 0,
        currentScale: 1,
      });
    });

    // Subtle floating golden dust particles
    const dustTex = createDustSpriteTexture();
    const pCount = 42;
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 11;
      pPos[i * 3 + 1] = (Math.random() - 0.5) * 4.2;
      pPos[i * 3 + 2] = 0.8 + Math.random() * 2.8;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const dustMat = new THREE.PointsMaterial({
      map: dustTex,
      size: 0.11,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    scene.add(new THREE.Points(dustGeo, dustMat));

    // Raycasting & drag interaction
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let hoveredId: string | null = null;
    let isDragging = false;
    let dragStartX = 0;
    let dragStartScroll = 0;
    let dragMoved = false;
    let lastHoverCheck = 0;

    const getNormalizedCoords = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const pickBook = (): string | null => {
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0 && hits[0].object.userData.bookId) {
        return String(hits[0].object.userData.bookId);
      }
      return null;
    };

    const maxScroll = Math.max(0, ((books.length - 1) * 0.72) / 2);

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      dragMoved = false;
      dragStartX = e.clientX;
      dragStartScroll = scrollTargetRef.current;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (isDragging) {
        const dx = e.clientX - dragStartX;
        if (Math.abs(dx) > 6) dragMoved = true;
        scrollTargetRef.current = THREE.MathUtils.clamp(dragStartScroll + dx * 0.011, -maxScroll, maxScroll);
        renderer.domElement.style.cursor = 'grabbing';
        return;
      }

      const now = performance.now();
      if (now - lastHoverCheck < 45) return;
      lastHoverCheck = now;

      getNormalizedCoords(e.clientX, e.clientY);
      const hit = pickBook();
      if (hit !== hoveredId) {
        hoveredId = hit;
        onHoverRef.current?.(hit);
        renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (isDragging && !dragMoved) {
        getNormalizedCoords(e.clientX, e.clientY);
        const hit = pickBook();
        if (hit) {
          onSelectRef.current(hit);
        }
      }
      isDragging = false;
      renderer.domElement.style.cursor = hoveredId ? 'pointer' : 'grab';
    };

    const onPointerLeave = () => {
      isDragging = false;
      if (hoveredId !== null) {
        hoveredId = null;
        onHoverRef.current?.(null);
      }
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.style.touchAction = 'pan-y';
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setFallback(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const handleResize = () => {
      if (disposed || !container) return;
      const w = container.clientWidth || 960;
      const h = container.clientHeight || 460;
      camera.aspect = w / h;
      camera.position.z = w < 640 ? 9.8 : 7.6;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;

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

    function animate() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      const dampLambda = reduceMotion ? 60 : 7.5;
      scrollCurrentRef.current = THREE.MathUtils.damp(scrollCurrentRef.current, scrollTargetRef.current, dampLambda, dt);
      booksParent.position.x = scrollCurrentRef.current;

      const selId = selectedRef.current;
      const openId = openingRef.current;
      const spacing = 0.72;
      const halfSpan = ((books.length - 1) * spacing) / 2;

      entries.forEach((entry, idx) => {
        const isSelected = entry.meta.id === selId;
        const isOpening = entry.meta.id === openId;
        const isHovered = entry.meta.id === hoveredId;

        let targetX = idx * spacing - halfSpan;
        let targetY = -0.04;
        let targetZ = -0.25;
        let targetRotY = 0;
        let targetRotX = 0;
        let targetScale = 1;
        let targetHighlight = 0;
        let targetOpenAngle = 0;

        if (selId && !isSelected) {
          // Gently push neighbors slightly aside so featured cover breathes cleanly
          const selIdx = books.findIndex((b) => b.id === selId);
          if (selIdx >= 0) {
            targetX += idx < selIdx ? -0.82 : 0.82;
          }
        }

        if (isHovered && !isSelected) {
          targetZ = 0.55;
          targetY = 0.08;
          targetRotX = -0.08;
          targetRotY = -0.14;
          targetHighlight = 0.45;
        }

        if (isSelected) {
          targetZ = 1.9;
          targetY = 0.14 + (reduceMotion ? 0 : Math.sin(elapsed * 1.4) * 0.035);
          // Rotate -90 deg so the embossed front cover (+X face) turns toward the camera (+Z)
          targetRotY = -Math.PI * 0.46;
          targetRotX = -0.06;
          targetScale = 1.1;
          targetHighlight = 0.28;
        }

        if (isOpening) {
          targetZ = 4.65;
          targetY = 0.3;
          targetRotY = -Math.PI * 0.5;
          targetRotX = -0.08;
          targetScale = 1.38;
          targetOpenAngle = -Math.PI * 0.72;
        }

        entry.currentX = THREE.MathUtils.damp(entry.currentX, targetX, dampLambda, dt);
        entry.currentY = THREE.MathUtils.damp(entry.currentY, targetY, dampLambda, dt);
        entry.currentZ = THREE.MathUtils.damp(entry.currentZ, targetZ, dampLambda, dt);
        entry.currentRotY = THREE.MathUtils.damp(entry.currentRotY, targetRotY, dampLambda, dt);
        entry.currentRotX = THREE.MathUtils.damp(entry.currentRotX, targetRotX, dampLambda, dt);
        entry.currentScale = THREE.MathUtils.damp(entry.currentScale, targetScale, dampLambda, dt);

        entry.group.position.set(entry.currentX, entry.currentY, entry.currentZ);
        entry.group.rotation.set(entry.currentRotX, entry.currentRotY, 0);
        entry.group.scale.setScalar(entry.currentScale);

        entry.frontPivot.rotation.y = THREE.MathUtils.damp(entry.frontPivot.rotation.y, targetOpenAngle, 5.5, dt);

        const hm = entry.spineHighlight.material as THREE.MeshBasicMaterial;
        hm.opacity = THREE.MathUtils.damp(hm.opacity, targetHighlight, 9, dt);
      });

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
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      entries.forEach((e) => {
        e.textures.forEach((t) => t.dispose());
      });
      walnutTex.dispose();
      pageEdgeTex.dispose();
      dustTex.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      spineGeo.dispose();
      pageBlockGeo.dispose();
      boardGeo.dispose();
      highlightGeo.dispose();
      renderer.dispose();
    };
  }, [books, classLevel, reduceMotion]);

  if (fallback) {
    return (
      <div className="w-full overflow-x-auto py-8 px-4">
        <div className="flex items-end justify-center gap-3 min-w-max mx-auto pb-4 border-b-8 border-[#39251C]">
          {books.map((book) => {
            const isSelected = book.id === selectedBookId;
            return (
              <button
                key={book.id}
                type="button"
                onClick={() => onSelectBook(book.id)}
                className={`relative h-60 transition-transform duration-200 rounded-t-sm border border-[#D4AF67]/50 flex flex-col items-center justify-between py-4 px-2 text-center shadow-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF67] ${
                  isSelected ? 'w-36 -translate-y-4 scale-105' : 'w-14 hover:-translate-y-2'
                }`}
                style={{ backgroundColor: book.coverColor }}
              >
                <span className="text-[10px] tracking-widest text-[#D4AF67]">{book.romanIndex}</span>
                <span
                  className={`font-display font-semibold text-[#F3E5C8] ${
                    isSelected ? 'text-xl leading-tight' : 'text-sm [writing-mode:vertical-rl] rotate-180'
                  }`}
                >
                  {book.subject}
                </span>
                <span className="text-[10px] text-[#D4AF67]">{classLevel.replace('Class ', 'C-')}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className="w-full h-[360px] sm:h-[430px] lg:h-[460px] select-none"
      role="region"
      aria-label="Interactive 3D wooden bookshelf"
    />
  );
}
