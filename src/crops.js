import * as THREE from 'three';
import { MAT, mat4, cacheGeo, rng, GeoBatch } from './materials.js';

const UP = new THREE.Vector3(0, 1, 0);

export const PALETTE = {
  chili: [0xd92218, 0xe52d1b, 0xc71b15, 0xef3d1d, 0xd9281c, 0xe83822],
  pumpkin: [0xf5821f, 0xff9324, 0xea6b18, 0xf88a1e, 0xf27519],
  corn: [0xf7c832, 0xffd03e, 0xf0b826, 0xf8cd34],
  persimmon: [0xf07422, 0xe8641a, 0xf58432, 0xeb6d20],
  bamboo: [0xd2b466, 0xc8ab5b, 0xdac070, 0xc2a251],
  wood: 0x6e472c,
  woodDark: 0x4e311e,
  woodLight: 0x8f623c,
};

// ---------------------------------------------------------------------------
// 基础几何（烘焙灰度明暗或固有色到顶点色，供相乘着色）
// ---------------------------------------------------------------------------

export function getPumpkinGeo() {
  return cacheGeo('pumpkin', () => {
    const geo = new THREE.SphereGeometry(1, 16, 10);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);
      const theta = Math.atan2(z, x);
      const rib = Math.cos(theta * 8);
      const rScale = 1 + 0.088 * rib;
      x *= rScale;
      z *= rScale;
      let ny = y * 0.76;
      if (y > 0.55) ny -= (y - 0.55) * 0.42;
      if (y < -0.55) ny += (-0.55 - y) * 0.3;
      pos.setXYZ(i, x, ny, z);
      const shade = (0.8 + 0.2 * (rib * 0.5 + 0.5)) * (0.88 + 0.14 * (y * 0.5 + 0.5));
      colors[i * 3] = shade;
      colors[i * 3 + 1] = shade;
      colors[i * 3 + 2] = shade * 0.98;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  });
}

