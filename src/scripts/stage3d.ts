/* Peça a flutuar na página de produto, em 3D (feita como no varão da página inicial, com piece3d.ts),
   com o tecido simulado (cloth.ts): arrastar para os lados roda a peça e as mangas vão atrás; ao largar,
   continua a rodar um pouco, assenta de frente ou de costas e o pano ainda abana. Um toque vira-a.
   As bolinhas por cima mudam de cor: a peça sobe e sai, e a página da outra cor abre com a peça a descer.
   Se o WebGL falhar, fica a fotografia de sempre. */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, MeshStandardMaterial, AmbientLight, DirectionalLight,
  SRGBColorSpace,
} from 'three';
import { buildPiece, type PieceMeta } from './piece3d';
import { Cloth } from './cloth';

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
  const floor = stage.querySelector<HTMLElement>('.stage__floor');

  const scene = new Scene();
  const cam = new PerspectiveCamera(26, 1, 10, 8000);
  scene.add(new AmbientLight(0xffffff, 1.45));
  const key = new DirectionalLight(0xffffff, 1.35);
  key.position.set(-0.45, 0.55, 1);
  scene.add(key);
  const fillL = new DirectionalLight(0xffffff, 0.7);
  fillL.position.set(-1, 0.15, 0.2);
  scene.add(fillL);
  const fillR = new DirectionalLight(0xffffff, 0.6);
  fillR.position.set(1, 0.1, 0.25);
  scene.add(fillR);
  const wire = new MeshStandardMaterial({ color: 0x3b3b3b });

  const pivot = new Group();
  scene.add(pivot);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let body: Group | null = null, cloth: Cloth | null = null, gh = 0;

  let W = 0, H = 0, top = 0;
  const size = () => {
    const r = stage.getBoundingClientRect();
    if (!r.width || !r.height || (r.width === W && r.height === H)) return;
    W = r.width; H = r.height;
    renderer.setSize(W, H, false);
    cam.aspect = W / H;
    cam.position.set(0, 0, H / 2 / Math.tan((cam.fov * Math.PI) / 360));
    cam.updateProjectionMatrix();
    /* a peça ao centro, abaixo das bolinhas; as pequenas (scrunchies) ficam mais pequenas */
    const gw = Math.min(W * (0.32 + 0.34 * d.s), (H * 0.7 * d.w) / d.h, W * 0.8);
    gh = (gw * d.h) / d.w;
    if (body) { pivot.remove(body); dispose(body); }
    const built = buildPiece(img, back, d, gw, wire, 0, 0, W < 600 ? 64 : d.s < 0.9 ? 80 : 96, false);
    body = built.body;
    cloth = new Cloth(built.sim, still);
    pivot.add(body);
    top = Math.min(H * 0.15 + (H * 0.72 - gh) / 2 + 10, H / 2 + gh / 2);
    pivot.position.x = (d.hx - 0.5) * gw;
    if (floor) floor.style.setProperty('--fy', `${top + gh + H * 0.035}px`);
    run();
  };

  /* ---------- movimento ---------- */
  let rot = still ? 0 : -0.9, vel = 0, target = 0, held = false, coast = false, want = 0;
  let drop = still ? 0 : 1, dropV = 0, leaving = false; // 1 = ainda acima do ecrã
  const TURN = Math.PI;
  let raf = 0, visible = true, t = 0, quiet = 0;
  const step = () => {
    raf = 0;
    if (!visible || document.hidden) return;
    t += 1 / 60;
    if (held) {
      /* a peça segue o dedo, mas sem saltos: no máximo ~0.065 rad por fotograma (mais depressa, as mangas voavam) */
      const dr = Math.max(-0.065, Math.min(0.065, want - rot));
      rot += dr;
    } else {
      if (coast && Math.abs(vel) > 0.02) {
        vel *= 0.955; // inércia depois de largar: continua a rodar e assenta de frente ou de costas
        target = Math.round(rot / TURN) * TURN;
      } else {
        coast = false;
        vel = (vel + (target - rot) * 0.035) * 0.86;
      }
      vel = Math.max(-0.06, Math.min(0.06, vel));
      rot += vel;
    }
    if (leaving) { dropV -= 0.006; drop += dropV; }
    else if (drop > 0 || Math.abs(dropV) > 1e-4) {
      dropV = (dropV - drop * 0.08) * 0.8;
      drop = Math.max(-0.04, drop + dropV);
    }
    /* a flutuar: sobe e desce devagar */
    const bob = still ? 0 : Math.sin(t * 1.25) * H * 0.008;
    if (cloth) { cloth.step(rot); cloth.apply(rot); }
    pivot.position.y = H / 2 - top + drop * H * 0.9 + bob;
    if (floor) {
      floor.style.setProperty('--fs', (0.55 + 0.45 * Math.abs(Math.cos(rot)) - bob / (H * 0.08) * 0.1).toFixed(3));
      floor.style.opacity = String(Math.max(0, 1 - Math.abs(drop) * 2.5));
    }
    renderer.render(scene, cam);
    /* sem brisa (movimento reduzido), para quando tudo assenta */
    const busy = held || leaving || Math.abs(vel) > 1e-4 || Math.abs(target - rot) > 1e-3 || Math.abs(drop) > 1e-3;
    quiet = busy ? 0 : quiet + 1;
    if (!still || quiet < 90) raf = requestAnimationFrame(step);
  };
  const run = () => { if (!raf) raf = requestAnimationFrame(step); };

  /* arrastar: roda; um toque sem arrastar vira a peça */
  let down: { x: number; moved: boolean } | null = null, lastX = 0, lastT = 0;
  const hint = stage.querySelector<HTMLElement>('.stage__hint');
  stage.addEventListener('pointerdown', (e) => {
    if ((e.target as HTMLElement).closest('a')) return;
    down = { x: e.clientX, moved: false };
    lastX = e.clientX; lastT = performance.now();
    held = true; vel = 0; want = rot;
    stage.setPointerCapture(e.pointerId);
    stage.classList.add('is-drag');
    run();
  });
  stage.addEventListener('pointermove', (e) => {
    if (!down) return;
    const dx = e.clientX - lastX, now = performance.now();
    if (Math.abs(e.clientX - down.x) > 6) down.moved = true;
    const k = 2.4 / Math.max(W, 1) * Math.min(1.4, Math.max(1, 700 / Math.max(W, 1))); // a largura do palco dá quase uma volta
    want += dx * k;
    vel = Math.max(-0.065, Math.min(0.065, dx * k * Math.min(1.5, 16 / Math.max(now - lastT, 8))));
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
    leaving = true; dropV = 0.012;
    run();
    setTimeout(() => { location.href = a.href; }, 400);
  }));
  /* ao voltar atrás (bfcache), a peça volta ao sítio */
  addEventListener('pageshow', (e) => { if (e.persisted) { leaving = false; drop = 0; dropV = 0; run(); } });

  /* só anima quando está à vista */
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) run(); }).observe(stage);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) run(); });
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
    mat.map?.dispose();
    mat.dispose();
  });
}
