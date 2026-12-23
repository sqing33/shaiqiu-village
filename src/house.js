import * as THREE from 'three';
import { MAT, mat4, cacheGeo, rng } from './materials.js';
import { curveZ, CURVE_K, PLATFORMS, STAIRS } from './terrain.js';
import {
  addTray,
  addPumpkin,
  addPoleBetween,
  addBoxBetween,
  addBambooLadder,
  addBambooRake,
  addWoodRack,
  getCornGeo,
  PALETTE,
  makeCornBunch,
  makeChiliString,
  makeRadishString,
  makeBambooBasket,
  makeLantern,
} from './crops.js';

export const HOUSE_SPECS = [
  // 第一层（村口老枫树院所在台地，中央留出大院）
  { level: 1, x: -26.5, w: 7.6, d: 6.2, floors: 2, style: 'horsehead', balcony: true, wing: null, id: 1 },
  { level: 1, x: -13.8, w: 8.0, d: 6.4, floors: 2, style: 'horsehead', balcony: true, wing: null, id: 2 },
  { level: 1, x: 11.2, w: 8.4, d: 6.4, floors: 2, style: 'horsehead', balcony: true, wing: 'right', id: 3 },
  { level: 1, x: 26.2, w: 7.4, d: 6.0, floors: 1, style: 'roofTerrace', balcony: false, wing: null, id: 4 },

  // 第二层
  { level: 2, x: -28.0, w: 7.6, d: 6.0, floors: 2, style: 'horsehead', balcony: false, wing: null, id: 5 },
  { level: 2, x: -17.2, w: 8.2, d: 6.2, floors: 2, style: 'gable', balcony: true, wing: null, id: 6 },
  { level: 2, x: -4.8, w: 8.6, d: 6.4, floors: 2, style: 'horsehead', balcony: true, wing: null, id: 7 },
  { level: 2, x: 6.8, w: 8.2, d: 6.2, floors: 2, style: 'horsehead', balcony: false, wing: 'right', id: 8 },
  { level: 2, x: 21.8, w: 8.4, d: 6.4, floors: 2, style: 'horsehead', balcony: true, wing: null, id: 9 },

  // 第三层
  { level: 3, x: -25.6, w: 8.0, d: 6.2, floors: 2, style: 'gable', balcony: true, wing: null, id: 10 },
  { level: 3, x: -14.6, w: 8.4, d: 6.4, floors: 2, style: 'horsehead', balcony: true, wing: null, id: 11 },
  { level: 3, x: -2.2, w: 9.0, d: 6.4, floors: 2, style: 'horsehead', balcony: false, wing: 'right', id: 12 },
  { level: 3, x: 11.8, w: 8.2, d: 6.2, floors: 2, style: 'roofTerrace', balcony: true, wing: null, id: 13 },
  { level: 3, x: 23.6, w: 8.4, d: 6.4, floors: 2, style: 'horsehead', balcony: true, wing: null, id: 14 },

  // 第四层（最高一排人家）
  { level: 4, x: -23.0, w: 8.0, d: 6.0, floors: 2, style: 'horsehead', balcony: false, wing: null, id: 15 },
  { level: 4, x: -11.2, w: 8.4, d: 6.4, floors: 2, style: 'horsehead', balcony: true, wing: null, id: 16 },
  { level: 4, x: 2.2, w: 8.4, d: 6.2, floors: 2, style: 'gable', balcony: true, wing: 'left', id: 17 },
  { level: 4, x: 14.8, w: 8.4, d: 6.4, floors: 2, style: 'horsehead', balcony: true, wing: null, id: 18 },
];

const WALL_TONES = [0xf6f1e4, 0xf2ecdd, 0xf8f3e8, 0xefe8d7];
const WOOD = 0x5c3b24;
const WOOD_MID = 0x734b2d;
const WOOD_LIGHT = 0x8d613b;
const TILE_DARK = 0x3f4b54;
const TILE_RIBS = [0x62727d, 0x5b6b76, 0x697984, 0x566570, 0x657580];
const STONE_GREYS = [0x9a958b, 0xa8a296, 0x8f8a80];

function roofHeightAt(zLocal, halfD, topY, drop) {
  const s = Math.min(1.05, Math.abs(zLocal) / halfD);
  return topY - drop * (1 - Math.pow(Math.max(0, 1 - s), 1.38)) + 0.16 * Math.pow(s, 6);
}

function roofSurfaceY(zLocal, xLocal, rw, halfD, topY, drop) {
  const s = Math.min(1.05, Math.abs(zLocal) / halfD);
  const cornerLift = 0.22 * Math.pow(Math.min(1.1, Math.abs(xLocal) / (rw / 2)), 6) * s * s;
  return roofHeightAt(zLocal, halfD, topY, drop) + cornerLift;
}

