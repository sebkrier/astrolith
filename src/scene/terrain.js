import * as THREE from 'three';
import { createTerrainMaterial } from '../shaders/terrainShader.js';
import { createSurfaceMaterial } from '../shaders/surfaceShaders.js';

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function hash2(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export const CITADEL_CENTER = new THREE.Vector3(6.5, 0, -42.0);
export const SANCTUARY_CENTER = new THREE.Vector3(-10.5, 0, 17.5);
export const HEARTH_POS = new THREE.Vector3(-3.8, 0, 11.4);

/**
 * Shared deterministic terrain heightfield + zone masks.
 * Every placed building, rock, tree, and figure queries this directly so zero objects float!
 */
export function getTerrainData(x, z) {
  // 1. Undulating retro-futurist topographic contour sea (Image 4 rolling dome ridges)
  const hillA = Math.sin(x * 0.072 + 0.4) * Math.cos(z * 0.068 - 0.3) * 3.6;
  const hillB = Math.sin(x * 0.041 - z * 0.056 + 1.2) * 2.5;
  const hillC = Math.cos(Math.hypot(x + 22, z + 20) * 0.095) * 1.85;
  const hillD = Math.sin(Math.hypot(x - 28, z + 18) * 0.088) * 1.65;
  const micro = Math.sin(x * 0.21 + z * 0.17) * 0.32;
  let h = 1.25 + hillA + hillB + hillC + hillD + micro;

  // Keep midground valley nicely sweeping in front of sanctuary
  const valleyDist = Math.hypot((x - 1.0) * 0.7, (z + 8.0) * 0.9);
  h -= Math.exp(-valleyDist * valleyDist * 0.0028) * 1.4;

  // Distant horizon mountain rim cradling the golden spire city
  const farRim = smoothstep(-68, -118, z) * (4.5 + Math.sin(x * 0.065) * 2.8 + Math.cos(x * 0.13) * 1.4);
  h += farRim;

  // 2. Foreground Sanctuary Promontory (elevated terraced sandstone bluff + jutting hearth overlook)
  const dxS = x - SANCTUARY_CENTER.x;
  const dzS = z - SANCTUARY_CENTER.z;
  const distSanc = Math.hypot(dxS * 0.84, dzS * 0.96);
  const sancPlateau = 1.0 - smoothstep(9.2, 16.5, distSanc);

  // Secondary jutting overlook cliff spur where the firelit hearth & mystic sit
  const dxH = x - HEARTH_POS.x;
  const dzH = z - HEARTH_POS.z;
  const distHearth = Math.hypot(dxH * 0.95, dzH * 1.05);
  const hearthSpur = 1.0 - smoothstep(3.8, 8.2, distHearth);

  const sanctuaryMask = Math.min(1.0, Math.max(sancPlateau, hearthSpur * 0.95));

  // Target plateau elevation: 6.4 on main sanctuary, stepping gently to 5.55 on hearth overlook
  const sancElevation = 6.4 - hearthSpur * (1.0 - sancPlateau * 0.65) * 0.82;
  const bluffBlend = smoothstep(0.05, 0.72, sanctuaryMask);
  h = h * (1.0 - bluffBlend) + sancElevation * bluffBlend;

  // Sandstone courtyard & flagstone path connecting shrine -> stairs -> hearth overlook
  const shrinePath = 1.0 - smoothstep(3.8, 6.2, Math.hypot(x + 15.0, z - 16.8));
  const hearthPad = 1.0 - smoothstep(2.8, 4.9, distHearth);
  // Diagonal cobbled path from shrine (-14, 17) to hearth (-4, 11.5)
  const tSeg = Math.max(0, Math.min(1, ((x + 14.0) * 10.2 + (z - 17.0) * -5.6) / (10.2 * 10.2 + 5.6 * 5.6)));
  const px = -14.0 + 10.2 * tSeg;
  const pz = 17.0 - 5.6 * tSeg;
  const walkway = 1.0 - smoothstep(1.3, 2.5, Math.hypot(x - px, z - pz));
  const pathMask = Math.min(1.0, Math.max(shrinePath, hearthPad, walkway));

  // 3. Obsidian Crag Island supporting the colossal Crystal Citadel (Image 7!)
  const dxC = x - CITADEL_CENTER.x;
  const dzC = z - CITADEL_CENTER.z;
  const distCrag = Math.hypot(dxC * 0.88, dzC * 0.95);
  const angC = Math.atan2(dzC, dxC);
  const cragRidges = 1.0 + 0.24 * Math.sin(angC * 5.0 + 0.6) + 0.16 * Math.cos(angC * 9.0 - 1.1);
  const cragMask = 1.0 - smoothstep(8.5 * cragRidges, 18.5 * cragRidges, distCrag);
  const cragLift = Math.pow(Math.max(0, 1.0 - distCrag / (18.0 * cragRidges)), 1.55) * 10.8;
  const cragFacet = Math.abs(Math.sin(dxC * 0.42 + dzC * 0.35)) * 1.15 * cragMask;
  h += cragLift + cragFacet;

  return {
    height: h,
    sanctuaryMask,
    cragMask,
    pathMask,
  };
}

export function getTerrainHeight(x, z) {
  return getTerrainData(x, z).height;
}

export function buildTerrain(sharedUniforms, orbShadowsArray) {
  const group = new THREE.Group();

  const size = 260;
  const segs = 148;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  // Offset mesh slightly toward -Z so we have vast dramatic depth toward horizon
  geo.translate(0, 0, -40);

  const pos = geo.attributes.position;
  const zoneArray = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let z = pos.getZ(i);

    // Subtle deterministic horizontal vertex jitter outside flat sanctuary pads for organic low-poly triangulation
    const preData = getTerrainData(x, z);
    const jitterAmt = (1.0 - preData.sanctuaryMask * 0.7) * 0.42;
    x += (hash2(x * 0.7, z * 0.7) - 0.5) * jitterAmt;
    z += (hash2(z * 0.9 + 11.3, x * 0.6) - 0.5) * jitterAmt;

    const data = getTerrainData(x, z);
    pos.setXYZ(i, x, data.height, z);
    zoneArray[i * 3 + 0] = data.sanctuaryMask;
    zoneArray[i * 3 + 1] = data.cragMask;
    zoneArray[i * 3 + 2] = data.pathMask;
  }

  geo.setAttribute('aZone', new THREE.BufferAttribute(zoneArray, 3));
  geo.computeVertexNormals();

  const terrainMat = createTerrainMaterial(sharedUniforms, orbShadowsArray);
  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  group.add(terrainMesh);

  // Sculpted low-poly sandstone boulders & cliff outcrop slabs framing the sanctuary promontory
  const rockMat = createSurfaceMaterial(sharedUniforms, {
    color: '#b98862',
    shadowColor: '#2a2245',
    accentColor: '#486e5c',
    rimColor: '#ffba73',
    rimStrength: 0.25,
    celSteps: 3.0,
    flatness: 0.92,
    patternMode: 1.0,
  });

  const sandstoneOutcrops = [
    { x: -1.1, z: 9.6, sx: 1.9, sy: 1.1, sz: 1.5, ry: 0.5 },
    { x: -5.6, z: 8.8, sx: 2.3, sy: 1.4, sz: 1.8, ry: 1.2 },
    { x: -1.6, z: 13.8, sx: 1.4, sy: 0.85, sz: 1.2, ry: 2.1 },
    { x: -18.5, z: 11.2, sx: 2.8, sy: 1.9, sz: 2.2, ry: 0.3 },
    { x: -12.6, z: 9.2, sx: 2.2, sy: 1.5, sz: 1.7, ry: 2.6 },
    { x: -20.8, z: 19.5, sx: 2.5, sy: 1.7, sz: 2.1, ry: 1.7 },
    { x: -7.2, z: 22.8, sx: 2.0, sy: 1.2, sz: 1.6, ry: 0.9 },
  ];

  const baseRockGeo = new THREE.DodecahedronGeometry(1.0, 0);
  for (const r of sandstoneOutcrops) {
    const m = new THREE.Mesh(baseRockGeo, rockMat);
    const y = getTerrainHeight(r.x, r.z);
    m.position.set(r.x, y - r.sy * 0.22, r.z);
    m.scale.set(r.sx, r.sy, r.sz);
    m.rotation.set(0.18, r.ry, -0.12);
    group.add(m);
  }

  // Jagged obsidian basalt spires & rock teeth around the base of the Crystal Citadel crag
  const basaltMat = createSurfaceMaterial(sharedUniforms, {
    color: '#20243d',
    shadowColor: '#0b0d1f',
    accentColor: '#5cb8e6',
    rimColor: '#8cdfff',
    rimStrength: 0.34,
    celSteps: 3.0,
    flatness: 0.96,
    patternMode: 0.0,
  });

  const shardGeo = new THREE.ConeGeometry(1.2, 4.2, 5);
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2 + 0.15;
    const rad = 10.5 + (i % 3) * 3.4;
    const rx = CITADEL_CENTER.x + Math.cos(ang) * rad;
    const rz = CITADEL_CENTER.z + Math.sin(ang) * rad;
    const ry = getTerrainHeight(rx, rz);
    const rock = new THREE.Mesh(shardGeo, basaltMat);
    const hScale = 1.0 + (i % 4) * 0.45;
    rock.position.set(rx, ry + hScale * 0.8, rz);
    rock.scale.set(1.2 + (i % 2) * 0.7, hScale, 1.1 + ((i + 1) % 3) * 0.4);
    rock.rotation.set(Math.sin(ang) * 0.28, ang, -Math.cos(ang) * 0.28);
    group.add(rock);
  }

  return { group, terrainMat, rockMat, basaltMat };
}
