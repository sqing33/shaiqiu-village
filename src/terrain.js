import * as THREE from 'three';
import { MAT, mat4, cacheGeo, rng } from './materials.js';

export const CURVE_K = 0.0032;
export const curveZ = (baseZ, x) => baseZ + CURVE_K * x * x;

export const PLATFORMS = [
  { index: 0, y: 0.0, zFrontBase: 60, zBackBase: 32 },
  { index: 1, y: 3.2, zFrontBase: 32, zBackBase: 20 },
  { index: 2, y: 6.8, zFrontBase: 20, zBackBase: 8 },
  { index: 3, y: 10.6, zFrontBase: 8, zBackBase: -4 },
  { index: 4, y: 14.6, zFrontBase: -4, zBackBase: -16 },
  { index: 5, y: 18.4, zFrontBase: -16, zBackBase: -30 },
];

const STAIR_SPECS = [
  { i: 0, x: -3.2, width: 3.3 },
  { i: 0, x: -24.5, width: 2.5 },
  { i: 0, x: 20.5, width: 2.5 },
  { i: 1, x: -20.5, width: 2.4 },
  { i: 1, x: -1.5, width: 2.5 },
  { i: 1, x: 19.0, width: 2.4 },
  { i: 2, x: -15.5, width: 2.4 },
  { i: 2, x: 4.2, width: 2.4 },
  { i: 2, x: 25.0, width: 2.3 },
  { i: 3, x: -21.0, width: 2.3 },
  { i: 3, x: -6.0, width: 2.4 },
  { i: 3, x: 14.5, width: 2.4 },
  { i: 4, x: -11.0, width: 2.3 },
  { i: 4, x: 8.5, width: 2.3 },
];

export const STAIRS = STAIR_SPECS.map((s) => {
  const low = PLATFORMS[s.i];
  const high = PLATFORMS[s.i + 1];
  const zTop = curveZ(high.zFrontBase, s.x) - 0.15;
  const yBottom = low.y;
  const yTop = high.y;
  const run = (yTop - yBottom) * 0.96;
  const zBottom = zTop + run;
  const steps = Math.max(8, Math.round((yTop - yBottom) / 0.34));
  return { ...s, zTop, zBottom, yBottom, yTop, steps };
});

export function terrainHeightAt(x, z) {
  const ax = Math.abs(x);
  for (let i = PLATFORMS.length - 1; i >= 0; i--) {
    const p = PLATFORMS[i];
    if (ax <= sideAbsBound(z) && z <= curveZ(p.zFrontBase, x) && z >= curveZ(p.zBackBase, x)) return p.y;
  }
  if (ax > sideAbsBound(z)) {
    const k = Math.max(0, Math.min(11, Math.floor((ax - sideAbsBound(z)) / 2.6)));
    return sideTerraceY(k, z);
  }
  if (z < -30) return 18.4 + (-30 - z) * 0.52;
  return 0;
}

function sideTerraceY(k, z) {
  return k * 1.25 + Math.max(0, 30 - z) * 0.3 + Math.max(0, z - 34) * -0.08;
}

function sideCurve(z) {
  return 0.0032 * (z - 18) * (z - 18);
}

export function sideBoundaryX(side, z) {
  return side * (33.5 + sideCurve(z));
}

function sideAbsBound(z) {
  return 33.5 + sideCurve(z);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function pushTriOriented(positions, colors, a, b, c, color, hint) {
  const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2];
  const acx = c[0] - a[0], acy = c[1] - a[1], acz = c[2] - a[2];
  const nx = aby * acz - abz * acy;
  const ny = abz * acx - abx * acz;
  const nz = abx * acy - aby * acx;
  const dot = nx * hint[0] + ny * hint[1] + nz * hint[2];
  const verts = dot >= 0 ? [a, b, c] : [a, c, b];
  for (const v of verts) {
    positions.push(v[0], v[1], v[2]);
    colors.push(color.r, color.g, color.b);
  }
}

