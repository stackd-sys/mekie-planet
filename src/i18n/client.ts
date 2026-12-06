/* Textos usados pelos scripts no browser: [português, inglês, espanhol]. A língua vem do <html lang>. */
import { type Lang, money as fmt, href as path } from './index';

export const lang: Lang = (() => {
  const l = (typeof document !== 'undefined' ? document.documentElement.lang : '').slice(0, 2);
  return l === 'en' || l === 'es' ? l : 'pt';
})();

const dict = {
  'ship.missing': ['Faltam <strong>{n}</strong> para teres envio gratuito em Portugal.', 'Add <strong>{n}</strong> more for free shipping in Portugal.', 'Te faltan <strong>{n}</strong> para el envío gratis en Portugal.'],
  'ship.free': ['Tens <strong>envio gratuito</strong> em Portugal.', 'You get <strong>free shipping</strong> in Portugal.', 'Tienes <strong>envío gratis</strong> en Portugal.'],
  'ig.post': ['Publicação no Instagram', 'Instagram post', 'Publicación en Instagram'],
  'upsell.free': ['Junta uma destas e tens portes grátis em Portugal', 'Add one of these for free shipping in Portugal', 'Añade una de estas y tienes envío gratis en Portugal'],
  'upsell.more': ['Completa o teu pedido', 'Complete your order', 'Completa tu pedido'],
  'line.size': ['Tamanho {s}', 'Size {s}', 'Talla {s}'],
  'line.made': ['{n} por encomenda, entrega em {d} dias úteis', '{n} made to order, delivered in {d} working days', '{n} por encargo, entrega en {d} días laborables'],
  'qty.less': ['Diminuir quantidade', 'Decrease quantity', 'Reducir cantidad'],
  'qty.more': ['Aumentar quantidade', 'Increase quantity', 'Aumentar cantidad'],
  'qty.max': ['Sem mais unidades em stock', 'No more units in stock', 'No quedan más unidades'],
  'remove': ['Remover', 'Remove', 'Quitar'],
  'news.new': ['Já estás na lista.', "You're on the list.", 'Ya estás en la lista.'],
  'news.newSub': ['Usa este código no checkout:', 'Use this code at checkout:', 'Usa este código en el checkout:'],
  'news.exists': ['Este email já estava na lista.', 'This email was already on the list.', 'Este email ya estaba en la lista.'],
  'news.existsSub': ['O teu código continua válido:', 'Your code is still valid:', 'Tu código sigue siendo válido:'],
  'news.used': ['Este email já está na lista.', 'This email is already on the list.', 'Este email ya está en la lista.'],
  'news.usedSub': ['O código de boas-vindas já foi usado numa encomenda com este email. É válido uma vez por cliente.', 'The welcome code has already been used on an order with this email. It is valid once per customer.', 'El código de bienvenida ya se usó en un pedido con este email. Es válido una vez por cliente.'],
  'news.badEmail': ['Escreve um email válido.', 'Enter a valid email.', 'Escribe un email válido.'],
  'news.consent': ['Para continuar, aceita receber os nossos emails.', 'To continue, agree to receive our emails.', 'Para continuar, acepta recibir nuestros emails.'],
  'news.error': ['Não conseguimos guardar o teu email. Tenta outra vez daqui a pouco.', "We couldn't save your email. Please try again in a moment.", 'No hemos podido guardar tu email. Inténtalo de nuevo en un rato.'],
  'try.loading': ['A preparar…', 'Getting ready…', 'Preparando…'],
  'try.found': ['Arrasta para mover. Com dois dedos aumentas ou rodas.', 'Drag to move. Use two fingers to resize or rotate.', 'Arrastra para mover. Con dos dedos amplías o giras.'],
  'try.foundBag': ['A mala está no tamanho real. Arrasta-a para a mão ou para o ombro.', 'The bag is shown at its real size. Drag it to your hand or shoulder.', 'El bolso está en su tamaño real. Arrástralo a la mano o al hombro.'],
  'try.noface': ['Não encontrámos a tua cara. Arrasta a peça para o sítio certo e ajusta o tamanho.', "We couldn't find your face. Drag the piece into place and adjust the size.", 'No hemos encontrado tu cara. Arrastra la pieza a su sitio y ajusta el tamaño.'],
  'try.look': ['Olha para a câmara.', 'Look at the camera.', 'Mira a la cámara.'],
  'try.camError': ['Não conseguimos abrir a câmara. Confirma as permissões do navegador ou escolhe uma foto.', "We couldn't open the camera. Check your browser permissions or choose a photo.", 'No hemos podido abrir la cámara. Revisa los permisos del navegador o elige una foto.'],
  'try.badFile': ['Não conseguimos abrir esta imagem. Experimenta outra.', "We couldn't open this image. Try another one.", 'No hemos podido abrir esta imagen. Prueba con otra.'],
  'copied': ['Copiado', 'Copied', 'Copiado'],
  'copySelect': ['Seleciona e copia', 'Select and copy', 'Selecciona y copia'],
  'copy': ['Copiar', 'Copy', 'Copiar'],
  'added': ['Adicionado ✓', 'Added ✓', 'Añadido ✓'],
  'add': ['Adicionar ao carrinho', 'Add to cart', 'Añadir a la cesta'],
  'size.left1': ['Só resta 1 unidade em {s}', 'Only 1 left in {s}', 'Solo queda 1 unidad en {s}'],
  'size.leftN': ['Só restam {n} unidades em {s}', 'Only {n} left in {s}', 'Solo quedan {n} unidades en {s}'],
  'custom': ['Corpo {main}, rebordo {edge}', 'Main {main}, edging {edge}', 'Cuerpo {main}, borde {edge}'],
  'customBag': ['Mala {body}, anel {ring}', 'Bag {body}, ring {ring}', 'Bolso {body}, anilla {ring}'],
  'notify.error': ['Não conseguimos guardar o pedido. Tenta outra vez daqui a pouco.', "We couldn't save your request. Please try again in a moment.", 'No hemos podido guardar tu petición. Inténtalo de nuevo en un rato.'],
  'notify.exists': ['Já tínhamos o teu pedido{size}. Avisamos-te em {email}.', 'We already had your request{size}. We will email you at {email}.', 'Ya teníamos tu petición{size}. Te avisaremos en {email}.'],
  'notify.existsSize': [' para o {s}', ' for {s}', ' para la {s}'],
  'notify.ok': ['Combinado. Avisamos-te em {email} quando {what}.', 'Done. We will email you at {email} when {what}.', 'Hecho. Te avisaremos en {email} cuando {what}.'],
  'notify.okSize': ['o {s} voltar', '{s} is back', 'la {s} vuelva'],
  'notify.okAny': ['voltar', 'it is back', 'vuelva'],
  'gc.needNames': ['Preenche o nome de quem recebe e o teu.', 'Fill in their name and yours.', 'Rellena el nombre de quien la recibe y el tuyo.'],
  'gc.badEmail': ['O email de quem recebe não parece válido.', "Their email doesn't look right.", 'El email de quien la recibe no parece válido.'],
  'gc.badAmount': ['Escolhe um valor inteiro entre {min} e {max}.', 'Choose a whole amount between {min} and {max}.', 'Elige un importe entero entre {min} y {max}.'],
  'gc.to': ['Para {name}', 'To {name}', 'Para {name}'],
  'gc.from': ['De {name}', 'From {name}', 'De {name}'],
  'co.percent': ['{n}% de desconto', '{n}% off', '{n}% de descuento'],
  'co.fixed': ['{n} de desconto', '{n} off', '{n} de descuento'],
  'co.codeBad': ['Este código não é válido.', 'This code is not valid.', 'Este código no es válido.'],
  'co.codeOk': ['Código aplicado: {d}. Não acumulável com outras promoções.', 'Code applied: {d}. Cannot be combined with other offers.', 'Código aplicado: {d}. No acumulable con otras promociones.'],
  'co.giftLater': ['Recebemos o código. Confirmamos o saldo e descontamos no pagamento.', 'Got the code. We will check the balance and take it off at payment.', 'Recibimos el código. Comprobamos el saldo y lo descontamos en el pago.'],
  'co.giftChecking': ['A verificar o cartão...', 'Checking the card...', 'Comprobando la tarjeta...'],
  'co.giftOk': ['Cartão aplicado. Saldo disponível: {n}{until}.', 'Card applied. Available balance: {n}{until}.', 'Tarjeta aplicada. Saldo disponible: {n}{until}.'],
  'co.giftUntil': [', válido até {d}', ', valid until {d}', ', válida hasta el {d}'],
  'co.giftEmpty': ['Este cartão já não tem saldo.', 'This card has no balance left.', 'Esta tarjeta ya no tiene saldo.'],
  'co.giftExpired': ['Este cartão já passou a validade.', 'This card has expired.', 'Esta tarjeta ha caducado.'],
  'co.giftNotFound': ['Não encontrámos este cartão. Confirma o código.', "We couldn't find this card. Check the code.", 'No encontramos esta tarjeta. Revisa el código.'],
  'co.giftOffline': ['Não conseguimos verificar agora. Confirmamos o saldo e descontamos no pagamento.', "We can't check it right now. We will confirm the balance and take it off at payment.", 'Ahora no podemos comprobarlo. Confirmamos el saldo y lo descontamos en el pago.'],
  'co.delivery': ['Entrega', 'Delivery', 'Entrega'],
  'co.yourData': ['Os teus dados', 'Your details', 'Tus datos'],
  'co.discount': ['Desconto {code}', 'Discount {code}', 'Descuento {code}'],
  'co.free': ['Grátis', 'Free', 'Gratis'],
  'co.opening': ['A abrir o pagamento...', 'Opening payment...', 'Abriendo el pago...'],
  'co.error': ['Não conseguimos enviar a encomenda. Tenta outra vez.', "We couldn't send your order. Please try again.", 'No hemos podido enviar el pedido. Inténtalo otra vez.'],
  'co.welcomeOnly': ['O código {code} é para quem subscreve a newsletter. Usa o email com que subscreveste ou subscreve no fundo da página.', 'The {code} code is for newsletter subscribers. Use the email you subscribed with, or subscribe at the bottom of the page.', 'El código {code} es para quien se suscribe a la newsletter. Usa el email con el que te suscribiste o suscríbete al final de la página.'],
  'co.welcomeUsed': ['O código {code} já foi usado numa encomenda com este email.', 'The {code} code has already been used on an order with this email.', 'El código {code} ya se usó en un pedido con este email.'],
  'pack.hoodie-tshirt': ['Pack Hoodie + T-shirt', 'Hoodie + T-shirt bundle', 'Pack Hoodie + Camiseta'],
  'pack.crewneck-tshirt': ['Pack Crewneck + T-shirt', 'Crewneck + T-shirt bundle', 'Pack Crewneck + Camiseta'],
  'pack.hoodie-cap': ['Pack Hoodie + Cap', 'Hoodie + Cap bundle', 'Pack Hoodie + Gorra'],
  'pack.tshirt-cap': ['Pack T-shirt + Cap', 'T-shirt + Cap bundle', 'Pack Camiseta + Gorra'],
  'news.bfSub': ['Vais ser dos primeiros a saber das novidades, dos drops novos e dos próximos descontos.', "You'll be among the first to hear about new drops and upcoming offers.", 'Serás de los primeros en enterarte de las novedades, los drops nuevos y los próximos descuentos.'],
  'vol.more1': ['Junta mais 1 scrunchie e esse fica oferecido.', 'Add 1 more scrunchie and it is on us.', 'Añade 1 scrunchie más y te lo regalamos.'],
  'vol.moreN': ['Junta mais {n} scrunchies e o 4.º fica oferecido.', 'Add {n} more scrunchies and the 4th is on us.', 'Añade {n} scrunchies más y el 4.º te lo regalamos.'],
  'pack.scrunchie-4x3': ['Scrunchies: leva 4, paga 3', 'Scrunchies: buy 3, get 1 free', 'Scrunchies: llévate 4, paga 3'],
  'packs': ['Packs', 'Bundles', 'Packs'],
  'co.codeExcluded': ['Este código não se aplica às peças que tens no carrinho (por exemplo, às malas de crochet).', 'This code does not apply to the items in your cart (for example, crochet bags).', 'Este código no se aplica a las prendas de tu cesta (por ejemplo, a los bolsos de ganchillo).'],
  'co.codePromo': ['Os códigos não se juntam às peças em promoção nem aos packs.', 'Codes do not apply to discounted pieces or bundles.', 'Los códigos no se aplican a las prendas en promoción ni a los packs.'],
  'ok.paid': ['Encomenda feita!', 'Order placed!', '¡Pedido hecho!'],
} satisfies Record<string, readonly [string, string, string]>;

const i = lang === 'en' ? 1 : lang === 'es' ? 2 : 0;

export const tc = (key: keyof typeof dict, vars: Record<string, string | number> = {}) =>
  dict[key][i].replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));

/** Preço na língua da página */
export const money = (v: number) => fmt(v, lang);
/** Caminho em português traduzido para a língua da página */
export const localPath = (p: string) => path(lang, p);
/** Data curta na língua da página */
export const shortDate = (d: Date) => d.toLocaleDateString(lang === 'en' ? 'en-GB' : lang === 'es' ? 'es-ES' : 'pt-PT');
