/* Uma peça em 3D a partir do recorte da fotografia: a frente e as costas são "insufladas" a partir do
   contorno, por isso têm volume quando estão de lado. Usado no varão da página inicial (rack3d.ts) e no
   cabide da página de produto (stage3d.ts).
   As costas podem ter outra imagem (as hoodies e t-shirts têm as costas lisas, sem bordado). */
import {
  Group, Mesh, BufferGeometry, BufferAttribute, MeshLambertMaterial, MeshBasicMaterial, PlaneGeometry,
  CanvasTexture, Texture, DataTexture, LinearFilter, SRGBColorSpace, CatmullRomCurve3, TubeGeometry, Vector3,
  DoubleSide, Material,
} from 'three';

/* o que a simulação do pano (cloth.ts) precisa de saber da peça */
export type PieceSim = {
  geoms: BufferGeometry[]; gz: number[]; inside: Uint8Array; fw: number; fh: number; gw: number; gh: number; hx: number;
  kind: string; s: number; shoulder: number; mid: number; half: number;
  /* camisolas: o tronco fica entre tl e tr (fração da largura); fora disso são as mangas, que abaixo
     da axila (armpit, fração da altura) já não estão cosidas ao tronco. gz: zona de cada malha
     (-1 = toda a peça; 0 = tronco e tudo acima da axila; 1 e 2 = mangas abaixo da axila) */
  tl: number; tr: number; armpit: number;
};
/** zona de um ponto da peça: 0 tronco (ou peça inteira), 1 manga esquerda, 2 manga direita */
export const zoneOf = (sim: Pick<PieceSim, 'kind' | 'tl' | 'tr'>, u: number) =>
  sim.kind !== 'top' ? 0 : u < sim.tl ? 1 : u > sim.tr ? 2 : 0;
export type PieceMeta = { w: number; h: number; hx: number; kind: string; s: number; t: number };
export const WIRE = 1.15;

/* corpo da peça com o cabide. Coordenadas: (0,0) é o topo da peça no ponto do gancho; o varão fica em
   y = rail (acima), com o raio railR. cols = resolução da malha (mais colunas para peças grandes no ecrã). */