function addQuadOriented(batch, a, b, c, d, hexColor, hint, jitter = 0.03) {
  const col = new THREE.Color(hexColor).multiplyScalar(1 + rng.range(-jitter, jitter));
  const positions = [];
  const colors = [];
  const pushT = (p1, p2, p3) => {
    const ux = p2[0] - p1[0], uy = p2[1] - p1[1], uz = p2[2] - p1[2];
    const vx = p3[0] - p1[0], vy = p3[1] - p1[1], vz = p3[2] - p1[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const dot = nx * hint[0] + ny * hint[1] + nz * hint[2];
    const pts = dot >= 0 ? [p1, p2, p3] : [p1, p3, p2];
    pts.forEach((p) => {
      positions.push(p[0], p[1], p[2]);
      colors.push(col.r, col.g, col.b);
    });
  };
  pushT(a, b, c);
  pushT(a, c, d);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  if (!batch.buckets.has(MAT.toon)) batch.buckets.set(MAT.toon, []);
  batch.buckets.get(MAT.toon).push(g);
}

function addLocalQuad(batch, W, a, b, c, d, hexColor, localHint, jitter = 0.03) {
  const toW = (p) => new THREE.Vector3(p[0], p[1], p[2]).applyMatrix4(W).toArray();
  const hint = new THREE.Vector3(localHint[0], localHint[1], localHint[2]).transformDirection(W).toArray();
  addQuadOriented(batch, toW(a), toW(b), toW(c), toW(d), hexColor, hint, jitter);
}

function buildRoofGeometry(batch, W, rw, rd, wallTopY, rise) {
  const halfD = rd / 2;
  const hw = rw / 2;
  const topY = wallTopY + rise;
  const eaveY = wallTopY - 0.28;
  const drop = topY - eaveY;

  const yAt = (x, z) => roofSurfaceY(z, x, rw, halfD, topY, drop);

  // 屋面底板与瓦垄
  const nx = Math.floor(rw / 0.285);
  const ribStep = rw / nx;
  const ns = 10;
  const arcSteps = 4;

  for (const side of [1, -1]) {
    // 底板（瓦沟深色）
    for (let i = 0; i < nx; i++) {
      const x0 = -rw / 2 + i * ribStep;
      const x1 = x0 + ribStep;
      for (let k = 0; k < ns; k++) {
        const z0 = side * ((k / ns) * halfD);
        const z1 = side * (((k + 1) / ns) * halfD);
        addLocalQuad(
          batch,
          W,
          [x0, yAt(x0, z0) - 0.02, z0],
          [x1, yAt(x1, z0) - 0.02, z0],
          [x1, yAt(x1, z1) - 0.02, z1],
          [x0, yAt(x0, z1) - 0.02, z1],
          0x4c5964,
          [0, 1, side * 0.5],
          0.015
        );
      }
    }

    // 每条小青瓦垄：沿曲面的圆弧条带
    for (let i = 0; i <= nx; i++) {
      const x = -rw / 2 + i * ribStep;
      const col = TILE_RIBS[(i + (side > 0 ? 0 : 2)) % TILE_RIBS.length];
      const rRib = ribStep * 0.37;
      for (let k = 0; k < ns; k++) {
        const s0 = k / ns;
        const s1 = (k + 1) / ns;
        const z0 = side * s0 * halfD;
        const z1 = side * s1 * halfD;
        const y0 = yAt(x, z0);
        const y1 = yAt(x, z1);

        for (let a = 0; a < arcSteps; a++) {
          const ang0 = (a / arcSteps) * Math.PI;
          const ang1 = ((a + 1) / arcSteps) * Math.PI;
          const p00 = [x + Math.cos(ang0) * rRib, y0 + Math.sin(ang0) * rRib * 0.95 + 0.012, z0];
          const p01 = [x + Math.cos(ang1) * rRib, y0 + Math.sin(ang1) * rRib * 0.95 + 0.012, z0];
          const p10 = [x + Math.cos(ang0) * rRib, y1 + Math.sin(ang0) * rRib * 0.95 + 0.012, z1];
          const p11 = [x + Math.cos(ang1) * rRib, y1 + Math.sin(ang1) * rRib * 0.95 + 0.012, z1];
          const midAng = (ang0 + ang1) * 0.5;
          const hint = [Math.cos(midAng), Math.sin(midAng), side * 0.35];
          addLocalQuad(batch, W, p00, p01, p11, p10, col, hint, 0.025);
        }
      }
    }

    // 檐口瓦当与封檐板
    const eaveBox = cacheGeo('unitBox', () => new THREE.BoxGeometry(1, 1, 1));
    const disc = cacheGeo('wadang', () => new THREE.CylinderGeometry(0.085, 0.085, 0.06, 8));
    const ze = side * halfD;
    const ye = yAt(0, ze);
    const worldPos = (lx, ly, lz) => new THREE.Vector3(lx, ly, lz).applyMatrix4(W);
    const c1 = worldPos(-rw / 2, ye - 0.1, ze);
    const c2 = worldPos(rw / 2, ye - 0.1, ze);
    addBoxBetween(batch, c1, c2, 0.18, 0.12, WOOD);
    for (let x = -rw / 2 + 0.14; x < rw / 2 - 0.05; x += ribStep) {
      const wy = yAt(x, ze);
      const m = new THREE.Matrix4().multiplyMatrices(W, mat4(x, wy - 0.01, ze + side * 0.03, Math.PI / 2 - side * 0.35, 0, 0, 1, 1, 1));
      batch.add(disc, 0x4c5963, m);
    }

    // 椽子（檐下露出的木椽头）
    const rafterCount = Math.floor(rw / 0.55);
    for (let i = 0; i <= rafterCount; i++) {
      const x = -rw / 2 + 0.3 + (i / rafterCount) * (rw - 0.6);
      const a = worldPos(x, wallTopY - 0.35, side * (halfD - 1.05));
      const b = worldPos(x, yAt(x, ze) - 0.14, side * (halfD - 0.06));
      addBoxBetween(batch, a, b, 0.08, 0.08, WOOD_MID);
    }
  }

  // 正脊与两端翘起的鸱尾
  const ridgeBox = cacheGeo('unitBox', () => new THREE.BoxGeometry(1, 1, 1));
  batch.add(ridgeBox, 0x4b5862, new THREE.Matrix4().multiplyMatrices(W, mat4(0, topY + 0.12, 0, 0, 0, 0, rw - 0.3, 0.3, 0.34)));
  batch.add(ridgeBox, 0x36414a, new THREE.Matrix4().multiplyMatrices(W, mat4(0, topY + 0.26, 0, 0, 0, 0, rw - 0.5, 0.06, 0.4)));
  for (const sx of [-1, 1]) {
    batch.add(ridgeBox, 0x46535d, new THREE.Matrix4().multiplyMatrices(W, mat4(sx * (rw / 2 - 0.25), topY + 0.38, 0, 0, 0, -sx * 0.55, 0.26, 0.52, 0.28)));
    batch.add(ridgeBox, 0x3a454e, new THREE.Matrix4().multiplyMatrices(W, mat4(sx * (rw / 2 - 0.12), topY + 0.58, 0, 0, 0, -sx * 0.25, 0.14, 0.24, 0.22)));
  }

  // 用于描边的贴合凹曲面的封闭屋面薄板（底面低于所有瓦面，背面壳不会挡住瓦片）
  const slabPos = [];
  const sxN = 16;
  const szN = 8;
  const bottomY = wallTopY - 0.36;
  const slabTop = (ix, iz) => {
    const x = -hw + (rw * ix) / sxN;
    const z = -halfD + (rd * iz) / szN;
    return [x, yAt(x, z) + 0.05, z];
  };
  const slabBot = (ix, iz) => {
    const x = -hw + (rw * ix) / sxN;
    const z = -halfD + (rd * iz) / szN;
    return [x, bottomY, z];
  };
  const pushQuadRaw = (a, b, c, d, nHint) => {
    const tris = [[a, b, c], [a, c, d]];
    for (const [p, q, r] of tris) {
      const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2];
      const vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const order = nx * nHint[0] + ny * nHint[1] + nz * nHint[2] >= 0 ? [p, q, r] : [p, r, q];
      order.forEach((v) => slabPos.push(v[0], v[1], v[2]));
    }
  };
  for (let ix = 0; ix < sxN; ix++) {
    for (let iz = 0; iz < szN; iz++) {
      pushQuadRaw(slabTop(ix, iz), slabTop(ix + 1, iz), slabTop(ix + 1, iz + 1), slabTop(ix, iz + 1), [0, 1, 0]);
      pushQuadRaw(slabBot(ix, iz), slabBot(ix + 1, iz), slabBot(ix + 1, iz + 1), slabBot(ix, iz + 1), [0, -1, 0]);
    }
  }
  for (let ix = 0; ix < sxN; ix++) {
    pushQuadRaw(slabBot(ix, szN), slabBot(ix + 1, szN), slabTop(ix + 1, szN), slabTop(ix, szN), [0, 0, 1]);
    pushQuadRaw(slabBot(ix, 0), slabBot(ix + 1, 0), slabTop(ix + 1, 0), slabTop(ix, 0), [0, 0, -1]);
  }
  for (let iz = 0; iz < szN; iz++) {
    pushQuadRaw(slabBot(0, iz), slabBot(0, iz + 1), slabTop(0, iz + 1), slabTop(0, iz), [-1, 0, 0]);
    pushQuadRaw(slabBot(sxN, iz), slabBot(sxN, iz + 1), slabTop(sxN, iz + 1), slabTop(sxN, iz), [1, 0, 0]);
  }
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute(slabPos, 3));
  tri.computeVertexNormals();
  return { tri, topY, eaveY, halfD, drop };
}

