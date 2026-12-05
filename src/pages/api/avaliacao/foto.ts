/* Foto de uma avaliação aprovada (as que estão por aprovar ou recusadas não se mostram). */
export const prerender = false;
import type { APIRoute } from 'astro';
import { hasDb } from '../../../lib/server/sql';

const none = () => new Response('Não encontrada.', { status: 404 });

export const GET: APIRoute = async ({ url }) => {
  const id = Number(url.searchParams.get('id'));
  if (!hasDb() || !Number.isInteger(id) || id <= 0) return none();
  const { db } = await import('../../../lib/server/db');
  const sql = await db();
  const [r] = await sql<any[]>`select photo, photo_type from reviews where id = ${id} and status = 'aprovada' and photo is not null`;
  if (!r) return none();
  return new Response(r.photo, {
    headers: { 'Content-Type': r.photo_type || 'image/jpeg', 'Cache-Control': 'public, max-age=86400, s-maxage=2592000', 'X-Content-Type-Options': 'nosniff' },
  });
};
