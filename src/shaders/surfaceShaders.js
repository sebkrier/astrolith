import * as THREE from 'three';
import {
  GLSL_NOISE_AND_BAYER,
  GLSL_SHARED_UNIFORMS,
  GLSL_LIGHTING_HELPERS,
} from './common.js';

// Standard MRT vertex shader with optional gentle wind sway & vertex color support
const STANDARD_VERT = /* glsl */ `
out vec3 vWorldPos;
out vec3 vLocalPos;
out vec3 vWorldNormal;
out vec3 vViewNormal;
out vec2 vUv;
out float vLinearDepth;

uniform float uTime;
uniform float uSwayAmp;
uniform float uSwayFreq;

void main() {
  vec3 pos = position;
  if (uSwayAmp > 0.0001) {
    vec4 wp0 = modelMatrix * vec4(pos, 1.0);
    float phase = wp0.x * 0.7 + wp0.z * 0.55 + uTime * uSwayFreq;
    float heightFactor = clamp((pos.y + 0.2) * 0.65, 0.0, 1.5);
    pos.x += sin(phase) * uSwayAmp * heightFactor;
    pos.z += cos(phase * 0.83) * uSwayAmp * 0.7 * heightFactor;
  }
  vec4 worldPos = modelMatrix * vec4(pos, 1.0);
  vec4 mvPos = viewMatrix * worldPos;
  vWorldPos = worldPos.xyz;
  vLocalPos = pos;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vViewNormal = normalize(normalMatrix * normal);
  vUv = uv;
  vLinearDepth = -mvPos.z;
  gl_Position = projectionMatrix * mvPos;
}
`;

/**
 * 1. Bespoke Stylized Low-Poly Surface Shader
 * Supports modes via uPatternMode:
 *   0 = clean matte sandstone / cloak / wood / terracotta
 *   1 = ashlar carved sandstone blocks + mossy cracks (Images 1, 2)
 *   2 = glazed turquoise Persian tile dome & minaret (Image 2)
 *   3 = two-tone Moebius foliage / umbrella tree / roses (Images 2, 3)
 *   4 = weathered copper-and-silver megastructure hull plating (Image 5)
 *   5 = filigree bronze-on-obsidian bubble-pod lower hull (Image 5)
 *   6 = Robert McCall golden-ivory distant spire city (Image 6)
 */