function addGableInfills(batch, outlineBatch, W, w, d, wallTopY, topY, color) {
  const box = cacheGeo('unitBox', () => new THREE.BoxGeometry(1, 1, 1));
  for (const sx of [-1, 1]) {
    const zf = d / 2;
    // 用阶梯状白砖补满山墙（简洁且不开洞）
    const steps = 7;
    for (let i = 0; i < steps; i++) {
      const zStart = -zf + (i / steps) * 2 * zf;
      const zEnd = -zf + ((i + 1) / steps) * 2 * zf;
      const zMid = (zStart + zEnd) * 0.5;
      const hMax = topY - (topY - wallTopY) * (Math.abs(zMid) / zf) - 0.05;
      if (hMax <= wallTopY + 0.05) continue;
      const h = hMax - (wallTopY - 0.1);
      batch.add(box, color, new THREE.Matrix4().multiplyMatrices(W, mat4(sx * (w / 2 - 0.05), wallTopY - 0.1 + h / 2, zMid, 0, 0, 0, 0.26, h, zEnd - zStart + 0.01)));
    }
  }
}

function addHorseHeadWall(batch, outlineBatch, W, xSide, w, d, wallTopY, topY, halfD, drop) {
  const box = cacheGeo('unitBox', () => new THREE.BoxGeometry(1, 1, 1));
  const x = xSide * (w / 2 - 0.08);
  const thick = 0.38;
  const segs = [
    { z0: -d * 0.19, z1: d * 0.19, yTop: topY + 0.98 },
    { z0: -d * 0.38, z1: -d * 0.19, yTop: roofHeightAt(d * 0.3, halfD, topY, drop) + 0.88 },
    { z0: d * 0.19, z1: d * 0.38, yTop: roofHeightAt(d * 0.3, halfD, topY, drop) + 0.88 },
    { z0: -d / 2 - 0.28, z1: -d * 0.38, yTop: roofHeightAt(d * 0.44, halfD, topY, drop) + 0.82 },
    { z0: d * 0.38, z1: d / 2 + 0.28, yTop: roofHeightAt(d * 0.44, halfD, topY, drop) + 0.82 },
  ];
  segs.forEach((s) => {
    const len = s.z1 - s.z0;
    const zMid = (s.z0 + s.z1) * 0.5;
    const yBase = wallTopY - 0.5;
    const h = s.yTop - yBase;
    const wm = new THREE.Matrix4().multiplyMatrices(W, mat4(x, yBase + h / 2, zMid, 0, 0, 0, thick, h, len));
    batch.add(box, 0xf7f2e6, wm);
    outlineBatch.outline(box, wm, 1.35);
    // 小青瓦压顶 + 博风黑线 + 两端翘角
    const capM = new THREE.Matrix4().multiplyMatrices(W, mat4(x, s.yTop + 0.07, zMid, 0, 0, 0, thick + 0.28, 0.14, len + 0.12));
    batch.add(box, 0x46535d, capM);
    batch.add(box, 0x2f3a42, new THREE.Matrix4().multiplyMatrices(W, mat4(x, s.yTop - 0.05, zMid, 0, 0, 0, thick + 0.04, 0.09, len + 0.04)));
    for (const ez of [s.z0 - 0.02, s.z1 + 0.02]) {
      batch.add(box, 0x3d4952, new THREE.Matrix4().multiplyMatrices(W, mat4(x, s.yTop + 0.18, ez, 0, 0, 0, thick + 0.3, 0.12, 0.18)));
    }
  });
}