function pushQuadOriented(batch, a, b, c, d, hexColor, hint, jitter = 0.04) {
  const col = new THREE.Color(hexColor).multiplyScalar(1 + rng.range(-jitter, jitter));
  const positions = [];
  const colors = [];
  pushTriOriented(positions, colors, a, b, c, col, hint);
  pushTriOriented(positions, colors, a, c, d, col, hint);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  g.clearGroups();
  if (!batch.buckets.has(MAT.toon)) batch.buckets.set(MAT.toon, []);
  batch.buckets.get(MAT.toon).push(g);
}

export function buildTerrain(ctx) {
  const batch = ctx.batch;
  const box = cacheGeo('unitBox', () => new THREE.BoxGeometry(1, 1, 1));

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(680, 64),
    new THREE.MeshToonMaterial({ color: 0xb8a06c, gradientMap: MAT.toon.gradientMap })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.35;
  ground.receiveShadow = true;
  ctx.scene.add(ground);

  // 各层台地顶面（左右边界与两侧梯田共享弧线）
  const platTopColors = [0xcaa978, 0xc5a476, 0xc2a172, 0xbe9d70, 0xba986c, 0xc0a060];
  PLATFORMS.forEach((p, idx) => {
    const zSegs = 24;
    const nx = 36;
    for (let j = 0; j < zSegs; j++) {
      const t0 = j / zSegs;
      const t1 = (j + 1) / zSegs;
      for (let i = 0; i < nx; i++) {
        const u0 = -1 + (2 * i) / nx;
        const u1 = -1 + (2 * (i + 1)) / nx;
        const zApprox0 = lerp(p.zBackBase, p.zFrontBase, t0);
        const zApprox1 = lerp(p.zBackBase, p.zFrontBase, t1);
        const x00 = u0 * sideAbsBound(zApprox0);
        const x10 = u1 * sideAbsBound(zApprox0);
        const x01 = u0 * sideAbsBound(zApprox1);
        const x11 = u1 * sideAbsBound(zApprox1);
        const zA0 = lerp(curveZ(p.zBackBase, x00), curveZ(p.zFrontBase, x00), t0);
        const zB0 = lerp(curveZ(p.zBackBase, x10), curveZ(p.zFrontBase, x10), t0);
        const zA1 = lerp(curveZ(p.zBackBase, x01), curveZ(p.zFrontBase, x01), t1);
        const zB1 = lerp(curveZ(p.zBackBase, x11), curveZ(p.zFrontBase, x11), t1);
        pushQuadOriented(batch, [x00, p.y + 0.01, zA0], [x10, p.y + 0.01, zB0], [x11, p.y + 0.01, zB1], [x01, p.y + 0.01, zA1], platTopColors[idx], [0, 1, 0]);
      }
    }
  });

  // 石砌挡土墙
  const stoneTones = [0x9b968b, 0xa8a296, 0x8e897f, 0xb2ab9c, 0x969186, 0x9f9788];
  const capTones = [0xb5afa2, 0xc0b9aa, 0xaba598];

  for (let i = 1; i <= 5; i++) {
    const high = PLATFORMS[i];
    const low = PLATFORMS[i - 1];
    const h = high.y - low.y;
    const courses = Math.ceil(h / 0.43);
    const ch = h / courses;

    for (let c = 0; c < courses; c++) {
      let x = -37.5 + (c % 2) * 0.52;
      while (x < 37.5) {
        const bw = rng.range(0.88, 1.32);
        const cx = x + bw / 2;
        x += bw + 0.04;
        if (cx > 37.5) break;
        const z = curveZ(high.zFrontBase, cx);
        if (Math.abs(cx) > sideAbsBound(z) - 0.2) continue;
        const inStair = STAIRS.some((s) => s.i === i - 1 && Math.abs(cx - s.x) < s.width / 2 + 0.38);
        if (inStair) continue;
        const ry = -Math.atan(2 * CURVE_K * cx);
        const y = low.y + (c + 0.5) * ch;
        batch.add(box, rng.pick(stoneTones), mat4(cx, y, z + 0.05, 0, ry, rng.range(-0.012, 0.012), bw - 0.03, ch - 0.035, 0.62));
      }
    }
    for (let x = -37.5; x < 37.5; x += 1.28) {
      const cx = x + 0.62;
      const z = curveZ(high.zFrontBase, cx);
      if (Math.abs(cx) > sideAbsBound(z) - 0.25) continue;
      const inStair = STAIRS.some((s) => s.i === i - 1 && Math.abs(cx - s.x) < s.width / 2 + 0.45);
      if (inStair) continue;
      const ry = -Math.atan(2 * CURVE_K * cx);
      batch.add(box, rng.pick(capTones), mat4(cx, high.y - 0.06, z + 0.08, 0, ry, 0, 1.22, 0.2, 0.82));
    }

    // 左右两侧弧形石挡墙（跟随前后弧形转角闭合到外侧梯田）
    for (const side of [-1, 1]) {
      const bxApprox = side * 34.5;
      const zStart = curveZ(high.zBackBase, bxApprox);
      const zEnd = curveZ(high.zFrontBase, bxApprox);
      for (let z = zStart; z < zEnd; z += 1.0) {
        const zm = z + 0.5;
        const bx = sideBoundaryX(side, zm);
        const yBottom = Math.min(high.y - 0.4, sideTerraceY(0, zm) - 2.5);
        const yTop = high.y - 0.02;
        const hWall = yTop - yBottom;
        if (hWall < 0.1) continue;
        const dxdz = side * 0.0064 * (zm - 18);
        const yaw = Math.atan2(dxdz, 1);
        batch.add(box, rng.pick(stoneTones), mat4(bx, yBottom + hWall / 2, zm, 0, yaw, 0, 1.25, hWall, 1.08));
        batch.add(box, rng.pick(capTones), mat4(bx, yTop + 0.04, zm, 0, yaw, 0, 1.32, 0.14, 1.08));
      }
    }
  }

  // 石阶
  const stepTones = [0xbdb7a8, 0xb3ad9f, 0xc7c1b2, 0xaaa496, 0xc2bcad];
  const stairSurfaces = [];
  STAIRS.forEach((s) => {
    const stepH = (s.yTop - s.yBottom) / s.steps;
    const stepD = (s.zBottom - s.zTop) / s.steps;
    for (let k = 0; k < s.steps; k++) {
      const z = s.zBottom - (k + 0.5) * stepD;
      const topY = s.yBottom + (k + 1) * stepH;
      const hBox = stepH + 0.08;
      batch.add(box, rng.pick(stepTones), mat4(s.x, topY - hBox / 2, z, 0, 0, 0, s.width, hBox, stepD + 0.05));
      batch.add(box, 0x8d877b, mat4(s.x, topY - stepH * 0.5, z + stepD * 0.5 + 0.026, 0, 0, 0, s.width, stepH * 0.82, 0.015));
      stairSurfaces.push({
        xMin: s.x - s.width / 2 + 0.08,
        xMax: s.x + s.width / 2 - 0.08,
        zMin: z - stepD * 0.44,
        zMax: z + stepD * 0.44,
        y: topY + 0.012,
      });
      if (k % 2 === 0) {
        for (const side of [-1, 1]) {
          batch.add(box, 0xa39d90, mat4(s.x + side * (s.width / 2 + 0.22), topY + 0.16, z - stepD * 0.5, 0, 0, 0, 0.38, 0.62, stepD * 2.05));
          batch.add(box, 0xbcb6a8, mat4(s.x + side * (s.width / 2 + 0.22), topY + 0.5, z - stepD * 0.5, 0, 0, 0, 0.44, 0.09, stepD * 2.1));
        }
      }
    }
    batch.add(box, 0xc4beaf, mat4(s.x, s.yTop + 0.02, s.zTop - 0.45, 0, 0, 0, s.width + 0.2, 0.08, 0.9));
  });

  // 石板小巷（全部落在台地内部：z 在 zBack 与 zFront 之间）
  const paveTones = [0xd8cbb0, 0xcbbda0, 0xe0d4ba, 0xc2b498, 0xd2c4a8];
  const addFlagstones = (x0, x1, z0Fn, z1Fn, y, density = 1) => {
    const rows = Math.max(1, Math.round(Math.abs(z1Fn(0) - z0Fn(0)) / 0.62));
    for (let r = 0; r < rows; r++) {
      const v = (r + 0.5) / rows;
      for (let x = x0 + (r % 2) * 0.34; x < x1; x += rng.range(0.68, 0.92)) {
        if (rng.next() > density) continue;
        const z = z0Fn(x) + (z1Fn(x) - z0Fn(x)) * v;
        batch.add(box, rng.pick(paveTones), mat4(x, y + 0.025, z, 0, rng.range(-0.06, 0.06), 0, rng.range(0.6, 0.84), 0.05, rng.range(0.46, 0.56)));
      }
    }
  };

  for (let i = 1; i <= 4; i++) {
    const p = PLATFORMS[i];
    // 台地前沿巷（挡墙压顶石内侧）
    addFlagstones(-32.8, 32.8, (x) => curveZ(p.zFrontBase, x) - 2.3, (x) => curveZ(p.zFrontBase, x) - 0.45, p.y, 0.9);
    // 房后窄巷
    addFlagstones(-32.5, 32.5, (x) => curveZ(p.zBackBase, x) + 0.15, (x) => curveZ(p.zBackBase, x) + 0.75, p.y, 0.8);
  }
  addFlagstones(-4.9, -1.5, () => 33.5, () => 54.0, 0, 0.95);
  addFlagstones(-28, 28, () => 46.8, () => 49.2, 0, 0.8);

  const laneXs = [-20.5, -1.5, 19.0, 4.2, -15.5];
  laneXs.forEach((lx) => {
    for (let i = 1; i <= 4; i++) {
      const p = PLATFORMS[i];
      const zStart = curveZ(p.zFrontBase, lx) - 0.5;
      const zEnd = curveZ(p.zBackBase, lx) + 0.8;
      for (let z = zEnd; z < zStart; z += 0.7) {
        batch.add(box, rng.pick(paveTones), mat4(lx + rng.range(-0.1, 0.1), p.y + 0.024, z, 0, rng.range(-0.05, 0.05), 0, 1.3, 0.045, 0.6));
      }
    }
  });

  // 村口老槐树/桂花等小灌木石坎点缀（矮石墙）
  for (let x = -30; x < -6; x += 1.2) {
    batch.add(box, rng.pick(stoneTones), mat4(x, 0.28, 55.8 + 0.002 * x * x, 0, 0, 0, 1.15, 0.56, 0.55));
    batch.add(box, 0xb5afa2, mat4(x, 0.6, 55.8 + 0.002 * x * x, 0, 0, 0, 1.18, 0.1, 0.65));
  }
  for (let x = 14; x < 31; x += 1.2) {
    batch.add(box, rng.pick(stoneTones), mat4(x, 0.28, 55.8 + 0.002 * x * x, 0, 0, 0, 1.15, 0.56, 0.55));
    batch.add(box, 0xb5afa2, mat4(x, 0.6, 55.8 + 0.002 * x * x, 0, 0, 0, 1.18, 0.1, 0.65));
  }

  buildSideTerraces(ctx, batch);
  buildDistantTerracesAndMountains(ctx, batch);
  return { stairSurfaces };
}

