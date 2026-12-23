import * as THREE from 'three';
import { MAT, mat4, cacheGeo, rng, GeoBatch } from './materials.js';
import { PLATFORMS } from './terrain.js';
import { getPumpkinGeo, addPoleBetween } from './crops.js';

function addO(batch, geo, color, m, thickness = 1.25) {
  batch.add(geo, color, m);
  batch.outline(geo, m, thickness);
}

const box = () => cacheGeo('unitBox', () => new THREE.BoxGeometry(1, 1, 1));
const sphere = () => cacheGeo('unitSphere16', () => new THREE.SphereGeometry(1, 16, 12));
const cyl = () => cacheGeo('unitCyl10', () => new THREE.CylinderGeometry(1, 1, 1, 10));

function buildPart(parent, buildFn, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const b = new GeoBatch();
  buildFn(b);
  b.build(g, { castShadow: true, receiveShadow: true, outline: true });
  parent.add(g);
  return g;
}

// ---------------------------------------------------------------------------
// 戴草帽的农妇（在石磨旁翻晒辣椒）
// ---------------------------------------------------------------------------

export function createFarmWoman(ctx) {
  const py = PLATFORMS[1].y;
  const root = new THREE.Group();
  root.position.set(-0.95, py, 26.2);
  root.rotation.y = Math.PI / 2 - 0.08; // 面向 +X 的大晒椒匾
  ctx.scene.add(root);

  // 腿与布鞋
  buildPart(root, (b) => {
    for (const sx of [-1, 1]) {
      addO(b, cyl(), 0x374257, mat4(sx * 0.11, 0.32, 0, 0, 0, sx * 0.06, 0.095, 0.62, 0.095), 1.2);
      addO(b, box(), 0x2b2623, mat4(sx * 0.12, 0.05, 0.05, 0, 0, 0, 0.17, 0.1, 0.28), 1.2);
    }
  });

  // 躯干（腰部枢轴前倾）
  const torso = buildPart(root, (b) => {
    addO(b, cyl(), 0x416784, mat4(0, 0.28, 0, 0, 0, 0, 0.24, 0.56, 0.2), 1.3);
    // 蓝色衣摆外扩
    addO(b, cyl(), 0x3a5b76, mat4(0, 0.04, 0, 0, 0, 0, 0.25, 0.14, 0.21), 1.2);
    // 米色围裙（身前一大片）与腰带
    addO(b, box(), 0xefe3c8, mat4(0, 0.12, 0.19, 0.05, 0, 0, 0.36, 0.54, 0.05), 1.15);
    addO(b, box(), 0xf5ebd4, mat4(0, 0.44, 0.17, 0, 0, 0, 0.24, 0.22, 0.04), 1.1);
    addO(b, box(), 0xd8c8a8, mat4(0, 0.24, 0, 0, 0, 0, 0.5, 0.05, 0.42), 1.0);
    // 领口与盘扣
    addO(b, box(), 0x2f4c63, mat4(0, 0.52, 0.19, 0, 0, 0, 0.2, 0.05, 0.05), 1.0);
    // 脖子
    addO(b, cyl(), 0xf0c199, mat4(0, 0.6, 0, 0, 0, 0, 0.075, 0.12, 0.075), 1.1);
  }, 0, 0.68, 0);

  // 头部 + 大草帽
  const head = buildPart(torso, (b) => {
    addO(b, sphere(), 0xf5c8a2, mat4(0, 0.15, 0.01, 0, 0, 0, 0.2, 0.21, 0.19), 1.3);
    // 黑发与发髻
    const hair = cacheGeo('hairCap', () => {
      const g = new THREE.SphereGeometry(1, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58);
      return g;
    });
    addO(b, hair, 0x2a2220, mat4(0, 0.17, -0.02, -0.35, 0, 0, 0.212, 0.215, 0.205), 1.2);
    addO(b, sphere(), 0x2a2220, mat4(0, 0.1, -0.2, 0, 0, 0, 0.11, 0.1, 0.1), 1.2);
    addO(b, cyl(), 0xc93020, mat4(0, 0.12, -0.16, Math.PI / 2, 0, 0, 0.06, 0.05, 0.06), 1.0);
    // 五官（侧脸也能看到红脸蛋）
    for (const sx of [-1, 1]) {
      addO(b, sphere(), 0x2e2420, mat4(sx * 0.075, 0.16, 0.185, 0, 0, 0, 0.02, 0.024, 0.015), 0.8);
      addO(b, sphere(), 0xee9078, mat4(sx * 0.12, 0.11, 0.165, 0, 0, 0, 0.036, 0.022, 0.016), 0.8);
    }
    // 草帽：宽檐圆锥斗笠形 + 编织环纹
    const hatGeo = cacheGeo('strawHat', () => {
      const pts = [
        new THREE.Vector2(0.56, 0.0),
        new THREE.Vector2(0.5, 0.035),
        new THREE.Vector2(0.34, 0.1),
        new THREE.Vector2(0.18, 0.17),
        new THREE.Vector2(0.06, 0.21),
        new THREE.Vector2(0.0, 0.215),
      ];
      return new THREE.LatheGeometry(pts, 24);
    });
    addO(b, hatGeo, 0xe5c473, mat4(0, 0.28, 0.02, 0.1, 0, 0), 1.4);
    // 草帽帽檐厚度与内衬
    const brim = cacheGeo('hatBrim', () => new THREE.CylinderGeometry(0.56, 0.55, 0.025, 24));
    addO(b, brim, 0xcaa557, mat4(0, 0.275, 0.02, 0.1, 0, 0), 1.2);
    for (const r of [0.24, 0.36, 0.48]) {
      const ring = cacheGeo(`hatRing_${r}`, () => new THREE.TorusGeometry(r, 0.009, 4, 28));
      addO(b, ring, 0xbf994c, mat4(0, 0.3 + (0.56 - r) * 0.36, 0.02, Math.PI / 2 + 0.1, 0, 0), 0.6);
    }
  }, 0, 0.62, 0);

  // 沿局部向量摆姿的肢体段
  const limbSeg = (b, pA, pB, r, color, th = 1.15) => {
    const dir = new THREE.Vector3().subVectors(pB, pA);
    const len = dir.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
    addO(b, cyl(), color, new THREE.Matrix4().compose(mid, q, new THREE.Vector3(r, len, r)), th);
  };

  // 左臂（伸向竹匾边缘辅助翻摊）
  const armL = buildPart(torso, (b) => {
    const sh = new THREE.Vector3(0, 0, 0);
    const el = new THREE.Vector3(0.05, -0.22, 0.32);
    const ha = new THREE.Vector3(0.12, -0.22, 0.64);
    limbSeg(b, sh, el, 0.074, 0x416784);
    limbSeg(b, el, ha, 0.055, 0xf3c49c);
    addO(b, sphere(), 0xf3c49c, mat4(ha.x, ha.y, ha.z, 0, 0, 0, 0.06, 0.06, 0.06), 1.1);
  }, -0.27, 0.49, 0.02);

  // 右臂持竹耙：在局部摆好伸向辣椒匾中心的姿态，动画只做小角度翻动
  const armR = buildPart(torso, (b) => {
    const sh = new THREE.Vector3(0, 0, 0);
    const el = new THREE.Vector3(-0.06, -0.2, 0.34);
    const ha = new THREE.Vector3(-0.1, -0.2, 0.68);
    limbSeg(b, sh, el, 0.074, 0x416784);
    limbSeg(b, el, ha, 0.055, 0xf3c49c);
    addO(b, sphere(), 0xf3c49c, mat4(ha.x, ha.y, ha.z, 0, 0, 0, 0.062, 0.062, 0.062), 1.1);

    const rakeHead = new THREE.Vector3(-0.16, -0.264, 1.5);
    const dir = new THREE.Vector3().subVectors(rakeHead, ha).normalize();
    const tail = ha.clone().addScaledVector(dir, -0.28);
    limbSeg(b, tail, rakeHead, 0.021, 0xd6b868, 1.0);

    // 耙头横板与耙齿（横在竹匾上方翻拨辣椒）
    addO(b, box(), 0x8b5e35, mat4(rakeHead.x, rakeHead.y + 0.02, rakeHead.z, 0, 0.12, 0, 0.44, 0.05, 0.06), 1.0);
    for (let i = 0; i < 6; i++) {
      addO(b, box(), 0xb98f4a, mat4(rakeHead.x - 0.19 + i * 0.076, rakeHead.y - 0.035, rakeHead.z + 0.02, 0.35, 0, 0, 0.018, 0.1, 0.018), 0.8);
    }
  }, 0.27, 0.49, 0.02);

  const state = { root, torso, head, armL, armR, stirEnergy: 0 };
  state.update = (t) => {
    // 一推一翻的动作周期
    const cycle = t * 2.6;
    const push = Math.sin(cycle);
    const spread = Math.cos(cycle);
    torso.rotation.x = 0.12 + push * 0.045;
    torso.rotation.z = spread * 0.035;
    head.rotation.x = 0.24 + push * 0.04;
    head.rotation.y = spread * 0.07;
    armR.rotation.x = push * 0.065;
    armR.rotation.y = spread * 0.13;
    armR.rotation.z = spread * 0.04;
    armL.rotation.x = Math.sin(cycle + 0.8) * 0.08;
    armL.rotation.y = -spread * 0.06;
    state.stirEnergy = 0.5 + 0.5 * Math.max(0, Math.sin(cycle * 2));
  };
  state.update(0);
  return state;
}