function addWindow(batch, W, x, y, z, ww, wh, side = 'front') {
  const box = cacheGeo('unitBox', () => new THREE.BoxGeometry(1, 1, 1));
  const place = (lx, ly, lz, sx, sy, sz, col) => {
    let m;
    if (side === 'front') m = new THREE.Matrix4().multiplyMatrices(W, mat4(x + lx, y + ly, z + lz, 0, 0, 0, sx, sy, sz));
    else m = new THREE.Matrix4().multiplyMatrices(W, mat4(x + lz, y + ly, z + lx, 0, Math.PI / 2, 0, sx, sy, sz));
    batch.add(box, col, m);
  };
  // 窗洞暗底
  place(0, 0, 0, ww, wh, 0.08, 0x2f231b);
  // 木窗框
  const f = 0.075;
  place(0, wh / 2, 0.04, ww + f, f, 0.1, WOOD);
  place(0, -wh / 2, 0.05, ww + 0.16, f * 1.2, 0.16, WOOD_MID);
  place(-ww / 2, 0, 0.04, f, wh, 0.1, WOOD);
  place(ww / 2, 0, 0.04, f, wh, 0.1, WOOD);
  // 花格窗棂
  const bars = Math.max(3, Math.round(ww / 0.24));
  for (let i = 1; i < bars; i++) {
    place(-ww / 2 + (i / bars) * ww, 0, 0.03, 0.035, wh - 0.06, 0.05, WOOD_LIGHT);
  }
  for (let j = 1; j < 3; j++) {
    place(0, -wh / 2 + (j / 3) * wh, 0.032, ww - 0.06, 0.035, 0.05, WOOD_LIGHT);
  }
}

function addDoor(batch, textures, W, zFront, doorW = 1.4, doorH = 2.2, coupletPair = ['五谷丰登', '六畜兴旺'], bannerText = '秋满农家') {
  const box = cacheGeo('unitBox', () => new THREE.BoxGeometry(1, 1, 1));
  const plane = cacheGeo('unitPlane', () => new THREE.PlaneGeometry(1, 1));
  const M = (lx, ly, lz, sx, sy, sz, rx = 0, ry = 0, rz = 0) =>
    new THREE.Matrix4().multiplyMatrices(W, mat4(lx, ly, lz, rx, ry, rz, sx, sy, sz));

  // 门框与门槛
  batch.add(box, WOOD, M(0, doorH / 2 + 0.05, zFront + 0.04, doorW + 0.34, doorH + 0.16, 0.18));
  batch.add(box, 0x6b4328, M(0, 0.09, zFront + 0.2, doorW + 0.7, 0.18, 0.7));
  batch.add(box, 0xaba396, M(0, 0.04, zFront + 0.55, doorW + 0.9, 0.08, 0.36));

  // 两扇木门
  for (const sx of [-1, 1]) {
    batch.add(box, 0x7a4d2d, M(sx * doorW * 0.25, doorH / 2, zFront + 0.13, doorW * 0.48, doorH - 0.04, 0.06));
    for (let k = -1; k <= 1; k++) {
      batch.add(box, 0x5e3921, M(sx * doorW * 0.25 + k * 0.2, doorH / 2, zFront + 0.165, 0.018, doorH - 0.1, 0.01));
    }
    // 铜门环
    const ring = cacheGeo('doorRing', () => new THREE.TorusGeometry(0.055, 0.012, 5, 10));
    batch.add(ring, 0xd9a740, M(sx * 0.16, doorH * 0.48, zFront + 0.2, 1, 1, 1));
  }

  // 门心红菱形福字贴
  batch.add(box, 0xc92c1e, M(0, doorH * 0.62, zFront + 0.172, 0.5, 0.5, 0.012, 0, 0, Math.PI / 4));
  batch.add(box, 0xe8b854, M(0, doorH * 0.62, zFront + 0.18, 0.28, 0.28, 0.01, 0, 0, Math.PI / 4));

  // 门两侧红对联
  const cMatL = textures.getCouplet(coupletPair[0]);
  const cMatR = textures.getCouplet(coupletPair[1]);
  batch.add(plane, 0xffffff, M(-(doorW / 2 + 0.38), doorH * 0.54, zFront + 0.135, 0.32, 1.65, 1), cMatL);
  batch.add(plane, 0xffffff, M(doorW / 2 + 0.38, doorH * 0.54, zFront + 0.135, 0.32, 1.65, 1), cMatR);

  // 门楣横批
  batch.add(plane, 0xffffff, M(0, doorH + 0.34, zFront + 0.135, 1.72, 0.43, 1), textures.getBanner(bannerText));
}

function addWaterVat(batch, outlineBatch, W, lx, lz) {
  const lathe = cacheGeo('waterVat', () => {
    const pts = [
      new THREE.Vector2(0.28, 0),
      new THREE.Vector2(0.38, 0.08),
      new THREE.Vector2(0.48, 0.32),
      new THREE.Vector2(0.5, 0.5),
      new THREE.Vector2(0.46, 0.72),
      new THREE.Vector2(0.43, 0.8),
      new THREE.Vector2(0.45, 0.86),
      new THREE.Vector2(0.4, 0.86),
      new THREE.Vector2(0.39, 0.76),
    ];
    return new THREE.LatheGeometry(pts, 20);
  });
  const p = new THREE.Vector3(lx, 0, lz).applyMatrix4(W);
  const scale = new THREE.Matrix4().makeScale(1, 1, 1);
  const m = new THREE.Matrix4().multiplyMatrices(W, mat4(lx, 0, lz));
  batch.add(lathe, 0x4c3327, m);
  outlineBatch.outline(lathe, m, 1.5);
  const rim = cacheGeo('vatRim', () => new THREE.TorusGeometry(0.445, 0.035, 6, 20));
  batch.add(rim, 0x3b271d, new THREE.Matrix4().multiplyMatrices(W, mat4(lx, 0.86, lz, Math.PI / 2, 0, 0)));
  const water = cacheGeo('waterDisc', () => new THREE.CircleGeometry(0.39, 20));
  batch.add(water, 0x4f777c, new THREE.Matrix4().multiplyMatrices(W, mat4(lx, 0.74, lz, -Math.PI / 2, 0, 0)));
}