const SURFACE_FRAG = /* glsl */ `
precision highp float;

in vec3 vWorldPos;
in vec3 vLocalPos;
in vec3 vWorldNormal;
in vec3 vViewNormal;
in vec2 vUv;
in float vLinearDepth;

layout(location = 0) out vec4 gColor;
layout(location = 1) out vec4 gNormalDepth;
layout(location = 2) out vec4 gEmissive;

${GLSL_SHARED_UNIFORMS}
uniform vec3 uColor;
uniform vec3 uShadowColor;
uniform vec3 uAccentColor;
uniform vec3 uRimColor;
uniform float uRimStrength;
uniform float uCelSteps;
uniform float uFlatness;
uniform float uPatternMode;
uniform float uEmissiveGain;

${GLSL_NOISE_AND_BAYER}
${GLSL_LIGHTING_HELPERS}

void main() {
  vec3 flatWorldN = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)));
  vec3 N = normalize(mix(vWorldNormal, flatWorldN, uFlatness));
  vec3 viewDir = normalize(cameraPosition - vWorldPos);

  vec3 albedo = uColor;
  vec3 shadowBase = uShadowColor;
  vec3 emissive = vec3(0.0);

  // Mode 1: Carved weathered sandstone ashlar masonry + mossy mortar (Images 1 & 2)
  if (uPatternMode > 0.5 && uPatternMode < 1.5) {
    vec2 brickUv = vec2((vWorldPos.x + vWorldPos.z) * 1.15, vWorldPos.y * 1.65);
    float row = floor(brickUv.y);
    brickUv.x += mod(row, 2.0) * 0.5;
    vec2 f = fract(brickUv);
    float seam = step(0.92, f.x) + step(0.90, f.y);
    float blockVar = 0.88 + 0.22 * hash12(floor(brickUv));
    float moss = smoothstep(0.62, 0.82, valueNoise2D(vWorldPos.xz * 1.4 + vWorldPos.y * 0.5)) * smoothstep(2.4, 0.2, abs(vLocalPos.y));
    albedo = albedo * blockVar;
    albedo = mix(albedo, uShadowColor * 0.75, clamp(seam, 0.0, 1.0) * 0.35);
    albedo = mix(albedo, uAccentColor, moss * 0.45);
  }
  // Mode 2: Glazed Persian turquoise arabesque tiles + crisp sheen (Image 2)
  else if (uPatternMode > 1.5 && uPatternMode < 2.5) {
    float ang = atan(vLocalPos.x, vLocalPos.z);
    vec2 tileUv = vec2(ang * 4.5, vLocalPos.y * 2.8);
    float diamond = abs(fract(tileUv.x + tileUv.y) - 0.5) + abs(fract(tileUv.x - tileUv.y) - 0.5);
    float grout = smoothstep(0.45, 0.52, diamond);
    float tileGlaze = 0.90 + 0.18 * hash12(floor(tileUv * 2.0));
    albedo = mix(uColor * tileGlaze, uAccentColor, grout * 0.38);
    // Crisp specular glaze glint on sunlit turquoise dome
    vec3 H = normalize(normalize(uSunDir) + viewDir);
    float spec = step(0.91, pow(max(dot(N, H), 0.0), 18.0));
    albedo += vec3(0.55, 0.98, 0.95) * spec * 0.45;
  }
  // Mode 3: Moebius two-tone blossoming foliage (blush-pink top / periwinkle underside)
  else if (uPatternMode > 2.5 && uPatternMode < 3.5) {
    float topMask = ditherStep(clamp(N.y * 0.65 + 0.42, 0.0, 1.0), 2.0, gl_FragCoord.xy, uDitherStrength * 0.7);
    // Crisp hand-inked blossom cluster stipple
    float stipple = valueNoise2D(vLocalPos.xz * 4.2 + vLocalPos.y * 3.1);
    albedo = mix(uAccentColor, uColor, topMask);
    albedo *= (0.90 + 0.16 * step(0.52, stipple));
  }
  // Mode 4: Colossal Chris-Foss weathered copper & riveted silver megastructure hull (Image 5)
  else if (uPatternMode > 3.5 && uPatternMode < 4.5) {
    vec2 hullUv = vec2(vLocalPos.x * 0.22, vLocalPos.z * 0.22 + vLocalPos.y * 0.35);
    vec2 panelCell = floor(hullUv * 3.2);
    vec2 panelF = fract(hullUv * 3.2);
    float panelEdge = step(0.94, panelF.x) + step(0.93, panelF.y);
    float panelHash = hash12(panelCell);
    // Split warm oxidized copper upper armor vs silver-steel ribbed lower hull
    float copperMask = smoothstep(-0.1, 0.35, N.y + (panelHash - 0.5) * 0.45);
    vec3 baseHull = mix(uAccentColor, uColor, copperMask);
    baseHull *= (0.84 + 0.28 * panelHash);
    // Battle-worn weathering streaks & panel seams
    float streak = fbm2(hullUv * vec2(8.0, 2.0));
    baseHull *= (0.85 + 0.25 * streak);
    baseHull = mix(baseHull, uShadowColor * 0.45, clamp(panelEdge, 0.0, 1.0) * 0.65);
    albedo = baseHull;

    // Tiny glowing viewport / port lights scattered across megastructure hull plates
    vec2 winCell = floor(hullUv * 12.0);
    vec2 winF = fract(hullUv * 12.0);
    float winH = hash12(winCell + 9.1);
    if (winH > 0.962 && abs(winF.x - 0.5) < 0.22 && abs(winF.y - 0.5) < 0.14) {
      float blink = 0.75 + 0.25 * sin(uTime * 2.5 + winH * 40.0);
      vec3 winCol = mix(vec3(1.0, 0.78, 0.42), vec3(0.55, 0.92, 1.0), step(0.985, winH));
      emissive += winCol * blink * 1.1;
      albedo = winCol;
    }
  }
  // Mode 5: Ornate obsidian & molten-copper filigree swirls (Image 5 bubble-pod hull)
  else if (uPatternMode > 4.5 && uPatternMode < 5.5) {
    float ang = atan(vLocalPos.x, vLocalPos.z);
    float swirl = sin(ang * 5.0 + vLocalPos.y * 6.0 + fbm2(vec2(ang * 2.0, vLocalPos.y * 3.0)) * 4.2);
    float filigree = smoothstep(0.62, 0.78, abs(swirl));
    albedo = mix(uColor, uAccentColor, filigree);
    emissive += uAccentColor * filigree * 0.22;
  }
  // Mode 6: Robert McCall golden-ivory futuristic spire city with glittering ribbon windows
  else if (uPatternMode > 5.5 && uPatternMode < 6.5) {
    float band = fract(vWorldPos.y * 0.78);
    float bandLit = step(0.72, band) * step(0.12, abs(N.x) + abs(N.z));
    float grad = smoothstep(4.0, 42.0, vWorldPos.y);
    // Gleaming sunlit ivory-gold spires that stay radiant against twilight indigo
    albedo = mix(uColor * 0.82, vec3(1.0, 0.96, 0.84), 0.25 + 0.55 * grad);
    vec3 winGlow = mix(uAccentColor, vec3(1.0, 0.98, 0.88), grad);
    albedo = mix(albedo, winGlow, bandLit * 0.75);
    emissive += mix(uColor, winGlow, 0.65) * (0.16 + bandLit * 0.72 + grad * 0.22);
  }

  vec3 col = computeStylizedLight(
    albedo,
    shadowBase,
    N,
    vWorldPos,
    viewDir,
    uCelSteps,
    uRimStrength,
    uRimColor
  );

  if (uEmissiveGain > 0.01) {
    emissive += albedo * uEmissiveGain;
    col += albedo * uEmissiveGain * 0.6;
  }

  col = applyAtmosphericFog(col, vLinearDepth, vWorldPos);
  float fogFade = exp(-vLinearDepth * uFogDensity * 0.65);
  emissive *= clamp(fogFade, 0.2, 1.0);

  vec3 crispViewN = normalize(mat3(viewMatrix) * N);
  gColor = vec4(col, 1.0);
  gNormalDepth = vec4(crispViewN, vLinearDepth);
  gEmissive = vec4(emissive, 1.0);
}
`;

