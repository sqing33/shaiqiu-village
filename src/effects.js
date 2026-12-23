import * as THREE from 'three';
import { MAT, gradientMap, rng, cacheGeo } from './materials.js';
import { getChiliGeo } from './crops.js';
import { getMapleLeafGeo, getGinkgoLeafGeo } from './trees.js';
import { terrainHeightAt } from './terrain.js';

export class WindManager {
  constructor() {
    this.base = 0.24;
    this.gusts = [];
    this.value = this.base;
    this.nextAuto = 5.5;
    this.time = 0;
  }

  trigger(strength = 1.0) {
    this.gusts.push({ t0: this.time, dur: 5.6, strength });
  }

  update(t, dt) {
    this.time = t;
    if (t > this.nextAuto) {
      this.trigger(0.75 + Math.random() * 0.35);
      this.nextAuto = t + 10 + Math.random() * 6;
    }
    let v = this.base + Math.sin(t * 0.7) * 0.06 + Math.sin(t * 1.9) * 0.03;
    this.gusts = this.gusts.filter((g) => t - g.t0 < g.dur);
    for (const g of this.gusts) {
      const u = (t - g.t0) / g.dur;
      // 0.15 快速起风 -> 中段维持 -> 长尾渐弱
      const env = u < 0.16 ? Math.sin((u / 0.16) * (Math.PI / 2)) : Math.pow(1 - (u - 0.16) / 0.84, 1.6);
      v += env * g.strength;
    }
    this.value = Math.min(2.2, v);
    return this.value;
  }
}

// ---------------------------------------------------------------------------
// 竹匾里随风轻轻翻动的辣椒（InstancedMesh）
// ---------------------------------------------------------------------------