export function getChiliGeo() {
  return cacheGeo('chili', () => {
    const rings = 6;
    const sides = 5;
    const positions = [];
    const colors = [];
    const indices = [];

    const centerAt = (t) => new THREE.Vector3((t - 0.5) * 0.44, 0, 0.045 * Math.sin(t * Math.PI * 0.95));
    const radiusAt = (t) => 0.045 * Math.pow(1 - t, 0.85) * (1 + 0.32 * Math.sin(t * Math.PI)) + 0.003;

    for (let i = 0; i <= rings; i++) {
      const t = i / rings;
      const c = centerAt(t);
      const r = radiusAt(t);
      for (let j = 0; j <= sides; j++) {
        const a = (j / sides) * Math.PI * 2;
        positions.push(c.x, c.y + Math.cos(a) * r, c.z + Math.sin(a) * r);
        const shade = 0.9 + 0.1 * Math.sin(t * Math.PI);
        colors.push(shade, shade, shade);
      }
    }
    for (let i = 0; i < rings; i++) {
      for (let j = 0; j < sides; j++) {
        const a = i * (sides + 1) + j;
        const b = a + sides + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    // 蒂部封口
    const capCenter = positions.length / 3;
    positions.push(-0.22, 0, 0);
    colors.push(0.7, 0.7, 0.7);
    for (let j = 0; j < sides; j++) indices.push(capCenter, j + 1, j);

    const body = new THREE.BufferGeometry();
    body.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    body.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    body.setIndex(indices);
    body.computeVertexNormals();

    // 合并干褐小柄（在红色实例色下呈深红褐色）
    const stem = new THREE.CylinderGeometry(0.009, 0.013, 0.055, 5);
    stem.rotateZ(Math.PI / 2 + 0.35);
    stem.translate(-0.232, 0.012, 0);
    const sg = stem.toNonIndexed();
    const sc = new Float32Array(sg.attributes.position.count * 3).fill(0.42);
    sg.setAttribute('color', new THREE.BufferAttribute(sc, 3));
    const bg = body.toNonIndexed();
    const merged = mergeSimple([bg, sg]);
    return merged;
  });
}

function mergeSimple(geos) {
  // 轻量合并（均为非索引且含 position/normal/color）
  let total = 0;
  geos.forEach((g) => {
    if (!g.attributes.normal) g.computeVertexNormals();
    total += g.attributes.position.count;
  });
  const pos = new Float32Array(total * 3);
  const norm = new Float32Array(total * 3);
  const col = new Float32Array(total * 3);
  let offset = 0;
  for (const g of geos) {
    pos.set(g.attributes.position.array, offset * 3);
    norm.set(g.attributes.normal.array, offset * 3);
    col.set(g.attributes.color.array, offset * 3);
    offset += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

export function getCornGeo() {
  // 沿 +Y，底端在 y=0，顶端在 y≈0.62，带玉米粒棱沟
  return cacheGeo('corn', () => {
    const pts = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(0.068, 0.015),
      new THREE.Vector2(0.095, 0.12),
      new THREE.Vector2(0.098, 0.32),
      new THREE.Vector2(0.085, 0.5),
      new THREE.Vector2(0.04, 0.595),
      new THREE.Vector2(0.001, 0.62),
    ];
    const geo = new THREE.LatheGeometry(pts, 14);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      const y = pos.getY(i);
      let z = pos.getZ(i);
      const theta = Math.atan2(z, x);
      const row = Math.cos(theta * 7);
      const kernel = Math.cos(y * 78);
      const rScale = 1 + 0.055 * row + 0.025 * kernel;
      x *= rScale;
      z *= rScale;
      pos.setXYZ(i, x, y, z);
      const shade = 0.85 + 0.12 * (row * 0.5 + 0.5) + 0.03 * (y / 0.62);
      colors[i * 3] = shade;
      colors[i * 3 + 1] = shade;
      colors[i * 3 + 2] = shade * 0.92;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  });
}

export function getPersimmonGeo() {
  return cacheGeo('persimmon', () => {
    const pts = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(0.105, 0),
      new THREE.Vector2(0.133, 0.012),
      new THREE.Vector2(0.145, 0.036),
      new THREE.Vector2(0.137, 0.062),
      new THREE.Vector2(0.108, 0.078),
      new THREE.Vector2(0.001, 0.082),
    ];
    const geo = new THREE.LatheGeometry(pts, 10);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const shade = y < 0.02 ? 0.86 : y > 0.07 ? 1.06 : 0.98;
      colors[i * 3] = shade;
      colors[i * 3 + 1] = shade;
      colors[i * 3 + 2] = shade;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  });
}

export function getRadishGeo() {
  return cacheGeo('radish', () => {
    const geo = new THREE.CylinderGeometry(0.1, 0.1, 0.018, 12);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const skin = new THREE.Color(0xc9d69c);
    const flesh = new THREE.Color(0xf5e9cb);
    for (let i = 0; i < pos.count; i++) {
      const r = Math.hypot(pos.getX(i), pos.getZ(i));
      const c = r > 0.088 ? skin : flesh;
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  });
}

// ---------------------------------------------------------------------------
// 基础摆放工具
// ---------------------------------------------------------------------------

export function addPoleBetween(batch, a, b, r = 0.045, color = 0xd2b466, nodes = true) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  if (len < 1e-4) return;
  const n = dir.clone().normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(UP, n);
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  const m = new THREE.Matrix4().compose(mid, q, new THREE.Vector3(r, len, r));
  const cyl = cacheGeo('unitCyl8', () => new THREE.CylinderGeometry(1, 1, 1, 8));
  batch.add(cyl, color, m);

  if (nodes && len > 0.5) {
    const ringGeo = cacheGeo('nodeRing', () => new THREE.CylinderGeometry(1, 1, 1, 8));
    const count = Math.floor(len / 0.46);
    for (let k = 1; k < count; k++) {
      const p = new THREE.Vector3().copy(a).addScaledVector(n, (len * k) / count);
      const rm = new THREE.Matrix4().compose(p, q, new THREE.Vector3(r * 1.14, 0.026, r * 1.14));
      batch.add(ringGeo, 0xa3873f, rm);
    }
  }
}

export function addBoxBetween(batch, a, b, width, depth, color, material = MAT.toon) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  if (len < 1e-4) return;
  const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize());
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  const m = new THREE.Matrix4().compose(mid, q, new THREE.Vector3(width, len, depth));
  const box = cacheGeo('unitBox', () => new THREE.BoxGeometry(1, 1, 1));
  batch.add(box, color, m, material);
}