// ---------------------------------------------------------------------------
// 抱南瓜的孩子 + 追在后面的小狗
// ---------------------------------------------------------------------------

function buildRunningChild(ctx) {
  const root = new THREE.Group();
  ctx.scene.add(root);

  // 身体骨架挂在一个 bounceGroup 下，脚步落地时身体起伏
  const body = new THREE.Group();
  root.add(body);

  // 两条小腿（髋部枢轴摆动）
  const legL = buildPart(body, (b) => {
    addO(b, cyl(), 0x30405e, mat4(0, -0.17, 0, 0, 0, 0, 0.068, 0.34, 0.068), 1.2);
    addO(b, box(), 0x2b2522, mat4(0, -0.34, 0.04, 0, 0, 0, 0.13, 0.08, 0.22), 1.15);
  }, -0.11, 0.44, 0);
  const legR = buildPart(body, (b) => {
    addO(b, cyl(), 0x30405e, mat4(0, -0.17, 0, 0, 0, 0, 0.068, 0.34, 0.068), 1.2);
    addO(b, box(), 0x2b2522, mat4(0, -0.34, 0.04, 0, 0, 0, 0.13, 0.08, 0.22), 1.15);
  }, 0.11, 0.44, 0);

  // 红衣小袄身体 + 怀抱大南瓜的双臂
  const holdGroup = buildPart(body, (b) => {
    // 橙红小棉袄
    addO(b, cyl(), 0xdf4328, mat4(0, 0.64, 0, 0, 0, 0, 0.21, 0.4, 0.17), 1.3);
    addO(b, box(), 0xf29b4b, mat4(0, 0.64, 0.172, 0, 0, 0, 0.03, 0.34, 0.012), 0.8); // 衣襟滚边
    addO(b, cyl(), 0xb9321d, mat4(0, 0.84, 0, 0, 0, 0, 0.15, 0.06, 0.14), 1.0); // 衣领
    // 大圆南瓜抱在怀里（偏上半部，轮廓醒目）
    const pr = 0.31;
    addO(b, getPumpkinGeo(), 0xf98b1f, mat4(0, 0.72, 0.34, 0.15, 0.4, 0, pr, pr, pr), 1.5);
    addO(b, cyl(), 0x5b6330, mat4(0, 0.98, 0.34, 0.3, 0, 0.2, 0.028, 0.11, 0.028), 1.0);
    // 两只小胳膊环抱南瓜两侧
    for (const sx of [-1, 1]) {
      addO(b, cyl(), 0xdf4328, mat4(sx * 0.26, 0.76, 0.12, 1.1, 0, sx * -0.55, 0.062, 0.3, 0.062), 1.2);
      addO(b, sphere(), 0xf8cca6, mat4(sx * 0.24, 0.69, 0.34, 0, 0, 0, 0.06, 0.06, 0.06), 1.1);
    }
  }, 0, 0, 0);

  // 头部
  const head = buildPart(body, (b) => {
    addO(b, sphere(), 0xf8cca6, mat4(0, 0.13, 0, 0, 0, 0, 0.205, 0.2, 0.195), 1.3);
    // 黑色童花头与刘海
    const hairTop = cacheGeo('kidHair', () => new THREE.SphereGeometry(1, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56));
    addO(b, hairTop, 0x29211e, mat4(0, 0.16, -0.015, -0.22, 0, 0, 0.216, 0.21, 0.21), 1.2);
    // 两只小揪揪
    for (const sx of [-1, 1]) {
      addO(b, sphere(), 0x29211e, mat4(sx * 0.2, 0.22, -0.04, 0, 0, 0, 0.065, 0.07, 0.065), 1.1);
      addO(b, box(), 0xe03220, mat4(sx * 0.185, 0.2, -0.04, 0, 0, 0, 0.04, 0.03, 0.06), 0.8);
      addO(b, sphere(), 0x2e2420, mat4(sx * 0.075, 0.13, 0.185, 0, 0, 0, 0.02, 0.024, 0.014), 0.8);
      addO(b, sphere(), 0xf28d75, mat4(sx * 0.115, 0.09, 0.168, 0, 0, 0, 0.035, 0.02, 0.014), 0.8);
    }
  }, 0, 0.86, 0.01);

  return {
    root,
    body,
    head,
    holdGroup,
    legL,
    legR,
    updatePose(phase, t) {
      const swing = Math.sin(phase);
      legL.rotation.x = swing * 0.95;
      legR.rotation.x = -swing * 0.95;
      body.position.y = Math.abs(Math.cos(phase)) * 0.09;
      body.rotation.x = 0.15 + Math.sin(phase * 2) * 0.025;
      body.rotation.z = swing * 0.05;
      holdGroup.rotation.x = Math.sin(phase * 2) * 0.045 - 0.05;
      head.rotation.x = -0.12;
      head.rotation.y = Math.sin(t * 1.3) * 0.18; // 跑的时候左右看看
    },
  };
}

