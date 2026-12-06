/* Varão em 3D (página inicial). Cada peça é feita a partir do recorte da fotografia: a frente e as costas
   são "insufladas" a partir do contorno, por isso têm volume quando estão de lado. O cabide de arame
   fica dentro dos ombros e o gancho dá a volta ao varão.
   A disposição continua a ser a da lista em HTML (Rack.astro): o 3D só desenha por cima, na mesma posição,
   e a lista trata do deslizar, dos toques e do baloiçar. Se o WebGL falhar, fica a versão em CSS. */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, BufferGeometry, BufferAttribute, MeshLambertMaterial,
  MeshStandardMaterial, MeshBasicMaterial, PlaneGeometry, AmbientLight, DirectionalLight, CanvasTexture, Texture, DataTexture,
  LinearFilter,
  SRGBColorSpace, CatmullRomCurve3, TubeGeometry, CylinderGeometry, Vector3, DoubleSide,
} from 'three';

type Piece = {
  el: HTMLElement; src: string; w: number; h: number; hx: number; kind: string; s: number; t: number;
  side: number; pivot: Group; turn: Group; body?: Group; shadow?: Mesh; rot: number; vel: number; sc: number;
  img?: HTMLImageElement; built: number;
};

const RAIL_Y = 8.5; // centro do varão (px a contar do topo do palco)
const TOP = 44; // onde começa a peça (px)
const WIRE = 1.15;
const RAIL_R = 2.4;
const SIDE = 1.2; // ângulo das peças de lado (rad)

