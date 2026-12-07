import * as THREE from 'three';
import { getTerrainHeight, CITADEL_CENTER, HEARTH_POS } from './terrain.js';
import {
  createSurfaceMaterial,
  createConcentricOrbMaterial,
  createEmissiveSolidMaterial,
  createGlassBubbleMaterial,
  createPixelParticleMaterial,
} from '../shaders/surfaceShaders.js';

/**
 * Build all living kinetic sculptures & particle systems:
 *  - Overhead weathered copper-and-silver megastructure hull (Image 5)
 *  - 6 floating concentric-ringed monolith spheres with live terrain shadows (Image 4)
 *  - Moored ornate filigree glass bubble-pod hovering off the sanctuary bluff (Images 3 & 5)
 *  - 4 circling wing-sail ornithopter skiffs around the Crystal Citadel (Image 7)
 *  - 5 flapping pastel Moebius swallow-birds (Image 3)
 *  - Crisp square pixel-art particles: hearth embers, rose petals, crystal motes & vapor wakes
 */
export function buildKinetics(sharedUniforms, orbShadowsArray) {
  const opaqueGroup = new THREE.Group();
  const overlayGroup = new THREE.Group();

  // =========================================================================
  // 1. OVERHEAD WEATHERED COPPER-AND-SILVER MEGASTRUCTURE HULL (Image 5!)
  // =========================================================================
  const megaMat = createSurfaceMaterial(sharedUniforms, {
    color: '#c26c3d',       // weathered oxidized copper
    shadowColor: '#231e36',
    accentColor: '#aeb9cc', // riveted silver-steel lower plating
    rimColor: '#ffad66',
    rimStrength: 0.36,
    celSteps: 4.0,
    flatness: 0.85,
    patternMode: 4.0,
  });

  const megaSilverMat = createSurfaceMaterial(sharedUniforms, {
    color: '#bcc7d6',
    shadowColor: '#2d3352',
    accentColor: '#8d9bb3',
    rimColor: '#e6f0ff',
    rimStrength: 0.3,
    celSteps: 4.0,
    flatness: 0.82,
    patternMode: 4.0,
  });

  const navRedMat = createEmissiveSolidMaterial(sharedUniforms, {
    color: '#ff5238',
    intensity: 2.0,
    pulseSpeed: 2.2,
    pulseAmt: 0.45,
  });
  const navCyanMat = createEmissiveSolidMaterial(sharedUniforms, {
    color: '#6ef2ff',
    intensity: 1.8,
    pulseSpeed: 1.6,
    pulseAmt: 0.3,
  });

  const megastructure = new THREE.Group();
  megastructure.position.set(-40, 40, -38);
  megastructure.rotation.set(0.16, 0.52, -0.38);

  // Main colossal beveled armored leviathan cruiser hull (Chris Foss / Image 5 inspired!)
  const mainHull = new THREE.Mesh(new THREE.BoxGeometry(68, 6.8, 15.0), megaMat);
  megastructure.add(mainHull);

  // Stepped upper superstructure armor plates & dorsal bridge tower
  const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(48, 3.6, 10.4), megaMat);
  upperDeck.position.set(-6, 5.0, 0);
  megastructure.add(upperDeck);

  const bridgeTower = new THREE.Mesh(new THREE.BoxGeometry(11, 5.2, 6.2), megaSilverMat);
  bridgeTower.position.set(-14, 9.2, 0);
  megastructure.add(bridgeTower);

  // Armored structural hull ribs
  for (let i = -3; i <= 3; i++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(2.1, 8.2, 16.8), megaMat);
    rib.position.set(i * 8.4, -0.2, 0);
    megastructure.add(rib);
  }

  // Tapered sculptural prow nose cone
  const prow = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 7.2, 18, 4), megaMat);
  prow.rotation.z = -Math.PI / 2;
  prow.rotation.x = Math.PI / 4;
  prow.position.set(42, 0, 0);
  megastructure.add(prow);

  // Sleek swept ventral sensor-keel & pale-silver armored underside fairing (clean tapered silhouette, never a floating stump!)
  const keelShape = new THREE.Shape();
  keelShape.moveTo(-30, -3.2);
  keelShape.lineTo(-18, -11.5);
  keelShape.lineTo(14, -7.2);
  keelShape.lineTo(28, -3.2);
  keelShape.closePath();
  const megaKeelGeo = new THREE.ExtrudeGeometry(keelShape, { depth: 5.4, bevelEnabled: false });
  megaKeelGeo.translate(0, 0, -2.7);
  const megaKeel = new THREE.Mesh(megaKeelGeo, megaSilverMat);
  megastructure.add(megaKeel);

  // Stern silver thruster nacelles with subtle glowing cyan drive cores
  for (const sz of [-5.2, 5.2]) {
    const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.9, 10, 8), megaSilverMat);
    nacelle.rotation.z = Math.PI / 2;
    nacelle.position.set(-36, -0.4, sz);
    megastructure.add(nacelle);
    const thrusterGlow = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.5, 8), navCyanMat);
    thrusterGlow.rotation.z = Math.PI / 2;
    thrusterGlow.position.set(-41.1, -0.4, sz);
    megastructure.add(thrusterGlow);
  }

  // Dorsal mast antennas & blinking beacons
  for (const [bx, by, bz, mat] of [
    [50.5, 0, 0, navCyanMat],
    [22, -4.1, 7.6, navRedMat],
    [-8, -4.1, 7.6, navRedMat],
    [-14, 12.2, 0, navRedMat],
    [-32, 3.8, 5.5, navCyanMat],
  ]) {
    const b = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), mat);
    b.position.set(bx, by, bz);
    megastructure.add(b);
  }
  opaqueGroup.add(megastructure);

  // =========================================================================
  // 2. SIX FLOATING CONCENTRIC-RINGED MONOLITH SPHERES (Image 4!)
  // =========================================================================
  const orbMaterials = [];
  const orbEntries = [];
  const orbConfigs = [
    // Hero dramatic foreground-left ringed orb hovering over the contour ridge!
    { x: -23.0, z: -15.5, r: 4.5, clearH: 6.2, rings: 12.5, tiltX: 0.42, tiltY: 0.55, speed: 0.52, seed: 0.4 },
    { x: 24.5, z: -16.0, r: 3.1, clearH: 5.4, rings: 10.5, tiltX: -0.36, tiltY: -0.62, speed: 0.64, seed: 1.8 },
    { x: -11.5, z: -27.5, r: 2.3, clearH: 4.8, rings: 9.5, tiltX: 0.28, tiltY: 0.35, speed: 0.78, seed: 3.1 },
    { x: -37.0, z: -48.0, r: 3.8, clearH: 7.0, rings: 11.5, tiltX: 0.5, tiltY: 0.8, speed: 0.44, seed: 4.5 },
    { x: 32.0, z: -50.0, r: 3.6, clearH: 6.5, rings: 11.5, tiltX: -0.25, tiltY: -0.45, speed: 0.48, seed: 5.9 },
    { x: 18.5, z: -72.0, r: 2.9, clearH: 8.2, rings: 10.5, tiltX: 0.38, tiltY: 0.2, speed: 0.58, seed: 7.2 },
  ];

  // Crisp low-poly sphere with enough rings for clean silhouette while preserving tactile facets
  const orbGeo = new THREE.IcosahedronGeometry(1.0, 2);
  for (let i = 0; i < orbConfigs.length; i++) {
    const cfg = orbConfigs[i];
    const mat = createConcentricOrbMaterial(sharedUniforms, {
      ringCount: cfg.rings,
      seed: cfg.seed,
    });
    orbMaterials.push(mat);

    const mesh = new THREE.Mesh(orbGeo, mat);
    mesh.scale.setScalar(cfg.r);
    const groundY = getTerrainHeight(cfg.x, cfg.z);
    const baseY = groundY + cfg.r + cfg.clearH * 0.45;
    mesh.position.set(cfg.x, baseY, cfg.z);
    mesh.rotation.set(cfg.tiltX, cfg.tiltY, 0);
    opaqueGroup.add(mesh);

    orbEntries.push({ mesh, cfg, baseY, index: i });
    orbShadowsArray[i].set(cfg.x, baseY, cfg.z, cfg.r);
  }

  // =========================================================================
  // 3. MOORED ORNATE FILIGREE GLASS BUBBLE-POD (Images 3 & 5!)
  // =========================================================================
  const bubblePodOpaque = new THREE.Group();
  const bubblePodOverlay = new THREE.Group();
  const podBasePos = new THREE.Vector3(4.2, 8.6, 11.4);
  bubblePodOpaque.position.copy(podBasePos);
  bubblePodOverlay.position.copy(podBasePos);

  const filigreeMat = createSurfaceMaterial(sharedUniforms, {
    color: '#221c2e',       // deep obsidian enamel
    shadowColor: '#0e0b1a',
    accentColor: '#d97136', // molten copper-bronze filigree swirls!
    rimColor: '#ffb570',
    rimStrength: 0.42,
    celSteps: 4.0,
    flatness: 0.6,
    patternMode: 5.0,
  });

  const podTrimMat = createSurfaceMaterial(sharedUniforms, {
    color: '#d49a57',
    shadowColor: '#3d2824',
    rimColor: '#ffe7b3',
    rimStrength: 0.4,
    celSteps: 3.0,
    flatness: 0.72,
  });

  // Lower hemispherical filigree bowl
  const bowlGeo = new THREE.SphereGeometry(1.48, 14, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5);
  const bowl = new THREE.Mesh(bowlGeo, filigreeMat);
  bubblePodOpaque.add(bowl);

  // Equator metallic deck ring & console deck
  const deckRing = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.09, 6, 16), podTrimMat);
  deckRing.rotation.x = Math.PI / 2;
  bubblePodOpaque.add(deckRing);

  const deckPlate = new THREE.Mesh(new THREE.CylinderGeometry(1.44, 1.44, 0.14, 14), filigreeMat);
  deckPlate.position.y = -0.04;
  bubblePodOpaque.add(deckPlate);

  // Swept angular ventral keel fin (signature Image 5 silhouette!)
  const finShape = new THREE.Shape();
  finShape.moveTo(-0.35, -1.25);
  finShape.lineTo(-1.35, -2.25);
  finShape.lineTo(0.25, -2.05);
  finShape.lineTo(0.75, -1.25);
  finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.14, bevelEnabled: false });
  finGeo.translate(0, 0, -0.07);
  const keelFin = new THREE.Mesh(finGeo, filigreeMat);
  bubblePodOpaque.add(keelFin);

  // Tiny fin-tip amber lantern + perimeter status studs
  const podLightMat = createEmissiveSolidMaterial(sharedUniforms, {
    color: '#ffe078',
    intensity: 1.7,
    pulseSpeed: 3.2,
    pulseAmt: 0.18,
  });
  const finTipLight = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), podLightMat);
  finTipLight.position.set(-1.32, -2.22, 0);
  bubblePodOpaque.add(finTipLight);

  // Cockpit glowing mint-gold instrument panel + tiny seated pilot inside the bubble!
  const consoleMat = createEmissiveSolidMaterial(sharedUniforms, {
    color: '#7ef7d4',
    intensity: 1.35,
    pulseSpeed: 2.0,
    pulseAmt: 0.12,
  });
  const consoleDesk = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.28, 0.85), filigreeMat);
  consoleDesk.position.set(0.45, 0.16, 0);
  bubblePodOpaque.add(consoleDesk);
  const consoleGlow = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.64), consoleMat);
  consoleGlow.position.set(0.32, 0.34, 0);
  bubblePodOpaque.add(consoleGlow);

  // Silhouetted pilot seated at the helm
  const pilotMat = createSurfaceMaterial(sharedUniforms, {
    color: '#6b7a62',
    shadowColor: '#1d2428',
    rimColor: '#98f5d6',
    rimStrength: 0.45,
    celSteps: 3.0,
    flatness: 0.72,
  });
  const pilotBody = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 0.56, 6), pilotMat);
  pilotBody.position.set(-0.18, 0.34, 0);
  bubblePodOpaque.add(pilotBody);
  const pilotHead = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 1), pilotMat);
  pilotHead.position.set(-0.16, 0.76, 0);
  bubblePodOpaque.add(pilotHead);

  // Translucent crystal glass bubble dome (placed in overlayGroup for exact depth-occluded transparency!)
  const glassDomeMat = createGlassBubbleMaterial(sharedUniforms, '#9ec8ff');
  const glassDomeGeo = new THREE.SphereGeometry(1.5, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.53);
  const glassDome = new THREE.Mesh(glassDomeGeo, glassDomeMat);
  bubblePodOverlay.add(glassDome);

  opaqueGroup.add(bubblePodOpaque);
  overlayGroup.add(bubblePodOverlay);

  // =========================================================================
  // 4. CIRCLING WING-SAIL ORNITHOPTER SKIFFS AROUND THE CITADEL (Image 7!)
  // =========================================================================
  const skiffBodyMat = createSurfaceMaterial(sharedUniforms, {
    color: '#9c7856',
    shadowColor: '#28213d',
    rimColor: '#ffe0a8',
    rimStrength: 0.3,
    celSteps: 3.0,
    flatness: 0.8,
  });
  const skiffWingMat = createSurfaceMaterial(sharedUniforms, {
    color: '#d8e3f2',
    shadowColor: '#4c5e8a',
    rimColor: '#ffffff',
    rimStrength: 0.36,
    celSteps: 3.0,
    flatness: 0.65,
    doubleSide: true,
  });
  const skiffCabinMat = createEmissiveSolidMaterial(sharedUniforms, {
    color: '#ffd170',
    intensity: 1.75,
    pulseSpeed: 1.5,
    pulseAmt: 0.08,
  });

  const skiffs = [];
  const skiffConfigs = [
    { radX: 21, radZ: 17, y: 26.5, speed: 0.21, phase: 0.2, scale: 1.18 },
    { radX: 27, radZ: 22, y: 31.5, speed: -0.16, phase: 2.3, scale: 0.96 },
    { radX: 16, radZ: 14, y: 20.5, speed: 0.26, phase: 4.1, scale: 0.85 },
    { radX: 35, radZ: 28, y: 36.0, speed: 0.13, phase: 5.2, scale: 0.9 },
  ];

  for (const sc of skiffConfigs) {
    const skiff = new THREE.Group();
    // Sleek boat-like hull
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.52, 3.0, 6), skiffBodyMat);
    hull.rotation.x = Math.PI / 2;
    hull.scale.set(1.0, 1.0, 0.72);
    skiff.add(hull);
    // Warm lit cabin bubble
    const cabin = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), skiffCabinMat);
    cabin.position.set(0, 0.24, 0.35);
    cabin.scale.set(0.95, 0.65, 1.45);
    skiff.add(cabin);
    // Broad arched Moebius glider sail-wing perched above cabin
    const wingGeo = new THREE.BoxGeometry(5.8, 0.09, 1.55);
    const wing = new THREE.Mesh(wingGeo, skiffWingMat);
    wing.position.set(0, 0.88, -0.1);
    skiff.add(wing);
    // Struts connecting hull to sail-wing
    for (const sx of [-0.65, 0.65]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.85, 4), skiffBodyMat);
      strut.position.set(sx, 0.45, -0.05);
      strut.rotation.z = -sx * 0.45;
      skiff.add(strut);
    }
    skiff.scale.setScalar(sc.scale);
    opaqueGroup.add(skiff);
    skiffs.push({ group: skiff, cfg: sc });
  }

  // =========================================================================
  // 5. PASTEL MOEBIUS SWALLOW-BIRDS WITH FLAPPING WINGS (Image 3!)
  // =========================================================================
  const birdWingMat = createSurfaceMaterial(sharedUniforms, {
    color: '#5ec9f2', // Moebius sky-turquoise wings
    shadowColor: '#2a4685',
    rimColor: '#e8fcff',
    rimStrength: 0.35,
    celSteps: 3.0,
    flatness: 0.8,
    doubleSide: true,
  });
  const birdBellyMat = createSurfaceMaterial(sharedUniforms, {
    color: '#c7eb6c', // chartreuse-lemon Moebius plumage
    shadowColor: '#3f6e4c',
    rimColor: '#ffffc4',
    rimStrength: 0.3,
    celSteps: 3.0,
    flatness: 0.8,
  });
  const birdThroatMat = createSurfaceMaterial(sharedUniforms, {
    color: '#eb4949',
    shadowColor: '#59182c',
    rimColor: '#ffba99',
    rimStrength: 0.25,
    celSteps: 2.0,
    flatness: 0.8,
  });

  const birds = [];
  const birdConfigs = [
    { cx: -6.5, cz: 8.0, rx: 9.5, rz: 6.5, y: 12.2, speed: 0.42, phase: 0.0, scale: 1.0 },
    { cx: -8.0, cz: 5.5, rx: 11.2, rz: 7.4, y: 13.6, speed: 0.38, phase: 0.7, scale: 0.85 },
    { cx: -3.5, cz: 2.0, rx: 13.0, rz: 9.0, y: 14.8, speed: 0.34, phase: 2.1, scale: 0.92 },
    { cx: 5.0, cz: -4.0, rx: 14.0, rz: 10.0, y: 16.0, speed: -0.31, phase: 3.6, scale: 0.95 },
    { cx: -14.0, cz: 11.0, rx: 7.5, rz: 5.5, y: 13.2, speed: 0.46, phase: 5.0, scale: 0.78 },
  ];

  // Swept triangular swallow wing geometry pivoted cleanly at shoulder x=0
  const lWingGeo = new THREE.BufferGeometry();
  lWingGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([
      0, 0, 0.22,
      0, 0, -0.32,
      -1.25, 0.06, -0.58,
    ], 3)
  );
  lWingGeo.computeVertexNormals();

  const rWingGeo = new THREE.BufferGeometry();
  rWingGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([
      0, 0, 0.22,
      1.25, 0.06, -0.58,
      0, 0, -0.32,
    ], 3)
  );
  rWingGeo.computeVertexNormals();

  for (const bc of birdConfigs) {
    const bird = new THREE.Group();
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.85, 5), birdBellyMat);
    body.rotation.x = Math.PI / 2;
    bird.add(body);
    const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), birdThroatMat);
    head.position.set(0, 0.03, 0.42);
    bird.add(head);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.65, 3), birdWingMat);
    tail.rotation.x = -Math.PI / 2;
    tail.position.set(0, 0, -0.55);
    bird.add(tail);

    const wingL = new THREE.Mesh(lWingGeo, birdWingMat);
    const wingR = new THREE.Mesh(rWingGeo, birdWingMat);
    bird.add(wingL, wingR);

    bird.scale.setScalar(bc.scale * 0.95);
    opaqueGroup.add(bird);
    birds.push({ group: bird, wingL, wingR, cfg: bc });
  }

  // =========================================================================
  // 6. CRISP PIXEL-ART PARTICLE FIELD (Embers, Rose Petals & Crystal Motes)
  // =========================================================================
  const emberCount = 46;
  const petalCount = 58;
  const moteCount = 96;
  const trailPerSkiff = 16;
  const trailCount = skiffConfigs.length * trailPerSkiff;
  const totalParticles = emberCount + petalCount + moteCount + trailCount;

  const pPositions = new Float32Array(totalParticles * 3);
  const pColors = new Float32Array(totalParticles * 3);
  const pSizes = new Float32Array(totalParticles);
  const pPhases = new Float32Array(totalParticles);
  const pMeta = [];

  const tmpCol = new THREE.Color();
  let idx = 0;

  // A. Rising campfire embers around HEARTH_POS
  for (let i = 0; i < emberCount; i++) {
    const phase = i / emberCount;
    pMeta.push({
      type: 'ember',
      seed: i * 1.618,
      phase,
      rad: 0.15 + (i % 7) * 0.08,
      speed: 0.35 + (i % 5) * 0.07,
    });
    tmpCol.set(i % 3 === 0 ? '#fff0a8' : '#ff8c38');
    pColors[idx * 3 + 0] = tmpCol.r * 1.3;
    pColors[idx * 3 + 1] = tmpCol.g * 1.25;
    pColors[idx * 3 + 2] = tmpCol.b * 1.1;
    pSizes[idx] = 2.0 + (i % 3) * 0.55;
    pPhases[idx] = phase;
    idx++;
  }

  // B. Floating blush-pink umbrella blossoms & crimson rose petals across sanctuary
  for (let i = 0; i < petalCount; i++) {
    const phase = i / petalCount;
    pMeta.push({
      type: 'petal',
      seed: i * 2.31,
      phase,
      ox: -12.5 + ((i * 7.3) % 10.5),
      oz: 12.0 + ((i * 5.7) % 8.5),
      h: 7.4 + (i % 6) * 0.65,
    });
    tmpCol.set(i % 3 === 0 ? '#ff5978' : '#ffdbe5');
    pColors[idx * 3 + 0] = tmpCol.r;
    pColors[idx * 3 + 1] = tmpCol.g;
    pColors[idx * 3 + 2] = tmpCol.b;
    pSizes[idx] = 2.3 + (i % 2) * 0.6;
    pPhases[idx] = phase;
    idx++;
  }

  // C. Orbiting luminous quartz resonance motes ascending around the Crystal Citadel
  for (let i = 0; i < moteCount; i++) {
    const phase = i / moteCount;
    pMeta.push({
      type: 'mote',
      seed: i * 3.17,
      phase,
      rad: 6.5 + (i % 13) * 1.35,
      hBase: 10.0 + (i % 9) * 3.1,
      speed: 0.18 + (i % 5) * 0.04,
    });
    tmpCol.set(i % 4 === 0 ? '#fff5cc' : '#9ceeff');
    pColors[idx * 3 + 0] = tmpCol.r * 1.25;
    pColors[idx * 3 + 1] = tmpCol.g * 1.25;
    pColors[idx * 3 + 2] = tmpCol.b * 1.25;
    pSizes[idx] = 2.4 + (i % 3) * 0.6;
    pPhases[idx] = phase;
    idx++;
  }

  // D. Gossamer pixel-dotted vapor trails streaming behind each circling citadel skiff
  for (let s = 0; s < skiffConfigs.length; s++) {
    for (let k = 0; k < trailPerSkiff; k++) {
      const lag = (k + 1) * 0.18;
      pMeta.push({
        type: 'trail',
        skiffIdx: s,
        lag,
        fade: 1.0 - k / trailPerSkiff,
      });
      const fade = 1.0 - k / trailPerSkiff;
      pColors[idx * 3 + 0] = 0.85 * fade + 0.15;
      pColors[idx * 3 + 1] = 0.92 * fade + 0.08;
      pColors[idx * 3 + 2] = 1.0 * fade;
      pSizes[idx] = 1.4 + fade * 0.6;
      pPhases[idx] = k * 0.3;
      idx++;
    }
  }

  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
  pGeo.setAttribute('aColor', new THREE.BufferAttribute(pColors, 3));
  pGeo.setAttribute('aSize', new THREE.BufferAttribute(pSizes, 1));
  pGeo.setAttribute('aPhase', new THREE.BufferAttribute(pPhases, 1));

  const particleMat = createPixelParticleMaterial(sharedUniforms);
  const particles = new THREE.Points(pGeo, particleMat);
  particles.frustumCulled = false;
  overlayGroup.add(particles);

  return {
    opaqueGroup,
    overlayGroup,
    orbMaterials,
    glassDomeMat,
    podBasePos,
    update(time) {
      // 1. Slow monumental orbital breathing of the overhead copper megastructure
      megastructure.position.x = -40 + Math.sin(time * 0.08) * 3.0;
      megastructure.position.y = 40 + Math.cos(time * 0.11) * 1.1;
      megastructure.rotation.z = -0.38 + Math.sin(time * 0.07) * 0.018;

      // 2. Bobbing & tilted rotation of the 6 concentric-ringed monolith spheres + synced ground shadows
      for (const entry of orbEntries) {
        const { mesh, cfg, baseY, index } = entry;
        const bob = Math.sin(time * cfg.speed + cfg.seed) * 0.72;
        const y = baseY + bob;
        mesh.position.y = y;
        mesh.rotation.y = cfg.tiltY + time * cfg.speed * 0.25;
        mesh.rotation.x = cfg.tiltX + Math.sin(time * cfg.speed * 0.5 + cfg.seed) * 0.1;
        orbShadowsArray[index].set(cfg.x, y, cfg.z, cfg.r);
      }

      // 3. Moored filigree glass bubble-pod hovering gently off the cliff
      const px = podBasePos.x + Math.sin(time * 0.45) * 0.36;
      const py = podBasePos.y + Math.sin(time * 0.92 + 0.5) * 0.28;
      const pz = podBasePos.z + Math.cos(time * 0.38) * 0.26;
      const pry = -0.82 + Math.sin(time * 0.31) * 0.12;
      const prz = Math.sin(time * 0.62) * 0.045;
      const prx = Math.cos(time * 0.54) * 0.035;
      bubblePodOpaque.position.set(px, py, pz);
      bubblePodOpaque.rotation.set(prx, pry, prz);
      bubblePodOverlay.position.set(px, py, pz);
      bubblePodOverlay.rotation.set(prx, pry, prz);

      // 4. Banked elliptical orbits of the wing-sail skiffs around the Crystal Citadel
      for (const s of skiffs) {
        const { group, cfg } = s;
        const a = time * cfg.speed + cfg.phase;
        const x = CITADEL_CENTER.x + Math.cos(a) * cfg.radX;
        const z = CITADEL_CENTER.z + Math.sin(a) * cfg.radZ;
        const y = cfg.y + Math.sin(a * 2.0 + cfg.phase) * 1.45;
        const nx = CITADEL_CENTER.x + Math.cos(a + 0.04 * Math.sign(cfg.speed)) * cfg.radX;
        const nz = CITADEL_CENTER.z + Math.sin(a + 0.04 * Math.sign(cfg.speed)) * cfg.radZ;
        group.position.set(x, y, z);
        group.lookAt(nx, y, nz);
        group.rotateZ(cfg.speed > 0 ? 0.22 : -0.22); // graceful banking into turn
      }

      // 5. Pastel Moebius swallow-birds swooping & flapping gracefully
      for (const b of birds) {
        const { group, wingL, wingR, cfg } = b;
        const a = time * cfg.speed + cfg.phase;
        const x = cfg.cx + Math.cos(a) * cfg.rx;
        const z = cfg.cz + Math.sin(a * 1.5) * cfg.rz;
        const y = cfg.y + Math.sin(a * 2.0 + cfg.phase) * 1.1;
        const dt = 0.04;
        const nx = cfg.cx + Math.cos(a + dt * cfg.speed) * cfg.rx;
        const nz = cfg.cz + Math.sin((a + dt * cfg.speed) * 1.5) * cfg.rz;
        const ny = cfg.y + Math.sin((a + dt * cfg.speed) * 2.0 + cfg.phase) * 1.1;
        group.position.set(x, y, z);
        group.lookAt(nx, ny, nz);

        // Occasional serene glide punctuated by brisk wingbeats
        const flapCycle = Math.sin(time * 8.5 + cfg.phase * 5.0);
        const glideEnvelope = 0.35 + 0.65 * Math.max(0, Math.sin(time * 0.9 + cfg.phase * 2.0));
        const flap = flapCycle * 0.58 * glideEnvelope;
        wingL.rotation.z = flap;
        wingR.rotation.z = -flap;
      }

      // 6. Update crisp pixel particles
      const posAttr = pGeo.attributes.position;
      for (let i = 0; i < totalParticles; i++) {
        const m = pMeta[i];
        if (m.type === 'ember') {
          const t = (time * m.speed + m.phase) % 1.0;
          const swirl = t * 5.5 + m.seed;
          const rad = m.rad * (1.0 + t * 1.8);
          posAttr.setXYZ(
            i,
            HEARTH_POS.x + Math.cos(swirl) * rad,
            HEARTH_POS.y + t * 4.4,
            HEARTH_POS.z + Math.sin(swirl) * rad
          );
        } else if (m.type === 'petal') {
          const t = (time * 0.14 + m.phase) % 1.0;
          const driftX = m.ox + Math.sin(time * 0.6 + m.seed) * 1.8 + t * 4.2;
          const driftZ = m.oz + Math.cos(time * 0.5 + m.seed) * 1.4 - t * 2.8;
          const driftY = m.h + Math.sin(time * 1.3 + m.seed) * 0.55 - t * 2.4;
          posAttr.setXYZ(i, driftX, driftY, driftZ);
        } else if (m.type === 'mote') {
          const a = time * m.speed + m.seed;
          const rise = ((time * 0.08 + m.phase) % 1.0) * 16.0;
          posAttr.setXYZ(
            i,
            CITADEL_CENTER.x + Math.cos(a) * m.rad,
            m.hBase + rise,
            CITADEL_CENTER.z + Math.sin(a) * m.rad
          );
        } else {
          const sc = skiffConfigs[m.skiffIdx];
          const tPast = time - m.lag;
          const a = tPast * sc.speed + sc.phase;
          posAttr.setXYZ(
            i,
            CITADEL_CENTER.x + Math.cos(a) * sc.radX,
            sc.y + Math.sin(a * 2.0 + sc.phase) * 1.45 + 0.12,
            CITADEL_CENTER.z + Math.sin(a) * sc.radZ
          );
        }
      }
      posAttr.needsUpdate = true;
    },
  };
}
