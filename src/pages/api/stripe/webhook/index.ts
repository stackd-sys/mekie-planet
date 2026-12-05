/* Avisos da Stripe: pagamento confirmado, Multibanco pago ou por pagar, página de pagamento expirada.
   No painel da Stripe: Programadores > Webhooks > endpoint .../api/stripe/webhook/ com os eventos
   checkout.session.completed, checkout.session.async_payment_succeeded,
   checkout.session.async_payment_failed, checkout.session.expired, charge.succeeded (meio usado) e charge.refunded (reembolsos). */
export const prerender = false;
import type { APIRoute } from 'astro';

export const POST: APIRoute = async ({ request }) => {
  const { verifyWebhook } = await import('../../../../lib/server/stripe');
  const payload = await request.text();
  let event: any;
  try {
    event = verifyWebhook(payload, request.headers.get('stripe-signature'));
  } catch (e) {
    console.warn('[Mekie] Webhook Stripe recusado:', (e as Error).message);
    return new Response('Assinatura inválida', { status: 400 });
  }
  const s = event.data?.object ?? {};

  /* cobranças: o pagamento é encontrado pelo payment intent ou pela descrição "Encomenda MK-…" */
  if (event.type === 'charge.succeeded' || event.type === 'charge.refunded') {
    const pi = (typeof s.payment_intent === 'string' ? s.payment_intent : s.payment_intent?.id) || '';
    const byDesc = /Encomenda (MK-\d+)/.exec(s.description || '')?.[1] || '';
    if (!pi && !byDesc) return new Response('ok');
    const { db } = await import('../../../../lib/server/db');
    const sql = await db();
    const where = sql`(${pi} <> '' and stripe_payment_intent = ${pi}) or number = ${byDesc}`;
    if (pi && byDesc) await sql`update orders set stripe_payment_intent = ${pi} where number = ${byDesc} and stripe_payment_intent = ''`;

    /* meio de pagamento usado de facto (cartão, MB WAY, Multibanco…) */
    if (event.type === 'charge.succeeded') {
      const type = s.payment_method_details?.type || '';
      if (type) await sql`update orders set payment_method = ${type} where ${where}`;
      return new Response('ok');
    }

    /* reembolso feito na Stripe (ou pelo CRM): guarda o total já devolvido */
    const total = Number(s.amount_refunded || 0) / 100;
    const [o] = await sql<any[]>`update orders set refunded = ${total} where (${where}) and refunded < ${total} returning id, number`;
    if (o) {
      await sql`insert into order_events (order_id, text, by) values (${o.id}, ${`Reembolsado pela Stripe: ${euro(s.amount_refunded)} no total`}, 'stripe')`;
      const { afterRefund } = await import('../../../../lib/server/orders');
      await afterRefund(o.number, 'stripe');
    }
    return new Response('ok');
  }

  const number: string = s.metadata?.order || s.client_reference_id || '';
  if (!number) return new Response('ok');

  const { db } = await import('../../../../lib/server/db');
  const { setStatus, sendOrderPaid } = await import('../../../../lib/server/orders');
  const sql = await db();
  const [o] = await sql<any[]>`select * from orders where number = ${number}`;
  if (!o) return new Response('ok');
  const note = (text: string) => sql`insert into order_events (order_id, text, by) values (${o.id}, ${text}, 'stripe')`;
  const method = (s.payment_method_types ?? [])[0] ?? '';

  try {
    if ((event.type === 'checkout.session.completed' && s.payment_status === 'paid') || event.type === 'checkout.session.async_payment_succeeded') {
      if (o.status === 'pendente' || o.status === 'cancelada') {
        /* o meio usado chega pelo charge.succeeded; aqui só se a página só oferecia um */
        const only = s.payment_method_types?.length === 1 ? s.payment_method_types[0] : '';
        await sql`update orders set payment_method = coalesce(nullif(${only}, ''), payment_method), stripe_payment_intent = coalesce(nullif(${typeof s.payment_intent === 'string' ? s.payment_intent : ''}, ''), stripe_payment_intent) where id = ${o.id}`;
        /* a encomenda foi alterada depois de a página de pagamento ser criada: fica registado quanto pagou de facto */
        const got = Math.round(Number(s.amount_total || 0)) / 100;
        if (s.amount_total != null && Math.abs(got - Number(o.total)) >= 0.01) await sql`update orders set charged = ${got} where id = ${o.id}`;
        const paid = await setStatus(number, 'paga', 'stripe');
        await note(`Pagamento confirmado pela Stripe (${euro(s.amount_total)})`);
        await sendOrderPaid(paid);
      }
    } else if (event.type === 'checkout.session.completed') {
      await sql`update orders set payment_method = ${method} where id = ${o.id}`;
      await note('A aguardar pagamento por referência Multibanco');
    } else if (event.type === 'checkout.session.async_payment_failed' || event.type === 'checkout.session.expired') {
      /* página antiga, fechada porque a encomenda foi alterada e já tem outra: não cancela */
      if (o.status === 'pendente' && (!s.id || !o.stripe_session || s.id === o.stripe_session)) {
        await setStatus(number, 'cancelada', 'stripe');
        await note(event.type === 'checkout.session.expired' ? 'Pagamento não concluído (a página de pagamento expirou)' : 'Pagamento Multibanco não foi feito a tempo');
      }
    }
  } catch (e) {
    console.error('[Mekie] Erro no webhook Stripe:', e);
    return new Response('Erro', { status: 500 });
  }
  return new Response('ok');
};

const euro = (cents: number) => `${(Number(cents || 0) / 100).toFixed(2).replace('.', ',')}€`;
