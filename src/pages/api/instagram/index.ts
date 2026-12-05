/* Últimas publicações do Instagram para a página inicial da loja.
   As imagens passam por /api/instagram/foto/, para o browser de quem visita não falar com a Meta. */
export const prerender = false;
import type { APIRoute } from 'astro';
import { hasMeta, metaFeed } from '../../../lib/server/meta';

const json = (body: unknown, cache: string) =>
  new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cache } });

/* texto alternativo: o início da legenda, sem hashtags nem menções */
const alt = (caption: string) => caption.replace(/[#@][\p{L}\p{N}_.]+/gu, '').replace(/\s+/g, ' ').trim().slice(0, 120);

export const GET: APIRoute = async () => {
  if (!hasMeta()) return json({ posts: [] }, 'public, s-maxage=600');
  try {
    const feed = await metaFeed();
    return json({
      username: feed.username,
      posts: feed.posts.map((p) => ({ id: p.id, link: p.link, video: p.video, alt: alt(p.caption) })),
    }, 'public, max-age=300, s-maxage=1800, stale-while-revalidate=86400');
  } catch {
    return json({ posts: [] }, 'public, s-maxage=300');
  }
};
