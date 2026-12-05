/* Calendário de marketing da Mekie (dezembro de 2026 a fevereiro de 2027) e regras de publicação.
   Cada entrada diz o dia, a hora, o canal, o que publicar, que criativo fazer, o objetivo e o número a ver depois.
   As horas são as que costumam funcionar para marcas de moda em Portugal; confirmem com as estatísticas do
   Instagram (Profissional > Estatísticas > Seguidores > Horas mais ativas) e ajustem. */

import { socialPosts, type SocialFormat } from './social-posts';

export type Channel = 'reel' | 'post' | 'carrossel' | 'stories' | 'newsletter' | 'anuncios' | 'site';
export type PlanItem = {
  id: string; date: string; time: string; channel: Channel;
  title: string; creative: string; copy: string; goal: string; kpi: string;
};

export const CHANNEL: Record<Channel, { label: string; color: string }> = {
  reel: { label: 'Reel', color: '#7b3fbf' },
  post: { label: 'Post', color: '#2f67a8' },
  carrossel: { label: 'Carrossel', color: '#1d7f8c' },
  stories: { label: 'Stories', color: '#c2410c' },
  newsletter: { label: 'Newsletter', color: '#1f7a4d' },
  anuncios: { label: 'Anúncios', color: '#b3261e' },
  site: { label: 'Site e loja', color: '#5c5c5c' },
};

