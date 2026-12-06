/* Onde está o bordado em cada foto de produto (fração da largura e da altura da imagem) e quanto se aproxima.
   No computador, ao passar o rato num cartão, a foto aproxima-se do bordado em vez de mostrar a segunda foto.
   O zoom usa a foto original (1200 px), por isso fica nítido; não passar de 2,6 para não ficar desfocado. */
export const bordados: Record<string, [number, number, number]> = {
  'hoodie-cogumelos-yellow-1': [0.63, 0.32, 2.5],
  'hoodie-cogumelos-black-1': [0.63, 0.32, 2.5],
  'hoodie-esqueleto-yellow-1': [0.63, 0.29, 2.5],
  'hoodie-skeleton-1': [0.63, 0.3, 2.5],
  'sweat-mekie-cru-1': [0.65, 0.32, 2.5],
  'sweat-mekie-black-1': [0.63, 0.3, 2.5],
  'sweat-planetas-black-1': [0.63, 0.28, 2.5],
  'sweat-planetas-cru-1': [0.65, 0.28, 2.5],
  'tshirt-khaki-mushrooms-1': [0.65, 0.28, 2.5],
  'tshirt-black-mushrooms-1': [0.65, 0.28, 2.5],
  'cap-black-1': [0.5, 0.43, 1.7],
  'cap-navy-1': [0.5, 0.43, 1.7],
  'cap-olive-1': [0.5, 0.43, 1.7],
  'cap-brown-v2-1': [0.49, 0.44, 1.7],
  'bucket-black-1': [0.5, 0.48, 1.8],
  'tote-planetas-black-1': [0.53, 0.6, 2.4],
  'tote-planetas-beige-1': [0.5, 0.6, 2.4],
  'tote-cogumelos-beige-1': [0.52, 0.6, 2.4],
  'tote-cogumelos-black-1': [0.51, 0.59, 2.4],
};
