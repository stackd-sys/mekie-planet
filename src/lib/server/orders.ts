/* Encomendas: preço calculado no servidor, estados, stock, cartões presente e emails ao cliente. */
import { randomInt } from 'node:crypto';
import { db } from './db';
import { sendMail, layout, escapeHtml } from './mail';
import { euro, trackingUrl } from './format';
import { allProducts as products, weightOf } from '../../data/products';
import { giftCatalog, giftCard, customGiftValue, giftTitleFromPt } from '../../data/giftcard';
import { destinations, shippingCost, type Zone } from '../../data/shipping';
import { site } from '../../data/site';
import { rebuildSite } from './deploy';
import { touchesBagQueue, syncBagQueue } from './bagqueue';
import { money, amount, href, type Lang } from '../../i18n';
import { serverT, asLang, mailDate } from '../../i18n/server';
import { lineName, destinationsFor } from '../../i18n/data';
import { trName, trColor } from '../../i18n/catalog';
import { pushNotify } from './push';
import { promoActive, promoPrice, kindOf, matchPacks, type Kind } from '../../data/promo';

export type OrderLine = {
  id: number; slug: string; name: string; color: string; size: string; custom: string;
  qty: number; price: number; grams: number; digital: boolean; madeToOrder: boolean;
  /** promoção: tipo de peça para os packs e se já tem desconto */
  kind?: Kind; onSale?: boolean;
  /** categoria (para códigos que excluem algumas) */
  category?: string;
};

export type Customer = {
  email: string; phone: string; nome: string; apelido: string; nif: string; notas: string;
  morada: string; codigo_postal: string; localidade: string; pais: string;
};

const round = (n: number) => Math.round(n * 100) / 100;
const clean = (v: unknown, max = 200) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
export const isEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 160;

/* ---------- Códigos de desconto ---------- */

export type CodeCheck =
  | { ok: true; code: string; kind: 'percent' | 'fixed'; value: number; welcome: boolean; excluded: string[] }
  | { ok: false; message: string };

