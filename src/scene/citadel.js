import * as THREE from 'three';
import { getTerrainHeight, CITADEL_CENTER } from './terrain.js';
import {
  createCrystalMaterial,
  createSurfaceMaterial,
  createEmissiveSolidMaterial,
} from '../shaders/surfaceShaders.js';

/**
 * Sculpt an authentic, chiseled asymmetric quartz crystal prism with angled pyramidal crown
 */
function createQuartzPrismGeometry(radius, shaftHeight, tipHeight, sides = 6, seed = 0) {
  const geo = new THREE.BufferGeometry();
  const verts = [];
  const uvs = [];
  const ringBot = [];
  const ringTop = [];

  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    const wobble = 0.84 + 0.32 * Math.abs(Math.sin(i * 2.17 + seed * 3.1));
    const rx = Math.cos(a) * radius * wobble;
    const rz = Math.sin(a) * radius * wobble;
    ringBot.push(new THREE.Vector3(rx * 1.18, 0, rz * 1.18));
    // Slight uneven shoulder height for authentic natural crystal cleavage!
    const shoulderOffset = Math.sin(a * 2.0 + seed) * tipHeight * 0.18;
    ringTop.push(new THREE.Vector3(rx * 0.92, shaftHeight + shoulderOffset, rz * 0.92));
  }

  // Offset pyramidal apex slightly for sculptural elegance
  const apex = new THREE.Vector3(
    Math.sin(seed * 1.7) * radius * 0.24,
    shaftHeight + tipHeight,
    Math.cos(seed * 2.3) * radius * 0.24
  );

  const pushTri = (a, b, c) => {
    verts.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    uvs.push(0, 0, 1, 0, 0.5, 1);
  };

  for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides;
    // Prism side quad (2 tris)
    pushTri(ringBot[i], ringBot[next], ringTop[next]);
    pushTri(ringBot[i], ringTop[next], ringTop[i]);
    // Pyramidal crown facet
    pushTri(ringTop[i], ringTop[next], apex);
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Build the monumental midground & horizon architecture:
 *  1. The Astrolith — Colossal Faceted Quartz Crystal Citadel on Obsidian Crag (Image 7)
 *  2. Distant Robert McCall Soaring Golden-Ivory Futurist Spire City (Image 6)
 */
