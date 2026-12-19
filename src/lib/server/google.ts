/* Google Analytics 4 (Data API) com uma conta de serviço, só leitura.
   Variáveis: GA4_PROPERTY_ID (número da propriedade) e GOOGLE_SERVICE_ACCOUNT (o JSON da chave, ou em base64). */
import { createSign } from 'node:crypto';

export const hasGa = () => Boolean(process.env.GA4_PROPERTY_ID && process.env.GOOGLE_SERVICE_ACCOUNT);
export const hasGoogleKey = () => Boolean(process.env.GOOGLE_SERVICE_ACCOUNT);

type Key = { client_email: string; private_key: string; project_id?: string };
let token: { value: string; exp: number } | null = null;

function key(): Key {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT || '';
  return JSON.parse(raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8'));
}

export async function accessToken() {
  if (token && token.exp > Date.now() + 60_000) return token.value;
  const k = key();
  const now = Math.floor(Date.now() / 1000);
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
    iss: k.client_email, scope: 'openid https://www.googleapis.com/auth/analytics.readonly https://www.googleapis.com/auth/webmasters.readonly',
    aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600,
  })}`;
  const sig = createSign('RSA-SHA256').update(unsigned).sign(k.private_key, 'base64url');
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${sig}` }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`Google recusou a chave: ${data.error_description || data.error}`);
  token = { value: data.access_token, exp: Date.now() + data.expires_in * 1000 };
  return token.value;
}

const cache = new Map<string, { at: number; data: any }>();

/** Relatório do GA4. Fica em memória 10 minutos. */
export async function gaReport(body: Record<string, unknown>) {
  const id = JSON.stringify(body);
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < 600_000) return hit.data;
  const res = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${process.env.GA4_PROPERTY_ID}:runReport`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await accessToken()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || `Google Analytics respondeu ${res.status}`);
  cache.set(id, { at: Date.now(), data });
  return data;
}

/** Linhas do relatório como objetos { dimensão: valor, métrica: número } */
export function rows(report: any): Record<string, any>[] {
  const dims = (report.dimensionHeaders ?? []).map((h: any) => h.name);
  const mets = (report.metricHeaders ?? []).map((h: any) => h.name);
  return (report.rows ?? []).map((r: any) => ({
    ...Object.fromEntries(dims.map((d: string, i: number) => [d, r.dimensionValues[i].value])),
    ...Object.fromEntries(mets.map((m: string, i: number) => [m, Number(r.metricValues[i].value)])),
  }));
}

export const range = (days: number) => [{ startDate: `${days}daysAgo`, endDate: 'today' }];

/* ---------- Google Search Console (Search Analytics), com a mesma conta de serviço ----------
   A conta de serviço tem de ser utilizadora da propriedade no Search Console (autorização Restrita chega).
   Propriedade: GSC_SITE, ou a de domínio (sc-domain:mekie-planet.com) e, se não der, a de prefixo de URL. */

/** Email da conta de serviço, para juntar como utilizador no Search Console */
export function serviceEmail() {
  try { return key().client_email; } catch { return ''; }
}

/** Projeto da Google Cloud da conta de serviço (para o link de ativar a API) */
export function serviceProject() {
  try { return key().project_id || ''; } catch { return ''; }
}

let gscSite = '';
const SITES = () => [process.env.GSC_SITE, 'sc-domain:mekie-planet.com', 'https://mekie-planet.com/'].filter(Boolean) as string[];

/** Consulta do Search Console. Fica em memória 30 minutos (os dados só mudam uma vez por dia). */
export async function gscQuery(body: Record<string, unknown>) {
  const id = 'gsc' + JSON.stringify(body);
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < 1_800_000) return hit.data as any[];
  const tok = await accessToken();
  let lastError = '';
  for (const site of gscSite ? [gscSite] : SITES()) {
    const res = await fetch(`https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/searchAnalytics/query`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataState: 'all', ...body }),
    });
    const data = await res.json();
    if (res.ok) {
      gscSite = site;
      const out = (data.rows ?? []) as any[];
      cache.set(id, { at: Date.now(), data: out });
      return out;
    }
    lastError = data.error?.message || `Search Console respondeu ${res.status}`;
    console.error(`[Mekie] Search Console (${site}) respondeu ${res.status}: ${lastError}`);
    if (res.status !== 403 && res.status !== 404) break;
  }
  throw new Error(lastError);
}

/** Data (AAAA-MM-DD) de há n dias */
export const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);

/** Propriedade do Search Console que respondeu (depois da primeira consulta) */
export const gscSiteUrl = () => gscSite;

/** Leitura simples da propriedade (ex.: 'sitemaps') */
export async function gscGet(path: string) {
  if (!gscSite) await gscQuery({ startDate: daysAgo(10), endDate: daysAgo(3) });
  const res = await fetch(`https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(gscSite)}/${path}`, {
    headers: { Authorization: `Bearer ${await accessToken()}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || `Search Console respondeu ${res.status}`);
  return data;
}

/** Inspeção de URL: se a página está no índice do Google, quando foi visitada e que resultados ricos tem */
export async function gscInspect(url: string) {
  if (!gscSite) await gscQuery({ startDate: daysAgo(10), endDate: daysAgo(3) });
  const res = await fetch('https://searchconsole.googleapis.com/v1/urlInspection/index:inspect', {
    method: 'POST',
    headers: { Authorization: `Bearer ${await accessToken()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ inspectionUrl: url, siteUrl: gscSite, languageCode: 'pt-PT' }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || `Inspeção respondeu ${res.status}`);
  return data;
}