function buildDog(colorBody, colorCream, scale = 1, spotColor = null) {
  const root = new THREE.Group();
  root.scale.setScalar(scale);
  const body = new THREE.Group();
  root.add(body);

  buildPart(body, (b) => {
    // 身体前后段（沿 Z 长条形圆润狗身）
    addO(b, sphere(), colorBody, mat4(0, 0.42, 0, 0, 0, 0, 0.16, 0.16, 0.32), 1.3);
    // 浅色肚皮与胸口
    addO(b, sphere(), colorCream, mat4(0, 0.36, 0.06, 0, 0, 0, 0.145, 0.12, 0.25), 1.1);
    if (spotColor) {
      addO(b, sphere(), spotColor, mat4(0.06, 0.49, -0.05, 0, 0, 0, 0.12, 0.1, 0.15), 1.0);
    }
  });

  const head = buildPart(body, (b) => {
    addO(b, sphere(), colorBody, mat4(0, 0.05, 0.02, 0, 0, 0, 0.155, 0.15, 0.15), 1.3);
    // 吻部
    addO(b, box(), colorCream, mat4(0, 0.01, 0.17, 0, 0, 0, 0.14, 0.1, 0.14), 1.2);
    addO(b, sphere(), 0x2b221d, mat4(0, 0.04, 0.245, 0, 0, 0, 0.035, 0.028, 0.025), 0.9); // 黑鼻头
    for (const sx of [-1, 1]) {
      addO(b, sphere(), 0x2b221d, mat4(sx * 0.075, 0.09, 0.13, 0, 0, 0, 0.022, 0.026, 0.018), 0.9);
      // 耷拉耳朵
      addO(b, box(), spotColor || colorBody, mat4(sx * 0.145, 0.05, 0.02, 0.2, 0, sx * 0.35, 0.055, 0.18, 0.1), 1.1);
    }
    // 吐舌头（小狗喘气可爱细节）
    addO(b, box(), 0xe86a6a, mat4(0, -0.055, 0.19, 0.25, 0, 0, 0.055, 0.03, 0.08), 0.8);
  }, 0, 0.55, 0.3);

  const tail = buildPart(body, (b) => {
    addO(b, cyl(), colorBody, mat4(0, 0.12, 0, -0.55, 0, 0, 0.035, 0.28, 0.035), 1.1);
  }, 0, 0.48, -0.29);

  const legs = [];
  const legPositions = [
    [-0.1, 0.32, 0.2],
    [0.1, 0.32, 0.2],
    [-0.1, 0.32, -0.2],
    [0.1, 0.32, -0.2],
  ];
  legPositions.forEach(([lx, ly, lz], i) => {
    const leg = buildPart(body, (b) => {
      addO(b, cyl(), i < 2 ? colorBody : colorBody, mat4(0, -0.14, 0, 0, 0, 0, 0.045, 0.28, 0.045), 1.1);
      addO(b, sphere(), colorCream, mat4(0, -0.28, 0.015, 0, 0, 0, 0.05, 0.035, 0.06), 1.0);
    }, lx, ly, lz);
    legs.push(leg);
  });

  return {
    root,
    body,
    head,
    tail,
    legs,
    updatePose(phase) {
      // 小狗四蹄飞奔（前后腿交错）
      const s = Math.sin(phase);
      const c = Math.cos(phase);
      legs[0].rotation.x = s * 1.05;
      legs[1].rotation.x = Math.sin(phase - 0.5) * 1.05;
      legs[2].rotation.x = -s * 1.0;
      legs[3].rotation.x = -Math.sin(phase - 0.5) * 1.0;
      body.position.y = Math.abs(c) * 0.11;
      body.rotation.x = Math.sin(phase) * 0.12;
      head.rotation.x = -Math.sin(phase) * 0.08;
      tail.rotation.z = Math.sin(phase * 1.7) * 0.55;
      tail.rotation.x = -0.3 + Math.cos(phase) * 0.2;
    },
  };
}

