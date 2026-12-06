/* Provador: que peças se podem experimentar numa foto e como se colocam.
   As imagens (só a peça, sem margens) estão em public/provador/ e saem de scripts/provador-pecas.py. */
import type { Product } from './products';

export type TryOn = {
  /** cap e bucket: na cabeça; mao: mala pequena na mão; ombro: mala ou tote ao ombro */
  kind: 'cap' | 'bucket' | 'mao' | 'ombro';
  img: string;
  /** largura real da peça em cm (malas), para aparecer no tamanho certo */
  cm?: number;
};

/** Desligado: a colagem da peça numa foto não ficava com bom aspeto. Fica o código para uma versão futura. */
export const TRYON_ENABLED = false;

export function tryOnOf(p: Product): TryOn | null {
  if (!TRYON_ENABLED) return null;
  const name = p.images[0]?.split('/').pop() ?? '';
  if (!/-1\.webp$/.test(name) || p.customizable) return null;
  const img = `/provador/${name}`;
  switch (p.category) {
    case 'caps': return { kind: 'cap', img };
    case 'bucket-hat': return { kind: 'bucket', img };
    case 'malas': return /-m-/.test(p.slug) ? { kind: 'ombro', img, cm: 28 } : { kind: 'mao', img, cm: 19 };
    case 'tote-bag': return { kind: 'ombro', img, cm: 38 };
    default: return null;
  }
}
