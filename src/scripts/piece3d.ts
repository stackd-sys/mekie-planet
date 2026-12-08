/* Uma peça em 3D a partir do recorte da fotografia: a frente e as costas são "insufladas" a partir do
   contorno, por isso têm volume quando estão de lado. Usado no varão da página inicial (rack3d.ts) e no
   cabide da página de produto (stage3d.ts).
   As costas podem ter outra imagem (as hoodies e t-shirts têm as costas lisas, sem bordado). */
import {
  Group, Mesh, BufferGeometry, BufferAttribute, MeshLambertMaterial, MeshBasicMaterial, PlaneGeometry,
  CanvasTexture, Texture, DataTexture, LinearFilter, SRGBColorSpace, CatmullRomCurve3, TubeGeometry, Vector3,
  DoubleSide, Material,
} from 'three';

/* uniforms do pano: lag = quanto as partes soltas ficam para trás ao rodar (rad), flare = quanto abrem */
export type Cloth = { lag: { value: number }; flare: { value: number } };
export type PieceMeta = { w: number; h: number; hx: number; kind: string; s: number; t: number };
export const WIRE = 1.15;

/* corpo da peça com o cabide. Coordenadas: (0,0) é o topo da peça no ponto do gancho; o varão fica em
   y = rail (acima), com o raio railR. cols = resolução da malha (mais colunas para peças grandes no ecrã). */
export function buildPiece(img: HTMLImageElement, back: HTMLImageElement | null, p: PieceMeta, gw: number,
  wire: Material, rail: number, railR: number, cols = p.s < 0.9 ? 60 : 72): { body: Group; shadow: Mesh; cloth: Cloth } {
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
  /* quanto cada ponto da peça se deixa levar quando ela roda (0 = preso ao cabide, 1 = solto):
     nas camisolas as mangas e a bainha, nas outras peças a parte de baixo */
  const flex = new Float32Array(nv);
  let shoulder = 0, mid = 0.5, half = 0.5;
  if (p.kind === 'top') {
    for (let y = 0; y < fh; y++) {
      let a = -1, b = -1;
      for (let x = 0; x < fw; x++) if (inside[y * fw + x]) { if (a < 0) a = x; b = x; }
      if (a >= 0 && b - a > fw * 0.55) { shoulder = y / fh; mid = (a + b) / 2 / fw; half = (b - a) / 2 / fw; break; }
    }
  }
  const ss = (e0: number, e1: number, x: number) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const u = i / cols, w = j / rows, v = j * (cols + 1) + i;
    if (p.kind === 'top') {
      const out = Math.abs(u - mid) / half; // 0 no meio, 1 na ponta do ombro
      const sleeve = ss(0.5, 0.82, out) * ss(shoulder, shoulder + 0.25, w);
      flex[v] = Math.max(sleeve, 0.22 * ss(0.4, 1, w));
    } else flex[v] = 0.45 * ss(0.25, 1, w) * (p.s < 0.5 ? 0.5 : 1);
  }
  const cloth: Cloth = { lag: { value: 0 }, flare: { value: 0 } };
  const soft = (mat: MeshLambertMaterial) => {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uLag = cloth.lag;
      sh.uniforms.uFlare = cloth.flare;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float flex;\nuniform float uLag;\nuniform float uFlare;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float ang = -uLag * flex;
          float cs = cos(ang), sn = sin(ang);
          transformed.xz = vec2(cs * transformed.x - sn * transformed.z, sn * transformed.x + cs * transformed.z);
          transformed.x *= 1.0 + uFlare * flex;
          transformed.y += uFlare * flex * flex * abs(transformed.x) * 0.25;`);
    };
    return mat;
  };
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
    g.setAttribute('flex', new BufferAttribute(flex, 1));
    g.setIndex(sign > 0 ? idx : flip(idx));
    g.computeVertexNormals();
    return g;
  };
  /* sem imagem das costas, a frente serve para os dois lados: na borda juntam-se sem mudar de cor */
  const front = fabric(img);
  const backTex = back ? fabric(back) : front;
  const body = new Group();
  body.add(new Mesh(surface(1), soft(new MeshLambertMaterial({ map: front, alphaTest: 0.5, side: DoubleSide }))));
  body.add(new Mesh(surface(-1), soft(new MeshLambertMaterial({ map: backTex, alphaTest: 0.5, side: DoubleSide }))));
  body.add(hanger(p, inside, fw, fh, gw, gh, wire, rail, railR));

  /* sombra suave na parede, atrás da peça */
  const shadow = new Mesh(new PlaneGeometry(gw * 1.1, gh * 1.1), new MeshBasicMaterial({ map: texture(shadowOf(img)), transparent: true, depthWrite: false, opacity: 0.55 }));
  shadow.position.set((0.5 - p.hx) * gw + 6, -gh / 2 - 8, -70);
  return { body, shadow, cloth };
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

