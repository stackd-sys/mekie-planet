/* Imagem de uma publicação do Instagram, servida pelo nosso domínio.
   Só serve publicações que estão na lista atual (não é um proxy aberto). */
export const prerender = false;
import type { APIRoute } from 'astro';
import { hasMeta, metaFeed } from '../../../lib/server/meta';

const none = () => new Response('Não encontrada.', { status: 404, headers: { 'Cache-Control': 'public, s-maxage=300' } });

export const GET: APIRoute = async ({ url }) => {
  const id = url.searchParams.get('id') || '';
  if (!hasMeta() || !/^\d{5,30}$/.test(id)) return none();
  try {
    const post = (await metaFeed()).posts.find((p) => p.id === id);
    if (!post) return none();
    const res = await fetch(post.image, { signal: AbortSignal.timeout(8000) });
    const type = res.headers.get('content-type') || '';
    if (!res.ok || !type.startsWith('image/')) return none();
    return new Response(res.body, {
      headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=86400, s-maxage=604800, immutable', 'X-Content-Type-Options': 'nosniff' },
    });
  } catch {
    return none();
  }
};