export async function checkCode(rawCode: string, email: string, goods: number, lang: Lang = 'pt'): Promise<CodeCheck> {
  const t = serverT(lang);
  const code = clean(rawCode, 40).toUpperCase();
  if (!code) return { ok: false, message: t('code.write') };
  const sql = await db();
  const [c] = await sql<any[]>`select * from discount_codes where upper(code) = ${code}`;
  if (!c || !c.active) return { ok: false, message: t('code.invalid') };
  const today = new Date().toISOString().slice(0, 10);
  const day = (d: unknown) => (d ? new Date(d as string).toISOString().slice(0, 10) : '');
  if (c.starts_at && day(c.starts_at) > today) return { ok: false, message: t('code.notYet') };
  if (c.ends_at && day(c.ends_at) < today) return { ok: false, message: t('code.expired') };
  if (goods > 0 && goods < Number(c.min_subtotal)) return { ok: false, message: t('code.min', { n: money(Number(c.min_subtotal), lang) }) };
  if (c.max_uses) {
    const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from code_uses u where code = ${c.code} and not exists (select 1 from orders o where o.number = u.order_number and (o.status = 'cancelada' or (o.status = 'pendente' and o.stripe_session <> '')))`;
    if (n >= c.max_uses) return { ok: false, message: t('code.out') };
  }
  const mail = email.trim().toLowerCase();
  if (c.welcome && mail) {
    const [s] = await sql<any[]>`select 1 from subscribers where email = ${mail} and unsubscribed_at is null`;
    if (!s) return { ok: false, message: t('code.welcome', { code: c.code }) };
  }
  if (c.once_per_email && mail) {
    const [u] = await sql<any[]>`select 1 from code_uses u where code = ${c.code} and email = ${mail} and not exists (select 1 from orders o where o.number = u.order_number and (o.status = 'cancelada' or (o.status = 'pendente' and o.stripe_session <> '')))`;
    if (u) return { ok: false, message: t('code.used', { code: c.code }) };
  }
  return { ok: true, code: c.code, kind: c.kind, value: Number(c.value), welcome: c.welcome, excluded: (c.excluded_categories ?? []) as string[] };
}

/* ---------- Cartões presente ---------- */

export async function giftBalance(rawCode: string) {
  const code = clean(rawCode, 40).toUpperCase();
  if (!code) return { status: 'invalid' as const };
  const sql = await db();
  const [g] = await sql<any[]>`select balance, expires_at from gift_cards where upper(code) = ${code}`;
  if (!g) return { status: 'invalid' as const };
  const expires = new Date(g.expires_at).toISOString();
  if (new Date(g.expires_at).getTime() + 86400000 < Date.now()) return { status: 'expired' as const, balance: Number(g.balance), expires };
  if (Number(g.balance) <= 0) return { status: 'empty' as const, balance: 0, expires };
  return { status: 'ok' as const, balance: Number(g.balance), expires };
}

const giftCode = () => {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const s = Array.from({ length: 8 }, () => abc[randomInt(abc.length)]).join('');
  return `MEKIE-${s.slice(0, 4)}-${s.slice(4)}`;
};

export async function createGiftCard(input: { value: number; buyer?: string; recipient_name?: string; recipient_email?: string; message?: string; order_number?: string; notes?: string }) {
  const sql = await db();
  const expires = new Date();
  expires.setMonth(expires.getMonth() + giftCard.validityMonths);
  for (let i = 0; i < 5; i++) {
    const code = giftCode();
    const rows = await sql`
      insert into gift_cards (code, value, balance, expires_at, buyer, recipient_name, recipient_email, message, order_number, notes)
      values (${code}, ${input.value}, ${input.value}, ${expires.toISOString().slice(0, 10)}, ${input.buyer ?? ''},
        ${input.recipient_name ?? ''}, ${input.recipient_email ?? ''}, ${input.message ?? ''}, ${input.order_number ?? ''}, ${input.notes ?? ''})
      on conflict (code) do nothing returning code`;
    if (rows.length) {
      await sql`insert into gift_movements (code, amount, order_number, note) values (${code}, ${input.value}, ${input.order_number ?? ''}, 'Cartão criado')`;
      return code;
    }
  }
  throw new Error('Não foi possível gerar um código único.');
}

export async function sendGiftCard(code: string) {
  const sql = await db();
  const [g] = await sql<any[]>`select * from gift_cards where code = ${code}`;
  if (!g) return false;
  const to = g.recipient_email || (await sql<any[]>`select email from orders where number = ${g.order_number}`)[0]?.email;
  if (!to) return false;
  /* na língua em que o cartão foi comprado */
  const lang = asLang(g.order_number ? (await sql<any[]>`select lang from orders where number = ${g.order_number}`)[0]?.lang : 'pt');
  /* valores fixos têm nome próprio; os outros são o cartão à medida */
  const name = giftCard.names[Number(g.value)] ? giftTitleFromPt(giftCard.names[Number(g.value)], lang) : giftTitleFromPt(giftCard.custom.title, lang);
  const t = serverT(lang);
  const shopLink = `<a href="${site.url}${href(lang, '/loja/')}">${site.url.replace('https://', '')}</a>`;
  const ok = await sendMail(to, g.buyer ? t('m.giftSubjectFrom', { buyer: g.buyer }) : t('m.giftSubject'), layout(
    t('m.giftTitle', { name, value: money(Number(g.value), lang) }),
    `${g.recipient_name ? `<p>${t('m.giftHello', { name: escapeHtml(g.recipient_name) })}</p>` : ''}
     ${g.buyer ? `<p>${t('m.giftFrom', { buyer: escapeHtml(g.buyer) })}</p>` : ''}
     ${g.message ? `<p style="font-style:italic">"${escapeHtml(g.message)}"</p>` : ''}
     <p style="font-size:22px;letter-spacing:.08em;font-weight:700;background:#f5f5f4;padding:14px;text-align:center">${escapeHtml(g.code)}</p>
     <p>${t('m.giftUse', { site: shopLink, date: mailDate(g.expires_at, lang) })}</p>`,
    lang,
  ));
  if (ok) await sql`update gift_cards set sent_at = now() where code = ${code}`;
  return ok;
}

/* ---------- Preço da encomenda ---------- */

type RawLine = { id?: unknown; qty?: unknown; size?: unknown; custom?: unknown; amount?: unknown };

/** nomes dos packs (para a encomenda e o CRM, em português) */
const PACK_NAMES: Record<string, string> = {
  'hoodie-tshirt': 'Pack Hoodie + T-shirt', 'crewneck-tshirt': 'Pack Crewneck + T-shirt', 'hoodie-cap': 'Pack Hoodie + Cap', 'tshirt-cap': 'Pack T-shirt + Cap',
  'scrunchie-4x3': 'Scrunchies: leva 4, paga 3',
};

/** nome do pack na língua do cliente (guardado em português) */
const packLabelIn = (label: string, lang: Lang) =>
  lang === 'en' ? label.replace(/\bPack\b/g, 'Bundle').replace('leva 4, paga 3', 'buy 3, get 1 free')
  : lang === 'es' ? label.replace('leva 4, paga 3', 'llévate 4, paga 3') : label;

/** linha de cartão presente */
const isGiftLine = (l: OrderLine) => giftCatalog.some((g) => g.id === l.id);

export async function priceOrder(raw: RawLine[], country: string, codeRaw: string, giftRaw: string, email: string, lang: Lang = 'pt') {
  const t = serverT(lang);
  /* nome do artigo nas mensagens de erro, na língua do cliente */
  const nameOf = (p: (typeof products)[number], size = '') => `${trName(p.name, lang)} ${trColor(p.color, lang)}${size ? ` (${size})` : ''}`;
  const sql = await db();
  const state = new Map((await sql<any[]>`select id, price, stock, size_stock from products_state`).map((r) => [r.id, r]));
  const promoOn = promoActive();
  const lines: OrderLine[] = [];
  const errors: string[] = [];

  for (const r of (Array.isArray(raw) ? raw : []).slice(0, 40)) {
    const id = Number(r.id), qty = Math.max(1, Math.min(20, Math.floor(Number(r.qty) || 1)));
    const size = clean(r.size, 10), custom = clean(r.custom, 400);
    const gift = giftCatalog.find((g) => g.id === id);
    if (gift) {
      /* cartão à medida: o valor vem do cliente e tem de estar dentro dos limites */
      const value = gift.variable ? customGiftValue(r.amount) : gift.price;
      if (value === null) { errors.push(t('err.giftAmount', { min: amount(giftCard.custom.min, lang), max: amount(giftCard.custom.max, lang) })); continue; }
      lines.push({ id, slug: gift.slug, name: gift.name, color: gift.variable ? `${value}€ · ${gift.title}` : gift.color, size: '', custom, qty, price: value, grams: 0, digital: true, madeToOrder: false });
      continue;
    }
    const p = products.find((x) => x.id === id);
    if (!p) { errors.push(t('err.gone')); continue; }
    const s = state.get(id);
    /* preço do CRM (ou do código), com o desconto da promoção se estiver a decorrer agora */
    const base = s ? Number(s.price) : p.regularPrice;
    const price = promoPrice(p.category, base, promoOn);
    if (p.sizes && !p.sizes.includes(size)) { errors.push(t('err.size', { name: trName(p.name, lang) })); continue; }
    const stock = p.sizeStock ? Number((s?.size_stock ?? p.sizeStock)[size] ?? 0) : s?.stock ?? p.stock;
    if (!p.madeToOrderDays && stock !== undefined && stock !== null && qty > stock) {
      errors.push(stock > 0 ? t('err.only', { n: stock, name: nameOf(p, size) }) : t('err.soldout', { name: nameOf(p, size) }));
      continue;
    }
    lines.push({ id, slug: p.slug, name: p.name, color: p.customizable ? '' : p.color, size, custom, qty, price, grams: weightOf(p), digital: false, madeToOrder: Boolean(p.madeToOrderDays), kind: kindOf(p), onSale: price < base, category: p.category });
  }

  const dest = destinations.find((d) => d.name === country) ?? destinations[0];
  const subtotal = round(lines.reduce((n, l) => n + l.qty * l.price, 0));
  const goods = round(lines.reduce((n, l) => n + (l.digital ? 0 : l.qty * l.price), 0));
  const grams = lines.reduce((n, l) => n + l.qty * l.grams, 0);
  /* packs da promoção: as peças juntam-se sozinhas, do pack mais vantajoso para o menos */
  const packs = matchPacks(lines.map((l, i) => ({ key: String(i), kind: l.kind, price: l.price, qty: l.qty })), promoOn);
  const packDiscount = packs.discount;
  const packLabel = packs.matches.map((m) => `${m.count > 1 ? `${m.count}× ` : ''}${PACK_NAMES[m.pack.id] ?? m.pack.id}`).join(', ');
  /* o envio grátis conta os artigos físicos já com o preço dos packs */
  const shipping = shippingCost(dest.zone as Zone, round(goods - packDiscount), grams);
  /* os códigos só descontam peças sem promoção e fora de packs */
  const baseFor = (excluded: string[]) => round(lines.reduce((n, l, i) => n + (l.digital || l.onSale || packs.packedKeys.has(String(i)) || (l.category && excluded.includes(l.category)) ? 0 : l.qty * l.price), 0));
  const codeBase = baseFor([]);

  let discount = 0, discountCode = '', codeError = '';
  if (clean(codeRaw)) {
    const c = await checkCode(codeRaw, email, codeBase, lang);
    const base = c.ok ? baseFor(c.excluded) : 0;
    if (c.ok && codeBase <= 0) codeError = t('code.promo');
    else if (c.ok && base <= 0) codeError = t('code.excluded');
    else if (c.ok) {
      discountCode = c.code;
      discount = round(c.kind === 'percent' ? base * c.value / 100 : Math.min(c.value, base));
    } else codeError = c.message;
  }

  const beforeGift = round(subtotal - packDiscount - discount + shipping);
  let giftAmount = 0, giftCodeUsed = '', giftError = '';
  if (clean(giftRaw)) {
    const g = await giftBalance(giftRaw);
    if (g.status === 'ok') {
      giftCodeUsed = clean(giftRaw, 40).toUpperCase();
      giftAmount = round(Math.min(g.balance, beforeGift));
    } else giftError = g.status === 'empty' ? t('gift.empty') : g.status === 'expired' ? t('gift.expired') : t('gift.notFound');
  }

  return { lines, errors, dest, subtotal, goods, shipping, packDiscount, packLabel, discount, discountCode, codeError, giftAmount, giftCode: giftCodeUsed, giftError, total: round(beforeGift - giftAmount) };
}

/* ---------- Criar encomenda ---------- */

/** Origem da visita (campanha, parceria) guardada pelo site, só com consentimento */
const cleanUtm = (u: Record<string, unknown>) =>
  Object.fromEntries(['source', 'medium', 'campaign', 'content', 'term', 'ref', 'landing', 'at']
    .filter((k) => u[k]).map((k) => [k, clean(u[k], 120)]));

export async function createOrder(body: any, opts: { source?: string; emails?: boolean } = {}) {
  const source = opts.source ?? 'site';
  const lang = asLang(body?.lang);
  const t = serverT(lang);
  const c: Customer = {
    email: clean(body?.customer?.email, 160).toLowerCase(),
    phone: clean(body?.customer?.phone, 40),
    nome: clean(body?.customer?.nome, 80),
    apelido: clean(body?.customer?.apelido, 80),
    nif: clean(body?.customer?.nif, 20),
    notas: clean(body?.customer?.notas, 1000),
    morada: clean(body?.customer?.morada, 200),
    codigo_postal: clean(body?.customer?.codigo_postal, 20),
    localidade: clean(body?.customer?.localidade, 80),
    pais: clean(body?.customer?.pais, 60),
  };
  const wrapNote = clean(body?.customer?.mensagem, 300);
  const wantsWrap = body?.customer?.oferta === '1' || body?.customer?.oferta === true;
  /* venda registada à mão no CRM (feira, em mão, mensagem): o cliente pode ficar sem email, telemóvel, nome e morada */
  const manual = source !== 'site';
  const tried = Array.isArray(body?.provador) ? [...new Set(body.provador.map(Number).filter((n: number) => Number.isInteger(n) && n > 0))].slice(0, 20) : [];
  if ((c.email || !manual) && !isEmail(c.email)) return { error: t('err.email') };
  if (!manual && (!c.nome || !c.phone)) return { error: t('err.namePhone') };

  const priced = await priceOrder(body?.lines, c.pais, body?.code ?? '', body?.gift ?? '', c.email, lang);
  if (priced.errors.length) return { error: priced.errors.join(' ') };
  if (!priced.lines.length) return { error: t('err.empty') };
  if (priced.codeError) return { error: priced.codeError, field: 'code' };
  if (priced.giftError) return { error: priced.giftError, field: 'gift' };
  const physical = priced.lines.some((l) => !l.digital);
  const hasAddress = Boolean(c.morada && c.codigo_postal && c.localidade);
  /* no site a morada é obrigatória; numa venda registada à mão (em mão, feira) pode não haver */
  if (physical && !hasAddress && source === 'site') return { error: t('err.address') };
  /* venda entregue em mão: sem portes */
  if (physical && !hasAddress && priced.shipping) {
    priced.total = round(Math.max(0, priced.total - priced.shipping));
    priced.shipping = 0;
  }

  const sql = await db();
  const name = `${c.nome} ${c.apelido}`.trim() || 'Cliente sem dados';
  const order = await sql.begin(async (tx: any) => {
    /* sem email não há ficha de cliente (a ficha é por email); a encomenda fica registada na mesma */
    const [cust] = c.email
      ? await tx`
        insert into customers (email, name, phone, nif) values (${c.email}, ${name}, ${c.phone}, ${c.nif})
        on conflict (email) do update set name = excluded.name,
          phone = case when excluded.phone <> '' then excluded.phone else customers.phone end,
          nif = case when excluded.nif <> '' then excluded.nif else customers.nif end, updated_at = now()
        returning id`
      : [{ id: null }];
    const [{ n }] = await tx`select nextval('order_number_seq') as n`;
    const number = `MK-${n}`;
    const address = physical && hasAddress ? { morada: c.morada, codigo_postal: c.codigo_postal, localidade: c.localidade, pais: priced.dest.name, zone: priced.dest.zone } : null;
    const [o] = await tx`
      insert into orders (number, customer_id, email, name, phone, nif, address, lines, subtotal, discount, discount_code,
        shipping, gift_code, gift_amount, total, customer_notes, source, utm, lang, pack_discount, pack_label, gift_wrap, gift_note, tryon)
      values (${number}, ${cust.id}, ${c.email}, ${name}, ${c.phone}, ${c.nif}, ${address ? tx.json(address) : null}, ${tx.json(priced.lines)},
        ${priced.subtotal}, ${priced.discount}, ${priced.discountCode}, ${priced.shipping}, ${priced.giftCode}, ${priced.giftAmount},
        ${priced.total}, ${c.notas}, ${source}, ${body?.utm && typeof body.utm === 'object' ? tx.json(cleanUtm(body.utm)) : null}, ${lang}, ${priced.packDiscount}, ${priced.packLabel},
        ${physical && wantsWrap}, ${physical && wantsWrap ? wrapNote : ''}, ${tried.length ? tx.json(tried) : null})
      returning *`;
    await tx`insert into order_events (order_id, text) values (${o.id}, ${source === 'site' ? 'Encomenda recebida no site' : 'Encomenda registada no CRM'})`;
    if (priced.discountCode) await tx`insert into code_uses (code, email, order_number) values (${priced.discountCode}, ${c.email}, ${number})`;
    return o;
  });

  if (opts.emails !== false) await Promise.allSettled([sendOrderReceived(order), notifyShop(order)]);
  if (source === 'site') await pushNotify('nova', `Encomenda por pagar · ${euro(order.total)}`, `${order.number} · ${order.name}`, `/admin/encomendas/${order.number}/`);
  return { ok: true, number: order.number, total: Number(order.total) };
}

/* ---------- Emails da encomenda ---------- */

/** Linhas da encomenda para os emails. Os nomes estão guardados em português: traduzem-se para a língua do cliente. */
export const linesHtml = (o: any, lang: Lang = 'pt') => {
  const t = serverT(lang);
  const eur = (v: unknown) => money(Number(v ?? 0), lang);
  return `<table style="width:100%;border-collapse:collapse;font-size:14px">${(o.lines as OrderLine[]).map((l) => `
  <tr><td style="padding:6px 0;border-bottom:1px solid #e2e2df">${l.qty}× ${escapeHtml(isGiftLine(l) ? `${lineName(l.name, '', lang)}, ${amount(l.price, lang)} · ${giftTitleFromPt(l.color.split(' · ')[1] ?? '', lang)}` : lineName(l.name, l.color, lang))}${l.size ? `, ${escapeHtml(l.size)}` : ''}${l.custom ? `<br><span style="color:#5c5c5c">${escapeHtml(l.custom)}</span>` : ''}</td>
  <td style="padding:6px 0;border-bottom:1px solid #e2e2df;text-align:right">${eur(l.qty * l.price)}</td></tr>`).join('')}
  ${Number(o.pack_discount) ? `<tr><td style="padding:6px 0">${escapeHtml(packLabelIn(o.pack_label, lang))}</td><td style="text-align:right">-${eur(o.pack_discount)}</td></tr>` : ''}
  ${Number(o.discount) ? `<tr><td style="padding:6px 0">${t('m.discount', { code: escapeHtml(o.discount_code) })}</td><td style="text-align:right">-${eur(o.discount)}</td></tr>` : ''}
  <tr><td style="padding:6px 0">${t('m.shipping')}</td><td style="text-align:right">${Number(o.shipping) ? eur(o.shipping) : t('m.free')}</td></tr>
  ${Number(o.gift_amount) ? `<tr><td style="padding:6px 0">${t('m.gift')}</td><td style="text-align:right">-${eur(o.gift_amount)}</td></tr>` : ''}
  <tr><td style="padding:8px 0;font-weight:700">Total</td><td style="text-align:right;font-weight:700">${eur(o.total)}</td></tr></table>`;
};

/** Morada de envio, com o país na língua do cliente */
const shipToHtml = (o: any, lang: Lang) => {
  if (!o.address) return '';
  const a = o.address;
  const country = destinationsFor(lang).find((d) => d.name === a.pais)?.label ?? a.pais;
  return `<p style="color:#5c5c5c">${serverT(lang)('m.shipTo', { address: `${escapeHtml(a.morada)}, ${escapeHtml(a.codigo_postal)} ${escapeHtml(a.localidade)} (${escapeHtml(country)})` })}</p>`;
};

/** Para oferecer: confirma ao cliente que vai embrulhado e a mensagem do cartão */
const wrapHtml = (o: any, lang: Lang) => {
  if (!o.gift_wrap) return '';
  const t = serverT(lang);
  return `<p style="color:#5c5c5c">${t('m.wrap')}${o.gift_note ? ` ${t('m.wrapNote', { note: escapeHtml(o.gift_note) })}` : ''}</p>`;
};

async function sendOrderReceived(o: any) {
  const lang = asLang(o.lang);
  const t = serverT(lang);
  const first = String(o.name).split(' ')[0];
  await sendMail(o.email, t('m.receivedSubject', { n: o.number }), layout(t('m.thanks', { name: escapeHtml(first) }),
    `<p>${t('m.received', { n: o.number })} ${Number(o.total) > 0 ? t('m.payDetails') : t('m.onIt')}</p>
     ${linesHtml(o, lang)}
     ${shipToHtml(o, lang)}
     ${wrapHtml(o, lang)}
     <p>${t('m.questions')}</p>`, lang));
}

/** Pagamento confirmado (Stripe): email ao cliente e aviso à Mekie */
export async function sendOrderPaid(o: any) {
  const lang = asLang(o.lang);
  const t = serverT(lang);
  const first = String(o.name).split(' ')[0];
  const gifts = (o.lines as OrderLine[]).some((l) => isGiftLine(l));
  await Promise.allSettled([
    sendMail(o.email, t('m.paidSubject', { n: o.number }), layout(t('m.thanks', { name: escapeHtml(first) }),
      `<p>${t('m.paid', { n: o.number })} ${o.address ? t('m.prepare') : ''}${gifts ? ` ${t('m.giftByEmail')}` : ''}</p>
       ${linesHtml(o, lang)}
       ${shipToHtml(o, lang)}
       ${wrapHtml(o, lang)}
       <p>${t('m.questions')}</p>`, lang)),
    notifyShop(o, 'paga'),
    pushNotify('paga', `Encomenda paga · ${euro(o.total)}`, `${o.number} · ${o.name} · ${(o.lines as OrderLine[]).map((l) => `${l.qty}× ${l.name}${l.color && !isGiftLine(l) ? ` ${l.color}` : ''}${l.size ? ` ${l.size}` : ''}`).join(', ')}`, `/admin/encomendas/${o.number}/`),
  ]);
}

/* aviso à Mekie: sempre em português */
async function notifyShop(o: any, kind: 'nova' | 'paga' = 'nova') {
  const to = process.env.ORDERS_EMAIL || site.inbox;
  const title = kind === 'paga' ? `Encomenda paga ${o.number}` : `Nova encomenda ${o.number}`;
  const lang = asLang(o.lang);
  await sendMail(to, `${title}: ${euro(o.total)}`, layout(title,
    `<p><strong>${escapeHtml(o.name)}</strong> · ${escapeHtml(o.email)} · ${escapeHtml(o.phone)}${lang !== 'pt' ? ` · comprou em ${lang === 'en' ? 'inglês' : 'espanhol'}` : ''}</p>${linesHtml(o)}
     ${o.gift_wrap ? `<p style="padding:10px 14px;background:#fbf0d9"><strong>Para oferecer: embrulhar e juntar cartão escrito à mão.</strong>${o.gift_note ? `<br>Mensagem do cartão: «${escapeHtml(o.gift_note)}»` : '<br>Sem mensagem para o cartão.'}</p>` : ''}
     ${o.customer_notes ? `<p>Notas: ${escapeHtml(o.customer_notes)}</p>` : ''}
     <p><a href="${process.env.ADMIN_HOST ? `https://${process.env.ADMIN_HOST}` : site.url}/admin/encomendas/${o.number}/">Abrir no CRM</a></p>`), o.email);
}

export async function sendShipped(o: any) {
  const lang = asLang(o.lang);
  const t = serverT(lang);
  const url = o.tracking ? trackingUrl(o.tracking) : '';
  return sendMail(o.email, t('m.shippedSubject', { n: o.number }), layout(t('m.shippedTitle'),
    `<p>${t('m.shipped', { n: o.number })}</p>
     ${o.tracking ? `<p>${t('m.tracking', { code: escapeHtml(o.tracking) })}<br><a href="${escapeHtml(url)}">${t('m.track')}</a></p>` : ''}
     ${linesHtml(o, lang)}<p>${t('m.bye')}</p>`, lang));
}

/** Reembolso feito: avisa o cliente */
export async function sendRefunded(o: any, amount: number) {
  const lang = asLang(o.lang);
  const t = serverT(lang);
  const first = String(o.name).split(' ')[0];
  return sendMail(o.email, t('m.refundSubject', { n: o.number }), layout(t('m.hello', { name: escapeHtml(first) }),
    `<p>${t('m.refund', { amount: money(amount, lang), n: o.number })}</p>
     <p>${t('m.refundDays')}</p>
     <p>${t('m.questions')}</p>`, lang));
}

/* ---------- Estados e stock ---------- */

/** Tira (sign = -1) ou devolve (sign = 1) ao stock as peças físicas. Devolve true se mudou algum stock. */
export async function moveStock(tx: any, items: { id: number; size?: string; qty: number; digital?: boolean }[], sign: 1 | -1) {
  let changed = false;
  for (const l of items) {
    if (l.digital) continue;
    const p = products.find((x) => x.id === l.id);
    if (!p || p.customizable) continue;
    if (p.sizeStock && l.size) {
      await tx`
        update products_state set size_stock = jsonb_set(coalesce(size_stock, '{}'::jsonb), ${[l.size]}::text[],
          to_jsonb(greatest(0, coalesce((size_stock->>${l.size})::int, 0) + ${sign * l.qty}))), updated_at = now()
        where id = ${l.id}`;
      changed = true;
    } else {
      const r = await tx`update products_state set stock = greatest(0, stock + ${sign * l.qty}), updated_at = now() where id = ${l.id} and stock is not null returning id`;
      if (r.length) changed = true;
    }
  }
  return changed;
}

const STOCK_OUT = ['paga', 'enviada', 'entregue'];

export async function setStatus(number: string, status: string, by: string, extra: { tracking?: string; notify?: boolean } = {}) {
  const sql = await db();
  let stockChanged = false;
  let before = '';
  const o = await sql.begin(async (tx: any) => {
    const [cur] = await tx`select * from orders where number = ${number} for update`;
    if (!cur) throw new Error('Encomenda não encontrada');
    before = cur.status;
    const tracking = extra.tracking !== undefined ? clean(extra.tracking, 40).toUpperCase() : cur.tracking;
    const [o] = await tx`
      update orders set status = ${status}, tracking = ${tracking},
        paid_at = case when ${status} in ('paga','enviada','entregue') and paid_at is null then now() else paid_at end,
        shipped_at = case when ${status} in ('enviada','entregue') and shipped_at is null then now() else shipped_at end,
        delivered_at = case when ${status} = 'entregue' and delivered_at is null then now() else delivered_at end
      where id = ${cur.id} returning *`;
    if (status !== cur.status) await tx`insert into order_events (order_id, text, by) values (${cur.id}, ${`Estado: ${status}`}, ${by})`;
    /* stock: sai quando a encomenda é paga, volta se for cancelada */
    if (STOCK_OUT.includes(status) && !cur.stock_applied) {
      stockChanged = await moveStock(tx, cur.lines, -1);
      await tx`update orders set stock_applied = true where id = ${cur.id}`;
    } else if (status === 'cancelada' && cur.stock_applied) {
      stockChanged = await moveStock(tx, cur.lines, 1);
      await tx`update orders set stock_applied = false where id = ${cur.id}`;
    }
    /* cartão presente usado nesta encomenda: desconta o saldo quando é paga */
    if (STOCK_OUT.includes(status) && cur.gift_code && Number(cur.gift_amount) > 0) {
      const [done] = await tx`select 1 from gift_movements where code = ${cur.gift_code} and order_number = ${cur.number} and amount < 0`;
      if (!done) {
        await tx`update gift_cards set balance = greatest(0, balance - ${cur.gift_amount}) where code = ${cur.gift_code}`;
        await tx`insert into gift_movements (code, amount, order_number, note) values (${cur.gift_code}, ${-Number(cur.gift_amount)}, ${cur.number}, 'Usado na encomenda')`;
      }
    }
    return o;
  });

  /* cartões presente comprados nesta encomenda: criados e enviados quando é paga */
  if (STOCK_OUT.includes(status)) {
    const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from gift_cards where order_number = ${number}`;
    const giftLines = (o.lines as OrderLine[]).filter(isGiftLine);
    const wanted = giftLines.reduce((k, l) => k + l.qty, 0);
    if (n < wanted) {
      let made = n;
      for (const l of giftLines) {
        /* o texto vem na língua da loja: "Para X · De Y" ou "To X · From Y" */
        const m = /(?:Para|To) ([^·(]+?)(?: \(([^)]+)\))? ·/.exec(l.custom + ' ·');
        const from = /(?:De|From) ([^·]+?) ·/.exec(l.custom + ' ·')?.[1] ?? '';
        const msg = /"(.*)"/.exec(l.custom)?.[1] ?? '';
        for (let i = 0; i < l.qty && made < wanted; i++, made++) {
          const code = await createGiftCard({ value: l.price, buyer: from || o.name, recipient_name: m?.[1]?.trim() ?? '', recipient_email: m?.[2] ?? '', message: msg, order_number: o.number });
          await sendGiftCard(code);
        }
      }
    }
  }

  /* malas personalizadas: entrou ou saiu uma da lista por fazer, o prazo pode mudar */
  if (before !== status && (before === 'paga' || status === 'paga') && touchesBagQueue(o.lines)) await syncBagQueue();
  if (status === 'enviada' && extra.notify) {
    if (await sendShipped(o)) await sql`insert into order_events (order_id, text, by) values (${o.id}, 'Email de envio enviado ao cliente', ${by})`;
  }
  if (stockChanged) await rebuildSite('Stock mudou com a encomenda ' + number);
  if (stockChanged && STOCK_OUT.includes(status)) await notifyLowStock(o.lines);
  return o;
}

