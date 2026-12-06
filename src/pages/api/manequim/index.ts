/* Gera as imagens do manequim (peça vestida num manequim) com IA, através do AI Gateway da Vercel.
   Usado só uma vez por peça, para preparar imagens que depois ficam no site como fotografias normais.
   Na Vercel autentica-se sozinho (OIDC), sem chave. Protegido pela mesma chave do relatório de SEO
   (variável SEO_REPORT_TOKEN): POST /api/manequim/ com "Authorization: Bearer <chave>".
   Corpo: { prompt, refs: ["/images/products/x.webp" ou "data:image/...;base64,..."], model? } */
export const prerender = false;
import type { APIRoute } from 'astro';
import { timingSafeEqual } from 'node:crypto';
import { generateText } from 'ai';
import { site } from '../../../data/site';
import { db } from '../../../lib/server/db';

const MODELS = ['google/gemini-3.1-flash-image', 'google/gemini-3-pro-image', 'google/gemini-2.5-flash-image'];
const DAILY = 300; // travão: no máximo 300 imagens por dia
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });

export const POST: APIRoute = async ({ request }) => {
  const want = (process.env.SEO_REPORT_TOKEN || '').trim();
  const got = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (want.length < 32 || !got || !same(got, want)) return new Response('Não autorizado', { status: 401 });

  let b: any;
  try { b = await request.json(); } catch { return json({ error: 'JSON inválido' }, 400); }
  const prompt = String(b?.prompt ?? '').slice(0, 6000);
  const model = MODELS.includes(b?.model) ? b.model : MODELS[0];
  const refs: string[] = Array.isArray(b?.refs) ? b.refs.slice(0, 6).map(String) : [];
  if (!prompt) return json({ error: 'Falta o prompt' }, 400);

  const sql = await db();
  const day = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Lisbon' });
  const [{ n }] = await sql<{ n: number }[]>`insert into stats (day, metric, dim, consent, n) values (${day}, 'manequim', ${model}, 'sem', 1)
    on conflict (day, metric, dim, consent) do update set n = stats.n + 1 returning n`;
  if (n > DAILY) return json({ error: `Limite diário de ${DAILY} imagens atingido` }, 429);

  const files: { type: 'file'; mediaType: string; data: Uint8Array | string }[] = [];
  for (const r of refs) {
    if (r.startsWith('data:image/')) {
      const [, type, data] = r.match(/^data:(image\/[a-z+]+);base64,(.+)$/) ?? [];
      if (!data) return json({ error: 'Imagem de referência inválida' }, 400);
      files.push({ type: 'file', mediaType: type, data });
    } else if (/^\/images\/[a-z0-9/_.-]+\.(webp|png|jpe?g)$/.test(r)) {
      const res = await fetch(`${site.url}${r}`);
      if (!res.ok) return json({ error: `Não encontrei ${r}` }, 400);
      files.push({ type: 'file', mediaType: res.headers.get('content-type') || 'image/webp', data: new Uint8Array(await res.arrayBuffer()) });
    } else return json({ error: `Referência não permitida: ${r}` }, 400);
  }

  try {
    const result = await generateText({
      model,
      messages: [{ role: 'user', content: [{ type: 'text', text: prompt }, ...files] }],
    });
    const images = result.files.filter((f) => f.mediaType.startsWith('image/')).map((f) => ({ mediaType: f.mediaType, base64: f.base64 }));
    return json({ model, text: result.text, images, usage: result.usage });
  } catch (e) {
    return json({ error: (e as Error).message }, 502);
  }
};
