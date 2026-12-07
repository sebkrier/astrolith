import * as THREE from 'three';
import {
  GLSL_NOISE_AND_BAYER,
  GLSL_SHARED_UNIFORMS,
  GLSL_LIGHTING_HELPERS,
} from './common.js';

const TERRAIN_VERT = /* glsl */ `
out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec3 vViewNormal;
out float vLinearDepth;
out vec3 vZoneWeights; // x: sanctuary plateau, y: obsidian crag, z: stone path/terrace

attribute vec3 aZone;

void main() {
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vec4 mvPos = viewMatrix * worldPos;
  vWorldPos = worldPos.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vViewNormal = normalize(normalMatrix * normal);
  vLinearDepth = -mvPos.z;
  vZoneWeights = aZone;
  gl_Position = projectionMatrix * mvPos;
}
`;

const TERRAIN_FRAG = /* glsl */ `
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec3 vViewNormal;
in float vLinearDepth;
in vec3 vZoneWeights;

layout(location = 0) out vec4 gColor;
layout(location = 1) out vec4 gNormalDepth;
layout(location = 2) out vec4 gEmissive;

${GLSL_SHARED_UNIFORMS}
uniform vec3 uTerrainBase;
uniform vec3 uTerrainShadow;
uniform vec3 uContourColor;
uniform vec3 uContourPulse;
uniform vec3 uSanctuaryGround;
uniform vec3 uSanctuaryGrass;
uniform vec3 uCrystalCore;
uniform vec3 uCitadelPos;
uniform vec4 uOrbShadows[6];

${GLSL_NOISE_AND_BAYER}
${GLSL_LIGHTING_HELPERS}

void main() {
  // Use crisp flat-faceted geometric normal blended gently with vertex normal for low-poly elegance
  vec3 flatWorldN = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)));
  vec3 N = normalize(mix(vWorldNormal, flatWorldN, 0.65));
  vec3 viewDir = normalize(cameraPosition - vWorldPos);

  float sanctuaryMask = clamp(vZoneWeights.x, 0.0, 1.0);
  float cragMask = clamp(vZoneWeights.y, 0.0, 1.0);
  float pathMask = clamp(vZoneWeights.z, 0.0, 1.0);

  // Steep slope detects sandstone cliff rock vs flat meadow/pavers
  float slope = 1.0 - clamp(N.y, 0.0, 1.0);
  float cliffRock = smoothstep(0.20, 0.42, slope);

  // Base contour sea material
  vec3 albedo = uTerrainBase;
  vec3 shadowBase = uTerrainShadow;

  // Sanctuary zone: warm sunlit sandstone cliff/pavers + stippled Moebius meadow grass
  if (sanctuaryMask > 0.01) {
    // Hand-inked sandstone flagstone pattern near courtyard & overlook path
    vec2 tileUv = vWorldPos.xz * 0.95;
    float row = floor(tileUv.y);
    vec2 paverCell = vec2(tileUv.x + mod(row, 2.0) * 0.48, tileUv.y);
    vec2 paverF = fract(paverCell);
    float mortar = step(0.92, paverF.x) + step(0.91, paverF.y);
    float tileTone = 0.92 + 0.14 * hash12(floor(paverCell));
    vec3 stoneCol = uSanctuaryGround * tileTone * (1.0 - clamp(mortar, 0.0, 1.0) * 0.24);

    // Moebius stippled lavender-sage meadow grass with tiny crisp ink grass-tuft dashes & wildflower specks
    vec2 tuftCell = floor(vWorldPos.xz * 2.2);
    vec2 tuftLocal = fract(vWorldPos.xz * 2.2) - 0.5;
    float tuftRand = hash12(tuftCell);
    float tuftDash = step(0.42, tuftRand)
      * (1.0 - smoothstep(0.05, 0.11, abs(tuftLocal.y)))
      * (1.0 - smoothstep(0.16, 0.28, abs(tuftLocal.x)));
    vec3 meadowCol = uSanctuaryGrass * (0.92 + 0.16 * valueNoise2D(vWorldPos.xz * 0.55));
    meadowCol = mix(meadowCol, uTerrainShadow * 0.68, tuftDash * 0.48);

    // Subtle Robert McCall / Moebius meadow wildflower pixel specks
    vec2 flwCell = floor(vWorldPos.xz * 3.1 + vec2(4.7, 9.2));
    vec2 flwLocal = fract(vWorldPos.xz * 3.1 + vec2(4.7, 9.2)) - 0.5;
    float flwRand = hash12(flwCell);
    if (flwRand > 0.905 && length(flwLocal) < 0.24) {
      vec3 flwCol = flwRand > 0.96 ? vec3(1.0, 0.92, 0.65) : (flwRand > 0.935 ? vec3(1.0, 0.58, 0.68) : vec3(0.95, 0.94, 0.98));
      meadowCol = mix(meadowCol, flwCol, 0.85);
    }

    // Cliff strata bands on sandstone escarpment
    float strata = sin(vWorldPos.y * 3.8 + valueNoise2D(vWorldPos.xz * 0.4) * 2.0) * 0.5 + 0.5;
    vec3 cliffCol = mix(uSanctuaryGround * 0.76, uSanctuaryGround * 1.05, ditherStep(strata, 3.0, gl_FragCoord.xy, 0.4));

    vec3 sancCol = mix(meadowCol, stoneCol, clamp(pathMask, 0.0, 1.0));
    sancCol = mix(sancCol, cliffCol, cliffRock);

    albedo = mix(albedo, sancCol, sanctuaryMask);
    shadowBase = mix(shadowBase, uTerrainShadow * 0.95 + vec3(0.06, 0.02, 0.05), sanctuaryMask);
  }

  // Obsidian crag beneath the Crystal Citadel
  if (cragMask > 0.01) {
    float cragNoise = valueNoise2D(vWorldPos.xz * 0.65);
    vec3 basalt = mix(vec3(0.08, 0.09, 0.18), vec3(0.18, 0.20, 0.34), cragNoise);
    albedo = mix(albedo, basalt, cragMask);
    shadowBase = mix(shadowBase, vec3(0.04, 0.05, 0.12), cragMask);
  }

  // Compute stylized cel + hearth firelight + shadow hue-shifting
  vec3 col = computeStylizedLight(
    albedo,
    shadowBase,
    N,
    vWorldPos,
    viewDir,
    4.0,
    0.12,
    uKeyLightColor
  );

  // Shimmering ice-blue bounce light cast from the colossal Crystal Citadel onto its crag & nearby dunes
  float distCitadel = length(vWorldPos.xz - uCitadelPos.xz);
  float crystalGlow = exp(-distCitadel * 0.048) * (0.35 + 0.65 * clamp(N.y + 0.35, 0.0, 1.0));
  float crystalBand = ditherStep(crystalGlow, 4.0, gl_FragCoord.xy, uDitherStrength * 0.7);
  col += uCrystalCore * crystalBand * (0.35 + 0.55 * cragMask);

  // Grounded elliptical cast shadows from the 6 hovering concentric spheres!
  // Inside a sphere's shadow, contour lines shift toward burning vermilion-orange (signature Image 4 magic!)
  float orbShadow = 0.0;
  for (int i = 0; i < 6; i++) {
    vec4 s = uOrbShadows[i];
    if (s.w > 0.1) {
      vec2 delta = (vWorldPos.xz - s.xz) + vec2(0.8, 0.5) * max(s.y - vWorldPos.y, 0.0) * 0.14;
      float r = length(delta * vec2(0.88, 1.12)) / (s.w * 1.18);
      float sh = 1.0 - smoothstep(0.76, 1.06, r);
      orbShadow = max(orbShadow, sh);
    }
  }
  col = mix(col, uTerrainShadow * 0.42, orbShadow * 0.78);

  // Luminous Topographic Elevation Contour Lines across the rolling basin (Image 4 homage!)
  vec3 emissive = vec3(0.0);
  float contourZone = (1.0 - smoothstep(0.22, 0.72, sanctuaryMask)) * (1.0 - smoothstep(0.35, 0.85, cragMask));
  if (contourZone > 0.01) {
    float contourFreq = 0.86;
    float elevCoord = vWorldPos.y * contourFreq;
    float lineDist = abs(fract(elevCoord - 0.5) - 0.5);
    float fw = max(fwidth(elevCoord), 0.011);
    // Razor-sharp 1px contour ribbon leaving lush breathing space between topographic loops
    float distAtten = 1.0 - smoothstep(68.0, 155.0, vLinearDepth);
    float slopeAtten = 1.0 - smoothstep(0.55, 0.85, slope);
    float contourLine = (1.0 - smoothstep(fw * 0.42, fw * 1.12, lineDist)) * contourZone * distAtten * (0.35 + 0.65 * slopeAtten);

    // Traveling luminous sparkling star-nodes perched along the contour lines!
    float waveA = sin(vWorldPos.x * 0.52 + vWorldPos.z * 0.40 - uTime * 1.05);
    float waveB = cos(vWorldPos.x * 0.36 - vWorldPos.z * 0.58 + uTime * 0.78);
    float beadPattern = pow(max(0.0, waveA * waveB), 5.0);
    float fineBead = pow(max(0.0, sin(vWorldPos.x * 1.85 + vWorldPos.z * 1.35 - uTime * 1.4)), 14.0);
    float sparkle = clamp(beadPattern * 1.8 + fineBead * 1.05, 0.0, 1.0);

    // Shift shadowed contours to molten vermilion-orange just like vintage synth-topography art!
    vec3 lineRgb = mix(uContourColor, vec3(1.0, 0.28, 0.06), orbShadow * 0.9);
    vec3 finalLine = mix(lineRgb, uContourPulse, sparkle * 0.9);

    col = mix(col, finalLine * (1.05 + sparkle * 0.75), contourLine * 0.9);
    emissive += finalLine * contourLine * (0.58 + sparkle * 1.3);
  }

  // Subtle crystalline vein shimmer on the dark obsidian crag near base of spires
  if (cragMask > 0.2) {
    float vein = pow(1.0 - abs(sin(vWorldPos.x * 0.9 + vWorldPos.z * 0.7 + vWorldPos.y * 0.8)), 16.0);
    float veinMask = vein * cragMask * smoothstep(2.0, 8.5, vWorldPos.y);
    col += uCrystalCore * veinMask * 0.35;
    emissive += uCrystalCore * veinMask * 0.45;
  }

  col = applyAtmosphericFog(col, vLinearDepth, vWorldPos);

  // Fade emissive slightly in deep atmospheric fog so horizon integrates softly
  float fogFade = exp(-vLinearDepth * uFogDensity * 0.72);
  emissive *= clamp(fogFade, 0.15, 1.0);

  // Output flat-accented view normal for crisp low-poly ligne-claire creases
  vec3 viewN = normalize(mix(vViewNormal, normalize(cross(dFdx(-vec3(vWorldPos)), dFdy(-vec3(vWorldPos)))), 0.0));
  // Better: compute crisp view-space normal directly from world N using viewMatrix
  vec3 crispViewN = normalize(mat3(viewMatrix) * N);

  gColor = vec4(col, 1.0);
  gNormalDepth = vec4(crispViewN, vLinearDepth);
  gEmissive = vec4(emissive, 1.0);
}
`;

export function createTerrainMaterial(sharedUniforms, orbShadowsArray) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: TERRAIN_VERT,
    fragmentShader: TERRAIN_FRAG,
    uniforms: {
      ...sharedUniforms,
      uTerrainBase: { value: new THREE.Color('#485878') },
      uTerrainShadow: { value: new THREE.Color('#1c2440') },
      uContourColor: { value: new THREE.Color('#ff4d9e') },
      uContourPulse: { value: new THREE.Color('#ffd8f0') },
      uSanctuaryGround: { value: new THREE.Color('#b88964') },
      uSanctuaryGrass: { value: new THREE.Color('#5e698f') },
      uCrystalCore: { value: new THREE.Color('#a6e6ff') },
      uCitadelPos: { value: new THREE.Vector3(6, 10, -42) },
      uOrbShadows: { value: orbShadowsArray },
    },
  });
}
