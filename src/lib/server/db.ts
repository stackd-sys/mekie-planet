/* Esquema da base de dados do CRM. É criado sozinho no primeiro pedido, por isso não há passos manuais. */
import { sql } from './sql';
import { allProducts as products } from '../../data/products';
import { site } from '../../data/site';

const SCHEMA = /* sql */ `
create table if not exists products_state (
  id integer primary key,
  slug text not null,
  name text not null,
  color text not null default '',
  price numeric(10,2) not null,
  stock integer,
  size_stock jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists customers (
  id serial primary key,
  email text not null unique,
  name text not null default '',
  phone text not null default '',
  nif text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create sequence if not exists order_number_seq start 1001;

create table if not exists orders (
  id serial primary key,
  number text not null unique,
  customer_id integer references customers(id),
  email text not null,
  name text not null default '',
  phone text not null default '',
  nif text not null default '',
  address jsonb,
  lines jsonb not null,
  subtotal numeric(10,2) not null,
  discount numeric(10,2) not null default 0,
  discount_code text not null default '',
  shipping numeric(10,2) not null default 0,
  gift_code text not null default '',
  gift_amount numeric(10,2) not null default 0,
  total numeric(10,2) not null,
  status text not null default 'pendente',
  tracking text not null default '',
  customer_notes text not null default '',
  notes text not null default '',
  stock_applied boolean not null default false,
  source text not null default 'site',
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  shipped_at timestamptz,
  delivered_at timestamptz
);
alter table orders add column if not exists utm jsonb;
alter table orders add column if not exists stripe_session text not null default '';
alter table orders add column if not exists payment_method text not null default '';
alter table orders add column if not exists stripe_payment_intent text not null default '';
alter table orders add column if not exists refunded numeric(10,2) not null default 0;
/* língua em que o cliente comprou: os emails seguem nessa língua */
alter table orders add column if not exists lang text not null default 'pt';
/* packs da promoção: desconto e nome dos packs */
alter table orders add column if not exists pack_discount numeric(10,2) not null default 0;
alter table orders add column if not exists pack_label text not null default '';
/* campanhas agendadas no CRM: saem sozinhas à hora marcada */
create table if not exists campaign_schedule (
  campaign text primary key,
  send_at timestamptz not null,
  created_by text not null default '',
  created_at timestamptz not null default now(),
  done_at timestamptz,
  result text not null default ''
);
/* finanças: despesas e receitas registadas à mão (as vendas vêm das encomendas) */
create table if not exists finance_entries (
  id serial primary key,
  kind text not null default 'despesa',
  day date not null,
  category text not null default '',
  description text not null default '',
  amount numeric(10,2) not null,
  created_by text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists finance_entries_day on finance_entries (day);
/* calendário de marketing: o que já foi publicado */
create table if not exists marketing_done (
  id text primary key,
  done_at timestamptz not null default now(),
  by text not null default ''
);
/* calendário de marketing: aprovação dos posts por cada conta do CRM. version guarda a versão do post aprovada
   (legenda e ficheiros): se o post mudar depois, a aprovação deixa de contar */
create table if not exists marketing_approvals (
  id text not null,
  email text not null,
  version text not null default '',
  approved_at timestamptz not null default now(),
  primary key (id, email)
);
/* calendário de marketing: publicações mudadas de dia ou de hora no CRM (por cima do que está no código) */
create table if not exists marketing_moves (
  id text primary key,
  date date not null,
  time text not null,
  by text not null default '',
  moved_at timestamptz not null default now()
);
/* dívidas e empréstimos da marca (não contam nas despesas): o valor em dívida e os pagamentos que o vão abatendo */
create table if not exists finance_debts (
  id serial primary key,
  creditor text not null default '',
  description text not null default '',
  amount numeric(10,2) not null,
  day date not null,
  created_by text not null default '',
  created_at timestamptz not null default now()
);
create table if not exists finance_debt_payments (
  id serial primary key,
  debt_id integer not null references finance_debts(id) on delete cascade,
  day date not null,
  amount numeric(10,2) not null,
  note text not null default '',
  created_by text not null default '',
  created_at timestamptz not null default now()
);
/* campanhas da newsletter: quem já recebeu cada uma (para nunca sair duas vezes) */
create table if not exists campaign_sends (
  campaign text not null,
  email text not null,
  sent_at timestamptz not null default now(),
  primary key (campaign, email)
);
/* checkout abandonado: endereço da página de pagamento e quando saiu o email de lembrete */
alter table orders add column if not exists stripe_url text not null default '';
alter table orders add column if not exists recovery_sent_at timestamptz;
/* para oferecer: vai embrulhado, com um cartão escrito à mão com esta mensagem */
alter table orders add column if not exists gift_wrap boolean not null default false;
/* peças que a pessoa experimentou no provador nesta visita (ids), para medir se o provador vende */
alter table orders add column if not exists tryon jsonb;
alter table orders add column if not exists gift_note text not null default '';
/* pedido de avaliação: sai uma vez, uns dias depois da entrega, com um link pessoal */
alter table orders add column if not exists review_token text not null default '';
alter table orders add column if not exists review_asked_at timestamptz;
/* encomenda alterada depois de paga: quanto o cliente pagou de facto (vazio = o total) */
alter table orders add column if not exists charged numeric(10,2);
/* avaliações dos clientes (com foto opcional): só aparecem no site depois de aprovadas no CRM */
create table if not exists reviews (
  id serial primary key,
  order_number text not null,
  product text not null,
  author text not null default '',
  rating int not null,
  text text not null default '',
  photo bytea,
  photo_type text not null default '',
  lang text not null default 'pt',
  status text not null default 'pendente',
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by text not null default '',
  unique (order_number, product)
);
create index if not exists orders_created on orders (created_at desc);
create index if not exists orders_email on orders (email);

create table if not exists order_events (
  id serial primary key,
  order_id integer not null references orders(id) on delete cascade,
  at timestamptz not null default now(),
  text text not null,
  by text not null default ''
);

create table if not exists returns (
  id serial primary key,
  order_id integer not null references orders(id) on delete cascade,
  kind text not null,
  items jsonb not null,
  reason text not null default '',
  refund numeric(10,2) not null default 0,
  restock boolean not null default true,
  restocked boolean not null default false,
  status text not null default 'pedido',
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists subscribers (
  email text primary key,
  created_at timestamptz not null default now(),
  source text not null default '',
  page text not null default '',
  consent text not null default '',
  unsubscribed_at timestamptz
);
alter table subscribers add column if not exists token text not null default md5(random()::text || clock_timestamp()::text);
alter table subscribers add column if not exists lang text not null default 'pt';

create table if not exists discount_codes (
  code text primary key,
  kind text not null default 'percent',
  value numeric(10,2) not null,
  welcome boolean not null default false,
  active boolean not null default true,
  starts_at date,
  ends_at date,
  max_uses integer,
  once_per_email boolean not null default true,
  min_subtotal numeric(10,2) not null default 0,
  notes text not null default '',
  created_at timestamptz not null default now()
);

alter table discount_codes add column if not exists excluded_categories text[] not null default '{}';

create table if not exists code_uses (
  id serial primary key,
  code text not null,
  email text not null,
  order_number text not null default '',
  at timestamptz not null default now()
);
create index if not exists code_uses_code on code_uses (code, email);

create table if not exists gift_cards (
  code text primary key,
  value numeric(10,2) not null,
  balance numeric(10,2) not null,
  created_at timestamptz not null default now(),
  expires_at date not null,
  buyer text not null default '',
  recipient_name text not null default '',
  recipient_email text not null default '',
  message text not null default '',
  order_number text not null default '',
  sent_at timestamptz,
  notes text not null default ''
);

create table if not exists gift_movements (
  id serial primary key,
  code text not null references gift_cards(code) on delete cascade,
  amount numeric(10,2) not null,
  order_number text not null default '',
  note text not null default '',
  at timestamptz not null default now()
);

create table if not exists notify_requests (
  id serial primary key,
  email text not null,
  product text not null,
  size text not null default '',
  page text not null default '',
  created_at timestamptz not null default now(),
  notified_at timestamptz
);
alter table notify_requests add column if not exists lang text not null default 'pt';

-- contagem anónima de visitas (sem cookies, sem IP, sem identificadores): só totais por dia
create table if not exists stats (
  day date not null,
  metric text not null,
  dim text not null,
  consent text not null,
  n integer not null default 0,
  primary key (day, metric, dim, consent)
);

create table if not exists admin_tokens (
  hash text primary key,
  email text not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

-- notificações da app do CRM: um registo por aparelho (telemóvel, computador)
create table if not exists push_subs (
  endpoint text primary key,
  keys jsonb not null,
  email text not null,
  device text not null default '',
  prefs jsonb not null default '{}',
  created_at timestamptz not null default now(),
  last_ok timestamptz
);

-- tentativas de subscrição (newsletter e avisos), para travar bots; o endereço de rede só fica como código diário
create table if not exists signup_attempts (
  id bigserial primary key,
  ip_hash text not null,
  email_domain text not null default '',
  blocked text not null default '',
  at timestamptz not null default now()
);

-- valores internos guardados pelo próprio CRM (ex.: chaves das notificações)
create table if not exists settings (
  key text primary key,
  value jsonb not null
);

create table if not exists admin_sessions (
  hash text primary key,
  email text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
`;

