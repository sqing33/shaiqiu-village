import * as THREE from 'three';
import { MAT, mat4, cacheGeo, rng } from './materials.js';
import { PLATFORMS, STAIRS, curveZ, terrainHeightAt } from './terrain.js';
import { addPoleBetween } from './crops.js';

export function getMapleLeafGeo() {
  return cacheGeo('mapleLeaf', () => {
    const s = new THREE.Shape();
    // 五裂枫叶轮廓（原点在叶柄基部，叶尖朝 +Y）
    const pts = [
      [0, 0], [-0.045, 0.06], [-0.15, 0.045], [-0.12, 0.11], [-0.22, 0.16],
      [-0.15, 0.2], [-0.18, 0.27], [-0.09, 0.25], [-0.075, 0.34], [0, 0.4],
      [0.075, 0.34], [0.09, 0.25], [0.18, 0.27], [0.15, 0.2], [0.22, 0.16],
      [0.12, 0.11], [0.15, 0.045], [0.045, 0.06],
    ];
    s.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
    s.closePath();
    const g = new THREE.ShapeGeometry(s, 1);
    // 重心移到叶片中部并轻微对折
    g.translate(0, -0.18, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      p.setZ(i, Math.abs(x) * 0.28);
    }
    g.computeVertexNormals();
    return g;
  });
}

export function getGinkgoLeafGeo() {
  return cacheGeo('ginkgoLeaf', () => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(-0.03, 0.08);
    // 扇形外缘（带中间浅凹口）
    for (let i = 0; i <= 16; i++) {
      const a = Math.PI * (0.12 + (0.76 * i) / 16);
      const notch = i === 8 ? 0.85 : 1;
      const r = 0.2 * notch;
      s.lineTo(Math.cos(a) * r, 0.06 + Math.sin(a) * r);
    }
    s.lineTo(0.03, 0.08);
    s.closePath();
    const g = new THREE.ShapeGeometry(s, 1);
    g.translate(0, -0.13, 0);
    g.computeVertexNormals();
    return g;
  });
}

function taperedSegment(batch, a, b, r0, r1, color, outlineBatch = null, thickness = 1.5) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  if (len < 1e-4) return;
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  const m = new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1));
  const key = `seg_${r0.toFixed(3)}_${r1.toFixed(3)}_${len.toFixed(3)}`;
  const geo = new THREE.CylinderGeometry(r1, r0, len, 8, 1);
  batch.add(geo, color, m);
  if (outlineBatch) outlineBatch.outline(geo, m, thickness);
}

function makeFoliageBlobGeo(key, radius, seedOffset) {
  return cacheGeo(key, () => {
    const g = new THREE.IcosahedronGeometry(radius, 1);
    const p = g.attributes.position;
    const localRng = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      // 同一顶点位置得到一致扰动，保证非索引面闭合
      const h = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seedOffset) * 43758.5453;
      const r = 0.88 + (h - Math.floor(h)) * 0.24;
      p.setXYZ(i, x * r * 1.12, y * r * 0.82, z * r * 1.12);
    }
    g.computeVertexNormals();
    // 烘焙上亮下暗体积色阶（灰度乘色）
    const colors = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / radius;
      const shade = 0.74 + 0.32 * (y * 0.5 + 0.5);
      colors[i * 3] = shade;
      colors[i * 3 + 1] = shade;
      colors[i * 3 + 2] = shade;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return g;
  });
}