function buildSideTerraces(ctx, batch) {
  const tones = [0xc4a45c, 0xb09d58, 0xcaa95e, 0xa89b57, 0xbc9c50, 0xc4a95e];

  for (const side of [-1, 1]) {
    for (let k = 0; k < 12; k++) {
      const hintX = side > 0 ? -1 : 1;
      const segZ = 30;
      for (let j = 0; j < segZ; j++) {
        // 止于村后台地后缘弧线前方，避免与远山梯田交叉重叠
        const z0 = 48 - (75 * j) / segZ;
        const z1 = 48 - (75 * (j + 1)) / segZ;
        const xa0 = sideBoundaryX(side, z0) + side * k * 2.6;
        const xb0 = sideBoundaryX(side, z0) + side * (k + 1) * 2.6;
        const xa1 = sideBoundaryX(side, z1) + side * k * 2.6;
        const xb1 = sideBoundaryX(side, z1) + side * (k + 1) * 2.6;
        const ya0 = sideTerraceY(k, z0);
        const ya1 = sideTerraceY(k, z1);
        const yb0 = sideTerraceY(k + 1, z0);
        const yb1 = sideTerraceY(k + 1, z1);
        // 弧形梯面
        pushQuadOriented(batch, [xa0, ya0, z0], [xb0, ya0, z0], [xb1, ya1, z1], [xa1, ya1, z1], tones[k % tones.length], [0, 1, 0], 0.04);
        pushQuadOriented(batch, [xb0, ya0, z0], [xb0, yb0, z0], [xb1, yb1, z1], [xb1, ya1, z1], 0x9c8954, [hintX, 0, 0], 0.03);

        // 田垄上的草垛/灌木点缀，打破几何直线感
        if ((j + k) % 5 === 0 && k < 9) {
          const xm = (xa0 + xb0) * 0.5;
          const ym = (ya0 + ya1) * 0.5;
          const bush = cacheGeo('sideBush', () => new THREE.IcosahedronGeometry(1, 1));
          const r = rng.range(0.55, 1.05);
          batch.add(bush, rng.pick([0x8e9148, 0xb48b3c, 0xc4612d, 0x9c9448, 0xd29d35]), mat4(xm, ym + r * 0.45, z0, 0, rng.range(0, 3), 0, r * 1.3, r * 0.8, r));
        }
      }
    }
  }
}

