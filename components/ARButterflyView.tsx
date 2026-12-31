'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Camera, X, Sparkles } from 'lucide-react';
import { createButterflyWingTextures } from '@/lib/butterfly3d';

interface ARButterflyViewProps {
  isOpen: boolean;
  onClose: () => void;
  isGolden?: boolean;
  wishNumber: string;
}

/**
 * AR Butterfly Viewer:
 * - Requests rear camera ONLY when user taps "Start Camera AR"
 * - Never records, saves, or uploads camera frames
 * - Falls back cleanly to interactive 3D view if camera is unsupported or denied
 */
export function ARButterflyView({
  isOpen,
  onClose,
  isGolden = false,
  wishNumber,
}: ARButterflyViewProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [mode, setMode] = useState<'prompt' | 'camera' | 'fallback3d'>('prompt');
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setMode('prompt');
      setStatusNote(null);
    }
    return () => {
      stopCamera();
    };
  }, [isOpen]);

  // Mount lightweight Three.js butterfly overlay when in camera or fallback3d mode
  useEffect(() => {
    if (!isOpen || mode === 'prompt' || !canvasHostRef.current) return;

    const host = canvasHostRef.current;
    const width = host.clientWidth || window.innerWidth;
    const height = host.clientHeight || window.innerHeight;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 50);
    camera.position.set(0, 0.2, 3.2);

    const ambient = new THREE.AmbientLight(0xffffff, 1.3);
    scene.add(ambient);
    const keyLight = new THREE.DirectionalLight(isGolden ? 0xffe49c : 0xffffff, 1.8);
    keyLight.position.set(2, 4, 3);
    scene.add(keyLight);

    const textures = createButterflyWingTextures();
    const wingMat = new THREE.MeshStandardMaterial({
      map: textures.map,
      roughnessMap: textures.roughnessMap,
      emissiveMap: textures.emissiveMap,
      emissive: new THREE.Color(isGolden ? 0xe5c158 : 0xffffff),
      emissiveIntensity: isGolden ? 0.55 : 0.35,
      color: new THREE.Color(isGolden ? 0xf3d98b : 0xfafafa),
      transparent: true,
      alphaTest: 0.15,
      side: THREE.DoubleSide,
    });

    const leftGeo = new THREE.PlaneGeometry(0.95, 1.25);
    leftGeo.translate(-0.475, 0, 0);
    const rightGeo = new THREE.PlaneGeometry(0.95, 1.25);
    rightGeo.scale(-1, 1, 1);
    rightGeo.translate(0.475, 0, 0);

    const butterflyGroup = new THREE.Group();
    const leftWing = new THREE.Mesh(leftGeo, wingMat);
    const rightWing = new THREE.Mesh(rightGeo, wingMat);
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.035, 0.45, 4, 8),
      new THREE.MeshStandardMaterial({ color: isGolden ? 0xd4af37 : 0x222222, roughness: 0.6 })
    );
    body.rotation.x = Math.PI / 2;

    butterflyGroup.add(leftWing, rightWing, body);
    butterflyGroup.rotation.x = 0.35;
    scene.add(butterflyGroup);

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const flap = Math.sin(t * 7.5) * 0.78;
      leftWing.rotation.y = flap;
      rightWing.rotation.y = -flap;
      butterflyGroup.position.x = Math.sin(t * 1.1) * 0.35;
      butterflyGroup.position.y = Math.sin(t * 2.2) * 0.18 + 0.05;
      butterflyGroup.position.z = Math.cos(t * 0.9) * 0.25;
      butterflyGroup.rotation.y = Math.sin(t * 0.8) * 0.35;
      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      const w = host.clientWidth || window.innerWidth;
      const h = host.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      leftGeo.dispose();
      rightGeo.dispose();
      wingMat.dispose();
      textures.map.dispose();
      textures.roughnessMap.dispose();
      textures.emissiveMap.dispose();
      renderer.dispose();
    };
  }, [isOpen, mode, isGolden]);

  const handleStartCamera = async () => {
    setStatusNote(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setMode('fallback3d');
      setStatusNote('Camera AR is not supported on this device — showing 3D Butterfly view.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setMode('camera');
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      });
    } catch {
      setMode('fallback3d');
      setStatusNote('Camera unavailable or permission denied — showing 3D Butterfly view.');
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[10000] bg-[#050505] flex flex-col items-center justify-center"
      data-testid="ar-butterfly-modal"
    >
      {/* Top Bar */}
      <div className="absolute top-0 inset-x-0 z-20 flex items-center justify-between px-4 py-4 bg-gradient-to-b from-black/80 to-transparent">
        <div className="flex items-center gap-2">
          <Sparkles className={`w-4 h-4 ${isGolden ? 'text-[#E5C158]' : 'text-[#FAFAFA]'}`} />
          <span className="font-mono text-xs text-[#FAFAFA] tracking-wider">
            {wishNumber} • AR Butterfly
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close AR view"
          className="w-9 h-9 rounded-full bg-[#161616]/90 border border-[#2A2A2A] flex items-center justify-center text-[#FAFAFA] hover:border-white/50"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Camera Feed (never recorded or uploaded) */}
      {mode === 'camera' && (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="absolute inset-0 w-full h-full object-cover"
        />
      )}

      {/* 3D Butterfly WebGL Overlay */}
      {mode !== 'prompt' && (
        <div ref={canvasHostRef} className="absolute inset-0 w-full h-full pointer-events-none" />
      )}

      {/* Permission / Tap Prompt */}
      {mode === 'prompt' && (
        <div className="relative z-10 max-w-sm mx-4 rounded-2xl bg-[#111111] border border-[#2A2A2A] p-7 text-center space-y-5 shadow-2xl">
          <div className="w-14 h-14 mx-auto rounded-full bg-[#161616] border border-[#2A2A2A] flex items-center justify-center">
            <Camera className={`w-6 h-6 ${isGolden ? 'text-[#E5C158]' : 'text-[#FAFAFA]'}`} />
          </div>
          <div className="space-y-2">
            <h3 className="font-serif text-2xl text-[#FAFAFA]">AR Butterfly</h3>
            <p className="text-xs text-[#A3A3A3] leading-relaxed">
              Tap below to open your rear camera and see your butterfly fly in your space. Nothing is ever recorded or uploaded.
            </p>
          </div>
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={handleStartCamera}
              className={`w-full py-3 rounded-full text-xs font-semibold tracking-wide transition-all ${
                isGolden
                  ? 'bg-gradient-to-r from-[#E5C158] to-[#D4AF37] text-[#050505]'
                  : 'bg-[#FAFAFA] hover:bg-[#E5E5E5] text-[#050505]'
              }`}
            >
              Tap to Start Camera AR
            </button>
            <button
              type="button"
              onClick={() => setMode('fallback3d')}
              className="w-full py-2.5 rounded-full border border-[#2A2A2A] text-xs text-[#A3A3A3] hover:text-[#FAFAFA]"
            >
              Use 3D View Without Camera
            </button>
          </div>
        </div>
      )}

      {statusNote && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-full bg-[#111111]/90 border border-[#2A2A2A] text-[11px] text-[#A3A3A3] text-center max-w-xs">
          {statusNote}
        </div>
      )}
    </div>
  );
}