export function buildMaple(ctx, x, y, z, scale = 1, seed = 1, isHero = false) {
  const batch = ctx.batch;
  const ob = ctx.outlineBatch;
  const s = scale;
  const bark = 0x5a3b2c;
  const barkDark = 0x4c3023;

  // 弯曲主干分两段
  const p0 = new THREE.Vector3(x, y, z);
  const p1 = new THREE.Vector3(x + 0.35 * s, y + 1.5 * s, z + 0.2 * s);
  const p2 = new THREE.Vector3(x - 0.15 * s, y + 2.9 * s, z - 0.1 * s);
  taperedSegment(batch, p0, p1, 0.62 * s, 0.5 * s, bark, ob, 1.9);
  taperedSegment(batch, p1, p2, 0.5 * s, 0.38 * s, bark, ob, 1.8);

  // 树根露出地面（老枫树盘根）
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + seed;
    taperedSegment(
      batch,
      new THREE.Vector3(x + Math.cos(a) * 0.15, y + 0.45 * s, z + Math.sin(a) * 0.15),
      new THREE.Vector3(x + Math.cos(a) * 1.15 * s, y + 0.02, z + Math.sin(a) * 1.15 * s),
      0.24 * s, 0.08 * s, barkDark, ob, 1.4
    );
  }

  const reds = [0xc91f18, 0xd92b1c, 0xe33b1e, 0xb81816, 0xee4e21, 0xf06424, 0xd6281a];
  const leafCard = getMapleLeafGeo();
  const tips = [];

  // 五大主枝向四周伸展
  const branchDefs = [
    { ang: 0.3, reach: 4.4, up: 3.4 },
    { ang: 1.55, reach: 4.8, up: 3.0 },
    { ang: 2.7, reach: 4.3, up: 3.8 },
    { ang: 3.95, reach: 4.6, up: 3.2 },
    { ang: 5.15, reach: 4.0, up: 4.0 },
  ];

  branchDefs.forEach((bd, bi) => {
    const mid = new THREE.Vector3(x + Math.cos(bd.ang) * bd.reach * 0.52 * s, p2.y + bd.up * 0.45 * s, z + Math.sin(bd.ang) * bd.reach * 0.52 * s);
    const end = new THREE.Vector3(x + Math.cos(bd.ang + 0.15) * bd.reach * s, p2.y + bd.up * s, z + Math.sin(bd.ang + 0.15) * bd.reach * s);
    taperedSegment(batch, p2, mid, 0.3 * s, 0.2 * s, bark, ob, 1.5);
    taperedSegment(batch, mid, end, 0.2 * s, 0.09 * s, barkDark, ob, 1.3);

    // 每个主枝末端与中段各布置叶团簇
    const clusterCenters = [
      end.clone(),
      mid.clone().lerp(end, 0.5).add(new THREE.Vector3(0, 1.1 * s, 0)),
      end.clone().add(new THREE.Vector3(Math.cos(bd.ang + 0.7) * 1.3 * s, 0.4 * s, Math.sin(bd.ang + 0.7) * 1.3 * s)),
      end.clone().add(new THREE.Vector3(Math.cos(bd.ang - 0.7) * 1.2 * s, -0.4 * s, Math.sin(bd.ang - 0.7) * 1.2 * s)),
    ];
    clusterCenters.forEach((cc, ci) => {
      addLeafCluster(batch, cc, rng.range(1.5, 2.2) * s, reds, leafCard, isHero ? 26 : 12);
      tips.push(cc.clone());
    });
  });

  // 顶部中心树冠团
  const crown = new THREE.Vector3(x + 0.1 * s, y + 7.4 * s, z);
  addLeafCluster(batch, crown, 2.3 * s, reds, leafCard, isHero ? 34 : 14);
  addLeafCluster(batch, crown.clone().add(new THREE.Vector3(1.8 * s, -0.8 * s, 0.6 * s)), 1.9 * s, reds, leafCard, 20);
  addLeafCluster(batch, crown.clone().add(new THREE.Vector3(-1.8 * s, -0.6 * s, -0.5 * s)), 2.0 * s, reds, leafCard, 20);
  tips.push(crown.clone());

  return { x, y, z, tips, canopyRadius: 6.5 * s, topY: y + 9.2 * s };
}

function addLeafCluster(batch, center, r, palette, leafGeo, cardCount) {
  const blobs = 5;
  for (let i = 0; i < blobs; i++) {
    const a = (i / blobs) * Math.PI * 2 + rng.range(-0.4, 0.4);
    const off = i === 0 ? new THREE.Vector3(0, r * 0.22, 0) : new THREE.Vector3(Math.cos(a) * r * 0.48, rng.range(-0.1, 0.35) * r, Math.sin(a) * r * 0.48);
    const br = i === 0 ? r * 0.85 : r * rng.range(0.55, 0.74);
    const qBr = Math.round(br * 4) / 4;
    const key = `foliage_${qBr.toFixed(2)}_${i}`;
    const g = makeFoliageBlobGeo(key, br, i * 3.7 + r);
    const col = palette[(i + Math.floor(r * 10)) % palette.length];
    batch.add(g, col, mat4(center.x + off.x, center.y + off.y, center.z + off.z, 0, rng.range(0, 6.28), 0, 1, 1, 1));
  }

  // 外缘散出枫叶小卡片，让轮廓有叶形细节
  for (let i = 0; i < cardCount; i++) {
    const theta = rng.range(0, Math.PI * 2);
    const phi = Math.acos(rng.range(-0.45, 1));
    const nx = Math.sin(phi) * Math.cos(theta);
    const ny = Math.cos(phi);
    const nz = Math.sin(phi) * Math.sin(theta);
    const px = center.x + nx * r * 1.05;
    const py = center.y + ny * r * 0.82;
    const pz = center.z + nz * r * 1.05;
    const col = palette[rng.int(0, palette.length - 1)];
    const sc = rng.range(1.1, 1.8);
    batch.add(leafGeo, col, mat4(px, py, pz, rng.range(-1.2, 1.2), theta + rng.range(-0.8, 0.8), rng.range(-0.8, 0.8), sc), MAT.toonDouble);
  }
}