export function addPumpkin(batch, x, y, z, r, tint = null, outline = false, outlineBatch = null) {
  const col = tint ?? rng.pick(PALETTE.pumpkin);
  const yaw = rng.range(0, Math.PI * 2);
  const m = mat4(x, y + r * 0.68, z, 0, yaw, 0, r, r, r);
  batch.add(getPumpkinGeo(), col, m);
  const stemM = mat4(x + Math.sin(yaw) * r * 0.04, y + r * 1.28, z + Math.cos(yaw) * r * 0.04, 0.25, yaw, 0.2, r * 0.09, r * 0.24, r * 0.09);
  const stemGeo = cacheGeo('pumpkinStem', () => new THREE.CylinderGeometry(0.55, 1, 1, 6));
  batch.add(stemGeo, 0x5b6330, stemM);
  if (outline && outlineBatch) {
    outlineBatch.outline(getPumpkinGeo(), m, 1.7);
  }
}

function addPersimmon(batch, mLocal, trayM, tint) {
  const m = new THREE.Matrix4().multiplyMatrices(trayM, mLocal);
  batch.add(getPersimmonGeo(), tint, m);
  // 柿饼蒂部小十字
  const calyxBox = cacheGeo('calyxBox', () => new THREE.BoxGeometry(0.065, 0.008, 0.018));
  for (const rot of [0, Math.PI / 2]) {
    const cm = new THREE.Matrix4().multiplyMatrices(
      m,
      mat4(0, 0.084, 0, 0, rot + 0.4, 0)
    );
    batch.add(calyxBox, 0x6b4729, cm);
  }
}

// ---------------------------------------------------------------------------
// 竹匾与内容物
// ---------------------------------------------------------------------------