export function mountRack3d(root: HTMLElement, sway: (el: HTMLElement) => number): boolean {
  const stage = root.querySelector<HTMLElement>('.rk__stage')!;
  const track = root.querySelector<HTMLElement>('[data-rack-track]')!;
  const lis = [...root.querySelectorAll<HTMLElement>('[data-rack-item]')];
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch {
    return false;
  }
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  const cv = renderer.domElement;
  cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  cv.setAttribute('aria-hidden', 'true');
  stage.prepend(cv);

  const scene = new Scene();
  const cam = new PerspectiveCamera(26, 1, 10, 6000);
  scene.add(new AmbientLight(0xffffff, 1.55));
  const key = new DirectionalLight(0xffffff, 1.25);
  key.position.set(-0.45, 0.5, 1);
  scene.add(key);
  const fillL = new DirectionalLight(0xffffff, 0.75);
  fillL.position.set(-1, 0.15, 0.2);
  scene.add(fillL);
  const fillR = new DirectionalLight(0xffffff, 0.6);
  fillR.position.set(1, 0.1, 0.25);
  scene.add(fillR);

  const metal = new MeshStandardMaterial({ color: 0x8d8d8a, metalness: 0.55, roughness: 0.32 });
  const wire = new MeshStandardMaterial({ color: 0x3b3b3b, metalness: 0.5, roughness: 0.38 });
  const rail = new Mesh(new CylinderGeometry(RAIL_R, RAIL_R, 1, 20), metal);
  rail.rotation.z = Math.PI / 2;
  scene.add(rail);

  const pieces: Piece[] = lis.map((el) => {
    const d = el.dataset;
    const pivot = new Group();
    const turn = new Group();
    pivot.add(turn);
    scene.add(pivot);
    const side = 1; // todas viradas para o mesmo lado, paralelas como num varão de loja
    return {
      el, src: d.img!, w: +d.w!, h: +d.h!, hx: +d.hx!, kind: d.kind!, s: +d.s!, t: +d.t!,
      side, pivot, turn, rot: side * SIDE, vel: 0, sc: 1, built: 0,
    };
  });

  let W = 0, H = 0, G = 0, dirty = true;
  const size = () => {
    const r = stage.getBoundingClientRect();
    W = r.width; H = r.height;
    renderer.setSize(W, H, false);
    cam.aspect = W / H;
    /* 1 unidade = 1 px no plano do varão */
    cam.position.set(0, 0, H / 2 / Math.tan((cam.fov * Math.PI) / 360));
    cam.updateProjectionMatrix();
    rail.scale.y = W * 3;
    rail.position.set(0, H / 2 - RAIL_Y, 0);
    const g = parseFloat(getComputedStyle(root).getPropertyValue('--g')) || 210;
    if (g !== G) {
      G = g;
      pieces.forEach((p) => p.img && build(p));
    }
    dirty = true;
  };

  /* ---------- peça: volume a partir do recorte ---------- */
  function build(p: Piece) {
    const img = p.img!;
    if (p.body) { p.turn.remove(p.body); disposeTree(p.body); }
    if (p.shadow) { p.pivot.remove(p.shadow); disposeTree(p.shadow); }
    const gw = G * p.s, gh = (gw * p.h) / p.w;
    const cols = p.s < 0.9 ? 60 : 72;
    const rows = Math.round((cols * p.h) / p.w);
    const fw = cols * 2, fh = rows * 2;
    const c = document.createElement('canvas');
    c.width = fw; c.height = fh;
    const cx = c.getContext('2d', { willReadFrequently: true })!;
    cx.drawImage(img, 0, 0, fw, fh);
    const px = cx.getImageData(0, 0, fw, fh).data;
    const inside = new Uint8Array(fw * fh);
    for (let k = 0; k < fw * fh; k++) inside[k] = px[k * 4 + 3] > 110 ? 1 : 0;
    /* distância com sinal ao contorno: positiva dentro, negativa fora. A frente desce abaixo de zero fora
       da peça e as costas sobem, por isso as duas encontram-se exatamente no contorno (sem frestas) */
    const dist = chamfer(inside, fw, fh);
    const outside = new Uint8Array(fw * fh);
    for (let k = 0; k < fw * fh; k++) outside[k] = inside[k] ? 0 : 1;
    const dout = chamfer(outside, fw, fh, true);
    const cell = gw / fw;
    const T = p.t * gw, R = T * 1.7;
    const at = (x: number, y: number) => {
      const xi = Math.min(fw - 1, Math.max(0, Math.round(x))), yi = Math.min(fh - 1, Math.max(0, Math.round(y)));
      return yi * fw + xi;
    };
    const nv = (cols + 1) * (rows + 1);
    const dz = new Float32Array(nv);
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const k = at(i * 2, j * 2);
      const sd = inside[k] ? dist[k] - 0.5 : 0.5 - dout[k];
      /* borda arredondada em parábola: a curva espalha-se por várias linhas da malha (uma raiz quadrada
         punha a borda toda numa só, e de lado via-se a fotografia esticada e serrilhada) */
      const r = Math.max(-1, Math.min((sd * cell) / R, 1));
      dz[j * (cols + 1) + i] = r > 0 ? T * (2 * r - r * r) : 2 * T * r;
    }
    smooth(dz, cols + 1, rows + 1);
    const idx: number[] = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const a = inside[at(i * 2, j * 2)] | inside[at(i * 2 + 2, j * 2)] | inside[at(i * 2, j * 2 + 2)] | inside[at(i * 2 + 2, j * 2 + 2)] | inside[at(i * 2 + 1, j * 2 + 1)];
      if (!a) continue;
      const v0 = j * (cols + 1) + i, v1 = v0 + 1, v2 = v0 + cols + 1, v3 = v2 + 1;
      idx.push(v0, v2, v1, v1, v2, v3);
    }
    const surface = (sign: number) => {
      const pos = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
      for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
        const v = j * (cols + 1) + i, u = i / cols, w = j / rows;
        pos[v * 3] = (u - p.hx) * gw;
        pos[v * 3 + 1] = -w * gh;
        pos[v * 3 + 2] = sign * dz[v] * (dz[v] > 0 && sign < 0 ? 0.85 : 1);
        uv[v * 2] = u; uv[v * 2 + 1] = w;
      }
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(pos, 3));
      g.setAttribute('uv', new BufferAttribute(uv, 2));
      g.setIndex(sign > 0 ? idx : flip(idx));
      g.computeVertexNormals();
      return g;
    };
    /* frente e costas com a mesma textura: na borda as duas juntam-se sem mudar de cor */
    const front = fabric(img);
    const body = new Group();
    body.add(new Mesh(surface(1), new MeshLambertMaterial({ map: front, alphaTest: 0.5, side: DoubleSide })));
    body.add(new Mesh(surface(-1), new MeshLambertMaterial({ map: front, alphaTest: 0.5, side: DoubleSide })));
    body.add(hanger(p, inside, fw, fh, gw, gh));
    body.position.y = -(TOP - RAIL_Y);
    p.body = body;
    p.turn.add(body);

    /* sombra suave na parede, atrás da peça */
    const sh = new Mesh(new PlaneGeometry(gw * 1.1, gh * 1.1), new MeshBasicMaterial({ map: texture(shadowOf(img)), transparent: true, depthWrite: false, opacity: 0.55 }));
    sh.position.set((0.5 - p.hx) * gw + 6, -(TOP - RAIL_Y) - gh / 2 - 8, -70);
    p.shadow = sh;
    p.pivot.add(sh);
    p.built++;
    dirty = true;
  }

  /* cabide: gancho à volta do varão e, nas camisolas, os ombros escondidos dentro da peça */
  function hanger(p: Piece, inside: Uint8Array, fw: number, fh: number, gw: number, gh: number): Group {
    /* coordenadas do grupo: (0,0) é o topo da peça no ponto do gancho; o varão está em y = L */
    const g = new Group();
    const L = TOP - RAIL_Y;
    const r = 6.2;
    const yc = L + RAIL_R + WIRE - r; // o varão encosta no topo de dentro do gancho
    const pts: Vector3[] = [];
    for (let a = -0.6; a <= 4.2; a += 0.15) pts.push(new Vector3(r * Math.cos(a), yc + r * Math.sin(a), 0));
    let inset = 6;
    const tube = (v: Vector3[], rad: number, seg = 12) => g.add(new Mesh(new TubeGeometry(new CatmullRomCurve3(v, false, 'catmullrom', 0.2), seg, rad, 6), wire));
    if (p.kind === 'top') {
      /* linha dos ombros: a primeira linha em que a peça ocupa mais de metade da largura */
      let row = 0, l = 0, rr = 0;
      for (let y = 0; y < fh; y++) {
        let a = -1, b = -1;
        for (let x = 0; x < fw; x++) if (inside[y * fw + x]) { if (a < 0) a = x; b = x; }
        if (a >= 0 && b - a > fw * 0.55) { row = y; l = a; rr = b; break; }
      }
      const sy = (row / fh) * gh;
      const half = ((((rr - l) / fw) * gw) / 2) * 0.84;
      const mid = ((l + rr) / 2 / fw - p.hx) * gw;
      const top = -Math.max(sy - 0.08 * gh, 8), low = -(sy + 0.03 * gh);
      inset = -top;
      tube([new Vector3(0, top, 0), new Vector3(mid - half, low, 0)], WIRE * 1.3, 4);
      tube([new Vector3(0, top, 0), new Vector3(mid + half, low, 0)], WIRE * 1.3, 4);
      tube([new Vector3(mid - half, low, 0), new Vector3(mid + half, low, 0)], WIRE * 1.2, 4);
    }
    if (p.kind === 'bar') {
      const bw = gw * 0.5, by = 1.5;
      tube([new Vector3(-bw, by, 0), new Vector3(bw, by, 0)], WIRE * 1.3, 4);
      tube([new Vector3(-bw, by, 0), new Vector3(0, by + 14, 0)], WIRE, 4);
      tube([new Vector3(bw, by, 0), new Vector3(0, by + 14, 0)], WIRE, 4);
      inset = -(by + 14);
    }
    /* gancho e haste até dentro da peça (ou até ao cabide de barra) */
    tube([...pts, new Vector3(0, yc - r - 4, 0), new Vector3(0, -inset, 0)], WIRE, 120);
    return g;
  }

  /* ---------- imagens ---------- */
  const io = new IntersectionObserver((es) => {
    for (const e of es) {
      if (!e.isIntersecting) continue;
      io.unobserve(e.target);
      const p = pieces.find((x) => x.el === e.target);
      if (!p || p.img) continue;
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => { p.img = img; if (G) build(p); };
      img.src = p.src;
    }
  }, { root: track, rootMargin: '0px 900px' });
  pieces.forEach((p) => io.observe(p.el));

  /* ---------- animação ---------- */
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lastLeft = -1, visible = false, raf = 0;
  const frame = () => {
    raf = 0;
    if (!visible) return;
    const left = track.scrollLeft;
    if (left !== lastLeft) { lastLeft = left; dirty = true; }
    for (const p of pieces) {
      const on = p.el.classList.contains('is-on');
      const target = on ? 0 : p.side * SIDE;
      if (still) { p.rot = target; p.vel = 0; } else {
        p.vel = (p.vel + (target - p.rot) * 0.07) * 0.8;
        p.rot += p.vel;
      }
      const sc = on ? 1.04 : 1;
      p.sc += (sc - p.sc) * 0.15;
      if (Math.abs(p.vel) > 1e-4 || Math.abs(p.sc - sc) > 1e-4) dirty = true;
      const a = sway(p.el);
      if (a) dirty = true;
      const gw = G * p.s;
      const x = p.el.offsetLeft + p.el.offsetWidth / 2 - left + (p.hx - 0.5) * gw;
      p.pivot.position.set(x - W / 2, H / 2 - RAIL_Y, 0);
      p.pivot.rotation.z = (-a * Math.PI) / 180;
      p.turn.rotation.y = p.rot + a * 0.012;
      p.turn.scale.setScalar(p.sc);
      if (p.shadow) {
        p.shadow.scale.x = 0.25 + 0.75 * Math.abs(Math.cos(p.rot));
        p.shadow.visible = x > -gw && x < W + gw;
      }
      p.pivot.visible = x > -gw && x < W + gw;
    }
    if (dirty) { renderer.render(scene, cam); dirty = false; }
    raf = requestAnimationFrame(frame);
  };
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !raf) raf = requestAnimationFrame(frame);
  }, { rootMargin: '200px 0px' }).observe(stage);
  new ResizeObserver(size).observe(stage);
  size();
  root.classList.add('is-3d');
  return true;
}

