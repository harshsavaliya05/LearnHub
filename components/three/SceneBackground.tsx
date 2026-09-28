"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

/**
 * Premium dark 3D background rendered with raw Three.js (kept outside React
 * so per-frame work never triggers re-renders):
 *
 * - Soft glowing particle starfield + floating glow motes
 * - Elegant floating wireframe geometry (icosahedron, torus knot, octahedron)
 * - Slow autonomous rotation + damped pointer parallax
 * - Click anywhere: subtle pulse ring + particle ripple at the click point
 * - Subtle lighting (ambient + indigo/cyan rim lights), alpha canvas so the
 *   page's own gradient/nebula shows through
 * - DPR capped, reduced particle counts on mobile, pauses when tab hidden,
 *   respects `prefers-reduced-motion`, full cleanup on unmount
 */
export function SceneBackground() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const isCoarsePointer = window.matchMedia("(pointer: coarse)").matches;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const motionScale = prefersReducedMotion ? 0 : 1;
    // Light counts: old 650/320 stars + 70/36 motes = GPU + per-frame CPU.
    const STAR_COUNT = isCoarsePointer ? 200 : 400;
    const MOTE_COUNT = isCoarsePointer ? 20 : 40;

    // ---------- Renderer / scene / camera ----------
    const renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: true,
      powerPreference: "low-power",
    });
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.position = "absolute";
    renderer.domElement.style.inset = "0";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
    camera.position.set(0, 0, 9);

    const setSize = () => {
      const width = host.clientWidth || window.innerWidth;
      const height = host.clientHeight || window.innerHeight;
      // DPR 1.25 cap (was 1.5) + 1x on mobile = ~30% fewer pixels to shade.
      const dpr = Math.min(window.devicePixelRatio || 1, isCoarsePointer ? 1 : 1.25);
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    setSize();

    // ---------- Subtle lighting (GitHub-dark: green + blue rims) ----------
    scene.add(new THREE.AmbientLight(0x8b949e, 0.5));
    const rimGreen = new THREE.PointLight(0x238636, 45, 40);
    rimGreen.position.set(-5, 3.5, 4);
    scene.add(rimGreen);
    const rimBlue = new THREE.PointLight(0x1f6feb, 32, 40);
    rimBlue.position.set(5, -2.5, 3);
    scene.add(rimBlue);

    // ---------- Starfield (soft tiny points) ----------
    const starPositions = new Float32Array(STAR_COUNT * 3);
    const starColors = new Float32Array(STAR_COUNT * 3);
    const palette = [new THREE.Color("#e6edf3"), new THREE.Color("#58a6ff"), new THREE.Color("#3fb950")];
    for (let i = 0; i < STAR_COUNT; i++) {
      const radius = 9 + Math.random() * 9;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
      starPositions[i * 3 + 2] = -Math.abs(radius * Math.cos(phi)) - 1;
      const color = palette[Math.floor(Math.random() * palette.length)];
      const dim = 0.35 + Math.random() * 0.65;
      starColors[i * 3] = color.r * dim;
      starColors[i * 3 + 1] = color.g * dim;
      starColors[i * 3 + 2] = color.b * dim;
    }
    const starGeometry = new THREE.BufferGeometry();
    starGeometry.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
    starGeometry.setAttribute("color", new THREE.BufferAttribute(starColors, 3));
    const starMaterial = new THREE.PointsMaterial({
      size: 0.05,
      vertexColors: true,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const stars = new THREE.Points(starGeometry, starMaterial);
    scene.add(stars);

    // ---------- Glow motes (soft sprite texture, slow drift) ----------
    const glowTexture = makeGlowTexture();
    const motePositions = new Float32Array(MOTE_COUNT * 3);
    const moteSpeeds = new Float32Array(MOTE_COUNT);
    for (let i = 0; i < MOTE_COUNT; i++) {
      motePositions[i * 3] = (Math.random() - 0.5) * 16;
      motePositions[i * 3 + 1] = (Math.random() - 0.5) * 10;
      motePositions[i * 3 + 2] = -1 - Math.random() * 6;
      moteSpeeds[i] = 0.1 + Math.random() * 0.35;
    }
    const moteGeometry = new THREE.BufferGeometry();
    moteGeometry.setAttribute("position", new THREE.BufferAttribute(motePositions, 3));
    const moteMaterial = new THREE.PointsMaterial({
      size: 0.5,
      map: glowTexture,
      color: 0x58a6ff,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const motes = new THREE.Points(moteGeometry, moteMaterial);
    scene.add(motes);

    // ---------- Floating geometric shapes (kept off-center so the card shines) ----------
    const world = new THREE.Group();
    scene.add(world);

    const shapes: Array<{ mesh: THREE.Mesh; spinX: number; spinY: number; floatAmp: number; floatSpeed: number; baseY: number }> = [];

    const addShape = (geometry: THREE.BufferGeometry, color: number, position: [number, number, number]) => {
      const mesh = new THREE.Mesh(
        geometry,
        new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: 0.3,
          wireframe: true,
          transparent: true,
          opacity: 0.38,
        }),
      );
      mesh.position.set(...position);
      world.add(mesh);
      shapes.push({
        mesh,
        spinX: 0.08 + Math.random() * 0.15,
        spinY: 0.1 + Math.random() * 0.2,
        floatAmp: 0.18 + Math.random() * 0.22,
        floatSpeed: 0.4 + Math.random() * 0.5,
        baseY: position[1],
      });
    };

    addShape(new THREE.IcosahedronGeometry(1.5, 0), 0x2ea043, [-4.4, 0.9, -1.5]);
    // Light torus knot: 64x12 segments (was 140x20) — same look, ~1/4 tris.
    addShape(new THREE.TorusKnotGeometry(0.85, 0.28, 64, 12), 0x1f6feb, [4.5, -0.7, -2]);
    addShape(new THREE.OctahedronGeometry(1.05, 0), 0x8957e5, [3.6, 2.4, -3]);
    addShape(new THREE.DodecahedronGeometry(0.8, 0), 0x58a6ff, [-3.8, -2.3, -2.5]);

    // ---------- Click ripples ----------
    type Ripple = { ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>; points: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>; velocities: Float32Array; age: number };
    const ripples: Ripple[] = [];
    const RIPPLE_LIFE = 1.25;

    const spawnRipple = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -(((clientY - rect.top) / rect.height) * 2 - 1),
      );
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(ndc, camera);
      const origin = raycaster.ray.origin;
      const direction = raycaster.ray.direction;
      if (Math.abs(direction.z) < 1e-4) return;
      const t = (0 - origin.z) / direction.z;
      const point = origin.clone().add(direction.clone().multiplyScalar(t));

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.32, 0.4, 64),
        new THREE.MeshBasicMaterial({
          color: 0x58a6ff,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      ring.position.copy(point);
      ring.quaternion.copy(camera.quaternion);
      scene.add(ring);

      const BURST_COUNT = isCoarsePointer ? 22 : 38;
      const positions = new Float32Array(BURST_COUNT * 3);
      const velocities = new Float32Array(BURST_COUNT * 3);
      for (let i = 0; i < BURST_COUNT; i++) {
        positions[i * 3] = point.x;
        positions[i * 3 + 1] = point.y;
        positions[i * 3 + 2] = point.z;
        const angle = (i / BURST_COUNT) * Math.PI * 2 + Math.random() * 0.4;
        const speed = 1.6 + Math.random() * 2.2;
        velocities[i * 3] = Math.cos(angle) * speed;
        velocities[i * 3 + 1] = Math.sin(angle) * speed;
        velocities[i * 3 + 2] = (Math.random() - 0.5) * 1.2;
      }
      const burstGeometry = new THREE.BufferGeometry();
      burstGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      const points = new THREE.Points(
        burstGeometry,
        new THREE.PointsMaterial({
          size: 0.09,
          map: glowTexture,
          color: 0x79c0ff,
          transparent: true,
          opacity: 0.95,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      scene.add(points);

      ripples.push({ ring, points, velocities, age: 0 });
    };

    // ---------- Pointer parallax (rAF-throttled, host-only) ----------
    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
    let pointerQueued = false;
    const onPointerMove = (event: PointerEvent) => {
      if (pointerQueued) return;
      pointerQueued = true;
      requestAnimationFrame(() => {
        pointerQueued = false;
        pointer.targetX = (event.clientX / window.innerWidth) * 2 - 1;
        pointer.targetY = (event.clientY / window.innerHeight) * 2 - 1;
      });
    };
    const onPointerDown = (event: PointerEvent) => {
      if (motionScale === 0) return;
      spawnRipple(event.clientX, event.clientY);
    };

    // ---------- Lifecycle ----------
    let rafId = 0;
    let running = true;
    let visible = true;
    let frame = 0;
    const clock = new THREE.Clock();

    const updateRunning = () => {
      const shouldRun = !document.hidden && visible;
      if (shouldRun === running) return;
      running = shouldRun;
      if (running) {
        clock.getDelta(); // discard the hidden-tab gap
        tick();
      } else {
        cancelAnimationFrame(rafId);
      }
    };

    const onVisibilityChange = () => updateRunning();

    const stepRipples = (dt: number) => {
      for (let i = ripples.length - 1; i >= 0; i--) {
        const ripple = ripples[i];
        ripple.age += dt;
        const progress = ripple.age / RIPPLE_LIFE;

        if (progress >= 1) {
          scene.remove(ripple.ring);
          scene.remove(ripple.points);
          ripple.ring.geometry.dispose();
          (ripple.ring.material as THREE.Material).dispose();
          ripple.points.geometry.dispose();
          (ripple.points.material as THREE.Material).dispose();
          ripples.splice(i, 1);
          continue;
        }

        const scale = 0.4 + progress * 4.2;
        ripple.ring.scale.set(scale, scale, 1);
        ripple.ring.material.opacity = 0.9 * (1 - progress);

        const positionAttr = ripple.points.geometry.getAttribute("position") as THREE.BufferAttribute;
        const arr = positionAttr.array as Float32Array;
        for (let j = 0; j < ripple.velocities.length / 3; j++) {
          arr[j * 3] += ripple.velocities[j * 3] * dt;
          arr[j * 3 + 1] += ripple.velocities[j * 3 + 1] * dt;
          arr[j * 3 + 2] += ripple.velocities[j * 3 + 2] * dt;
          ripple.velocities[j * 3] *= 1 - 2.4 * dt;
          ripple.velocities[j * 3 + 1] *= 1 - 2.4 * dt;
        }
        positionAttr.needsUpdate = true;
        ripple.points.material.opacity = 0.95 * (1 - progress);
      }
    };

    const tick = () => {
      if (!running) return;
      rafId = requestAnimationFrame(tick);

      const dt = Math.min(clock.getDelta(), 0.05);
      // 30fps cap: skip alternate renders — halves GPU/CPU, still smooth.
      frame += 1;
      if (frame % 2 === 0) return;
      const elapsed = clock.elapsedTime;

      // Damped parallax toward the pointer.
      pointer.x += (pointer.targetX - pointer.x) * Math.min(1, dt * 2.2);
      pointer.y += (pointer.targetY - pointer.y) * Math.min(1, dt * 2.2);

      world.rotation.y = pointer.x * 0.18 * motionScale + elapsed * 0.02 * motionScale;
      world.rotation.x = -pointer.y * 0.12 * motionScale;
      world.position.x = pointer.x * 0.35 * motionScale;
      world.position.y = -pointer.y * 0.25 * motionScale;

      for (const shape of shapes) {
        shape.mesh.rotation.x += shape.spinX * dt * motionScale;
        shape.mesh.rotation.y += shape.spinY * dt * motionScale;
        shape.mesh.position.y = shape.baseY + Math.sin(elapsed * shape.floatSpeed) * shape.floatAmp * motionScale;
      }

      stars.rotation.y += dt * 0.004 * motionScale;

      // Motes drift upward and wrap around.
      const moteAttr = moteGeometry.getAttribute("position") as THREE.BufferAttribute;
      const moteArr = moteAttr.array as Float32Array;
      for (let i = 0; i < MOTE_COUNT; i++) {
        moteArr[i * 3 + 1] += moteSpeeds[i] * dt * motionScale;
        moteArr[i * 3] += Math.sin(elapsed * 0.6 + i) * 0.0015 * motionScale;
        if (moteArr[i * 3 + 1] > 5.5) moteArr[i * 3 + 1] = -5.5;
      }
      moteAttr.needsUpdate = true;

      stepRipples(dt);

      renderer.render(scene, camera);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    host.addEventListener("pointerdown", onPointerDown as EventListener);
    window.addEventListener("resize", setSize);
    document.addEventListener("visibilitychange", onVisibilityChange);
    // Pause WebGL when hero scrolled out of view — zero GPU offscreen.
    const io = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
        updateRunning();
      },
      { threshold: 0 },
    );
    io.observe(host);
    tick();

    return () => {
      io.disconnect();
      cancelAnimationFrame(rafId);
      running = false;
      window.removeEventListener("pointermove", onPointerMove);
      host.removeEventListener("pointerdown", onPointerDown as EventListener);
      window.removeEventListener("resize", setSize);
      document.removeEventListener("visibilitychange", onVisibilityChange);

      for (const ripple of ripples) {
        scene.remove(ripple.ring);
        scene.remove(ripple.points);
        ripple.ring.geometry.dispose();
        (ripple.ring.material as THREE.Material).dispose();
        ripple.points.geometry.dispose();
        (ripple.points.material as THREE.Material).dispose();
      }
      for (const shape of shapes) {
        shape.mesh.geometry.dispose();
        (shape.mesh.material as THREE.Material).dispose();
      }
      starGeometry.dispose();
      starMaterial.dispose();
      moteGeometry.dispose();
      moteMaterial.dispose();
      glowTexture.dispose();
      renderer.dispose();
      host.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={hostRef} aria-hidden="true" className="absolute inset-0 overflow-hidden" />;
}

/** Radial-gradient sprite texture used by the glow motes and ripple bursts. */
function makeGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, "rgba(255, 255, 255, 1)");
    gradient.addColorStop(0.35, "rgba(170, 200, 225, 0.5)");
    gradient.addColorStop(1, "rgba(130, 160, 200, 0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  }
  return new THREE.CanvasTexture(canvas);
}