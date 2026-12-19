/* Relatório de SEO, AEO e GEO: Search Console (pesquisa, imagens, Discover, aspeto nos resultados, sitemaps
   e indexação de cada página), Google Analytics (pesquisa orgânica e IA), PageSpeed (velocidade e Core Web Vitals)
   e a contagem própria do site (entradas de motores de busca e de assistentes de IA).
   Usado pela página do CRM (Marketing > SEO e IA) e pelo relatório em /api/relatorio/seo/. */
import { db } from './db';
import { hasGoogleKey, hasGa, serviceEmail, serviceProject, gscQuery, gscGet, gscInspect, gscSiteUrl, gaReport, rows, daysAgo, accessToken } from './google';
import { sourceName, AI_SOURCES } from './sources';
import { site } from '../../data/site';

export const BRAND = /mekie|mekei|meki planet/i;
const SEARCH = ['Google', 'Bing', 'DuckDuckGo', 'Ecosia', 'Yahoo', 'Brave'];
const AI_HOSTS = /chatgpt|openai|perplexity|gemini\.google|bard\.google|copilot|claude\.ai/i;

/** Origem de uma entrada: motor de busca, assistente de IA ou outra */
export const kindOf = (dim: string) => {
  const name = sourceName(dim === 'direto' ? '' : dim);
  if (AI_SOURCES.includes(name)) return { kind: 'ia', name };
  const other = /duckduckgo/i.test(dim) ? 'DuckDuckGo' : /ecosia/i.test(dim) ? 'Ecosia' : /yahoo/i.test(dim) ? 'Yahoo' : /search\.brave/i.test(dim) ? 'Brave' : '';
  if (SEARCH.includes(name) || other) return { kind: 'busca', name: other || name };
  return { kind: 'outro', name };
};

/* guarda resultados lentos (indexação, PageSpeed) na base de dados, para não repetir a cada visita */
async function cached<T>(key: string, maxAgeH: number, fresh: boolean, make: () => Promise<T>): Promise<{ data: T; at: string }> {
  const sql = await db();
  const [row] = await sql<any[]>`select value from settings where key = ${key}`;
  if (!fresh && row?.value?.at && Date.now() - new Date(row.value.at).getTime() < maxAgeH * 3600_000) return row.value;
  const value = { data: await make(), at: new Date().toISOString() };
  await sql`insert into settings (key, value) values (${key}, ${sql.json(value as any)}) on conflict (key) do update set value = excluded.value`;
  return value;
}

/** Corre tarefas com no máximo n ao mesmo tempo */
async function pool<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>) {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k]); }
  }));
  return out;
}

const sumRows = (r: any[]) => r.reduce((a, x) => ({ clicks: a.clicks + x.clicks, impressions: a.impressions + x.impressions }), { clicks: 0, impressions: 0 });
const tot = (r: any[]) => r[0] ?? { clicks: 0, impressions: 0, ctr: 0, position: 0 };

