import * as THREE from 'three';
import { MAT, mat4, cacheGeo, rng, GeoBatch } from './materials.js';
import { curveZ, PLATFORMS, STAIRS } from './terrain.js';
import {
  addTray,
  addPumpkin,
  addPoleBetween,
  addBoxBetween,
  addBambooRake,
  addWoodRack,
  makeBambooBasket,
  makeCornBunch,
  makeChiliString,
} from './crops.js';

function addStoneMill(batch, ob, x, y, z) {
  const cyl = cacheGeo('millCyl', () => new THREE.CylinderGeometry(1, 1, 1, 28));
  const box = cacheGeo('unitBox', () => new THREE.BoxGeometry(1, 1, 1));

  // 石磨底盘（接粉槽）与支墩
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.3;
    batch.add(box, 0x8d8679, mat4(x + Math.cos(a) * 0.6, y + 0.2, z + Math.sin(a) * 0.6, 0, -a, 0, 0.34, 0.4, 0.34));
  }
  const panM = mat4(x, y + 0.48, z, 0, 0, 0, 1.18, 0.16, 1.18);
  batch.add(cyl, 0x9b968b, panM);
  ob.outline(cyl, panM, 1.6);
  // 底盘凹槽圈
  const rim = cacheGeo('millRim', () => new THREE.TorusGeometry(1.12, 0.06, 6, 28));
  batch.add(rim, 0x857f73, mat4(x, y + 0.55, z, Math.PI / 2, 0, 0));

  // 下扇与上扇石磨
  const lowM = mat4(x, y + 0.7, z, 0, 0, 0, 0.92, 0.3, 0.92);
  batch.add(cyl, 0xb5b0a4, lowM);
  const upM = mat4(x, y + 1.01, z, 0, 0, 0, 0.9, 0.32, 0.9);
  batch.add(cyl, 0xc2bdb0, upM);
  ob.outline(cyl, upM, 1.6);

  // 磨盘侧壁凿纹（竖向细槽线）
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    batch.add(box, 0x948f83, mat4(x + Math.cos(a) * 0.902, y + 1.01, z + Math.sin(a) * 0.902, 0, -a, 0, 0.022, 0.26, 0.022));
  }
  // 上扇投料孔与木柄
  batch.add(cyl, 0x4a443c, mat4(x + 0.3, y + 1.18, z + 0.18, 0, 0, 0, 0.11, 0.04, 0.11));
  const handleA = new THREE.Vector3(x + 0.68, y + 1.12, z - 0.25);
  const handleB = new THREE.Vector3(x + 0.72, y + 1.78, z - 0.28);
  addPoleBetween(batch, handleA, handleB, 0.045, 0x7a4f2d, false);
  // 推磨木架杆
  addPoleBetween(batch, new THREE.Vector3(x + 0.72, y + 1.68, z - 0.28), new THREE.Vector3(x + 1.5, y + 1.66, z - 0.9), 0.04, 0x8a5b36, false);

  // 磨出的辣椒粉/玉米粉堆
  batch.add(cyl, 0xd85224, mat4(x - 0.4, y + 0.59, z + 0.45, 0, 0, 0, 0.2, 0.08, 0.2));
}