function buildDistantTerracesAndMountains(ctx, batch) {
  const levels = 34;
  const terraceColors = [
    0xcbb065, 0x9da263, 0xd4b96c, 0x939c5e, 0xbfa45d, 0xa8aa6b, 0xc7aa5e,
  ];
  const riserColors = [0xa89458, 0x8d9358, 0xb39c5c, 0x859055];

  const zB = (i, x) => {
    const u = i / levels;
    const wave = (Math.sin(x * 0.032 + i * 0.16) * 7.5 + Math.cos(x * 0.071 - i * 0.29) * 3.4 - x * x * 0.0024) * Math.min(1, u * 6);
    return curveZ(-30, x) - u * 92 + wave;
  };
  const H = (i) => 18.4 + (i / levels) * 24;

  for (let i = 0; i < levels; i++) {
    const yPrev = i === 0 ? 18.4 : H(i - 1);
    const yTop = H(i);
    const seg = 96;
    const cTop = terraceColors[(i * 3) % terraceColors.length];
    const cRiser = riserColors[i % riserColors.length];
    for (let s = 0; s < seg; s++) {
      const x0 = -155 + (310 * s) / seg;
      const x1 = -155 + (310 * (s + 1)) / seg;
      pushQuadOriented(batch, [x0, yPrev, zB(i, x0)], [x1, yPrev, zB(i, x1)], [x1, yTop, zB(i, x1)], [x0, yTop, zB(i, x0)], cRiser, [0, 0, 1], 0.02);
      pushQuadOriented(batch, [x0, yTop, zB(i, x0)], [x1, yTop, zB(i, x1)], [x1, yTop, zB(i + 1, x1)], [x0, yTop, zB(i + 1, x0)], cTop, [0, 1, 0], 0.035);
    }

    if (i % 3 === 1) {
      const bush = cacheGeo('bushBall', () => new THREE.IcosahedronGeometry(1, 1));
      for (let k = 0; k < 11; k++) {
        const x = rng.range(-115, 115);
        const z = zB(i, x) - 1.3;
        const r = rng.range(0.6, 1.4);
        batch.add(bush, rng.pick([0x8a8b4c, 0x9b8c44, 0xa97c38, 0xb87a34, 0xc45c2e]), mat4(x, yTop + r * 0.4, z, 0, rng.range(0, 3), 0, r * 1.4, r * 0.78, r));
      }
    }
  }

  const ranges = [
    { z: -185, baseY: 14, height: 48, color: 0x7298a4, freq: 0.016, seed: 1.2, seg: 140 },
    { z: -265, baseY: 18, height: 62, color: 0x89aebf, freq: 0.012, seed: 3.7, seg: 130 },
    { z: -360, baseY: 24, height: 76, color: 0xa3c1d4, freq: 0.009, seed: 6.1, seg: 120 },
    { z: -470, baseY: 28, height: 92, color: 0xbed5e4, freq: 0.007, seed: 9.4, seg: 110 },
  ];
  ranges.forEach((r) => buildSmoothRidge(ctx.scene, r.z, r.baseY, r.height, r.color, r.freq, r.seed, r.seg, 'x', 0));

  buildSmoothRidge(ctx.scene, -175, 8, 58, 0x86aab6, 0.022, 2.3, 80, 'z', 1);
  buildSmoothRidge(ctx.scene, 182, 8, 58, 0x86aab6, 0.022, 4.9, 80, 'z', -1);
}

