/* Visual de época (sem descontos): Halloween. Liga e desliga sozinho nas datas abaixo
   (o site é reconstruído no fim, pelos "crons" de vercel.json). Para ver antes do tempo: SEASON_PREVIEW=halloween. */
export const halloween = {
  /* hora de Lisboa (desde 25 de outubro é igual a UTC) */
  start: '2026-10-29T00:00:00Z',
  end: '2026-11-01T00:00:00Z',
};

export const halloweenActive = (now = new Date()) => {
  try {
    if (typeof process !== 'undefined' && process.env?.SEASON_PREVIEW === 'halloween') return true;
  } catch {}
  return now >= new Date(halloween.start) && now < new Date(halloween.end);
};

/* Natal (sem descontos): até 14 de dezembro, a barra do topo diz até quando encomendar para chegar a tempo;
   de 15 a 24, sugere o cartão presente, que chega por email. Muda sozinho (o site é reconstruído nesses dias).
   Para ver antes do tempo: SEASON_PREVIEW=natal ou SEASON_PREVIEW=natal-cartao. */
export const natal = {
  /* hora de Lisboa (em dezembro é igual a UTC) */
  start: '2026-12-01T00:00:00Z',
  lastOrder: '2026-12-15T00:00:00Z',
  end: '2026-12-25T00:00:00Z',
};

export const natalPhase = (now = new Date()): 'encomendar' | 'cartao' | null => {
  try {
    const p = typeof process !== 'undefined' ? process.env?.SEASON_PREVIEW : '';
    if (p === 'natal') return 'encomendar';
    if (p === 'natal-cartao') return 'cartao';
  } catch {}
  if (now < new Date(natal.start) || now >= new Date(natal.end)) return null;
  return now < new Date(natal.lastOrder) ? 'encomendar' : 'cartao';
};