export function buildCitadelAndHorizon(sharedUniforms) {
  const group = new THREE.Group();
  const crystalMaterials = [];

  // =========================================================================
  // 1. THE ASTROLITH — COLOSSAL CRYSTAL CITADEL (Image 7 centerpiece!)
  // =========================================================================
  const citadelGroup = new THREE.Group();
  const cX = CITADEL_CENTER.x;
  const cZ = CITADEL_CENTER.z;
  const cY = getTerrainHeight(cX, cZ);
  citadelGroup.position.set(cX, cY - 1.4, cZ);

  const spires = [
    // Hero central twin quartz monoliths
    { x: -1.4, z: 0.4, r: 3.1, h: 26.0, tip: 7.2, sides: 6, tiltX: -0.04, tiltZ: 0.05, seed: 1.1 },
    { x: 2.8, z: -1.2, r: 3.5, h: 21.5, tip: 6.4, sides: 6, tiltX: 0.05, tiltZ: -0.07, seed: 2.3 },
    // Mid-height flanking cathedral crystal columns
    { x: -5.8, z: 2.6, r: 2.35, h: 15.0, tip: 4.5, sides: 6, tiltX: 0.09, tiltZ: 0.14, seed: 3.4 },
    { x: 6.6, z: 1.8, r: 2.2, h: 13.8, tip: 4.1, sides: 5, tiltX: 0.08, tiltZ: -0.16, seed: 4.5 },
    { x: 0.4, z: 4.8, r: 2.4, h: 12.6, tip: 3.8, sides: 6, tiltX: 0.15, tiltZ: 0.02, seed: 5.6 },
    { x: -3.2, z: -4.4, r: 2.6, h: 17.5, tip: 5.0, sides: 6, tiltX: -0.12, tiltZ: 0.09, seed: 6.7 },
    { x: 4.6, z: -5.2, r: 2.1, h: 14.2, tip: 4.2, sides: 5, tiltX: -0.14, tiltZ: -0.11, seed: 7.8 },
    // Outer crystalline buttress shards erupting around crag flanks
    { x: -9.4, z: 0.2, r: 1.7, h: 9.8, tip: 3.1, sides: 5, tiltX: 0.06, tiltZ: 0.26, seed: 8.9 },
    { x: 9.8, z: -1.6, r: 1.65, h: 9.2, tip: 2.9, sides: 5, tiltX: -0.08, tiltZ: -0.28, seed: 9.1 },
    { x: -4.8, z: 7.2, r: 1.55, h: 7.6, tip: 2.5, sides: 6, tiltX: 0.26, tiltZ: 0.14, seed: 10.2 },
    { x: 3.8, z: 6.8, r: 1.5, h: 7.2, tip: 2.4, sides: 5, tiltX: 0.24, tiltZ: -0.15, seed: 11.3 },
    { x: -8.2, z: -5.4, r: 1.6, h: 10.2, tip: 3.0, sides: 6, tiltX: -0.22, tiltZ: 0.22, seed: 12.4 },
    { x: 8.4, z: -5.8, r: 1.5, h: 8.6, tip: 2.8, sides: 5, tiltX: -0.2, tiltZ: -0.24, seed: 13.5 },
    // Low luminous ground shards for silhouette texture
    { x: -1.8, z: 8.4, r: 1.1, h: 4.8, tip: 1.8, sides: 5, tiltX: 0.34, tiltZ: 0.08, seed: 14.6 },
    { x: 6.4, z: 5.5, r: 1.05, h: 4.5, tip: 1.6, sides: 5, tiltX: 0.28, tiltZ: -0.28, seed: 15.7 },
    { x: -10.8, z: 4.4, r: 1.1, h: 5.2, tip: 1.9, sides: 5, tiltX: 0.22, tiltZ: 0.35, seed: 16.8 },
  ];

  for (let i = 0; i < spires.length; i++) {
    const s = spires[i];
    const mat = createCrystalMaterial(sharedUniforms, {
      baseY: 0,
      heightScale: s.h + s.tip,
      pulseOffset: i * 0.72,
    });
    crystalMaterials.push(mat);

    const mesh = new THREE.Mesh(
      createQuartzPrismGeometry(s.r, s.h, s.tip, s.sides, s.seed),
      mat
    );
    // Ground each spire cleanly relative to crag slope
    const localWorldY = getTerrainHeight(cX + s.x, cZ + s.z);
    mesh.position.set(s.x, localWorldY - cY - 0.6, s.z);
    mesh.rotation.set(s.tiltX, s.seed * 0.9, s.tiltZ);
    citadelGroup.add(mesh);
  }

  // Tiny warm amber sanctuary beacon pylons near the citadel crag foot (monumental scale cues!)
  const pylonBeaconMat = createEmissiveSolidMaterial(sharedUniforms, {
    color: '#ffc670',
    intensity: 1.8,
    pulseSpeed: 2.4,
    pulseAmt: 0.2,
  });
  for (const [px, pz] of [[-5.2, 10.6], [4.5, 10.2], [0.2, 11.4]]) {
    const py = getTerrainHeight(cX + px, cZ + pz) - cY + 1.4;
    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), pylonBeaconMat);
    beacon.position.set(px, py + 0.9, pz);
    citadelGroup.add(beacon);
  }

  group.add(citadelGroup);

  // =========================================================================
  // 2. DISTANT ROBERT McCALL SOARING GOLDEN-IVORY SPIRE CITY (Image 6!)
  // =========================================================================
  const spireCityMat = createSurfaceMaterial(sharedUniforms, {
    color: '#f5c97a',
    shadowColor: '#4a3d6e',
    accentColor: '#ffe7a6',
    rimColor: '#fff6d6',
    rimStrength: 0.42,
    celSteps: 4.0,
    flatness: 0.76,
    patternMode: 6.0,
  });

  const cityX = 48.0;
  const cityZ = -104.0;
  const cityBaseY = getTerrainHeight(cityX, cityZ) - 2.0;
  const spireCity = new THREE.Group();
  spireCity.position.set(cityX, cityBaseY, cityZ);

  // Tapered stepped futurist towers
  const towerSpecs = [
    { x: 0, z: 0, rBot: 3.4, rTop: 0.45, h: 48, sides: 6 },
    { x: -9.5, z: 4.5, rBot: 2.6, rTop: 0.35, h: 36, sides: 6 },
    { x: 8.8, z: -2.0, rBot: 2.8, rTop: 0.4, h: 41, sides: 8 },
    { x: -17.0, z: 8.0, rBot: 2.1, rTop: 0.3, h: 27, sides: 5 },
    { x: 16.5, z: 4.5, rBot: 2.2, rTop: 0.35, h: 31, sides: 6 },
    { x: -4.2, z: -6.5, rBot: 2.5, rTop: 0.3, h: 39, sides: 6 },
    { x: 4.8, z: 7.5, rBot: 1.8, rTop: 0.25, h: 24, sides: 6 },
    { x: 24.0, z: 9.0, rBot: 1.9, rTop: 0.28, h: 22, sides: 6 },
    { x: -24.5, z: 12.0, rBot: 1.7, rTop: 0.25, h: 19, sides: 5 },
  ];

  for (const t of towerSpecs) {
    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(t.rTop, t.rBot, t.h, t.sides),
      spireCityMat
    );
    tower.position.set(t.x, t.h * 0.5, t.z);
    spireCity.add(tower);

    // Needle antenna finial
    const needle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.24, t.h * 0.28, 5),
      spireCityMat
    );
    needle.position.set(t.x, t.h + t.h * 0.14, t.z);
    spireCity.add(needle);
  }

  // Cantilevered Robert McCall saucer sky-decks & golden ring viaducts!
  const deckSpecs = [
    { x: 0, y: 18, z: 0, r: 9.8, h: 1.3 },
    { x: 0, y: 29, z: 0, r: 6.4, h: 1.0 },
    { x: 8.8, y: 22, z: -2.0, r: 6.2, h: 1.0 },
    { x: -9.5, y: 16, z: 4.5, r: 5.8, h: 1.1 },
    { x: 16.5, y: 14, z: 4.5, r: 5.2, h: 0.9 },
  ];
  for (const d of deckSpecs) {
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(d.r, d.r * 0.58, d.h, 12), spireCityMat);
    deck.position.set(d.x, d.y, d.z);
    spireCity.add(deck);
  }

  // Hovering luminous saucer-deck / orbital station flanking the golden city right (Image 6!)
  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.42, 6, 20), spireCityMat);
  haloRing.position.set(14.5, 34.5, -4.0);
  haloRing.rotation.set(1.18, 0.35, 0.22);
  spireCity.add(haloRing);

  const cityGlowMat = createEmissiveSolidMaterial(sharedUniforms, {
    color: '#ffe594',
    intensity: 1.55,
    pulseSpeed: 1.8,
    pulseAmt: 0.12,
  });
  const citySunBeacon = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), cityGlowMat);
  citySunBeacon.position.set(14.5, 34.5, -4.0);
  spireCity.add(citySunBeacon);

  group.add(spireCity);

  return {
    group,
    crystalMaterials,
    spireCityMat,
    haloRing,
    update(time) {
      haloRing.rotation.z = 0.22 + time * 0.14;
    },
  };
}
