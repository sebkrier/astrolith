import * as THREE from 'three';
import { GLSL_NOISE_AND_BAYER } from './common.js';

const FULLSCREEN_VERT = /* glsl */ `
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

// Separable soft analog halation blur for selective emissive buffer
const BLUR_FRAG = /* glsl */ `
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D tInput;
uniform vec2 uTexelSize;
uniform vec2 uDirection;

void main() {
  vec3 sum = texture(tInput, vUv).rgb * 0.227027;
  vec2 off1 = uDirection * uTexelSize * 1.384615;
  vec2 off2 = uDirection * uTexelSize * 3.230769;
  vec2 off3 = uDirection * uTexelSize * 5.2;
  sum += (texture(tInput, vUv + off1).rgb + texture(tInput, vUv - off1).rgb) * 0.296216;
  sum += (texture(tInput, vUv + off2).rgb + texture(tInput, vUv - off2).rgb) * 0.095;
  sum += (texture(tInput, vUv + off3).rgb + texture(tInput, vUv - off3).rgb) * 0.032;
  fragColor = vec4(sum, 1.0);
}
`;

// Main Pixel-Art Ligne-Claire Compositor:
// - 1px pixel-grid depth & normal ink outlines (Moebius / bande dessinée crispness)
// - Subtle sunlit convex edge highlight
// - Ordered Bayer halftone dithering + curated gentle chromatic quantization
// - Selective analog halation bloom overlay
// - Vintage pulp paper micro-stipple & restrained frame vignette
const COMPOSITE_FRAG = /* glsl */ `
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D tColor;
uniform sampler2D tNormalDepth;
uniform sampler2D tEmissive;
uniform sampler2D tBloom;
uniform sampler2D tOverlay;

uniform vec2 uLowRes;
uniform vec2 uScreenRes;
uniform float uTime;
uniform vec3 uInkColor;
uniform vec3 uInkFarColor;
uniform float uInkEnabled;
uniform float uDitherStrength;
uniform float uBloomStrength;
uniform float uGrainStrength;

${GLSL_NOISE_AND_BAYER}

