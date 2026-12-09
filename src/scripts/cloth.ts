/* Pano da peça em 3D: uma rede de pontos com peso (Verlet), ligados aos vizinhos por "fios" de
   comprimento fixo. Os pontos dos ombros (ou do topo, nas malas e scrunchies) acompanham a rotação;
   os outros vão atrás, com inércia e gravidade. Por isso, quando a peça roda, as mangas ficam para trás
   e abrem; quando para, ainda abanam e voltam ao sítio. Uma brisa leve mantém o pano vivo.
   A malha da peça (frente e costas) deforma-se seguindo a rede, ponto a ponto. */
import { zoneOf, type PieceSim } from './piece3d';

export class Cloth {
  private nx: number; private ny: number;
  private rest: Float32Array; // posição de repouso de cada ponto (x, y, 0)
  private pos: Float32Array; private prev: Float32Array;
  private pin: Uint8Array; private on: Uint8Array; private zone: Uint8Array;
  private links: Int32Array; private len: Float32Array; private stiff: Float32Array;
  private shape: Float32Array; private g: number; private wind: number;
  private tie: Int32Array; private tieLen: Float32Array; // cada ponto solto e o ponto preso mais perto (o pano não estica além disso)
  private vRest: Float32Array[]; // posições de repouso das malhas
  private vIdx: Int32Array[]; private vW: Float32Array[]; // 4 pontos da rede e pesos, por vértice de cada malha
  private t = 0;
  private last: number | null = null;
  private d: Float32Array; // deslocamento de cada ponto em relação à peça rígida

  constructor(private sim: PieceSim, calm = false) {
    const { gw, gh, hx, kind, inside, fw, fh, shoulder, tl, tr, armpit } = sim;
    const nx = kind === 'top' ? 29 : 15;
    const ny = Math.max(8, Math.round((nx * gh) / gw));
    this.nx = nx; this.ny = ny;
    const n = nx * ny;
    this.rest = new Float32Array(n * 3);
    this.pin = new Uint8Array(n);
    this.on = new Uint8Array(n);
    this.zone = new Uint8Array(n);
    const rx = Math.ceil(fw / (nx - 1)), ry = Math.ceil(fh / (ny - 1));
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, u = i / (nx - 1), w = j / (ny - 1);
      this.rest[k * 3] = (u - hx) * gw;
      this.rest[k * 3 + 1] = -w * gh;
      /* ponto ativo se houver pano à volta (um pouco além do contorno, para a borda acompanhar) */
      const cx = Math.round(u * (fw - 1)), cy = Math.round(w * (fh - 1));
      let any = 0, near = -1, nd = 1e9;
      for (let y = Math.max(0, cy - ry); y <= Math.min(fh - 1, cy + ry); y++)
        for (let x = Math.max(0, cx - rx); x <= Math.min(fw - 1, cx + rx); x++) {
          if (!inside[y * fw + x]) continue;
          any = 1;
          const dd = (x - cx) ** 2 + (y - cy) ** 2;
          if (dd < nd) { nd = dd; near = x; }
        }
      this.on[k] = any;
      /* a zona é a do pano mais perto: um ponto encostado ao tronco é do tronco, mesmo que fique do lado
         de fora da linha (senão ficava uma fila de pontos solta, a abanar sozinha entre a manga e o corpo) */
      const nu = near < 0 ? u : near / (fw - 1);
      this.zone[k] = kind === 'top' && nu >= tl - 3 / fw && nu <= tr + 3 / fw ? 0 : zoneOf(sim, nu);
      if (!any) { this.pin[k] = 1; continue; }
      if (kind === 'top') this.pin[k] = w <= shoulder + 0.05 && u >= tl && u <= tr ? 1 : 0;
      else this.pin[k] = w <= (kind === 'hook' && sim.s < 0.5 ? 0.2 : 0.09) ? 1 : 0;
    }
    /* nas camisolas as mangas só se prendem ao corpo nos ombros: abaixo da axila andam sozinhas */
    const sleeve = (i: number) => zoneOf(sim, i / (nx - 1)) !== 0;
    const cut = (a: number, b: number) => {
      if (this.zone[a] === this.zone[b]) return false;
      const below = Math.max(Math.floor(a / nx), Math.floor(b / nx)) / (ny - 1) > armpit;
      return below;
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
      /* o tronco tem um corpo invisível lá dentro: quase não se deforma, só a bainha vai um pouco atrás.
         As mangas estão vazias: perto do ombro ainda seguem a peça, mais abaixo pendem e balançam */
      if (kind === 'top') this.shape[k] = sleeve(i) ? (w < shoulder + 0.04 ? 0.2 : Math.max(0.012, 0.2 - (w - shoulder - 0.04) * 4)) : 0.3 - 0.16 * w;
      else this.shape[k] = kind === 'bar' ? 0.03 : sim.s < 0.5 ? 0.1 : 0.05;
    }
    /* gravidade à escala da peça (uma camisola tem uns 70 cm): é o peso que faz as mangas cair e não voar */
    this.g = gh * (kind === 'top' ? 0.0036 : 0.003);
    const tie: number[] = [], tieLen: number[] = [];
    for (let k = 0; k < n; k++) {
      if (!this.on[k] || this.pin[k]) continue;
      let best = -1, bd = 1e18;
      for (let q = 0; q < n; q++) {
        if (!this.on[q] || !this.pin[q]) continue;
        const dd = (this.rest[k * 3] - this.rest[q * 3]) ** 2 + (this.rest[k * 3 + 1] - this.rest[q * 3 + 1]) ** 2;
        if (dd < bd) { bd = dd; best = q; }
      }
      if (best >= 0) { tie.push(k, best); tieLen.push(Math.sqrt(bd) * 1.02); }
    }
    this.tie = Int32Array.from(tie); this.tieLen = Float32Array.from(tieLen);
    this.wind = calm ? 0 : gh * (kind === 'top' ? 0.00016 : 0.00007);

