import * as THREE from 'three';
import { GLSL_NOISE_AND_BAYER } from './common.js';

const SKY_VERT = /* glsl */ `
out vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPos;
}
`;

const SKY_FRAG = /* glsl */ `
precision highp float;
in vec3 vDir;

layout(location = 0) out vec4 gColor;
layout(location = 1) out vec4 gNormalDepth;
layout(location = 2) out vec4 gEmissive;

uniform float uTime;
uniform vec3 uSkyZenith;
uniform vec3 uSkyMid;
uniform vec3 uSkyHorizon;
uniform vec3 uSkyGlowBand;
uniform vec3 uSunColor;
uniform vec3 uSunDir;
uniform float uStarStrength;
uniform vec3 uCloudLight;
uniform vec3 uCloudDark;
uniform vec3 uLaserColor;
uniform float uLaserStrength;
uniform float uDitherStrength;

${GLSL_NOISE_AND_BAYER}

void main() {
  vec3 dir = normalize(vDir);
  float elev = clamp(dir.y, -0.25, 1.0);
  float ePos = max(elev, 0.0);

  // Ordered Bayer offset for vintage print gradient dithering
  float b = (bayer4(gl_FragCoord.xy) - 0.5) * uDitherStrength;

  // Dramatic retro-futurist horizon fire band bleeding into deep cosmic zenith
  float tLow = smoothstep(-0.02, 0.16, elev);
  float tMid = smoothstep(0.08, 0.56, elev);
  vec3 sky = mix(uSkyGlowBand, uSkyHorizon, smoothstep(-0.04, 0.045, elev));
  sky = mix(sky, uSkyMid, clamp(ditherStep(tLow, 10.0, gl_FragCoord.xy, uDitherStrength * 0.7), 0.0, 1.0));
  sky = mix(sky, uSkyZenith, clamp(ditherStep(tMid, 12.0, gl_FragCoord.xy, uDitherStrength * 0.8), 0.0, 1.0));

  // Sizzling low horizon glow band (homage to retro-futurist dusk horizon)
  float horizonBand = exp(-pow(abs(elev - 0.015) * 14.0, 1.6));
  sky += uSkyGlowBand * horizonBand * 0.42;

  vec3 emissive = uSkyGlowBand * horizonBand * 0.34;

  // Crisp pixel-art starfield & diagonal Milky Way stipple dust
  if (uStarStrength > 0.01 && elev > 0.02) {
    float starMask = smoothstep(0.04, 0.32, elev) * uStarStrength;

    // Project direction onto dual spherical grid cells for sharp 1px stars
    vec2 skyUv = vec2(atan(dir.x, -dir.z) * 1.6, asin(clamp(dir.y, -1.0, 1.0)) * 3.2);
    vec2 cell1 = floor(skyUv * 42.0);
    vec2 local1 = fract(skyUv * 42.0) - 0.5;
    float r1 = hash12(cell1);
    if (r1 > 0.968) {
      float dist = length(local1);
      float twinkle = 0.72 + 0.28 * sin(uTime * (2.2 + r1 * 4.0) + r1 * 80.0);
      float starDot = smoothstep(0.28, 0.05, dist) * twinkle * starMask;
      vec3 starTint = mix(vec3(0.84, 0.92, 1.0), vec3(1.0, 0.88, 0.72), fract(r1 * 43.1));
      sky += starTint * starDot * 1.15;
      emissive += starTint * starDot * 0.55;
    }

    // Secondary finer stipple stars (Moebius dense ink-speckled night)
    vec2 cell2 = floor(skyUv * 92.0 + vec2(17.3, 9.1));
    float r2 = hash12(cell2);
    if (r2 > 0.978) {
      float fineStar = starMask * (0.45 + 0.55 * fract(r2 * 19.7));
      sky += vec3(0.76, 0.84, 1.0) * fineStar * 0.65;
    }

    // Sweeping diagonal Milky Way nebula dust ribbon
    float bandCoord = dir.x * 0.65 + dir.y * 0.55 + dir.z * 0.35;
    float milkyBand = exp(-pow((bandCoord - 0.12) * 3.8, 2.0));
    float dust = fbm2(skyUv * 3.4 + vec2(1.2, -0.7));
    float nebulaStipple = step(0.46, dust * milkyBand + b * 0.24) * starMask * milkyBand;
    vec3 nebulaTint = mix(vec3(0.32, 0.44, 0.78), vec3(0.95, 0.72, 0.45), smoothstep(0.45, 0.8, dust));
    sky += nebulaTint * nebulaStipple * 0.26;

    // Periodic quiet shooting star streak gliding across upper right cosmos
    float meteorCycle = fract(uTime * 0.11);
    if (meteorCycle < 0.16 && dir.z < -0.1) {
      float mT = meteorCycle / 0.16;
      vec2 mHead = vec2(0.58 - mT * 0.36, 0.48 - mT * 0.18);
      vec2 mDir = normalize(vec2(-0.36, -0.18));
      vec2 pSky = vec2(dir.x, dir.y);
      vec2 rel = pSky - mHead;
      float along = dot(rel, -mDir);
      float perp = abs(dot(rel, vec2(-mDir.y, mDir.x)));
      if (along > 0.0 && along < 0.14) {
        float streak = (1.0 - smoothstep(0.0, 0.0028, perp)) * (1.0 - along / 0.14) * sin(mT * 3.14159) * starMask;
        sky += vec3(0.95, 0.98, 1.0) * streak * 1.4;
        emissive += vec3(0.75, 0.92, 1.0) * streak * 1.1;
      }
    }
  }

  // Stylized painted clouds drifting gently across the mid-sky
  if (elev > 0.03) {
    vec2 cloudP = dir.xz / (elev + 0.24) * 1.45 + vec2(uTime * 0.012, -uTime * 0.004);
    float c1 = fbm2(cloudP * 1.25);
    float c2 = fbm2(cloudP * 2.6 - vec2(uTime * 0.008, 0.0));
    float cloudDensity = (c1 * 0.72 + c2 * 0.28) * smoothstep(0.03, 0.2, elev) * (1.0 - smoothstep(0.42, 0.78, elev));
    float cloudMask = smoothstep(0.43, 0.56, cloudDensity + b * 0.09);

    if (cloudMask > 0.01) {
      // Sunlit upper rim vs cel-stepped dark belly (McCall / Moebius sky feel)
      float sunSide = fbm2(cloudP * 1.25 + uSunDir.xz * 0.28);
      float lit = clamp((c1 - sunSide) * 2.8 + 0.52 + dot(dir, uSunDir) * 0.35, 0.0, 1.0);
      float litBand = ditherStep(lit, 3.0, gl_FragCoord.xy, uDitherStrength * 0.75);
      vec3 cloudCol = mix(uCloudDark, uCloudLight, litBand);
      sky = mix(sky, cloudCol, cloudMask * 0.86);
    }
  }

  // Moebius luminous pale Moon / Solstice Sun disc + radiating sunburst shafts
  vec3 sunDir = normalize(uSunDir);
  float sunCos = dot(dir, sunDir);
  float sunAngle = acos(clamp(sunCos, -1.0, 1.0));

  // Soft outer corona + subtle McCall radial light rays
  float corona = exp(-sunAngle * 5.2) * 0.48 + exp(-sunAngle * 16.0) * 0.55;
  vec3 tangentU = normalize(cross(vec3(0.0, 1.0, 0.0), sunDir));
  vec3 tangentV = cross(sunDir, tangentU);
  float rayAngle = atan(dot(dir, tangentV), dot(dir, tangentU));
  float rays = pow(0.5 + 0.5 * sin(rayAngle * 14.0 + uTime * 0.15), 4.0) * exp(-sunAngle * 3.8);
  float rayBoost = (1.0 - uStarStrength * 0.55);
  sky += uSunColor * (corona * 0.55 + rays * 0.22 * rayBoost);
  emissive += uSunColor * (corona * 0.45 + rays * 0.24 * rayBoost);

  // Crisp celestial disc
  float discRadius = 0.056;
  float disc = 1.0 - smoothstep(discRadius - 0.0025, discRadius + 0.002, sunAngle);
  if (disc > 0.01) {
    vec2 discUv = vec2(dot(dir, tangentU), dot(dir, tangentV)) / discRadius;
    float crater = fbm2(discUv * 3.8 + vec2(2.1, 4.7));
    float mare = ditherStep(crater, 3.0, gl_FragCoord.xy, 0.45);
    vec3 discCol = mix(uSunColor * 0.86, vec3(1.0, 0.99, 0.96), 0.35 + 0.65 * mare);
    sky = mix(sky, discCol, disc);
    emissive = mix(emissive, uSunColor * 1.15, disc);
  }

  // Piercing electric diagonal sky-beam (homage to retro-futurist synth horizon beam)
  if (uLaserStrength > 0.02 && dir.z < 0.2) {
    // Sweeps gently upward from left-mid horizon toward upper-right cosmos
    float beamLine = dir.y - (0.21 + dir.x * 0.235);
    float distBeam = abs(beamLine);
    float core = exp(-distBeam * 340.0);
    float halo = exp(-distBeam * 38.0) * 0.32;
    float pulse = 0.86 + 0.14 * sin(dir.x * 9.0 - uTime * 2.4);
    float beamFade = smoothstep(-0.85, -0.25, dir.x) * smoothstep(0.05, -0.35, dir.z);
    vec3 beamRgb = mix(uLaserColor, vec3(0.88, 0.97, 1.0), core) * (core * 1.45 + halo) * uLaserStrength * pulse * beamFade;
    sky += beamRgb;
    emissive += beamRgb * 1.1;
  }

  gColor = vec4(sky, 1.0);
  // Write sentinel depth 999.0 so Ligne-Claire outline pass identifies sky cleanly
  gNormalDepth = vec4(0.0, 0.0, 1.0, 999.0);
  gEmissive = vec4(emissive, 1.0);
}
`;

export function createSkyMaterial(sharedUniforms) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uSunDir: sharedUniforms.uSunDir,
      uDitherStrength: sharedUniforms.uDitherStrength,
      uSkyZenith: { value: new THREE.Color('#0b1026') },
      uSkyMid: { value: new THREE.Color('#243366') },
      uSkyHorizon: { value: new THREE.Color('#f56e28') },
      uSkyGlowBand: { value: new THREE.Color('#ffaf42') },
      uSunColor: { value: new THREE.Color('#d8f0ff') },
      uStarStrength: { value: 1.0 },
      uCloudLight: { value: new THREE.Color('#c8b6d6') },
      uCloudDark: { value: new THREE.Color('#2a2852') },
      uLaserColor: { value: new THREE.Color('#2e96ff') },
      uLaserStrength: { value: 1.0 },
    },
  });
}