export function createSurfaceMaterial(sharedUniforms, opts = {}) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: STANDARD_VERT,
    fragmentShader: SURFACE_FRAG,
    side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    uniforms: {
      ...sharedUniforms,
      uColor: { value: new THREE.Color(opts.color ?? '#c8a078') },
      uShadowColor: { value: new THREE.Color(opts.shadowColor ?? '#28244a') },
      uAccentColor: { value: new THREE.Color(opts.accentColor ?? '#4da8a0') },
      uRimColor: { value: new THREE.Color(opts.rimColor ?? '#ffe6c4') },
      uRimStrength: { value: opts.rimStrength ?? 0.22 },
      uCelSteps: { value: opts.celSteps ?? 3.0 },
      uFlatness: { value: opts.flatness ?? 0.72 },
      uPatternMode: { value: opts.patternMode ?? 0.0 },
      uEmissiveGain: { value: opts.emissiveGain ?? 0.0 },
      uSwayAmp: { value: opts.swayAmp ?? 0.0 },
      uSwayFreq: { value: opts.swayFreq ?? 1.4 },
    },
  });
}

/**
 * 2. Luminescent Quartz Crystal Citadel Shader (Image 7 showstopper!)
 */
const CRYSTAL_FRAG = /* glsl */ `
precision highp float;

in vec3 vWorldPos;
in vec3 vLocalPos;
in vec3 vWorldNormal;
in vec3 vViewNormal;
in float vLinearDepth;

layout(location = 0) out vec4 gColor;
layout(location = 1) out vec4 gNormalDepth;
layout(location = 2) out vec4 gEmissive;

${GLSL_SHARED_UNIFORMS}
uniform vec3 uCrystalCore;
uniform vec3 uCrystalDeep;
uniform vec3 uCrystalRim;
uniform float uBaseY;
uniform float uHeightScale;
uniform float uPulseOffset;

${GLSL_NOISE_AND_BAYER}
${GLSL_LIGHTING_HELPERS}

void main() {
  // Razor-crisp flat crystal prism facets!
  vec3 N = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)));
  vec3 viewDir = normalize(cameraPosition - vWorldPos);

  float hNorm = clamp((vLocalPos.y - uBaseY) / max(uHeightScale, 0.1), 0.0, 1.0);
  float ndv = clamp(abs(dot(N, viewDir)), 0.0, 1.0);
  float fres = pow(1.0 - ndv, 2.2);

  // Internal resonant energy pulse ascending through the quartz facets
  float wave = 0.5 + 0.5 * sin(hNorm * 6.0 - uTime * 1.6 + uPulseOffset);
  float facetShimmer = fbm2(vec2(vWorldPos.x + vWorldPos.z, vWorldPos.y) * 0.45 + vec2(0.0, -uTime * 0.18));

  // Translucent inner core glow strongest near lower-mid crystal heart & faceted edges (balanced so facets stay razor crisp!)
  float innerHeart = exp(-pow((hNorm - 0.18) * 3.1, 2.0)) * 0.62 + (1.0 - hNorm) * 0.26;
  float ndl = dot(N, normalize(uSunDir)) * 0.5 + 0.5;
  float facetBand = ditherStep(clamp(ndl * 0.72 + facetShimmer * 0.28, 0.0, 1.0), 4.0, gl_FragCoord.xy, uDitherStrength * 0.65);

  // Preserve crisp dark-cobalt crystal shadows contrasting with luminous ice-cyan facets
  vec3 col = mix(uCrystalDeep * 0.72, uCrystalCore, clamp(facetBand * 0.74 + innerHeart * 0.42, 0.0, 1.0));
  col = mix(col, uCrystalRim, clamp(fres * 0.76 + pow(innerHeart, 2.2) * 0.44 + wave * 0.09, 0.0, 1.0));

  // Specular ice glint on sharp facets
  vec3 H = normalize(normalize(uSunDir) + viewDir);
  float spec = step(0.88, pow(max(dot(N, H), 0.0), 22.0));
  col += uCrystalRim * spec * 0.55;

  vec3 emissive = mix(uCrystalDeep, uCrystalCore, 0.55 + 0.45 * innerHeart) * (0.22 + innerHeart * 0.46 + wave * 0.12);
  emissive += uCrystalRim * (fres * 0.32 + spec * 0.38);

  col = applyAtmosphericFog(col, vLinearDepth, vWorldPos);
  float fogFade = exp(-vLinearDepth * uFogDensity * 0.5);
  emissive *= clamp(fogFade, 0.25, 1.0);

  vec3 crispViewN = normalize(mat3(viewMatrix) * N);
  gColor = vec4(col, 1.0);
  gNormalDepth = vec4(crispViewN, vLinearDepth);
  gEmissive = vec4(emissive, 1.0);
}
`;

