import * as THREE from 'three';

const c = (hex) => new THREE.Color(hex);

/**
 * Four deeply art-directed palettes synthesizing the eight visual inspirations:
 * 0. Astral Twilight  — Moebius indigo night + neon coral-magenta contours + orange horizon + ice-blue crystal + warm firelit sandstone
 * 1. Turquoise Courtyard — Aquamarine sky + sunlit Persian sandstone + glazed turquoise domes + crimson roses + warm gold contour shimmer
 * 2. Burning Memory   — 70s pulp fantasy sage-charcoal mist + spectral cyan blades/crystals + bone-ochre spires + deep hearth embers
 * 3. Solstice Spires  — Robert McCall golden sunburst transitioning into starry cosmic indigo + iridescent spires + lush rose-gold ridges
 */
export const PALETTES = [
  {
    name: 'Astral Twilight',
    short: 'Twilight',
    skyZenith: c('#0b1026'),
    skyMid: c('#243366'),
    skyHorizon: c('#f56e28'),
    skyGlowBand: c('#ffaf42'),
    sunColor: c('#d8f0ff'),
    sunDir: new THREE.Vector3(-0.18, 0.36, -0.92).normalize(),
    starStrength: 1.0,
    cloudLight: c('#c8b6d6'),
    cloudDark: c('#2a2852'),
    laserColor: c('#2e96ff'),
    laserStrength: 1.0,
    fogColor: c('#252750'),
    fogHorizon: c('#d96838'),
    fogDensity: 0.0052,
    inkColor: c('#0c0b1b'),
    inkFarColor: c('#2c2754'),
    keyLightColor: c('#d6dff7'),
    shadowTint: c('#191c3d'),
    bounceColor: c('#7c455c'),
    terrainBase: c('#485878'),
    terrainShadow: c('#1c2440'),
    contourColor: c('#ff4d9e'),
    contourPulse: c('#ffd8f0'),
    sanctuaryGround: c('#b88964'),
    sanctuaryGrass: c('#5e698f'),
    crystalCore: c('#a6e6ff'),
    crystalDeep: c('#2c4fd6'),
    crystalRim: c('#eefbff'),
    orbBody: c('#2e3c5c'),
    orbRing: c('#ff5638'),
    orbRingAlt: c('#ff4ea3'),
    spireGold: c('#f5c97a'),
    spireShadow: c('#4a3d6e'),
    fireColor: c('#ff8d36'),
    fireIntensity: 1.35,
    bloomStrength: 0.72,
    ditherStrength: 0.52,
    grainStrength: 0.045,
  },
  {
    name: 'Turquoise Courtyard',
    short: 'Courtyard',
    skyZenith: c('#2d95a6'),
    skyMid: c('#6ed2cf'),
    skyHorizon: c('#f4e2b8'),
    skyGlowBand: c('#fff3d4'),
    sunColor: c('#fff6d1'),
    sunDir: new THREE.Vector3(0.42, 0.58, -0.7).normalize(),
    starStrength: 0.08,
    cloudLight: c('#fff9ea'),
    cloudDark: c('#88c4c2'),
    laserColor: c('#60e8e0'),
    laserStrength: 0.18,
    fogColor: c('#7ec9c7'),
    fogHorizon: c('#ebd9b0'),
    fogDensity: 0.0042,
    inkColor: c('#182329'),
    inkFarColor: c('#3c6e75'),
    keyLightColor: c('#fff0cc'),
    shadowTint: c('#2d5669'),
    bounceColor: c('#d99b66'),
    terrainBase: c('#c8b08a'),
    terrainShadow: c('#59747a'),
    contourColor: c('#1ebdb8'),
    contourPulse: c('#fff0b5'),
    sanctuaryGround: c('#e2c696'),
    sanctuaryGrass: c('#3d856a'),
    crystalCore: c('#7ef2ec'),
    crystalDeep: c('#186e82'),
    crystalRim: c('#f5fffd'),
    orbBody: c('#37606b'),
    orbRing: c('#e65768'),
    orbRingAlt: c('#f5b449'),
    spireGold: c('#ffe39c'),
    spireShadow: c('#4f7c8a'),
    fireColor: c('#ff9b42'),
    fireIntensity: 0.75,
    bloomStrength: 0.48,
    ditherStrength: 0.36,
    grainStrength: 0.032,
  },
  {
    name: 'Burning Memory',
    short: 'Memory',
    skyZenith: c('#111819'),
    skyMid: c('#2e3d3a'),
    skyHorizon: c('#8c825d'),
    skyGlowBand: c('#b5a36e'),
    sunColor: c('#9cf5ff'),
    sunDir: new THREE.Vector3(-0.46, 0.38, -0.8).normalize(),
    starStrength: 0.45,
    cloudLight: c('#809487'),
    cloudDark: c('#1b2424'),
    laserColor: c('#5ee8ff'),
    laserStrength: 0.78,
    fogColor: c('#34423e'),
    fogHorizon: c('#736f54'),
    fogDensity: 0.0066,
    inkColor: c('#0b0f0f'),
    inkFarColor: c('#293633'),
    keyLightColor: c('#d4dec9'),
    shadowTint: c('#162121'),
    bounceColor: c('#695d44'),
    terrainBase: c('#47524a'),
    terrainShadow: c('#1a211f'),
    contourColor: c('#4ee3f0'),
    contourPulse: c('#e3fffa'),
    sanctuaryGround: c('#8f7b5b'),
    sanctuaryGrass: c('#3d5248'),
    crystalCore: c('#80f2ff'),
    crystalDeep: c('#1b5e6e'),
    crystalRim: c('#e8fcff'),
    orbBody: c('#2c3330'),
    orbRing: c('#4ce3f2'),
    orbRingAlt: c('#d6b87c'),
    spireGold: c('#d4c59e'),
    spireShadow: c('#2f3b38'),
    fireColor: c('#ff7a2e'),
    fireIntensity: 1.45,
    bloomStrength: 0.66,
    ditherStrength: 0.72,
    grainStrength: 0.075,
  },
  {
    name: 'Solstice Spires',
    short: 'Solstice',
    skyZenith: c('#111230'),
    skyMid: c('#38326b'),
    skyHorizon: c('#f2a541'),
    skyGlowBand: c('#ffe88a'),
    sunColor: c('#fff4b8'),
    sunDir: new THREE.Vector3(0.32, 0.24, -0.92).normalize(),
    starStrength: 0.88,
    cloudLight: c('#ffe0a3'),
    cloudDark: c('#4a3c78'),
    laserColor: c('#ffdb70'),
    laserStrength: 0.65,
    fogColor: c('#4b3c6e'),
    fogHorizon: c('#eb9e4b'),
    fogDensity: 0.0046,
    inkColor: c('#141024'),
    inkFarColor: c('#4d3c66'),
    keyLightColor: c('#ffe6b0'),
    shadowTint: c('#2b214d'),
    bounceColor: c('#a65c62'),
    terrainBase: c('#5b6e56'),
    terrainShadow: c('#24303e'),
    contourColor: c('#f7b543'),
    contourPulse: c('#fff6d1'),
    sanctuaryGround: c('#cca06c'),
    sanctuaryGrass: c('#5e824c'),
    crystalCore: c('#c2ecff'),
    crystalDeep: c('#4e47a8'),
    crystalRim: c('#fff6db'),
    orbBody: c('#3a355c'),
    orbRing: c('#ff7c43'),
    orbRingAlt: c('#ffd25c'),
    spireGold: c('#ffdf85'),
    spireShadow: c('#524075'),
    fireColor: c('#ff9838'),
    fireIntensity: 1.1,
    bloomStrength: 0.78,
    ditherStrength: 0.44,
    grainStrength: 0.038,
  },
];

export function clonePaletteState(p) {
  const out = {};
  for (const [k, v] of Object.entries(p)) {
    if (v instanceof THREE.Color || v instanceof THREE.Vector3) {
      out[k] = v.clone();
    } else {
      out[k] = v;
    }
  }
  return out;
}

export function lerpPaletteState(current, target, alpha) {
  for (const [k, v] of Object.entries(target)) {
    if (v instanceof THREE.Color) {
      current[k].lerp(v, alpha);
    } else if (v instanceof THREE.Vector3) {
      current[k].lerp(v, alpha).normalize();
    } else if (typeof v === 'number') {
      current[k] += (v - current[k]) * alpha;
    } else {
      current[k] = v;
    }
  }
}
