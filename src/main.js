import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { PALETTES, clonePaletteState, lerpPaletteState } from './palettes.js';
import { PixelArtPipeline } from './shaders/postPipeline.js';
import { createSkyMaterial } from './shaders/skyShader.js';
import { buildTerrain, HEARTH_POS } from './scene/terrain.js';
import { buildSanctuary } from './scene/sanctuary.js';
import { buildCitadelAndHorizon } from './scene/citadel.js';
import { buildKinetics } from './scene/kinetics.js';
import { AstralSoundscape } from './audio/soundscape.js';
import { setupHud } from './ui/hud.js';

// Curated gallery camera viewpoints framing every architectural & atmospheric jewel
const CAMERA_PRESETS = [
  {
    name: 'Overlook',
    // Hero golden-ratio tableau: turquoise dome & Moebius tree left, warm firelit hearth & hooded sage center-low,
    // moored filigree glass bubble-pod right-mid, concentric orbs & glowing contours, Crystal Citadel, golden spires & copper hull!
    pos: new THREE.Vector3(-1.4, 15.6, 35.8),
    target: new THREE.Vector3(-2.6, 11.4, -18.0),
    driftAmp: new THREE.Vector3(1.3, 0.42, 0.65),
  },
  {
    name: 'Citadel',
    // Dramatic low-angle sweep across the glowing magenta contour ridges toward the Crystal Citadel & golden horizon spires
    pos: new THREE.Vector3(-14.5, 9.6, -0.5),
    target: new THREE.Vector3(10.5, 17.0, -44.0),
    driftAmp: new THREE.Vector3(1.7, 0.5, 0.85),
  },
  {
    name: 'Sanctuary',
    // Intimate close diorama: turquoise dome, crimson roses, Moebius tree, hearth fire & meditating figures
    pos: new THREE.Vector3(4.6, 11.4, 24.0),
    target: new THREE.Vector3(-10.4, 8.6, 14.8),
    driftAmp: new THREE.Vector3(0.9, 0.28, 0.6),
  },
  {
    name: 'Orbital',
    // Chris Foss / Moebius signature upward framing: filigree glass bubble-pod prominent in foreground right,
    // gazing up toward the towering weathered copper cruiser hull, laser-sliced dusk sky & Crystal Citadel!
    pos: new THREE.Vector3(9.4, 7.0, 16.8),
    target: new THREE.Vector3(-0.2, 10.6, 4.5),
    driftAmp: new THREE.Vector3(0.65, 0.28, 0.45),
  },
  {
    name: 'Panorama',
    // Sweeping Robert McCall high-altitude vista embracing the entire world
    pos: new THREE.Vector3(-27.0, 29.0, 44.0),
    target: new THREE.Vector3(6.5, 11.5, -28.0),
    driftAmp: new THREE.Vector3(2.2, 0.6, 1.1),
  },
];

const PIXEL_MODES = [
  { size: 2.5, label: '2.5px' },
  { size: 3.5, label: '3.5px' },
  { size: 4.5, label: 'Retro' },
  { size: 1.0, label: 'Native' },
];