export function buildCharacters(ctx) {
  const woman = createFarmWoman(ctx);

  const py = PLATFORMS[1].y + 0.03;
  const rawPts = [
    [6.65, 28.2], [6.8, 30.1], [3.0, 31.35], [-1.6, 31.3], [-5.2, 30.7],
    [-6.8, 28.9], [-4.2, 28.3], [0.8, 28.5], [3.8, 28.4],
  ];
  const childCurve = new THREE.CatmullRomCurve3(
    rawPts.map(([x, z]) => new THREE.Vector3(x, py, z)),
    true,
    'centripetal'
  );
  const childLen = childCurve.getLength();

  const child = buildRunningChild(ctx);
  const puppy = buildDog(0xf3e4c8, 0xfaf2e2, 0.88, 0xd99b4e);
  ctx.scene.add(puppy.root);

  // 小黄狗在晒场谷子旁奔跑（局部踩进谷子里）
  const yellowDog = buildDog(0xeab648, 0xf8e5b2, 1.18);
  ctx.scene.add(yellowDog.root);
  const dogPts = [
    [6.9, 36.2], [7.8, 39.4], [8.0, 42.6], [11.5, 44.8], [17.5, 44.9],
    [22.8, 44.0], [23.0, 38.8], [21.0, 33.4], [13.5, 33.6],
  ];
  const yellowCurve = new THREE.CatmullRomCurve3(
    dogPts.map(([x, z]) => new THREE.Vector3(x, 0.04, z)),
    true,
    'centripetal'
  );
  const yellowLen = yellowCurve.getLength();

  const hens = buildHens(ctx);

  const _pos = new THREE.Vector3();
  const _tan = new THREE.Vector3();
  const _side = new THREE.Vector3();
  let phaseChild = 0;
  let phasePup = 0;
  let phaseYDog = 0;

  function placeOnCurve(obj, curve, u, lateral, speedFactor, dt, phaseStep) {
    const uu = ((u % 1) + 1) % 1;
    curve.getPointAt(uu, _pos);
    curve.getTangentAt(uu, _tan);
    _tan.y = 0;
    _tan.normalize();
    _side.set(_tan.z, 0, -_tan.x); // 右侧垂直向量
    obj.root.position.copy(_pos).addScaledVector(_side, lateral);
    obj.root.rotation.y = Math.atan2(_tan.x, _tan.z);
    return phaseStep;
  }

  return {
    woman,
    child,
    puppy,
    yellowDog,
    update(t, dt, emitChaff) {
      woman.update(t);

      // 孩子与追狗共用曲线（小狗落后固定弧长参数）
      const uChild = (t * 2.85) / childLen;
      phaseChild += dt * 17.5;
      placeOnCurve(child, childCurve, uChild, 0, 1, dt, 0);
      child.updatePose(phaseChild, t);

      const uPup = uChild - 1.75 / childLen; // 落后约 1.75 米
      phasePup += dt * 23.0;
      placeOnCurve(puppy, childCurve, uPup, 0.42, 1, dt, 0);
      puppy.updatePose(phasePup);

      // 小黄狗跑过谷子旁
      const uY = (t * 3.7) / yellowLen + 0.18;
      phaseYDog += dt * 19.5;
      placeOnCurve(yellowDog, yellowCurve, uY, 0, 1, dt, 0);
      yellowDog.updatePose(phaseYDog);

      // 判断小黄狗是否正贴着晒开的谷子跑（触发谷壳惊飞）
      const gz = ctx.grainZone;
      const dp = yellowDog.root.position;
      const dx = Math.max(gz.xMin - dp.x, 0, dp.x - gz.xMax);
      const dz = Math.max(gz.zMin - dp.z, 0, dp.z - gz.zMax);
      const dist = Math.hypot(dx, dz);
      const inGrain = dx === 0 && dz === 0;
      if ((dist < 1.15 || inGrain) && emitChaff) {
        // 从狗身后踏起的谷壳（脉冲式阵阵扬起）
        const pulse = 0.65 + 0.35 * Math.sin(t * 11);
        const count = Math.max(1, Math.ceil(175 * pulse * dt));
        const back = new THREE.Vector3(Math.sin(yellowDog.root.rotation.y), 0, Math.cos(yellowDog.root.rotation.y)).multiplyScalar(-0.5);
        const origin = new THREE.Vector3(
          THREE.MathUtils.clamp(dp.x + back.x, gz.xMin + 0.2, gz.xMax - 0.2),
          gz.y,
          THREE.MathUtils.clamp(dp.z + back.z, gz.zMin + 0.2, gz.zMax - 0.2)
        );
        emitChaff(origin, count, yellowDog.root.rotation.y);
      }

      hens.forEach((h, i) => {
        const peck = Math.max(0, Math.sin(t * 5.2 + i * 2.1));
        h.rotation.x = Math.pow(peck, 3) * 0.65;
      });
    },
  };
}

