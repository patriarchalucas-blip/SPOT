// CONVITE QUE SE PERDIA NA INSTALAÇÃO (08/10/2026).
//
// Quem recebe o link de convite sem ter o app abre /c/<código> no Safari, vai
// pra App Store, instala — e o app abre sem saber de onde a pessoa veio: o
// código ficou no Safari, que o app não lê. A família do sócio do Lucas entrou
// assim numa noite (Elton convidou; Roberta, Felipe, Gabriel... ninguém virou
// amigo de ninguém).
//
// O que dá pra saber nos dois lados é a CONEXÃO: o celular que abriu o link e
// o app instalado minutos depois saem pelo mesmo endereço. A página do link
// anota "esta conexão abriu o convite X" por 2 horas; a conta NOVA que entra
// pela mesma conexão recebe a pergunta "X te convidou. Adicionar?".
//
// Pergunta, nunca amizade direta: a conexão pode ser compartilhada (Wi-Fi de
// casa, do escritório), e aí o pior caso é uma sugestão errada que a pessoa
// recusa. O endereço nunca é guardado — só um resumo embaralhado dele.
//
// Não pega quem abre o link no Wi-Fi e instala no 4G, nem quem usa a
// Retransmissão Privada do iCloud no Safari. Pra esses, tocar no link de novo
// com o app instalado continua funcionando.

export const TTL_CONVITE_CONEXAO = 2 * 60 * 60;

// tipo 'lista' (26/10): a LISTA PÚBLICA (/l/) usa o mesmo truque — quem
// recebeu "os spots do Lucas em Chicago", instalou e entrou encontra a lista
// no app. Chave separada: abrir uma lista não pode virar convite de amizade.
// tipo 'news' (09/12): o link da NEWSLETTER (quiz da sexta, lista dos Hotspots)
// aberto no navegador por quem ainda não tem o app.
export async function chaveDaConexao(request, tipo) {
  const ip = request.headers.get('CF-Connecting-IP') || '';
  if (!ip) return null;
  const [sal, pre] = tipo === 'lista' ? ['spot-lista|', 'lista_con_'] : tipo === 'news' ? ['spot-news|', 'news_con_'] : ['spot-convite|', 'convite_con_'];
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sal + ip));
  return pre + [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
}

// O que pode ser guardado como link da newsletter: só estes dois formatos.
export function destinoDaNewsletter(d) {
  const s = String(d || '');
  return /^\/q\/\d{4}-\d{2}-\d{2}(\?r=[1-4])?$/.test(s) || /^\/\?hs=[A-Za-z0-9_-]{1,300}$/.test(s) ? s : '';
}

// O robô do WhatsApp (e afins) também abre /c/ pra montar a prévia — do
// servidor dele, não do celular de ninguém. Não anota.
export function ehRobo(request) {
  const ua = request.headers.get('User-Agent') || '';
  return !ua || /bot|crawl|spider|facebookexternalhit|whatsapp|telegram|slack|discord|preview|embedly|curl|wget/i.test(ua);
}