/** Depois de uma venda: avisa no telemóvel das peças que ficaram com 1 unidade ou esgotaram */
async function notifyLowStock(lines: OrderLine[]) {
  const sql = await db();
  const low: string[] = [];
  for (const l of lines.filter((x) => !x.digital && !x.madeToOrder)) {
    const [st] = await sql<any[]>`select stock, size_stock from products_state where id = ${l.id}`;
    if (!st) continue;
    const left = l.size && st.size_stock ? Number(st.size_stock[l.size] ?? 0) : st.stock;
    if (left !== null && left !== undefined && left <= 1) low.push(`${l.name} ${l.color}${l.size ? ` ${l.size}` : ''}: ${left === 0 ? 'esgotou' : 'resta 1'}`);
  }
  if (low.length) await pushNotify('stock', low.length === 1 ? 'Stock a acabar' : `${low.length} peças a acabar`, low.join(' · '), '/admin/produtos/');
}

/** Depois de um reembolso: se já foi devolvido tudo, a encomenda muda de estado sozinha.
    Por enviar passa a cancelada (as peças voltam ao stock); já enviada passa a devolvida
    (o stock volta quando as peças chegarem, pela devolução). Os cartões presente comprados nela deixam de ter saldo. */
export async function afterRefund(number: string, by: string) {
  const sql = await db();
  const [o] = await sql<any[]>`select * from orders where number = ${number}`;
  if (o) await pushNotify('reembolso', `Reembolso · ${o.number}`, `${o.name} · ${euro(o.refunded)} devolvidos de ${euro(chargedOf(o))}`, `/admin/encomendas/${o.number}/`);
  if (!o || Number(o.refunded) < chargedOf(o)) return null;
  const next = o.status === 'paga' ? 'cancelada' : ['enviada', 'entregue'].includes(o.status) ? 'devolvida' : '';
  if (next) await setStatus(number, next, by);
  const emptied = await sql`update gift_cards set balance = 0, notes = trim(notes || ' Anulado: encomenda reembolsada.') where order_number = ${number} and balance > 0 returning code`;
  if (emptied.length) await sql`insert into order_events (order_id, text, by) values (${o.id}, ${`Cartões presente anulados: ${emptied.map((g: any) => g.code).join(', ')}`}, ${by})`;
  return next;
}