export function buildProps(ctx) {
  const batch = ctx.batch;
  const ob = ctx.outlineBatch;
  const box = cacheGeo('unitBox', () => new THREE.BoxGeometry(1, 1, 1));
  const cyl = cacheGeo('cyl16', () => new THREE.CylinderGeometry(1, 1, 1, 16));

  // 村口坪暖色石板铺装（避开晒席与井台，消除空土面）
  const plazaTones = [0xd2c1a2, 0xc7b598, 0xdccdb0, 0xbfb097, 0xcdbda0];
  for (let x = -28; x <= 28; x += 0.94) {
    for (let z = 33.8; z <= 48.5; z += 0.74) {
      const px = x + (Math.round(z) % 2 ? 0.3 : 0) + rng.range(-0.04, 0.04);
      if (px > 6.6 && px < 22.4 && z > 34.3 && z < 45.5) continue;
      if (Math.hypot(px + 8.4, z - 42.6) < 2.1) continue;
      if (Math.abs(px - 3.4) < 1.55 && Math.abs(z - 41.5) < 1.15) continue;
      if (rng.next() < 0.08) continue;
      batch.add(box, rng.pick(plazaTones), mat4(px, 0.016, z + rng.range(-0.04, 0.04), 0, rng.range(-0.05, 0.05), 0, rng.range(0.8, 0.88), 0.04, rng.range(0.62, 0.7)));
    }
  }

  // -------------------------------------------------------------------------
  // 1. 老枫树院：石磨 + 翻晒大竹匾台 + 院中石板地（老枫树位置：(-5.4, 3.2, 24.8)）
  // -------------------------------------------------------------------------
  const py = PLATFORMS[1].y; // 3.2

  // 院中石板铺地（留白墙与红黄之间的干净底色）
  const paveTones = [0xd0c8b6, 0xc4bca9, 0xdbd3c2, 0xbab19f];
  for (let x = -9.2; x <= 6.4; x += 0.92) {
    for (let z = 24.2; z <= 31.6; z += 0.76) {
      if (Math.hypot(x + 5.4, z - 24.8) < 1.25) continue;
      if (rng.next() < 0.12) continue;
      batch.add(box, rng.pick(paveTones), mat4(x + rng.range(-0.05, 0.05), py + 0.022, z + rng.range(-0.04, 0.04), 0, rng.range(-0.05, 0.05), 0, rng.range(0.76, 0.88), 0.05, rng.range(0.62, 0.72)));
    }
  }

  // 石磨在 (-2.85, py, 25.55)
  addStoneMill(batch, ob, -2.85, py, 25.55);

  // 大晒椒竹匾木台（中心 (0.65, py, 26.05)，台面高 0.62）
  const trayX = 0.65;
  const trayZ = 26.05;
  const standH = 0.62;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      batch.add(box, 0x6e4729, mat4(trayX + sx * 0.72, py + standH / 2, trayZ + sz * 0.72, 0, 0, 0, 0.12, standH, 0.12));
    }
  }
  // 台面交叉竹垫条
  for (let k = -3; k <= 3; k++) {
    batch.add(box, 0x9c7044, mat4(trayX + k * 0.24, py + standH, trayZ, 0, 0, 0, 0.09, 0.04, 1.95));
  }
  ctx.stirCenter = { x: trayX, z: trayZ, radius: 1.45 };
  addTray(batch, ctx.textures, {
    x: trayX,
    y: py + standH + 0.03,
    z: trayZ,
    r: 1.16,
    crop: 'chili',
    chiliSink: ctx.chiliSink,
    windLevel: 1.3,
    stirCenter: ctx.stirCenter,
  });
  // 大竹匾周围再摆两匾红椒与一匾柿饼
  const extraTrays = [
    { x: -6.9, z: 27.4, r: 0.92, crop: 'chili' },
    { x: 3.5, z: 26.3, r: 0.88, crop: 'persimmon' },
    { x: 4.6, z: 25.0, r: 0.85, crop: 'corn' },
  ];
  extraTrays.forEach((t) => {
    addTray(batch, ctx.textures, {
      x: t.x, y: py + 0.05, z: t.z, r: t.r, crop: t.crop,
      chiliSink: ctx.chiliSink, windLevel: 1.3, stirCenter: ctx.stirCenter,
    });
  });
  // 院中木凳、竹篮、靠石磨的木瓢
  addSmallStool(batch, -1.75, py, 26.85);
  const b1 = makeBambooBasket(ctx.textures, 0.3, 0.34, 'chili');
  b1.position.set(2.35, py + 0.34, 26.5);
  ctx.scene.add(b1);

  // 院角矮白墙与瓦压顶（半开敞，不挡视线）
  for (let z = 23.2; z < 26.5; z += 1.1) {
    batch.add(box, 0xf3eee1, mat4(6.6, py + 0.55, z, 0, 0, 0, 0.28, 1.1, 1.08));
    batch.add(box, 0x4a5761, mat4(6.6, py + 1.14, z, 0, 0, 0, 0.46, 0.1, 1.12));
  }

  // -------------------------------------------------------------------------
  // 2. 晒场（P0 右侧）：席面谷子、谷堆、木谷桶、几把竹耙、「丰」字木牌
  // -------------------------------------------------------------------------
  buildGrainGround(ctx);

  // -------------------------------------------------------------------------
  // 3. 村口石井、村名石碑、草垛、独轮木车、石灯笼与散置晒匾
  // -------------------------------------------------------------------------
  buildWell(ctx, -8.4, 0, 42.6);
  buildVillageStele(ctx, 3.4, 0, 41.5);

  // 村口左侧草垛与柴禾、竹匾、木架
  addStrawStack(batch, ob, -16.5, 0, 42.5, 1.7, 2.8);
  addStrawStack(batch, ob, -19.8, 0, 39.5, 1.35, 2.3);
  addStrawStack(batch, ob, 25.8, 0, 35.8, 1.55, 2.6);

  addWoodRack(batch, ctx.textures, {
    x: -20.5, y: 0, z: 47.5, w: 4.2, d: 1.5, levels: [0.5, 1.5],
    rotY: 0.22, crops: ['chili', 'corn', 'persimmon'], chiliSink: ctx.chiliSink, windLevel: 1.1,
  });
  addWoodRack(batch, ctx.textures, {
    x: 26.8, y: 0, z: 44.5, w: 4.0, d: 1.5, levels: [0.5, 1.5],
    rotY: -0.3, crops: ['persimmon', 'chili', 'radish'], chiliSink: ctx.chiliSink, windLevel: 1.1,
  });

  // 地面一串串晒匾沿石板路摆放（村口一路红黄相迎）
  const roadsideTrays = [
    [-5.8, 40.5, 'chili'], [-5.6, 43.0, 'corn'], [-5.5, 52.5, 'persimmon'],
    [-0.8, 39.8, 'pumpkin'], [-0.5, 44.2, 'chili'], [-0.4, 53.2, 'corn'],
    [6.4, 51.8, 'chili'], [8.2, 52.8, 'corn'], [-9.8, 51.5, 'pumpkin'],
  ];
  roadsideTrays.forEach(([x, z, crop]) => {
    addTray(batch, ctx.textures, {
      x, y: 0.06, z, r: 0.85, crop,
      chiliSink: ctx.chiliSink, windLevel: 1.0,
    });
    if (crop !== 'pumpkin' && rng.chance(0.6)) addPumpkin(batch, x + 1.0, 0, z + 0.3, 0.34, null, true, ob);
  });

  // 村口几辆小木车与散放南瓜堆
  addWoodenCart(batch, ob, 12.2, 0, 50.8, -0.5);
  for (let i = 0; i < 14; i++) {
    const a = rng.range(0, Math.PI * 2);
    const rad = rng.range(0, 1.6);
    addPumpkin(batch, 9.8 + Math.cos(a) * rad, i > 9 ? 0.42 : 0, 52.6 + Math.sin(a) * rad * 0.8, rng.range(0.32, 0.44), null, true, ob);
  }
  for (let i = 0; i < 10; i++) {
    const a = rng.range(0, Math.PI * 2);
    const rad = rng.range(0, 1.3);
    addPumpkin(batch, -14.5 + Math.cos(a) * rad, 0, 49.8 + Math.sin(a) * rad, rng.range(0.3, 0.42), null, false, ob);
  }

  // 几丛竹竿斜插在门口与屋角（挂玉米、辣椒的立杆）
  addDryingPoleStand(ctx, -11.6, 0, 51.6, 2.5);
  addDryingPoleStand(ctx, 15.8, 0, 48.8, 2.8);

  addTerraceFrontDrying(ctx);
}