/* ---------- Search Console ---------- */
async function searchConsole() {
  const END = 3, P = 28;
  const cur = { startDate: daysAgo(END + P - 1), endDate: daysAgo(END) };
  const prev = { startDate: daysAgo(END + 2 * P - 1), endDate: daysAgo(END + P) };
  const year = { startDate: daysAgo(END + 364 - 1), endDate: daysAgo(END) };
  const [tNow, tPrev, days, months, queries, queriesPrev, pages, pagesPrev, countries, devices, appearance, imgNow, imgPrev, discover] = await Promise.all([
    gscQuery({ ...cur }),
    gscQuery({ ...prev }),
    gscQuery({ startDate: daysAgo(END + 16 * 7 - 1), endDate: daysAgo(END), dimensions: ['date'], rowLimit: 200 }),
    gscQuery({ startDate: daysAgo(END + 480), endDate: daysAgo(END), dimensions: ['date'], rowLimit: 500 }),
    gscQuery({ ...cur, dimensions: ['query'], rowLimit: 500 }),
    gscQuery({ ...prev, dimensions: ['query'], rowLimit: 500 }),
    gscQuery({ ...cur, dimensions: ['page'], rowLimit: 100 }),
    gscQuery({ ...prev, dimensions: ['page'], rowLimit: 100 }),
    gscQuery({ ...cur, dimensions: ['country'], rowLimit: 10 }),
    gscQuery({ ...cur, dimensions: ['device'], rowLimit: 5 }),
    gscQuery({ ...cur, dimensions: ['searchAppearance'], rowLimit: 20 }).catch(() => []),
    gscQuery({ ...cur, type: 'image' }).catch(() => []),
    gscQuery({ ...prev, type: 'image' }).catch(() => []),
    gscQuery({ ...cur, type: 'discover' }).catch(() => []),
  ]);
  /* semanas (segunda a domingo) e meses */
  const group = (r: any[], key: (d: string) => string) => {
    const m = new Map<string, { clicks: number; impressions: number }>();
    for (const d of r) {
      const k = key(d.keys[0]);
      const w = m.get(k) ?? { clicks: 0, impressions: 0 };
      w.clicks += d.clicks; w.impressions += d.impressions; m.set(k, w);
    }
    return [...m.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, w]) => ({ date, ...w }));
  };
  const weekOf = (d: string) => { const dt = new Date(`${d}T12:00:00Z`); dt.setUTCDate(dt.getUTCDate() - ((dt.getUTCDay() + 6) % 7)); return dt.toISOString().slice(0, 10); };
  const qPrev = new Map(queriesPrev.map((q: any) => [q.keys[0], q]));
  const pPrev = new Map(pagesPrev.map((q: any) => [q.keys[0], q]));
  const brand = queries.filter((q: any) => BRAND.test(q.keys[0]));
  const generic = queries.filter((q: any) => !BRAND.test(q.keys[0]));
  const brandPrev = queriesPrev.filter((q: any) => BRAND.test(q.keys[0]));
  const genericPrev = queriesPrev.filter((q: any) => !BRAND.test(q.keys[0]));
  /* CTR esperado por posição (média do comércio online), para apanhar títulos que não convencem */
  const expected = (p: number) => (p <= 1.5 ? 0.25 : p <= 2.5 ? 0.15 : p <= 3.5 ? 0.1 : p <= 5.5 ? 0.06 : p <= 10.5 ? 0.025 : 0.01);
  return {
    property: gscSiteUrl(),
    period: { ...cur }, previous: { ...prev },
    now: tot(tNow), prev: tot(tPrev),
    year: sumRows(months.filter((d: any) => d.keys[0] >= year.startDate)),
    weeks: group(days, weekOf),
    months: group(months, (d) => d.slice(0, 7)),
    firstDay: months[0]?.keys[0] ?? null,
    queries: queries.slice(0, 100).map((q: any) => ({ query: q.keys[0], clicks: q.clicks, impressions: q.impressions, ctr: q.ctr, position: q.position, before: qPrev.get(q.keys[0]) ? { clicks: qPrev.get(q.keys[0]).clicks, impressions: qPrev.get(q.keys[0]).impressions, position: qPrev.get(q.keys[0]).position } : null })),
    queriesCount: queries.length,
    newQueries: queries.filter((q: any) => !qPrev.has(q.keys[0])).length,
    lostQueries: queriesPrev.filter((q: any) => !queries.some((x: any) => x.keys[0] === q.keys[0])).slice(0, 20).map((q: any) => ({ query: q.keys[0], impressions: q.impressions, position: q.position })),
    chances: generic.filter((q: any) => q.position >= 4 && q.position <= 20 && q.impressions >= 10).sort((a: any, b: any) => b.impressions - a.impressions).slice(0, 25)
      .map((q: any) => ({ query: q.keys[0], impressions: q.impressions, clicks: q.clicks, position: q.position })),
    lowCtr: queries.filter((q: any) => q.position <= 10 && q.impressions >= 30 && q.ctr < expected(q.position) / 2).slice(0, 15)
      .map((q: any) => ({ query: q.keys[0], impressions: q.impressions, ctr: q.ctr, position: q.position, expected: expected(q.position) })),
    brand: { ...sumRows(brand), before: sumRows(brandPrev) },
    generic: { ...sumRows(generic), n: generic.length, before: { ...sumRows(genericPrev), n: genericPrev.length } },
    positions: {
      top3: queries.filter((q: any) => q.position <= 3).length,
      top10: queries.filter((q: any) => q.position <= 10).length,
      top20: queries.filter((q: any) => q.position <= 20).length,
      before: { top3: queriesPrev.filter((q: any) => q.position <= 3).length, top10: queriesPrev.filter((q: any) => q.position <= 10).length, top20: queriesPrev.filter((q: any) => q.position <= 20).length },
    },
    pages: pages.map((p: any) => ({ page: p.keys[0], clicks: p.clicks, impressions: p.impressions, ctr: p.ctr, position: p.position, before: pPrev.get(p.keys[0]) ? { clicks: pPrev.get(p.keys[0]).clicks, position: pPrev.get(p.keys[0]).position } : null })),
    countries: countries.map((c: any) => ({ country: c.keys[0], clicks: c.clicks, impressions: c.impressions, ctr: c.ctr, position: c.position })),
    devices: devices.map((c: any) => ({ device: c.keys[0], clicks: c.clicks, impressions: c.impressions, ctr: c.ctr, position: c.position })),
    appearance: appearance.map((a: any) => ({ type: a.keys[0], clicks: a.clicks, impressions: a.impressions, ctr: a.ctr, position: a.position })),
    images: { now: tot(imgNow), prev: tot(imgPrev) },
    discover: tot(discover),
  };
}

