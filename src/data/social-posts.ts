/* Posts prontos para o Instagram: ficheiros em /public/images/social/, legenda, hora e o que medir.
   Aparecem em CRM > Marketing > Calendário de publicações, com as imagens e a legenda para copiar.
   Regra da casa: no Instagram não se falam de descontos nem de códigos. */

export type SocialFormat = 'imagem' | 'carrossel' | 'reel' | 'stories';
export type SocialPost = {
  id: string; date: string; time: string; format: SocialFormat; title: string; pillar: string;
  /** porque é que este post existe e o que deve conseguir */
  why: string;
  /** legenda pronta a colar (nas stories, as instruções dos autocolantes) */
  caption: string;
  notes: [string, string][];
  /** ficheiros em /images/social/; num reel, o primeiro é o vídeo e o segundo a capa */
  files: string[];
};

const HT = '#mekieplanet #marcaportuguesa';

export const socialPosts: SocialPost[] = [
  {
    id: 'sp01', date: '2026-12-05', time: '19:30', format: 'imagem', title: 'Bordado, não estampado', pillar: 'Pessoas a usar',
    why: 'Abre a semana com a regra que distingue a Mekie. Uma frase curta, a peça bem visível e nada para vender. É o post que explica porque é que o resto custa o que custa.',
    caption: `Bordado, não estampado.\n\nCada personagem da Mekie é bordada, ponto a ponto, para durar mais do que a moda. Lava, usa, volta a lavar, e continua igual.\n\n${HT} #bordado #streetwearportugal #slowfashion`,
    notes: [['Fixar', 'No topo do perfil, ao lado do Reel de terça'], ['Responder', 'A quem perguntar pelo bordado, com a foto de perto'], ['Medir', 'Partilhas e visitas ao perfil']],
    files: ['sp01-1.jpg'],
  },
  {
    id: 'sp03', date: '2026-12-06', time: '19:30', format: 'stories', title: 'Encomenda até 14 de dezembro', pillar: 'Venda',
    why: 'Contagem decrescente para o último dia de encomendas que chegam antes do Natal. Quem tocar no autocolante recebe um aviso do Instagram no próprio dia.',
    caption: 'Pôr por cima do retângulo branco o autocolante "Contagem decrescente" para 14 de dezembro às 23:59 (os números da imagem são só ilustrativos). Juntar um autocolante "Link" para mekie-planet.com/loja com o texto "Ver prendas".',
    notes: [['Guardar', 'Nos destaques, em "Natal"'], ['Repetir', 'No dia 14, partilhar outra vez a mesma story'], ['Medir', 'Lembretes e toques no link']],
    files: ['sp03-1.jpg'],
  },
  {
    id: 'sp03b', date: '2026-12-06', time: '21:00', format: 'stories', title: 'O teu armário em 3D', pillar: 'Venda',
    why: 'Mostra a novidade do site em 21 segundos: o varão com as peças a rodar e o scrunchie a mudar de cor enquanto se escolhe. Quem gosta de personalizar vai direto ao site.',
    caption: 'Juntar um autocolante "Link" para mekie-planet.com/#armario (abre o site já na secção do armário) com o texto "Ver o armário", em baixo, por cima de mekie-planet.com. O vídeo vem sem música: escolham um som calmo na app.',
    notes: [['Guardar', 'Nos destaques, em "Novidades"'], ['Medir', 'Toques no link e respostas']],
    files: ['sp03b-video.mp4', 'sp03b-capa.jpg'],
  },
  {
    id: 'sp02', date: '2026-12-07', time: '11:00', format: 'stories', title: 'Sondagem: qual é o teu?', pillar: 'Comunidade',
    why: 'Uma sondagem de um toque. As pessoas ficam a ver as duas peças e vocês ficam a saber qual delas pôr nos anúncios.',
    caption: 'Pôr o autocolante "Sondagem" com a pergunta "Qual levavas?" e as opções Cogumelos e Esqueleto por cima do que está desenhado na imagem (é só para marcar o sítio). No dia seguinte, mostrar o resultado numa story.',
    notes: [['Guardar', 'Nos destaques, em "Vocês"'], ['Usar o resultado', 'A peça mais votada vai para o anúncio da semana'], ['Medir', 'Número de votos']],
    files: ['sp02-1.jpg'],
  },
  {
    id: 'sp02b', date: '2026-12-07', time: '19:30', format: 'stories', title: 'Só há uma: mala lilás', pillar: 'Feito à mão',
    why: 'Apresenta a mala S em lilás mesclado, uma peça única feita à mão. A escassez é verdadeira (há uma e esta cor não volta a ser feita), por isso quem gostar tem razão para não deixar para depois.',
    caption: 'Pôr o autocolante "Link" para mekie-planet.com/produto/mala-crochet-s-lilas/ com o texto "Ver a mala" por cima do botão branco da imagem. Quando a mala vender, apagar a story ou acrescentar um autocolante a dizer "Já foi".',
    notes: [['Guardar', 'Nos destaques, em "Malas"'], ['Responder', 'A quem perguntar por outras cores, com o link da mala personalizada'], ['Medir', 'Toques no link e mensagens']],
    files: ['sp02b-1.jpg'],
  },
  {
    id: 'sp05', date: '2026-12-09', time: '19:30', format: 'carrossel', title: 'Uma prenda Mekie para cada orçamento', pillar: 'Útil e venda',
    why: 'Um guia de prendas é o tipo de post que se guarda e se manda a quem vai oferecer. Preços da loja, sem descontos. O último slide dá o prazo e a solução para quem não sabe o tamanho.',
    caption: `Guarda este guia para quando a lista de prendas apertar.\n\nDe 15€ a 70€, há uma prenda Mekie para cada pessoa da tua lista. Encomendas até 14 de dezembro chegam antes do Natal. Não sabes o tamanho? Há cartão presente.\n\nLink na bio.\n\n${HT} #prendasdenatal #ideiasdeprendas #natal2026`,
    notes: [['Etiquetar', 'Cada peça com o produto da loja do Instagram, se estiver ligada'], ['Depois', 'Usar como anúncio para quem visitou o site'], ['Medir', 'Guardados e toques no link']],
    files: ['sp05-1.jpg', 'sp05-2.jpg', 'sp05-3.jpg', 'sp05-4.jpg', 'sp05-5.jpg', 'sp05-6.jpg'],
  },
  {
    id: 'sp06', date: '2026-12-10', time: '19:30', format: 'carrossel', title: 'Conhece a família', pillar: 'Marca e comunidade',
    why: 'Dá personalidade às três personagens e transforma-as em mascotes. O último slide pede às pessoas que digam qual são e marquem um amigo, e é isso que leva o post a gente nova. As personalidades são uma proposta: mudem à vontade.',
    caption: `Cogumelos, Esqueleto ou Planetas: cada um tem a sua maneira de estar.\n\nE tu, és qual deles? Diz nos comentários e marca quem é o teu oposto.\n\n${HT} #streetwearportugal #bordado #cogumelos`,
    notes: [['Responder', 'A todos os comentários na primeira hora, com humor'], ['Série', 'Pode voltar com uma personagem nova a cada coleção'], ['Medir', 'Comentários e partilhas']],
    files: ['sp06-1.jpg', 'sp06-2.jpg', 'sp06-3.jpg', 'sp06-4.jpg', 'sp06-5.jpg'],
  },
  {
    id: 'sp07', date: '2026-12-11', time: '12:30', format: 'carrossel', title: 'Malas de crochet, feitas à mão', pillar: 'Feito à mão',
    why: 'Mostra o que as marcas grandes não têm: peças feitas à mão, com as medidas reais e a opção de escolher as cores. Fecha com a mala personalizada, feita por encomenda.',
    caption: `Feitas à mão, uma a uma.\n\nMala S, para levar na mão ou no pulso. Mala M, para levar ao ombro. E se nenhuma cor for a tua, fazemos uma à tua medida: escolhes o tamanho, a cor da mala e a cor do anel.\n\n${HT} #crochet #feitoamao #malasdecrochet`,
    notes: [['Gravar a seguir', 'Um Reel de 15 segundos com a mala a crescer'], ['Link', 'Para a página da mala personalizada'], ['Medir', 'Guardados e mensagens a perguntar cores']],
    files: ['sp07-v2-1.jpg', 'sp07-v2-2.jpg', 'sp07-v2-3.jpg', 'sp07-v2-4.jpg', 'sp07-v2-5.jpg'],
  },
  {
    id: 'sp08', date: '2026-12-13', time: '11:00', format: 'carrossel', title: 'O teu hoodie vai durar anos se fizeres isto', pillar: 'Útil',
    why: 'Não vende diretamente, mas é dos posts mais fáceis de guardar e partilhar. As instruções são as das fichas das peças no site, e o bordado aparece de perto.',
    caption: `4 regras para o teu hoodie Mekie durar anos, e o bordado ficar como no primeiro dia.\n\nGuarda para a próxima lavagem e manda a quem lava a roupa lá em casa.\n\n${HT} #bordado #streetwearportugal #cuidadoscomaroupa`,
    notes: [['Fixar', 'No topo do perfil durante janeiro'], ['Reaproveitar', 'O mesmo texto pode ir no email depois da compra'], ['Medir', 'Guardados a dividir pelo alcance']],
    files: ['sp08-1.jpg', 'sp08-2.jpg', 'sp08-v2-3.jpg', 'sp08-v2-4.jpg', 'sp08-5.jpg', 'sp08-6.jpg'],
  },
  {
    id: 'sp09', date: '2026-12-13', time: '18:00', format: 'stories', title: 'De que cor queres o próximo hoodie?', pillar: 'Comunidade',
    why: 'A pergunta de domingo. As pessoas sentem que ajudam a fazer a marca, e vocês ficam com uma ideia do que produzir a seguir.',
    caption: 'Pôr o autocolante "Pergunta" com o texto "Que cor queres?" por cima do que está desenhado na imagem (é só para marcar o sítio). As quatro cores são sugestões: troquem pelas que estão mesmo a pensar fazer. Na segunda, partilhem 3 a 5 respostas.',
    notes: [['Guardar', 'Nos destaques, em "Vocês"'], ['Na segunda', 'Partilhar as respostas mais engraçadas'], ['Medir', 'Número de respostas']],
    files: ['sp09-1.jpg'],
  },
  {
    id: 'sp25', date: '2026-12-20', time: '12:30', format: 'stories', title: 'Hoje é o último dia', pillar: 'Venda',
    why: 'Último dia para encomendar peças em stock e receber em Portugal antes do Natal (enviamos até dia 20). Três stories seguidas, uma peça em cada, a terceira já a apontar para o cartão presente. As peças personalizadas (malas e scrunchies) não entram: o prazo delas acabou a 13 de dezembro.',
    caption: 'Em cada uma, juntar um autocolante "Link" para mekie-planet.com/loja com o texto "Ir à loja", em baixo, por cima do espaço livre. Na 3, o link vai para a página do cartão presente. Na 1, podem juntar o autocolante de contagem decrescente até às 23:59.',
    notes: [['Ordem', '1, 2 e 3, publicadas seguidas'], ['Repetir', 'A 2 outra vez às 20:00'], ['Medir', 'Toques no link']],
    files: ['sp18-1.jpg', 'sp18-v2-2.jpg', 'sp18-3.jpg'],
  },
  {
    id: 'sp26', date: '2026-12-16', time: '13:00', format: 'stories', title: 'Prontas a sair', pillar: 'Feito à mão',
    why: 'Mostrar encomendas reais a sair dá confiança: as malas existem, são feitas à mão e chegam bem embaladas. As duas da caixa são a Mala S Verde e a Mala S Castanha, que estão em stock, por isso a segunda story aproveita para lembrar que ainda enviamos até dia 20.',
    caption: 'Na 2, juntar um autocolante "Link" para mekie-planet.com/loja/malas/ com o texto "Ver as malas", no espaço livre por baixo das malas. Na 1, podem juntar o autocolante de menção a quem encomendou, se a pessoa autorizar.',
    notes: [['Ordem', '1 e 2, publicadas seguidas'], ['Guardar', 'Nos destaques, em "Encomendas"'], ['Medir', 'Toques no link e respostas']],
    files: ['sp26-v2-1.jpg', 'sp26-2.jpg'],
  },
  {
    id: 'sp17', date: '2026-12-15', time: '12:30', format: 'reel', title: 'Preto, amarelo ou bege?', pillar: 'Pessoas a usar',
    why: 'Só material Mekie, com fotos da sessão na lagoa: cada peça cai num fundo de cor e logo a seguir aparece vestida (crewneck preta, hoodie amarelo, t-shirt bege), só com peças e cores em stock. Acaba com o guarda-roupa todo a aparecer e uma pergunta que puxa comentários.',
    caption: `Preto, amarelo ou bege. Qual é a tua cor?\n\nDiz nos comentários.\n\n${HT} #streetwearportugal #hoodie #bordado`,
    notes: [['Som', 'O vídeo já tem música (New York, Mixkit, licença gratuita) e efeitos: publicar com o som original'], ['Responder', 'A cada cor com o link da peça certa'], ['Medir', 'Visualizações até ao fim e comentários']],
    files: ['sp17-video-v7.mp4', 'sp17-capa-v6.jpg'],
  },
  {
    id: 'sp11', date: '2026-12-16', time: '19:30', format: 'carrossel', title: 'Não sabes o tamanho? Oferece a escolha', pillar: 'Venda',
    why: 'Para quem não sabe o tamanho, e a partir de dia 21 a única prenda que ainda chega a tempo: o cartão presente chega por email na hora. Os nomes dos cartões têm o humor da marca e dão vontade de partilhar.',
    caption: `Não sabes o tamanho? Oferece a escolha.\n\nO cartão presente Mekie chega por email na hora, com a tua mensagem, e quem o recebe escolhe a peça e o tamanho. Dá até à noite de dia 24.\n\nLink na bio.\n\n${HT} #cartaopresente #prendasdenatal #prendadeultimahora`,
    notes: [['Stories', 'De 17 a 24, um slide de cartão por dia, com link'], ['Link', 'Para a página do cartão presente'], ['Medir', 'Toques no link e cartões vendidos']],
    files: ['sp11-1.jpg', 'sp11-2.jpg', 'sp11-3.jpg', 'sp11-4.jpg', 'sp11-5.jpg', 'sp11-6.jpg'],
  },
  {
    id: 'sp12', date: '2026-12-18', time: '19:30', format: 'carrossel', title: '4 looks, zero esforço', pillar: 'Pessoas a usar',
    why: 'Mostra as peças juntas, como se usam de verdade, e responde à pergunta "com que é que isto fica bem?". A pergunta do fim dá comentários fáceis.',
    caption: `4 looks para o fim de semana, zero esforço.\n\nQual é o teu: 1, 2, 3 ou 4? Diz nos comentários.\n\nTodas as peças em mekie-planet.com.\n\n${HT} #streetwearportugal #outfit #lookdodia`,
    notes: [['Etiquetar', 'As peças de cada look, se a loja do Instagram estiver ligada'], ['Stories', 'Partilhar o look mais votado no sábado'], ['Medir', 'Guardados e comentários']],
    files: ['sp12-v3-1.jpg', 'sp12-v3-2.jpg', 'sp12-v3-3.jpg', 'sp12-v3-4.jpg', 'sp12-v3-5.jpg', 'sp12-v2-6.jpg'],
  },
  {
    id: 'sp19', date: '2026-12-17', time: '19:30', format: 'reel', title: 'Como chega a tua encomenda', pillar: 'Confiança',
    why: 'Mostra o caminho real de uma encomenda com o site verdadeiro no telemóvel e uma caixa Mekie animada: escolhes, preparamos, segue por correio registado, chega. Fecha com os portes grátis a partir de 65€, que é o que tira a dúvida a quem nunca comprou.',
    caption: `Escolhes no site, preparamos a tua caixa e segue por correio registado até à tua porta.\n\nPortes grátis em Portugal a partir de 65€.\n\n${HT} #streetwearportugal #lojaonline #bordado`,
    notes: [['Som', 'O vídeo já tem música (Lo-Fi 02, Mixkit, licença gratuita) e efeitos: publicar com o som original'], ['Stories', 'Partilhar com a pergunta "Já recebeste a tua?"'], ['Medir', 'Guardados e partilhas']],
    files: ['sp19-video-v6.mp4', 'sp19-capa-v5.jpg'],
  },
  {
    id: 'sp20', date: '2026-12-21', time: '12:30', format: 'carrossel', title: 'O inverno resolve-se por camadas', pillar: 'Útil',
    why: 'Sai no primeiro dia de inverno, com o artigo novo do blog. É um carrossel para guardar: uma camada por imagem, com as nossas peças, e o último slide manda para o guia completo.',
    caption: `O inverno começa hoje e resolve-se por camadas.\n\nT-shirt de algodão, crewneck ou hoodie, um casaco leve por cima. Cap e meias de cano médio para os pormenores. O guia completo está no blog, link na bio.\n\nGuarda para a próxima vez que abrires o roupeiro.\n\n${HT} #inverno #comovestir #streetwearportugal`,
    notes: [['Link na bio', 'Pôr o artigo mekie-planet.com/blog/como-vestir-por-camadas-no-inverno/ no link da bio neste dia'], ['Stories', 'Partilhar o carrossel com um autocolante de link para o artigo'], ['Medir', 'Guardados e visitas ao artigo']],
    files: ['sp20-v2-1.jpg', 'sp20-2.jpg', 'sp20-3.jpg', 'sp20-4.jpg', 'sp20-5.jpg', 'sp20-v2-6.jpg', 'sp20-7.jpg'],
  },
  {
    id: 'sp21', date: '2026-12-24', time: '11:00', format: 'stories', title: 'Feliz Natal, bro', pillar: 'Comunidade',
    why: 'Uma story sem nada para vender, só para agradecer a quem veste a marca.',
    caption: 'Sem autocolantes de link. Podem juntar o autocolante de música com um som de Natal.',
    notes: [['Responder', 'A todas as mensagens de boas festas'], ['Guardar', 'Nos destaques'], ['Medir', 'Respostas']],
    files: ['sp21-v2-1.jpg'],
  },
  {
    id: 'sp14', date: '2026-12-26', time: '12:30', format: 'stories', title: 'Recebeste um cartão presente?', pillar: 'Útil',
    why: 'Quem recebeu um cartão presente ou uma peça que não serve precisa de saber o que fazer. Responde antes de perguntarem.',
    caption: 'Juntar um autocolante "Link" para mekie-planet.com/loja com o texto "Ir à loja", em baixo, por cima do espaço livre.',
    notes: [['Guardar', 'Nos destaques, em "Trocas"'], ['Repetir', 'No dia 2 de janeiro'], ['Medir', 'Toques no link e mensagens']],
    files: ['sp14-1.jpg'],
  },
  {
    id: 'sp22', date: '2026-12-27', time: '19:30', format: 'reel', title: 'Previsão: frio até janeiro', pillar: 'Pessoas a usar',
    why: 'Humor com o frio em forma de app do tempo: a temperatura desce, os dias da semana entram e o plano é não tirar o hoodie, com um hoodie para cada dia até à passagem de ano. Só material Mekie.',
    caption: `Previsão para esta semana: frio.\nPlano: não tirar o hoodie. Nem na passagem de ano.\n\nHoodies bordados em mekie-planet.com\n\n${HT} #inverno #hoodie #streetwearportugal`,
    notes: [['Som', 'O vídeo já tem música (Sweet September, Mixkit, licença gratuita), com chuva na app do tempo: publicar com o som original'], ['Partilhar', 'Nas stories com a pergunta "Já estás de hoodie?"'], ['Medir', 'Partilhas e visualizações até ao fim']],
    files: ['sp22-video-v7.mp4', 'sp22-capa-v6.jpg'],
  },
  {
    id: 'sp23', date: '2026-12-28', time: '12:30', format: 'imagem', title: 'Passagem de ano descontraída', pillar: 'Útil',
    why: 'Acompanha o artigo novo do blog para quem passa o ano em casa ou com amigos. Leva tráfego para o site sem falar de preços.',
    caption: `Nem toda a gente passa o ano de vestido de gala.\n\nEm casa, com amigos ou a ver o fogo na rua: juntámos no blog ideias de looks confortáveis, as tradições que não podem faltar e uma resolução para 2027. Link na bio.\n\n${HT} #passagemdeano #reveillon #streetwearportugal`,
    notes: [['Link na bio', 'Pôr o artigo mekie-planet.com/blog/passagem-de-ano-descontraida/ no link da bio neste dia'], ['Stories', 'Partilhar o post com um autocolante de link para o artigo'], ['Medir', 'Visitas ao artigo']],
    files: ['sp23-v2-1.jpg'],
  },
  {
    id: 'sp24', date: '2026-12-31', time: '18:00', format: 'stories', title: 'Bom ano, bro', pillar: 'Comunidade',
    why: 'Story em vídeo com fogo de artifício e o logótipo, para fechar o ano.',
    caption: 'Sem autocolantes de link. Podem juntar o autocolante de música.',
    notes: [['Responder', 'A todas as mensagens'], ['Medir', 'Respostas']],
    files: ['sp24-video-v2.mp4', 'sp24-capa-v2.jpg'],
  },
  {
    id: 'sp16', date: '2027-01-04', time: '12:30', format: 'imagem', title: 'Ano novo, os mesmos básicos', pillar: 'Pessoas a usar',
    why: 'Abre janeiro sem promoções, com o tom da marca: nada de "ano novo, vida nova", os básicos continuam os mesmos porque não falham.',
    caption: `Ano novo, os mesmos básicos. Porque não falham.\n\n${HT} #streetwearportugal #2027 #basicos`,
    notes: [['Stories', 'Partilhar com a pergunta "O que vais usar mais este ano?"'], ['Anúncio', 'Bom candidato para o primeiro anúncio de janeiro'], ['Medir', 'Alcance e visitas ao perfil']],
    files: ['sp16-v2-1.jpg'],
  },
];

export const FORMAT_LABEL: Record<SocialFormat, string> = { imagem: 'Imagem', carrossel: 'Carrossel', reel: 'Reel', stories: 'Stories' };
