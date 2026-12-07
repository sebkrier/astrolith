/**
 * Shared GLSL3 helper snippets for Astrolith's pixel-art & ligne-claire shaders.
 * Every opaque material outputs to 3 WebGL2 MRT attachments:
 *   location 0: gColor       (RGB shaded color, A=1)
 *   location 1: gNormalDepth (XYZ view-space normal, W=linear view depth)
 *   location 2: gEmissive    (RGB selective glow/halation energy, A=1)
 */

export const GLSL_NOISE_AND_BAYER = /* glsl */ `
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}

float valueNoise2D(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash12(i + vec2(0.0, 0.0)), hash12(i + vec2(1.0, 0.0)), u.x),
    mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm2(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * valueNoise2D(p);
    p = rot * p * 2.03 + vec2(13.7, 7.1);
    a *= 0.5;
  }
  return v;
}

// 4x4 Ordered Bayer Matrix normalized to [0, 1]
float bayer4(vec2 fragCoord) {
  int x = int(mod(floor(fragCoord.x), 4.0));
  int y = int(mod(floor(fragCoord.y), 4.0));
  int idx = y * 4 + x;
  const float m[16] = float[16](
     0.0,  8.0,  2.0, 10.0,
    12.0,  4.0, 14.0,  6.0,
     3.0, 11.0,  1.0,  9.0,
    15.0,  7.0, 13.0,  5.0
  );
  return (m[idx] + 0.5) / 16.0;
}

// Dithered stepped band helper for crisp pixel-art shading ramps
float ditherStep(float v, float steps, vec2 fragCoord, float ditherAmt) {
  float b = (bayer4(fragCoord) - 0.5) * ditherAmt;
  return clamp(floor(v * steps + 0.5 + b) / steps, 0.0, 1.0);
}
`;

export const GLSL_SHARED_UNIFORMS = /* glsl */ `
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uKeyLightColor;
uniform vec3 uShadowTint;
uniform vec3 uBounceColor;
uniform vec3 uFogColor;
uniform vec3 uFogHorizon;
uniform float uFogDensity;
uniform vec3 uFirePos;
uniform vec3 uFireColor;
uniform float uFireIntensity;
uniform float uDitherStrength;
`;

export const GLSL_LIGHTING_HELPERS = /* glsl */ `
// Directional + warm hearth + cool shadow hue-shifting + atmospheric perspective
vec3 computeStylizedLight(
  vec3 albedo,
  vec3 shadowBase,
  vec3 worldNormal,
  vec3 worldPos,
  vec3 viewDir,
  float steps,
  float rimStrength,
  vec3 rimColor
) {
  vec3 N = normalize(worldNormal);
  vec3 L = normalize(uSunDir);
  float ndl = dot(N, L) * 0.5 + 0.5;
  float cel = ditherStep(ndl, steps, gl_FragCoord.xy, uDitherStrength * 0.85);

  // Hue-shifted shadow to lit transition (never muddy grey!)
  vec3 shadowCol = mix(albedo * 0.36, shadowBase, 0.55) * mix(vec3(1.0), uShadowTint * 1.9, 0.65);
  vec3 litCol = albedo * mix(vec3(1.0), uKeyLightColor, 0.58);

  // Subtle upward sky / downward warm bounce fill
  float hemi = N.y * 0.5 + 0.5;
  vec3 col = mix(shadowCol, litCol, cel);
  col += (1.0 - hemi) * uBounceColor * albedo * 0.16;

  // Dynamic warm hearth firelight (radiates across foreground sandstone & sanctuary)
  vec3 toFire = uFirePos - worldPos;
  float fireDist = length(toFire);
  float flicker = 0.88 + 0.12 * sin(uTime * 11.3) * cos(uTime * 6.7 + 0.9);
  float fireAtten = 1.0 / (1.0 + 0.042 * fireDist * fireDist);
  float fireNdl = max(dot(N, normalize(toFire)), 0.0) * 0.8 + 0.2;
  float fireBand = ditherStep(clamp(fireAtten * fireNdl * uFireIntensity * 1.45, 0.0, 1.0), 4.0, gl_FragCoord.xy, uDitherStrength * 0.7);
  col += albedo * uFireColor * fireBand * flicker * 1.25;

  // Crisp Fresnel rim light for painterly separation
  float fres = pow(1.0 - max(dot(N, viewDir), 0.0), 3.0);
  float rimMask = step(0.42, fres * (0.4 + 0.6 * cel));
  col += rimColor * rimMask * rimStrength;

  return col;
}

vec3 applyAtmosphericFog(vec3 color, float linearDepth, vec3 worldPos) {
  vec3 viewVec = normalize(worldPos - cameraPosition);
  float horizonMask = pow(1.0 - clamp(abs(viewVec.y) * 2.1, 0.0, 1.0), 2.2);
  float sunAlign = pow(max(dot(viewVec, normalize(uSunDir)), 0.0), 3.0);
  vec3 fogTint = mix(uFogColor, uFogHorizon, clamp(horizonMask * 0.75 + sunAlign * 0.4, 0.0, 1.0));
  float fogAmt = 1.0 - exp(-pow(linearDepth * uFogDensity, 1.38));
  fogAmt = clamp(fogAmt, 0.0, 0.92);
  // Subtle Bayer dither on deep fog gradient for vintage print banding
  float fogDithered = ditherStep(fogAmt, 14.0, gl_FragCoord.xy, uDitherStrength * 0.55);
  return mix(color, fogTint, fogDithered);
}
`;