// 各层挡墙内侧巷沿摆满晒匾、南瓜堆与竹架，让从村口望进去满坡都是红黄
function addTerraceFrontDrying(ctx) {
  const batch = ctx.batch;
  const laneCrops = ['chili', 'corn', 'chili', 'persimmon', 'corn', 'pumpkin', 'chili', 'corn', 'radish', 'chili'];

  for (let level = 1; level <= 4; level++) {
    const p = PLATFORMS[level];
    let idx = 0;
    for (let x = -31.2; x <= 31.2; x += 1.62) {
      const zFront = curveZ(p.zFrontBase, x);
      const z = zFront - 1.32;

      // 避开从下一层上来的石阶及顶部落点
      const nearStair = STAIRS.some((s) => s.i === level - 1 && Math.abs(x - s.x) < s.width / 2 + 1.05);
      if (nearStair) continue;

      // 第一层中央留给老枫树院与石阶视线廊道
      if (level === 1 && x > -9.5 && x < 6.5) continue;

      // 屋前木架/竹匾区错开一点（竹匾放在更靠挡墙的巷沿，不与房前排冲突）
      if ((idx + level) % 4 === 1) {
        // 南瓜小堆 + 两串玉米堆旁的红椒匾
        for (let k = 0; k < 5; k++) {
          const px = x + rng.range(-0.55, 0.55);
          const pz = z + rng.range(-0.35, 0.35);
          addPumpkin(batch, px, p.y, pz, rng.range(0.24, 0.33));
        }
      } else {
        addTray(batch, ctx.textures, {
          x,
          y: p.y + 0.055,
          z,
          r: 0.66,
          crop: laneCrops[(idx * 3 + level * 2) % laneCrops.length],
          chiliSink: ctx.chiliSink,
          windLevel: 1.0,
        });
        // 每隔一段旁边码几个圆南瓜
        if (idx % 3 === 0) {
          addPumpkin(batch, x + 0.75, p.y, z - 0.1, 0.29);
          addPumpkin(batch, x + 0.88, p.y, z + 0.32, 0.24);
        }
      }
      idx++;
    }
  }
}

function addSmallStool(batch, x, y, z) {
  const box = cacheGeo('unitBox', () => new THREE.BoxGeometry(1, 1, 1));
  batch.add(box, 0x8c5c35, mat4(x, y + 0.36, z, 0, 0.3, 0, 0.48, 0.06, 0.44));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      batch.add(box, 0x6e4729, mat4(x + sx * 0.17, y + 0.17, z + sz * 0.15, 0, 0.3, 0, 0.06, 0.34, 0.06));
    }
  }
}