let ready: Promise<void> | null = null;

async function setup() {
  const db = sql();
  await db.unsafe(SCHEMA);
  /* produtos que ainda não estão no CRM entram com os valores do código */
  const known = new Set((await db<{ id: number }[]>`select id from products_state`).map((r) => r.id));
  for (const p of products.filter((x) => !known.has(x.id))) {
    await db`
      insert into products_state ${db({
        id: p.id,
        slug: p.slug,
        name: p.name,
        color: p.color,
        price: p.regularPrice,
        stock: p.sizeStock ? null : p.stock ?? null,
        size_stock: p.sizeStock ? db.json(p.sizeStock) : null,
      } as Record<string, unknown>)}
      on conflict (id) do nothing`;
  }
  /* o código de boas-vindas da newsletter */
  await db`
    insert into discount_codes (code, kind, value, welcome, once_per_email, notes)
    values (${site.welcomeCode}, 'percent', ${site.welcomeDiscount}, true, true, 'Boas-vindas da newsletter')
    on conflict (code) do nothing`;
  /* código de Natal da newsletter: -15% até 14 de dezembro, uma vez por pessoa (cada encomenda só leva um código) */
  await db`
    insert into discount_codes (code, kind, value, welcome, once_per_email, ends_at, notes)
    values ('NATAL15', 'percent', 15, false, true, '2026-12-14', 'Newsletter de Natal: não acumula com outros códigos')
    on conflict (code) do nothing`;
  /* as malas não levam o NATAL15 (uma só vez: depois manda o que estiver no CRM) */
  const [first] = await db`insert into settings (key, value) values ('mig_natal15_malas', ${db.json({ at: new Date().toISOString() })}) on conflict (key) do nothing returning key`;
  if (first) await db`update discount_codes set excluded_categories = '{malas}' where code = 'NATAL15'`;
}

/** Cliente da base de dados com o esquema garantido. */
export async function db() {
  if (!ready) ready = setup().catch((e) => { ready = null; throw e; });
  await ready;
  return sql();
}