/* ---------- Alterar uma encomenda ---------- */

export type OrderEdit = {
  /** peças que já estavam na encomenda, pela posição: quantidade 0 tira a peça */
  keep: { i: number; qty: number; price: number; size: string }[];
  /** peças novas: o preço é o do site nesse momento */
  add: { id: number; size: string; qty: number; custom: string }[];
  /** portes: 'auto' calcula como no site, 'manual' usa o valor dado */
  shippingMode: 'auto' | 'manual'; shipping: number;
  packDiscount: number; discount: number;
  wrap: boolean; wrapNote: string;
};

const lineLabel = (l: { qty: number; name: string; color?: string; size?: string }) =>
  `${l.qty}× ${l.name}${l.color ? ` ${l.color}` : ''}${l.size ? ` ${l.size}` : ''}`;

/** Muda as peças, os preços, os portes e o embrulho de uma encomenda. Acerta o stock se já tinha saído
    e guarda quanto o cliente já pagou, para se ver a diferença a cobrar ou a devolver. */
export async function editOrder(number: string, by: string, e: OrderEdit) {
  const sql = await db();
  let stockChanged = false;
  const res = await sql.begin(async (tx: any) => {
    const [cur] = await tx`select * from orders where number = ${number} for update`;
    if (!cur) return { error: 'Encomenda não encontrada.' };
    if (['cancelada', 'devolvida'].includes(cur.status)) return { error: 'Esta encomenda está cancelada ou devolvida e já não se pode alterar.' };
    const old = cur.lines as OrderLine[];
    const state = new Map((await tx`select id, price, stock, size_stock from products_state`).map((r: any) => [r.id, r]));
    const promoOn = promoActive();
    const lines: OrderLine[] = [];

    /* peças que já estavam: os cartões presente ficam como estão */
    old.forEach((l, i) => {
      if (l.digital) { lines.push(l); return; }
      const k = e.keep.find((x) => x.i === i);
      if (!k) { lines.push(l); return; }
      const qty = Math.max(0, Math.min(50, Math.floor(k.qty)));
      if (!qty) return;
      const p = products.find((x) => x.id === l.id);
      const size = p?.sizes ? (p.sizes.includes(k.size) ? k.size : l.size) : l.size;
      const price = Number.isFinite(k.price) && k.price >= 0 ? round(k.price) : l.price;
      lines.push({ ...l, qty, size, price, onSale: l.onSale || price < l.price });
    });

    /* peças novas */
    for (const a of e.add) {
      const p = products.find((x) => x.id === a.id);
      if (!p) return { error: 'Uma das peças escolhidas já não existe.' };
      if (p.sizes && !p.sizes.includes(a.size)) return { error: `Escolhe o tamanho de ${p.name} ${p.color}.` };
      const qty = Math.max(1, Math.min(50, Math.floor(a.qty || 1)));
      const size = p.sizes ? a.size : '';
      const s: any = state.get(p.id);
      const base = s ? Number(s.price) : p.regularPrice;
      const price = promoPrice(p.category, base, promoOn);
      const same = lines.find((l) => !l.digital && l.id === p.id && l.size === size && !l.custom && !a.custom && l.price === price);
      if (same) { same.qty += qty; continue; }
      lines.push({ id: p.id, slug: p.slug, name: p.name, color: p.customizable ? '' : p.color, size, custom: clean(a.custom, 400), qty, price, grams: weightOf(p), digital: false, madeToOrder: Boolean(p.madeToOrderDays), kind: kindOf(p), onSale: price < base, category: p.category });
    }
    if (!lines.length) return { error: 'A encomenda tem de ficar com pelo menos uma peça. Para a anular, muda o estado para Cancelada.' };

    /* stock: só se verifica o que aumenta */
    const count = (ls: OrderLine[]) => {
      const m = new Map<string, number>();
      for (const l of ls) if (!l.digital) m.set(`${l.id}|${l.size}`, (m.get(`${l.id}|${l.size}`) ?? 0) + l.qty);
      return m;
    };
    const before = count(old), after = count(lines);
    for (const [key, qty] of after) {
      const more = qty - (before.get(key) ?? 0);
      if (more <= 0) continue;
      const [id, size] = key.split('|');
      const p = products.find((x) => x.id === Number(id));
      if (!p || p.customizable || p.madeToOrderDays) continue;
      const s: any = state.get(p.id);
      const stock = p.sizeStock ? Number((s?.size_stock ?? p.sizeStock)[size] ?? 0) : s?.stock ?? p.stock;
      if (stock === undefined || stock === null) continue;
      const free = cur.stock_applied ? stock : stock - (before.get(key) ?? 0);
      if (more > free) return { error: `Não há stock suficiente de ${p.name} ${p.color}${size ? ` ${size}` : ''}: ${stock > 0 ? `há ${stock}` : 'está esgotado'}.` };
    }

    /* contas */
    const physical = lines.some((l) => !l.digital);
    const subtotal = round(lines.reduce((n, l) => n + l.qty * l.price, 0));
    const goods = round(lines.reduce((n, l) => n + (l.digital ? 0 : l.qty * l.price), 0));
    const grams = lines.reduce((n, l) => n + l.qty * l.grams, 0);
    const packDiscount = round(Math.min(Math.max(0, e.packDiscount || 0), goods));
    const discount = round(Math.min(Math.max(0, e.discount || 0), subtotal - packDiscount));
    const zone = (cur.address?.zone ?? destinations[0].zone) as Zone;
    const shipping = !physical || !cur.address ? 0
      : e.shippingMode === 'auto' ? shippingCost(zone, round(goods - packDiscount), grams)
      : round(Math.max(0, e.shipping || 0));
    const beforeGift = round(subtotal - packDiscount - discount + shipping);
    const giftAmount = round(Math.min(Number(cur.gift_amount), beforeGift));
    const total = round(beforeGift - giftAmount);
    const paid = Boolean(cur.paid_at) && ['paga', 'enviada', 'entregue'].includes(cur.status);
    const charged = paid ? Number(cur.charged ?? cur.total) : null;

    /* cartão presente usado: se já foi descontado e agora conta menos, a diferença volta ao cartão */
    const giftBack = round(Number(cur.gift_amount) - giftAmount);
    if (giftBack > 0 && cur.gift_code) {
      const [used] = await tx`select 1 from gift_movements where code = ${cur.gift_code} and order_number = ${cur.number} and amount < 0`;
      if (used) {
        await tx`update gift_cards set balance = balance + ${giftBack} where code = ${cur.gift_code}`;
        await tx`insert into gift_movements (code, amount, order_number, note) values (${cur.gift_code}, ${giftBack}, ${cur.number}, 'Encomenda alterada')`;
      }
    }

    if (cur.stock_applied) {
      const a = await moveStock(tx, old, 1);
      const b = await moveStock(tx, lines, -1);
      stockChanged = a || b;
    }

    const wrap = physical && e.wrap;
    await tx`update orders set lines = ${tx.json(lines)}, subtotal = ${subtotal}, pack_discount = ${packDiscount},
      pack_label = ${packDiscount > 0 ? cur.pack_label || 'Desconto de pack' : ''},
      discount = ${discount}, discount_code = ${discount > 0 ? cur.discount_code : ''}, shipping = ${shipping},
      gift_amount = ${giftAmount}, total = ${total}, charged = ${charged},
      gift_wrap = ${wrap}, gift_note = ${wrap ? clean(e.wrapNote, 300) : ''}
      where id = ${cur.id}`;

    /* histórico: o que entrou, o que saiu e o total */
    const was = new Map(old.map((l) => [`${l.id}|${l.size}|${l.price}`, l]));
    const now = new Map(lines.map((l) => [`${l.id}|${l.size}|${l.price}`, l]));
    const changes: string[] = [];
    for (const [k, l] of now) { const o = was.get(k); if (!o || o.qty < l.qty) changes.push(`+${lineLabel({ ...l, qty: l.qty - (o?.qty ?? 0) })}`); }
    for (const [k, l] of was) { const n = now.get(k); if (!n || n.qty < l.qty) changes.push(`-${lineLabel({ ...l, qty: l.qty - (n?.qty ?? 0) })}`); }
    if (Number(cur.shipping) !== shipping) changes.push(`portes ${euro(cur.shipping)} → ${euro(shipping)}`);
    if (cur.gift_wrap !== wrap) changes.push(wrap ? 'passou a ser para oferecer' : 'deixou de ser para oferecer');
    else if (wrap && cur.gift_note !== clean(e.wrapNote, 300)) changes.push('mensagem do cartão mudada');
    const text = `Encomenda alterada${changes.length ? `: ${changes.join(', ')}` : ''}. Total ${euro(cur.total)} → ${euro(total)}`;
    await tx`insert into order_events (order_id, text, by) values (${cur.id}, ${text}, ${by})`;
    return { ok: true as const, before: Number(cur.total), total, charged, lines, oldLines: old, status: cur.status };
  });
  if ('error' in res) return res;
  if (stockChanged) await rebuildSite('Encomenda alterada: ' + number);
  if (res.status === 'paga' && (touchesBagQueue(res.lines) || touchesBagQueue(res.oldLines))) await syncBagQueue();
  return res;
}

/** O cliente pagou a diferença, ou recebeu-a de volta, fora da Stripe: o valor pago passa a ser o total */
export async function settleDifference(number: string, by: string) {
  const sql = await db();
  const [o] = await sql<any[]>`update orders set charged = total + refunded where number = ${number} and charged is not null returning id, total`;
  if (o) await sql`insert into order_events (order_id, text, by) values (${o.id}, ${`Diferença acertada fora da Stripe: o cliente fica com ${euro(o.total)} pagos`}, ${by})`;
  return Boolean(o);
}

/** Quanto o cliente pagou de facto (diferente do total depois de uma alteração) */
export const chargedOf = (o: { charged?: unknown; total: unknown }) => Number(o.charged ?? o.total);