export function addTray(batch, textures, opts) {
  const {
    x,
    y,
    z,
    r = 0.85,
    rx = 0,
    ry = 0,
    rz = 0,
    crop = 'chili',
    chiliSink = null,
    windLevel = 0,
    stirCenter = null,
  } = opts;

  const trayM = mat4(x, y, z, rx, ry, rz, 1, 1, 1, 'YXZ');
  const W = (localM) => new THREE.Matrix4().multiplyMatrices(trayM, localM);

  const cylUnit = cacheGeo('trayBottomCyl', () => new THREE.CylinderGeometry(1, 1, 1, 20));
  const openCyl = cacheGeo('openCyl20', () => new THREE.CylinderGeometry(1, 0.985, 1, 20, 1, true));
  const torusRim = cacheGeo('torusRim', () => new THREE.TorusGeometry(1, 0.038, 5, 20));

  const hRim = 0.095 + r * 0.018;
  batch.add(cylUnit, 0xffffff, W(mat4(0, 0.018, 0, 0, 0, 0, r * 0.985, 0.036, r * 0.985)), textures.trayBottomMat);
  batch.add(openCyl, 0xffffff, W(mat4(0, hRim / 2, 0, 0, 0, 0, r, hRim, r)), textures.bambooSideMat);
  batch.add(torusRim, 0xb5803c, W(mat4(0, hRim, 0, Math.PI / 2, 0, 0, r, r, r)));

  const innerR = r * 0.85;
  const floorY = 0.04;
  const chiliGeo = getChiliGeo();

  if (crop === 'chili') {
    const nBase = Math.floor(r * r * 112);
    for (let i = 0; i < nBase; i++) {
      const golden = i * 2.39996323 + rng.range(-0.2, 0.2);
      const rad = Math.sqrt((i + 0.5) / nBase) * innerR;
      const px = Math.cos(golden) * rad;
      const pz = Math.sin(golden) * rad;
      const py = floorY + 0.032 + 0.035 * (1 - (rad / innerR) ** 2) + rng.range(0, 0.018);
      const s = rng.range(0.92, 1.28);
      const localM = mat4(px, py, pz, rng.range(-0.15, 0.15), rng.range(0, Math.PI * 2), rng.range(-0.15, 0.15), s);
      const wm = W(localM);
      if (chiliSink) {
        const pos = new THREE.Vector3();
        const quat = new THREE.Quaternion();
        const scale = new THREE.Vector3();
        wm.decompose(pos, quat, scale);
        let stirW = 0;
        if (stirCenter) {
          const d = Math.hypot(pos.x - stirCenter.x, pos.z - stirCenter.z);
          stirW = Math.max(0, 1 - d / stirCenter.radius);
        }
        chiliSink(pos, quat, scale, rng.pick(PALETTE.chili), windLevel, stirW);
      } else {
        batch.add(chiliGeo, rng.pick(PALETTE.chili), wm);
      }
    }
    // 表层再盖一层，看起来蓬松饱满
    const nTop = Math.floor(nBase * 0.3);
    for (let i = 0; i < nTop; i++) {
      const rad = Math.sqrt(rng.next()) * innerR * 0.92;
      const a = rng.range(0, Math.PI * 2);
      const px = Math.cos(a) * rad;
      const pz = Math.sin(a) * rad;
      const py = floorY + 0.072 + 0.03 * (1 - (rad / innerR) ** 2);
      const s = rng.range(0.95, 1.25);
      const localM = mat4(px, py, pz, rng.range(-0.2, 0.2), rng.range(0, Math.PI * 2), rng.range(-0.2, 0.2), s);
      const wm = W(localM);
      if (chiliSink) {
        const pos = new THREE.Vector3();
        const quat = new THREE.Quaternion();
        const scale = new THREE.Vector3();
        wm.decompose(pos, quat, scale);
        chiliSink(pos, quat, scale, rng.pick(PALETTE.chili), windLevel, 0);
      } else {
        batch.add(chiliGeo, rng.pick(PALETTE.chili), wm);
      }
    }
  } else if (crop === 'corn') {
    const spacingZ = 0.185 * Math.max(0.85, r);
    const spacingX = 0.64;
    let row = 0;
    for (let zz = -innerR + 0.12; zz <= innerR - 0.12; zz += spacingZ, row++) {
      const hw = Math.sqrt(Math.max(0, innerR * innerR - zz * zz)) - 0.05;
      const count = Math.floor((hw * 2) / spacingX);
      for (let k = 0; k < count; k++) {
        const px = (k - (count - 1) / 2) * spacingX + rng.range(-0.04, 0.04);
        const yaw = (row % 2 === 0 ? 0 : Math.PI) + rng.range(-0.07, 0.07);
        const s = rng.range(0.92, 1.08);
        const m = W(mat4(px, floorY + 0.082, zz, 0, yaw, -Math.PI / 2, s, s, s));
        batch.add(getCornGeo(), rng.pick(PALETTE.corn), m);
      }
    }
  } else if (crop === 'persimmon') {
    const rings = [0, 0.23, 0.45, 0.67, 0.88];
    rings.forEach((rf, ri) => {
      const rad = innerR * rf;
      const count = ri === 0 ? 1 : Math.floor((2 * Math.PI * rad) / 0.275);
      for (let k = 0; k < count; k++) {
        const a = (k / count) * Math.PI * 2 + ri * 0.37;
        const px = Math.cos(a) * rad;
        const pz = Math.sin(a) * rad;
        const s = rng.range(0.92, 1.08);
        addPersimmon(batch, mat4(px, floorY, pz, rng.range(-0.06, 0.06), a, rng.range(-0.06, 0.06), s), trayM, rng.pick(PALETTE.persimmon));
      }
    });
  } else if (crop === 'radish') {
    const step = 0.125;
    let row = 0;
    for (let zz = -innerR + 0.1; zz <= innerR - 0.1; zz += step, row++) {
      for (let xx = -innerR + 0.1 + (row % 2) * step * 0.5; xx <= innerR - 0.1; xx += step) {
        if (Math.hypot(xx, zz) > innerR * 0.96) continue;
        const s = rng.range(0.88, 1.12);
        batch.add(
          getRadishGeo(),
          0xffffff,
          W(mat4(xx, floorY + 0.018 + (row % 2) * 0.012, zz, rng.range(-0.08, 0.08), rng.range(0, 6.28), rng.range(-0.08, 0.08), s))
        );
      }
    }
  } else if (crop === 'pumpkin') {
    // 稻草垫底 + 小圆南瓜与玉米混放
    const n = r > 0.8 ? 5 : 3;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.4;
      const rad = i === 0 ? 0 : innerR * 0.48;
      const pr = r * rng.range(0.25, 0.31);
      const px = Math.cos(a) * rad;
      const pz = Math.sin(a) * rad;
      // 局部位置换算到世界（托盘通常水平放置）
      const wp = new THREE.Vector3(px, floorY, pz).applyMatrix4(trayM);
      addPumpkin(batch, wp.x, wp.y, wp.z, pr, rng.pick(PALETTE.pumpkin));
    }
    for (let i = 0; i < 10; i++) {
      const a = rng.range(0, Math.PI * 2);
      const rad = innerR * rng.range(0.62, 0.88);
      const wp = new THREE.Vector3(Math.cos(a) * rad, floorY + 0.08, Math.sin(a) * rad).applyMatrix4(trayM);
      batch.add(getCornGeo(), rng.pick(PALETTE.corn), mat4(wp.x, wp.y, wp.z, rng.range(-0.3, 0.3), rng.range(0, 6.28), Math.PI / 2, 0.85));
    }
  }

  return { trayM, innerR };
}

