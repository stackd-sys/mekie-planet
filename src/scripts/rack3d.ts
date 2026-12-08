/* Varão em 3D (página inicial). Cada peça é feita a partir do recorte da fotografia: a frente e as costas
   são "insufladas" a partir do contorno, por isso têm volume quando estão de lado. O cabide de arame
   fica dentro dos ombros e o gancho dá a volta ao varão.
   A disposição continua a ser a da lista em HTML (Rack.astro): o 3D só desenha por cima, na mesma posição,
   e a lista trata do deslizar, dos toques e do baloiçar. Se o WebGL falhar, fica a versão em CSS. */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, MeshStandardMaterial, AmbientLight, DirectionalLight, CylinderGeometry,
  SRGBColorSpace,
} from 'three';
import { buildPiece, disposeTree } from './piece3d';

type Piece = {
  el: HTMLElement; src: string; w: number; h: number; hx: number; kind: string; s: number; t: number;
  side: number; pivot: Group; turn: Group; body?: Group; shadow?: Mesh; rot: number; vel: number; sc: number;
  img?: HTMLImageElement; built: number;
};

const RAIL_Y = 8.5; // centro do varão (px a contar do topo do palco)
const TOP = 44; // onde começa a peça (px)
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
    const gw = G * p.s;
    const { body, shadow: sh } = buildPiece(img, null, p, gw, wire, TOP - RAIL_Y, RAIL_R);
    body.position.y = -(TOP - RAIL_Y);
    p.body = body;
    p.turn.add(body);

    sh.position.y -= TOP - RAIL_Y;
    p.shadow = sh;
    p.pivot.add(sh);
    p.built++;
    dirty = true;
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
