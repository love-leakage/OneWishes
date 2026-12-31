'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import {
  createButterflyGeometry,
  createButterflyWingTextures,
  createLightShaftMaterial,
  TwilightColorGradeShader,
} from '@/lib/butterfly3d';

interface BoidState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
  seed: number;
}

/**
 * Lazy-loaded Three.js 3D Butterfly Sanctuary:
 * - InstancedMesh flocking butterflies with GPU vertex-shader wing flapping
 * - Procedural compact PBR textures
 * - Low-resolution planar water reflection (desktop only; disabled on mobile)
 * - Emissive bloom on wing edges (UnrealBloomPass)
 * - Fake additive volumetric light shafts (desktop only; disabled on mobile)
 * - Deep blue, violet & gold color grading
 * - Capped DPR <= 1.5, reduced-motion aware, WebGL failure fallback
 */
export function ButterflySanctuary3D() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [disabled, setDisabled] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Respect prefers-reduced-motion
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setDisabled(true);
      return;
    }

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setDisabled(true);
      return;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const isMobile = width < 768;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2('#090D1F', 0.032);

    const camera = new THREE.PerspectiveCamera(52, width / height, 0.1, 100);
    camera.position.set(0, 1.2, 13.5);
    camera.lookAt(0, 0.4, 0);

    // Twilight Lighting (Deep Blue, Violet & Warm Gold)
    const ambient = new THREE.AmbientLight('#4D3B91', 1.2);
    scene.add(ambient);

    const goldLight = new THREE.DirectionalLight('#F4C752', 2.1);
    goldLight.position.set(6, 10, 8);
    scene.add(goldLight);

    const violetLight = new THREE.PointLight('#7A5AF8', 2.8, 30);
    violetLight.position.set(-6, 3, 4);
    scene.add(violetLight);

    // 1. Instanced Flocking Butterflies (500 desktop, 100 mobile)
    const count = isMobile ? 100 : 500;
    const wingGeom = createButterflyGeometry();
    const { map, emissiveMap, roughnessMap } = createButterflyWingTextures();

    const phases = new Float32Array(count);
    const speeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      phases[i] = Math.random() * Math.PI * 2;
      speeds[i] = 7.5 + Math.random() * 5.0;
    }
    wingGeom.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
    wingGeom.setAttribute('aSpeed', new THREE.InstancedBufferAttribute(speeds, 1));

    const timeUniform = { value: 0 };
    const butterflyMat = new THREE.MeshStandardMaterial({
      map,
      emissiveMap,
      emissive: new THREE.Color('#F4C752'),
      emissiveIntensity: 1.35,
      roughnessMap,
      roughness: 0.72,
      metalness: 0.18,
      side: THREE.DoubleSide,
      transparent: true,
      alphaTest: 0.08,
    });

    butterflyMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = timeUniform;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           attribute float aPhase;
           attribute float aSpeed;
           uniform float uTime;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           float flapCycle = sin(uTime * aSpeed + aPhase);
           float asymmetric = sign(flapCycle) * pow(abs(flapCycle), 0.72);
           float wingSide = sign(transformed.x);
           float angle = asymmetric * 0.92;
           float dist = abs(transformed.x);
           transformed.x = wingSide * dist * cos(angle);
           transformed.y += dist * sin(angle) + (-asymmetric * 0.06);`
        );
    };

    const instancedButterflies = new THREE.InstancedMesh(wingGeom, butterflyMat, count);
    instancedButterflies.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    const boids: BoidState[] = [];
    const palette = [
      new THREE.Color('#F4C752'),
      new THREE.Color('#FFD97D'),
      new THREE.Color('#A78BFA'),
      new THREE.Color('#E5941D'),
    ];

    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * 18;
      const y = -1.6 + Math.random() * 7.0;
      const z = (Math.random() - 0.5) * 12;
      const angle = Math.random() * Math.PI * 2;
      const spd = 0.7 + Math.random() * 0.9;
      boids.push({
        x,
        y,
        z,
        vx: Math.cos(angle) * spd,
        vy: (Math.random() - 0.5) * 0.3,
        vz: Math.sin(angle) * spd,
        scale: isMobile ? 0.24 + Math.random() * 0.16 : 0.2 + Math.random() * 0.16,
        seed: Math.random() * 100,
      });
      instancedButterflies.setColorAt(i, palette[i % palette.length]);
    }
    if (instancedButterflies.instanceColor) {
      instancedButterflies.instanceColor.needsUpdate = true;
    }
    scene.add(instancedButterflies);

    // 2. Calm Water Surface (Low-res Planar Reflection on Desktop, cheap specular plane on Mobile)
    let waterPlane: THREE.Mesh | Reflector;
    if (!isMobile) {
      const reflectorGeo = new THREE.PlaneGeometry(42, 42);
      waterPlane = new Reflector(reflectorGeo, {
        clipBias: 0.003,
        textureWidth: 256,
        textureHeight: 256,
        color: 0x161c3a,
      });
      waterPlane.rotation.x = -Math.PI / 2;
      waterPlane.position.y = -3.4;
      scene.add(waterPlane);
    } else {
      const waterGeo = new THREE.PlaneGeometry(42, 42);
      const waterMat = new THREE.MeshStandardMaterial({
        color: '#0B122C',
        roughness: 0.25,
        metalness: 0.75,
      });
      waterPlane = new THREE.Mesh(waterGeo, waterMat);
      waterPlane.rotation.x = -Math.PI / 2;
      waterPlane.position.y = -3.4;
      scene.add(waterPlane);
    }

    // 3. Cheap Additive Volumetric Light Shafts (Desktop Only)
    const shaftMaterials: THREE.ShaderMaterial[] = [];
    const shaftMeshes: THREE.Mesh[] = [];
    if (!isMobile) {
      const shaftGeo = new THREE.PlaneGeometry(4.5, 16);
      const positions = [
        { x: -4.2, z: -3.5, rotZ: -0.28 },
        { x: 2.8, z: -4.5, rotZ: -0.22 },
        { x: 6.5, z: -2.0, rotZ: -0.32 },
      ];
      for (const p of positions) {
        const mat = createLightShaftMaterial();
        const mesh = new THREE.Mesh(shaftGeo, mat);
        mesh.position.set(p.x, 3.2, p.z);
        mesh.rotation.z = p.rotZ;
        scene.add(mesh);
        shaftMaterials.push(mat);
        shaftMeshes.push(mesh);
      }
    }

    // 4. Post-Processing: Emissive Bloom + Deep Blue/Violet/Gold Color Grading
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));

    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.floor(width / 2), Math.floor(height / 2)),
      isMobile ? 0.32 : 0.55,
      0.55,
      0.68
    );
    composer.addPass(bloomPass);

    const colorGradePass = new ShaderPass(TwilightColorGradeShader);
    composer.addPass(colorGradePass);

    // Resize listener
    const handleResize = () => {
      if (!container || !renderer) return;
      const nw = container.clientWidth || window.innerWidth;
      const nh = container.clientHeight || window.innerHeight;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      composer.setSize(nw, nh);
    };
    window.addEventListener('resize', handleResize);

    // Flocking loop (pauses when tab hidden)
    const dummy = new THREE.Object3D();
    let rafId = 0;
    let lastTime = performance.now();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (document.hidden) {
        lastTime = now;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.008, (now - lastTime) / 1000));
      lastTime = now;
      const t = now * 0.001;
      timeUniform.value = t;

      for (const sm of shaftMaterials) {
        sm.uniforms.uTime.value = t;
      }

      // Gentle camera drift
      camera.position.x = Math.sin(t * 0.14) * 0.65;
      camera.position.y = 1.2 + Math.cos(t * 0.18) * 0.25;
      camera.lookAt(0, 0.3, 0);

      for (let i = 0; i < count; i++) {
        const b = boids[i];
        // Orbital flocking swirl + gentle center pull
        const pullX = -b.x * 0.08;
        const pullZ = -b.z * 0.08;
        const swirlX = -b.z * 0.14;
        const swirlZ = b.x * 0.14;

        b.vx += (pullX + swirlX + Math.sin(t * 1.4 + b.seed) * 0.35) * dt;
        b.vz += (pullZ + swirlZ + Math.cos(t * 1.2 + b.seed) * 0.35) * dt;
        b.vy += (Math.sin(t * 1.9 + b.seed) * 0.45 - (b.y - 0.5) * 0.12) * dt;

        // Clamp speed
        const speed = Math.hypot(b.vx, b.vy, b.vz) || 1;
        const maxSpd = 1.75;
        if (speed > maxSpd) {
          b.vx = (b.vx / speed) * maxSpd;
          b.vy = (b.vy / speed) * maxSpd;
          b.vz = (b.vz / speed) * maxSpd;
        }

        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;

        if (b.y < -2.6) {
          b.y = -2.6;
          b.vy = Math.abs(b.vy) + 0.3;
        } else if (b.y > 5.5) {
          b.y = 5.5;
          b.vy = -Math.abs(b.vy);
        }

        dummy.position.set(b.x, b.y, b.z);
        dummy.lookAt(b.x + b.vx, b.y + b.vy * 0.4, b.z + b.vz);
        dummy.scale.setScalar(b.scale);
        dummy.updateMatrix();
        instancedButterflies.setMatrixAt(i, dummy.matrix);
      }

      instancedButterflies.instanceMatrix.needsUpdate = true;
      composer.render();
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      wingGeom.dispose();
      butterflyMat.dispose();
      map.dispose();
      emissiveMap.dispose();
      roughnessMap.dispose();
      for (const sm of shaftMaterials) sm.dispose();
      for (const m of shaftMeshes) m.geometry.dispose();
      if ('dispose' in waterPlane && typeof (waterPlane as any).dispose === 'function') {
        (waterPlane as any).dispose();
      }
      waterPlane.geometry.dispose();
      composer.dispose();
      renderer?.dispose();
      if (renderer?.domElement && renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (disabled) return null;

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full z-0"
    />
  );
}
