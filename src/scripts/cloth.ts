/* Pano da peça em 3D: uma rede de pontos com peso (Verlet), ligados aos vizinhos por "fios" de
   comprimento fixo. Os pontos dos ombros (ou do topo, nas malas e scrunchies) acompanham a rotação;
   os outros vão atrás, com inércia e gravidade. Por isso, quando a peça roda, as mangas ficam para trás
   e abrem; quando para, ainda abanam e voltam ao sítio. Uma brisa leve mantém o pano vivo.
   A malha da peça (frente e costas) deforma-se seguindo a rede, ponto a ponto. */
import type { PieceSim } from './piece3d';

export class Cloth {
  private nx: number; private ny: number;
  private rest: Float32Array; // posição de repouso de cada ponto (x, y, 0)
  private pos: Float32Array; private prev: Float32Array;
  private pin: Uint8Array; private on: Uint8Array;
  private links: Int32Array; private len: Float32Array; private stiff: Float32Array;
  private shape: Float32Array; private g: number; private wind: number;
  private vRest: Float32Array[]; // posições de repouso das malhas
  private vIdx: Int32Array; private vW: Float32Array; // 4 pontos da rede e pesos, por vértice
  private t = 0;
  private last: number | null = null;
  private d: Float32Array; // deslocamento de cada ponto em relação à peça rígida