export function buildGinkgo(ctx, x, y, z, scale = 1) {
  const batch = ctx.batch;
  const ob = ctx.outlineBatch;
  const s = scale;
  const bark = 0x77675a;

  const p0 = new THREE.Vector3(x, y, z);
  const p1 = new THREE.Vector3(x + 0.15 * s, y + 2.8 * s, z - 0.1 * s);
  const p2 = new THREE.Vector3(x + 0.1 * s, y + 5.6 * s, z + 0.1 * s);
  taperedSegment(batch, p0, p1, 0.55 * s, 0.4 * s, bark, ob, 1.8);
  taperedSegment(batch, p1, p2, 0.4 * s, 0.24 * s, bark, ob, 1.6);

  const golds = [0xf7c424, 0xffd136, 0xf0b019, 0xfbc92c, 0xe8a515];
  const leafGeo = getGinkgoLeafGeo();

  const nLimbs = 8;
  for (let i = 0; i < nLimbs; i++) {
    const a = (i / nLimbs) * Math.PI * 2 + 0.2;
    const hStart = y + (3.4 + (i % 3) * 0.9) * s;
    const start = new THREE.Vector3(x, hStart, z);
    const mid = new THREE.Vector3(x + Math.cos(a) * 2.4 * s, hStart + 1.8 * s, z + Math.sin(a) * 2.4 * s);
    const end = new THREE.Vector3(x + Math.cos(a) * 4.1 * s, hStart + 3.1 * s, z + Math.sin(a) * 4.1 * s);
    taperedSegment(batch, start, mid, 0.2 * s, 0.12 * s, bark, ob, 1.3);
    taperedSegment(batch, mid, end, 0.12 * s, 0.05 * s, bark, ob, 1.1);
    addLeafCluster(batch, end, rng.range(1.5, 1.95) * s, golds, leafGeo, 18);
    addLeafCluster(batch, mid.clone().add(new THREE.Vector3(0, 0.8 * s, 0)), rng.range(1.2, 1.55) * s, golds, leafGeo, 12);
  }
  addLeafCluster(batch, new THREE.Vector3(x, y + 9.4 * s, z), 2.2 * s, golds, leafGeo, 24);
  addLeafCluster(batch, new THREE.Vector3(x + 1.2 * s, y + 8.6 * s, z + 0.8 * s), 1.8 * s, golds, leafGeo, 16);

  // 树下金黄落叶毯
  scatterGroundLeaves(batch, leafGeo, golds, x, z, y, 7.2, 900, null);
  return { x, y, z, canopyRadius: 5.5 * s, topY: y + 10.5 * s };
}

function scatterGroundLeaves(batch, leafGeo, palette, cx, cz, cy, radius, count, groundFn) {
  for (let i = 0; i < count; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = Math.pow(rng.next(), 0.72) * radius;
    const lx = cx + Math.cos(a) * r;
    const lz = cz + Math.sin(a) * r;
    let ly = groundFn ? groundFn(lx, lz) : cy;
    if (ly === null || ly === undefined) continue;
    const s = rng.range(0.36, 0.62);
    batch.add(
      leafGeo,
      palette[rng.int(0, palette.length - 1)],
      mat4(lx, ly + 0.045 + rng.range(0, 0.03), lz, -Math.PI / 2 + rng.range(-0.22, 0.22), rng.range(0, Math.PI * 2), rng.range(-0.2, 0.2), s, s, s, 'YXZ'),
      MAT.toonDouble
    );
  }
}