export function createCrystalMaterial(sharedUniforms, opts = {}) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: STANDARD_VERT,
    fragmentShader: CRYSTAL_FRAG,
    uniforms: {
      ...sharedUniforms,
      uCrystalCore: { value: new THREE.Color(opts.core ?? '#a6e6ff') },
      uCrystalDeep: { value: new THREE.Color(opts.deep ?? '#2c4fd6') },
      uCrystalRim: { value: new THREE.Color(opts.rim ?? '#eefbff') },
      uBaseY: { value: opts.baseY ?? 0.0 },
      uHeightScale: { value: opts.heightScale ?? 26.0 },
      uPulseOffset: { value: opts.pulseOffset ?? 0.0 },
      uSwayAmp: { value: 0.0 },
      uSwayFreq: { value: 1.0 },
    },
  });
}

/**
 * 3. Floating Concentric-Ringed Monolith Sphere Shader (Image 4 signature!)
 */
const ORB_FRAG = /* glsl */ `
precision highp float;

in vec3 vWorldPos;
in vec3 vLocalPos;
in vec3 vWorldNormal;
in vec3 vViewNormal;
in float vLinearDepth;

layout(location = 0) out vec4 gColor;
layout(location = 1) out vec4 gNormalDepth;
layout(location = 2) out vec4 gEmissive;

${GLSL_SHARED_UNIFORMS}
uniform vec3 uOrbBody;
uniform vec3 uOrbRing;
uniform vec3 uOrbRingAlt;
uniform float uRingCount;
uniform float uSeed;

${GLSL_NOISE_AND_BAYER}
${GLSL_LIGHTING_HELPERS}

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 viewDir = normalize(cameraPosition - vWorldPos);

  // Razor-crisp thin glowing concentric rings etched across the slate-cobalt monolith sphere (Image 4 elegance!)
  vec3 p = normalize(vLocalPos);
  float lat = acos(clamp(p.z, -1.0, 1.0)) / 3.14159265; // [0, 1] pole to pole
  float ringCoord = lat * uRingCount;
  float distRing = abs(fract(ringCoord - 0.5) - 0.5);
  float fw = max(fwidth(ringCoord), 0.015);
  float ringMask = 1.0 - smoothstep(0.024, 0.024 + fw * 1.15, distRing);

  // Orbiting specular sparks zipping gently along the concentric rings
  float azim = atan(p.y, p.x);
  float sparkWave = pow(max(0.0, sin(azim * 3.0 + floor(ringCoord) * 1.7 - uTime * 1.45 + uSeed)), 18.0);

  // Shaded slate-cobalt matte sphere body with lush 3D volume
  vec3 bodyCol = computeStylizedLight(
    uOrbBody * 1.12,
    uOrbBody * 0.30,
    N,
    vWorldPos,
    viewDir,
    4.0,
    0.22,
    uOrbRingAlt
  );

  // Color shifts from glowing coral-orange on lower/front rings to electric magenta on pole rings
  vec3 ringCol = mix(uOrbRingAlt, uOrbRing, smoothstep(0.15, 0.85, lat));
  ringCol = mix(ringCol, vec3(1.0, 0.96, 0.92), sparkWave * 0.88);

  vec3 col = mix(bodyCol, ringCol * (1.2 + sparkWave * 0.85), ringMask);
  vec3 emissive = ringCol * ringMask * (0.85 + sparkWave * 1.4);

  col = applyAtmosphericFog(col, vLinearDepth, vWorldPos);
  emissive *= clamp(exp(-vLinearDepth * uFogDensity * 0.55), 0.25, 1.0);

  vec3 crispViewN = normalize(mat3(viewMatrix) * N);
  gColor = vec4(col, 1.0);
  gNormalDepth = vec4(crispViewN, vLinearDepth);
  gEmissive = vec4(emissive, 1.0);
}
`;

