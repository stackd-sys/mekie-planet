/* Relatório de SEO, AEO e GEO em JSON, só para quem tem a chave (variável SEO_REPORT_TOKEN na Vercel).
   Pedido: GET /api/relatorio/seo/ com o cabeçalho "Authorization: Bearer <chave>". ?fresh=1 refaz a indexação e o PageSpeed. */
export const prerender = false;
import type { APIRoute } from 'astro';
import { timingSafeEqual } from 'node:crypto';
import { seoReport } from '../../../../lib/server/seo';

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export const GET: APIRoute = async ({ request, url }) => {
  const want = (process.env.SEO_REPORT_TOKEN || '').trim();
  const got = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (want.length < 32 || !got || !same(got, want)) return new Response('Não autorizado', { status: 401 });
  const report = await seoReport({ fresh: url.searchParams.get('fresh') === '1', slow: url.searchParams.get('rapido') !== '1' });
  return new Response(JSON.stringify(report), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
};
