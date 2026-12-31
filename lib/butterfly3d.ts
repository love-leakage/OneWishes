import * as THREE from 'three';

/**
 * Generates compact 128x128 procedural PBR textures for Monarch butterfly wings
 * (albedo + emissive gold/violet rim mask + roughness map) with zero external assets.
 */
export function createButterflyWingTextures(): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 128;

  // 1. Albedo Texture (Monarch amber/gold + black border + veins + white dots)
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(size * 0.15, size * 0.5, 6, size * 0.5, size * 0.5, size * 0.85);
  grad.addColorStop(0, '#FFE082');
  grad.addColorStop(0.55, '#E5941D');
  grad.addColorStop(0.88, '#1B1626');
  grad.addColorStop(1, '#0F0B1A');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Dark veins
  ctx.strokeStyle = '#120E1D';
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(0, size * 0.5);
    ctx.quadraticCurveTo(size * 0.45, size * (0.15 + i * 0.14), size * 0.95, size * (0.08 + i * 0.17));
    ctx.stroke();
  }

  // Luminous ivory margin spots
  ctx.fillStyle = '#FFF8E6';
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.arc(size * 0.92, size * (0.12 + i * 0.12), 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Emissive Rim Mask (glowing wing edges for UnrealBloomPass)
  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = size;
  emissiveCanvas.height = size;
  const eCtx = emissiveCanvas.getContext('2d')!;
  const eGrad = eCtx.createRadialGradient(size * 0.25, size * 0.5, 10, size * 0.55, size * 0.5, size * 0.72);
  eGrad.addColorStop(0, 'rgba(0,0,0,1)');
  eGrad.addColorStop(0.68, 'rgba(60,35,95,1)');
  eGrad.addColorStop(0.9, 'rgba(244,199,82,1)');
  eGrad.addColorStop(1, 'rgba(130,90,255,1)');
  eCtx.fillStyle = eGrad;
  eCtx.fillRect(0, 0, size, size);

  // 3. Roughness Map (velvety scales)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = '#999999';
  rCtx.fillRect(0, 0, size, size);
  for (let i = 0; i < 180; i++) {
    const rx = (i * 37) % size;
    const ry = (i * 73) % size;
    rCtx.fillStyle = i % 2 === 0 ? '#777777' : '#bbbbbb';
    rCtx.fillRect(rx, ry, 2, 2);
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;

  const emissiveMap = new THREE.CanvasTexture(emissiveCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.needsUpdate = true;

  return { map, emissiveMap, roughnessMap };
}

/**
 * Builds a single crisp 3D butterfly wing-pair geometry hinged along x = 0
 * so the vertex shader can flap left & right wings independently.
 */
export function createButterflyGeometry(): THREE.BufferGeometry {
  // Left + Right wing silhouette (6 triangles per side, UV-mapped 0..1 from thorax to outer tip)
  const positions = new Float32Array([
    // Right Forewing + Hindwing
    0, 0, 0.25,      0.62, 0, 0.42,     0.72, 0, 0.05,
    0, 0, 0.25,      0.72, 0, 0.05,     0, 0, -0.05,
    0, 0, -0.05,     0.58, 0, -0.08,    0.46, 0, -0.45,
    0, 0, -0.05,     0.46, 0, -0.45,    0, 0, -0.28,

    // Left Forewing + Hindwing
    0, 0, 0.25,     -0.72, 0, 0.05,    -0.62, 0, 0.42,
    0, 0, 0.25,      0, 0, -0.05,      -0.72, 0, 0.05,
    0, 0, -0.05,    -0.46, 0, -0.45,   -0.58, 0, -0.08,
    0, 0, -0.05,     0, 0, -0.28,      -0.46, 0, -0.45,
  ]);

  const uvs = new Float32Array([
    0, 0.7,   0.85, 0.95,  1.0, 0.55,
    0, 0.7,   1.0, 0.55,   0, 0.45,
    0, 0.45,  0.9, 0.38,   0.78, 0.08,
    0, 0.45,  0.78, 0.08,  0, 0.15,

    0, 0.7,   1.0, 0.55,   0.85, 0.95,
    0, 0.7,   0, 0.45,     1.0, 0.55,
    0, 0.45,  0.78, 0.08,  0.9, 0.38,
    0, 0.45,  0, 0.15,     0.78, 0.08,
  ]);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geom.computeVertexNormals();
  return geom;
}

/**
 * Cheap Volumetric Light Shaft Material (fake additive beam, zero raymarching).
 */
export function createLightShaftMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColorGold: { value: new THREE.Color('#F4C752') },
      uColorViolet: { value: new THREE.Color('#6D4AFF') },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColorGold;
      uniform vec3 uColorViolet;
      varying vec2 vUv;
      void main() {
        float horiz = sin(vUv.x * 3.14159265);
        horiz = pow(max(0.0, horiz), 1.8);
        float vert = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
        float shimmer = 0.85 + 0.15 * sin(uTime * 0.7 + vUv.x * 6.0);
        vec3 col = mix(uColorViolet, uColorGold, vUv.y * 0.75);
        float alpha = horiz * vert * shimmer * 0.14;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Deep Blue, Violet & Gold Color Grading + Soft Vignette ShaderPass.
 */
export const TwilightColorGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    varying vec2 vUv;
    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = tex.rgb;
      // Subtle shadow blue-violet lift & warm gold highlight tint
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 shadowTint = vec3(0.04, 0.05, 0.14);
      vec3 highlightTint = vec3(1.04, 0.96, 0.82);
      col = mix(col + shadowTint * 0.32, col * highlightTint, smoothstep(0.15, 0.85, lum));
      // Soft edge vignette
      float dist = distance(vUv, vec2(0.5));
      col *= smoothstep(0.92, 0.3, dist * 0.85);
      gl_FragColor = vec4(col, tex.a);
    }
  `,
};