/* ---------- sitemaps e indexação de cada página (Inspeção de URL) ---------- */
async function indexing(fresh: boolean) {
  return cached('seo_index', 24, fresh, async () => {
    const sitemaps = await gscGet('sitemaps').then((d: any) => (d.sitemap ?? []).map((s: any) => ({
      path: s.path, lastSubmitted: s.lastSubmitted, lastDownloaded: s.lastDownloaded, pending: s.isPending, errors: Number(s.errors || 0), warnings: Number(s.warnings || 0),
      submitted: (s.contents ?? []).reduce((a: number, c: any) => a + Number(c.submitted || 0), 0),
    }))).catch((e) => ({ error: (e as Error).message }));
    /* páginas em português do sitemap (as outras línguas seguem as mesmas regras) */
    const xml = await fetch(`${site.url}/sitemap-0.xml`).then((r) => r.text()).catch(() => '');
    const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]).filter((u) => !/\/(en|es)\//.test(u)).slice(0, 80);
    const pages = await pool(urls, 5, async (url) => {
      try {
        const r: any = await gscInspect(url);
        const s = r.inspectionResult?.indexStatusResult ?? {};
        const rich = r.inspectionResult?.richResultsResult;
        return {
          url, verdict: s.verdict, state: s.coverageState, indexing: s.indexingState, robots: s.robotsTxtState, fetch: s.pageFetchState,
          lastCrawl: s.lastCrawlTime ?? null, googleCanonical: s.googleCanonical ?? null, userCanonical: s.userCanonical ?? null,
          rich: rich ? { verdict: rich.verdict, types: (rich.detectedItems ?? []).map((d: any) => ({ type: d.richResultType, issues: (d.items ?? []).flatMap((i: any) => (i.issues ?? []).map((x: any) => `${x.severity}: ${x.issueMessage}`)) })) } : null,
          mobile: r.inspectionResult?.mobileUsabilityResult?.verdict ?? null,
        };
      } catch (e) {
        return { url, error: (e as Error).message };
      }
    });
    if (pages.length && pages.every((p: any) => p.error)) throw new Error((pages[0] as any).error);
    return { sitemaps, pages };
  });
}

