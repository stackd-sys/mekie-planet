/* Procura clientes para a Nova encomenda: quem já comprou (com ou sem email) e quem está na lista de Clientes.
   Devolve os dados mais recentes de cada pessoa, com a última morada usada. */
import type { APIRoute } from 'astro';
import { db } from '../../../../lib/server/db';

export const prerender = false;

export const GET: APIRoute = async ({ url, locals }) => {
  if (!locals.admin) return new Response('[]', { status: 401 });
  const q = (url.searchParams.get('q') || '').trim().slice(0, 60);
  if (q.length < 2) return Response.json([]);
  const like = `%${q}%`;
  const digits = q.replace(/\D/g, '');
  const sql = await db();
  const orders = await sql<any[]>`
    select email, name, phone, nif, address, created_at from orders
    where status <> 'cancelada' and (name ilike ${like} or email ilike ${like}
      or (${digits.length >= 3} and regexp_replace(phone, '\\D', '', 'g') like ${`%${digits}%`}))
    order by created_at desc limit 80`;
  const customers = await sql<any[]>`
    select email, name, phone, nif, created_at from customers
    where name ilike ${like} or email ilike ${like}
      or (${digits.length >= 3} and regexp_replace(phone, '\\D', '', 'g') like ${`%${digits}%`})
    order by updated_at desc limit 20`;
  /* a mesma pessoa: mesmo email, ou mesmo telemóvel, ou (sem nada disso) mesmo nome */
  const keyOf = (r: any) => {
    const e = String(r.email || '').toLowerCase();
    if (e) return `e:${e}`;
    const p = String(r.phone || '').replace(/\D/g, '').slice(-9);
    if (p) return `p:${p}`;
    return `n:${String(r.name || '').toLowerCase().trim()}`;
  };
  const people = new Map<string, any>();
  for (const r of orders) {
    const k = keyOf(r);
    const cur = people.get(k);
    if (cur) {
      cur.orders++;
      for (const f of ['email', 'phone', 'nif', 'name'] as const) if (!cur[f] && r[f]) cur[f] = r[f];
      if (!cur.address && r.address) cur.address = r.address;
    } else people.set(k, { name: r.name, email: r.email, phone: r.phone, nif: r.nif, address: r.address, orders: 1, last: r.created_at });
  }
  for (const c of customers) {
    const k = keyOf(c);
    const cur = people.get(k);
    if (cur) { for (const f of ['phone', 'nif', 'name'] as const) if (!cur[f] && c[f]) cur[f] = c[f]; }
    else people.set(k, { name: c.name, email: c.email, phone: c.phone, nif: c.nif, address: null, orders: 0, last: c.created_at });
  }
  const out = [...people.values()].filter((p) => p.name || p.email).slice(0, 8);
  return Response.json(out, { headers: { 'cache-control': 'no-store' } });
};
