import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GeoBatch, createTextures, outlineUniforms, rng } from './materials.js';
import { buildTerrain, buildSky } from './terrain.js';
import { buildAllHouses } from './house.js';
import { buildProps } from './props.js';
import { buildTreesAndLeaves, getMapleLeafGeo, getGinkgoLeafGeo } from './trees.js';
import { buildCharacters } from './characters.js';
import {
  WindManager,
  ChiliWindSystem,
  FallingLeaves,
  ChaffSystem,
  AmbientLife,
} from './effects.js';

function showError(msg) {
  const el = document.getElementById('error-banner');
  if (el) {
    el.hidden = false;
    el.textContent = String(msg);
  }
}

window.addEventListener('error', (e) => showError(e.error?.stack || e.message || e.error));
window.addEventListener('unhandledrejection', (e) => showError(e.reason?.stack || e.reason));

const container = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xf2e1c2, 118, 455);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.3, 1600);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.minDistance = 9;
controls.maxDistance = 155;
controls.maxPolarAngle = Math.PI * 0.475;
controls.minPolarAngle = 0.12;
controls.rotateSpeed = 0.72;
controls.zoomSpeed = 0.9;
controls.panSpeed = 0.85;

// ---------------------------------------------------------------------------
// 午后侧光（低角度暖阳，拉出长长的屋顶与竹匾影子）+ 冷调天空补光
// ---------------------------------------------------------------------------

const sunPos = new THREE.Vector3(-68, 35, 32);
const sunTarget = new THREE.Vector3(0, 8, 6);
const sun = new THREE.DirectionalLight(0xffdb96, 2.85);
sun.position.copy(sunPos);
sun.target.position.copy(sunTarget);
sun.castShadow = true;
sun.shadow.mapSize.set(3072, 3072);
sun.shadow.camera.left = -86;
sun.shadow.camera.right = 86;
sun.shadow.camera.top = 82;
sun.shadow.camera.bottom = -82;
sun.shadow.camera.near = 5;
sun.shadow.camera.far = 235;
sun.shadow.bias = -0.00028;
sun.shadow.normalBias = 0.035;
scene.add(sun, sun.target);

const hemi = new THREE.HemisphereLight(0xb5d2f4, 0xa98276, 1.18);
scene.add(hemi);
const amb = new THREE.AmbientLight(0xffe3c2, 0.26);
scene.add(amb);

// ---------------------------------------------------------------------------
// 构建村落内容
// ---------------------------------------------------------------------------

const textures = createTextures();
const chiliData = [];

const ctx = {
  scene,
  batch: new GeoBatch(),
  outlineBatch: new GeoBatch(),
  textures,
  swayList: [],
  clouds: [],
  smokeSources: [],
  houseFootprints: [],
  stirCenter: { x: 0.65, z: 26.05, radius: 1.45 },
  chiliSink: (pos, quat, scale, color, windLevel, stirW) => {
    chiliData.push({ pos, quat, scale, color, windLevel, stirW });
  },
};

const terrainInfo = buildTerrain(ctx);
buildAllHouses(ctx);
buildProps(ctx);
buildTreesAndLeaves(ctx, terrainInfo);
buildSky(ctx);

// 统一构建静态合批网格与描边壳
ctx.batch.build(scene, { castShadow: true, receiveShadow: true, outline: false });
ctx.outlineBatch.build(scene, { castShadow: false, receiveShadow: false, outline: true });

// 动态系统
const wind = new WindManager();
const chiliSystem = new ChiliWindSystem(chiliData);
scene.add(chiliSystem.mesh);

const mapleLeafColors = [0xd42218, 0xe6331c, 0xf04b1f, 0xbe1915, 0xf26a24, 0xe63a1b];
const mapleEmitter = () => {
  const mi = ctx.mapleInfo;
  if (Math.random() < 0.72) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * mi.canopyRadius * 0.95;
    return { x: mi.x + Math.cos(a) * r, y: mi.y + 8.2 + Math.random() * 2.8, z: mi.z + Math.sin(a) * r };
  }
  // 一部分从石阶上方飘落
  return { x: -6.5 + Math.random() * 6.5, y: 12.5 + Math.random() * 2, z: 27 + Math.random() * 8 };
};
const mapleLeaves = new FallingLeaves(
  scene,
  getMapleLeafGeo(),
  240,
  mapleLeafColors,
  mapleEmitter,
  [0.38, 0.62]
);