    /* cada vértice das malhas segue os 4 pontos da rede à volta (interpolação bilinear) */
    this.vRest = sim.geoms.map((g) => (g.getAttribute('position').array as Float32Array).slice());
    this.vIdx = []; this.vW = [];
    sim.geoms.forEach((g, gi) => {
      const uv = g.getAttribute('uv').array as Float32Array;
      const nv = uv.length / 2;
      const vIdx = new Int32Array(nv * 4), vW = new Float32Array(nv * 4);
      const gz = sim.gz[gi];
      for (let v = 0; v < nv; v++) {
        const fx = Math.min(uv[v * 2] * (nx - 1), nx - 1.0001), fy = Math.min(uv[v * 2 + 1] * (ny - 1), ny - 1.0001);
        const i = Math.floor(fx), j = Math.floor(fy), ax = fx - i, ay = fy - j;
        const k = j * nx + i;
        const ks = [k, k + 1, k + nx, k + nx + 1];
        const ws = [(1 - ax) * (1 - ay), ax * (1 - ay), (1 - ax) * ay, ax * ay];
        /* só conta com os pontos da mesma zona e com pano (a manga não arrasta o tronco nem o contrário).
           A zona é a da malha; acima da axila, a do sítio */
        const z = gz > 0 ? gz : gz === 0 && uv[v * 2 + 1] > armpit ? 0 : zoneOf(sim, uv[v * 2]);
        let tot = 0;
        for (let q = 0; q < 4; q++) { if (this.zone[ks[q]] !== z || !this.on[ks[q]]) ws[q] = 0; tot += ws[q]; }
        if (tot > 1e-6) for (let q = 0; q < 4; q++) ws[q] /= tot;
        else if (z > 0 && this.edgeOf(z, j, ay, ks, ws)) { /* a costura da manga segue a borda da manga */ }
        else {
          /* nenhum à volta: o ponto ativo mais perto da mesma zona */
          let best = k, bd = 1e9;
          for (let jj = Math.max(0, j - 3); jj <= Math.min(ny - 1, j + 4); jj++) for (let ii = Math.max(0, i - 3); ii <= Math.min(nx - 1, i + 4); ii++) {
            const kk = jj * nx + ii;
            if (this.zone[kk] !== z || !this.on[kk]) continue;
            const dd = (ii - fx) ** 2 + (jj - fy) ** 2;
            if (dd < bd) { bd = dd; best = kk; }
          }
          ks[0] = best; ws[0] = 1; ws[1] = ws[2] = ws[3] = 0;
        }
        vIdx.set(ks, v * 4);
        vW.set(ws, v * 4);
      }
      this.vIdx.push(vIdx); this.vW.push(vW);
    });
  }

  /** a parte da manga que entra no tronco segue a coluna da manga mais perto, interpolada na vertical
      (com o ponto mais perto de cada vértice, a borda ficava aos degraus) */
  private edgeOf(z: number, j: number, ay: number, ks: number[], ws: number[]) {
    const { nx, ny } = this;
    for (let c = 0; c < nx; c++) {
      const i = z === 1 ? nx - 1 - c : c; // da manga esquerda procura-se a coluna mais à direita, e vice-versa
      const a = j * nx + i, b = Math.min(ny - 1, j + 1) * nx + i;
      if (this.zone[a] !== z || this.zone[b] !== z || !this.on[a] || !this.on[b]) continue;
      ks[0] = a; ks[1] = b; ks[2] = a; ks[3] = a;
      ws[0] = 1 - ay; ws[1] = ay; ws[2] = 0; ws[3] = 0;
      return true;
    }
    return false;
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
      /* o pano não estica: nenhum ponto fica mais longe do ombro do que o tecido deixa */
      const { tie, tieLen } = this;
      for (let q = 0; q < tieLen.length; q++) {
        const oa = tie[q * 2] * 3, ob = tie[q * 2 + 1] * 3;
        const dx = pos[oa] - pos[ob], dy = pos[oa + 1] - pos[ob + 1], dz = pos[oa + 2] - pos[ob + 2];
        const dist = Math.hypot(dx, dy, dz);
        if (dist <= tieLen[q]) continue;
        const f = tieLen[q] / dist;
        pos[oa] = pos[ob] + dx * f; pos[oa + 1] = pos[ob + 1] + dy * f; pos[oa + 2] = pos[ob + 2] + dz * f;
      }
    }
  }

  /** escreve nas malhas: a peça rígida rodada mais o desvio do pano */
  apply(rot: number) {
    const { pos, rest, d } = this;
    const c = Math.cos(rot), s = Math.sin(rot);
    const n = this.nx * this.ny;
    for (let k = 0; k < n; k++) {
      const o = k * 3, x0 = rest[o];
      d[o] = pos[o] - c * x0; d[o + 1] = pos[o + 1] - rest[o + 1]; d[o + 2] = pos[o + 2] + s * x0;
    }
    this.sim.geoms.forEach((g, gi) => {
      const attr = g.getAttribute('position');
      const out = attr.array as Float32Array, r = this.vRest[gi], vIdx = this.vIdx[gi], vW = this.vW[gi];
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
