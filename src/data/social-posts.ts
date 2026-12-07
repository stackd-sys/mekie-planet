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
    id: 'sp04', date: '2026-12-08', time: '12:30', format: 'reel', title: 'Bro, o básico nunca falha', pillar: 'Pessoas a usar',
    why: 'Primeiro episódio da série de terça. São seis planos rápidos e uma frase dividida em quatro, que se lê sem som. Se passar a média de alcance da conta, é este o Reel que vira anúncio.',
    caption: `Bro, o básico nunca falha. Hoodies, crewnecks, t-shirts e caps com bordado, feitos para usar todos os dias e durar anos.\n\nQual é o teu? Diz nos comentários.\n\n${HT} #streetwearportugal #hoodie #bordado`,
    notes: [['Som', 'O vídeo vem sem música: escolham um som em tendência na app'], ['Capa', 'A imagem de capa que está nos ficheiros'], ['Medir', 'Visualizações até ao fim e partilhas']],
    files: ['sp04-video.mp4', 'sp04-capa.jpg'],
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
    why: 'Mostra o que as marcas grandes não têm: peças feitas à mão, com as medidas reais e a opção de escolher as cores. Fecha com uma escassez verdadeira: há poucas de cada cor.',
    caption: `Feitas à mão, uma a uma.\n\nMala S, para levar na mão ou no pulso. Mala M, para levar ao ombro. E se nenhuma cor for a tua, fazemos uma à tua medida: escolhes o tamanho, a cor da mala e a cor do anel.\n\nQuando acaba, acaba.\n\n${HT} #crochet #feitoamao #malasdecrochet`,
    notes: [['Gravar a seguir', 'Um Reel de 15 segundos com a mala a crescer'], ['Link', 'Para a página da mala personalizada'], ['Medir', 'Guardados e mensagens a perguntar cores']],
    files: ['sp07-1.jpg', 'sp07-2.jpg', 'sp07-3.jpg', 'sp07-4.jpg', 'sp07-5.jpg'],
  },
  {
    id: 'sp08', date: '2026-12-13', time: '11:00', format: 'carrossel', title: 'O teu hoodie vai durar anos se fizeres isto', pillar: 'Útil',
    why: 'Não vende diretamente, mas é dos posts mais fáceis de guardar e partilhar. As instruções são as das fichas das peças no site, e o bordado aparece de perto.',
    caption: `4 regras para o teu hoodie Mekie durar anos, e o bordado ficar como no primeiro dia.\n\nGuarda para a próxima lavagem e manda a quem lava a roupa lá em casa.\n\n${HT} #bordado #streetwearportugal #cuidadoscomaroupa`,
    notes: [['Fixar', 'No topo do perfil durante janeiro'], ['Reaproveitar', 'O mesmo texto pode ir no email depois da compra'], ['Medir', 'Guardados a dividir pelo alcance']],
    files: ['sp08-1.jpg', 'sp08-2.jpg', 'sp08-3.jpg', 'sp08-4.jpg', 'sp08-5.jpg', 'sp08-6.jpg'],
  },
  {
    id: 'sp09', date: '2026-12-13', time: '18:00', format: 'stories', title: 'De que cor queres o próximo hoodie?', pillar: 'Comunidade',
    why: 'A pergunta de domingo. As pessoas sentem que ajudam a fazer a marca, e vocês ficam com uma ideia do que produzir a seguir.',
    caption: 'Pôr o autocolante "Pergunta" com o texto "Que cor queres?" por cima do que está desenhado na imagem (é só para marcar o sítio). As quatro cores são sugestões: troquem pelas que estão mesmo a pensar fazer. Na segunda, partilhem 3 a 5 respostas.',
    notes: [['Guardar', 'Nos destaques, em "Vocês"'], ['Na segunda', 'Partilhar as respostas mais engraçadas'], ['Medir', 'Número de respostas']],
    files: ['sp09-1.jpg'],
  },
  {
    id: 'sp10', date: '2026-12-15', time: '12:30', format: 'reel', title: 'Qual és tu?', pillar: 'Pessoas a usar',
    why: 'Segundo episódio da série de terça, ligado ao carrossel da família: três personagens, três planos e uma pergunta. Por ser curto, as pessoas veem-no mais do que uma vez, e o Instagram conta isso a favor.',
    caption: `Cogumelos, Esqueleto ou Planetas. Qual és tu?\n\nDiz nos comentários.\n\n${HT} #streetwearportugal #bordado #hoodie`,
    notes: [['Som', 'Um som em tendência com três batidas fortes'], ['Responder', 'Com a peça certa para cada resposta'], ['Medir', 'Visualizações repetidas e comentários']],
    files: ['sp10-video.mp4', 'sp10-capa.jpg'],
  },
  {
    id: 'sp11', date: '2026-12-16', time: '19:30', format: 'carrossel', title: 'Não sabes o tamanho? Oferece a escolha', pillar: 'Venda',
    why: 'Depois do dia 14 as encomendas podem já não chegar a tempo, mas o cartão presente chega por email na hora. Os nomes dos cartões têm o humor da marca e dão vontade de partilhar.',
    caption: `Não sabes o tamanho? Oferece a escolha.\n\nO cartão presente Mekie chega por email na hora, com a tua mensagem, e quem o recebe escolhe a peça e o tamanho. Dá até à noite de dia 24.\n\nLink na bio.\n\n${HT} #cartaopresente #prendasdenatal #prendadeultimahora`,
    notes: [['Stories', 'De 17 a 24, um slide de cartão por dia, com link'], ['Link', 'Para a página do cartão presente'], ['Medir', 'Toques no link e cartões vendidos']],
    files: ['sp11-1.jpg', 'sp11-2.jpg', 'sp11-3.jpg', 'sp11-4.jpg', 'sp11-5.jpg', 'sp11-6.jpg'],
  },
  {
    id: 'sp12', date: '2026-12-18', time: '19:30', format: 'carrossel', title: '4 looks, zero esforço', pillar: 'Pessoas a usar',
    why: 'Mostra as peças juntas, como se usam de verdade, e responde à pergunta "com que é que isto fica bem?". A pergunta do fim dá comentários fáceis.',
    caption: `4 looks para o fim de semana, zero esforço.\n\nQual é o teu: 1, 2, 3 ou 4? Diz nos comentários.\n\nTodas as peças em mekie-planet.com.\n\n${HT} #streetwearportugal #outfit #lookdodia`,
    notes: [['Etiquetar', 'As peças de cada look, se a loja do Instagram estiver ligada'], ['Stories', 'Partilhar o look mais votado no sábado'], ['Medir', 'Guardados e comentários']],
    files: ['sp12-1.jpg', 'sp12-2.jpg', 'sp12-3.jpg', 'sp12-4.jpg', 'sp12-5.jpg', 'sp12-6.jpg'],
  },
  {
    id: 'sp13', date: '2026-12-24', time: '11:00', format: 'imagem', title: 'Feliz Natal, bro', pillar: 'Comunidade',
    why: 'Um post sem nada para vender, só para agradecer. Fecha o primeiro ano da marca com as pessoas que a vestem.',
    caption: `Feliz Natal, bro.\n\nObrigado por este primeiro ano com a Mekie. Por cada encomenda, cada mensagem e cada foto que nos mandaram.\n\nBoas festas,\nRita e Rafael\n\n${HT} #feliznatal #natal2026`,
    notes: [['Responder', 'A todas as mensagens de boas festas'], ['Stories', 'Uma foto vossa, sem produtos'], ['Medir', 'Gostos e mensagens']],
    files: ['sp13-1.jpg'],
  },
  {
    id: 'sp14', date: '2026-12-26', time: '12:30', format: 'stories', title: 'Recebeste um cartão presente?', pillar: 'Útil',
    why: 'Quem recebeu um cartão presente ou uma peça que não serve precisa de saber o que fazer. Responde antes de perguntarem.',
    caption: 'Juntar um autocolante "Link" para mekie-planet.com/loja com o texto "Ir à loja", em baixo, por cima do espaço livre.',
    notes: [['Guardar', 'Nos destaques, em "Trocas"'], ['Repetir', 'No dia 2 de janeiro'], ['Medir', 'Toques no link e mensagens']],
    files: ['sp14-1.jpg'],
  },
  {
    id: 'sp15', date: '2026-12-27', time: '19:30', format: 'reel', title: 'Um ano de Mekie', pillar: 'Marca e comunidade',
    why: 'Catorze fotos do ano em 9 segundos e um obrigado no fim. É o Reel que mais gente partilha nesta altura do ano, porque quem aparece nele partilha.',
    caption: `Um ano de Mekie.\n\nObrigado a quem vestiu, partilhou, mandou mensagem e voltou. Venha o segundo.\n\n${HT} #streetwearportugal #umano #obrigado`,
    notes: [['Som', 'Um som nostálgico em tendência'], ['Marcar', 'As pessoas que aparecem nas fotos'], ['Medir', 'Partilhas']],
    files: ['sp15-video.mp4', 'sp15-capa.jpg'],
  },
  {
    id: 'sp16', date: '2027-01-04', time: '12:30', format: 'imagem', title: 'Ano novo, os mesmos básicos', pillar: 'Pessoas a usar',
    why: 'Abre janeiro sem promoções, com o tom da marca: nada de "ano novo, vida nova", os básicos continuam os mesmos porque não falham.',
    caption: `Ano novo, os mesmos básicos. Porque não falham.\n\n${HT} #streetwearportugal #2027 #basicos`,
    notes: [['Stories', 'Partilhar com a pergunta "O que vais usar mais este ano?"'], ['Anúncio', 'Bom candidato para o primeiro anúncio de janeiro'], ['Medir', 'Alcance e visitas ao perfil']],
    files: ['sp16-1.jpg'],
  },
];

export const FORMAT_LABEL: Record<SocialFormat, string> = { imagem: 'Imagem', carrossel: 'Carrossel', reel: 'Reel', stories: 'Stories' };