const ginkgoLeafColors = [0xf8c729, 0xffd53e, 0xefb31b];
const gi = ctx.ginkgoInfo;
const ginkgoLeaves = new FallingLeaves(
  scene,
  getGinkgoLeafGeo(),
  70,
  ginkgoLeafColors,
  () => {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * gi.canopyRadius;
    return { x: gi.x + Math.cos(a) * r, y: gi.y + 7.8 + Math.random() * 2.5, z: gi.z + Math.sin(a) * r };
  },
  [0.38, 0.62]
);

const characters = buildCharacters(ctx);
const chaff = new ChaffSystem(scene, 720);
const ambientLife = new AmbientLife(ctx);

// ---------------------------------------------------------------------------
// 镜头预设与交互
// ---------------------------------------------------------------------------

const PRESETS = [
  { name: '村口全景', pos: new THREE.Vector3(10, 26.5, 91), target: new THREE.Vector3(0, 12.4, 10) },
  { name: '晒场丰秋', pos: new THREE.Vector3(24, 10.5, 52), target: new THREE.Vector3(16.6, 2.0, 38.5) },
  { name: '枫院翻椒', pos: new THREE.Vector3(5.5, 9.2, 46), target: new THREE.Vector3(-2.0, 5.4, 26) },
  { name: '檐下晒秋', pos: new THREE.Vector3(19.5, 9.6, 44.5), target: new THREE.Vector3(10.2, 6.2, 26.5) },
  { name: '梯田远山', pos: new THREE.Vector3(-42, 36, 74), target: new THREE.Vector3(4, 20, -36) },
];

let camTransition = null;
const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

function setActiveButton(index) {
  document.querySelectorAll('.preset-btn').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.preset) === index);
  });
}

function goToPreset(index, instant = false) {
  const p = PRESETS[index];
  if (!p) return;
  setActiveButton(index);
  if (instant) {
    camTransition = null;
    camera.position.copy(p.pos);
    controls.target.copy(p.target);
    controls.update();
    return;
  }
  camTransition = {
    t: 0,
    dur: 1.65,
    fromPos: camera.position.clone(),
    fromTarget: controls.target.clone(),
    toPos: p.pos.clone(),
    toTarget: p.target.clone(),
  };
}

goToPreset(0, true);

const urlParams = new URLSearchParams(window.location.search);
const presetParam = urlParams.get('preset');
if (presetParam !== null) {
  goToPreset(Number(presetParam), true);
}
const camParam = urlParams.get('cam');
if (camParam) {
  const nums = camParam.split(',').map(Number);
  if (nums.length === 6 && nums.every((n) => Number.isFinite(n))) {
    camera.position.set(nums[0], nums[1], nums[2]);
    controls.target.set(nums[3], nums[4], nums[5]);
    controls.update();
  }
}

controls.addEventListener('start', () => {
  camTransition = null;
});

document.querySelectorAll('.preset-btn').forEach((btn) => {
  btn.addEventListener('click', () => goToPreset(Number(btn.dataset.preset)));
});

const triggerGustUI = () => wind.trigger(1.18);
document.getElementById('gust-btn').addEventListener('click', triggerGustUI);

window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key >= '1' && e.key <= '5') goToPreset(Number(e.key) - 1);
  else if (e.code === 'Space') {
    e.preventDefault();
    triggerGustUI();
  } else if (e.key === 'h' || e.key === 'H') {
    document.body.classList.toggle('ui-hidden');
  }
});

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  outlineUniforms.uResolution.value.set(w, h);
});
outlineUniforms.uResolution.value.set(window.innerWidth, window.innerHeight);

