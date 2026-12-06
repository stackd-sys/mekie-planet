/* Contagem anónima de visitas: conta páginas, entradas (origem, campanha, meio, página de entrada, país, hora,
   aparelho) e passos da compra de toda a gente,
   incluindo quem recusou ou não respondeu ao aviso de cookies. Não usa cookies nem guarda
   IP, identificadores ou o browser: só soma +1 a totais do dia. */
export const prerender = false;
import type { APIRoute } from 'astro';
import { hasDb } from '../../../lib/server/sql';

const BOT = /bot|crawl|spider|slurp|facebookexternalhit|embedly|preview|headless|lighthouse|pingdom|monitor/i;
const EVENTS = ['view_item', 'add_to_cart', 'begin_checkout', 'purchase', 'sign_up'];
const TRYON = ['abrir', 'foto', 'camara', 'cara', 'semcara', 'guardar', 'carrinho'];
const CONSENT = ['sim', 'nao', 'sem'];
const clip = (v: unknown, n: number) => String(v ?? '').trim().toLowerCase().slice(0, n);
const ok = () => new Response(null, { status: 204 });

export const POST: APIRoute = async ({ request, url }) => {
  if (!hasDb()) return ok();
  const ua = request.headers.get('user-agent') || '';
  if (!ua || BOT.test(ua)) return ok();
  let b: any;
  try { b = JSON.parse((await request.text()).slice(0, 2000)); } catch { return ok(); }
  const consent = CONSENT.includes(b?.c) ? b.c : 'sem';
  const rows: [string, string][] = [];

  if (b?.t === 'pageview') {
    const path = clip(b.p, 120).split('?')[0] || '/';
    if (!path.startsWith('/') || path.startsWith('/admin') || path.startsWith('/api')) return ok();
    rows.push(['pagina', path]);
    const ref = clip(b.r, 80).replace(/^www\./, '');
    const own = url.host.replace(/^www\./, '');
    /* entrada no site: veio de fora (ou abriu diretamente), não de outra página da loja */
    if (ref !== own) {
      const source = clip(b.u, 40) || (ref ? ref.replace(/^(l|m|lm)\.(facebook|instagram)\.com$/, '$2.com') : 'direto');
      /* campanha (utm_campaign): para medir cada email da newsletter e cada campanha de anúncios */
      const campaign = clip(b.k, 60);
      if (campaign) rows.push(['campanha', campaign]);
      rows.push(['entrada', source], ['aparelho', /Mobi|Android|iPhone|iPod/i.test(ua) ? 'telemóvel' : /iPad|Tablet/i.test(ua) ? 'tablet' : 'computador']);
      /* página por onde entrou, país (pelo cabeçalho da Vercel, sem guardar o IP) e hora de Lisboa */
      rows.push(['landing', path]);
      const country = (request.headers.get('x-vercel-ip-country') || '').toUpperCase();
      if (/^[A-Z]{2}$/.test(country)) rows.push(['pais', country]);
      rows.push(['hora', new Date().toLocaleTimeString('en-GB', { timeZone: 'Europe/Lisbon', hour: '2-digit', hour12: false }).slice(0, 2)]);
      const medium = clip(b.m, 30);
      if (medium) rows.push(['meio', medium]);
    }
  } else if (b?.t === 'provador' && TRYON.includes(b.a)) {
    rows.push(['provador', b.a]);
    const slug = clip(b.s, 80);
    if (/^[a-z0-9-]+$/.test(slug)) rows.push([`provador_${b.a}`, slug]);
  } else if (b?.t === 'event' && EVENTS.includes(b.e)) {
    rows.push(['evento', b.e]);
  } else return ok();

  try {
    const { db } = await import('../../../lib/server/db');
    const sql = await db();
    const day = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Lisbon' });
    await sql`insert into stats ${sql(rows.map(([metric, dim]) => ({ day, metric, dim, consent, n: 1 })))}
      on conflict (day, metric, dim, consent) do update set n = stats.n + 1`;
  } catch (e) {
    console.error('[Mekie] Estatística não gravada:', (e as Error).message);
  }
  /* aproveita a visita para lembrar quem deixou o pagamento a meio (no máximo de 10 em 10 minutos) */
  const { maybeRecoverCheckouts } = await import('../../../lib/server/recovery');
  await maybeRecoverCheckouts();
  /* e para pedir avaliações a quem já recebeu a encomenda (no máximo de 30 em 30 minutos, de dia) */
  const { maybeAskReviews } = await import('../../../lib/server/reviews');
  await maybeAskReviews();
  /* e para enviar as campanhas da newsletter agendadas no CRM */
  const { maybeSendScheduled } = await import('../../../lib/server/campaigns');
  await maybeSendScheduled();
  return ok();
};
