/**
 * Deterministic Unique Wish Number & Butterfly Wing Pattern Generator.
 * Every wish gets its own repeatable Monarch wing markings (unique spots,
 * inner vein geometry, and Wish Number) derived from its ID/slug.
 */

export interface WingSpot {
  cx: number;
  cy: number;
  r: number;
}

export interface WishWingSignature {
  wishNumber: string;
  spots: WingSpot[];
  veinAngleOffset: number;
  cellOpacity: number;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function nextRand(state: { s: number }): number {
  state.s = (Math.imul(state.s, 1664525) + 1013904223) >>> 0;
  return state.s / 4294967296;
}

export function generateWishWingSignature(
  wishId: string,
  slug?: string | null,
  voiceWaveform?: number[] | null
): WishWingSignature {
  const seedStr = `${wishId}:${slug || ''}`;
  const seedNum = hashSeed(seedStr);
  const rng = { s: seedNum || 1 };

  // Human-readable permanent Wish Number, e.g. #OW-7F2A-049
  const hexCode = seedNum.toString(16).toUpperCase().padStart(8, '0').slice(0, 4);
  const numTail = String((seedNum % 900) + 100);
  const wishNumber = `#OW-${hexCode}-${numTail}`;

  const hasVoice = Array.isArray(voiceWaveform) && voiceWaveform.length >= 4;

  // Generate 7 deterministic forewing/hindwing spots from voice waveform (if present) or wishId
  const spots: WingSpot[] = [];
  for (let i = 0; i < 4; i++) {
    const w = hasVoice ? Math.min(1, Math.max(0, voiceWaveform![i % voiceWaveform!.length])) : nextRand(rng);
    spots.push({
      cx: 13 + w * 26,
      cy: 22 + nextRand(rng) * 24,
      r: 1.0 + w * 1.6,
    });
  }
  for (let i = 0; i < 3; i++) {
    const w = hasVoice
      ? Math.min(1, Math.max(0, voiceWaveform![(i + 4) % voiceWaveform!.length]))
      : nextRand(rng);
    spots.push({
      cx: 24 + w * 18,
      cy: 64 + nextRand(rng) * 22,
      r: 0.9 + w * 1.4,
    });
  }

  const avgWave = hasVoice
    ? voiceWaveform!.reduce((a, b) => a + b, 0) / voiceWaveform!.length
    : nextRand(rng);

  const veinAngleOffset = (avgWave - 0.5) * 6;
  const cellOpacity = 0.72 + avgWave * 0.24;

  return {
    wishNumber,
    spots,
    veinAngleOffset,
    cellOpacity,
  };
}