const base: PlanItem[] = [
  /* ---------------- Fim da Black Friday e arranque do Natal ---------------- */
  { id: 'd1130a', date: '2026-11-30', time: '12:30', channel: 'stories', title: 'Últimas horas da Black Friday',
    creative: '3 stories: (1) foto do hoodie com o autocolante de contagem decrescente até às 23:59; (2) os packs com o preço; (3) sticker de link para a loja.',
    copy: 'Acaba hoje à meia-noite. Depois volta tudo ao preço normal.', goal: 'Vendas de última hora', kpi: 'Toques no link e vendas do dia' },
  { id: 'd1130b', date: '2026-11-30', time: '23:59', channel: 'anuncios', title: 'Desligar os anúncios da Black Friday',
    creative: 'Nenhum.', copy: 'Confirmem que a campanha de compras acaba a 1 de dezembro e que nenhum anúncio fala em -15% a partir de dia 1.', goal: 'Não gastar em anúncios com preços errados', kpi: 'Campanhas BF desligadas' },
  { id: 'd1201a', date: '2026-12-01', time: '12:30', channel: 'carrossel', title: 'Prazos de Natal',
    creative: '4 imagens com fundo da cor da marca e texto grande: (1) "Prazos de Natal"; (2) Portugal: até 14 de dezembro; (3) Personalizados (scrunchie e malas): até 4 de dezembro; (4) Cartão presente: até dia 24, chega por email.',
    copy: 'Para chegar antes do Natal, encomenda até estas datas. Guarda este post para não te esqueceres.', goal: 'Criar urgência certa para todo o mês', kpi: 'Guardados e partilhas' },
  { id: 'd1201b', date: '2026-12-01', time: '09:00', channel: 'anuncios', title: 'Lançar duas campanhas de Natal',
    creative: 'Reaproveitem o vídeo das malas e o anúncio Ju e Gonçalo; façam 1 imagem nova 4:5 com "Chega antes do Natal: encomenda até 14 de dezembro".',
    copy: 'Campanha A (contactos, formulário da Meta, 5€/dia, contínua). Campanha B (vendas, só para quem já visitou o site ou interagiu, 3€/dia, até 14 de dezembro).',
    goal: 'Contactos para a newsletter e vendas de quem já conhece a marca', kpi: 'Custo por contacto até 2,50€; custo por carrinho' },
  { id: 'd1203', date: '2026-12-03', time: '19:30', channel: 'reel', title: 'Como nasce uma mala de crochet',
    creative: 'Vídeo vertical 9:16, 15 a 20 segundos: mãos a fazer crochet em aceleração, a mala a ganhar forma, o anel a ser colocado, a mala pronta numa mão. Som em tendência, texto: "Isto demora horas. E vale cada ponto."',
    copy: 'Cada mala Mekie é feita à mão, uma a uma. Escolhe a cor da tua (link na bio).', goal: 'Mostrar o trabalho manual (valor e confiança)', kpi: 'Visualizações, guardados e partilhas' },
  { id: 'd1204', date: '2026-12-04', time: '12:30', channel: 'stories', title: 'Último dia para os personalizados chegarem no Natal',
    creative: '2 stories: a pré-visualização de cores do site (gravação de ecrã) e uma mala pronta. Sticker de link para a mala personalizada.',
    copy: 'Hoje é o último dia para o scrunchie e a mala personalizados chegarem antes do Natal.', goal: 'Vendas de personalizados', kpi: 'Toques no link' },
  { id: 'd1206', date: '2026-12-06', time: '11:00', channel: 'newsletter', title: 'Guia de prendas Mekie',
    creative: 'Email com 4 blocos por orçamento: até 20€ (scrunchie, meias), até 35€ (malas, caps, bucket hat), até 70€ (hoodies) e o cartão presente. Link para o artigo do blog.',
    copy: 'Assunto: "Prendas que não vão parar ao fundo da gaveta". Pré-visualização: "Ideias de 15€ a 70€, todas a chegar antes do Natal."', goal: 'Vendas de prendas', kpi: '% que visitou o site e vendas' },

  { id: 'd1211', date: '2026-12-11', time: '12:30', channel: 'stories', title: 'Caixa de perguntas',
    creative: 'Sticker de perguntas "Pergunta-nos tudo sobre tamanhos, prazos e prendas". Respondam com vídeo curto ou print.',
    copy: 'Respondemos a tudo hoje.', goal: 'Proximidade e dúvidas que travam compras', kpi: 'Número de perguntas' },
  { id: 'd1213', date: '2026-12-13', time: '11:00', channel: 'newsletter', title: 'Último dia amanhã (Portugal)',
    creative: 'Email curto: foto de abertura, "Amanhã é o último dia para chegar antes do Natal", 3 peças mais vendidas e o cartão presente como plano B.',
    copy: 'Assunto: "Amanhã é o último dia". Pré-visualização: "Para chegar antes do Natal em Portugal."', goal: 'Vendas antes do prazo', kpi: '% que visitou e vendas' },

  { id: 'd1214a', date: '2026-12-14', time: '12:30', channel: 'stories', title: 'Hoje é o último dia',
    creative: '3 stories com contagem decrescente até às 23:59, uma peça por story, link em todas.',
    copy: 'Último dia para receberes antes do Natal em Portugal.', goal: 'Vendas', kpi: 'Toques no link' },
  { id: 'd1214b', date: '2026-12-14', time: '23:59', channel: 'anuncios', title: 'Trocar os anúncios para o cartão presente',
    creative: 'Imagem 4:5 do cartão presente com o texto "Chega por email em minutos".',
    copy: 'Desliguem a campanha de vendas de Natal e criem uma de 3€/dia (15 a 24 de dezembro) só com o cartão presente, para quem já conhece a marca.', goal: 'Vendas depois do prazo de envio', kpi: 'Cartões vendidos' },
  { id: 'd1217', date: '2026-12-17', time: '19:30', channel: 'reel', title: 'Como chega a tua encomenda',
    creative: 'Vídeo 9:16 de embrulho: dobrar o hoodie, papel de seda, nota escrita à mão, fechar a caixa. 12 a 15 segundos, plano de cima.',
    copy: 'Cada encomenda sai daqui embrulhada à mão.', goal: 'Confiança e desejo', kpi: 'Guardados e partilhas' },
  { id: 'd1220', date: '2026-12-20', time: '11:00', channel: 'newsletter', title: 'Ainda vais a tempo: cartão presente',
    creative: 'Email de uma só peça: o cartão presente, como funciona em 3 passos, botão grande.',
    copy: 'Assunto: "Ainda vais a tempo". Pré-visualização: "O cartão presente chega por email em minutos."', goal: 'Vendas de última hora', kpi: 'Cartões vendidos' },
  { id: 'd1221', date: '2026-12-21', time: '12:30', channel: 'carrossel', title: 'Como vestir por camadas (artigo novo no blog)',
    creative: 'Usem a foto da pilha de roupa (bucket hat, t-shirts, crewneck, hoodie) e 3 looks de camadas, um por imagem.',
    copy: 'T-shirt, crewneck e hoodie: o inverno resolve-se por camadas. Guia completo no blog (link na bio).', goal: 'Tráfego para o blog e SEO', kpi: 'Guardados e visitas ao artigo' },

  { id: 'd1228', date: '2026-12-28', time: '12:30', channel: 'post', title: 'Look para a passagem de ano (artigo novo no blog)',
    creative: 'Foto de um look Mekie à noite (hoodie ou crewneck com casaco por cima), luzes ao fundo.',
    copy: 'Passagem de ano descontraída: o guia está no blog.', goal: 'Tráfego para o blog', kpi: 'Visitas ao artigo' },
  { id: 'd1230', date: '2026-12-30', time: '19:00', channel: 'newsletter', title: 'O nosso ano (carta)',
    creative: 'A carta da marca que escrevemos (sem descontos), com fotos do ano e o que vem em 2027 (votação de cores das malas).',
    copy: 'Assunto: "Isto não é uma montra". Pré-visualização: "É uma carta para quem chegou primeiro."', goal: 'Relação e respostas', kpi: 'Respostas ao email e votos' },
  { id: 'd1231', date: '2026-12-31', time: '18:00', channel: 'stories', title: 'Bom ano, bro',
    creative: 'Story simples com o logótipo e fogo de artifício, ou um vídeo vosso.',
    copy: 'Bom ano. O básico nunca falha.', goal: 'Presença', kpi: 'Respostas' },

  /* ---------------- Janeiro: contactos baratos e conteúdo de marca ---------------- */
  { id: 'j0104b', date: '2027-01-04', time: '09:00', channel: 'anuncios', title: 'Janeiro: o mês mais barato para anunciar',
    creative: '2 vídeos novos de 7 a 12 segundos (pessoas a usar, peça nos primeiros 2 segundos) e 1 imagem 4:5.',
    copy: 'Depois das festas o custo por mil impressões cai. Campanha de contactos (formulário) a 5€/dia todo o mês e campanha de seguidores ou vídeo a 2€/dia.', goal: 'Construir a lista e a audiência para a primavera', kpi: 'Custo por contacto e custo por seguidor' },
  { id: 'j0106', date: '2027-01-06', time: '12:30', channel: 'stories', title: 'Dia de Reis',
    creative: 'Story com o cartão presente e uma coroa desenhada.', copy: 'Ainda há Reis por oferecer. O cartão presente chega por email.', goal: 'Vendas de cartões', kpi: 'Toques no link' },
  { id: 'j0107', date: '2027-01-07', time: '19:30', channel: 'reel', title: 'A preparar o que vem aí',
    creative: 'Bastidores 9:16: esboços de bordados, novelos de cores novas, mãos a trabalhar. Sem mostrar o produto final.',
    copy: 'Vem aí uma cor nova. Qual achas que é? 👀', goal: 'Curiosidade e comentários', kpi: 'Comentários' },
  { id: 'j0110', date: '2027-01-10', time: '11:00', channel: 'newsletter', title: 'Ajuda-nos a escolher a próxima cor',
    creative: 'Email com a votação de cores das malas (botões de cor), uma foto das malas atuais.',
    copy: 'Assunto: "Escolhe tu a próxima cor". Pré-visualização: "A cor que ganhar, vês primeiro."', goal: 'Interação e acesso antecipado', kpi: 'Votos (respostas)' },
  { id: 'j0112', date: '2027-01-12', time: '19:30', channel: 'carrossel', title: 'Como lavar para o bordado durar anos',
    creative: '5 imagens com ícones: do avesso, até 40 °C, sem secar na máquina, passar do avesso, malas lavadas à mão.',
    copy: 'O teu Mekie vai durar muito se fizeres isto. Guarda.', goal: 'Confiança na qualidade', kpi: 'Guardados' },
  { id: 'j0114', date: '2027-01-14', time: '19:30', channel: 'reel', title: 'O que cabe na mala S',
    creative: 'Vídeo 9:16 de 10 segundos: tirar da mala S o telemóvel, a carteira e um gloss, um a um, em cortes rápidos.',
    copy: 'Cabe o básico: telemóvel, carteira e aquele gloss.', goal: 'Vendas de malas', kpi: 'Visualizações e toques no link' },
  { id: 'j0118a', date: '2027-01-18', time: '12:30', channel: 'post', title: 'Blue Monday: Mekie bro, ‘ta-se bem?',
    creative: 'Imagem só com texto grande na fonte da marca: "Mekie bro, ‘ta-se bem?" em fundo amarelo pastel.',
    copy: 'Dizem que hoje é o dia mais triste do ano. Diz-nos aqui em baixo uma coisa boa da tua semana.', goal: 'Comentários e alcance', kpi: 'Comentários' },
  { id: 'j0118b', date: '2027-01-18', time: '19:30', channel: 'post', title: 'Arranque do passatempo: ganha uma mala personalizada',
    creative: 'Foto das 6 malas, com o texto "Passatempo: ganha a tua mala personalizada".',
    copy: 'Para participar: segue a @mekie_planet, deixa o email no site e diz-nos nos comentários para onde levavas a tua mala. A melhor resposta ganha. Termina a 31 de janeiro. (Regulamento no link da bio.)',
    goal: 'Seguidores e contactos', kpi: 'Participações, novos seguidores e contactos' },
  { id: 'j0121', date: '2027-01-21', time: '12:30', channel: 'stories', title: 'Bastidores da semana',
    creative: '3 a 5 stories do dia a dia: bordados, encomendas a sair, novelos. Sondagem "Qual preferes?".', copy: 'Mostrem as pessoas por trás da marca.', goal: 'Proximidade', kpi: 'Respostas à sondagem' },
  { id: 'j0124', date: '2027-01-24', time: '11:00', channel: 'newsletter', title: 'Passatempo: ainda vais a tempo',
    creative: 'Email curto com a foto das malas e o botão "Participar".', copy: 'Assunto: "Ainda não participaste?"', goal: 'Participações', kpi: '% que visitou' },
  { id: 'j0126', date: '2027-01-26', time: '19:30', channel: 'reel', title: 'Clientes a usar Mekie',
    creative: 'Montagem com fotos e vídeos que os clientes vos enviaram ou em que vos marcaram (peçam autorização).', copy: 'Obrigado por nos marcarem. Usa #mekieplanet para apareceres aqui.', goal: 'Prova social', kpi: 'Partilhas e marcações' },
  { id: 'j0128', date: '2027-01-28', time: '19:30', channel: 'post', title: 'Look de inverno',
    creative: 'Foto exterior com hoodie amarelo pastel e bucket hat, luz de fim de tarde.', copy: 'Inverno, mas com cor.', goal: 'Vendas de hoodies', kpi: 'Toques no produto marcado' },
  { id: 'j0131', date: '2027-01-31', time: '19:30', channel: 'stories', title: 'Vencedor do passatempo',
    creative: 'Story com a resposta vencedora e a mala que vai ganhar.', copy: 'Obrigado a todos os que participaram.', goal: 'Confiança e transparência', kpi: 'Respostas' },

  /* ---------------- Fevereiro: cor nova e São Valentim ---------------- */
  { id: 'f0202', date: '2027-02-02', time: '19:30', channel: 'post', title: 'Revelar a cor vencedora',
    creative: 'Foto de produto da mala na cor nova, em fundo liso, e a mesma mala num ombro.',
    copy: 'Vocês escolheram, nós fizemos. Quem votou já tem acesso antecipado no email.', goal: 'Vendas da cor nova', kpi: 'Toques no link' },
  { id: 'f0204', date: '2027-02-04', time: '19:30', channel: 'reel', title: 'A fazer a cor nova',
    creative: 'Vídeo 9:16 da mala na cor nova a ser feita, do novelo à mala pronta.', copy: 'Feita à mão, uma a uma.', goal: 'Desejo', kpi: 'Visualizações e guardados' },
  { id: 'f0207', date: '2027-02-07', time: '11:00', channel: 'newsletter', title: 'Acesso antecipado: a cor nova',
    creative: 'Email com a mala na cor nova, o preço e o botão. Só para a lista, 48 horas antes do Instagram.',
    copy: 'Assunto: "Vês primeiro que toda a gente". Pré-visualização: "A cor que escolheram já está pronta."', goal: 'Vendas e valor da lista', kpi: 'Vendas por email' },
  { id: 'f0209', date: '2027-02-09', time: '12:30', channel: 'stories', title: 'Carnaval',
    creative: 'Stories divertidos: a mascote dos cogumelos com uma máscara, sondagem "Mascaras-te?".', copy: 'Leve e divertido, sem venda.', goal: 'Interação', kpi: 'Respostas' },
  { id: 'f0210', date: '2027-02-10', time: '19:30', channel: 'carrossel', title: 'Prendas de São Valentim: para ti e para o teu bro',
    creative: '4 imagens: hoodies a condizer em dois, scrunchie + mala, bucket hat + meias, cartão presente.',
    copy: 'Para a cara-metade ou para o melhor amigo. Encomenda até dia 3 para chegar a tempo.', goal: 'Vendas', kpi: 'Guardados e toques no link' },
  { id: 'f0212', date: '2027-02-12', time: '19:30', channel: 'reel', title: 'Looks a condizer',
    creative: 'Vídeo 9:16 de duas pessoas (casal ou amigos) com peças a condizer, cortes ao ritmo da música.', copy: 'Combinar é giro. Combinar Mekie é melhor.', goal: 'Alcance', kpi: 'Partilhas' },
  { id: 'f0214', date: '2027-02-14', time: '11:00', channel: 'post', title: 'São Valentim',
    creative: 'Foto de duas mãos com duas malas de cores diferentes.', copy: 'Para quem te faz bem. 💛', goal: 'Marca', kpi: 'Comentários' },
  { id: 'f0217', date: '2027-02-17', time: '19:30', channel: 'carrossel', title: 'As vossas perguntas',
    creative: '5 imagens: as perguntas mais frequentes (prazos, tamanhos, trocas, personalização, lavagem) com respostas curtas.',
    copy: 'Tudo o que nos perguntam, num só sítio.', goal: 'Conversão (tirar dúvidas)', kpi: 'Guardados' },
  { id: 'f0221', date: '2027-02-21', time: '11:00', channel: 'newsletter', title: 'Resumo do mês',
    creative: 'Email com as peças mais vendidas, a cor nova e um bastidor.', copy: 'Assunto: "O que se passou na Mekie este mês"', goal: 'Relação', kpi: '% que visitou' },
  { id: 'f0224', date: '2027-02-24', time: '19:30', channel: 'reel', title: 'Um dia de bordados',
    creative: 'Vídeo 9:16 da máquina a bordar os cogumelos, em close-up.', copy: 'Hipnótico, não é?', goal: 'Alcance e marca', kpi: 'Visualizações completas' },
  { id: 'f0226', date: '2027-02-26', time: '19:30', channel: 'post', title: 'A primavera está a chegar',
    creative: 'Foto com t-shirt e bucket hat ao sol.', copy: 'Já se começa a tirar o hoodie. Quase.', goal: 'Preparar a coleção de primavera', kpi: 'Guardados' },
];