function buildSmoothRidge(scene, fixedCoord, baseY, maxH, hexColor, freq, seed, segments, axis, inwardSign) {
  // 平滑法线 + 顶点色随高度渐变，避免条带状竖纹；正面朝村内方向
  const depthSegs = 6;
  const positions = [];
  const indices = [];
  const uMin = -680;
  const uMax = 680;

  const profile = (u) => {
    const t = u * freq + seed;
    const n =
      Math.sin(t * 1.3) * 0.32 +
      Math.sin(t * 2.7 + 1.2) * 0.22 +
      Math.sin(t * 5.1 + 0.4) * 0.12 +
      Math.sin(t * 9.7 + 2.1) * 0.05 +
      0.5;
    // 局部尖峰
    const peak = Math.pow(Math.max(0, Math.sin(t * 0.83 + seed)), 3) * 0.22;
    return Math.max(0.12, n + peak);
  };

  const uRange = axis === 'x' ? uMax - uMin : 420;
  const uStart = axis === 'x' ? uMin : -300;
  const segs = axis === 'x' ? segments : 90;

  for (let j = 0; j <= depthSegs; j++) {
    const v = j / depthSegs; // 0 = 村侧山脚, 0.5 = 山脊, 1 = 背坡脚
    for (let i = 0; i <= segs; i++) {
      const u = uStart + (uRange * i) / segs;
      const h = baseY + maxH * profile(u);
      let y, off;
      if (v <= 0.5) {
        const t = v / 0.5;
        y = -12 + (h + 12) * Math.pow(t, 0.88);
        off = 75 * (1 - t);
      } else {
        const t = (v - 0.5) / 0.5;
        y = h - (h + 12) * t;
        off = -75 * t;
      }
      // 山体沿纵深轻微起伏，避免单一平面
      const wobble = Math.sin(u * 0.05 + v * 4 + seed) * 4 * (v > 0 && v < 1 ? 1 : 0);
      const x = axis === 'x' ? u : fixedCoord + (off + wobble) * inwardSign;
      const z = axis === 'x' ? fixedCoord + off + wobble : u;
      positions.push(x, y, z);
    }
  }
  const row = segs + 1;
  for (let j = 0; j < depthSegs; j++) {
    for (let i = 0; i < segs; i++) {
      const a = j * row + i;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // 确保法线朝向村内
  const nAttr = geo.attributes.normal;
  let avgN = 0;
  for (let i = 0; i < nAttr.count; i++) {
    avgN += axis === 'x' ? nAttr.getZ(i) : nAttr.getX(i) * inwardSign;
  }
  if (avgN < 0) {
    // 翻转三角形顺序后重算法线
    for (let k = 0; k < indices.length; k += 3) {
      const tmp = indices[k + 1];
      indices[k + 1] = indices[k + 2];
      indices[k + 2] = tmp;
    }
    geo.setIndex(indices);
    geo.computeVertexNormals();
  }

  const baseCol = new THREE.Color(hexColor);
  const topCol = baseCol.clone().lerp(new THREE.Color(0xe8f2f7), 0.24);
  const botCol = baseCol.clone().multiplyScalar(0.88);
  const colors = new Float32Array(nAttr.count * 3);
  const posAttr = geo.attributes.position;
  for (let i = 0; i < nAttr.count; i++) {
    const y = posAttr.getY(i);
    const t = THREE.MathUtils.clamp((y - baseY + 10) / (maxH * 0.85 + 10), 0, 1);
    const c = botCol.clone().lerp(topCol, t);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.MeshToonMaterial({
    vertexColors: true,
    gradientMap: MAT.toon.gradientMap,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  scene.add(mesh);
}

function buildRidgeRange(batch, uMin, uMax, fixedCoord, baseY, maxH, hexColor, freq, seed, segments, axis, inwardSign) {
  const baseCol = new THREE.Color(hexColor);
  const cLit = baseCol.clone().multiplyScalar(1.07);
  const cShade = baseCol.clone().multiplyScalar(0.9);
  const positions = [];
  const colors = [];
  const hintFront = axis === 'x' ? [0, 0, 1] : [inwardSign, 0, 0];

  const ridgeY = (u) => {
    const t = u * freq + seed;
    const n =
      Math.sin(t * 1.7) * 0.34 +
      Math.sin(t * 3.1 + 1.2) * 0.23 +
      Math.sin(t * 6.3 + 0.4) * 0.12 +
      Math.sin(t * 11.7) * 0.06 +
      0.52;
    return baseY + maxH * Math.max(0.16, n);
  };

  // off > 0 表示朝向村内
  const pt = (u, y, off) =>
    axis === 'x' ? [u, y, fixedCoord + off] : [fixedCoord + off * inwardSign, y, u];

  const addT = (a, b, c, col) => {
    pushTriOriented(positions, colors, a, b, c, col, hintFront);
  };

  for (let i = 0; i < segments; i++) {
    const u0 = uMin + ((uMax - uMin) * i) / segments;
    const u1 = uMin + ((uMax - uMin) * (i + 1)) / segments;
    const y0 = ridgeY(u0);
    const y1 = ridgeY(u1);
    const um = (u0 + u1) * 0.5;
    const ym = (y0 + y1) * 0.5 + (i % 2 === 0 ? 1 : -1) * maxH * 0.015;

    const b0 = pt(u0, -20, 42);
    const b1 = pt(u1, -20, 42);
    const m0 = pt(u0, y0 * 0.62 + 6, 16);
    const m1 = pt(u1, y1 * 0.62 + 6, 16);
    const p0 = pt(u0, y0, 0);
    const pm = pt(um, ym, 0);
    const p1 = pt(u1, y1, 0);
    const k0 = pt(u0, y0 * 0.55, -55);
    const k1 = pt(u1, y1 * 0.55, -55);

    addT(b0, b1, m1, cShade); addT(b0, m1, m0, cShade);
    addT(m0, m1, pm, cLit); addT(m0, pm, p0, cLit);
    addT(m1, p1, pm, cShade);
    pushTriOriented(positions, colors, p0, pm, k0, cShade, [0, 1, 0]);
    pushTriOriented(positions, colors, pm, k1, k0, cShade, [0, 1, 0]);
    pushTriOriented(positions, colors, pm, p1, k1, cShade, [0, 1, 0]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  geo.clearGroups();
  if (!batch.buckets.has(MAT.toon)) batch.buckets.set(MAT.toon, []);
  batch.buckets.get(MAT.toon).push(geo);
}

export function buildSky(ctx) {
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uSunDir: { value: new THREE.Vector3(-0.76, 0.42, 0.36).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform vec3 uSunDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.15, 1.0);
        vec3 horizon = vec3(1.0, 0.88, 0.68);
        vec3 midLow = vec3(0.87, 0.94, 0.93);
        vec3 midHigh = vec3(0.52, 0.76, 0.90);
        vec3 zenith = vec3(0.33, 0.58, 0.82);
        vec3 col = mix(horizon, midLow, smoothstep(-0.04, 0.14, h));
        col = mix(col, midHigh, smoothstep(0.10, 0.42, h));
        col = mix(col, zenith, smoothstep(0.38, 0.85, h));
        float s = max(dot(d, normalize(uSunDir)), 0.0);
        col += vec3(1.0, 0.72, 0.32) * pow(s, 10.0) * 0.28;
        col += vec3(1.0, 0.85, 0.55) * pow(s, 80.0) * 0.35;
        float disc = smoothstep(0.9986, 0.9991, s);
        col = mix(col, vec3(1.0, 0.97, 0.86), disc);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 40, 24), skyMat);
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  ctx.scene.add(sky);

  const cloudMat = new THREE.MeshToonMaterial({
    vertexColors: true,
    gradientMap: MAT.toon.gradientMap,
    fog: false,
  });
  const cloudConfigs = [
    [-88, 76, -210, 1.05],
    [32, 84, -245, 1.2],
    [126, 72, -215, 1.0],
    [-178, 86, -255, 1.25],
    [-28, 96, -320, 1.35],
    [205, 95, -300, 1.4],
  ];
  cloudConfigs.forEach(([x, y, z, s], idx) => {
    const cGroup = new THREE.Group();
    const positions = [];
    const colors = [];
    const cTop = new THREE.Color(0xfffcf2);
    const cMid = new THREE.Color(0xfdf0d8);
    const cBot = new THREE.Color(0xe8cda8);

    const puffs = [
      [0, 0, 0, 9],
      [-8, -0.5, 1, 7],
      [8.5, -0.3, -0.5, 7.5],
      [-4, 3.5, 0.5, 6.5],
      [4.5, 4.2, 0, 7],
      [14, -1.2, 1, 5.2],
      [-14, -1.4, 0.5, 5.0],
      [0, 6.5, -0.5, 5.0],
    ];
    puffs.forEach(([px, py, pz, pr]) => {
      const g = new THREE.SphereGeometry(pr, 18, 12);
      g.scale(1.25, 0.66, 0.85);
      g.translate(px, py, pz);
      const ng = g.toNonIndexed();
      const p = ng.attributes.position;
      for (let k = 0; k < p.count; k++) {
        positions.push(p.getX(k), p.getY(k), p.getZ(k));
        const wy = p.getY(k);
        const c = wy > 2.5 ? cTop : wy > -0.5 ? cMid : cBot;
        colors.push(c.r, c.g, c.b);
      }
    });
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    merged.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    merged.computeVertexNormals();
    const mesh = new THREE.Mesh(merged, cloudMat);
    cGroup.add(mesh);
    cGroup.position.set(x, y, z);
    cGroup.scale.setScalar(s);
    ctx.scene.add(cGroup);
    ctx.clouds.push({ obj: cGroup, speed: 0.35 + (idx % 4) * 0.14 });
  });
}