/* distância (em células) de cada ponto de dentro até ao contorno */
function chamfer(inside: Uint8Array, w: number, h: number, openEdges = false): Float32Array {
  const d = new Float32Array(w * h);
  const BIG = 1e6;
  for (let k = 0; k < w * h; k++) d[k] = inside[k] ? BIG : 0;
  const edge = openEdges ? BIG : 0; // fora da imagem conta como fora da peça
  const get = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? edge : d[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = y * w + x;
    if (!d[k]) continue;
    d[k] = Math.min(d[k], get(x - 1, y) + 1, get(x, y - 1) + 1, get(x - 1, y - 1) + 1.414, get(x + 1, y - 1) + 1.414);
  }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const k = y * w + x;
    if (!d[k]) continue;
    d[k] = Math.min(d[k], get(x + 1, y) + 1, get(x, y + 1) + 1, get(x + 1, y + 1) + 1.414, get(x - 1, y + 1) + 1.414);
  }
  return d;
}

function smooth(a: Float32Array, w: number, h: number) {
  const b = a.slice();
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const k = y * w + x;
    a[k] = (b[k] * 4 + b[k - 1] + b[k + 1] + b[k - w] + b[k + w]) / 8;
  }
}

const flip = (idx: number[]) => {
  const o = idx.slice();
  for (let i = 0; i < o.length; i += 3) [o[i + 1], o[i + 2]] = [o[i + 2], o[i + 1]];
  return o;
};

