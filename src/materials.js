import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export function createRNG(seed = 20261107) {
  let s = seed >>> 0;
  const next = () => {
    s += 0x6d2b79f5;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (a, b) => a + (b - a) * next(),
    int: (a, b) => Math.floor(a + (b - a + 1) * next()),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
  };
}

export const rng = createRNG(20261107);

const geoCache = new Map();
export function cacheGeo(key, factory) {
  if (!geoCache.has(key)) geoCache.set(key, factory());
  return geoCache.get(key);
}

export function mat4(
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = sx,
  sz = sx,
  order = 'XYZ'
) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, order));
  m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz));
  return m;
}

export function makeGradientMap() {
  const data = new Uint8Array([128, 176, 228, 255]);
  const tex = new THREE.DataTexture(data, data.length, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export const gradientMap = makeGradientMap();

export const MAT = {
  toon: new THREE.MeshToonMaterial({
    color: 0xffffff,
    vertexColors: true,
    gradientMap,
  }),
  toonPlain: new THREE.MeshToonMaterial({
    color: 0xffffff,
    gradientMap,
  }),
  toonDouble: Object.assign(
    new THREE.MeshToonMaterial({
      color: 0xffffff,
      vertexColors: true,
      gradientMap,
      side: THREE.DoubleSide,
    }),
    { userData: { noCastShadow: true } }
  ),
  toonUnlitInk: new THREE.MeshBasicMaterial({
    color: 0xffffff,
    vertexColors: true,
  }),
};

export const outlineUniforms = {
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uColor: { value: new THREE.Color('#3a251c') },
};

export const outlineMaterial = new THREE.ShaderMaterial({
  uniforms: outlineUniforms,
  side: THREE.BackSide,
  vertexShader: /* glsl */ `
    attribute float aThickness;
    uniform vec2 uResolution;
    void main() {
      vec4 clipPos = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      vec3 viewNormal = normalize(normalMatrix * normal);
      vec2 dir = (mat3(projectionMatrix) * viewNormal).xy;
      float len = length(dir);
      dir = len > 1e-5 ? dir / len : vec2(0.0);
      clipPos.xy += dir * aThickness * 2.0 / uResolution * clipPos.w;
      gl_Position = clipPos;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uColor;
    void main() {
      gl_FragColor = vec4(uColor, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
});

function cleanGeo(geo, matrix) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (matrix) g.applyMatrix4(matrix);
  if (!g.attributes.normal) g.computeVertexNormals();
  for (const key of Object.keys(g.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv' && key !== 'color') g.deleteAttribute(key);
  }
  if (!g.attributes.uv) {
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  }
  g.clearGroups();
  return g;
}

const _tmpColor = new THREE.Color();

export class GeoBatch {
  constructor() {
    this.buckets = new Map();
    this.outlineGeos = [];
  }

  add(geo, color = 0xffffff, matrix = null, material = MAT.toon) {
    const g = cleanGeo(geo, matrix);
    const existingColors = g.attributes.color ? g.attributes.color.array : null;
    _tmpColor.set(color);
    const count = g.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = existingColors ? existingColors[i * 3] : 1;
      const gg = existingColors ? existingColors[i * 3 + 1] : 1;
      const b = existingColors ? existingColors[i * 3 + 2] : 1;
      colors[i * 3] = r * _tmpColor.r;
      colors[i * 3 + 1] = gg * _tmpColor.g;
      colors[i * 3 + 2] = b * _tmpColor.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    if (!this.buckets.has(material)) this.buckets.set(material, []);
    this.buckets.get(material).push(g);
    return this;
  }

  // 只保留 position + 平滑焊接法线，供反向壳描边使用
  outline(geo, matrix = null, thickness = 1.6) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const key of Object.keys(g.attributes)) {
      if (key !== 'position') g.deleteAttribute(key);
    }
    const nVerts = g.attributes.position.count;
    g.setIndex(Array.from({ length: nVerts }, (_, i) => i));
    g = mergeVertices(g, 1e-4);
    g.computeVertexNormals();
    g = g.toNonIndexed();
    if (matrix) g.applyMatrix4(matrix);
    const count = g.attributes.position.count;
    g.setAttribute('aThickness', new THREE.BufferAttribute(new Float32Array(count).fill(thickness), 1));
    this.outlineGeos.push(g);
    return this;
  }

  build(parent, { castShadow = true, receiveShadow = true, outline = false, frustumCulled = true } = {}) {
    const group = new THREE.Group();
    for (const [material, rawGeos] of this.buckets) {
      if (!rawGeos.length) continue;
      const geos = rawGeos.map((raw) => {
        let g = raw.index ? raw.toNonIndexed() : raw.clone();
        raw.dispose();
        if (!g.attributes.normal) g.computeVertexNormals();
        for (const key of Object.keys(g.attributes)) {
          if (key !== 'position' && key !== 'normal' && key !== 'uv' && key !== 'color') g.deleteAttribute(key);
        }
        const count = g.attributes.position.count;
        if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
        if (!g.attributes.color) g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(count * 3).fill(1), 3));
        g.clearGroups();
        return g;
      });
      const merged = mergeGeometries(geos, false);
      geos.forEach((g) => g.dispose());
      const mesh = new THREE.Mesh(merged, material);
      mesh.castShadow = castShadow && !material.userData.noCastShadow && !material.userData.noShadow;
      mesh.receiveShadow = receiveShadow;
      mesh.frustumCulled = frustumCulled;
      group.add(mesh);
    }
    this.buckets.clear();

    if (outline && this.outlineGeos.length) {
      const merged = mergeGeometries(this.outlineGeos, false);
      this.outlineGeos.forEach((g) => g.dispose());
      const shell = new THREE.Mesh(merged, outlineMaterial);
      shell.castShadow = false;
      shell.receiveShadow = false;
      shell.frustumCulled = frustumCulled;
      group.add(shell);
    } else {
      this.outlineGeos.forEach((g) => g.dispose());
      this.outlineGeos.length = 0;
    }

    if (parent) parent.add(group);
    return group;
  }
}

// ---------------------------------------------------------------------------
// 程序化 Canvas 纹理
// ---------------------------------------------------------------------------

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext('2d') };
}

function toTexture(c, repeat = false) {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  return tex;
}

const CALLIGRAPHY = '"Kaiti SC", "STKaiti", "KaiTi", "Songti SC", "STSong", serif';

function drawVerticalChars(ctx, text, cx, topY, step, fontSize, fill, stroke = null) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${fontSize}px ${CALLIGRAPHY}`;
  [...text].forEach((ch, i) => {
    const y = topY + i * step;
    if (stroke) {
      ctx.lineWidth = 3;
      ctx.strokeStyle = stroke;
      ctx.strokeText(ch, cx, y);
    }
    ctx.fillStyle = fill;
    ctx.fillText(ch, cx, y);
  });
}

export function createTextures() {
  // 竹匾底：同心圆篾编纹
  const weaveBottom = (() => {
    const { c, ctx } = makeCanvas(512, 512);
    ctx.fillStyle = '#dcb672';
    ctx.fillRect(0, 0, 512, 512);
    const cx = 256;
    for (let r = 4; r < 360; r += 5) {
      ctx.beginPath();
      ctx.arc(cx, cx, r, 0, Math.PI * 2);
      ctx.strokeStyle = r % 10 === 4 ? '#c99c52' : '#e8c887';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cx, r + 1.8, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(122, 82, 34, 0.28)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    for (let a = 0; a < 72; a++) {
      const ang = (a / 72) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * 8, cx + Math.sin(ang) * 8);
      ctx.lineTo(cx + Math.cos(ang) * 360, cx + Math.sin(ang) * 360);
      ctx.strokeStyle = 'rgba(126, 84, 36, 0.32)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    return toTexture(c);
  })();

  // 竹席 / 地面晒席：经纬编织纹
  const matWeave = (() => {
    const { c, ctx } = makeCanvas(256, 256);
    ctx.fillStyle = '#d8b36d';
    ctx.fillRect(0, 0, 256, 256);
    const step = 16;
    for (let y = 0; y < 256; y += step) {
      for (let x = 0; x < 256; x += step) {
        const over = ((x + y) / step) % 2 === 0;
        ctx.fillStyle = over ? '#e6c685' : '#cfa25b';
        ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
        ctx.fillStyle = 'rgba(110, 72, 28, 0.22)';
        if (over) ctx.fillRect(x + 1, y + step - 4, step - 2, 2);
        else ctx.fillRect(x + step - 4, y + 1, 2, step - 2);
      }
    }
    return toTexture(c, true);
  })();

  // 竹匾侧壁：细竹条竖纹
  const bambooSide = (() => {
    const { c, ctx } = makeCanvas(256, 64);
    ctx.fillStyle = '#d2a65e';
    ctx.fillRect(0, 0, 256, 64);
    for (let x = 0; x < 256; x += 8) {
      ctx.fillStyle = x % 16 === 0 ? '#e2bc77' : '#c3954c';
      ctx.fillRect(x, 0, 6, 64);
      ctx.fillStyle = 'rgba(98, 64, 24, 0.45)';
      ctx.fillRect(x + 6, 0, 2, 64);
    }
    ctx.fillStyle = '#8f622a';
    ctx.fillRect(0, 0, 256, 4);
    ctx.fillRect(0, 60, 256, 4);
    return toTexture(c, true);
  })();

  // 「丰」字木牌
  const fengSign = (() => {
    const { c, ctx } = makeCanvas(512, 512);
    ctx.fillStyle = '#d7ae72';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 70; i++) {
      const y = rng.range(0, 512);
      ctx.strokeStyle = `rgba(122, 76, 32, ${rng.range(0.06, 0.18)})`;
      ctx.lineWidth = rng.range(1, 4);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(160, y + rng.range(-10, 10), 340, y + rng.range(-10, 10), 512, y);
      ctx.stroke();
    }
    ctx.strokeStyle = '#6b3b1e';
    ctx.lineWidth = 22;
    ctx.strokeRect(18, 18, 476, 476);
    ctx.strokeStyle = '#c33522';
    ctx.lineWidth = 5;
    ctx.strokeRect(40, 40, 432, 432);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 310px ${CALLIGRAPHY}`;
    ctx.fillStyle = 'rgba(255, 232, 180, 0.55)';
    ctx.fillText('丰', 259, 268);
    ctx.fillStyle = '#c8281c';
    ctx.fillText('丰', 256, 262);

    // 四角小装饰
    ctx.fillStyle = '#8c5327';
    for (const [x, y] of [[66, 66], [446, 66], [66, 446], [446, 446]]) {
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    return toTexture(c);
  })();

  // 村名石碑（竖刻「金柿村」）
  const stele = (() => {
    const { c, ctx } = makeCanvas(512, 1024);
    ctx.fillStyle = '#b7b1a4';
    ctx.fillRect(0, 0, 512, 1024);
    for (let i = 0; i < 9000; i++) {
      const x = rng.range(0, 512);
      const y = rng.range(0, 1024);
      const shade = rng.chance(0.5) ? 'rgba(80,75,66,0.12)' : 'rgba(245,240,228,0.14)';
      ctx.fillStyle = shade;
      ctx.fillRect(x, y, rng.range(1, 4), rng.range(1, 4));
    }
    // 边框刻线
    ctx.strokeStyle = '#7b7569';
    ctx.lineWidth = 8;
    ctx.strokeRect(34, 34, 444, 956);
    ctx.strokeStyle = '#d6d1c5';
    ctx.lineWidth = 3;
    ctx.strokeRect(44, 44, 424, 936);

    // 碑额圆日纹
    ctx.beginPath();
    ctx.arc(256, 120, 36, 0, Math.PI * 2);
    ctx.fillStyle = '#8b8477';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(256, 120, 26, 0, Math.PI * 2);
    ctx.fillStyle = '#b7b1a4';
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 196px ${CALLIGRAPHY}`;
    ['金', '柿', '村'].forEach((ch, i) => {
      const y = 332 + i * 224;
      ctx.fillStyle = '#ece7dc';
      ctx.fillText(ch, 261, y + 6);
      ctx.fillStyle = '#25221c';
      ctx.fillText(ch, 256, y);
    });
    ctx.font = `400 28px ${CALLIGRAPHY}`;
    ctx.fillStyle = '#514c43';
    ctx.textAlign = 'center';
    ['岁', '岁', '丰', '登'].forEach((ch, i) => ctx.fillText(ch, 452, 300 + i * 38));
    return toTexture(c);
  })();

  const coupletCache = new Map();
  const getCouplet = (text) => {
    if (coupletCache.has(text)) return coupletCache.get(text);
    const { c, ctx } = makeCanvas(128, 640);
    ctx.fillStyle = '#c62b1f';
    ctx.fillRect(0, 0, 128, 640);
    for (let i = 0; i < 400; i++) {
      ctx.fillStyle = 'rgba(255,200,140,0.06)';
      ctx.fillRect(rng.range(0, 128), rng.range(0, 640), 2, rng.range(4, 20));
    }
    ctx.strokeStyle = '#e9b85b';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 112, 624);
    drawVerticalChars(ctx, text, 64, 98, 146, 96, '#f5d27a', '#5e1c12');
    const m = new THREE.MeshToonMaterial({ map: toTexture(c), gradientMap });
    coupletCache.set(text, m);
    return m;
  };

  const getBanner = (text) => {
    const key = `banner:${text}`;
    if (coupletCache.has(key)) return coupletCache.get(key);
    const { c, ctx } = makeCanvas(512, 128);
    ctx.fillStyle = '#c62b1f';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#e9b85b';
    ctx.lineWidth = 5;
    ctx.strokeRect(8, 8, 496, 112);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 84px ${CALLIGRAPHY}`;
    ctx.fillStyle = '#f7d37d';
    ctx.fillText(text, 256, 68);
    const m = new THREE.MeshToonMaterial({ map: toTexture(c), gradientMap });
    coupletCache.set(key, m);
    return m;
  };

  const trayBottomMat = new THREE.MeshToonMaterial({
    map: weaveBottom,
    vertexColors: true,
    gradientMap,
  });
  const bambooSideMat = new THREE.MeshToonMaterial({
    map: bambooSide,
    vertexColors: true,
    gradientMap,
    side: THREE.DoubleSide,
  });
  const matWeaveMat = new THREE.MeshToonMaterial({
    map: matWeave,
    vertexColors: true,
    gradientMap,
  });
  const fengSignMat = new THREE.MeshToonMaterial({ map: fengSign, gradientMap });
  const steleMat = new THREE.MeshToonMaterial({ map: stele, gradientMap });

  // 石碑纹理需要清晰正面对齐，使用单独 front 材质放在平面薄板上
  const steleFaceMat = new THREE.MeshToonMaterial({ map: stele, gradientMap });
  fengSignMat.userData.noShadow = false;

  return {
    trayBottomMat,
    bambooSideMat,
    matWeaveMat,
    fengSignMat,
    steleMat,
    steleFaceMat,
    getCouplet,
    getBanner,
  };
}