function buildGrainGround(ctx) {
  const batch = ctx.batch;
  const ob = ctx.outlineBatch;
  const box = cacheGeo('unitBox', () => new THREE.BoxGeometry(1, 1, 1));

  // 晒席区域（P0 右侧，紧凑铺在晒场坪上）
  const gx = 14.5;
  const gz = 39.8;
  const gw = 14.0;
  const gd = 9.6;

  // 4 大张竹席拼成晒场（带编织纹）
  const matGeo = new THREE.PlaneGeometry(gw / 2 - 0.06, gd / 2 - 0.06);
  matGeo.rotateX(-Math.PI / 2);
  const uv = matGeo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 5, uv.getY(i) * 4);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      batch.add(matGeo, 0xffffff, mat4(gx + sx * gw * 0.25, 0.035, gz + sz * gd * 0.25), ctx.textures.matWeaveMat);
    }
  }

  // 上面摊开的金黄谷子层（起伏颗粒顶点色）
  const grainGeo = new THREE.PlaneGeometry(gw - 0.7, gd - 0.7, 64, 48);
  grainGeo.rotateX(-Math.PI / 2);
  const pos = grainGeo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const edge = Math.min(1, Math.min((gw / 2 - 0.35 - Math.abs(x)) / 0.7, (gd / 2 - 0.35 - Math.abs(z)) / 0.7));
    const e = Math.max(0, edge);
    const h = (0.05 + 0.03 * Math.sin(x * 5.2) * Math.cos(z * 6.1) + 0.016 * Math.sin(x * 13 + z * 9)) * e;
    pos.setY(i, h);
    const h1 = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
    const frac = h1 - Math.floor(h1);
    const shade = 0.88 + 0.16 * frac + 0.04 * Math.sin(x * 4.2 + z * 3.7);
    cols[i * 3] = shade;
    cols[i * 3 + 1] = shade;
    cols[i * 3 + 2] = shade * 0.94;
  }
  grainGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  grainGeo.computeVertexNormals();
  batch.add(grainGeo, 0xffcb35, mat4(gx, 0.045, gz));

  // 谷粒表面散落的颗粒与边缘谷粒（增强谷物颗粒质感）
  const kernel = cacheGeo('grainKernel', () => new THREE.BoxGeometry(0.045, 0.025, 0.028));
  for (let k = 0; k < 2200; k++) {
    const kx = gx + rng.range(-(gw / 2 - 0.5), gw / 2 - 0.5);
    const kz = gz + rng.range(-(gd / 2 - 0.5), gd / 2 - 0.5);
    batch.add(kernel, rng.pick([0xf3ba2b, 0xffd84d, 0xeab024, 0xffd440]), mat4(kx, 0.1, kz, 0, rng.range(0, 3.14), 0));
  }
  for (let k = 0; k < 450; k++) {
    const side = rng.int(0, 3);
    const kx = side < 2 ? gx + (side === 0 ? -1 : 1) * (gw / 2 - 0.2 + rng.range(-0.5, 0.9)) : gx + rng.range(-gw / 2, gw / 2);
    const kz = side >= 2 ? gz + (side === 2 ? -1 : 1) * (gd / 2 - 0.2 + rng.range(-0.5, 0.9)) : gz + rng.range(-gd / 2, gd / 2);
    batch.add(kernel, 0xf2be30, mat4(kx, 0.06, kz, 0, rng.range(0, 3.14), 0));
  }

  // 竹耙在谷子上耙出的扁平垄沟纹
  const ringGeo = cacheGeo('rakeArc', () => {
    const g = new THREE.RingGeometry(0.94, 1.0, 48, 1, 0, Math.PI * 1.42);
    g.rotateX(-Math.PI / 2);
    return g;
  });
  for (const [cx, cz] of [[gx - 3.4, gz - 2.1], [gx + 3.4, gz + 2.1], [gx + 0.2, gz - 1.8]]) {
    for (let r = 0.5; r < 2.6; r += 0.26) {
      batch.add(ringGeo, 0xdba226, mat4(cx, 0.104, cz, 0, rng.range(0, 6.28), 0, r, 1, r), MAT.toon);
    }
  }

  // 几堆隆起的圆锥谷子堆
  const cone = cacheGeo('grainCone', () => new THREE.ConeGeometry(1, 1, 20, 3));
  const mounds = [
    [9.2, 35.8, 1.15, 0.75],
    [19.8, 35.9, 1.3, 0.85],
    [20.1, 44.2, 1.05, 0.7],
    [8.6, 44.6, 0.95, 0.62],
  ];
  mounds.forEach(([x, z, r, h]) => {
    batch.add(cone, 0xf5c845, mat4(x, 0.08 + h / 2, z, 0, rng.range(0, 3), 0, r, h, r));
    ob.outline(cone, mat4(x, 0.08 + h / 2, z, 0, 0, 0, r, h, r), 1.4);
  });

  // 木谷桶（木桶板拼接 + 三道铁箍 + 绳耳 + 满桶谷子）
  const tubX = 14.8;
  const tubZ = 33.85; // 晒场上方沿
  addWoodenGrainTub(batch, ob, tubX, 0, tubZ, 1.15, 1.15);
  addWoodenGrainTub(batch, ob, tubX - 3.1, 0, tubZ - 0.4, 0.78, 0.85);

  // 「丰」字木牌（晒场右侧醒目位置，面向镜头）
  addFengSign(ctx, 22.6, 0, 38.6, -0.34);

  // 几把竹耙：斜靠谷桶、插在小谷堆上、平放在谷子边
  addBambooRake(batch, tubX + 1.15, 0, tubZ + 0.5, 0.3, 0.42);
  addBambooRake(batch, tubX - 1.25, 0, tubZ + 0.65, -0.4, 0.38);
  addBambooRake(batch, 9.6, 0.05, 36.2, 1.1, -0.18);
  addBambooRake(batch, 19.4, 0.05, 43.6, -1.3, 0.2);
  // 平躺在谷子上的竹耙
  const fb = new GeoBatch();
  buildRakeLocal(fb);
  const fg = fb.build(null, { castShadow: true, receiveShadow: true });
  fg.position.set(11.6, 0.14, 41.8);
  fg.rotation.set(-Math.PI / 2, 0, 0.9);
  ctx.scene.add(fg);

  // 晒场边成捆稻谷秆
  for (let k = 0; k < 5; k++) {
    addGrainSheaves(batch, 22.8 + (k % 2) * 1.2, 0, 33.4 + Math.floor(k / 2) * 1.15);
  }

  // 晒场边一排装满玉米/红椒的竹匾与圆南瓜
  for (let i = 0; i < 4; i++) {
    addTray(batch, ctx.textures, {
      x: 7.4 + i * 3.8, y: 0.07, z: 32.9, r: 0.82,
      crop: ['corn', 'chili', 'persimmon', 'corn'][i],
      chiliSink: ctx.chiliSink, windLevel: 1.1,
    });
  }
  for (let i = 0; i < 6; i++) {
    addPumpkin(batch, 6.8 + i * 0.95, 0, 46.8 + (i % 2) * 0.4, rng.range(0.3, 0.4), null, true, ob);
  }

  // 给动画系统用的谷子区域与狗跑道参数
  ctx.grainZone = { xMin: gx - gw / 2, xMax: gx + gw / 2, zMin: gz - gd / 2, zMax: gz + gd / 2, y: 0.11 };
}

