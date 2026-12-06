import { matchPacks, type Kind } from '../data/promo';
export type CartLine = {
  key: string;
  id: number;
  slug: string;
  name: string;
  color: string;
  size?: string;
  /** Cores escolhidas num produto personalizado */
  custom?: string;
  price: number;
  image: string;
  /** peso de uma unidade, em gramas */
  grams?: number;
  stock?: number;
  madeToOrderDays?: number;
  /** página da linha quando não é /produto/slug/ (cartão presente) */
  href?: string;
  /** artigo digital: sem portes, sem desconto de boas-vindas */
  digital?: boolean;
  /** cartão presente com o valor escolhido pelo cliente */
  variable?: boolean;
  /** tipo de peça para os packs da promoção (hoodie, crewneck, tshirt, cap) */
  kind?: Kind;
  /** já tem o desconto da promoção (não leva códigos) */
  onSale?: boolean;
  /** categoria do produto (há códigos que não se aplicam a algumas) */
  category?: string;
  qty: number;
};

const KEY = 'mekie-cart-v1';
const listeners = new Set<(lines: CartLine[]) => void>();

function read(): CartLine[] {
  try {
    const raw = localStorage.getItem(KEY);
    const data = raw ? JSON.parse(raw) : [];
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function write(lines: CartLine[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(lines));
  } catch {
    /* modo privado: o carrinho vive só nesta página */
  }
  memory = lines;
  listeners.forEach((fn) => fn(lines));
}

/* Catálogo atual (preço, stock, imagem) publicado pelo layout. Um carrinho guardado
   antes de uma mudança de preço ou de stock é corrigido ao abrir o site. */
type CatalogItem = Pick<CartLine, 'slug' | 'name' | 'color' | 'price' | 'image' | 'stock' | 'madeToOrderDays' | 'grams' | 'href' | 'digital' | 'variable' | 'kind' | 'onSale' | 'category'> & {
  sizeStock?: Record<string, number>;
};
/** Stock da linha: o do tamanho escolhido quando o produto tem stock por tamanho. */
const stockOf = (item: { stock?: number; sizeStock?: Record<string, number> }, size?: string) =>
  item.sizeStock && size ? item.sizeStock[size] ?? 0 : item.stock;
function catalog(): Record<string, CatalogItem> | null {
  try {
    const el = document.getElementById('mekie-catalog');
    return el ? JSON.parse(el.textContent || '{}') : null;
  } catch {
    return null;
  }
}
export const maxQty = (l: Pick<CartLine, 'stock' | 'madeToOrderDays'>) => (l.madeToOrderDays ? 10 : l.stock ?? 10);

function sync(lines: CartLine[]): CartLine[] {
  const cat = catalog();
  if (!cat) return lines;
  return lines
    .filter((l) => cat[l.id])
    .map((l) => {
      const { sizeStock, ...c } = cat[l.id];
      /* cartão presente à medida: o valor e a descrição são os da linha */
      if (c.variable) Object.assign(c, { price: l.price, color: l.color });
      const next = { ...l, ...c, stock: stockOf({ stock: c.stock, sizeStock }, l.size), madeToOrderDays: c.madeToOrderDays };
      return { ...next, qty: Math.min(l.qty, maxQty(next)) };
    })
    .filter((l) => l.qty > 0);
}

let memory: CartLine[] = sync(read());
if (JSON.stringify(memory) !== JSON.stringify(read())) write(memory);

export const cart = {
  get lines() {
    return memory;
  },
  get count() {
    return memory.reduce((n, l) => n + l.qty, 0);
  },
  get subtotal() {
    return memory.reduce((n, l) => n + l.qty * l.price, 0);
  },
  /** Subtotal dos artigos físicos: conta para o envio grátis e para o desconto de boas-vindas */
  get goodsSubtotal() {
    return memory.reduce((n, l) => n + (l.digital ? 0 : l.qty * l.price), 0);
  },
  /** Packs da promoção formados com as peças do carrinho */
  get packs() {
    return matchPacks(memory, document.documentElement.dataset.promo === '1');
  },
  /** Artigos que podem levar código de desconto: físicos, sem promoção e fora de packs */
  get codeSubtotal() {
    return this.codeSubtotalFor([]);
  },
  /** O mesmo, sem as categorias que o código exclui */
  codeSubtotalFor(excluded: string[]) {
    const packed = this.packs.packedKeys;
    return memory.reduce((n, l) => n + (l.digital || l.onSale || packed.has(l.key) || (l.category && excluded.includes(l.category)) ? 0 : l.qty * l.price), 0);
  },
  get hasPhysical() {
    return memory.some((l) => !l.digital);
  },
  get grams() {
    return memory.reduce((n, l) => n + l.qty * (l.grams ?? 300), 0);
  },
  add(item: Omit<CartLine, 'key' | 'qty'> & { sizeStock?: Record<string, number> }, qty = 1) {
    const { sizeStock, ...rest } = item;
    const line = { ...rest, stock: stockOf(item, item.size) };
    const key = `${line.id}:${line.size ?? ''}${line.custom ? `:${line.custom}` : ''}${line.variable ? `:${line.price}` : ''}`;
    const max = maxQty(line);
    if (max <= 0) return;
    const existing = memory.find((l) => l.key === key);
    const next = existing
      ? memory.map((l) => (l.key === key ? { ...l, qty: Math.min(l.qty + qty, max) } : l))
      : [...memory, { ...line, key, qty: Math.min(qty, max) }];
    write(next);
  },
  setQty(key: string, qty: number) {
    write(qty <= 0 ? memory.filter((l) => l.key !== key) : memory.map((l) => (l.key === key ? { ...l, qty: Math.min(qty, maxQty(l)) } : l)));
  },
  remove(key: string) {
    write(memory.filter((l) => l.key !== key));
  },
  clear() {
    write([]);
  },
  subscribe(fn: (lines: CartLine[]) => void) {
    listeners.add(fn);
    fn(memory);
    return () => listeners.delete(fn);
  },
};

window.addEventListener('storage', (e) => {
  if (e.key === KEY) {
    memory = sync(read());
    listeners.forEach((fn) => fn(memory));
  }
});

/** Preço na língua da página */
export { money } from '../i18n/client';

/* Caminhos do site; `data-base` só existe em pré-visualizações servidas numa subpasta. */
export const href = (path: string) => {
  const base = document.documentElement.dataset.base;
  if (!base) return path;
  const rel = path.replace(/^\//, '');
  return base + (rel === '' || rel.endsWith('/') ? `${rel}index.html` : rel);
};

/* miniatura de 240px (-xs.webp) em vez da foto inteira; se não existir, a imagem volta à original */
export const thumb = (src: string) => (/^\/images\/.+(?<!-xs|-sm|-md)\.webp$/.test(src) ? src.replace(/\.webp$/, '-xs.webp') : src);