export class ChiliWindSystem {
  constructor(data) {
    this.data = data;
    const count = data.length;
    const mat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap });
    this.mesh = new THREE.InstancedMesh(getChiliGeo(), mat, count);
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;

    const color = new THREE.Color();
    const m = new THREE.Matrix4();
    this.phase = new Float32Array(count);
    this.sens = new Float32Array(count);
    this.dirty = new Uint8Array(count);
    this.activeIndices = [];

    for (let i = 0; i < count; i++) {
      const d = data[i];
      m.compose(d.pos, d.quat, d.scale);
      this.mesh.setMatrixAt(i, m);
      this.mesh.setColorAt(i, color.set(d.color));
      this.phase[i] = Math.random() * Math.PI * 2;
      this.sens[i] = 0.55 + Math.random() * 0.85;
      if (d.windLevel > 0.05 || d.stirW > 0.01) this.activeIndices.push(i);
      else this.dirty[i] = 1; // 永不动的无需再更新
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;

    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._qd = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._p = new THREE.Vector3();
  }

  update(t, wind, stirEnergy) {
    const windExcess = Math.max(0, wind - 0.22);
    for (let k = 0; k < this.activeIndices.length; k++) {
      const i = this.activeIndices[k];
      const d = this.data[i];
      const w = windExcess * d.windLevel * this.sens[i];
      const s = d.stirW;

      if (w < 0.015 && s < 0.01) {
        if (!this.dirty[i]) {
          this._m.compose(d.pos, d.quat, d.scale);
          this.mesh.setMatrixAt(i, this._m);
          this.dirty[i] = 1;
        }
        continue;
      }
      this.dirty[i] = 0;

      const ph = this.phase[i];
      // 风翻动：翻身、横滚与轻微跳起（控制在竹匾内轻轻翻动）
      const flip = Math.max(0, w - 0.12);
      let rx = Math.sin(t * 7.2 + ph * 2.1) * 0.38 * flip;
      let rz = Math.cos(t * 6.1 + ph * 1.7) * 0.42 * flip;
      let ry = Math.sin(t * 2.3 + ph) * 0.22 * w;
      let dy = Math.max(0, Math.sin(t * 9.4 + ph * 3.7)) * 0.055 * flip;

      // 只有一部分辣椒会被掀翻身，其余只是轻颤
      if (i % 4 === 0) {
        rx += Math.sin(t * 8.5 + ph * 5.1) * 0.75 * flip;
        dy += Math.max(0, Math.sin(t * 8.5 + ph * 5.1)) * 0.075 * flip;
      }

      // 农妇翻晒：她面前竹匾里的辣椒随耙子持续翻动
      if (s > 0.01) {
        const stirPulse = 0.45 + stirEnergy * 0.9;
        rx += Math.sin(t * 5.4 + d.pos.x * 3.1) * 0.42 * s * stirPulse;
        rz += Math.cos(t * 5.4 + d.pos.z * 3.1) * 0.36 * s * stirPulse;
        ry += Math.sin(t * 4.2 + ph) * 0.5 * s * stirPulse;
        dy += Math.max(0, Math.sin(t * 5.4 + d.pos.x * 5.0)) * 0.065 * s * stirPulse;
      }

      // 日常微风轻晃
      if (w < 0.12 && s < 0.01) {
        const gentle = w * 0.5;
        rx = Math.sin(t * 3.1 + ph) * gentle;
        rz = Math.cos(t * 2.7 + ph) * gentle;
      }

      this._p.copy(d.pos);
      this._p.y += dy;
      this._e.set(rx, ry, rz);
      this._qd.setFromEuler(this._e);
      this._q.copy(d.quat).multiply(this._qd);
      this._m.compose(this._p, this._q, d.scale);
      this.mesh.setMatrixAt(i, this._m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ---------------------------------------------------------------------------
// 打着旋落下的枫叶 & 银杏叶（落地停留片刻再循环）
// ---------------------------------------------------------------------------

export class FallingLeaves {
  constructor(scene, geo, count, palette, emitterFn, sizeRange = [0.85, 1.4]) {
    const mat = new THREE.MeshToonMaterial({
      color: 0xffffff,
      gradientMap,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, count);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    scene.add(this.mesh);

    this.count = count;
    this.palette = palette;
    this.emitterFn = emitterFn;
    this.p = [];
    const col = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const item = {};
      this.reset(item, true);
      item.size = rng.range(sizeRange[0], sizeRange[1]);
      item.rx = rng.range(0, 6.28);
      item.ry = rng.range(0, 6.28);
      item.rz = rng.range(0, 6.28);
      this.p.push(item);
      this.mesh.setColorAt(i, col.set(palette[i % palette.length]));
    }
    this.mesh.instanceColor.needsUpdate = true;

    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._pos = new THREE.Vector3();
    this._scl = new THREE.Vector3();
  }

  reset(item, randomHeight = false) {
    const e = this.emitterFn();
    item.ox = e.x;
    item.oy = e.y + (randomHeight ? rng.range(-7, 2.5) : rng.range(0, 2.5));
    item.oz = e.z;
    item.age = 0;
    item.fall = rng.range(0.65, 1.15);
    item.swirlR = rng.range(0.35, 1.15);
    item.swirlW = rng.range(1.8, 3.4) * (rng.chance(0.5) ? 1 : -1);
    item.ang = rng.range(0, Math.PI * 2);
    item.spinX = rng.range(1.2, 3.2) * (rng.chance(0.5) ? 1 : -1);
    item.spinY = rng.range(1.5, 3.8);
    item.driftScale = rng.range(0.6, 1.4);
    item.landed = false;
    item.landTimer = 0;
    item.lifeOnGround = rng.range(2.5, 5.5);
  }

  update(t, dt, wind) {
    for (let i = 0; i < this.count; i++) {
      const p = this.p[i];
      let scale = p.size;

      if (!p.landed) {
        p.age += dt;
        p.ang += p.swirlW * (1 + wind * 0.45) * dt;
        const windV = (0.55 + wind * 1.85) * p.driftScale;
        p.ox += windV * dt;
        // 螺旋半径随下落略微摆动，Y 沿螺旋缓慢下降
        const sx = Math.cos(p.ang) * p.swirlR;
        const sz = Math.sin(p.ang) * p.swirlR;
        p.rx += p.spinX * (1 + wind * 0.6) * dt;
        p.ry += p.spinY * dt;
        p.rz = Math.sin(t * 3.2 + i) * 0.6;

        const px = p.ox + sx;
        const py = p.oy - p.age * p.fall;
        const pz = p.oz + sz;
        const gy = terrainHeightAt(px, pz) + 0.07;

        if (py <= gy) {
          p.landed = true;
          p.landTimer = 0;
          p.lx = px;
          p.ly = gy;
          p.lz = pz;
          p.groundRotY = p.ry;
        } else {
          this._pos.set(px, py, pz);
        }
      } else {
        p.landTimer += dt;
        if (p.landTimer > p.lifeOnGround) {
          this.reset(p, false);
          this._pos.set(p.ox, p.oy, p.oz);
          this._q.setFromEuler(this._e.set(p.rx, p.ry, p.rz));
          this._scl.setScalar(scale);
          this._m.compose(this._pos, this._q, this._scl);
          this.mesh.setMatrixAt(i, this._m);
          continue;
        }
      }

      if (p.landed) {
        const remain = p.lifeOnGround - p.landTimer;
        if (remain < 0.6) scale *= Math.max(0.001, remain / 0.6);
        this._pos.set(p.lx, p.ly, p.lz);
        this._e.set(-Math.PI / 2 + 0.08, p.groundRotY, 0, 'YXZ');
      } else {
        this._e.set(p.rx, p.ry, p.rz);
      }

      this._q.setFromEuler(this._e);
      this._scl.setScalar(Math.max(0.001, scale));
      this._m.compose(this._pos, this._q, this._scl);
      this.mesh.setMatrixAt(i, this._m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ---------------------------------------------------------------------------
// 谷壳惊起粒子系统（轻、浮力大、打着旋飘落）
// ---------------------------------------------------------------------------

export class ChaffSystem {
  constructor(scene, max = 520) {
    this.max = max;
    const geo = new THREE.BoxGeometry(0.095, 0.016, 0.042);
    const mat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap });
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    scene.add(this.mesh);

    this.items = [];
    this.cursor = 0;
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
    const colors = [0xf9df7c, 0xf3cb4e, 0xfff0b4, 0xecc04a, 0xf7d264];
    const c = new THREE.Color();
    for (let i = 0; i < max; i++) {
      this.items.push({
        active: false, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0,
        rx: 0, ry: 0, rz: 0, wx: 0, wy: 0, wz: 0, age: 0, life: 1, seed: Math.random() * 10,
      });
      this.mesh.setColorAt(i, c.set(colors[i % colors.length]));
      this._setHidden(i);
    }
    this.mesh.instanceColor.needsUpdate = true;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  _setHidden(i) {
    this._m.makeScale(0, 0, 0);
    this.mesh.setMatrixAt(i, this._m);
  }

  emit(origin, count, dogYaw) {
    const backX = -Math.sin(dogYaw);
    const backZ = -Math.cos(dogYaw);
    for (let k = 0; k < count; k++) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % this.max;
      const p = this.items[i];
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 0.65;
      p.active = true;
      p.x = origin.x + Math.cos(a) * r;
      p.y = origin.y + 0.03 + Math.random() * 0.08;
      p.z = origin.z + Math.sin(a) * r;
      const out = 0.7 + Math.random() * 1.8;
      p.vx = Math.cos(a) * out * 0.6 + backX * (0.8 + Math.random() * 1.4);
      p.vz = Math.sin(a) * out * 0.6 + backZ * (0.8 + Math.random() * 1.4);
      p.vy = 2.2 + Math.random() * 2.6; // 被狗蹄惊起向上升腾
      p.age = 0;
      p.life = 2.2 + Math.random() * 1.6;
      p.rx = Math.random() * 6.28;
      p.ry = Math.random() * 6.28;
      p.rz = Math.random() * 6.28;
      p.wx = (Math.random() - 0.5) * 16;
      p.wy = (Math.random() - 0.5) * 14;
      p.wz = (Math.random() - 0.5) * 16;
    }
  }

  update(t, dt, wind) {
    for (let i = 0; i < this.max; i++) {
      const p = this.items[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        this._setHidden(i);
        continue;
      }

      // 谷壳空气阻力大、终端速度低，随气流上抛后打着旋慢慢飘落
      const drag = Math.exp(-2.6 * dt);
      p.vx *= drag;
      p.vz *= drag;
      p.vy += (-0.85 - p.vy) * 2.8 * dt;

      const flutterX = Math.sin(t * 11 + p.seed * 4) * 0.55;
      const flutterZ = Math.cos(t * 10 + p.seed * 3) * 0.55;
      p.x += (p.vx + flutterX + wind * 0.9) * dt;
      p.y += p.vy * dt;
      p.z += (p.vz + flutterZ) * dt;

      const ground = 0.075;
      if (p.y < ground) {
        p.y = ground;
        p.vy = 0;
        p.wx *= 0.8; p.wy *= 0.8; p.wz *= 0.8;
      }

      p.rx += p.wx * dt;
      p.ry += p.wy * dt;
      p.rz += p.wz * dt;

      const remain = p.life - p.age;
      const sc = remain < 0.5 ? Math.max(0.001, remain / 0.5) : 1;
      this._p.set(p.x, p.y, p.z);
      this._e.set(p.rx, p.ry, p.rz);
      this._q.setFromEuler(this._e);
      this._s.setScalar(sc);
      this._m.compose(this._p, this._q, this._s);
      this.mesh.setMatrixAt(i, this._m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ---------------------------------------------------------------------------
// 炊烟 & 飞鸟 & 云朵漂移
// ---------------------------------------------------------------------------

export class AmbientLife {
  constructor(ctx) {
    this.clouds = ctx.clouds;
    // 炊烟烟团（多个独立小球体缩放升飘，叠加柔和）
    this.smokeSources = ctx.smokeSources;
    this.puffs = [];
    const smokeMat = new THREE.MeshToonMaterial({
      color: 0xfff8ea,
      gradientMap,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    const puffGeo = new THREE.IcosahedronGeometry(1, 1);
    this.smokeSources.slice(0, 4).forEach((src, si) => {
      for (let k = 0; k < 9; k++) {
        const m = new THREE.Mesh(puffGeo, smokeMat);
        m.castShadow = false;
        ctx.scene.add(m);
        this.puffs.push({ obj: m, src, phase: k / 9, seed: si * 2.3 + k * 0.7 });
      }
    });

    // 远处飞鸟
    this.birds = [];
    const birdMat = new THREE.MeshBasicMaterial({ color: 0x4a3d35, side: THREE.DoubleSide });
    const wingGeo = new THREE.BufferGeometry();
    wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.16, 0.42, 0.08, -0.05, 0, 0, -0.12], 3));
    wingGeo.computeVertexNormals();
    for (let i = 0; i < 7; i++) {
      const g = new THREE.Group();
      const wl = new THREE.Mesh(wingGeo, birdMat);
      const wr = new THREE.Mesh(wingGeo, birdMat);
      wr.scale.x = -1;
      g.add(wl, wr);
      g.scale.setScalar(1.4);
      ctx.scene.add(g);
      this.birds.push({ g, wl, wr, offset: i * 0.16, radius: 34 + (i % 3) * 6, y: 52 + (i % 4) * 2.5, speed: 0.085 + (i % 3) * 0.008 });
    }
  }

  update(t, dt, wind) {
    for (const c of this.clouds) {
      c.obj.position.x += c.speed * dt * (1 + wind * 0.6);
      if (c.obj.position.x > 260) c.obj.position.x = -260;
    }

    for (const p of this.puffs) {
      const u = ((t * 0.12 + p.phase) % 1 + 1) % 1;
      const rise = u * 6.8;
      p.obj.position.set(
        p.src.x + Math.sin(u * 5 + p.seed) * 0.28 + u * u * 6.5 * (0.35 + wind * 0.7),
        p.src.y + rise,
        p.src.z + Math.cos(u * 4 + p.seed) * 0.28 - u * 1.4
      );
      const s = (0.24 + u * 1.05) * Math.sin(Math.PI * Math.min(1, u * 1.02 + 0.04));
      p.obj.scale.set(s * 1.45, s * 0.8, s * 1.3);
    }

    for (const b of this.birds) {
      const a = t * b.speed + b.offset;
      const x = Math.cos(a) * b.radius;
      const z = -95 + Math.sin(a) * b.radius * 0.45;
      b.g.position.set(x, b.y + Math.sin(t * 0.8 + b.offset * 5) * 1.2, z);
      b.g.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a) * 0.45) + Math.PI / 2;
      const flap = Math.sin(t * 7.5 + b.offset * 20) * 0.65;
      b.wl.rotation.z = flap;
      b.wr.rotation.z = -flap;
    }
  }
}