export function createConcentricOrbMaterial(sharedUniforms, opts = {}) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: STANDARD_VERT,
    fragmentShader: ORB_FRAG,
    uniforms: {
      ...sharedUniforms,
      uOrbBody: { value: new THREE.Color('#2e3c5c') },
      uOrbRing: { value: new THREE.Color('#ff5638') },
      uOrbRingAlt: { value: new THREE.Color('#ff4ea3') },
      uRingCount: { value: opts.ringCount ?? 10.0 },
      uSeed: { value: opts.seed ?? 0.0 },
      uSwayAmp: { value: 0.0 },
      uSwayFreq: { value: 1.0 },
    },
  });
}

/**
 * 4. Pure Glowing Emissive Solid (hearth core, lantern orbs, beacons, levitating crystal core)
 */
const EMISSIVE_SOLID_FRAG = /* glsl */ `
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in float vLinearDepth;

layout(location = 0) out vec4 gColor;
layout(location = 1) out vec4 gNormalDepth;
layout(location = 2) out vec4 gEmissive;

uniform float uTime;
uniform vec3 uColor;
uniform float uIntensity;
uniform float uPulseSpeed;
uniform float uPulseAmt;

void main() {
  float pulse = 1.0 + sin(uTime * uPulseSpeed + vWorldPos.x * 0.5) * uPulseAmt;
  vec3 c = uColor * pulse;
  vec3 viewN = normalize(mat3(viewMatrix) * normalize(vWorldNormal));
  gColor = vec4(c, 1.0);
  gNormalDepth = vec4(viewN, vLinearDepth);
  gEmissive = vec4(c * uIntensity, 1.0);
}
`;