/* ---------- PageSpeed Insights (Lighthouse e dados reais do Chrome) ---------- */
async function pagespeed(fresh: boolean) {
  return cached('seo_pagespeed', 24, fresh, async () => {
    const targets = [['Página inicial', `${site.url}/`], ['Loja', `${site.url}/loja/`], ['Peça (Mala S)', `${site.url}/produto/mala-crochet-s-verde/`]];
    const out = await pool(targets, 3, async ([label, url]) => {
      const q = new URLSearchParams({ url, strategy: 'mobile', locale: 'pt' });
      for (const c of ['performance', 'seo', 'accessibility', 'best-practices']) q.append('category', c);
      /* sem chave, a quota é partilhada por toda a gente e esgota-se: usa PAGESPEED_API_KEY ou a conta de serviço */
      const headers: Record<string, string> = {};
      if (process.env.PAGESPEED_API_KEY) q.set('key', process.env.PAGESPEED_API_KEY);
      else if (hasGoogleKey()) headers.Authorization = `Bearer ${await accessToken().catch(() => '')}`;
      try {
        const res = await fetch(`https://www.googleapis.com/pagespeedonline/v5/runPagespeed?${q}`, { headers, signal: AbortSignal.timeout(90_000) });
        const d: any = await res.json();
        if (!res.ok) throw new Error(d.error?.message || `PageSpeed respondeu ${res.status}`);
        const cat = d.lighthouseResult?.categories ?? {};
        const audits = d.lighthouseResult?.audits ?? {};
        const field = d.loadingExperience?.metrics ?? d.originLoadingExperience?.metrics ?? {};
        const fm = (k: string) => field[k] ? { p75: field[k].percentile, category: field[k].category } : null;
        return {
          label, url,
          scores: Object.fromEntries(Object.entries(cat).map(([k, v]: any) => [k, Math.round((v.score ?? 0) * 100)])),
          lab: { lcp: audits['largest-contentful-paint']?.displayValue, cls: audits['cumulative-layout-shift']?.displayValue, tbt: audits['total-blocking-time']?.displayValue, fcp: audits['first-contentful-paint']?.displayValue },
          field: { source: d.loadingExperience?.metrics ? 'página' : d.originLoadingExperience?.metrics ? 'site' : null, lcp: fm('LARGEST_CONTENTFUL_PAINT_MS'), inp: fm('INTERACTION_TO_NEXT_PAINT'), cls: fm('CUMULATIVE_LAYOUT_SHIFT_SCORE') },
        };
      } catch (e) {
        return { label, url, error: (e as Error).message };
      }
    });
    /* tudo falhou (ex.: quota): não guarda, para tentar outra vez na próxima visita */
    if (out.every((x: any) => x.error)) throw new Error((out[0] as any).error);
    return out;
  });
}

/* ---------- Google Analytics: pesquisa orgânica e IA ---------- */
async function analytics() {
  const r = (days: number, offset = 0) => [{ startDate: `${days + offset}daysAgo`, endDate: offset ? `${offset + 1}daysAgo` : 'today' }];
  const metrics = [{ name: 'sessions' }, { name: 'engagedSessions' }, { name: 'ecommercePurchases' }, { name: 'purchaseRevenue' }];
  const [chNow, chPrev, src] = await Promise.all([
    gaReport({ dateRanges: r(28), dimensions: [{ name: 'sessionDefaultChannelGroup' }], metrics }),
    gaReport({ dateRanges: r(28, 28), dimensions: [{ name: 'sessionDefaultChannelGroup' }], metrics }),
    gaReport({ dateRanges: r(90), dimensions: [{ name: 'sessionSource' }], metrics, limit: 200 }),
  ]);
  const pick = (rep: any, ch: string) => rows(rep).find((x) => x.sessionDefaultChannelGroup === ch) ?? { sessions: 0, engagedSessions: 0, ecommercePurchases: 0, purchaseRevenue: 0 };
  const all = (rep: any) => rows(rep).reduce((a, x) => a + x.sessions, 0);
  return {
    organic: { now: pick(chNow, 'Organic Search'), prev: pick(chPrev, 'Organic Search') },
    shopping: { now: pick(chNow, 'Organic Shopping'), prev: pick(chPrev, 'Organic Shopping') },
    totalSessions: { now: all(chNow), prev: all(chPrev) },
    aiSources90d: rows(src).filter((x) => AI_HOSTS.test(x.sessionSource)),
    searchSources90d: rows(src).filter((x) => /google|bing|duckduckgo|ecosia|yahoo|brave/i.test(x.sessionSource) && !/ads|gemini/i.test(x.sessionSource)).slice(0, 10),
  };
}