function texture(src: HTMLImageElement | HTMLCanvasElement): Texture {
  const t = src instanceof HTMLCanvasElement ? new CanvasTexture(src) : new Texture(src);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/* textura da peça. Fora do recorte a cor passa a ser a da peça (só muda a cor, o recorte fica igual),
   para o filtro da textura não trazer o branco de fora para o contorno. */
function fabric(img: HTMLImageElement): Texture {
  const w = img.naturalWidth, h = img.naturalHeight;
  const ctx = (cw: number, ch: number) => {
    const c = document.createElement('canvas');
    c.width = cw; c.height = ch;
    return c.getContext('2d', { willReadFrequently: true })!;
  };
  const full = ctx(w, h);
  full.drawImage(img, 0, 0);
  const src = full.getImageData(0, 0, w, h).data;
  const sw = Math.ceil(w / 14), sh = Math.ceil(h / 14);
  const small = ctx(sw, sh);
  small.drawImage(img, 0, 0, sw, sh);
  const sd = small.getImageData(0, 0, sw, sh);
  const d = sd.data;
  const ok = new Uint8Array(sw * sh);
  for (let k = 0; k < sw * sh; k++) ok[k] = d[k * 4 + 3] > 235 ? 1 : 0; // só o miolo: o contorno das fotos tem branco misturado
  for (let pass = 0, left = 1; left && pass < sw + sh; pass++) {
    left = 0;
    const was = ok.slice();
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
      const k = y * sw + x;
      if (was[k]) continue;
      let r = 0, g = 0, b = 0, n = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = x + dx, Y = y + dy;
        if (X < 0 || Y < 0 || X >= sw || Y >= sh || !was[Y * sw + X]) continue;
        const q = (Y * sw + X) * 4;
        r += d[q]; g += d[q + 1]; b += d[q + 2]; n++;
      }
      if (!n) { left = 1; continue; }
      d[k * 4] = r / n; d[k * 4 + 1] = g / n; d[k * 4 + 2] = b / n;
      ok[k] = 1;
    }
  }
  for (let k = 0; k < sw * sh; k++) d[k * 4 + 3] = 255;
  small.putImageData(sd, 0, 0);
  const big = ctx(w, h);
  big.imageSmoothingQuality = 'high';
  big.drawImage(small.canvas, 0, 0, w, h);
  const field = big.getImageData(0, 0, w, h).data;
  const fr = new Uint8Array(w * h * 4);
  for (let k = 0; k < w * h * 4; k += 4) {
    const a = src[k + 3];
    const solid = a >= 96; // tudo o que se vê (o recorte corta a 50%) fica com a cor da foto
    fr[k] = solid ? src[k] : field[k]; fr[k + 1] = solid ? src[k + 1] : field[k + 1]; fr[k + 2] = solid ? src[k + 2] : field[k + 2];
    fr[k + 3] = a;
  }
  const tex = (data: Uint8Array) => {
    const t = new DataTexture(data, w, h);
    t.colorSpace = SRGBColorSpace;
    t.magFilter = LinearFilter;
    /* sem mipmaps: nas peças de lado o contorno desfocado das mipmaps abria buracos no recorte */
    t.minFilter = LinearFilter;
    t.generateMipmaps = false;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  };
  return tex(fr);
}

function shadowOf(img: HTMLImageElement): HTMLCanvasElement {
  const S = 64;
  const w = img.naturalWidth, h = img.naturalHeight;
  const sm = document.createElement('canvas');
  sm.width = Math.round(S * 0.8); sm.height = Math.round((S * 0.8 * h) / w);
  const sx = sm.getContext('2d')!;
  sx.drawImage(img, 0, 0, sm.width, sm.height);
  sx.globalCompositeOperation = 'source-in';
  sx.fillStyle = 'rgba(0,0,0,.35)';
  sx.fillRect(0, 0, sm.width, sm.height);
  const c = document.createElement('canvas');
  c.width = S; c.height = Math.round((S * h) / w);
  const x = c.getContext('2d')!;
  x.filter = 'blur(4px)';
  x.drawImage(sm, (S - sm.width) / 2, (c.height - sm.height) / 2);
  return c;
}

function disposeTree(o: { traverse: (f: (x: unknown) => void) => void }) {
  o.traverse((x) => {
    const m = x as Mesh;
    if (!m.isMesh) return;
    m.geometry.dispose();
    const mat = m.material as MeshLambertMaterial;
    mat.map?.dispose();
    mat.dispose();
  });
}