export function createEmissiveSolidMaterial(sharedUniforms, opts = {}) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: STANDARD_VERT,
    fragmentShader: EMISSIVE_SOLID_FRAG,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uColor: { value: new THREE.Color(opts.color ?? '#ffaa55') },
      uIntensity: { value: opts.intensity ?? 1.4 },
      uPulseSpeed: { value: opts.pulseSpeed ?? 3.5 },
      uPulseAmt: { value: opts.pulseAmt ?? 0.14 },
      uSwayAmp: { value: 0.0 },
      uSwayFreq: { value: 1.0 },
    },
  });
}

/**
 * 5. Overlay Shader: Translucent Fresnel Glass Bubble Dome (Images 3 & 5)
 * Rendered into overlayScene (single color output, transparent, depth-tested against opaque world!)
 */
const GLASS_VERT = /* glsl */ `
out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec3 vLocalPos;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vLocalPos = position;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const GLASS_FRAG = /* glsl */ `
precision highp float;
in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec3 vLocalPos;
out vec4 fragColor;

uniform vec3 uSunDir;
uniform vec3 uTint;
uniform float uTime;

${GLSL_NOISE_AND_BAYER}

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
  float fres = pow(1.0 - ndv, 2.2);

  // Crisp Chris-Foss / Moebius specular reflection circles on glass bubble!
  vec3 H = normalize(normalize(uSunDir) + V);
  float specBig = smoothstep(0.92, 0.96, pow(max(dot(N, H), 0.0), 14.0));
  vec3 altL = normalize(vec3(-0.6, 0.55, 0.5));
  float specDot = smoothstep(0.955, 0.975, pow(max(dot(N, normalize(altL + V)), 0.0), 32.0));

  // Faint starlight micro-speckle on canopy glass (Image 5!)
  float speck = step(0.985, hash12(floor(gl_FragCoord.xy * 0.8 + vec2(3.0, 7.0)))) * fres * 0.7;

  // Delicate ink-tinted outer silhouette rim
  float rimOutline = smoothstep(0.76, 0.94, 1.0 - ndv);

  vec3 glassCol = mix(uTint, vec3(0.95, 0.98, 1.0), clamp(fres * 0.75 + specBig + specDot, 0.0, 1.0));
  glassCol += vec3(1.0, 0.96, 0.88) * (specBig * 0.85 + specDot * 0.95 + speck);
  glassCol = mix(glassCol, vec3(0.86, 0.93, 1.0), rimOutline * 0.55);

  float alpha = clamp(0.14 + fres * 0.58 + specBig * 0.65 + specDot * 0.75 + rimOutline * 0.28, 0.0, 0.92);
  fragColor = vec4(glassCol, alpha);
}
`;

export function createGlassBubbleMaterial(sharedUniforms, tint = '#88b4e8') {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: GLASS_VERT,
    fragmentShader: GLASS_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    uniforms: {
      uSunDir: sharedUniforms.uSunDir,
      uTime: sharedUniforms.uTime,
      uTint: { value: new THREE.Color(tint) },
    },
  });
}

/**
 * 6. Overlay Shader: Stylized Cel-Stepped Dancing Hearth Flame Tongues (Image 7)
 */
const FLAME_VERT = /* glsl */ `
out vec2 vUv;
out float vHeight;
uniform float uTime;
uniform float uSeed;