function buildRakeLocal(b) {
  const unitBox = cacheGeo('unitBox', () => new THREE.BoxGeometry(1, 1, 1));
  // 柄沿 -Y，耙头在原点附近方便旋转平放
  b.add(unitBox, 0xcfa95d, mat4(0, -0.85, 0, 0, 0, 0, 0.05, 1.75, 0.05));
  b.add(unitBox, 0x8b5e35, mat4(0, 0, 0, 0, 0, 0, 0.68, 0.06, 0.07));
  for (let i = 0; i < 9; i++) {
    b.add(unitBox, 0xb98f4a, mat4(-0.3 + (i / 8) * 0.6, -0.1, 0.05, -0.5, 0, 0, 0.024, 0.2, 0.024));
  }
}

function addWoodenGrainTub(batch, ob, x, y, z, r, h) {
  const cyl = cacheGeo('tubCyl', () => new THREE.CylinderGeometry(1, 0.88, 1, 20, 1, true));
  const disc = cacheGeo('cyl20', () => new THREE.CylinderGeometry(1, 1, 1, 20));
  const hoop = cacheGeo('tubHoop', () => new THREE.TorusGeometry(1, 0.022, 5, 24));

  batch.add(cyl, 0x8d5f36, mat4(x, y + h / 2, z, 0, 0, 0, r, h, r));
  ob.outline(cyl, mat4(x, y + h / 2, z, 0, 0, 0, r, h, r), 1.6);
  // 桶板竖缝
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const rr = r * 0.99;
    batch.add(cacheGeo('unitBox', () => new THREE.BoxGeometry(1, 1, 1)), 0x5e3c20, mat4(x + Math.cos(a) * rr, y + h / 2, z + Math.sin(a) * rr, 0, -a + Math.PI / 2, 0, 0.018, h * 0.96, 0.025));
  }
  // 铁箍
  for (const hy of [0.14, 0.5, 0.88]) {
    const rr = r * (0.88 + 0.12 * hy) + 0.012;
    batch.add(hoop, 0x3d3833, mat4(x, y + h * hy, z, Math.PI / 2, 0, 0, rr, rr, rr));
  }
  // 桶底与满桶谷子
  batch.add(disc, 0x6e4729, mat4(x, y + 0.04, z, 0, 0, 0, r * 0.88, 0.08, r * 0.88));
  batch.add(disc, 0xf4c53e, mat4(x, y + h - 0.08, z, 0, 0, 0, r * 0.95, 0.06, r * 0.95));
  const mound = cacheGeo('grainCone', () => new THREE.ConeGeometry(1, 1, 20, 3));
  batch.add(mound, 0xf7cd4d, mat4(x, y + h + 0.1, z, 0, 0, 0, r * 0.82, 0.32, r * 0.82));

  // 木谷桶两侧提耳
  for (const sx of [-1, 1]) {
    batch.add(cacheGeo('unitBox', () => new THREE.BoxGeometry(1, 1, 1)), 0x6a4324, mat4(x + sx * (r + 0.08), y + h * 0.82, z, 0, 0, 0, 0.2, 0.1, 0.16));
  }
}