/* ---------- contagem própria: entradas de pesquisa e de IA, por semana ---------- */
async function ownVisits() {
  const sql = await db();
  const raw = await sql<any[]>`select date_trunc('week', day)::date::text as week, dim, sum(n)::int as n from stats
    where metric = 'entrada' and day > (now() at time zone 'Europe/Lisbon')::date - 112 group by 1, 2`;
  const weekly = new Map<string, { busca: number; ia: number; total: number }>();
  const byName: Record<'busca' | 'ia', Record<string, number>> = { busca: {}, ia: {} };
  for (const r of raw) {
    const w = weekly.get(r.week) ?? { busca: 0, ia: 0, total: 0 };
    const k = kindOf(r.dim);
    w.total += r.n;
    if (k.kind !== 'outro') { w[k.kind as 'busca' | 'ia'] += r.n; byName[k.kind as 'busca' | 'ia'][k.name] = (byName[k.kind as 'busca' | 'ia'][k.name] ?? 0) + r.n; }
    weekly.set(r.week, w);
  }
  const weeks = [...weekly.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, w]) => ({ date, ...w }));
  const sales = await sql<any[]>`select coalesce(utm->>'source', utm->>'ref', '') as src, count(*)::int as n, coalesce(sum(coalesce(charged, total) - refunded), 0)::float as v
    from orders where status in ('paga','enviada','entregue') and source = 'site' and created_at > now() - interval '112 days' group by 1`;
  const salesBy = (kind: string) => sales.filter((s) => kindOf(s.src).kind === kind).reduce((a, s) => ({ n: a.n + s.n, v: a.v + s.v }), { n: 0, v: 0 });
  /* páginas onde entra quem vem de pesquisa ou de IA não estão na contagem própria: ficam no Search Console e no Analytics */
  return { weeks, byName, sales: { search: salesBy('busca'), ai: salesBy('ia') } };
}

export type SeoReport = Awaited<ReturnType<typeof seoReport>>;

/** Junta tudo. Cada parte que falhar fica com o erro, sem estragar as outras. */
export async function seoReport(opts: { fresh?: boolean; slow?: boolean } = {}) {
  const safe = async <T>(f: () => Promise<T>) => { try { return { ok: true as const, data: await f() }; } catch (e) { return { ok: false as const, error: (e as Error).message }; } };
  const google = hasGoogleKey();
  const [gsc, idx, psi, ga, own] = await Promise.all([
    google ? safe(searchConsole) : Promise.resolve({ ok: false as const, error: 'Falta GOOGLE_SERVICE_ACCOUNT' }),
    google && opts.slow !== false ? safe(async () => { const v = await indexing(Boolean(opts.fresh)); return { ...v.data, at: v.at }; }) : Promise.resolve(null),
    opts.slow !== false ? safe(async () => { const v = await pagespeed(Boolean(opts.fresh)); return { items: v.data, at: v.at }; }) : Promise.resolve(null),
    hasGa() ? safe(analytics) : Promise.resolve({ ok: false as const, error: 'Google Analytics por ligar' }),
    safe(ownVisits),
  ]);
  return { generatedAt: new Date().toISOString(), serviceEmail: serviceEmail(), serviceProject: serviceProject(), gsc, indexing: idx, pagespeed: psi, analytics: ga, own };
}