export function buildPiece(img: HTMLImageElement, back: HTMLImageElement | null, p: PieceMeta, gw: number,
  wire: Material, rail: number, railR: number, cols = p.s < 0.9 ? 60 : 72, withHanger = true): { body: Group; shadow: Mesh; sim: PieceSim } {
  const gh = (gw * p.h) / p.w;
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
  /* a flutuar (sem cabide) a peça ganha o volume de quem a veste: o tronco fica com a fundura de um corpo
     e as mangas com a de um braço, e de lado já não parece um cartão */
  const deep = withHanger ? 1 : p.kind === 'top' ? 1.8 : 1.3;
  const T = p.t * gw * deep, R = T * (withHanger ? 1.7 : 1.2);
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
    /* com volume, a borda é mais redonda (meio caminho entre a parábola e um círculo) */
    const round = deep > 1 ? 0.5 * (2 * r - r * r) + 0.5 * Math.sqrt(Math.max(0, 1 - (1 - r) * (1 - r))) : 2 * r - r * r;
    dz[j * (cols + 1) + i] = r > 0 ? T * round : 2 * T * r;
  }
  smooth(dz, cols + 1, rows + 1);
  if (deep > 1) { smooth(dz, cols + 1, rows + 1); smooth(dz, cols + 1, rows + 1); }
  /* linha dos ombros (nas camisolas): é aí que o pano fica preso quando a peça flutua */
  let shoulder = 0, mid = 0.5, half = 0.5;
  if (p.kind === 'top') {
    for (let y = 0; y < fh; y++) {
      let a = -1, b = -1;
      for (let x = 0; x < fw; x++) if (inside[y * fw + x]) { if (a < 0) a = x; b = x; }
      if (a >= 0 && b - a > fw * 0.55) { shoulder = y / fh; mid = (a + b) / 2 / fw; half = (b - a) / 2 / fw; break; }
    }
  }
  /* bordas do tronco: nas linhas de baixo em que as mangas já estão separadas (três pedaços) fica o do
     meio; nas t-shirts, as linhas abaixo das mangas curtas (um só pedaço, mais estreito que os ombros) */
  let tl = mid - half * 0.62, tr = mid + half * 0.62, armpit = shoulder + 0.14;
  if (p.kind === 'top') {
    const L: number[] = [], Rr: number[] = [];
    let three = 0;
    for (let y = Math.floor(fh * 0.5); y < Math.floor(fh * 0.97); y++) {
      const segs: [number, number][] = [];
      for (let x = 0; x < fw; x++) {
        if (!inside[y * fw + x]) continue;
        const s0 = x;
        while (x < fw && inside[y * fw + x]) x++;
        if (x - s0 > 2) segs.push([s0, x]);
      }
      if (segs.length === 3) { L.push(segs[1][0]); Rr.push(segs[1][1]); three++; }
      else if (segs.length === 1 && segs[0][1] - segs[0][0] < half * 2 * fw * 0.85) { L.push(segs[0][0]); Rr.push(segs[0][1]); }
    }
    if (L.length > 4) {
      const med = (v: number[]) => v.slice().sort((x, y) => x - y)[v.length >> 1];
      tl = (med(L) + 1) / fw; tr = (med(Rr) - 1) / fw;
      armpit = shoulder + (three > 4 ? 0.13 : 0.07); // mangas compridas pendem ao lado do tronco; as curtas, logo abaixo do ombro
    }
  }
  const zone = (i: number) => (p.kind !== 'top' ? 0 : i / cols < tl ? 1 : i / cols > tr ? 2 : 0);
  /* com volume, abaixo da axila a frente e as costas fecham-se junto ao corte, para a manga e o tronco
     serem cada um uma peça fechada (de lado não se vê através deles) */
  if (deep > 1 && p.kind === 'top') {
    for (let j = 0; j <= rows; j++) {
      const b = Math.max(0, Math.min(1, (j / rows - armpit + 0.04) / 0.06));
      if (!b) continue;
      for (let i = 0; i <= cols; i++) {
        const v = j * (cols + 1) + i;
        if (dz[v] <= 0) continue;
        const f = Math.min(1, (Math.min(Math.abs(i / cols - tl), Math.abs(i / cols - tr)) * gw) / R);
        const cap = T * Math.sqrt(Math.max(0, 1 - (1 - f) * (1 - f)));
        if (dz[v] > cap) dz[v] -= b * (dz[v] - cap);
      }
    }
  }
  /* a flutuar, as camisolas têm três malhas abaixo da axila: o tronco e cada manga. Cada uma entra
     um pouco no tronco (como uma costura), para não abrir uma fresta quando a manga balança; o tronco não
     entra na manga, senão via-se uma tira de manga presa ao corpo */
  const split = !withHanger && p.kind === 'top';
  const OV = 0;
  const lists: number[][] = split ? [[], [], []] : [[]];
  const zoneAt = (i: number) => zone(Math.max(0, Math.min(cols - 1, i)));
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = inside[at(i * 2, j * 2)] | inside[at(i * 2 + 2, j * 2)] | inside[at(i * 2, j * 2 + 2)] | inside[at(i * 2 + 2, j * 2 + 2)] | inside[at(i * 2 + 1, j * 2 + 1)];
    if (!a) continue;
    const v0 = j * (cols + 1) + i, v1 = v0 + 1, v2 = v0 + cols + 1, v3 = v2 + 1;
    const quad = [v0, v2, v1, v1, v2, v3];
    if (!split || (j + 1) / rows <= armpit) { lists[0].push(...quad); continue; }
    if (zoneAt(i) === 0 || zoneAt(i + 1) === 0) lists[0].push(...quad);
    for (let z = 1; z < 3; z++) {
      let near = false;
      for (let o = -OV; o <= OV + 1 && !near; o++) near = zoneAt(i + o) === z;
      if (near) lists[z].push(...quad);
    }
  }
  const surface = (sign: number, idx: number[]) => {
    /* só os vértices usados por esta malha */
    const map = new Int32Array(nv).fill(-1);
    let m = 0;
    for (const v of idx) if (map[v] < 0) map[v] = m++;
    const pos = new Float32Array(m * 3), uv = new Float32Array(m * 2);
    for (let v = 0; v < nv; v++) {
      const o = map[v];
      if (o < 0) continue;
      const u = (v % (cols + 1)) / cols, w = Math.floor(v / (cols + 1)) / rows;
      pos[o * 3] = (u - p.hx) * gw;
      pos[o * 3 + 1] = -w * gh;
      pos[o * 3 + 2] = sign * dz[v] * (dz[v] > 0 && sign < 0 ? 0.85 : 1);
      uv[o * 2] = u; uv[o * 2 + 1] = w;
    }
    const local = idx.map((v) => map[v]);
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('uv', new BufferAttribute(uv, 2));
    g.setIndex(sign > 0 ? local : flip(local));
    g.computeVertexNormals();
    return g;
  };
  /* sem imagem das costas, a frente serve para os dois lados: na borda juntam-se sem mudar de cor */
  const front = fabric(img);
  const backTex = back ? fabric(back) : front;
  const matF = new MeshLambertMaterial({ map: front, alphaTest: 0.5, side: DoubleSide });
  const matB = new MeshLambertMaterial({ map: backTex, alphaTest: 0.5, side: DoubleSide });
  const body = new Group();
  const geoms: BufferGeometry[] = [], gz: number[] = [];
  lists.forEach((idx, z) => {
    if (!idx.length) return;
    const gF = surface(1, idx), gB = surface(-1, idx);
    body.add(new Mesh(gF, matF), new Mesh(gB, matB));
    geoms.push(gF, gB); gz.push(split ? z : -1, split ? z : -1);
  });
  if (withHanger) body.add(hanger(p, inside, fw, fh, gw, gh, wire, rail, railR));

  /* sombra suave na parede, atrás da peça */
  const shadow = new Mesh(new PlaneGeometry(gw * 1.1, gh * 1.1), new MeshBasicMaterial({ map: texture(shadowOf(img)), transparent: true, depthWrite: false, opacity: 0.55 }));
  shadow.position.set((0.5 - p.hx) * gw + 6, -gh / 2 - 8, -70);
  return { body, shadow, sim: { geoms, gz, inside, fw, fh, gw, gh, hx: p.hx, kind: p.kind, s: p.s, shoulder, mid, half, tl, tr, armpit } };
}