function addWoodStool(batch, W, lx, lz, longBench = false) {
  const box = cacheGeo('unitBox', () => new THREE.BoxGeometry(1, 1, 1));
  const w = longBench ? 1.45 : 0.52;
  const d = longBench ? 0.36 : 0.46;
  const h = 0.38;
  batch.add(box, 0x8c5c35, new THREE.Matrix4().multiplyMatrices(W, mat4(lx, h, lz, 0, 0, 0, w, 0.07, d)));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      batch.add(box, 0x6e4729, new THREE.Matrix4().multiplyMatrices(W, mat4(lx + sx * (w / 2 - 0.07), h / 2, lz + sz * (d / 2 - 0.06), 0, 0, 0, 0.06, h, 0.06)));
    }
  }
  batch.add(box, 0x6e4729, new THREE.Matrix4().multiplyMatrices(W, mat4(lx, 0.14, lz, 0, 0, 0, w - 0.14, 0.04, 0.04)));
}

function addFirewoodStack(batch, W, lx, lz, w = 1.8, layers = 4) {
  const cyl = cacheGeo('logCyl', () => new THREE.CylinderGeometry(1, 1, 1, 8));
  const disc = cacheGeo('logEnd', () => new THREE.CircleGeometry(1, 8));
  for (let r = 0; r < layers; r++) {
    const n = Math.floor(w / 0.2) - (r % 2);
    for (let i = 0; i < n; i++) {
      const x = lx - w / 2 + 0.12 + i * 0.2 + (r % 2) * 0.09;
      const y = 0.09 + r * 0.165;
      const len = rng.range(0.85, 1.05);
      batch.add(cyl, rng.pick([0x5d3e27, 0x69472e, 0x533723]), new THREE.Matrix4().multiplyMatrices(W, mat4(x, y, lz, Math.PI / 2, 0, 0, 0.095, len, 0.095)));
      batch.add(disc, 0xc9a26b, new THREE.Matrix4().multiplyMatrices(W, mat4(x, y, lz + len / 2 + 0.004, 0, 0, 0, 0.085, 0.085, 1)));
    }
  }
}

export function buildAllHouses(ctx) {
  const list = [];
  HOUSE_SPECS.forEach((spec) => {
    list.push(buildHouse(ctx, spec));
  });
  return list;
}