function addFengSign(ctx, x, y, z, rotY) {
  const batch = ctx.batch;
  const ob = ctx.outlineBatch;
  const W = mat4(x, y, z, 0, rotY, 0);
  const M = (m) => new THREE.Matrix4().multiplyMatrices(W, m);
  const box = cacheGeo('unitBox', () => new THREE.BoxGeometry(1, 1, 1));
  const plane = cacheGeo('unitPlane', () => new THREE.PlaneGeometry(1, 1));

  // 石墩 + 两根木柱 + 横枋
  for (const sx of [-1, 1]) {
    batch.add(box, 0x8f897d, M(mat4(sx * 0.85, 0.18, 0, 0, 0, 0, 0.42, 0.36, 0.48)));
    batch.add(box, 0x5e3a20, M(mat4(sx * 0.85, 1.45, 0, 0, 0, 0, 0.15, 2.6, 0.15)));
  }
  batch.add(box, 0x5e3a20, M(mat4(0, 2.68, 0, 0, 0, 0, 2.55, 0.14, 0.18)));

  // 木牌本体（厚木板 + 边框 + 「丰」字面）
  const boardM = M(mat4(0, 1.82, 0.05, 0, 0, 0, 1.92, 1.92, 0.1));
  batch.add(box, 0xb98750, boardM);
  ob.outline(box, boardM, 1.6);
  batch.add(plane, 0xffffff, M(mat4(0, 1.82, 0.106, 0, 0, 0, 1.86, 1.86, 1)), ctx.textures.fengSignMat);

  // 小瓦檐
  batch.add(box, 0x4a5761, M(mat4(0, 2.84, 0.06, 0.18, 0, 0, 2.85, 0.12, 0.72)));
  batch.add(box, 0x5e6d78, M(mat4(0, 2.96, -0.14, -0.25, 0, 0, 2.85, 0.1, 0.45)));
  // 木牌右上角红绸结
  batch.add(box, 0xc92c1e, M(mat4(0.78, 2.65, 0.16, 0, 0, 0.5, 0.24, 0.22, 0.1)));
  batch.add(box, 0xd83624, M(mat4(0.86, 2.42, 0.15, 0, 0, 0.18, 0.1, 0.36, 0.04)));
}

