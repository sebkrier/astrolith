import * as THREE from 'three';
import { getTerrainHeight, HEARTH_POS } from './terrain.js';
import {
  createSurfaceMaterial,
  createCrystalMaterial,
  createEmissiveSolidMaterial,
  createFlameMaterial,
} from '../shaders/surfaceShaders.js';

/**
 * Helper to create a crisp low-poly pointed Persian arch wall panel
 */
function createPointedArchGeometry(width, height, archW, archH, depth) {
  const shape = new THREE.Shape();
  const hw = width * 0.5;
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, height);
  shape.lineTo(-hw, height);
  shape.closePath();

  const hole = new THREE.Path();
  const ahw = archW * 0.5;
  const springY = archH * 0.56;
  hole.moveTo(-ahw, 0);
  hole.lineTo(-ahw, springY);
  hole.quadraticCurveTo(-ahw * 0.85, archH * 0.86, 0, archH);
  hole.quadraticCurveTo(ahw * 0.85, archH * 0.86, ahw, springY);
  hole.lineTo(ahw, 0);
  hole.closePath();
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 1,
    curveSegments: 6,
  });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

/**
 * Helper to create a ribbed Persian ogee onion dome (Image 2)
 */
function createPersianDomeGeometry(radius, height, radialSegments = 14) {
  const pts = [
    new THREE.Vector2(radius * 0.82, 0.0),
    new THREE.Vector2(radius * 0.98, height * 0.16),
    new THREE.Vector2(radius * 1.03, height * 0.36),
    new THREE.Vector2(radius * 0.90, height * 0.58),
    new THREE.Vector2(radius * 0.58, height * 0.78),
    new THREE.Vector2(radius * 0.22, height * 0.92),
    new THREE.Vector2(0.02, height),
  ];
  return new THREE.LatheGeometry(pts, radialSegments);
}

/**
 * Build the foreground Terracotta & Turquoise Sanctuary Promontory:
 *  - Persian turquoise-domed shrine + slender minaret + sandstone archways (Image 2)
 *  - Stepped sandstone overlook stairs, crimson banners, gargoyle finial, glowing pink orb pedestal (Image 1)
 *  - Blossoming Moebius two-tone umbrella tree + resting traveler + towering plum cypresses (Image 3)
 *  - Climbing crimson rose bushes (Image 2)
 *  - Warm firelit ritual hearth + levitating crystal + meditating apprentice & hooded sage (Image 7)
 */