/* os posts prontos de Marketing > Redes sociais entram no calendário com o mesmo id */
const FMT: Record<SocialFormat, Channel> = { imagem: 'post', carrossel: 'carrossel', reel: 'reel', stories: 'stories' };
export const plan: PlanItem[] = [
  ...base,
  ...socialPosts.map((s) => ({
    id: s.id, date: s.date, time: s.time, channel: FMT[s.format], title: s.title,
    creative: `Pronto em Marketing > Redes sociais (${s.files.length} ${s.files.length === 1 ? 'ficheiro' : 'ficheiros'}).`,
    copy: s.caption.split('\n')[0], goal: s.pillar, kpi: s.notes.find((n) => n[0] === 'Medir')?.[1] ?? '',
  })),
].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

/** Regras da casa: o que fazer e o que não fazer */
export const rules: { title: string; items: string[] }[] = [
  { title: 'Quanto e quando publicar', items: [
    'Instagram: 3 a 4 publicações por semana (2 Reels, 1 carrossel, 1 post) e stories 4 a 5 dias por semana.',
    'Melhores horas para começar: terça a quinta às 12:30 ou às 19:30, domingo às 11:00. Depois de um mês, confirmem nas estatísticas do Instagram as horas em que os vossos seguidores estão ativos e ajustem.',
    'Newsletter: 1 email por semana, no máximo 2 em semanas de campanha. Domingo às 11:00 ou quinta às 19:00.',
    'Anúncios: no máximo 2 campanhas ao mesmo tempo, cada uma com 2 a 4 anúncios. Não mexam nos anúncios nos primeiros 3 dias.',
  ] },
  { title: 'Que conteúdos publicar (e em que proporção)', items: [
    '40% pessoas a usar a roupa (lifestyle): é o que mais vende e o que os anúncios aproveitam.',
    '20% feito à mão e bastidores: crochet, bordados, embrulhos. É o que vos distingue das marcas grandes.',
    '15% útil: tamanhos, lavagem, como combinar. Dá guardados e tira dúvidas que travam compras.',
    '15% comunidade: clientes, respostas, sondagens, passatempos.',
    '10% venda direta: preço, prazo, novidades. Se for mais do que isto, as pessoas deixam de seguir.',
  ] },
  { title: 'Como fazer os criativos', items: [
    'Formatos: Reels e stories em 9:16 (1080×1920); feed e anúncios em 4:5 (1080×1350). Evitem o quadrado.',
    'Vídeo: 7 a 15 segundos. A peça aparece nos primeiros 2 segundos. Legendas sempre, porque a maioria vê sem som.',
    'Pessoas verdadeiras, luz natural, filmado com o telemóvel: nas redes isto funciona melhor do que fotos de estúdio.',
    'Texto em cima da imagem: no máximo 6 a 8 palavras, grande e legível no telemóvel.',
    'Cada anúncio leva à página da peça que mostra, nunca à página inicial.',
  ] },
  { title: 'O que não fazer', items: [
    'Não publicar só promoções: a marca fica com cara de saldos.',
    'Não comprar seguidores nem usar grupos de interação: estraga o alcance para sempre.',
    'Não encher a legenda de hashtags: 3 a 5 relevantes chegam (#mekieplanet, #marcaportuguesa, e 1 a 3 do tema).',
    'Não deixar mensagens e comentários sem resposta mais de 24 horas: a primeira hora depois de publicar é a mais importante.',
    'Não mudar os anúncios todos os dias nem desligar um anúncio com menos de 5€ gastos.',
  ] },
  { title: 'Rotina semanal (30 minutos à segunda-feira)', items: [
    'CRM > Marketing > Meta: ler o "Diagnóstico e próximos passos" e aplicar o que disser.',
    'CRM > Campanhas: ver os resultados da newsletter da semana anterior.',
    'CRM > Vendas por origem: ver de onde vieram as vendas.',
    'Instagram > Estatísticas: anotar o post com mais guardados e o Reel com mais visualizações e fazer mais conteúdos parecidos.',
    'Neste calendário: marcar o que foi feito e preparar os criativos da semana.',
  ] },
];