/* cabide: gancho à volta do varão e, nas camisolas, os ombros escondidos dentro da peça */
function hanger(p: PieceMeta, inside: Uint8Array, fw: number, fh: number, gw: number, gh: number, wire: Material, L: number, railR: number): Group {
  const g = new Group();
  const r = 6.2 * Math.max(1, gw / 240);
  const wr = WIRE * Math.max(1, gw / 320);
  const yc = L + railR + wr - r; // o varão encosta no topo de dentro do gancho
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
    tube([new Vector3(0, top, 0), new Vector3(mid - half, low, 0)], wr * 1.3, 4);
    tube([new Vector3(0, top, 0), new Vector3(mid + half, low, 0)], wr * 1.3, 4);
    tube([new Vector3(mid - half, low, 0), new Vector3(mid + half, low, 0)], wr * 1.2, 4);
  }
  if (p.kind === 'bar') {
    const bw = gw * 0.5, by = 1.5;
    tube([new Vector3(-bw, by, 0), new Vector3(bw, by, 0)], wr * 1.3, 4);
    tube([new Vector3(-bw, by, 0), new Vector3(0, by + 14, 0)], wr, 4);
    tube([new Vector3(bw, by, 0), new Vector3(0, by + 14, 0)], wr, 4);
    inset = -(by + 14);
  }
  /* gancho e haste até dentro da peça (ou até ao cabide de barra) */
  tube([...pts, new Vector3(0, yc - r - 4, 0), new Vector3(0, -inset, 0)], wr, 120);
  return g;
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

export function texture(src: HTMLImageElement | HTMLCanvasElement): Texture {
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

export function disposeTree(o: { traverse: (f: (x: unknown) => void) => void }) {
  o.traverse((x) => {
    const m = x as Mesh;
    if (!m.isMesh) return;
    m.geometry.dispose();
    const mat = m.material as MeshLambertMaterial;
    mat.map?.dispose();
    mat.dispose();
  });
}