// ---------------------------------------------------------------------------
// 悬挂物（返回原点在挂钩处的 Group，便于风摆）
// ---------------------------------------------------------------------------

export function makeCornBunch(textures, count = 7) {
  const group = new THREE.Group();
  const b = new GeoBatch();
  const cyl = cacheGeo('unitCyl6', () => new THREE.CylinderGeometry(1, 1, 1, 6));
  const huskGeo = cacheGeo('huskLeaf', () => {
    const g = new THREE.ConeGeometry(0.065, 0.36, 4);
    g.scale(1, 1, 0.25);
    g.translate(0, 0.17, 0);
    return g;
  });

  b.add(cyl, 0xa8874e, mat4(0, -0.42, 0, 0, 0, 0, 0.014, 0.86, 0.014));
  // 顶部红绳结
  b.add(cyl, 0xc93020, mat4(0, -0.05, 0, 0, 0, 0, 0.034, 0.08, 0.034));

  for (let i = 0; i < count; i++) {
    const y = -0.14 - (i / Math.max(1, count - 1)) * 0.52;
    const angle = i * 2.39996;
    const ringR = 0.05 + (i % 2) * 0.028;
    const s = rng.range(0.8, 0.96);
    // 玉米尖端朝下悬挂，蒂部略外撇
    const tilt = 0.24 + rng.range(-0.05, 0.05);
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(Math.cos(angle) * ringR, y, Math.sin(angle) * ringR),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI - tilt, angle, 0, 'YXZ')),
      new THREE.Vector3(s, s, s)
    );
    b.add(getCornGeo(), rng.pick(PALETTE.corn), m);

    // 基部两片干苞叶
    for (const side of [-1, 1]) {
      const hm = new THREE.Matrix4().multiplyMatrices(
        m,
        mat4(side * 0.03, 0.02, 0, side * 0.4, 0, side * 0.35, 1, 1, 1)
      );
      b.add(huskGeo, 0xe3d68e, hm);
    }
  }
  b.build(group, { castShadow: true, receiveShadow: true, outline: false });
  return group;
}

export function makeChiliString(length = 1.15, density = 5) {
  const group = new THREE.Group();
  const b = new GeoBatch();
  const cyl = cacheGeo('unitCyl5', () => new THREE.CylinderGeometry(1, 1, 1, 5));
  b.add(cyl, 0xb08c52, mat4(0, -length / 2, 0, 0, 0, 0, 0.011, length, 0.011));
  b.add(cyl, 0xc93020, mat4(0, -0.04, 0, 0, 0, 0, 0.026, 0.06, 0.026));

  const tiers = Math.max(6, Math.floor(length / 0.085));
  for (let t = 0; t < tiers; t++) {
    const y = -0.09 - (t / tiers) * (length - 0.1);
    const n = t % 3 === 0 ? density + 1 : density;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + t * 0.85;
      // 辣椒尖端向下向外散开
      const dir = new THREE.Vector3(Math.cos(a) * 0.82, -0.72, Math.sin(a) * 0.82).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
      const p = new THREE.Vector3(Math.cos(a) * 0.035, y, Math.sin(a) * 0.035).addScaledVector(dir, 0.16);
      const s = rng.range(0.95, 1.3);
      const m = new THREE.Matrix4().compose(p, q, new THREE.Vector3(s, s, s));
      b.add(getChiliGeo(), rng.pick(PALETTE.chili), m);
    }
  }
  b.build(group, { castShadow: false, receiveShadow: true, outline: false });
  return group;
}