function init() {
  const canvas = document.getElementById('scene-canvas');
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);

  const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.4, 520);
  camera.position.copy(CAMERA_PRESETS[0].pos);

  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(CAMERA_PRESETS[0].target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.maxPolarAngle = Math.PI * 0.495;
  controls.minDistance = 6;
  controls.maxDistance = 120;
  controls.update();

  // Separate opaque (WebGL2 3-attachment MRT) & transparent/particle overlay scenes
  const opaqueScene = new THREE.Scene();
  const overlayScene = new THREE.Scene();

  // Shared reactive uniform table synchronized with the interpolated atmospheric palette
  const currentPalette = clonePaletteState(PALETTES[0]);
  let targetMoodIndex = 0;

  const sharedUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: currentPalette.sunDir.clone() },
    uKeyLightColor: { value: currentPalette.keyLightColor.clone() },
    uShadowTint: { value: currentPalette.shadowTint.clone() },
    uBounceColor: { value: currentPalette.bounceColor.clone() },
    uFogColor: { value: currentPalette.fogColor.clone() },
    uFogHorizon: { value: currentPalette.fogHorizon.clone() },
    uFogDensity: { value: currentPalette.fogDensity },
    uFirePos: { value: HEARTH_POS.clone() },
    uFireColor: { value: currentPalette.fireColor.clone() },
    uFireIntensity: { value: currentPalette.fireIntensity },
    uDitherStrength: { value: currentPalette.ditherStrength },
  };

  // Live orb shadow uniform array shared between kinetics & terrain shaders
  const orbShadowsArray = Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0));

  // 1. Sky Dome
  const skyMat = createSkyMaterial(sharedUniforms);
  const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(420, 36, 24), skyMat);
  opaqueScene.add(skyMesh);

  // 2. Sculpted Terrain & Basalt/Sandstone Outcrops
  const terrain = buildTerrain(sharedUniforms, orbShadowsArray);
  opaqueScene.add(terrain.group);

  // 3. Foreground Terracotta & Turquoise Sanctuary Promontory
  const sanctuary = buildSanctuary(sharedUniforms);
  opaqueScene.add(sanctuary.opaqueGroup);
  overlayScene.add(sanctuary.overlayGroup);
  // Sync exact computed hearth world position to sharedUniforms
  sharedUniforms.uFirePos.value.copy(HEARTH_POS);

  // 4. Midground Crystal Citadel & Distant Golden Spire Horizon
  const citadel = buildCitadelAndHorizon(sharedUniforms);
  opaqueScene.add(citadel.group);

  // 5. Kinetic Vessels, Floating Concentric Spheres, Birds & Pixel Particles
  const kinetics = buildKinetics(sharedUniforms, orbShadowsArray);
  opaqueScene.add(kinetics.opaqueGroup);
  overlayScene.add(kinetics.overlayGroup);

  // 6. Multi-Pass WebGL2 Pixel-Art + Ligne-Claire Ink + Halation Pipeline
  const pipeline = new PixelArtPipeline(renderer);
  let pixelModeIdx = 0;
  let inkEnabled = true;
  let driftEnabled = true;
  let activeCamIdx = 0;
  let isTransitioning = false;
  let userDragging = false;

  const camDesiredPos = CAMERA_PRESETS[0].pos.clone();
  const camDesiredTarget = CAMERA_PRESETS[0].target.clone();
  const baseCamPos = CAMERA_PRESETS[0].pos.clone();
  const baseCamTarget = CAMERA_PRESETS[0].target.clone();

  function handleResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    const pr = renderer.getPixelRatio();
    pipeline.resize(w * pr, h * pr, PIXEL_MODES[pixelModeIdx].size * pr);
  }
  handleResize();
  window.addEventListener('resize', handleResize);

  // Pause auto-transition gently if the user drags to inspect manually
  controls.addEventListener('start', () => {
    userDragging = true;
    isTransitioning = false;
  });
  controls.addEventListener('end', () => {
    userDragging = false;
    baseCamPos.copy(camera.position);
    baseCamTarget.copy(controls.target);
  });

  // Soundscape & Minimal Gallery HUD
  const soundscape = new AstralSoundscape();

  function selectCamera(idx, instant = false) {
    activeCamIdx = idx;
    const preset = CAMERA_PRESETS[idx];
    camDesiredPos.copy(preset.pos);
    camDesiredTarget.copy(preset.target);
    baseCamPos.copy(preset.pos);
    baseCamTarget.copy(preset.target);
    if (instant) {
      camera.position.copy(preset.pos);
      controls.target.copy(preset.target);
      controls.update();
      isTransitioning = false;
    } else {
      isTransitioning = true;
    }
  }

  function selectMood(idx, instant = false) {
    targetMoodIndex = idx % PALETTES.length;
    soundscape.setMood(targetMoodIndex);
    if (instant) {
      lerpPaletteState(currentPalette, PALETTES[targetMoodIndex], 1.0);
      applyPaletteUniforms();
    }
  }

  const hud = setupHud({
    onSelectCamera: (idx) => selectCamera(idx),
    onSelectMood: (idx) => selectMood(idx),
    onNextMood: () => {
      const next = (targetMoodIndex + 1) % PALETTES.length;
      selectMood(next);
      return next;
    },
    onCyclePixel: () => {
      pixelModeIdx = (pixelModeIdx + 1) % PIXEL_MODES.length;
      handleResize();
      return PIXEL_MODES[pixelModeIdx].label;
    },
    onToggleInk: () => {
      inkEnabled = !inkEnabled;
      return inkEnabled;
    },
    onToggleDrift: () => {
      driftEnabled = !driftEnabled;
      if (driftEnabled) {
        baseCamPos.copy(camera.position);
        baseCamTarget.copy(controls.target);
      }
      return driftEnabled;
    },
    onToggleSound: () => soundscape.toggle(),
  });

  function applyPaletteUniforms() {
    const p = currentPalette;
    sharedUniforms.uSunDir.value.copy(p.sunDir);
    sharedUniforms.uKeyLightColor.value.copy(p.keyLightColor);
    sharedUniforms.uShadowTint.value.copy(p.shadowTint);
    sharedUniforms.uBounceColor.value.copy(p.bounceColor);
    sharedUniforms.uFogColor.value.copy(p.fogColor);
    sharedUniforms.uFogHorizon.value.copy(p.fogHorizon);
    sharedUniforms.uFogDensity.value = p.fogDensity;
    sharedUniforms.uFireColor.value.copy(p.fireColor);
    sharedUniforms.uFireIntensity.value = p.fireIntensity;
    sharedUniforms.uDitherStrength.value = p.ditherStrength;

    // Sky uniforms
    const su = skyMat.uniforms;
    su.uSkyZenith.value.copy(p.skyZenith);
    su.uSkyMid.value.copy(p.skyMid);
    su.uSkyHorizon.value.copy(p.skyHorizon);
    su.uSkyGlowBand.value.copy(p.skyGlowBand);
    su.uSunColor.value.copy(p.sunColor);
    su.uStarStrength.value = p.starStrength;
    su.uCloudLight.value.copy(p.cloudLight);
    su.uCloudDark.value.copy(p.cloudDark);
    su.uLaserColor.value.copy(p.laserColor);
    su.uLaserStrength.value = p.laserStrength;

    // Terrain uniforms
    const tu = terrain.terrainMat.uniforms;
    tu.uTerrainBase.value.copy(p.terrainBase);
    tu.uTerrainShadow.value.copy(p.terrainShadow);
    tu.uContourColor.value.copy(p.contourColor);
    tu.uContourPulse.value.copy(p.contourPulse);
    tu.uSanctuaryGround.value.copy(p.sanctuaryGround);
    tu.uSanctuaryGrass.value.copy(p.sanctuaryGrass);
    tu.uCrystalCore.value.copy(p.crystalCore);

    // Crystal Citadel materials
    for (const cm of citadel.crystalMaterials) {
      cm.uniforms.uCrystalCore.value.copy(p.crystalCore);
      cm.uniforms.uCrystalDeep.value.copy(p.crystalDeep);
      cm.uniforms.uCrystalRim.value.copy(p.crystalRim);
    }

    // Concentric Monolith Spheres
    for (const om of kinetics.orbMaterials) {
      om.uniforms.uOrbBody.value.copy(p.orbBody);
      om.uniforms.uOrbRing.value.copy(p.orbRing);
      om.uniforms.uOrbRingAlt.value.copy(p.orbRingAlt);
    }

    // Distant Golden Spire City
    citadel.spireCityMat.uniforms.uColor.value.copy(p.spireGold);
    citadel.spireCityMat.uniforms.uShadowColor.value.copy(p.spireShadow);
  }

  applyPaletteUniforms();

  // Support optional URL query params (?cam=0&mood=0&hud=0) for instant deterministic inspection
  const params = new URLSearchParams(window.location.search);
  if (params.has('cam')) {
    const idx = Math.max(0, Math.min(CAMERA_PRESETS.length - 1, Number(params.get('cam')) || 0));
    selectCamera(idx, true);
    hud.setActiveCam(idx);
  }
  if (params.has('mood')) {
    const idx = Math.max(0, Math.min(PALETTES.length - 1, Number(params.get('mood')) || 0));
    selectMood(idx, true);
    hud.setActiveMood(idx);
  }
  if (params.get('hud') === '0') {
    hud.toggleHud(true);
  }

  // Expose tiny debug handle for programmatic camera/mood inspection
  window.__astrolith = {
    selectCamera: (i) => {
      selectCamera(i, true);
      hud.setActiveCam(i);
    },
    selectMood: (i) => {
      selectMood(i, true);
      hud.setActiveMood(i);
    },
    setHudVisible: (v) => hud.toggleHud(!v),
    setPixelMode: (i) => {
      pixelModeIdx = i % PIXEL_MODES.length;
      handleResize();
    },
  };

  // Main Animation Loop
  let lastNow = performance.now();
  let elapsed = 0;

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastNow) * 0.001);
    lastNow = now;
    elapsed += dt;

    sharedUniforms.uTime.value = elapsed;

    // Smooth atmospheric palette transition
    lerpPaletteState(currentPalette, PALETTES[targetMoodIndex], 1.0 - Math.exp(-dt * 2.4));
    applyPaletteUniforms();

    // Update animated world systems
    sanctuary.update(elapsed);
    citadel.update(elapsed);
    kinetics.update(elapsed);

    // Camera transition + gentle poetic breathing drift
    if (!userDragging) {
      if (isTransitioning) {
        const k = 1.0 - Math.exp(-dt * 3.2);
        camera.position.lerp(camDesiredPos, k);
        controls.target.lerp(camDesiredTarget, k);
        if (camera.position.distanceTo(camDesiredPos) < 0.08) {
          isTransitioning = false;
          baseCamPos.copy(camDesiredPos);
          baseCamTarget.copy(camDesiredTarget);
        }
      } else if (driftEnabled) {
        const amp = CAMERA_PRESETS[activeCamIdx].driftAmp;
        const dx = Math.sin(elapsed * 0.23) * amp.x;
        const dy = Math.sin(elapsed * 0.37 + 0.8) * amp.y;
        const dz = Math.cos(elapsed * 0.19) * amp.z;
        camera.position.set(baseCamPos.x + dx, baseCamPos.y + dy, baseCamPos.z + dz);
        controls.target.set(
          baseCamTarget.x + Math.sin(elapsed * 0.17) * amp.x * 0.25,
          baseCamTarget.y + Math.cos(elapsed * 0.29) * amp.y * 0.25,
          baseCamTarget.z
        );
      }
    }

    controls.update();

    // Render full WebGL2 MRT Pixel-Art + Ligne-Claire + Analog Halation pipeline
    pipeline.render(opaqueScene, overlayScene, camera, currentPalette, elapsed, inkEnabled);
  }

  requestAnimationFrame(animate);
}

init();