void main() {
  vUv = uv;
  vHeight = clamp(position.y / 1.45, 0.0, 1.0);
  vec3 pos = position;
  float curl = sin(uTime * 9.5 + pos.y * 4.5 + uSeed) * 0.14 * vHeight;
  float curlZ = cos(uTime * 7.8 + pos.y * 3.8 + uSeed * 1.7) * 0.12 * vHeight;
  pos.x += curl;
  pos.z += curlZ;
  pos.y *= (0.9 + 0.16 * sin(uTime * 12.0 + uSeed));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

const FLAME_FRAG = /* glsl */ `
precision highp float;
in vec2 vUv;
in float vHeight;
out vec4 fragColor;

uniform float uTime;

void main() {
  // Crisp stepped pixel-art fire ramp: white-gold core -> amber -> vermilion tip
  vec3 cCore = vec3(1.25, 1.15, 0.85);
  vec3 cMid = vec3(1.15, 0.62, 0.14);
  vec3 cTip = vec3(0.95, 0.24, 0.08);
  vec3 col = vHeight < 0.34 ? cCore : (vHeight < 0.72 ? cMid : cTip);
  float alpha = smoothstep(1.0, 0.75, vHeight) * 0.94;
  fragColor = vec4(col, alpha);
}
`;

export function createFlameMaterial(sharedUniforms, seed = 0) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: FLAME_VERT,
    fragmentShader: FLAME_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uSeed: { value: seed },
    },
  });
}

/**
 * 7. Overlay Shader: Crisp Square Pixel-Art Particles (embers, rose petals, crystal sparks, vapor dots)
 */
const PARTICLE_VERT = /* glsl */ `
attribute float aSize;
attribute float aPhase;
attribute vec3 aColor;

out vec3 vColor;
out float vAlpha;

uniform float uTime;
uniform float uPixelRatio;

void main() {
  vColor = aColor;
  float twinkle = 0.65 + 0.35 * sin(uTime * 4.2 + aPhase * 12.0);
  vAlpha = twinkle;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPos;
  // Delicate 1-2px crisp pixel-art sparkles in the low-res pixel buffer (never chunky blocks!)
  gl_PointSize = clamp(aSize * (24.0 / max(-mvPos.z, 1.0)), 1.0, 2.2);
}
`;

const PARTICLE_FRAG = /* glsl */ `
precision highp float;
in vec3 vColor;
in float vAlpha;
out vec4 fragColor;

void main() {
  // Sharp square/diamond pixel sprite (zero blurry circular soft blobs!)
  vec2 c = abs(gl_PointCoord - 0.5);
  if (max(c.x, c.y) > 0.48) discard;
  fragColor = vec4(vColor, vAlpha * 0.92);
}
`;

export function createPixelParticleMaterial(sharedUniforms) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: PARTICLE_VERT,
    fragmentShader: PARTICLE_FRAG,
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uPixelRatio: { value: 1.0 },
    },
  });
}