void main() {
  // Snap UV strictly to the low-res pixel art grid for razor-sharp pixels
  vec2 pixelCoord = floor(vUv * uLowRes);
  vec2 snappedUv = (pixelCoord + 0.5) / uLowRes;
  vec2 texel = 1.0 / uLowRes;

  vec3 col = texture(tColor, snappedUv).rgb;
  vec4 ndC = texture(tNormalDepth, snappedUv);
  vec3 nC = ndC.xyz;
  float dC = ndC.w;

  // Sample 4 cardinal neighbors on the exact pixel-art grid
  vec4 ndU = texture(tNormalDepth, snappedUv + vec2(0.0, texel.y));
  vec4 ndD = texture(tNormalDepth, snappedUv - vec2(0.0, texel.y));
  vec4 ndL = texture(tNormalDepth, snappedUv - vec2(texel.x, 0.0));
  vec4 ndR = texture(tNormalDepth, snappedUv + vec2(texel.x, 0.0));

  // Sky writes depth >= 900.0; avoid drawing ink *onto* sky pixels except silhouette edge
  float isSky = step(800.0, dC);

  // Relative depth discontinuity -> crisp silhouette ink outline
  float relThresh = 0.048;
  float depthEdge = 0.0;
  // Draw outline on the closer foreground pixel or silhouette boundary
  float diffU = (ndU.w - dC) / max(dC, 1.0);
  float diffD = (ndD.w - dC) / max(dC, 1.0);
  float diffL = (ndL.w - dC) / max(dC, 1.0);
  float diffR = (ndR.w - dC) / max(dC, 1.0);

  float maxDepthJump = max(max(diffU, diffD), max(diffL, diffR));
  depthEdge = smoothstep(relThresh, relThresh * 2.4, maxDepthJump) * (1.0 - isSky);

  // Normal crease discontinuity -> architectural & faceted ligne-claire inner ink
  // Only ink when neighbor is not significantly behind (avoids double-thick edges)
  float nDotU = dot(nC, ndU.xyz);
  float nDotD = dot(nC, ndD.xyz);
  float nDotL = dot(nC, ndL.xyz);
  float nDotR = dot(nC, ndR.xyz);
  float minDot = min(min(nDotU, nDotD), min(nDotL, nDotR));

  // Convex sunlit highlight vs concave crease ink
  float normalDiff = 1.0 - minDot;
  // Suppress noisy terrain normals at long distance
  float distFade = 1.0 - smoothstep(18.0, 125.0, dC);
  float creaseInk = smoothstep(0.42, 0.78, normalDiff) * distFade * (1.0 - isSky) * 0.62;

  // Delicate convex bevel glint on top-left lit edges (pixel-art craft!)
  float topEdge = smoothstep(0.32, 0.65, 1.0 - nDotU) * step(ndU.w, dC + 1.5);
  float bevelHighlight = topEdge * (1.0 - depthEdge) * distFade * (1.0 - isSky) * 0.14;

  // Distance-attenuated ink tint (crisp dark indigo nearby, atmospheric hue far away)
  float inkDistT = smoothstep(14.0, 130.0, dC);
  vec3 inkTint = mix(uInkColor, uInkFarColor, inkDistT * 0.82);

  float totalInk = clamp(max(depthEdge * mix(0.88, 0.36, inkDistT), creaseInk), 0.0, 0.92);

  // Suppress outlines on very bright emissive elements so glowing neon/fire stays luminous
  vec3 rawEmissive = texture(tEmissive, snappedUv).rgb;
  float emissiveLuma = dot(rawEmissive, vec3(0.299, 0.587, 0.114));
  totalInk *= (1.0 - smoothstep(0.35, 1.1, emissiveLuma));

  if (uInkEnabled > 0.5) {
    col = mix(col, inkTint, totalInk);
    col += vec3(0.95, 0.92, 0.86) * bevelHighlight * (1.0 - totalInk);
  }

  // Blend translucent pixel-aligned overlay (glass bubble canopy, flames, embers, petals, trails)
  vec4 overlay = texture(tOverlay, snappedUv);
  col = mix(col, overlay.rgb, clamp(overlay.a, 0.0, 1.0));

  // Vintage 16-bit / PC-98 ordered Bayer dithering & subtle tonal quantization
  if (uInkEnabled > 0.5 && uDitherStrength > 0.01) {
    float b = (bayer4(pixelCoord) - 0.5);
    float levels = mix(36.0, 18.0, uDitherStrength);
    vec3 q = floor(clamp(col, 0.0, 1.2) * levels + 0.5 + b * 0.82) / levels;
    col = mix(col, q, 0.72);
  }

  // Add selective analog halation bloom (sampled smoothly at screen UV for lush 80s optical glow!)
  vec3 bloom = texture(tBloom, vUv).rgb;
  // Blend a hint of pixel-snapped bloom + smooth optical airbrush halation
  vec3 bloomSnap = texture(tBloom, snappedUv).rgb;
  col += mix(bloom, bloomSnap, 0.32) * uBloomStrength;

  // Subtle vintage print / paperback stipple paper tooth (slowly animated cadence to feel printed, not noisy)
  float paperGrain = hash12(pixelCoord + floor(uTime * 2.0) * 0.0);
  float fineTooth = hash12(floor(vUv * uScreenRes * 0.5));
  col += ((paperGrain - 0.5) * 0.6 + (fineTooth - 0.5) * 0.4) * uGrainStrength;

  // Tasteful gentle editorial vignette
  vec2 centered = vUv * 2.0 - 1.0;
  float vig = 1.0 - dot(centered * vec2(0.85, 1.0), centered * vec2(0.85, 1.0)) * 0.22;
  col *= clamp(vig, 0.68, 1.0);

  // Filmic soft shoulder tone-map keeping saturated highlights jewel-like
  col = col / (col + vec3(0.72)) * 1.48;
  col = pow(max(col, vec3(0.0)), vec3(1.0 / 1.06));

  fragColor = vec4(col, 1.0);
}
`;

export class PixelArtPipeline {
  constructor(renderer) {
    this.renderer = renderer;
    this.pixelSize = 2.5;
    this.width = 1;
    this.height = 1;
    this.lowW = 1;
    this.lowH = 1;

    this.postScene = new THREE.Scene();
    this.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const quadGeo = new THREE.PlaneGeometry(2, 2);

    this.blurMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: BLUR_FRAG,
      uniforms: {
        tInput: { value: null },
        uTexelSize: { value: new THREE.Vector2(1, 1) },
        uDirection: { value: new THREE.Vector2(1, 0) },
      },
      depthWrite: false,
      depthTest: false,
    });

    this.compositeMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: COMPOSITE_FRAG,
      uniforms: {
        tColor: { value: null },
        tNormalDepth: { value: null },
        tEmissive: { value: null },
        tBloom: { value: null },
        tOverlay: { value: null },
        uLowRes: { value: new THREE.Vector2(1, 1) },
        uScreenRes: { value: new THREE.Vector2(1, 1) },
        uTime: { value: 0 },
        uInkColor: { value: new THREE.Color('#0c0b1b') },
        uInkFarColor: { value: new THREE.Color('#2c2754') },
        uInkEnabled: { value: 1.0 },
        uDitherStrength: { value: 0.5 },
        uBloomStrength: { value: 0.7 },
        uGrainStrength: { value: 0.045 },
      },
      depthWrite: false,
      depthTest: false,
    });

    this.quad = new THREE.Mesh(quadGeo, this.compositeMat);
    this.postScene.add(this.quad);

    this.mrtTarget = null;
    this.overlayTarget = null;
    this.bloomA = null;
    this.bloomB = null;
  }

  resize(screenW, screenH, pixelSize = this.pixelSize) {
    this.pixelSize = pixelSize;
    this.width = Math.max(1, Math.floor(screenW));
    this.height = Math.max(1, Math.floor(screenH));
    this.lowW = Math.max(160, Math.round(this.width / this.pixelSize));
    this.lowH = Math.max(90, Math.round(this.height / this.pixelSize));

    const bloomW = Math.max(64, Math.round(this.lowW * 0.5));
    const bloomH = Math.max(36, Math.round(this.lowH * 0.5));

    if (this.mrtTarget) this.mrtTarget.dispose();
    if (this.overlayTarget) this.overlayTarget.dispose();
    if (this.bloomA) this.bloomA.dispose();
    if (this.bloomB) this.bloomB.dispose();

    const rtOpts = {
      type: THREE.HalfFloatType,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
      stencilBuffer: false,
    };

    // 3-attachment WebGL2 MRT: [0] Color, [1] ViewNormal+Depth, [2] Selective Emissive
    this.mrtTarget = new THREE.WebGLRenderTarget(this.lowW, this.lowH, {
      ...rtOpts,
      count: 3,
    });

    // Separate transparent/overlay target rendered with depth tested against opaque geometry
    this.overlayTarget = new THREE.WebGLRenderTarget(this.lowW, this.lowH, {
      type: THREE.HalfFloatType,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
      stencilBuffer: false,
    });

    const bloomOpts = {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      stencilBuffer: false,
    };
    this.bloomA = new THREE.WebGLRenderTarget(bloomW, bloomH, bloomOpts);
    this.bloomB = new THREE.WebGLRenderTarget(bloomW, bloomH, bloomOpts);

    this.compositeMat.uniforms.uLowRes.value.set(this.lowW, this.lowH);
    this.compositeMat.uniforms.uScreenRes.value.set(this.width, this.height);
    this.blurMat.uniforms.uTexelSize.value.set(1 / bloomW, 1 / bloomH);
  }

  render(opaqueScene, overlayScene, camera, paletteState, time, inkEnabled) {
    const renderer = this.renderer;

    // 1. Opaque MRT Pass (Color + Normal/Depth + Emissive)
    renderer.setRenderTarget(this.mrtTarget);
    renderer.setClearColor(0x000000, 1);
    renderer.clear(true, true, false);
    renderer.render(opaqueScene, camera);

    // 2. Overlay Pass (Glass dome, fire tongues, particles, vapor trails)
    // Copy opaque depth buffer into overlayTarget via WebGL2 blitFramebuffer for exact occlusion!
    const gl = renderer.getContext();
    renderer.setRenderTarget(this.overlayTarget);
    renderer.setClearColor(0x000000, 0);
    renderer.clear(true, true, false);

    const srcProps = renderer.properties.get(this.mrtTarget);
    const dstProps = renderer.properties.get(this.overlayTarget);
    if (srcProps.__webglFramebuffer && dstProps.__webglFramebuffer) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, srcProps.__webglFramebuffer);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dstProps.__webglFramebuffer);
      gl.blitFramebuffer(
        0, 0, this.lowW, this.lowH,
        0, 0, this.lowW, this.lowH,
        gl.DEPTH_BUFFER_BIT,
        gl.NEAREST
      );
      gl.bindFramebuffer(gl.FRAMEBUFFER, dstProps.__webglFramebuffer);
    }
    renderer.autoClear = false;
    renderer.render(overlayScene, camera);
    renderer.autoClear = true;

    // 3. Selective Analog Halation Bloom (2-iteration ping-pong separable blur on emissive attachment)
    this.quad.material = this.blurMat;

    // Horizontal pass 1 from MRT attachment 2 (emissive)
    this.blurMat.uniforms.tInput.value = this.mrtTarget.textures[2];
    this.blurMat.uniforms.uDirection.value.set(1.0, 0.0);
    renderer.setRenderTarget(this.bloomA);
    renderer.render(this.postScene, this.postCam);

    // Vertical pass 1
    this.blurMat.uniforms.tInput.value = this.bloomA.texture;
    this.blurMat.uniforms.uDirection.value.set(0.0, 1.0);
    renderer.setRenderTarget(this.bloomB);
    renderer.render(this.postScene, this.postCam);

    // Horizontal pass 2 (wider vintage airbrush halation)
    this.blurMat.uniforms.tInput.value = this.bloomB.texture;
    this.blurMat.uniforms.uDirection.value.set(1.8, 0.0);
    renderer.setRenderTarget(this.bloomA);
    renderer.render(this.postScene, this.postCam);

    // Vertical pass 2
    this.blurMat.uniforms.tInput.value = this.bloomA.texture;
    this.blurMat.uniforms.uDirection.value.set(0.0, 1.8);
    renderer.setRenderTarget(this.bloomB);
    renderer.render(this.postScene, this.postCam);

    // 4. Final Pixel-Art + Ligne-Claire + Halation Composite to Screen
    this.quad.material = this.compositeMat;
    const cu = this.compositeMat.uniforms;
    cu.tColor.value = this.mrtTarget.textures[0];
    cu.tNormalDepth.value = this.mrtTarget.textures[1];
    cu.tEmissive.value = this.mrtTarget.textures[2];
    cu.tBloom.value = this.bloomB.texture;
    cu.tOverlay.value = this.overlayTarget.texture;
    cu.uTime.value = time;
    cu.uInkColor.value.copy(paletteState.inkColor);
    cu.uInkFarColor.value.copy(paletteState.inkFarColor);
    cu.uInkEnabled.value = inkEnabled ? 1.0 : 0.0;
    cu.uDitherStrength.value = paletteState.ditherStrength;
    cu.uBloomStrength.value = paletteState.bloomStrength;
    cu.uGrainStrength.value = paletteState.grainStrength;

    renderer.setRenderTarget(null);
    renderer.render(this.postScene, this.postCam);
  }
}