export function makeRadishString(length = 1.15) {
  const group = new THREE.Group();
  const b = new GeoBatch();
  const cyl = cacheGeo('unitCyl5', () => new THREE.CylinderGeometry(1, 1, 1, 5));
  b.add(cyl, 0xb08c52, mat4(0, -length / 2, 0, 0, 0, 0, 0.01, length, 0.01));
  const count = Math.floor(length / 0.08);
  for (let i = 0; i < count; i++) {
    const y = -0.12 - i * 0.08;
    const a = i * 1.7;
    b.add(getRadishGeo(), 0xffffff, mat4(Math.cos(a) * 0.025, y, Math.sin(a) * 0.025, rng.range(-0.5, 0.5), a, Math.PI / 2 + rng.range(-0.4, 0.4), 0.95));
  }
  b.build(group, { castShadow: false, receiveShadow: true, outline: false });
  return group;
}

export function makeBambooBasket(textures, radius = 0.24, height = 0.3, fillCrop = null) {
  const group = new THREE.Group();
  const b = new GeoBatch();
  const openCyl = cacheGeo('basketSide', () => new THREE.CylinderGeometry(1, 0.78, 1, 18, 1, true));
  const cyl = cacheGeo('unitCyl18', () => new THREE.CylinderGeometry(1, 1, 1, 18));
  const torus = cacheGeo('basketRim', () => new THREE.TorusGeometry(1, 0.06, 5, 18));
  const handleGeo = cacheGeo('basketHandle', () => new THREE.TorusGeometry(1, 0.045, 5, 16, Math.PI));

  b.add(cyl, 0xc89e52, mat4(0, -height + 0.015, 0, 0, 0, 0, radius * 0.78, 0.03, radius * 0.78));
  b.add(openCyl, 0xd8b26a, mat4(0, -height / 2, 0, 0, 0, 0, radius, height, radius));
  b.add(torus, 0xa87836, mat4(0, 0, 0, Math.PI / 2, 0, 0, radius, radius, radius));
  b.add(handleGeo, 0xb98b44, mat4(0, 0, 0, 0, 0, 0, radius * 0.95, radius * 0.95, radius * 0.95));
  // 吊绳
  b.add(cyl, 0x9c7c46, mat4(0, radius * 0.5, 0, 0, 0, 0, 0.01, radius, 0.01));

  if (fillCrop === 'chili') {
    for (let i = 0; i < 16; i++) {
      const a = rng.range(0, 6.28);
      const rad = rng.range(0, radius * 0.65);
      b.add(getChiliGeo(), rng.pick(PALETTE.chili), mat4(Math.cos(a) * rad, -0.04 + rng.range(0, 0.03), Math.sin(a) * rad, 0, a, 0, 0.8));
    }
  } else if (fillCrop === 'pumpkin') {
    const wp = new THREE.Vector3(0, -height + 0.04, 0);
    addPumpkin(b, wp.x, wp.y, wp.z, radius * 0.52);
  }

  b.build(group, { castShadow: false, receiveShadow: true, outline: false });
  return group;
}

export function makeLantern() {
  const group = new THREE.Group();
  const b = new GeoBatch();
  const lanternMat = MAT.toon;
  const geo = cacheGeo('lanternBody', () => {
    const g = new THREE.SphereGeometry(0.24, 20, 14);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const th = Math.atan2(z, x);
      const rib = 1 + 0.035 * Math.cos(th * 12);
      p.setXYZ(i, x * rib, y * 0.82 - 0.32, z * rib);
    }
    g.computeVertexNormals();
    return g;
  });
  const cyl = cacheGeo('unitCyl12', () => new THREE.CylinderGeometry(1, 1, 1, 12));
  b.add(geo, 0xea3222, mat4(0, 0, 0), lanternMat);
  b.add(cyl, 0xd9a441, mat4(0, -0.13, 0, 0, 0, 0, 0.1, 0.05, 0.1));
  b.add(cyl, 0xd9a441, mat4(0, -0.51, 0, 0, 0, 0, 0.1, 0.05, 0.1));
  b.add(cyl, 0xe0a83c, mat4(0, -0.66, 0, 0, 0, 0, 0.035, 0.25, 0.035));
  b.add(cyl, 0x8a6a3a, mat4(0, -0.05, 0, 0, 0, 0, 0.008, 0.12, 0.008));
  b.build(group, { castShadow: false, receiveShadow: false, outline: false });
  return group;
}