function buildWell(ctx, x, y, z) {
  const batch = ctx.batch;
  const ob = ctx.outlineBatch;
  const cyl = cacheGeo('cyl24', () => new THREE.CylinderGeometry(1, 1, 1, 24, 1, true));
  const disc = cacheGeo('disc24', () => new THREE.CircleGeometry(1, 24));
  const box = cacheGeo('unitBox', () => new THREE.BoxGeometry(1, 1, 1));

  // 井台石板（八角形）
  const apron = cacheGeo('wellApron', () => new THREE.CylinderGeometry(1, 1, 1, 8));
  batch.add(apron, 0xb8b1a2, mat4(x, y + 0.06, z, 0, 0.4, 0, 2.0, 0.12, 2.0));

  // 井圈由一圈弧形条石砌成（两层错缝）
  for (let layer = 0; layer < 2; layer++) {
    const n = 12;
    for (let i = 0; i < n; i++) {
      const a = ((i + layer * 0.5) / n) * Math.PI * 2;
      const r = 0.88;
      batch.add(box, [0xa7a093, 0xb6afa1, 0x999286][(i + layer) % 3], mat4(x + Math.cos(a) * r, y + 0.12 + 0.24 + layer * 0.44, z + Math.sin(a) * r, 0, -a + Math.PI / 2, 0, 0.48, 0.43, 0.38));
    }
  }
  // 井口压顶圆环与井中清水
  const curbTop = cacheGeo('wellCurbTop', () => new THREE.TorusGeometry(0.88, 0.2, 8, 24));
  batch.add(curbTop, 0xc4bdb0, mat4(x, y + 1.08, z, Math.PI / 2, 0, 0, 1, 1, 0.8));
  batch.add(disc, 0x3f686e, mat4(x, y + 0.55, z, -Math.PI / 2, 0, 0, 0.78, 0.78, 1));

  // 井架木柱、辘轳横轴、摇柄、井绳与吊桶
  for (const sx of [-1, 1]) {
    batch.add(box, 0x6b4428, mat4(x + sx * 1.08, y + 1.15, z, 0, 0, 0, 0.18, 2.3, 0.18));
  }
  const roller = new THREE.CylinderGeometry(0.13, 0.13, 2.4, 12);
  batch.add(roller, 0x8b5d37, mat4(x, y + 2.05, z, 0, 0, Math.PI / 2));
  batch.add(box, 0x6b4428, mat4(x + 1.22, y + 1.88, z + 0.18, 0, 0, 0.4, 0.08, 0.42, 0.08));
  batch.add(box, 0x8b5d37, mat4(x + 1.26, y + 1.7, z + 0.34, Math.PI / 2, 0, 0, 0.06, 0.28, 0.06));
  addPoleBetween(batch, new THREE.Vector3(x, y + 2.05, z), new THREE.Vector3(x, y + 1.05, z), 0.018, 0xbfa170, false);
  // 井绳绕轴几圈
  const coil = cacheGeo('ropeCoil', () => new THREE.TorusGeometry(0.145, 0.022, 5, 12));
  for (let k = -2; k <= 2; k++) batch.add(coil, 0xbfa170, mat4(x + k * 0.045, y + 2.05, z, 0, Math.PI / 2, 0));

  // 井边小吊桶
  batch.add(cyl, 0x8b5d37, mat4(x + 0.25, y + 0.88, z + 0.1, 0, 0, 0, 0.22, 0.36, 0.22));
  // 井台外再放一只装满水的大木桶
  batch.add(cyl, 0x7c5230, mat4(x - 1.65, y + 0.34, z + 0.95, 0, 0, 0, 0.34, 0.56, 0.34));
  batch.add(disc, 0x5b858c, mat4(x - 1.65, y + 0.6, z + 0.95, -Math.PI / 2, 0, 0, 0.31, 0.31, 1));

  // 井上小瓦檐遮棚（四根斜撑小顶，三渲二村井经典样貌）
  for (const sx of [-1, 1]) {
    batch.add(box, 0x5e3c22, mat4(x + sx * 1.08, y + 2.48, z, 0, 0, 0, 0.13, 0.5, 0.13));
  }
  batch.add(box, 0x5a6670, mat4(x, y + 2.86, z + 0.38, 0.45, 0, 0, 2.75, 0.1, 1.05));
  batch.add(box, 0x525f69, mat4(x, y + 2.86, z - 0.38, -0.45, 0, 0, 2.75, 0.1, 1.05));
  batch.add(box, 0x3e4952, mat4(x, y + 3.08, z, 0, 0, 0, 2.8, 0.12, 0.2));
}

function buildVillageStele(ctx, x, y, z) {
  const batch = ctx.batch;
  const ob = ctx.outlineBatch;
  const s = 1.24;
  const W = mat4(x, y, z, 0, 0.14, 0, s, s, s);
  const M = (m) => new THREE.Matrix4().multiplyMatrices(W, m);
  const box = cacheGeo('unitBox', () => new THREE.BoxGeometry(1, 1, 1));

  // 碑座（石台 + 碑身圆顶）
  batch.add(box, 0x8e887c, M(mat4(0, 0.16, 0, 0, 0, 0, 2.1, 0.32, 1.25)));
  batch.add(box, 0xa39c8f, M(mat4(0, 0.42, 0, 0, 0, 0, 1.75, 0.22, 0.95)));
  const bodyM = M(mat4(0, 1.95, 0, 0, 0, 0, 1.38, 2.85, 0.38));
  batch.add(box, 0xb7b1a4, bodyM);
  ob.outline(box, bodyM, 1.8);

  const capGeo = cacheGeo('steleCap', () => {
    const g = new THREE.CylinderGeometry(0.69, 0.69, 0.38, 20, 1, false, 0, Math.PI);
    g.rotateZ(Math.PI / 2);
    g.rotateY(Math.PI / 2);
    return g;
  });
  // 半圆柱盖顶（圆顶朝左右旋转对齐：直接用圆柱绕 X 旋转 90 度让轴沿 Z）
  const arch = cacheGeo('steleArch', () => {
    const g = new THREE.CylinderGeometry(0.69, 0.69, 0.38, 24);
    g.rotateX(Math.PI / 2);
    return g;
  });
  const archM = M(mat4(0, 3.36, 0, 0, 0, 0, 1, 1, 1));
  batch.add(arch, 0xb7b1a4, archM);
  ob.outline(arch, archM, 1.6);

  // 碑正面刻字贴面（「金柿村」竖刻，前移避免深度冲突）
  const face = new THREE.PlaneGeometry(1.32, 2.66);
  batch.add(face, 0xffffff, M(mat4(0, 2.0, 0.24, 0, 0, 0, 1, 1, 1)), ctx.textures.steleFaceMat);

  // 碑旁青草丛与小红花点缀
  for (let i = 0; i < 14; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(0.8, 1.4);
    const p = new THREE.Vector3(Math.cos(a) * r, 0.12, Math.sin(a) * r * 0.6).applyMatrix4(W);
    batch.add(cacheGeo('grassTuft', () => new THREE.ConeGeometry(0.12, 0.32, 4)), 0x8a9a4b, mat4(p.x, p.y, p.z, 0, a, 0, 1, 1, 1));
  }
}