function buildHens(ctx) {
  const spots = [
    [23.9, 41.6, 0.5, 0xf6efe0],
    [24.6, 42.8, 2.1, 0xb9632e],
    [6.2, 44.2, -1.1, 0xf6efe0],
  ];
  const out = [];
  spots.forEach(([x, z, yaw, col]) => {
    const g = new THREE.Group();
    g.position.set(x, 0.02, z);
    g.rotation.y = yaw;
    buildPart(g, (b) => {
      addO(b, sphere(), col, mat4(0, 0.2, 0, -0.25, 0, 0, 0.14, 0.13, 0.19), 1.1);
      addO(b, sphere(), col, mat4(0, 0.29, 0.14, 0, 0, 0, 0.085, 0.095, 0.085), 1.1);
      // 红鸡冠与黄喙
      addO(b, box(), 0xd62b1e, mat4(0, 0.39, 0.14, 0, 0, 0, 0.025, 0.05, 0.09), 0.8);
      addO(b, box(), 0xf0b62e, mat4(0, 0.28, 0.23, 0.2, 0, 0, 0.035, 0.03, 0.06), 0.8);
      // 翘尾巴
      addO(b, box(), col, mat4(0, 0.3, -0.18, -0.6, 0, 0, 0.06, 0.16, 0.08), 1.0);
      for (const sx of [-1, 1]) {
        b.add(cyl(), 0xe5ad2e, mat4(sx * 0.05, 0.06, 0, 0, 0, 0, 0.012, 0.12, 0.012));
      }
    });
    ctx.scene.add(g);
    out.push(g);
  });
  return out;
}
