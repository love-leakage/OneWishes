import * as THREE from 'three';

/**
 * Generates compact 128x128 procedural PBR textures for Monochrome Monarch butterfly wings
 * (silver/ivory/obsidian albedo + emissive white edge mask + velvety roughness map).
 */
export function createButterflyWingTextures(): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 128;

  // 1. Monochrome Albedo Texture (ivory -> silver -> charcoal border + veins + white margin spots)
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(size * 0.15, size * 0.5, 6, size * 0.5, size * 0.5, size * 0.85);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.55, '#B8B8B8');
  grad.addColorStop(0.88, '#1A1A1A');
  grad.addColorStop(1, '#080808');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Dark veins
  ctx.strokeStyle = '#0D0D0D';
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(0, size * 0.5);
    ctx.quadraticCurveTo(size * 0.45, size * (0.15 + i * 0.14), size * 0.95, size * (0.08 + i * 0.17));
    ctx.stroke();
  }

  // Crisp white margin spots
  ctx.fillStyle = '#FAFAFA';
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.arc(size * 0.92, size * (0.12 + i * 0.12), 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Emissive Rim Mask (soft white/silver glowing wing edges for UnrealBloomPass)
  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = size;
  emissiveCanvas.height = size;
  const eCtx = emissiveCanvas.getContext('2d')!;
  const eGrad = eCtx.createRadialGradient(size * 0.25, size * 0.5, 10, size * 0.55, size * 0.5, size * 0.72);
  eGrad.addColorStop(0, 'rgba(0,0,0,1)');
  eGrad.addColorStop(0.7, 'rgba(40,40,40,1)');
  eGrad.addColorStop(0.92, 'rgba(220,220,220,1)');
  eGrad.addColorStop(1, 'rgba(255,255,255,1)');
  eCtx.fillStyle = eGrad;
  eCtx.fillRect(0, 0, size, size);

  // 3. Roughness Map (velvety wing scales)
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
 * Cheap Volumetric Light Shaft Material (soft monochrome moonlight beam, zero raymarching).
 */
export function createLightShaftMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#EAEAEA') },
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
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float horiz = sin(vUv.x * 3.14159265);
        horiz = pow(max(0.0, horiz), 1.9);
        float vert = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
        float shimmer = 0.85 + 0.15 * sin(uTime * 0.7 + vUv.x * 6.0);
        float alpha = horiz * vert * shimmer * 0.11;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

/**
 * Monochrome Color Grading + Silver-Halide Contrast & Soft Vignette ShaderPass.
 */
export const MonochromeColorGradeShader = {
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
      float lum = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
      // Crisp filmic S-curve monochrome
      float graded = smoothstep(0.04, 0.96, lum);
      vec3 col = vec3(graded);
      // Soft edge vignette
      float dist = distance(vUv, vec2(0.5));
      col *= smoothstep(0.94, 0.3, dist * 0.85);
      gl_FragColor = vec4(col, tex.a);
    }
  `,
};