export function buildTreesAndLeaves(ctx, terrainInfo) {
  // 院中老枫树
  const maple = buildMaple(ctx, -5.4, PLATFORMS[1].y, 24.8, 1.06, 2.3, true);
  ctx.mapleInfo = maple;

  // 村口银杏（在井旁，与石碑呼应）
  const ginkgo = buildGinkgo(ctx, -13.8, 0, 41.5, 1.02);
  ctx.ginkgoInfo = ginkgo;
  // 右侧村口再一株略小的银杏呼应画面
  buildGinkgo(ctx, 32.5, 0, 51.5, 0.86);

  // 山坡角落点几株小枫树，满山红点
  const extraMaples = [
    [-31.5, curveZ(32, -31.5) - 3.5, 0.78],
    [31.2, curveZ(20, 31.2) - 3.4, 0.82],
    [-31.0, curveZ(8, -31.0) - 3.0, 0.75],
    [29.8, curveZ(-4, 29.8) - 3.0, 0.8],
    [-29.0, curveZ(-16, -29.0) - 3.0, 0.85],
  ];
  extraMaples.forEach(([x, z, sc], i) => {
    const y = terrainHeightAt(x, z);
    buildMaple(ctx, x, y, z, sc, i * 1.7 + 0.5, false);
  });

  // 老枫树周围地面落叶
  const maplePalette = [0xc91f18, 0xe0321e, 0xd92b1c, 0xf05222, 0xb81816, 0xe8451e];
  const py = PLATFORMS[1].y;
  scatterGroundLeaves(ctx.batch, getMapleLeafGeo(), maplePalette, -5.4, 24.8, py, 9.5, 3800, (lx, lz) => {
    // 只落在 P1 台地范围内
    if (lz > curveZ(32, lx) - 0.2 || lz < curveZ(20, lx) || lx < -33 || lx > 33) return null;
    return py;
  });

  // 石阶上厚厚铺红叶：靠近老枫树的几段石阶铺得最厚，其余石阶零星点缀
  const leafGeo = getMapleLeafGeo();
  terrainInfo.stairSurfaces.forEach((st) => {
    const distToMaple = Math.hypot((st.xMin + st.xMax) / 2 - maple.x, (st.zMin + st.zMax) / 2 - maple.z);
    const isCourtyardStair = Math.abs((st.xMin + st.xMax) / 2 + 3.2) < 2.2 || Math.abs((st.xMin + st.xMax) / 2 + 1.5) < 1.8;
    const n = distToMaple < 7.5 || isCourtyardStair ? rng.int(80, 115) : distToMaple < 20 ? rng.int(16, 28) : rng.int(4, 8);
    for (let i = 0; i < n; i++) {
      const lx = rng.range(st.xMin, st.xMax);
      // 叶片在踢面根部略微堆积，像被风扫到阶角
      const lz = rng.chance(0.45) ? st.zMin + (st.zMax - st.zMin) * 0.15 : rng.range(st.zMin, st.zMax);
      const s = rng.range(0.42, 0.72);
      ctx.batch.add(
        leafGeo,
        rng.pick(maplePalette),
        mat4(lx, st.y + 0.015 + rng.range(0, 0.025), lz, -Math.PI / 2 + rng.range(-0.14, 0.14), rng.range(0, Math.PI * 2), rng.range(-0.12, 0.12), s, s, s, 'YXZ'),
        MAT.toonDouble
      );
    }
  });

  // 从石阶一路飘落到村口小路上的红叶带
  scatterGroundLeaves(ctx.batch, leafGeo, maplePalette, -3.2, 40.0, 0, 5.2, 420, (lx, lz) => (lz > 33 && lz < 53 ? 0.05 : null));

  // 几丛青竹与灌木点缀山墙转角（小面积冷色衬出红黄）
  const bambooSpots = [
    [-31.5, curveZ(20, -31.5) - 7.5],
    [32.0, curveZ(32, 32) - 6.5],
    [-20.5, curveZ(8, -20.5) - 9.0],
    [29.5, curveZ(20, 29.5) - 8.5],
  ];
  bambooSpots.forEach(([bx, bz]) => addBambooClump(ctx.batch, bx, terrainHeightAt(bx, bz), bz));
}

function addBambooClump(batch, x, y, z) {
  for (let i = 0; i < 12; i++) {
    const ox = x + rng.range(-1.1, 1.1);
    const oz = z + rng.range(-1.1, 1.1);
    const h = rng.range(4.5, 7.5);
    const leanX = rng.range(-0.8, 0.8);
    const leanZ = rng.range(-0.8, 0.8);
    addPoleBetween(batch, new THREE.Vector3(ox, y, oz), new THREE.Vector3(ox + leanX, y + h, oz + leanZ), 0.055, rng.pick([0x7c9a49, 0x8da854, 0x6d8d40]), true);
    // 竹叶簇
    for (let k = 0; k < 5; k++) {
      const t = rng.range(0.5, 1.0);
      const px = ox + leanX * t + rng.range(-0.6, 0.6);
      const py = y + h * t;
      const pz = oz + leanZ * t + rng.range(-0.6, 0.6);
      const cone = cacheGeo('bambooLeafSpray', () => {
        const g = new THREE.ConeGeometry(0.35, 1.2, 4);
        g.rotateX(Math.PI * 0.42);
        return g;
      });
      batch.add(cone, rng.pick([0x7d9f4b, 0x94b05b, 0x6c8e41]), mat4(px, py, pz, rng.range(-0.4, 0.4), rng.range(0, 6.28), rng.range(-0.5, 0.5)));
    }
  }
}