let _lanternMat = null;
function getLanternMat() {
  if (!_lanternMat) {
    _lanternMat = new THREE.MeshToonMaterial({
      color: 0xe63722,
      gradientMap: MAT.toon.gradientMap,
      emissive: new THREE.Color(0x8c1d08),
    });
  }
  return _lanternMat;
}

// ---------------------------------------------------------------------------
// 木架、竹竿架、竹梯、竹耙
// ---------------------------------------------------------------------------

export function addWoodRack(batch, textures, opts) {
  const {
    x,
    y,
    z,
    w = 3.6,
    d = 1.5,
    levels = [0.45, 1.45],
    rotY = 0,
    crops = ['chili', 'corn'],
    chiliSink = null,
    windLevel = 0.8,
    pumpkinsOnTop = true,
  } = opts;
  const baseM = mat4(x, y, z, 0, rotY, 0);
  const L = (lx, ly, lz) => new THREE.Vector3(lx, ly, lz).applyMatrix4(baseM);
  const box = cacheGeo('unitBox', () => new THREE.BoxGeometry(1, 1, 1));

  const maxH = Math.max(...levels) + 0.35;
  // 四根木柱（略外撇的腿）
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const a = L(sx * (w / 2 + 0.12), 0, sz * (d / 2 + 0.1));
      const b = L(sx * (w / 2 - 0.05), maxH, sz * (d / 2 - 0.04));
      addBoxBetween(batch, a, b, 0.1, 0.1, PALETTE.wood);
    }
  }
  const trayR = Math.min(d * 0.48, (w * 0.46) / Math.max(1, Math.round(w / 1.65)));
  const perShelf = Math.max(1, Math.floor(w / (trayR * 2.12)));

  levels.forEach((ly, li) => {
    // 横梁与竹席托板
    for (const sz of [-1, 1]) {
      addBoxBetween(batch, L(-w / 2 - 0.1, ly - 0.05, sz * (d / 2 - 0.05)), L(w / 2 + 0.1, ly - 0.05, sz * (d / 2 - 0.05)), 0.07, 0.07, PALETTE.woodDark);
    }
    for (let k = 0; k < 4; k++) {
      const zz = -d / 2 + 0.12 + (k / 3) * (d - 0.24);
      const p1 = L(-w / 2 - 0.08, ly - 0.025, zz);
      const p2 = L(w / 2 + 0.08, ly - 0.025, zz);
      addBoxBetween(batch, p1, p2, 0.05, 0.07, 0x9b7147);
    }
    for (let t = 0; t < perShelf; t++) {
      const lx = (t - (perShelf - 1) / 2) * (w / perShelf) * 0.96;
      const p = L(lx, ly, 0);
      addTray(batch, textures, {
        x: p.x,
        y: p.y,
        z: p.z,
        r: trayR * 0.98,
        rx: 0.05,
        ry: rotY,
        rz: -0.04,
        crop: crops[(li * perShelf + t) % crops.length],
        chiliSink,
        windLevel,
      });
    }
  });

  // 顶杆上摆一排圆南瓜
  if (pumpkinsOnTop) {
    const topY = maxH + 0.02;
    addBoxBetween(batch, L(-w / 2, topY - 0.06, 0), L(w / 2, topY - 0.06, 0), 0.08, 0.08, PALETTE.woodDark);
    const np = Math.floor(w / 0.72);
    for (let i = 0; i < np; i++) {
      const lx = (i - (np - 1) / 2) * (w / np);
      const p = L(lx, topY - 0.02, 0);
      addPumpkin(batch, p.x, p.y, p.z, rng.range(0.26, 0.34));
    }
  }
}

