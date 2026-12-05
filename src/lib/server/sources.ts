/* Nomes simples para a origem das visitas e das vendas (utm_source ou o site de onde vieram). */
const NAMES: [RegExp, string][] = [
  [/^(fb|facebook|m\.facebook\.com|l\.facebook\.com|lm\.facebook\.com|facebook\.com)$/i, 'Facebook'],
  [/^(ig|instagram|l\.instagram\.com|instagram\.com)$/i, 'Instagram'],
  [/^(an|audience_network)$/i, 'Meta (outras apps)'],
  [/^(msg|messenger)$/i, 'Messenger'],
  [/^(threads|threads\.net)$/i, 'Threads'],
  [/^(chatgpt\.com|chat\.openai\.com|chatgpt)$/i, 'ChatGPT'],
  [/^(perplexity\.ai|www\.perplexity\.ai|perplexity)$/i, 'Perplexity'],
  [/^(gemini\.google\.com|bard\.google\.com|gemini)$/i, 'Gemini'],
  [/^(copilot\.microsoft\.com|copilot)$/i, 'Copilot'],
  [/^(claude\.ai|claude)$/i, 'Claude'],
  [/^(google|www\.google\.[a-z.]+|google\.[a-z.]+)$/i, 'Google'],
  [/^(tiktok|tiktok\.com)$/i, 'TikTok'],
  [/^newsletter$/i, 'Newsletter'],
  [/^(bing|bing\.com)$/i, 'Bing'],
  [/^(direto|direct)$/i, 'Direto ou sem cookies'],
];
export const sourceName = (s: string | null | undefined) => {
  const v = String(s ?? '').trim();
  if (!v) return 'Direto ou sem cookies';
  return NAMES.find(([re]) => re.test(v))?.[1] ?? v;
};
/* tipo de tráfego pelo utm_medium */
export const mediumName = (m: string | null | undefined) => {
  const v = String(m ?? '').toLowerCase();
  if (!v) return '';
  if (/^(cpc|ppc|paid|paid_social|paidsocial|ads?)$/.test(v)) return 'Anúncio';
  if (/^(email|newsletter)$/.test(v)) return 'Email';
  if (/^(social|organic_social|bio|story|stories|post)$/.test(v)) return 'Redes (sem pagar)';
  if (/^(influencer|parceria|affiliate)$/.test(v)) return 'Parceria';
  return v;
};

/** Assistentes de IA (para medir o GEO: visitas que vêm de respostas de IA) */
export const AI_SOURCES = ['ChatGPT', 'Perplexity', 'Gemini', 'Copilot', 'Claude'];