function buildHouse(ctx, spec) {
  const { level, x, w, d, floors, style, balcony, wing, id } = spec;
  const p = PLATFORMS[level];
  const zBase = curveZ(p.zFrontBase, x);
  const zCenter = zBase - 4.8 - d / 2;
  const yBase = p.y;
  const rotY = -Math.atan(2 * CURVE_K * x) + rng.range(-0.03, 0.03);

  const W = mat4(x, yBase, zCenter, 0, rotY, 0);
  const LP = (lx, ly, lz) => new THREE.Vector3(lx, ly, lz).applyMatrix4(W);
  const LM = (localM) => new THREE.Matrix4().multiplyMatrices(W, localM);
  const batch = ctx.batch;
  const ob = ctx.outlineBatch;
  const box = cacheGeo('unitBox', () => new THREE.BoxGeometry(1, 1, 1));
  const wallColor = WALL_TONES[id % WALL_TONES.length];

  const h1 = 3.05;
  const wallTop = floors === 2 ? 5.75 : 3.75;

  // 墙基、白墙主体与描边
  batch.add(box, 0x8d887d, LM(mat4(0, 0.28, 0, 0, 0, 0, w + 0.26, 0.56, d + 0.26)));
  const wallM = LM(mat4(0, wallTop / 2 + 0.2, 0, 0, 0, 0, w, wallTop - 0.4, d));
  batch.add(box, wallColor, wallM);
  ob.outline(box, wallM, 1.45);
  // 墙脚微黄旧痕
  batch.add(box, 0xe5dcc7, LM(mat4(0, 0.78, 0, 0, 0, 0, w + 0.03, 0.44, d + 0.03)));

  // 木柱与横梁（外露徽派构架）
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      batch.add(box, WOOD, LM(mat4(sx * (w / 2 + 0.02), wallTop / 2, sz * (d / 2 + 0.02), 0, 0, 0, 0.2, wallTop - 0.2, 0.2)));
    }
  }
  batch.add(box, WOOD, LM(mat4(0, wallTop - 0.14, d / 2 + 0.03, 0, 0, 0, w + 0.1, 0.22, 0.16)));
  if (floors === 2) {
    batch.add(box, WOOD_MID, LM(mat4(0, h1 + 0.12, d / 2 + 0.025, 0, 0, 0, w, 0.18, 0.12)));
  }

  // 门窗
  const couplets = [
    ['五谷丰登', '六畜兴旺'],
    ['风和日丽', '五谷丰登'],
    ['春种秋收', '国泰民安'],
    ['硕果累累', '喜气洋洋'],
  ][id % 4];
  const banners = ['秋满农家', '五谷丰登', '岁岁平安', '丰收人家'];
  const doorW = 1.38;
  const doorH = 2.15;
  addDoor(batch, ctx.textures, W, d / 2, doorW, doorH, couplets, banners[id % banners.length]);

  const bays = w >= 8.2 ? [-w * 0.33, w * 0.33] : [-w * 0.31, w * 0.31];
  bays.forEach((wx, bi) => {
    addWindow(batch, W, wx, floors === 2 ? 1.95 : 2.0, d / 2 + 0.03, 1.15, 1.05, 'front');
    if (floors === 2) addWindow(batch, W, wx, 4.35, d / 2 + 0.03, 1.45, 1.25, 'front');
  });
  // 侧墙高窗
  for (const sx of [-1, 1]) {
    addWindow(batch, W, sx * (w / 2 + 0.03), floors === 2 ? 4.35 : 2.2, -0.8, 1.0, 0.95, 'side');
  }

  // 屋顶
  const rw = w + 1.15;
  const rd = d + 1.65;
  const rise = rd * 0.34;
  const roofInfo = buildRoofGeometry(batch, W, rw, rd, wallTop, rise);
  ob.outline(roofInfo.tri, LM(new THREE.Matrix4()), 1.55);

  if (style === 'horsehead') {
    addHorseHeadWall(batch, ob, W, -1, w, d, wallTop, roofInfo.topY, roofInfo.halfD, roofInfo.drop);
    addHorseHeadWall(batch, ob, W, 1, w, d, wallTop, roofInfo.topY, roofInfo.halfD, roofInfo.drop);
  } else {
    addGableInfills(batch, ob, W, w, d, wallTop, roofInfo.topY, wallColor);
    // 悬鱼装饰
    batch.add(box, WOOD, LM(mat4(0, wallTop + 0.55, d / 2 + 0.35, 0, 0, 0, 0.12, 0.6, 0.5)));
  }

  // 二楼挑廊与美人靠栏杆 + 门廊雨棚
  let eaveHookZ = d / 2 + 0.55;
  let eaveHookY = wallTop - 0.32;
  if (balcony && floors === 2) {
    const bw = w * 0.9;
    const bd = 1.35;
    const bz = d / 2 + bd / 2;
    // 挑廊地板与斜撑
    batch.add(box, WOOD_MID, LM(mat4(0, h1, bz, 0, 0, 0, bw, 0.14, bd)));
    for (let i = 0; i < 5; i++) {
      const sx = -bw / 2 + 0.2 + (i / 4) * (bw - 0.4);
      addBoxBetween(batch, LP(sx, h1 - 1.05, d / 2), LP(sx, h1 - 0.08, d / 2 + bd - 0.08), 0.11, 0.11, WOOD);
    }
    // 栏杆
    const railZ = d / 2 + bd - 0.06;
    batch.add(box, WOOD_LIGHT, LM(mat4(0, h1 + 0.86, railZ, 0, 0, 0, bw, 0.08, 0.09)));
    batch.add(box, WOOD, LM(mat4(0, h1 + 0.18, railZ, 0, 0, 0, bw, 0.07, 0.08)));
    for (let x = -bw / 2 + 0.12; x <= bw / 2 - 0.08; x += 0.24) {
      batch.add(box, WOOD_LIGHT, LM(mat4(x, h1 + 0.5, railZ, 0, 0, 0, 0.05, 0.68, 0.05)));
    }
    // 门廊柱
    for (const px of [-bw / 2 + 0.1, bw / 2 - 0.1]) {
      batch.add(box, WOOD, LM(mat4(px, (h1 + wallTop) / 2, railZ, 0, 0, 0, 0.15, wallTop - h1 + 0.1, 0.15)));
    }
    // 门廊小青瓦雨棚（从二楼窗下斜挑至廊前）
    const prw = bw + 0.8;
    const pz0 = d / 2 - 0.05;
    const pz1 = d / 2 + bd + 0.45;
    const py0 = wallTop - 0.05;
    const py1 = wallTop - 0.78;
    const pnx = Math.floor(prw / 0.28);
    for (let i = 0; i < pnx; i++) {
      const x0 = -prw / 2 + (i / pnx) * prw;
      const x1 = -prw / 2 + ((i + 1) / pnx) * prw;
      addLocalQuad(batch, W, [x0, py0 - 0.03, pz0], [x1, py0 - 0.03, pz0], [x1, py1 - 0.03, pz1], [x0, py1 - 0.03, pz1], 0x4c5964, [0, 1, 0.5], 0.015);
      // 瓦垄细条
      addBoxBetween(batch, LP(x0, py0 + 0.03, pz0), LP(x0, py1 + 0.03, pz1), 0.12, 0.08, TILE_RIBS[i % TILE_RIBS.length]);
    }
    addBoxBetween(batch, LP(-prw / 2, py1 - 0.08, pz1), LP(prw / 2, py1 - 0.08, pz1), 0.15, 0.12, WOOD);

    eaveHookZ = railZ + 0.15;
    eaveHookY = py1 - 0.16;

    // 挑廊栏杆内摆小竹匾、南瓜
    for (let i = 0; i < 3; i++) {
      const px = -bw * 0.32 + i * bw * 0.32;
      const wp = LP(px, h1 + 0.08, d / 2 + 0.55);
      addTray(batch, ctx.textures, {
        x: wp.x, y: wp.y, z: wp.z, r: 0.5, ry: rotY,
        crop: ['persimmon', 'chili', 'radish'][(id + i) % 3],
        chiliSink: ctx.chiliSink, windLevel: 0.7,
      });
    }
  }

  // 檐下竹竿横梁与悬挂（玉米串、红椒串、小竹篮、萝卜串、红灯笼）
  const hangBarY = eaveHookY + 0.06;
  addPoleBetween(batch, LP(-w / 2 - 0.15, hangBarY, eaveHookZ), LP(w / 2 + 0.15, hangBarY, eaveHookZ), 0.036, 0xc9ab5c);

  const nHang = Math.floor(w / 0.95);
  for (let i = 0; i < nHang; i++) {
    const lx = -w / 2 + 0.65 + i * ((w - 1.3) / Math.max(1, nHang - 1));
    // 门正上方少挂，避免挡住横批
    if (Math.abs(lx) < 1.05) continue;
    const hook = LP(lx, hangBarY, eaveHookZ + 0.05);
    const kindRoll = (i + id) % 7;
    let item = null;
    let amp = 0.09;
    if (kindRoll === 0 || kindRoll === 3) {
      item = makeCornBunch(ctx.textures, rng.int(6, 8));
      amp = 0.14;
    } else if (kindRoll === 1 || kindRoll === 4 || kindRoll === 6) {
      item = makeChiliString(rng.range(1.05, 1.4), 5);
      amp = 0.08;
    } else if (kindRoll === 2) {
      item = makeBambooBasket(ctx.textures, rng.range(0.21, 0.27), 0.28, rng.chance(0.5) ? 'chili' : null);
      amp = 0.11;
    } else {
      item = makeRadishString(rng.range(0.9, 1.2));
      amp = 0.08;
    }
    item.position.copy(hook);
    ctx.scene.add(item);
    ctx.swayList.push({ obj: item, phase: rng.range(0, Math.PI * 2), amp, freq: rng.range(1.3, 1.9), bias: rng.range(-0.03, 0.03) });
  }

  // 门口一对红灯笼（晃悠）
  for (const sx of [-1, 1]) {
    const l = makeLantern();
    l.position.copy(LP(sx * (doorW / 2 + 0.85), doorH + 0.55, d / 2 + 0.55));
    ctx.scene.add(l);
    ctx.swayList.push({ obj: l, phase: rng.range(0, 6.28), amp: 0.075, freq: 1.5, bias: 0 });
    addPoleBetween(batch, LP(sx * (doorW / 2 + 0.85), doorH + 0.62, d / 2 + 0.05), LP(sx * (doorW / 2 + 0.85), doorH + 0.62, d / 2 + 0.62), 0.025, WOOD);
  }

  // 外挑竹竿晒秋架（从屋檐上方挑出平行竹竿，成排竹匾伸向天空，阳光直射、长影落在屋面与白墙上）
  const poleRows = [wallTop + 0.24];
  poleRows.forEach((py, rowIdx) => {
    const groups = w >= 8.2 ? 3 : 2;
    for (let g = 0; g < groups; g++) {
      const gx = (g - (groups - 1) / 2) * 2.55;
      const span = 1.56;
      const len = 3.15;
      const zStart = d / 2;
      for (const px of [gx - span / 2, gx + span / 2]) {
        const a = LP(px, py, zStart - 0.35);
        const b = LP(px, py + 0.05, zStart + len);
        addPoleBetween(batch, a, b, 0.046, 0xd6b868);
        // 斜撑竹竿（撑在雨棚外侧墙面下，不碰雨棚）
        addPoleBetween(batch, LP(px, py - 1.25, zStart - 0.05), LP(px, py + 0.1, zStart + len * 0.86), 0.032, 0xc2a354);
      }
      addPoleBetween(batch, LP(gx - span / 2 - 0.2, py + 0.14, zStart + len - 0.1), LP(gx + span / 2 + 0.2, py + 0.14, zStart + len - 0.1), 0.036, 0xcfae5e);

      const cropsPair = ['chili', 'corn', 'chili', 'persimmon', 'corn', 'chili', 'pumpkin', 'corn', 'radish'];
      for (let t = 0; t < 2; t++) {
        const lz = zStart + 0.85 + t * 1.62;
        const ly = py + ((lz - zStart) / len) * 0.05 + 0.046;
        const wp = LP(gx, ly, lz);
        const crop = cropsPair[(id + g * 2 + t + rowIdx * 3) % cropsPair.length];
        addTray(batch, ctx.textures, {
          x: wp.x, y: wp.y, z: wp.z,
          r: 0.8,
          rx: 0.04,
          ry: rotY,
          crop,
          chiliSink: ctx.chiliSink,
          windLevel: 1.0,
        });
      }
      const outer = LP(gx, py + 0.1, zStart + len - 0.1);
      const dangling = g % 2 === 0 ? makeChiliString(1.2, 5) : makeCornBunch(ctx.textures, 6);
      dangling.position.copy(outer);
      ctx.scene.add(dangling);
      ctx.swayList.push({ obj: dangling, phase: rng.range(0, 6.28), amp: 0.12, freq: rng.range(1.3, 1.8), bias: 0 });
    }
  });

  // 屋顶上摊晒：正脊一排圆南瓜 + 屋坡上几只斜放的竹匾
  const nRidgePumpkins = Math.floor(w / 1.1);
  for (let i = 0; i < nRidgePumpkins; i++) {
    const lx = -w * 0.4 + (i / Math.max(1, nRidgePumpkins - 1)) * w * 0.8;
    const p1 = LP(lx, roofInfo.topY + 0.28, 0.08);
    addPumpkin(batch, p1.x, p1.y, p1.z, rng.range(0.25, 0.32));
  }
  // 前坡屋顶摆两排竹匾（贴着瓦坡斜度，红橙黄铺满屋顶又留出青灰瓦垄）
  const roofCrops = ['chili', 'corn', 'persimmon', 'chili', 'pumpkin', 'corn', 'chili', 'corn', 'radish'];
  for (let row = 0; row < 2; row++) {
    for (let k = 0; k < 3; k++) {
      const lx = (k - 1) * (w * 0.27) + (row % 2 ? 0.22 : -0.12);
      const lz = roofInfo.halfD * (row === 0 ? 0.34 : 0.67);
      const ly = roofSurfaceY(lz, lx, rw, roofInfo.halfD, roofInfo.topY, roofInfo.drop);
      const slopeDy = (roofSurfaceY(lz + 0.1, lx, rw, roofInfo.halfD, roofInfo.topY, roofInfo.drop) - ly) / 0.1;
      const wp = LP(lx, ly + 0.08, lz);
      addTray(batch, ctx.textures, {
        x: wp.x, y: wp.y, z: wp.z, r: 0.64,
        rx: -Math.atan(slopeDy), ry: rotY,
        crop: roofCrops[(id * 2 + row * 3 + k) % roofCrops.length],
        chiliSink: ctx.chiliSink, windLevel: 0.95,
      });
    }
  }

  // 晒台厢房（平顶矮墙围合的晒台，铺满竹匾与南瓜）或普通厢房
  let wingSpan = 0;
  if (wing) {
    const side = wing === 'left' ? -1 : 1;
    const ww = 3.5;
    const wd = d * 0.88;
    const wh = floors === 2 ? 3.35 : 3.05;
    const wx = side * (w / 2 + ww / 2 - 0.05);
    wingSpan = ww;

    if (style === 'roofTerrace' || id % 2 === 1 || wing) {
      // 平顶晒台
      batch.add(box, 0x8f8a7e, LM(mat4(wx, 0.26, -0.2, 0, 0, 0, ww + 0.2, 0.52, wd + 0.2)));
      const wm = LM(mat4(wx, wh / 2, -0.2, 0, 0, 0, ww, wh, wd));
      batch.add(box, wallColor, wm);
      ob.outline(box, wm, 1.4);
      // 晒台地面与女儿墙
      batch.add(box, 0xb6a88f, LM(mat4(wx, wh + 0.03, -0.2, 0, 0, 0, ww - 0.2, 0.06, wd - 0.2)));
      const pH = 0.52;
      batch.add(box, 0xf4efe2, LM(mat4(wx, wh + pH / 2, -0.2 + wd / 2 - 0.1, 0, 0, 0, ww, pH, 0.2)));
      batch.add(box, 0xf4efe2, LM(mat4(wx, wh + pH / 2, -0.2 - wd / 2 + 0.1, 0, 0, 0, ww, pH, 0.2)));
      batch.add(box, 0xf4efe2, LM(mat4(wx + side * (ww / 2 - 0.1), wh + pH / 2, -0.2, 0, 0, 0, 0.2, pH, wd)));
      for (const dz of [-wd / 2, wd / 2]) {
        batch.add(box, 0x46535d, LM(mat4(wx, wh + pH + 0.05, -0.2 + dz, 0, 0, 0, ww + 0.12, 0.1, 0.34)));
      }
      batch.add(box, 0x46535d, LM(mat4(wx + side * ww / 2, wh + pH + 0.05, -0.2, 0, 0, 0, 0.34, 0.1, wd + 0.12)));

      // 晒台小门与窗
      addWindow(batch, W, wx, wh * 0.6, -0.2 + wd / 2 + 0.03, 1.1, 1.05, 'front');

      // 晒台上 2x3 摆满大竹匾
      const cropSet = ['chili', 'corn', 'persimmon', 'chili', 'radish', 'pumpkin'];
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 3; c++) {
          const lx = wx - ww * 0.23 + r * ww * 0.46;
          const lz = -0.2 - wd * 0.28 + c * wd * 0.28;
          const wp = LP(lx, wh + 0.07, lz);
          addTray(batch, ctx.textures, {
            x: wp.x, y: wp.y, z: wp.z, r: 0.76, ry: rotY,
            crop: cropSet[(id + r * 3 + c) % cropSet.length],
            chiliSink: ctx.chiliSink, windLevel: 1.0,
          });
        }
      }
      // 晒台边码几个大南瓜
      for (let k = 0; k < 3; k++) {
        const wp = LP(wx + side * (ww * 0.3), wh + 0.06, -0.2 + wd * 0.3 - k * 0.55);
        addPumpkin(batch, wp.x, wp.y, wp.z, 0.27);
      }
    }
  }

  // 屋前院落晾晒（木架、竹匾阵、靠屋角的器物）
  const frontZLocal = d / 2 + 1.35;

  for (const side of [-1, 1]) {
    const lx = side * w * 0.23;
    const wp = LP(lx, 0.03, frontZLocal + 0.35);
    if (id % 3 === 0 && side === -1) {
      addWoodRack(batch, ctx.textures, {
        x: wp.x, y: wp.y, z: wp.z, w: 3.1, d: 1.35,
        levels: [0.48, 1.4], rotY,
        crops: side < 0 ? ['chili', 'persimmon'] : ['corn', 'radish'],
        chiliSink: ctx.chiliSink, windLevel: 1.0,
      });
    } else {
      // 两只大竹匾放在地面矮竹架上
      addPoleBetween(batch, LP(lx - 1.3, 0.05, frontZLocal - 0.2), LP(lx + 1.3, 0.05, frontZLocal - 0.2), 0.045, 0xc9ab5e);
      addPoleBetween(batch, LP(lx - 1.3, 0.05, frontZLocal + 0.95), LP(lx + 1.3, 0.05, frontZLocal + 0.95), 0.045, 0xc9ab5e);
      for (let t = 0; t < 2; t++) {
        const p = LP(lx + (t - 0.5) * 1.34, 0.09, frontZLocal + 0.35);
        addTray(batch, ctx.textures, {
          x: p.x, y: p.y, z: p.z, r: 0.62, ry: rotY,
          crop: ['chili', 'corn', 'persimmon', 'radish', 'chili'][(id + (side > 0 ? 1 : 0) + t) % 5],
          chiliSink: ctx.chiliSink, windLevel: 1.0,
        });
      }
      // 竹匾旁放几个大圆南瓜
      addPumpkin(batch, LP(lx + side * 1.35, 0, frontZLocal + 0.1).x, 0.02, LP(lx + side * 1.35, 0, frontZLocal + 0.1).z, 0.36, null, true, ob);
      addPumpkin(batch, LP(lx + side * 1.55, 0, frontZLocal + 0.7).x, 0.02, LP(lx + side * 1.55, 0, frontZLocal + 0.7).z, 0.29);
    }
  }

  // 屋角靠着水缸、竹梯、竹耙和木凳 + 屋檐下挂篮红椒（已有悬挂）
  addWaterVat(batch, ob, W, w / 2 - 0.5, d / 2 + 0.65);
  const ladH = wallTop + 0.85;
  const ladZLocal = d / 2 + Math.sin(0.22) * ladH + 0.06;
  const ladPos = LP(-w / 2 + 0.42, 0, ladZLocal);
  addBambooLadder(batch, ladPos.x, yBase, ladPos.z, rotY, ladH, -0.22);
  addBambooRake(batch, LP(w / 2 - 1.25, 0, d / 2 + 0.48).x, yBase, LP(w / 2 - 1.25, 0, d / 2 + 0.48).z, rotY - 0.12, 0.22);
  addWoodStool(batch, W, w / 2 - 1.85, d / 2 + 0.52, id % 2 === 0);
  addFirewoodStack(batch, W, w / 2 + (wing === 'right' ? -wingSpan - 0.9 : 0.85), 0.4, 1.5, 4);

  // 屋檐下墙边再放一只小竹篮（落地）
  const basket = makeBambooBasket(ctx.textures, 0.28, 0.32, 'chili');
  basket.position.copy(LP(-w / 2 + 1.1, 0.32, d / 2 + 0.95));
  ctx.scene.add(basket);

  const footprint = {
    id,
    level,
    x,
    z: zCenter,
    w: w + (wing ? wingSpan : 0),
    d: d,
    y: yBase,
    rotY,
    frontZ: zBase - 4.8,
    eaveWorld: LP(w * 0.35, 0, d / 2 + 0.8),
  };
  ctx.houseFootprints.push(footprint);
  if (id % 3 === 0) {
    ctx.smokeSources.push(LP(w * 0.22, roofInfo.topY + 0.4, -0.6));
    // 小烟囱
    batch.add(box, 0x6d655c, LM(mat4(w * 0.22, roofInfo.topY + 0.05, -0.6, 0, 0, 0, 0.48, 0.9, 0.48)));
    batch.add(box, 0x4d463f, LM(mat4(w * 0.22, roofInfo.topY + 0.52, -0.6, 0, 0, 0, 0.58, 0.08, 0.58)));
  }
  return footprint;
}
