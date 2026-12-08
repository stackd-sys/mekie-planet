/* Cabide da página de produto: a peça pendurada numa arara, em 3D (feita como no varão da página
   inicial, com piece3d.ts). Arrastar para os lados roda a peça e ela baloiça; ao largar, continua a rodar
   um pouco e assenta de frente ou de costas. Um toque vira-a. As bolinhas por cima mudam de cor:
   a peça sobe e sai, e a página da outra cor abre com a peça a descer para o cabide.
   Se o WebGL falhar, fica a fotografia de sempre. */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, MeshStandardMaterial, AmbientLight, DirectionalLight,
  CylinderGeometry, SphereGeometry, SRGBColorSpace,
} from 'three';
import { buildPiece, type PieceMeta, type Cloth } from './piece3d';

type StageData = PieceMeta & { img: string; back: string | null };

const load = (src: string) => new Promise<HTMLImageElement>((ok, fail) => {
  const i = new Image();
  i.decoding = 'async';
  i.onload = () => ok(i);
  i.onerror = fail;
  i.src = src;
});

export async function mountStage(stage: HTMLElement): Promise<boolean> {
  const d: StageData = JSON.parse(stage.dataset.stage!);
  const [img, back] = await Promise.all([load(d.img), d.back ? load(d.back).catch(() => null) : Promise.resolve(null)]);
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
  const cam = new PerspectiveCamera(26, 1, 10, 8000);
  scene.add(new AmbientLight(0xffffff, 1.5));
  const key = new DirectionalLight(0xffffff, 1.3);
  key.position.set(-0.45, 0.55, 1);
  scene.add(key);
  const fillL = new DirectionalLight(0xffffff, 0.7);
  fillL.position.set(-1, 0.15, 0.2);
  scene.add(fillL);
  const fillR = new DirectionalLight(0xffffff, 0.6);
  fillR.position.set(1, 0.1, 0.25);
  scene.add(fillR);

  /* cor e acabamento da arara vêm do CSS (--rail, --rail-metal), para combinar com o fundo */
  const cs = getComputedStyle(stage);
  const railCol = cs.getPropertyValue('--rail').trim() || '#8d8d8a';
  const railMetal = parseFloat(cs.getPropertyValue('--rail-metal')) || 0;
  const metal = new MeshStandardMaterial({ color: railCol, metalness: railMetal, roughness: railMetal > 0.3 ? 0.32 : 0.7 });
  const wire = new MeshStandardMaterial({ color: 0x3b3b3b, metalness: 0.5, roughness: 0.38 });
  /* arara: varão em cima e dois prumos até ao chão */
  const frame = new Group();
  const railM = new Mesh(new CylinderGeometry(1, 1, 1, 24), metal);
  railM.rotation.z = Math.PI / 2;
  const postL = new Mesh(new CylinderGeometry(1, 1, 1, 16), metal);
  const postR = postL.clone();
  const capL = new Mesh(new SphereGeometry(1, 16, 12), metal);
  const capR = capL.clone();
  frame.add(railM, postL, postR, capL, capR);
  scene.add(frame);

  const pivot = new Group();
  const turn = new Group();
  pivot.add(turn);
  scene.add(pivot);
  let body: Group | null = null, shadow: Mesh | null = null, cloth: Cloth | null = null;

  let W = 0, H = 0, railY = 0, dirty = true;
  const size = () => {
    const r = stage.getBoundingClientRect();
    if (!r.width || !r.height) return;
    W = r.width; H = r.height;
    renderer.setSize(W, H, false);
    cam.aspect = W / H;
    cam.position.set(0, 0, H / 2 / Math.tan((cam.fov * Math.PI) / 360));
    cam.updateProjectionMatrix();
    railY = H * 0.17;
    const R = Math.max(2.4, W / 260);
    const span = Math.min(W * 0.84, W - 40);
    railM.scale.set(R, span, R);
    railM.position.set(0, H / 2 - railY, 0);
    const postH = H - railY + 20;
    for (const [post, cap, x] of [[postL, capL, -span / 2], [postR, capR, span / 2]] as const) {
      post.scale.set(R * 1.1, postH, R * 1.1);
      post.position.set(x, H / 2 - railY - postH / 2, -2);
      cap.scale.setScalar(R * 1.7);
      cap.position.set(x, H / 2 - railY, 0);
    }
    /* a peça ocupa a arara sem chegar ao chão; as pequenas (scrunchies) ficam mais pequenas */
    let gw = W * (0.3 + 0.32 * d.s);
    const free = H - railY - H * 0.1;
    const L = 36 * Math.max(1, gw / 240);
    gw = Math.min(gw, ((free - L) * d.w) / d.h, span * 0.86);
    const Lr = 36 * Math.max(1, gw / 240);
    if (body) { turn.remove(body); dispose(body); }
    if (shadow) { pivot.remove(shadow); dispose(shadow); }
    const R2 = Math.max(2.4, W / 260);
    const built = buildPiece(img, back, d, gw, wire, Lr, R2, d.s < 0.9 ? 96 : 120);
    body = built.body; shadow = built.shadow; cloth = built.cloth;
    body.position.y = -Lr;
    shadow.position.y -= Lr;
    turn.add(body);
    pivot.add(shadow);
    pivot.position.set((d.hx - 0.5) * gw * 0.2, H / 2 - railY, 0);
    dirty = true;
    run();
  };

  /* ---------- movimento ---------- */
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rot = still ? 0 : -0.9, vel = 0, target = 0, held = false, coast = false;
  let sw = 0, swv = 0; // baloiço (rad)
  let lag = 0, lagV = 0, flare = 0, dragV = 0; // pano
  let drop = still ? 0 : 1, dropV = 0, leaving = false; // 1 = ainda acima do ecrã
  const TURN = Math.PI;
  let raf = 0;
  const step = () => {
    raf = 0;
    if (!held) {
      if (coast && Math.abs(vel) > 0.025) {
        vel *= 0.95; // inércia depois de largar: continua a rodar e assenta de frente ou de costas
        target = Math.round(rot / TURN) * TURN;
      } else {
        coast = false;
        vel = (vel + (target - rot) * 0.06) * 0.84;
      }
      rot += vel;
    }
    dragV *= 0.85;
    swv = (swv - sw * 0.03) * 0.95;
    sw += swv;
    if (leaving) { dropV += 0.006; drop += dropV; }
    else if (drop > 0 || Math.abs(dropV) > 1e-4) {
      dropV = (dropV - drop * 0.09) * 0.78;
      drop = Math.max(-0.06, drop + dropV);
    }
    /* o pano vai atrás: as mangas ficam para trás quando a peça roda e abrem com a velocidade */
    const spin = held ? dragV : vel;
    /* mola com pouco amortecimento: quando a peça para, as mangas ainda passam um pouco e voltam */
    lagV = (lagV + (Math.max(-0.55, Math.min(0.55, spin * 6)) - lag) * 0.07) * 0.88;
    lag += lagV;
    flare += (Math.min(0.14, Math.abs(spin) * 1.8) - flare) * 0.1;
    if (cloth) { cloth.lag.value = lag; cloth.flare.value = flare; }
    turn.rotation.y = rot;
    pivot.rotation.z = sw;
    turn.position.y = drop * H;
    if (shadow) {
      shadow.scale.x = 0.25 + 0.75 * Math.abs(Math.cos(rot));
      shadow.visible = drop < 0.3;
    }
    renderer.render(scene, cam);
    dirty = false;
    const moving = Math.abs(lag) > 1e-3 || Math.abs(lagV) > 1e-4 || flare > 1e-3 || held || leaving || Math.abs(vel) > 1e-4 || Math.abs(target - rot) > 1e-3 || Math.abs(sw) > 1e-4 || Math.abs(swv) > 1e-4 || Math.abs(drop) > 1e-3 || Math.abs(dropV) > 1e-4;
    if (moving || dirty) raf = requestAnimationFrame(step);
  };
  const run = () => { if (!raf) raf = requestAnimationFrame(step); };

  /* arrastar: roda e dá balanço; um toque sem arrastar vira a peça */
  let down: { x: number; t: number; moved: boolean } | null = null, lastX = 0, lastT = 0;
  const hint = stage.querySelector<HTMLElement>('.stage__hint');
  stage.addEventListener('pointerdown', (e) => {
    if ((e.target as HTMLElement).closest('a')) return;
    down = { x: e.clientX, t: performance.now(), moved: false };
    lastX = e.clientX; lastT = down.t;
    held = true; vel = 0;
    stage.setPointerCapture(e.pointerId);
    stage.classList.add('is-drag');
    run();
  });
  stage.addEventListener('pointermove', (e) => {
    if (!down) return;
    const dx = e.clientX - lastX, now = performance.now();
    if (Math.abs(e.clientX - down.x) > 6) down.moved = true;
    const k = 2.6 / Math.max(W, 1); // a largura do palco dá mais ou menos uma volta inteira
    rot += dx * k * 1.2;
    vel = (dx * k * 1.2) * Math.min(1.5, 16 / Math.max(now - lastT, 8));
    dragV = vel;
    swv += -dx * 0.00035;
    lastX = e.clientX; lastT = now;
    hint?.classList.add('is-gone');
    run();
  });
  const up = () => {
    if (!down) return;
    held = false;
    stage.classList.remove('is-drag');
    if (!down.moved) {
      target = (Math.round(rot / TURN) + 1) * TURN;
      vel = 0.02;
      swv += 0.01;
      hint?.classList.add('is-gone');
    } else {
      coast = true;
      target = Math.round(rot / TURN) * TURN;
      if (performance.now() - lastT > 80) vel = 0;
    }
    down = null;
    run();
  };
  stage.addEventListener('pointerup', up);
  stage.addEventListener('pointercancel', up);
  stage.addEventListener('lostpointercapture', up);

  /* bolinhas das cores: a peça sobe e sai, e abre a outra cor */
  stage.querySelectorAll<HTMLAnchorElement>('.stage__dot').forEach((a) => a.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button || a.classList.contains('is-on') || still) return;
    e.preventDefault();
    leaving = true; dropV = 0.01; swv += 0.02;
    run();
    setTimeout(() => { location.href = a.href; }, 380);
  }));
  /* ao voltar atrás (bfcache), a peça volta a estar pendurada */
  addEventListener('pageshow', (e) => { if (e.persisted) { leaving = false; drop = 0; dropV = 0; run(); } });

  new ResizeObserver(size).observe(stage);
  size();
  return true;
}

function dispose(o: Group | Mesh) {
  o.traverse((x) => {
    const m = x as Mesh;
    if (!m.isMesh) return;
    m.geometry.dispose();
    const mat = m.material as MeshStandardMaterial;
    if (mat.map) mat.map.dispose();
    /* o material do arame é partilhado */
    if (mat.metalness === undefined || mat.color?.getHex() !== 0x3b3b3b) mat.dispose();
  });
}