function addStrawStack(batch, ob, x, y, z, r, h) {
  const pts = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const rad = r * (1 - Math.pow(t, 1.4)) * (1 + 0.06 * Math.sin(t * 14));
    pts.push(new THREE.Vector2(Math.max(0.01, rad), t * h));
  }
  const geo = new THREE.LatheGeometry(pts, 16);
  const m = mat4(x, y, z);
  batch.add(geo, 0xd8b158, m);
  ob.outline(geo, m, 1.6);
  // 草绳箍
  const band = cacheGeo('strawBand', () => new THREE.TorusGeometry(1, 0.022, 4, 16));
  batch.add(band, 0x9c7a38, mat4(x, y + h * 0.72, z, Math.PI / 2, 0, 0, r * 0.32, r * 0.32, r * 0.32));
}

function addGrainSheaves(batch, x, y, z) {
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const top = new THREE.Vector3(x + Math.cos(a) * 0.08, y + 1.25, z + Math.sin(a) * 0.08);
    const bot = new THREE.Vector3(x + Math.cos(a) * 0.34, y, z + Math.sin(a) * 0.34);
    addPoleBetween(batch, bot, top, 0.045, 0xdcb760, false);
  }
  const band = cacheGeo('sheafBand', () => new THREE.TorusGeometry(0.16, 0.028, 5, 10));
  batch.add(band, 0x9e7b3a, mat4(x, y + 0.78, z, Math.PI / 2, 0, 0, 1, 1, 1));
}

function addWoodenCart(batch, ob, x, y, z, rotY) {
  const W = mat4(x, y, z, 0, rotY, 0);
  const M = (m) => new THREE.Matrix4().multiplyMatrices(W, m);
  const box = cacheGeo('unitBox', () => new THREE.BoxGeometry(1, 1, 1));

  // 车板
  batch.add(box, 0x8b5c35, M(mat4(0, 0.78, 0, 0, 0, 0, 1.35, 0.1, 2.1)));
  for (const sx of [-1, 1]) {
    batch.add(box, 0x734a2a, M(mat4(sx * 0.65, 1.04, 0, 0, 0, 0, 0.08, 0.44, 2.1)));
    // 车辕两根长杆斜放落地
    addBoxBetween(batch, new THREE.Vector3(sx * 0.5, 0.78, 1.0).applyMatrix4(W), new THREE.Vector3(sx * 0.5, 0.12, 2.9).applyMatrix4(W), 0.08, 0.08, 0x6e4528);
  }
  // 两个木轮（轮圈 + 辐条）
  const wheelRim = cacheGeo('wheelRim', () => new THREE.TorusGeometry(0.58, 0.06, 6, 20));
  for (const sx of [-1, 1]) {
    const wx = sx * 0.82;
    const wm = M(mat4(wx, 0.62, -0.1, 0, Math.PI / 2, 0));
    batch.add(wheelRim, 0x5e3b22, wm);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI;
      const spokeM = M(mat4(wx, 0.62, -0.1, a, 0, 0, 0.05, 1.12, 0.05));
      // 轮在 YZ 平面内旋转
      const localSpoke = new THREE.Matrix4().multiplyMatrices(mat4(wx, 0.62, -0.1), mat4(0, 0, 0, a, 0, 0, 0.05, 1.12, 0.05));
      batch.add(box, 0x7c5030, M(localSpoke));
    }
  }
  // 车上装满南瓜与竹匾
  for (let i = 0; i < 5; i++) {
    const p = new THREE.Vector3((i % 2 - 0.5) * 0.5, 0.83, -0.6 + Math.floor(i / 2) * 0.6).applyMatrix4(W);
    addPumpkin(batch, p.x, p.y, p.z, 0.3);
  }
}

function addDryingPoleStand(ctx, x, y, z, h) {
  const batch = ctx.batch;
  const top = new THREE.Vector3(x, y + h, z);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    addPoleBetween(batch, new THREE.Vector3(x + Math.cos(a) * 0.85, y, z + Math.sin(a) * 0.85), top, 0.045, 0xd2b466);
  }
  addPoleBetween(batch, new THREE.Vector3(x - 1.9, y + h - 0.08, z), new THREE.Vector3(x + 1.9, y + h - 0.08, z), 0.04, 0xcfae5e);
  for (let k = -1; k <= 1; k++) {
    const item = k === 0 ? makeChiliString(1.25, 5) : makeCornBunch(ctx.textures, 7);
    item.position.set(x + k * 1.15, y + h - 0.1, z);
    ctx.scene.add(item);
    ctx.swayList.push({ obj: item, phase: rng.range(0, 6.28), amp: 0.13, freq: rng.range(1.3, 1.8), bias: 0 });
  }
}