// UI 风力指示
const windFill = document.getElementById('wind-fill');
const windLabel = document.getElementById('wind-label');
const windSub = document.getElementById('wind-sub');
const windDot = document.getElementById('wind-dot');
let lastWindUi = 0;

function updateWindUI(t, w) {
  if (t - lastWindUi < 0.1) return;
  lastWindUi = t;
  const pct = Math.min(100, Math.max(8, (w / 1.9) * 100));
  windFill.style.width = `${pct.toFixed(1)}%`;
  if (w < 0.42) {
    windLabel.textContent = '微风拂过';
    windSub.textContent = '玉米轻晃 · 枫叶旋落';
    windDot.style.background = '#d89b32';
  } else if (w < 0.9) {
    windLabel.textContent = '清风穿巷';
    windSub.textContent = '辣椒轻翻 · 檐铃微响';
    windDot.style.background = '#e07b24';
  } else {
    windLabel.textContent = '阵风翻椒';
    windSub.textContent = '满匾红辣轻跃 · 红叶纷飞';
    windDot.style.background = '#d9351f';
  }
}

// 调试/检查钩子
window.__village = {
  setCam: (px, py, pz, tx, ty, tz) => {
    camTransition = null;
    camera.position.set(px, py, pz);
    controls.target.set(tx, ty, tz);
    controls.update();
  },
  setPreset: (i, instant = true) => goToPreset(i, instant),
  gust: (s = 1.2) => wind.trigger(s),
  stats: () => ({
    drawCalls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    chilies: chiliData.length,
    swayCount: ctx.swayList.length,
    houses: ctx.houseFootprints.length,
  }),
};

let simTime = 0;

function stepSimulation(dt) {
  simTime += dt;
  const t = simTime;
  const w = wind.update(t, dt);

  const swayFactor = 0.45 + w * 1.45;
  for (let i = 0; i < ctx.swayList.length; i++) {
    const s = ctx.swayList[i];
    s.obj.rotation.z = s.bias + Math.sin(t * s.freq + s.phase) * s.amp * swayFactor;
    s.obj.rotation.x = Math.cos(t * s.freq * 0.82 + s.phase * 1.3) * s.amp * 0.5 * swayFactor;
  }

  chiliSystem.update(t, w, characters.woman.stirEnergy);
  mapleLeaves.update(t, dt, w);
  ginkgoLeaves.update(t, dt, w);
  characters.update(t, dt, (origin, count, yaw) => chaff.emit(origin, count, yaw));
  chaff.update(t, dt, w);
  ambientLife.update(t, dt, w);
  updateWindUI(t, w);
}

// URL 参数：用于在截图或测试时直接推进到指定时刻
const simTParam = Number(urlParams.get('t') || 0);
if (urlParams.get('gust') !== null) {
  wind.trigger(Number(urlParams.get('gust') || 1.2));
}
if (simTParam > 0) {
  const fixedDt = 1 / 30;
  const steps = Math.min(1800, Math.round(simTParam / fixedDt));
  for (let i = 0; i < steps; i++) stepSimulation(fixedDt);
}

// 静帧模式：完成指定时刻步进后只渲染一次，不启动 rAF 循环
if (urlParams.has('freeze')) {
  renderer.render(scene, camera);
  const mask = document.getElementById('loading-mask');
  if (mask) mask.remove();
}

// 首帧渲染后撤下遮罩
let started = false;
const clock = new THREE.Clock();

function animate() {
  if (urlParams.has('freeze')) return;
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  stepSimulation(dt);

  if (camTransition) {
    camTransition.t += dt / camTransition.dur;
    const u = Math.min(1, camTransition.t);
    const e = easeInOutCubic(u);
    camera.position.lerpVectors(camTransition.fromPos, camTransition.toPos, e);
    controls.target.lerpVectors(camTransition.fromTarget, camTransition.toTarget, e);
    if (u >= 1) camTransition = null;
  }
  controls.update();

  renderer.render(scene, camera);

  if (!started) {
    started = true;
    const mask = document.getElementById('loading-mask');
    if (mask) {
      mask.classList.add('hidden');
      setTimeout(() => mask.remove(), 700);
    }
  }
}

animate();
