import { createHash } from 'node:crypto';
import { socialPosts } from '../../data/social-posts';
import { plan } from '../../data/marketing-plan';
import { adminEmails } from './auth';

/* versão de um post: junta a legenda e os ficheiros. Se o post mudar, as aprovações anteriores deixam de contar. */
const spById = new Map(socialPosts.map((s) => [s.id, s]));
export const spVersion = (id: string) => {
  const s = spById.get(id);
  if (!s) return '';
  return createHash('sha256').update(JSON.stringify([s.caption, s.files.map((f) => `${f}@${__SOCIAL_V__[f] ?? ''}`)])).digest('hex').slice(0, 16);
};

/* para o painel: publicações de hoje por fazer e posts à espera da aprovação de quem está a ver */
export async function marketingToday(sql: any, me: string) {
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Lisbon' });
  const done = new Set((await sql`select id from marketing_done`).map((r: any) => r.id));
  const moves = new Map((await sql`select id, date::text as date, time from marketing_moves`).map((m: any) => [m.id, m]));
  const appr = await sql`select id, email, version from marketing_approvals`;
  const items = plan.map((p) => ({ ...p, ...((moves.get(p.id) as any) ?? {}) })).filter((p) => !done.has(p.id));
  const todayItems = items.filter((p) => p.date === today).sort((a, b) => a.time.localeCompare(b.time));
  const late = items.filter((p) => p.date < today).length;
  const iAmApprover = adminEmails().includes(me);
  const waitingMe = iAmApprover
    ? items.filter((p) => p.date >= today && spById.has(p.id) && !appr.some((a: any) => a.id === p.id && a.email === me && a.version === spVersion(p.id)))
        .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
    : [];
  return { todayItems, late, waitingMe };
}