export function buildSanctuary(sharedUniforms) {
  const opaqueGroup = new THREE.Group();
  const overlayGroup = new THREE.Group();

  // Shared handcrafted materials
  const sandstoneMat = createSurfaceMaterial(sharedUniforms, {
    color: '#d9b584',
    shadowColor: '#362d54',
    accentColor: '#487a68', // subtle weathered moss
    rimColor: '#ffe0a8',
    rimStrength: 0.24,
    celSteps: 4.0,
    flatness: 0.85,
    patternMode: 1.0,
  });

  const warmWoodMat = createSurfaceMaterial(sharedUniforms, {
    color: '#6b3e2e',
    shadowColor: '#221528',
    rimColor: '#e89b66',
    rimStrength: 0.16,
    celSteps: 3.0,
    flatness: 0.8,
  });

  const turquoiseMat = createSurfaceMaterial(sharedUniforms, {
    color: '#2bb8b8',
    shadowColor: '#133d57',
    accentColor: '#177582',
    rimColor: '#9cfaf2',
    rimStrength: 0.36,
    celSteps: 4.0,
    flatness: 0.62,
    patternMode: 2.0,
  });

  const brassGoldMat = createSurfaceMaterial(sharedUniforms, {
    color: '#f2c15a',
    shadowColor: '#593b28',
    rimColor: '#fff6cc',
    rimStrength: 0.45,
    celSteps: 3.0,
    flatness: 0.55,
    emissiveGain: 0.12,
  });

  const bannerMat = createSurfaceMaterial(sharedUniforms, {
    color: '#c93832',
    shadowColor: '#3b1429',
    rimColor: '#ff9066',
    rimStrength: 0.25,
    celSteps: 3.0,
    flatness: 0.65,
    doubleSide: true,
    swayAmp: 0.16,
    swayFreq: 2.4,
  });

  const treeBarkMat = createSurfaceMaterial(sharedUniforms, {
    color: '#737096',
    shadowColor: '#232240',
    rimColor: '#d9c6e8',
    rimStrength: 0.22,
    celSteps: 3.0,
    flatness: 0.78,
  });

  // Iconic Moebius two-tone tree foliage (blush-pink top / periwinkle shadow underside!)
  const umbrellaFoliageMat = createSurfaceMaterial(sharedUniforms, {
    color: '#f7cfd6', // sunlit sakura/blush crown
    shadowColor: '#485282',
    accentColor: '#8ba2cf', // cool periwinkle underside!
    rimColor: '#fff2f5',
    rimStrength: 0.32,
    celSteps: 3.0,
    flatness: 0.72,
    patternMode: 3.0,
    swayAmp: 0.08,
    swayFreq: 1.5,
  });

  const cypressMat = createSurfaceMaterial(sharedUniforms, {
    color: '#8f6b8a',
    shadowColor: '#2c2247',
    accentColor: '#5e4569',
    rimColor: '#d8b4cc',
    rimStrength: 0.22,
    celSteps: 3.0,
    flatness: 0.75,
    patternMode: 3.0,
    swayAmp: 0.06,
    swayFreq: 1.1,
  });

  const roseLeafMat = createSurfaceMaterial(sharedUniforms, {
    color: '#2e6b58',
    shadowColor: '#122c38',
    accentColor: '#1e4d47',
    rimColor: '#76c29a',
    rimStrength: 0.22,
    celSteps: 3.0,
    flatness: 0.8,
    swayAmp: 0.05,
    swayFreq: 1.8,
  });

  const roseBloomMat = createSurfaceMaterial(sharedUniforms, {
    color: '#e6495c',
    shadowColor: '#591632',
    accentColor: '#ff8da1',
    rimColor: '#ffc4cf',
    rimStrength: 0.34,
    celSteps: 3.0,
    flatness: 0.7,
    patternMode: 3.0,
    swayAmp: 0.055,
    swayFreq: 1.85,
  });

  // =========================================================================
  // 1. TURQUOISE-DOMED COURTYARD SHRINE & SLENDER MINARET (Image 2)
  // =========================================================================
  const shrineX = -16.4;
  const shrineZ = 17.2;
  const shrineY = getTerrainHeight(shrineX, shrineZ);
  const shrine = new THREE.Group();
  shrine.position.set(shrineX, shrineY - 0.15, shrineZ);
  shrine.rotation.y = 0.58; // Angled warmly toward courtyard & overlook

  // Stepped foundation plinth
  const plinthA = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.55, 6.2), sandstoneMat);
  plinthA.position.y = 0.27;
  shrine.add(plinthA);
  const plinthB = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.45, 5.5), sandstoneMat);
  plinthB.position.y = 0.72;
  shrine.add(plinthB);

  // Main sandstone sanctuary cube with recessed pointed arch facades
  const coreBox = new THREE.Mesh(new THREE.BoxGeometry(4.9, 3.6, 4.4), sandstoneMat);
  coreBox.position.y = 2.7;
  shrine.add(coreBox);

  // Front pointed archway facade & dark wooden doorway
  const frontArch = new THREE.Mesh(createPointedArchGeometry(5.3, 3.9, 2.15, 3.1, 0.55), sandstoneMat);
  frontArch.position.set(0, 0.9, 2.35);
  shrine.add(frontArch);

  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.8, 0.18), warmWoodMat);
  doorPanel.position.set(0, 2.25, 2.15);
  shrine.add(doorPanel);

  // Turquoise glazed tympanum tile strip above arch
  const tileFrieze = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.42, 4.85), turquoiseMat);
  tileFrieze.position.y = 4.65;
  shrine.add(tileFrieze);

  // Octagonal drum supporting the ribbed turquoise ogee dome
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.35, 1.15, 10), turquoiseMat);
  drum.position.y = 5.38;
  shrine.add(drum);

  const drumTrim = new THREE.Mesh(new THREE.CylinderGeometry(2.38, 2.38, 0.2, 10), brassGoldMat);
  drumTrim.position.y = 4.92;
  shrine.add(drumTrim);

  // Glazed turquoise Persian onion dome!
  const dome = new THREE.Mesh(createPersianDomeGeometry(2.25, 3.35, 14), turquoiseMat);
  dome.position.y = 5.88;
  shrine.add(dome);

  // Gilded multi-tier finial spire atop the dome
  const finialStem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 1.55, 6), brassGoldMat);
  finialStem.position.y = 9.85;
  shrine.add(finialStem);
  const finialOrbA = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), brassGoldMat);
  finialOrbA.position.y = 9.55;
  shrine.add(finialOrbA);
  const finialOrbB = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), brassGoldMat);
  finialOrbB.position.y = 10.1;
  shrine.add(finialOrbB);

  // Slender turquoise & ochre minaret standing beside the shrine
  const minaret = new THREE.Group();
  minaret.position.set(3.4, 0.0, -1.6);
  const minBase = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.2, 1.5), sandstoneMat);
  minBase.position.y = 1.1;
  minaret.add(minBase);
  const minShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.68, 7.6, 8), turquoiseMat);
  minShaft.position.y = 5.9;
  minaret.add(minShaft);
  const minBalcony = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.62, 0.55, 8), sandstoneMat);
  minBalcony.position.y = 9.45;
  minaret.add(minBalcony);
  const minRing = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 0.98, 0.16, 8), brassGoldMat);
  minRing.position.y = 9.75;
  minaret.add(minRing);
  const minLantern = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 1.4, 8), sandstoneMat);
  minLantern.position.y = 10.4;
  minaret.add(minLantern);
  const minCap = new THREE.Mesh(createPersianDomeGeometry(0.56, 1.25, 8), turquoiseMat);
  minCap.position.y = 11.0;
  minaret.add(minCap);
  const minFinial = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.9, 5), brassGoldMat);
  minFinial.position.y = 12.6;
  minaret.add(minFinial);
  shrine.add(minaret);

  // Fluttering crimson banners flanking the shrine doorway (Image 1 nod!)
  for (const side of [-1, 1]) {
    const bannerGeo = new THREE.PlaneGeometry(0.55, 2.4, 2, 6);
    const bPos = bannerGeo.attributes.position;
    // Taper tattered lower edge
    for (let i = 0; i < bPos.count; i++) {
      if (bPos.getY(i) < -0.9) {
        bPos.setY(i, bPos.getY(i) - Math.abs(bPos.getX(i)) * 0.7);
      }
    }
    bannerGeo.computeVertexNormals();
    const banner = new THREE.Mesh(bannerGeo, bannerMat);
    banner.position.set(side * 1.95, 3.1, 2.74);
    shrine.add(banner);
  }

  // Warm interior glow tucked inside the arched doorway
  const doorLanternMat = createEmissiveSolidMaterial(sharedUniforms, {
    color: '#ffba66',
    intensity: 1.35,
    pulseSpeed: 2.2,
    pulseAmt: 0.1,
  });
  const doorLamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), doorLanternMat);
  doorLamp.position.set(0, 3.25, 2.38);
  shrine.add(doorLamp);

  opaqueGroup.add(shrine);

  // =========================================================================
  // 2. STEPPED SANDSTONE ARCHWAY, BALUSTRADE, GARGOYLE & PINK ORB PEDESTAL (Image 1)
  // =========================================================================
  const archX = -11.5;
  const archZ = 19.6;
  const archY = getTerrainHeight(archX, archZ);
  const ruinArch = new THREE.Group();
  ruinArch.position.set(archX, archY - 0.1, archZ);
  ruinArch.rotation.y = 0.92;
  const archWall = new THREE.Mesh(createPointedArchGeometry(4.2, 4.1, 2.3, 3.2, 0.7), sandstoneMat);
  ruinArch.add(archWall);
  // Broken stepped parapet stones atop archway
  for (let i = -2; i <= 2; i++) {
    const stone = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42 + (Math.abs(i) % 2) * 0.2, 0.78), sandstoneMat);
    stone.position.set(i * 0.78, 4.25, 0);
    ruinArch.add(stone);
  }
  opaqueGroup.add(ruinArch);

  // Carved sandstone steps descending toward the overlook hearth
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const sx = -9.6 + t * 3.8;
    const sz = 14.5 - t * 2.2;
    const sy = getTerrainHeight(sx, sz);
    const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.34, 0.95), sandstoneMat);
    stepMesh.position.set(sx, sy + 0.04, sz);
    stepMesh.rotation.y = 0.54;
    opaqueGroup.add(stepMesh);
  }

  // Low weathered cliff parapet wall & sculpted winged guardian gargoyle (Image 1)
  const wallX = -7.6;
  const wallZ = 11.4;
  const wallY = getTerrainHeight(wallX, wallZ);
  const parapet = new THREE.Group();
  parapet.position.set(wallX, wallY - 0.1, wallZ);
  parapet.rotation.y = 0.25;
  const wallBlock = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.95, 0.62), sandstoneMat);
  wallBlock.position.y = 0.45;
  parapet.add(wallBlock);
  const pillarEnd = new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.35, 0.88), sandstoneMat);
  pillarEnd.position.set(-1.75, 0.65, 0);
  parapet.add(pillarEnd);

  // Tiny faceted stone gargoyle perched on the pillar
  const gargoyle = new THREE.Group();
  gargoyle.position.set(-1.75, 1.48, 0);
  const gBody = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), sandstoneMat);
  gBody.scale.set(0.85, 1.15, 1.0);
  gargoyle.add(gBody);
  const gWingGeo = new THREE.ConeGeometry(0.32, 0.75, 3);
  for (const s of [-1, 1]) {
    const w = new THREE.Mesh(gWingGeo, sandstoneMat);
    w.position.set(s * 0.28, 0.24, -0.06);
    w.rotation.set(-0.35, 0, -s * 0.95);
    gargoyle.add(w);
  }
  parapet.add(gargoyle);
  opaqueGroup.add(parapet);

  // Carved stone lantern pedestal holding a glowing rose-pink mystic orb (Image 1 right side!)
  const orbPedX = -6.0;
  const orbPedZ = 14.4;
  const orbPedY = getTerrainHeight(orbPedX, orbPedZ);
  const pedestal = new THREE.Group();
  pedestal.position.set(orbPedX, orbPedY - 0.05, orbPedZ);
  const pedBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.52, 1.25, 6), sandstoneMat);
  pedBase.position.y = 0.62;
  pedestal.add(pedBase);
  const pedCup = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.22, 0.28, 6), brassGoldMat);
  pedCup.position.y = 1.32;
  pedestal.add(pedCup);
  const pinkOrbMat = createEmissiveSolidMaterial(sharedUniforms, {
    color: '#ff96c8',
    intensity: 1.55,
    pulseSpeed: 2.8,
    pulseAmt: 0.14,
  });
  const pinkOrb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), pinkOrbMat);
  pinkOrb.position.y = 1.72;
  pedestal.add(pinkOrb);
  opaqueGroup.add(pedestal);

  // =========================================================================
  // 3. BLOSSOMING MOEBIUS UMBRELLA TREE, RESTING TRAVELER & CYPRESSES (Image 3)
  // =========================================================================
  const treeX = -10.4;
  const treeZ = 15.6;
  const treeY = getTerrainHeight(treeX, treeZ);
  const tree = new THREE.Group();
  tree.position.set(treeX, treeY - 0.08, treeZ);

  // Graceful leaning trunk + forked branches
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.42, 2.75, 7), treeBarkMat);
  trunk.position.set(0.12, 1.35, 0);
  trunk.rotation.z = -0.14;
  tree.add(trunk);

  const branches = [
    { x: 0.9, y: 2.95, z: 0.35, rz: -0.68, rx: 0.24, len: 2.1, rTop: 0.09, rBot: 0.17 },
    { x: -0.65, y: 2.9, z: -0.25, rz: 0.58, rx: -0.18, len: 1.95, rTop: 0.08, rBot: 0.16 },
    { x: 0.25, y: 3.1, z: -0.78, rz: -0.15, rx: -0.62, len: 1.85, rTop: 0.08, rBot: 0.15 },
    { x: 0.15, y: 3.05, z: 0.82, rz: -0.1, rx: 0.58, len: 1.75, rTop: 0.08, rBot: 0.15 },
  ];
  for (const b of branches) {
    const br = new THREE.Mesh(new THREE.CylinderGeometry(b.rTop, b.rBot, b.len, 6), treeBarkMat);
    br.position.set(b.x, b.y, b.z);
    br.rotation.set(b.rx, 0, b.rz);
    tree.add(br);
  }

  // Broad, sculpted Moebius umbrella canopy composed of overlapping flattened blossom puffs
  const puffGeo = new THREE.IcosahedronGeometry(1.0, 1);
  const canopyPuffs = [
    { x: 0.25, y: 4.15, z: 0.0, sx: 2.55, sy: 0.95, sz: 2.2 },
    { x: 1.75, y: 3.92, z: 0.55, sx: 1.75, sy: 0.72, sz: 1.55 },
    { x: -1.45, y: 3.88, z: -0.35, sx: 1.85, sy: 0.74, sz: 1.65 },
    { x: 0.45, y: 3.95, z: -1.55, sx: 1.65, sy: 0.7, sz: 1.45 },
    { x: 0.1, y: 3.9, z: 1.55, sx: 1.6, sy: 0.68, sz: 1.4 },
    { x: 2.6, y: 3.72, z: -0.45, sx: 1.25, sy: 0.54, sz: 1.15 },
    { x: -2.35, y: 3.68, z: 0.65, sx: 1.3, sy: 0.56, sz: 1.15 },
    { x: -0.55, y: 4.48, z: 0.25, sx: 1.55, sy: 0.65, sz: 1.35 },
    { x: 1.05, y: 4.42, z: -0.35, sx: 1.45, sy: 0.62, sz: 1.3 },
  ];
  for (const p of canopyPuffs) {
    const puff = new THREE.Mesh(puffGeo, umbrellaFoliageMat);
    puff.position.set(p.x, p.y, p.z);
    puff.scale.set(p.sx, p.sy, p.sz);
    tree.add(puff);
  }

  // Lone resting cloaked traveler seated peacefully against the tree trunk (Image 3!)
  const cloakMat = createSurfaceMaterial(sharedUniforms, {
    color: '#9e725c',
    shadowColor: '#2a2245',
    rimColor: '#ffd4a3',
    rimStrength: 0.26,
    celSteps: 3.0,
    flatness: 0.78,
  });
  const traveler = new THREE.Group();
  traveler.position.set(0.62, 0.08, 0.35);
  traveler.rotation.y = 0.65;
  const travTorso = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.78, 6), cloakMat);
  travTorso.position.set(0, 0.42, 0);
  travTorso.rotation.x = 0.18;
  traveler.add(travTorso);
  const travKnees = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), cloakMat);
  travKnees.position.set(0, 0.22, 0.28);
  travKnees.scale.set(0.9, 0.75, 1.1);
  traveler.add(travKnees);
  const travHead = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 1), cloakMat);
  travHead.position.set(0, 0.86, 0.06);
  traveler.add(travHead);
  // Wide Moebius traveler hat brim
  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.05, 8), cloakMat);
  hatBrim.position.set(0, 0.94, 0.06);
  hatBrim.rotation.x = -0.14;
  traveler.add(hatBrim);
  tree.add(traveler);

  // Tiny pale-coral glowing mushrooms nestled beside the tree roots (Image 3!)
  const mushCapMat = createEmissiveSolidMaterial(sharedUniforms, {
    color: '#ffbe9e',
    intensity: 0.85,
    pulseSpeed: 1.9,
    pulseAmt: 0.12,
  });
  for (const [mx, mz, sc] of [[0.9, 0.85, 1.0], [1.15, 0.68, 0.68], [-0.75, 0.9, 0.8]]) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * sc, 0.04 * sc, 0.22 * sc, 5), treeBarkMat);
    stem.position.set(mx, 0.11 * sc, mz);
    tree.add(stem);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.15 * sc, 0.12 * sc, 6), mushCapMat);
    cap.position.set(mx, 0.24 * sc, mz);
    tree.add(cap);
  }

  opaqueGroup.add(tree);

  // Towering slender plum-violet Moebius cypress spires behind the sanctuary (Image 3)
  const cypressPts = [
    new THREE.Vector2(0.12, 0.0),
    new THREE.Vector2(0.75, 0.7),
    new THREE.Vector2(0.95, 2.2),
    new THREE.Vector2(0.78, 4.6),
    new THREE.Vector2(0.42, 6.8),
    new THREE.Vector2(0.04, 8.6),
  ];
  const cypressGeo = new THREE.LatheGeometry(cypressPts, 8);
  const cypressPlacements = [
    { x: -20.8, z: 12.2, s: 1.18 },
    { x: -19.2, z: 10.6, s: 0.88 },
    { x: -22.8, z: 15.6, s: 1.02 },
    { x: -14.8, z: 22.8, s: 0.92 },
  ];
  for (const cp of cypressPlacements) {
    const cy = getTerrainHeight(cp.x, cp.z);
    const trunkC = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.1, 6), treeBarkMat);
    trunkC.position.set(cp.x, cy + 0.45, cp.z);
    opaqueGroup.add(trunkC);

    const cyp = new THREE.Mesh(cypressGeo, cypressMat);
    cyp.position.set(cp.x, cy + 0.65, cp.z);
    cyp.scale.setScalar(cp.s);
    opaqueGroup.add(cyp);
  }

  // =========================================================================
  // 4. LUSH CLIMBING CRIMSON ROSE BUSHES (Image 2)
  // =========================================================================
  const roseClusters = [
    { x: -13.2, z: 15.8, r: 1.15 },
    { x: -12.1, z: 17.8, r: 1.05 },
    { x: -14.5, z: 13.8, r: 1.25 },
    { x: -8.6, z: 17.4, r: 0.95 },
    { x: -8.8, z: 12.6, r: 0.9 },
    { x: -17.5, z: 14.1, r: 1.1 },
  ];
  const leafBushGeo = new THREE.DodecahedronGeometry(1.0, 0);
  const roseGeo = new THREE.IcosahedronGeometry(0.24, 0);

  for (let idx = 0; idx < roseClusters.length; idx++) {
    const rc = roseClusters[idx];
    const ry = getTerrainHeight(rc.x, rc.z);
    const bushGroup = new THREE.Group();
    bushGroup.position.set(rc.x, ry + 0.2, rc.z);

    // 3 overlapping dark emerald leaf mounds
    for (let k = 0; k < 3; k++) {
      const ang = (k / 3) * Math.PI * 2 + idx;
      const leaf = new THREE.Mesh(leafBushGeo, roseLeafMat);
      leaf.position.set(Math.cos(ang) * 0.42 * rc.r, 0.25 + (k % 2) * 0.22, Math.sin(ang) * 0.42 * rc.r);
      leaf.scale.set(0.75 * rc.r, 0.58 * rc.r, 0.72 * rc.r);
      bushGroup.add(leaf);
    }

    // 4-5 faceted crimson & coral rose blossoms nestled in the foliage
    for (let b = 0; b < 5; b++) {
      const ang = (b / 5) * Math.PI * 2 + idx * 1.3;
      const rad = (0.35 + (b % 2) * 0.38) * rc.r;
      const rose = new THREE.Mesh(roseGeo, roseBloomMat);
      rose.position.set(Math.cos(ang) * rad, 0.52 + (b % 3) * 0.2, Math.sin(ang) * rad);
      rose.scale.setScalar(0.85 + (b % 2) * 0.35);
      rose.rotation.set(b * 0.6, ang, b * 0.4);
      bushGroup.add(rose);
    }
    opaqueGroup.add(bushGroup);
  }

  // =========================================================================
  // 5. FIRELIT RITUAL HEARTH, LEVITATING CRYSTAL, APPRENTICE & HOODED SAGE (Image 7!)
  // =========================================================================
  const hX = HEARTH_POS.x;
  const hZ = HEARTH_POS.z;
  const hY = getTerrainHeight(hX, hZ);
  HEARTH_POS.y = hY + 0.68;

  const hearthGroup = new THREE.Group();
  hearthGroup.position.set(hX, hY, hZ);

  // Ring of 9 weathered hearth stones
  const stoneGeo = new THREE.DodecahedronGeometry(0.24, 0);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const st = new THREE.Mesh(stoneGeo, sandstoneMat);
    st.position.set(Math.cos(a) * 0.82, 0.14, Math.sin(a) * 0.82);
    st.scale.set(1.2, 0.65, 0.95);
    st.rotation.y = a;
    hearthGroup.add(st);
  }

  // Crossed firewood logs
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI + 0.25;
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.15, 5), warmWoodMat);
    log.position.set(Math.cos(a) * 0.12, 0.24, Math.sin(a) * 0.12);
    log.rotation.set(Math.PI * 0.42, a, 0.22);
    hearthGroup.add(log);
  }

  // Blazing glowing ember core (in opaqueGroup -> writes directly to MRT gEmissive for lush warm halation!)
  const emberMat = createEmissiveSolidMaterial(sharedUniforms, {
    color: '#ff9630',
    intensity: 2.2,
    pulseSpeed: 10.0,
    pulseAmt: 0.22,
  });
  const emberCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 0), emberMat);
  emberCore.position.y = 0.34;
  emberCore.scale.set(1.1, 0.72, 1.1);
  hearthGroup.add(emberCore);

  // Stylized dancing flame tongues (in overlayGroup, exact world coords matching hearthGroup!)
  const flamesGroup = new THREE.Group();
  flamesGroup.position.set(hX, hY + 0.18, hZ);
  const flameSpecs = [
    { x: 0, z: 0, r: 0.42, h: 1.48, seed: 0.0 },
    { x: 0.18, z: -0.1, r: 0.28, h: 1.05, seed: 1.9 },
    { x: -0.18, z: 0.12, r: 0.26, h: 0.96, seed: 3.7 },
    { x: 0.05, z: 0.18, r: 0.22, h: 0.82, seed: 5.1 },
  ];
  for (const fs of flameSpecs) {
    const fGeo = new THREE.ConeGeometry(fs.r, fs.h, 5, 4);
    fGeo.translate(0, fs.h * 0.5, 0);
    const fMesh = new THREE.Mesh(fGeo, createFlameMaterial(sharedUniforms, fs.seed));
    fMesh.position.set(fs.x, 0, fs.z);
    flamesGroup.add(fMesh);
  }
  overlayGroup.add(flamesGroup);

  // Levitating faceted rose-quartz resonance crystal hovering above the fire (Image 7!)
  const levCrystalMat = createCrystalMaterial(sharedUniforms, {
    core: '#ffd8e8',
    deep: '#9e52b8',
    rim: '#fff8fc',
    baseY: -0.7,
    heightScale: 1.4,
    pulseOffset: 2.0,
  });
  const levCrystal = new THREE.Group();
  levCrystal.position.set(0.0, 2.05, 0.0);
  const levTop = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.62, 6), levCrystalMat);
  levTop.position.y = 0.31;
  levCrystal.add(levTop);
  const levBot = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.58, 6), levCrystalMat);
  levBot.rotation.x = Math.PI;
  levBot.position.y = -0.29;
  levCrystal.add(levBot);
  hearthGroup.add(levCrystal);

  // Meditating apprentice seated cross-legged facing the levitating crystal (Image 7!)
  const tunicMat = createSurfaceMaterial(sharedUniforms, {
    color: '#d9936a',
    shadowColor: '#3d2238',
    rimColor: '#ffc88a',
    rimStrength: 0.35,
    celSteps: 3.0,
    flatness: 0.78,
  });
  const apprentice = new THREE.Group();
  apprentice.position.set(1.45, 0.0, 0.95);
  apprentice.rotation.y = -2.25;
  const appLegs = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.54, 0.32, 6), tunicMat);
  appLegs.position.y = 0.16;
  apprentice.add(appLegs);
  const appTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 0.72, 6), tunicMat);
  appTorso.position.y = 0.65;
  apprentice.add(appTorso);
  const appHead = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 0), tunicMat);
  appHead.position.y = 1.15;
  apprentice.add(appHead);
  // Channeling raised arms
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.52, 5), tunicMat);
    arm.position.set(s * 0.34, 0.92, 0.16);
    arm.rotation.set(0.45, 0, -s * 0.72);
    apprentice.add(arm);
  }
  hearthGroup.add(apprentice);

  // Tall hooded crimson-mantled sage watching silently behind the apprentice (Image 7!)
  const sageRobeMat = createSurfaceMaterial(sharedUniforms, {
    color: '#8f302c',
    shadowColor: '#261224',
    rimColor: '#ffaa70',
    rimStrength: 0.34,
    celSteps: 3.0,
    flatness: 0.82,
  });
  const sageHoodMat = createSurfaceMaterial(sharedUniforms, {
    color: '#efe3d0',
    shadowColor: '#544a63',
    rimColor: '#fff6e8',
    rimStrength: 0.28,
    celSteps: 3.0,
    flatness: 0.78,
  });
  const sage = new THREE.Group();
  sage.position.set(2.32, 0.0, 1.55);
  sage.rotation.y = -2.35;
  const sageCloak = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.05, 7), sageRobeMat);
  sageCloak.position.y = 1.02;
  sage.add(sageCloak);
  const sageMitre = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.72, 7), sageHoodMat);
  sageMitre.position.y = 2.25;
  sage.add(sageMitre);
  const sageBeard = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.62, 5), sageHoodMat);
  sageBeard.rotation.x = Math.PI;
  sageBeard.position.set(0, 1.78, 0.16);
  sage.add(sageBeard);
  hearthGroup.add(sage);

  opaqueGroup.add(hearthGroup);

  return {
    opaqueGroup,
    overlayGroup,
    levCrystal,
    levCrystalMat,
    materials: {
      sandstoneMat,
      turquoiseMat,
      umbrellaFoliageMat,
      roseBloomMat,
    },
    update(time) {
      // Gentle mystical hover and spin for the levitating crystal
      levCrystal.position.y = 2.08 + Math.sin(time * 2.1) * 0.22;
      levCrystal.rotation.y = time * 0.85;
      levCrystal.rotation.z = Math.sin(time * 1.4) * 0.08;
    },
  };
}
