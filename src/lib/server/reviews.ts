/* Avaliações dos clientes.
   Uns dias depois de a encomenda chegar, o cliente recebe um email (uma única vez) com um link pessoal
   para avaliar as peças e juntar uma foto. As avaliações ficam por aprovar no CRM (Avaliações) e só
   aparecem no site depois de aprovadas. Corre sozinho nas visitas ao site, de dia, no máximo de 30 em 30 minutos. */
import { randomBytes } from 'node:crypto';
import { db } from './db';
import { sendMail, layout, escapeHtml } from './mail';
import { serverT, asLang } from '../../i18n/server';
import { allProducts as products } from '../../data/products';
import { site } from '../../data/site';
import { trName } from '../../i18n/catalog';
import type { Lang } from '../../i18n';

const abs = (path: string) => new URL(path, site.url).href;

/** Peças da encomenda que se podem avaliar: uma por modelo (o nome), sem cartões presente */
export function reviewable(lines: any[]) {
  const seen = new Set<string>();
  const out: { name: string; image: string; color: string }[] = [];
  for (const l of lines ?? []) {
    if (l.digital) continue;
    const p = products.find((x) => x.id === l.id);
    const name = p?.name ?? l.name;
    if (!name || seen.has(name)) continue;
    seen.add(name);
    out.push({ name, image: p?.images[0] ?? '', color: l.custom || l.color || '' });
  }
  return out;
}

export const reviewUrl = (token: string, lang: Lang) => `${site.url}/avaliar/?t=${token}${lang === 'pt' ? '' : `&l=${lang}`}`;

/** Envia o pedido de avaliação de uma encomenda (cria o link se ainda não existir) */
export async function askReview(o: any) {
  const sql = await db();
  const lang = asLang(o.lang);
  const t = serverT(lang);
  const items = reviewable(o.lines);
  if (!items.length || !o.email) return false;
  let token = o.review_token as string;
  if (!token) {
    token = randomBytes(18).toString('base64url');
    await sql`update orders set review_token = ${token} where id = ${o.id} and review_token = ''`;
    const [r] = await sql<any[]>`select review_token from orders where id = ${o.id}`;
    token = r.review_token;
  }
  const url = reviewUrl(token, lang);
  const first = String(o.name).split(' ')[0];
  const thumbs = items.slice(0, 3).map((it) => `<td style="padding:0 6px;text-align:center;vertical-align:top;width:33%">
      <div style="height:120px;line-height:120px;background:#ebe7e1;border-radius:4px">${it.image ? `<img src="${abs(it.image.replace(/\.webp$/, '-sm.webp'))}" alt="" height="110" style="height:110px;width:auto;max-width:100%;vertical-align:middle">` : ''}</div>
      <span style="display:block;font-size:12.5px;margin-top:6px">${escapeHtml(trName(it.name, lang))}</span></td>`).join('');
  const html = layout(t('m.reviewTitle', { name: escapeHtml(first) }), `
    <p>${t('m.reviewText', { n: escapeHtml(o.number) })}</p>
    <table role="presentation" style="width:100%;border-collapse:collapse;margin:18px 0"><tr>${thumbs}</tr></table>
    <p style="text-align:center;margin:26px 0 8px"><a href="${url}" style="display:inline-block;background:#1f1f1f;color:#fff;text-decoration:none;padding:15px 30px;border-radius:999px;font-size:13px;letter-spacing:1.5px;font-weight:600">${t('m.reviewBtn')}</a></p>
    <p style="text-align:center;font-size:13px;color:#5c5c5c;margin:0 0 26px">${t('m.reviewPhoto')}</p>
    <p style="font-size:13px;color:#5c5c5c">${t('m.reviewNote')}</p>`, lang, t('m.reviewPre'));
  const ok = await sendMail(o.email, t('m.reviewSubject'), html);
  if (ok) await sql`insert into order_events (order_id, text, by) values (${o.id}, 'Pedido de avaliação enviado ao cliente', 'site')`;
  return ok;
}

/** Pede avaliações às encomendas entregues há uns dias. Nunca falha. */
export async function maybeAskReviews() {
  try {
    /* só de dia (10h às 20h em Lisboa) */
    const hour = Number(new Date().toLocaleString('en-GB', { timeZone: 'Europe/Lisbon', hour: '2-digit', hour12: false }));
    if (hour < 10 || hour >= 20) return 0;
    const sql = await db();
    const [lock] = await sql<any[]>`
      insert into settings (key, value) values ('reviews_last', ${sql.json({ at: new Date().toISOString() })})
      on conflict (key) do update set value = excluded.value
      where (settings.value->>'at')::timestamptz < now() - interval '30 minutes'
      returning key`;
    if (!lock) return 0;
    /* 4 dias depois de entregue; se não foi marcada como entregue, 10 dias depois de enviada. Só encomendas dos últimos 60 dias. */
    const due = await sql<any[]>`
      select * from orders
      where status in ('enviada', 'entregue') and email <> '' and address is not null and review_asked_at is null
        and coalesce(delivered_at + interval '4 days', shipped_at + interval '10 days') < now()
        and coalesce(shipped_at, created_at) > now() - interval '60 days'
      order by created_at limit 15`;
    let sent = 0;
    for (const o of due) {
      /* marca primeiro: mesmo que o email falhe, nunca sai duas vezes */
      const [claimed] = await sql`update orders set review_asked_at = now() where id = ${o.id} and review_asked_at is null returning id`;
      if (claimed && (await askReview(o))) sent++;
    }
    return sent;
  } catch (e) {
    console.error('[Mekie] Pedidos de avaliação falharam:', (e as Error).message);
    return 0;
  }
}