// 竹竿搭的晾晒架（三角斜撑 + 横杆挂作物/架竹匾）
export function addBambooRack(batch, textures, opts) {
  const {
    x,
    y,
    z,
    w = 3.4,
    h = 2.1,
    rotY = 0,
    crops = ['chili', 'persimmon', 'corn'],
    chiliSink = null,
    windLevel = 0.8,
  } = opts;
  const baseM = mat4(x, y, z, 0, rotY, 0);
  const L = (lx, ly, lz) => new THREE.Vector3(lx, ly, lz).applyMatrix4(baseM);

  for (const sx of [-1, 1]) {
    // A 字竹架腿
    addPoleBetween(batch, L(sx * w * 0.5, 0, -0.85), L(sx * w * 0.5, h, 0), 0.048, 0xd2b466);
    addPoleBetween(batch, L(sx * w * 0.5, 0, 0.85), L(sx * w * 0.5, h, 0), 0.048, 0xd2b466);
    addPoleBetween(batch, L(sx * w * 0.5, h * 0.42, -0.55), L(sx * w * 0.5, h * 0.42, 0.55), 0.035, 0xc5a656);
  }
  // 上下两根横竹竿
  addPoleBetween(batch, L(-w * 0.5 - 0.35, h, 0), L(w * 0.5 + 0.35, h, 0), 0.05, 0xdac070);
  addPoleBetween(batch, L(-w * 0.5 - 0.25, h * 0.48, 0), L(w * 0.5 + 0.25, h * 0.48, 0), 0.042, 0xc8ab5b);

  // 顶杆上斜靠放竹匾（一半倾角，晒秋常见）
  const nTop = Math.max(2, Math.floor(w / 1.7));
  const rr = (w / nTop) * 0.47;
  for (let i = 0; i < nTop; i++) {
    const lx = (i - (nTop - 1) / 2) * (w / nTop);
    const p = L(lx, h - 0.32, 0.12);
    addTray(batch, textures, {
      x: p.x,
      y: p.y,
      z: p.z,
      r: rr,
      rx: 0.42,
      ry: rotY,
      rz: 0,
      crop: crops[i % crops.length],
      chiliSink,
      windLevel: windLevel * 1.1,
    });
  }
}

export function addBambooLadder(batch, x, y, z, rotY, height = 3.4, lean = -0.22) {
  const baseM = mat4(x, y, z, lean, rotY, 0, 1, 1, 1, 'YXZ');
  const L = (lx, ly, lz) => new THREE.Vector3(lx, ly, lz).applyMatrix4(baseM);
  const w = 0.56;
  addPoleBetween(batch, L(-w / 2, 0, 0), L(-w / 2, height, 0), 0.042, 0xd4b66a);
  addPoleBetween(batch, L(w / 2, 0, 0), L(w / 2, height, 0), 0.042, 0xd4b66a);
  const rungs = Math.floor(height / 0.34);
  for (let i = 1; i < rungs; i++) {
    const ry = (i / rungs) * height;
    addPoleBetween(batch, L(-w / 2 - 0.02, ry, 0), L(w / 2 + 0.02, ry, 0), 0.03, 0xc3a353, false);
  }
}

export function addBambooRake(batch, x, y, z, rotY, lean = 0.35, height = 1.95) {
  // lean 正数表示顶端向 +Z 倾，手工构造柄与耙齿
  const baseM = mat4(x, y, z, -lean, rotY, 0, 1, 1, 1, 'YXZ');
  const L = (lx, ly, lz) => new THREE.Vector3(lx, ly, lz).applyMatrix4(baseM);
  addPoleBetween(batch, L(0, 0.12, 0), L(0, height, 0), 0.026, 0xd5b76c);
  const headY = 0.14;
  const box = cacheGeo('unitBox', () => new THREE.BoxGeometry(1, 1, 1));
  batch.add(box, 0x8b5e35, new THREE.Matrix4().multiplyMatrices(baseM, mat4(0, headY, 0, 0, 0, 0, 0.66, 0.06, 0.07)));
  for (let i = 0; i < 9; i++) {
    const tx = -0.29 + (i / 8) * 0.58;
    const a = L(tx, headY - 0.02, 0);
    const b = L(tx, headY - 0.16, 0.07);
    addPoleBetween(batch, a, b, 0.013, 0xb98f4a, false);
  }
}