  constructor(private sim: PieceSim, calm = false) {
    const { gw, gh, hx, kind, inside, fw, fh, shoulder, mid, half } = sim;
    const nx = kind === 'top' ? 21 : 15;
    const ny = Math.max(8, Math.round((nx * gh) / gw));
    this.nx = nx; this.ny = ny;
    const n = nx * ny;
    this.rest = new Float32Array(n * 3);
    this.pin = new Uint8Array(n);
    this.on = new Uint8Array(n);
    const rx = Math.ceil(fw / (nx - 1)), ry = Math.ceil(fh / (ny - 1));
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, u = i / (nx - 1), w = j / (ny - 1);
      this.rest[k * 3] = (u - hx) * gw;
      this.rest[k * 3 + 1] = -w * gh;
      /* ponto ativo se houver pano à volta (um pouco além do contorno, para a borda acompanhar) */
      const cx = Math.round(u * (fw - 1)), cy = Math.round(w * (fh - 1));
      let any = 0;
      for (let y = Math.max(0, cy - ry); y <= Math.min(fh - 1, cy + ry) && !any; y++)
        for (let x = Math.max(0, cx - rx); x <= Math.min(fw - 1, cx + rx); x++) if (inside[y * fw + x]) { any = 1; break; }
      this.on[k] = any;
      if (!any) { this.pin[k] = 1; continue; }
      if (kind === 'top') this.pin[k] = w <= shoulder + 0.05 && Math.abs(u - mid) <= half * 0.72 ? 1 : 0;
      else this.pin[k] = w <= (kind === 'hook' && sim.s < 0.5 ? 0.2 : 0.09) ? 1 : 0;
    }
    /* nas camisolas as mangas só se prendem ao corpo nos ombros: abaixo da cava andam sozinhas */
    const sleeve = (i: number) => Math.abs(i / (nx - 1) - mid) > half * 0.62;
    const cut = (a: number, b: number) => {
      if (kind !== 'top') return false;
      const ia = a % nx, ib = b % nx, ja = Math.floor(a / nx), jb = Math.floor(b / nx);
      const below = Math.max(ja, jb) / (ny - 1) > shoulder + 0.12;
      return below && sleeve(ia) !== sleeve(ib);
    };
    const L: number[] = [], S: number[] = [];
    const link = (a: number, b: number, s: number) => {
      if (!this.on[a] || !this.on[b] || (this.pin[a] && this.pin[b]) || cut(a, b)) return;
      L.push(a, b); S.push(s);
    };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      if (i + 1 < nx) link(k, k + 1, 1);
      if (j + 1 < ny) link(k, k + nx, 1);
      if (i + 1 < nx && j + 1 < ny) { link(k, k + nx + 1, 0.7); link(k + 1, k + nx, 0.7); }
      /* dobrar custa um pouco: ligações a dois pontos de distância, mais fracas */
      if (i + 2 < nx) link(k, k + 2, 0.35);
      if (j + 2 < ny) link(k, k + 2 * nx, 0.35);
    }
    this.links = Int32Array.from(L);
    this.stiff = Float32Array.from(S);
    this.len = new Float32Array(S.length);
    for (let l = 0; l < S.length; l++) {
      const a = L[l * 2] * 3, b = L[l * 2 + 1] * 3;
      this.len[l] = Math.hypot(this.rest[a] - this.rest[b], this.rest[a + 1] - this.rest[b + 1]);
    }
    this.pos = this.rest.slice();
    this.prev = this.rest.slice();
    this.d = new Float32Array(n * 3);
    /* quanto cada ponto puxa para a forma da peça: o corpo das camisolas acompanha os ombros e as mangas
       ficam soltas; o crochet é mais firme do que o algodão */
    this.shape = new Float32Array(n);
    for (let k = 0; k < n; k++) {
      const i = k % nx, w = Math.floor(k / nx) / (ny - 1);
      if (kind === 'top') this.shape[k] = sleeve(i) && w > shoulder + 0.06 ? 0.012 : 0.07 - 0.03 * w;
      else this.shape[k] = kind === 'bar' ? 0.03 : sim.s < 0.5 ? 0.1 : 0.05;
    }
    this.g = gh * 0.0022;
    this.wind = calm ? 0 : gh * (kind === 'top' ? 0.00016 : 0.00007);

    /* cada vértice das malhas segue os 4 pontos da rede à volta (interpolação bilinear) */
    this.vRest = sim.geoms.map((g) => (g.getAttribute('position').array as Float32Array).slice());
    const uv = sim.geoms[0].getAttribute('uv').array as Float32Array;
    const nv = uv.length / 2;
    this.vIdx = new Int32Array(nv * 4);
    this.vW = new Float32Array(nv * 4);
    for (let v = 0; v < nv; v++) {
      const fx = Math.min(uv[v * 2] * (nx - 1), nx - 1.0001), fy = Math.min(uv[v * 2 + 1] * (ny - 1), ny - 1.0001);
      const i = Math.floor(fx), j = Math.floor(fy), ax = fx - i, ay = fy - j;
      const k = j * nx + i;
      this.vIdx.set([k, k + 1, k + nx, k + nx + 1], v * 4);
      this.vW.set([(1 - ax) * (1 - ay), ax * (1 - ay), (1 - ax) * ay, ax * ay], v * 4);
    }
  }

  /** avança um passo (1/60 s) com a peça rodada `rot` rad à volta do eixo vertical. A rotação é
      repartida pelos subpassos, para os ombros não saltarem de uma vez e o pano não ganhar energia a mais. */
  step(rot: number) {
    const { pos, prev, rest, pin } = this;
    const from = this.last ?? rot;
    this.last = rot;
    const n = this.nx * this.ny;
    this.t += 1 / 60;
    const sub = 4;
    const vmax = this.sim.gh * 0.02;
    for (let it = 0; it < sub; it++) {
      const r = from + ((rot - from) * (it + 1)) / sub;
      const c = Math.cos(r), s = Math.sin(r);
      for (let k = 0; k < n; k++) {
        const o = k * 3;
        const x0 = rest[o], y0 = rest[o + 1];
        const tx = c * x0, ty = y0, tz = -s * x0; // onde estaria o ponto se a peça fosse rígida
        if (pin[k]) { pos[o] = prev[o] = tx; pos[o + 1] = prev[o + 1] = ty; pos[o + 2] = prev[o + 2] = tz; continue; }
        const w = -y0 / this.sim.gh;
        let vx = (pos[o] - prev[o]) * 0.985, vy = (pos[o + 1] - prev[o + 1]) * 0.985, vz = (pos[o + 2] - prev[o + 2]) * 0.985;
        const sp = Math.hypot(vx, vy, vz);
        if (sp > vmax) { const f = vmax / sp; vx *= f; vy *= f; vz *= f; }
        prev[o] = pos[o]; prev[o + 1] = pos[o + 1]; prev[o + 2] = pos[o + 2];
        /* brisa: ondas lentas que atravessam a peça, mais fortes em baixo */
        const br = (this.wind * w * (Math.sin(this.t * 1.1 + x0 * 0.02 + w * 2.2) + 0.5 * Math.sin(this.t * 2.3 - x0 * 0.035))) / sub;
        const sh = this.shape[k] / sub;
        pos[o] += vx + (tx - pos[o]) * sh + br * s;
        pos[o + 1] += vy - this.g / (sub * sub) + (ty - pos[o + 1]) * sh;
        pos[o + 2] += vz + (tz - pos[o + 2]) * sh + br * c;
      }
      /* fios: cada par volta ao comprimento certo */
      const { links, len, stiff } = this;
      for (let pass = 0; pass < 4; pass++) {
        for (let l = 0; l < len.length; l++) {
          const a = links[l * 2], b = links[l * 2 + 1], oa = a * 3, ob = b * 3;
          const dx = pos[ob] - pos[oa], dy = pos[ob + 1] - pos[oa + 1], dz = pos[ob + 2] - pos[oa + 2];
          const dist = Math.hypot(dx, dy, dz) || 1e-6;
          const diff = ((dist - len[l]) / dist) * stiff[l];
          const wa = pin[a] ? 0 : pin[b] ? 1 : 0.5, wb = pin[b] ? 0 : pin[a] ? 1 : 0.5;
          pos[oa] += dx * diff * wa; pos[oa + 1] += dy * diff * wa; pos[oa + 2] += dz * diff * wa;
          pos[ob] -= dx * diff * wb; pos[ob + 1] -= dy * diff * wb; pos[ob + 2] -= dz * diff * wb;
        }
      }
    }
  }

  /** escreve nas malhas: a peça rígida rodada mais o desvio do pano */
  apply(rot: number) {
    const { pos, rest, d, vIdx, vW } = this;
    const c = Math.cos(rot), s = Math.sin(rot);
    const n = this.nx * this.ny;
    for (let k = 0; k < n; k++) {
      const o = k * 3, x0 = rest[o];
      d[o] = pos[o] - c * x0; d[o + 1] = pos[o + 1] - rest[o + 1]; d[o + 2] = pos[o + 2] + s * x0;
    }
    this.sim.geoms.forEach((g, gi) => {
      const attr = g.getAttribute('position');
      const out = attr.array as Float32Array, r = this.vRest[gi];
      const nv = out.length / 3;
      for (let v = 0; v < nv; v++) {
        const o = v * 3, x = r[o], y = r[o + 1], z = r[o + 2];
        let dx = 0, dy = 0, dz = 0;
        for (let q = 0; q < 4; q++) {
          const k = vIdx[v * 4 + q] * 3, w = vW[v * 4 + q];
          dx += d[k] * w; dy += d[k + 1] * w; dz += d[k + 2] * w;
        }
        out[o] = c * x + s * z + dx;
        out[o + 1] = y + dy;
        out[o + 2] = -s * x + c * z + dz;
      }
      attr.needsUpdate = true;
      g.computeVertexNormals();
      g.computeBoundingSphere();
    });
  }
}
