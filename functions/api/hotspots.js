import { quemEsta } from './_auth.js';
import { acharDono, avisarDono } from './_aviso-dono.js';
import { lerKV, gravarKV } from './_kv.js';
import { idDaFoto } from './place-photo.js';
import { enviarNewsletter, enviarRestoDaNewsletter } from './_newsletter.js';
import { escreverHistoria } from './_historia.js';
import { comRegistro, textoDoErro } from './_robos.js';

// Cloudflare Pages Function — O ROBÔ DOS HOTSPOTS: /api/hotspots (26/10/2026).
//
// "Hotspots em [cidade]" = os lugares que VÁRIAS vozes da cena citaram nas
// últimas semanas. Uma voz sozinha não vira Hotspot: seria copiar a lista de
// alguém. O sinal é o cruzamento.
//
// A RODADA (toda semana, quarta à noite — .github/workflows/hotspots.yml):
//   1. lê as fontes: canais do YouTube (o vídeo novo e a descrição, onde
//      esse tipo de criador põe nome e endereço) e páginas de guia;
//   2. a IA (Haiku, como o importar.js) separa os lugares de cada vídeo ou
//      página, e QUEM indicou (num vídeo de "favoritos do chef X", a voz é o
//      chef, não o canal). Cada vídeo é lido UMA vez e guardado;
//   3. cada lugar é achado no Google uma vez e guardado (1 ano) — "Galeto
//      Sat's" escrito de três jeitos vira o mesmo lugar;
//   4. conta as vozes por lugar, com peso pro recente, e monta a lista da
//      semana de cada cidade;
//   5. avisa o dono no celular. Ele abre o app (Ajustes → Hotspots da semana),
//      tira o que não quiser e, se não mexer, sai sozinho sexta às 8h, junto
//      com a newsletter (_newsletter.js).
//
// PUBLICAR = gravar a lista como spots da conta-fonte (`oqms_previa`), numa
// viagem "Hotspots em <cidade>". Ninguém vê de onde vem; o nome de quem
// indicou nunca sai daqui (a página de aprovar é só do dono).
//
// O QUE NÃO ENTRA: vídeo patrocinado (publi), o restaurante de quem indica, e
// o Instagram (ler em volume pede login e vai contra as regras deles).
//
// QUEM CHAMA: o dono (moderadores), logado, pode tudo. Sem login, só as duas
// operações do agendador, e elas se protegem sozinhas: "rodar" não roda de
// novo na mesma semana, "publicar" só faz algo sexta depois das 8h e uma vez
// por semana. Chamar à toa não gasta nada a mais.

const SB_URL = 'https://hkbynilmpsfamsqochnk.supabase.co';
const MODELO = 'claude-haiku-4-5';
const CONTA_FONTE = 'oqms_previa';
const CIDADES = ['São Paulo', 'Rio de Janeiro', 'Salvador'];
const POR_CIDADE = 5;            // lugares por lista (o Lucas, 11/11: "5 tá suficiente"; era 12)
// Mira de 5 (o Lucas, 27/10: "4 é muito pouco"): com menos de 5 lugares de 2+
// vozes, a lista completa com as indicações mais recentes de UMA voz, marcadas
// (umaVoz) pra página de aprovar mostrar e o dono decidir se ficam.
const MINIMO_POR_CIDADE = 5;
const MIN_VOZES = 2;
const JANELA_DIAS = 180;         // o que conta
const DESCANSO_SEMANAS = 8;      // quem já saiu na lista fica de fora esse tempo (ver montarLista)
const MAX_VIDEOS_NOVOS = 80;     // por rodada: freio contra fonte que despeja centenas
const MAX_BUSCAS_GOOGLE = 150;   // por rodada
const ANO = 60 * 60 * 24 * 365;

// As fontes aprovadas pelo Lucas (26/10). A página de aprovar põe e tira;
// isto é só o ponto de partida quando o KV ainda não tem nada.
//   cidades: em que listas a fonte conta (vazio = todas).
//   busca:   termo pra puxar vídeos ANTIGOS do canal na 1ª vez (o feed só
//            traz os 15 últimos).
//   soComACidade: só lê o vídeo que cita a cidade (canal que mistura
//            receita e viagem, como o do Mohamad).
export const FONTES_INICIAIS = [
  { id: 'yt:UCP_vl0ReyC4nKz2LvuI8KXw', tipo: 'youtube', canal: 'UCP_vl0ReyC4nKz2LvuI8KXw', nome: 'Onde o Bruno Come', cidades: ['São Paulo'] },
  { id: 'yt:UCTTKtO5pU4OC7dqxG2bZflw', tipo: 'youtube', canal: 'UCTTKtO5pU4OC7dqxG2bZflw', nome: 'Gaba', cidades: ['São Paulo'] },
  { id: 'yt:UCKPNGvNmpWwlYF58egvP5Rg', tipo: 'youtube', canal: 'UCKPNGvNmpWwlYF58egvP5Rg', nome: 'Caio Pra Dentro', cidades: [] },
  // A série "Favoritos da cidade" do Mohamad Hindi: cada episódio é um chef
  // dizendo onde come (cada chef = uma voz). Pela PLAYLIST, não pelo canal: o
  // canal é quase todo receita, e a busca de vídeos antigos não responde a
  // pedido vindo do servidor; o feed da playlist responde.
  { id: 'yt:pl:PLpUs89aC5iYRU79N54mFHNZG_HAZU4Y5Q', tipo: 'youtube', playlist: 'PLpUs89aC5iYRU79N54mFHNZG_HAZU4Y5Q', nome: 'Favoritos da cidade (Rio)', cidades: ['Rio de Janeiro'] },
  // A mesma série, de SP (05/11): São Paulo saía com 0 por falta de 2ª voz.
  { id: 'yt:pl:PLpUs89aC5iYTtOrgd9ad7byC6nIPxgySL', tipo: 'youtube', playlist: 'PLpUs89aC5iYTtOrgd9ad7byC6nIPxgySL', nome: 'Favoritos da cidade (SP)', cidades: ['São Paulo'] },
  { id: 'pg:thesummerhunter-rio', tipo: 'pagina', url: 'https://thesummerhunter.com/rio-de-janeiro-miniguia-novidades-2026/', nome: 'The Summer Hunter', cidades: ['Rio de Janeiro'] },
  { id: 'pg:timeout-rio', tipo: 'pagina', url: 'https://www.timeout.com/pt/rio-de-janeiro/restaurantes', nome: 'Time Out Rio', cidades: ['Rio de Janeiro'] }
];

// Mais vozes pra São Paulo (11/11, o Lucas: "pode adicionar mais influencers"):
// a lista de SP saía com 5 lugares, boa parte de uma voz só. Achados pela busca
// do YouTube (quem publicou sobre restaurante em SP no mês) e conferidos pelo
// feed: publicam toda semana e o nome do lugar vem no título ou na descrição.
// De fora, por serem dica em massa/entretenimento: Turistando SP, Onde ir em
// Sp, Corbucci Eats, NerdsFamintos. As duas páginas são as capas de comida da
// Veja São Paulo e do Guia Folha (mudam todo dia; a chave é o conteúdo).
// Entram UMA vez na lista do KV (ver lerFontes); o dono tira na página de aprovar.
export const FONTES_DEPOIS = [
  { id: 'yt:UCTznRtp5NGLUgSVV8V69V_Q', tipo: 'youtube', canal: 'UCTznRtp5NGLUgSVV8V69V_Q', nome: 'Sobre a Mesa (Marcio Cabral)', cidades: ['São Paulo'] },
  // noticia: capa de jornal cita lugar por qualquer motivo (evento, lançamento),
  // não é indicação — reforça um lugar que um curador citou, sozinha não conta.
  { id: 'pg:vejasp-comer-e-beber', tipo: 'pagina', url: 'https://vejasp.abril.com.br/comer-e-beber/', nome: 'Veja São Paulo', cidades: ['São Paulo'], noticia: true },
  { id: 'pg:guiafolha-restaurantes', tipo: 'pagina', url: 'https://guia.folha.uol.com.br/restaurantes/', nome: 'Guia Folha', cidades: ['São Paulo'], noticia: true },
  // 18/11, o Lucas: "queria coisas mais high level em restaurantes". Saem os
  // canais de boteco/burger (FONTES_FORA) e entram guia e crítico. Testados
  // daqui: Michelin responde 202 (barra robô) e a Time Out não tem página de SP.
  // O 50 Best é uma lista parada: vale a data da 1ª leitura e vai esfriando
  // (primeiraVezNaPagina), mesmo que a página mude e seja relida.
  { id: 'pg:50best-latam', tipo: 'pagina', url: 'https://www.theworlds50best.com/latinamerica/en/list/1-50', nome: "Latin America's 50 Best", cidades: ['São Paulo', 'Rio de Janeiro'] },
  // O crítico da Veja SP. vozDe: é a mesma casa da capa da Veja — as duas
  // juntas contam UMA voz (e, por ele, deixa de ser só notícia).
  { id: 'pg:vejasp-lorencato', tipo: 'pagina', url: 'https://vejasp.abril.com.br/coluna/arnaldo-lorencato/', nome: 'Blog do Lorençato (Veja SP)', cidades: ['São Paulo'], vozDe: 'pg:vejasp-comer-e-beber' },
  // Salvador (14/12, o Lucas escolheu os 4): lá quem indica comida está no
  // TikTok, não no YouTube. O perfil do TikTok barra robô; a página de
  // "incorporar perfil" (/embed/@nome) não, e traz os ~10 vídeos mais
  // recentes com a legenda (ver videosDoTiktok).
  { id: 'tt:ondecomeremsalvador', tipo: 'tiktok', perfil: 'ondecomeremsalvador', nome: 'Onde Comer em Salvador', cidades: ['Salvador'] },
  { id: 'tt:comeremssa', tipo: 'tiktok', perfil: 'comeremssa', nome: 'Comer em SSA', cidades: ['Salvador'] },
  { id: 'tt:pietro.chef', tipo: 'tiktok', perfil: 'pietro.chef', nome: 'Pietro Chef', cidades: ['Salvador'] },
  { id: 'tt:salvadordicaas', tipo: 'tiktok', perfil: 'salvadordicaas', nome: 'Salvador Dicas', cidades: ['Salvador'] },
  // 14/12, o Lucas: "marcadeoxente - adicionar".
  { id: 'tt:marcadeoxente', tipo: 'tiktok', perfil: 'marcadeoxente', nome: 'Marca de Oxente', cidades: ['Salvador'] },
  { id: 'pg:paladar-restaurantes', tipo: 'pagina', url: 'https://www.estadao.com.br/paladar/restaurantes-e-bares/', nome: 'Paladar (Estadão)', cidades: ['São Paulo'], noticia: true }
];

const SISTEMA = `Você lê a descrição de um vídeo (ou o texto de uma página) de quem indica restaurantes, bares e cafés. Separe cada LUGAR concreto indicado.

Para cada lugar:
- nome: o nome do lugar, com a grafia certa.
- endereco: rua e número se o texto der; senão vazio.
- bairro: se o texto der; senão vazio.
- cidade: o nome completo da cidade ("São Paulo", "Rio de Janeiro", "Nova York"). Use o contexto (hashtags, título). Vazio se não der pra saber.
- voz: QUEM está indicando o lugar. Se o vídeo é "os favoritos do chef X" ou "onde a Y gosta de comer", a voz é X ou Y. Se é o próprio criador indo ao lugar, a voz é o nome do canal.
- proprio: true se o lugar é de quem indica (dono, chef, sócio, trabalha lá — ex.: "prato favorito no meu restaurante", "garçom do lugar"). Senão false.
- negativo: true se a indicação é negativa ou duvidosa ("o pior", "não vale", "decepcionou"). Senão false.

E no fim:
- publi: true se o conteúdo é patrocinado ou publicidade (#publi, "publicidade", "parceria", marca agradecida como patrocinadora, cupom de desconto da casa).

Não entram: cidades ou bairros sozinhos, marcas de produto, pratos sem restaurante, delivery de aplicativo genérico. Lugar repetido entra uma vez.`;

const ESQUEMA = {
  type: 'object',
  properties: {
    publi: { type: 'boolean' },
    lugares: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          nome: { type: 'string' }, endereco: { type: 'string' }, bairro: { type: 'string' },
          cidade: { type: 'string' }, voz: { type: 'string' },
          proprio: { type: 'boolean' }, negativo: { type: 'boolean' }
        },
        required: ['nome', 'endereco', 'bairro', 'cidade', 'voz', 'proprio', 'negativo'],
        additionalProperties: false
      }
    }
  },
  required: ['publi', 'lugares'],
  additionalProperties: false
};

// ─────────────────────────── rotas ───────────────────────────

export async function onRequestGet(context) {
  const { request, env } = context;
  const dono = await ehDono(request, env);
  if (!dono) return json({ error: 'so_o_dono' }, 403);
  return json(await estado(env));
}

export async function onRequestPost(context) {
  const { request, env } = context;
  let body;
  try { body = await request.json() } catch (e) { return json({ error: 'bad_request' }, 400) }
  const op = String(body.op || '');
  const dono = await ehDono(request, env);

  if (op === 'rodar') {
    if (!dono) {
      const ultima = parseInt((await lerKV(env, 'hs_ultima_rodada')) || '0', 10);
      // Rodada que saiu VAZIA (fonte fora do ar, YouTube recusando) pode
      // tentar de novo depois de 1 hora, sem esperar a semana.
      const sem = await lerJSON(env, 'hs_semana');
      const vazia = sem && sem.listas && sem.listas.every((l) => !l.lugares.length);
      // Uma rodada AUTOMÁTICA por semana (05/11). Antes a trava contava 6 dias
      // desde QUALQUER rodada: o "Buscar novidades" do dono na terça (27/10)
      // barrou a de sexta (30/10) e a lista ficou parada.
      const ja = (await lerKV(env, 'hs_rodada_auto')) === semanaDe(Date.now());
      if (vazia ? Date.now() - ultima < 3600 * 1000 : ja) return json({ ok: true, pulou: 'cedo' });
      // Uma de cada vez: a trava da semana só é gravada no FIM (minutos depois),
      // e chamadas juntas pagavam a rodada inteira cada uma.
      if (await lerKV(env, 'hs_rodando')) return json({ ok: true, pulou: 'rodando' });
      await gravarKV(env, 'hs_rodando', '1', 15 * 60);
    }
    // Bate o ponto no painel dos robôs (_robos.js), dando certo ou não.
    const r = await comRegistro(env, 'hotspots-leitura', () => rodar(env), resumoDaLeitura);
    if (!dono && r.ok) await gravarKV(env, 'hs_rodada_auto', semanaDe(Date.now()), ANO);
    if (dono) return json(r);
    if (!r.ok) return json({ ok: false, error: r.error });
    const n = (r.listas || []).reduce((a, l) => a + l.lugares.length, 0);
    await avisarDono(env, 'Hotspots da semana prontos', n + ' lugares pra olhar. Se não mexer, sai sexta às 8h.', 'hotspots');
    // Pra quem não é o dono, só números: a lista (e quem indicou) não sai daqui.
    return json({ ok: true, lugares: n, porCidade: r.listas.map((l) => [l.cidade, l.lugares.length]), novosVideos: r.novosVideos, buscas: r.buscas,
      log: r.log.length, porFonte: r.porFonte, citacoes: r.citacoes, validas: r.validas });
  }
  if (op === 'previa') return json(await previa(env));
  // A aba Hotspots do app: só a lista JÁ PUBLICADA (a da semana em curso o
  // dono ainda pode mexer até sexta 8h). Aberta sem login, como a prévia.
  if (op === 'vitrine') return json(await vitrine(env));
  if (op === 'publicar') {
    if (!dono && !ehHoraDePublicar(new Date())) return json({ ok: true, pulou: 'fora_da_hora' });
    // "Já estava publicada" só conta uma vez (o agendador chama três vezes).
    const r = await comRegistro(env, 'hotspots-publicacao', async () => {
      const p = await publicar(env, !!dono);
      // A leitura falhou e o que está no ar é de outra semana: não é "já
      // publicada", e a newsletter não sai de novo com a lista velha.
      return p.velha ? { ok: false, error: 'sem_lista_nova' } : p;
    }, (p) => ({
      ok: !!p.ok, resumo: !p.ok ? textoDoErro(p.error) : p.pulou ? 'A lista da semana já estava no ar' : resumoDaPublicacao(p),
      seNaoHouve: p.ok && p.pulou ? 3 * 86400000 : 0 }));
    // A newsletter sai com a publicação do agendador (não com o "Publicar
    // agora" do dono no meio da semana). Chamar de novo não repete o envio.
    if (!dono && r.ok) {
      const vitrineDeAgora = await lerJSON(env, 'hs_vitrine');
      const n = await comRegistro(env, 'newsletter', () => enviarNewsletter(env, vitrineDeAgora, Date.now(), false),
        (e) => ({ ok: !!e.ok, resumo: resumoDaNewsletter(e), seNaoHouve: e.ok ? 12 * 3600000 : 0 }));
      r.newsletter = { ok: n.ok, error: n.error, envios: n.envios, falhas: n.falhas, quiz: n.quiz };
    }
    return json(r);
  }
  // O que a newsletter deixou pra trás por causa do teto diário (reserva do
  // login, _newsletter.js). O agendador chama todo dia; sem pendência não faz
  // nada, e quem recebeu não recebe de novo — por isso dispensa login.
  if (op === 'newsletter_resto') {
    const vitrineDeAgora = await lerJSON(env, 'hs_vitrine');
    const n = await comRegistro(env, 'newsletter-resto', () => enviarRestoDaNewsletter(env, vitrineDeAgora, Date.now()),
      (e) => ({ ok: !!e.ok, resumo: e.pulou === 'nada_pendente' ? 'Nada pendente' : e.pulou === 'vencida' ? 'A edição pendente venceu' : resumoDaNewsletter(e) }));
    return json({ ok: n.ok, pulou: n.pulou, error: n.error, envios: n.envios, falhas: n.falhas, adiados: n.adiados });
  }
  if (!dono) return json({ error: 'so_o_dono' }, 403);

  // O dono manda a edição de agora pra lista de teste, quando quiser.
  if (op === 'newsletter_teste') {
    const r = await enviarNewsletter(env, await lerJSON(env, 'hs_vitrine'), Date.now(), true);
    // As histórias que o teste escreveu aparecem também na página de aprovar
    // (a lista da semana), sem esperar a rodada de quarta.
    const sem = await lerJSON(env, 'hs_semana');
    if (sem && sem.listas) {
      let mudou = false;
      for (const l of sem.listas) for (const x of l.lugares || []) {
        if (x.historia || !x.g || !x.g.id) continue;
        const h = await lerJSON(env, 'hs_hist_' + x.g.id);
        if (h) { x.historia = h; mudou = true }
      }
      if (mudou) await gravarKV(env, 'hs_semana', JSON.stringify(sem), ANO);
    }
    return json(r);
  }

  // Enche a base de indicações com o que já foi lido (sem gastar Google nem IA).
  if (op === 'indicacoes') return json(await montarIndicacoes(env));

  // O dono põe um lugar que conhece (18/12, o Lucas: "se eu quiser adicionar
  // um restaurante que conheço e esteja em alta?"). Ver lugarEscolhido.
  if (op === 'lugar_por') {
    const id = String(body.id || ''), cidade = String(body.cidade || '');
    if (!/^[A-Za-z0-9_-]{10,300}$/.test(id) || !CIDADES.includes(cidade)) return json({ error: 'bad_request' }, 400);
    const g = await lugarPeloId(env, id, cidade);
    if (!g) return json({ error: 'outra_cidade' }, 400);
    const agora = Date.now();
    const manuais = ((await lerJSON(env, 'hs_manuais')) || []).filter((m) => m.item.chave !== 'g:' + g.id);
    manuais.push({ cidade, item: lugarEscolhido(g), em: agora });
    await gravarKV(env, 'hs_manuais', JSON.stringify(manuais), ANO);
    const semana = await lerJSON(env, 'hs_semana');
    if (semana) {
      semana.tirados = (semana.tirados || []).filter((t) => t !== 'g:' + g.id);
      for (const l of semana.listas) if (l.cidade === cidade) l.lugares = comEscolhidos(l.lugares, manuais.filter((m) => m.cidade === cidade), semana.tirados);
      if (!semana.listas.some((l) => l.cidade === cidade)) semana.listas.push({ cidade, lugares: comEscolhidos([], manuais.filter((m) => m.cidade === cidade), semana.tirados) });
      await completarListas(env, semana);
      await gravarKV(env, 'hs_semana', JSON.stringify(semana), ANO);
    }
    return json(await estado(env));
  }

  if (op === 'tirar' || op === 'voltar') {
    const semana = await lerJSON(env, 'hs_semana');
    if (!semana) return json({ error: 'sem_lista' }, 404);
    const chave = String(body.chave || '');
    // Lugar escolhido pelo dono: tirar é tirar de vez (não volta na rodada seguinte).
    const manuais = (await lerJSON(env, 'hs_manuais')) || [];
    if (op === 'tirar' && manuais.some((m) => m.item.chave === chave)) {
      await gravarKV(env, 'hs_manuais', JSON.stringify(manuais.filter((m) => m.item.chave !== chave)), ANO);
      for (const l of semana.listas) l.lugares = l.lugares.filter((x) => !(x.manual && x.chave === chave));
      await completarListas(env, semana);
      await gravarKV(env, 'hs_semana', JSON.stringify(semana), ANO);
      return json(await estado(env));
    }
    const t = new Set(semana.tirados || []);
    if (op === 'tirar') t.add(chave); else t.delete(chave);
    semana.tirados = [...t];
    // Tirou um: o próximo da fila entra, a lista fica em 5 (21/12).
    if (op === 'tirar') await completarListas(env, semana);
    await gravarKV(env, 'hs_semana', JSON.stringify(semana), ANO);
    return json(await estado(env));
  }
  if (op === 'fonte_por' || op === 'fonte_tirar') {
    const fontes = await lerFontes(env);
    if (op === 'fonte_tirar') {
      const id = String(body.id || '');
      await gravarKV(env, 'hs_fontes', JSON.stringify(fontes.filter((f) => f.id !== id)), ANO * 10);
      return json(await estado(env));
    }
    const nova = await fonteDoEndereco(String(body.endereco || ''), body.cidades);
    if (!nova) return json({ error: 'fonte_invalida' }, 400);
    if (!fontes.some((f) => f.id === nova.id)) fontes.push(nova);
    await gravarKV(env, 'hs_fontes', JSON.stringify(fontes), ANO * 10);
    return json(await estado(env));
  }
  return json({ error: 'op' }, 400);
}

// O que cada rodada diz no painel dos robôs: uma frase, só números.
const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
export function resumoDaLeitura(r) {
  if (!r.ok) return { ok: false, resumo: textoDoErro(r.error) };
  const comLugar = (r.listas || []).filter((l) => l.lugares.length);
  const n = comLugar.reduce((a, l) => a + l.lugares.length, 0);
  return { ok: true, resumo: plural(n, 'lugar', 'lugares') + ' em ' + plural(comLugar.length, 'cidade', 'cidades') + ' · ' + plural(r.novosVideos || 0, 'vídeo novo', 'vídeos novos') };
}
export function resumoDaPublicacao(p) {
  const feitas = (p.resultado || []).filter((c) => !c.error);
  const entraram = feitas.reduce((a, c) => a + (c.entraram || 0), 0);
  const falhas = (p.resultado || []).length - feitas.length;
  return plural(feitas.length, 'cidade', 'cidades') + ' no ar · ' + plural(entraram, 'lugar novo', 'lugares novos') + (falhas ? ' · ' + plural(falhas, 'cidade falhou', 'cidades falharam') : '');
}
export function resumoDaNewsletter(e) {
  if (e.error) return textoDoErro(e.error);
  return plural(e.envios || 0, 'e-mail', 'e-mails') + ' em ' + plural((e.edicoes || []).length, 'cidade', 'cidades')
    + (e.falhas ? ' · ' + plural(e.falhas, 'falhou', 'falharam') : '') + (e.adiados ? ' · ' + plural(e.adiados, 'ficou', 'ficaram') + ' pra amanhã' : '');
}

// Quem pode mexer: qualquer moderador (18/12, o Lucas liberou o Jezler). O
// aviso no celular continua indo só pra quem recebe (acharDono).
async function ehDono(request, env) {
  if (!env.SUPABASE_SERVICE_KEY_SP) return false;
  const quem = await quemEsta(request, env);
  if (!quem.permitir || !quem.uid) return false;
  if (/^[0-9a-f-]{36}$/i.test(quem.uid)) {
    const mods = await sbGet(env)('/rest/v1/moderadores?select=user_id&user_id=eq.' + quem.uid);
    if ((mods || []).some((m) => m && m.user_id === quem.uid)) return true;
  }
  const dono = await acharDono(sbGet(env), env);
  return !!(dono && dono.id === quem.uid);
}

// Sexta, 8h em Brasília (UTC-3, sem horário de verão desde 2019) = 11h UTC.
// Era 17h até 08/12/2026: o Lucas mudou pra newsletter chegar de manhã. A
// janela vai até sábado 9h (12h UTC): o agendador do GitHub atrasa HORAS (em
// 06/11 a chamada chegou 4 h depois). Publicar duas vezes não acontece
// ("ja_publicada").
export function ehHoraDePublicar(agora) {
  const d = agora.getUTCDay(), h = agora.getUTCHours();
  return (d === 5 && h >= 11) || (d === 6 && h < 12);
}

// A sexta da janela em que estamos (sábado de manhã ainda é a da véspera).
export function sextaDaJanela(ms) {
  return new Date(ms - (new Date(ms).getUTCDay() === 6 ? 86400000 : 0)).toISOString().slice(0, 10);
}

// A semana do robô é a da sexta que a rodada prepara: devolve a data da
// PRÓXIMA sexta (UTC), ou a de hoje se já é sexta. De sábado a sexta, tudo cai
// na mesma. Atraso do agendador (a de 10/12 rodou 14h depois) cai na mesma.
// Até 12/12/2026 contava pra TRÁS a partir da sexta, quando a rodada era
// sexta 02h UTC; com ela na quinta 02h (desde 08/12), a de 10/12 caiu na
// semana da de 04/12, pulou ("cedo") e a lista de 11/12 repetiu a anterior.
export function semanaDe(ms) {
  const d = new Date(ms);
  const avancar = (5 - d.getUTCDay() + 7) % 7;
  return new Date(ms + avancar * 86400000).toISOString().slice(0, 10);
}

async function estado(env) {
  return {
    cidades: CIDADES,
    fontes: await lerFontes(env),
    semana: await lerJSON(env, 'hs_semana'),
    publicada: await lerJSON(env, 'hs_publicada'),
    ultima_rodada: parseInt((await lerKV(env, 'hs_ultima_rodada')) || '0', 10) || null,
    ligado: !!(env.ANTHROPIC_API_KEY && env.GOOGLE_PLACES_KEY && env.SUPABASE_SERVICE_KEY_SP)
  };
}

// ─────────────────────────── a rodada ───────────────────────────

async function rodar(envDeFora) {
  if (!envDeFora.ANTHROPIC_API_KEY || !envDeFora.GOOGLE_PLACES_KEY) return { ok: false, error: 'sem_chave' };
  const env = comContadorDoKV(envDeFora);
  await gravarKV(env, 'hs_ultima_rodada', String(Date.now()), ANO);
  const fontes = await lerFontes(env);
  const log = [];
  let novosVideos = 0, naoLeu = 0;
  // O índice de cada fonte JÁ traz o que a IA leu de cada vídeo: o que está
  // nele não precisa ser relido do KV (ver citacoesDasFontes).
  const indices = await lerIndices(env, fontes);

  // 1+2. cada fonte: os itens (vídeo ou página) que ainda não foram lidos
  const faltam = [];  // [{f, it}] ainda não lidos pela IA
  const porFonte = [];  // [itens vistos agora, já lidos antes] — só números
  const vistos = new Map();  // fonte -> [{chave, data}] que o feed mostrou hoje
  for (const f of fontes) {
    let itens = [];
    try { itens = await itensDaFonte(env, f) } catch (e) { log.push(f.nome + ': falhou ao ler'); porFonte.push([0, 0]); continue }
    let jaLidos = 0;
    const noIndice = new Set((indices.get(f.id) || []).map((x) => x.chave));
    vistos.set(f.id, itens.map((it) => ({ chave: it.chave, data: it.data })));
    for (const it of itens) {
      if (noIndice.has(it.chave) || await lerKV(env, 'hs_item_' + it.chave)) jaLidos++;
      else if (faltam.length < MAX_VIDEOS_NOVOS && valeLer(it, f, Date.now())) faltam.push({ f, it });
    }
    porFonte.push([itens.length, jaLidos]);
  }
  // A IA lê de 6 em 6 ao mesmo tempo: 60 vídeos em ~1 min em vez de 5.
  const novosPorFonte = new Map();
  await emLotes(faltam, 6, async ({ f, it }) => {
    novosVideos++;
    const ext = await extrair(env, it, f);
    if (!ext) { naoLeu++; log.push(f.nome + ': a IA não leu "' + it.titulo.slice(0, 40) + '"'); return }
    const lido = { data: it.data, publi: ext.publi || ehPubliPeloTexto(it.texto), lugares: ext.lugares, titulo: it.titulo.slice(0, 120) };
    await gravarKV(env, 'hs_item_' + it.chave, JSON.stringify(lido), ANO * 2);
    if (!novosPorFonte.has(f.id)) novosPorFonte.set(f.id, []);
    novosPorFonte.get(f.id).push(Object.assign({ chave: it.chave }, lido, { lido: 1 }));
  });
  const citacoes = await citacoesDasFontes(env, fontes, vistos, novosPorFonte, true, indices);

  // 3. achar no Google o que ainda não foi achado (só o que pode contar)
  const validas = citacoesValidas(primeiraVezNaPagina(citacoes), Date.now());
  const buscas = await juntarAoGoogle(env, validas, MAX_BUSCAS_GOOGLE);
  // A base de indicações (migração 043): todo lugar citado, não só os 5 da
  // semana, pro SpotAI consultar. Falhar aqui não atrapalha a lista.
  const indicacoes = await gravarIndicacoes(env, validas, Date.now());

  // 4. contar e montar
  const anterior = await lerJSON(env, 'hs_semana');
  const jaSaiu = await lerJaSaiu(env);
  const manuais = ((await lerJSON(env, 'hs_manuais')) || []).filter((m) => m.em > Date.now() - ESCOLHIDO_SEMANAS * 7 * 86400000);
  await gravarKV(env, 'hs_manuais', JSON.stringify(manuais), ANO);
  const listas = CIDADES.map((cidade) => ({ cidade, lugares: comEscolhidos(montarLista(validas, cidade, Date.now(), jaSaiu), manuais.filter((m) => m.cidade === cidade), anterior && anterior.tirados) }));
  // A história de cada lugar pra newsletter (_historia.js): a IA pesquisa e
  // rascunha; o dono lê na página de aprovar. Sem história, o lugar sai sem.
  await emLotes(listas.flatMap((l) => l.lugares.map((x) => [x, l.cidade])), 5, async ([x, cidade]) => {
    const h = await escreverHistoria(env, x, cidade);
    if (h) x.historia = h;
  });
  const semana = { criada: Date.now(), listas, tirados: [], log };
  // Lugar tirado na semana passada continua tirado se voltar (o Lucas já disse não).
  if (anterior && anterior.tirados) {
    const chaves = new Set(listas.flatMap((l) => l.lugares.map((x) => x.chave)));
    semana.tirados = anterior.tirados.filter((t) => chaves.has(t));
  }
  semana.kv = env.kvConta.n + 1;
  // Gravação recusada (o KV aceita 1.000 operações por chamada) NÃO pode
  // passar calada: de 04/12 a 18/12 a rodada "terminava", a lista nova nunca
  // era gravada e a de 04/12 saiu três sextas seguidas.
  if (!(await gravarKV(env, 'hs_semana', JSON.stringify(semana), ANO))) return { ok: false, error: 'nao_gravou', kv: env.kvConta.n, log };
  // A IA fora do ar (sem crédito, 429, 529): a lista fica gravada com o que já
  // havia, mas a rodada NÃO deu certo — sem isto o painel ficava verde e a
  // trava da semana barrava a nova tentativa.
  if (naoLeu >= 3 && naoLeu * 2 > faltam.length) return { ok: false, error: 'ia_fora', listas, log, novosVideos, naoLeu, kv: env.kvConta.n };
  return { ok: true, listas, log, novosVideos, buscas, porFonte, citacoes: citacoes.length, validas: validas.length, indicacoes, kv: env.kvConta.n };
}

// O ÍNDICE de cada fonte: tudo que já foi lido dela. A conta é sobre o
// índice, não sobre o que o feed mostra hoje — o feed só traz os 15 últimos,
// e um vídeo de 2 meses atrás continua valendo dentro da janela.
// atualizar: a rodada também regrava o índice (o que saiu da janela cai);
// a montagem da base de indicações só lê.
// O ÍNDICE de cada fonte (hs_idx_<fonte>): tudo que já foi lido dela nos
// últimos JANELA_DIAS, COM a leitura da IA dentro ({chave, data, publi,
// lugares, lido: 1}). Até 18/12 ele guardava só a chave, e a rodada lia do KV
// um item por vídeo: centenas de leituras que cresciam toda semana até passar
// das 1.000 operações que o KV aceita numa chamada — aí tudo falhava calado.
// Índice antigo (sem `lido`) é completado na primeira rodada, dentro do
// orçamento (kvSobra); o que não couber completa na seguinte.
async function lerIndices(env, fontes) {
  const m = new Map();
  for (const f of fontes) m.set(f.id, (await lerJSON(env, 'hs_idx_' + f.id)) || []);
  return m;
}
const KV_LIMITE = 1000;            // operações por chamada (limite do Cloudflare)
const KV_RESERVA = 150;            // o que fica pro fim da rodada (lista, histórias)
export function comContadorDoKV(env) {
  if (env.kvConta) return env;
  const conta = { n: 0 };
  const kv = env.SPOT_KV;
  const contar = (fn) => (...a) => { conta.n++; return fn(...a) };
  const embrulhado = kv ? { get: contar(kv.get.bind(kv)), put: contar(kv.put.bind(kv)), delete: contar((kv.delete || (async () => {})).bind(kv)) } : kv;
  return Object.assign({}, env, { SPOT_KV: embrulhado, kvConta: conta });
}
function kvSobra(env) { return !env.kvConta || env.kvConta.n < KV_LIMITE - KV_RESERVA }

async function citacoesDasFontes(envDeFora, fontes, vistos, novosPorFonte, atualizar, indices) {
  const env = comContadorDoKV(envDeFora);
  const idxs = indices || await lerIndices(env, fontes);
  const citacoes = [];
  const limite = new Date(Date.now() - JANELA_DIAS * 86400000).toISOString().slice(0, 10);
  for (const f of fontes) {
    const antes = idxs.get(f.id) || [];
    // O que acabou de ser lido (com a leitura) vale mais que a entrada antiga.
    const cand = (novosPorFonte.get(f.id) || []).concat(antes, vistos.get(f.id) || [])
      .filter((x, i, a) => a.findIndex((y) => y.chave === x.chave) === i);
    const idx = [];
    let mudou = false;
    for (const x of cand) {
      let lido = x.lido ? x : null;
      if (!lido) {
        if (!kvSobra(env)) { if (antes.some((y) => y.chave === x.chave)) idx.push(x); continue }
        lido = await lerJSON(env, 'hs_item_' + x.chave);
        if (!lido) continue;
        mudou = true;
      }
      const data = lido.data || x.data;
      if (data && data < limite) { mudou = true; continue }
      idx.push({ chave: x.chave, data, publi: !!lido.publi, lugares: lido.lugares || [], lido: 1 });
      if (lido.publi) continue;
      for (const l of lido.lugares || []) citacoes.push(Object.assign({}, l, { data, fonte: f.id, pagina: f.tipo === 'pagina', cidadesDaFonte: f.cidades || [] }, jeitoDaFonte(f)));
    }
    if (atualizar && (mudou || idx.length !== antes.length)) await gravarKV(env, 'hs_idx_' + f.id, JSON.stringify(idx), ANO * 2);
  }
  return citacoes;
}

// Põe em cada citação o lugar do Google (c.g). O que já foi achado fica
// guardado 1 ano no KV; maxBuscas é quanto cabe de busca NOVA (0 = só o
// guardado, sem gastar nada). Devolve quantas buscas fez.
// Desde 18/12 é UMA chave (hs_g_mapa: { chave do lugar: {g, em} }); antes era
// uma por lugar, e cada rodada lia centenas delas (ver lerIndices). A chave
// antiga de cada lugar ainda é lida uma vez, dentro do orçamento, e passa pro mapa.
const G_NAO_DIAS = 30;             // "não achei no Google" tenta de novo depois disto
async function juntarAoGoogle(envDeFora, validas, maxBuscas) {
  const env = comContadorDoKV(envDeFora);
  let buscas = 0;
  const agora = Date.now();
  const mapa = (await lerJSON(env, 'hs_g_mapa')) || {};
  let mudou = false;
  const porLugar = new Map();
  for (const c of validas) {
    const k = 'hs_g_' + await resumo(normalizar(c.nome) + '|' + normalizar(c.cidade));
    if (!porLugar.has(k)) porLugar.set(k, []);
    porLugar.get(k).push(c);
  }
  await emLotes([...porLugar.entries()], 10, async ([k, cs]) => {
    const e = mapa[k];
    let g = e && !(e.g.nao && e.em < agora - G_NAO_DIAS * 86400000) ? e.g : null;
    if (!g && !e && kvSobra(env)) {
      g = await lerJSON(env, k);
      if (g) { mapa[k] = { g, em: agora }; mudou = true }
    }
    if (!g && buscas < maxBuscas) {
      buscas++;
      g = (await acharNoGoogle(env, cs.find((c) => c.endereco) || cs[0])) || { nao: true };
      mapa[k] = { g, em: agora };
      mudou = true;
    }
    for (const c of cs) c.g = g && !g.nao ? g : null;
  });
  // Lugar achado fica 1 ano (como a chave antiga); o mapa não cresce sem fim.
  for (const k of Object.keys(mapa)) if (mapa[k].em < agora - 365 * 86400000) { delete mapa[k]; mudou = true }
  if (mudou) await gravarKV(env, 'hs_g_mapa', JSON.stringify(mapa), ANO * 2);
  return buscas;
}

// ─────────────────────────── base de indicações ───────────────────────────

// Cada lugar citado, achado no Google, vira UMA linha da tabela `indicacoes`
// (migração 043): quantas vozes diferentes o citaram e quando. É a mesma conta
// da lista da semana (pontuar), com uma voz bastando. Quem indicou não vai pro
// banco: só a contagem. Sem a tabela (ou com o banco fora), devolve null e a
// rodada segue.
export function linhasDeIndicacoes(validas, agora) {
  const cidades = [...new Set(validas.map((c) => c.cidade).filter(Boolean))];
  const linhas = [];
  for (const cidade of cidades) {
    for (const x of pontuar(validas, cidade, agora, 1)) {
      if (!x.g || !x.g.id) continue;
      linhas.push({
        place_id: limpa(x.g.id, 300), cidade: limpa(cidade, 60), nome: limpa(x.nome, 200),
        endereco: limpa(x.endereco, 300), bairro: limpa(x.bairro, 100),
        lat: Number.isFinite(x.g.lat) ? x.g.lat : null, lng: Number.isFinite(x.g.lng) ? x.g.lng : null,
        categoria: ['food', 'hotel', 'experience'].includes(x.g.categoria) ? x.g.categoria : null,
        tipo: limpa(x.g.tipo, 80), foto_ref: x.g.foto && x.g.foto.ref ? limpa(x.g.foto.ref, 600) : null,
        maps_url: limpa(x.g.maps, 500), vozes: x.n,
        primeira: diaOuNada(x.primeira), ultima: diaOuNada(x.ultima),
        atualizado_em: new Date(agora).toISOString()
      });
    }
  }
  return linhas;
}
function diaOuNada(d) { return /^\d{4}-\d{2}-\d{2}$/.test(String(d || '')) ? d : null }

async function gravarIndicacoes(env, validas, agora) {
  const linhas = linhasDeIndicacoes(validas, agora);
  let gravadas = 0;
  for (let i = 0; i < linhas.length; i += 500) {
    const r = await sbEscrever(env, 'POST', '/rest/v1/indicacoes?on_conflict=place_id', linhas.slice(i, i + 500), 'resolution=merge-duplicates,return=minimal');
    if (r === null) return null;
    gravadas += Math.min(500, linhas.length - i);
  }
  return gravadas;
}

// Monta a base com o que o robô JÁ leu, sem ler fonte nova nem buscar no
// Google (só o que está guardado). É o que enche a tabela da primeira vez; a
// rodada de toda semana mantém.
async function montarIndicacoes(env) {
  const fontes = await lerFontes(env);
  const citacoes = await citacoesDasFontes(env, fontes, new Map(), new Map(), false);
  const validas = citacoesValidas(primeiraVezNaPagina(citacoes), Date.now());
  await juntarAoGoogle(env, validas, 0);
  const gravadas = await gravarIndicacoes(env, validas, Date.now());
  return gravadas === null ? { ok: false, error: 'banco' } : { ok: true, lugares: gravadas, citacoes: citacoes.length };
}

// Itens de uma fonte: [{chave, titulo, texto, data}]
async function itensDaFonte(env, f) {
  if (f.tipo === 'youtube') return videosDoCanal(env, f);
  if (f.tipo === 'tiktok') return videosDoTiktok(f);
  if (f.tipo === 'pagina') {
    const r = await fetch(f.url, { headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'pt-BR' } });
    if (!r.ok) throw new Error('pagina ' + r.status);
    const texto = textoDaPagina(await r.text()).slice(0, 20000);
    // A página muda; a chave é o conteúdo, então só relê quando muda.
    return [{ chave: f.id + '_' + await resumo(texto), titulo: f.nome, texto, data: new Date().toISOString().slice(0, 10) }];
  }
  return [];
}

async function videosDoCanal(env, f) {
  const itens = [];
  // O feed traz os 15 últimos COM a descrição. Às vezes o YouTube devolve 500:
  // uma 2ª tentativa resolve quase sempre.
  let xml = '';
  for (let i = 0; i < 3 && !xml.includes('<entry>'); i++) {
    try { const r = await fetch('https://www.youtube.com/feeds/videos.xml?' + (f.playlist ? 'playlist_id=' + f.playlist : 'channel_id=' + f.canal)); xml = r.ok ? await r.text() : '' } catch (e) {}
  }
  // Feed fora: a página de vídeos do canal (ou a da playlist) dá os ids, e a
  // de cada vídeo a descrição (só dos que ainda não foram lidos). Em 05/11 o
  // feed dava 404 pra TODO canal, e a playlist do Rio ficava sem nada.
  if (!xml.includes('<entry>') && (f.canal || f.playlist)) {
    try {
      const pagina = f.playlist ? 'https://www.youtube.com/playlist?list=' + f.playlist : 'https://www.youtube.com/channel/' + f.canal + '/videos';
      const h = await (await fetch(pagina, { headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'pt-BR' } })).text();
      const ids = [...new Set([...h.matchAll(/"(?:contentId|videoId)":"([A-Za-z0-9_-]{11})"/g)].map((m) => m[1]))].slice(0, 15);
      for (const id of ids) {
        if (await lerKV(env, 'hs_item_yt_' + id)) { itens.push({ chave: 'yt_' + id, titulo: '', texto: '', data: '' }); continue }
        const v = await videoPelaPagina(id);
        if (v) itens.push(v);
      }
    } catch (e) {}
  }
  for (const e of xml.split('<entry>').slice(1)) {
    const id = (e.match(/<yt:videoId>([^<]+)/) || [])[1];
    if (!id) continue;
    itens.push({
      chave: 'yt_' + id,
      titulo: desescapar((e.match(/<title>([^<]*)/) || [])[1] || ''),
      texto: desescapar((e.match(/<media:description>([\s\S]*?)<\/media:description>/) || [])[1] || ''),
      data: ((e.match(/<published>([^<]+)/) || [])[1] || '').slice(0, 10)
    });
  }
  // 1ª vez com "busca": vídeos antigos do canal sobre a cidade. Uma vez só.
  if (f.busca && f.canal && !(await lerKV(env, 'hs_busca_feita_' + f.id))) {
    try {
      const h = await (await fetch('https://www.youtube.com/channel/' + f.canal + '/search?query=' + encodeURIComponent(f.busca),
        { headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'pt-BR' } })).text();
      const ids = [...new Set([...h.matchAll(/"videoId":"([A-Za-z0-9_-]{11})"/g)].map((m) => m[1]))].slice(0, 30);
      let achou = 0;
      for (const id of ids) {
        if (itens.some((x) => x.chave === 'yt_' + id) || await lerKV(env, 'hs_item_yt_' + id)) { achou++; continue }
        const v = await videoPelaPagina(id);
        if (v) { itens.push(v); achou++ }
      }
      // Só dá a busca por feita se ela trouxe algo: YouTube recusando (página
      // de consentimento, erro) tenta de novo na próxima rodada.
      if (achou) await gravarKV(env, 'hs_busca_feita_' + f.id, '1', ANO * 10);
    } catch (e) {}
  }
  return itens;
}

// TikTok: a página de PERFIL devolve um desafio anti-robô ("Please wait...");
// a de "incorporar perfil" (/embed/@nome, a que o TikTok dá pra pôr o perfil
// num site) não, e traz no JSON da página os ~10 vídeos mais recentes, cada um
// com a legenda inteira (onde vêm o nome e o @ do lugar). A data sai do
// próprio número do vídeo (os 32 bits de cima são o horário em segundos).
async function videosDoTiktok(f) {
  const r = await fetch('https://www.tiktok.com/embed/@' + encodeURIComponent(f.perfil), {
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36', 'Accept-Language': 'pt-BR' }
  });
  if (!r.ok) throw new Error('tiktok ' + r.status);
  return videosDoEmbedTiktok(await r.text());
}

export function videosDoEmbedTiktok(h) {
  const lista = jsonDepoisDe(h, 'id="__FRONTITY_CONNECT_STATE__"');
  const achados = [];
  const procurar = (o) => {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o.videoList)) achados.push(...o.videoList);
    for (const v of Object.values(o)) procurar(v);
  };
  procurar(lista);
  const vistos = new Set();
  return achados.filter((v) => v && /^\d{15,25}$/.test(String(v.id)) && !vistos.has(v.id) && vistos.add(v.id)).map((v) => {
    const texto = String(v.desc || '');
    let data = '';
    try { data = new Date(Number(BigInt(String(v.id)) >> 32n) * 1000).toISOString().slice(0, 10) } catch (e) {}
    return { chave: 'tt_' + v.id, titulo: texto.split(/[\n|]/)[0].trim().slice(0, 100), texto, data };
  });
}

async function videoPelaPagina(id) {
  try {
    const h = await (await fetch('https://www.youtube.com/watch?v=' + id, { headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'pt-BR' } })).text();
    const p = jsonDepoisDe(h, 'ytInitialPlayerResponse = ');
    if (!p) return null;
    const d = p.videoDetails || {}, mf = (p.microformat || {}).playerMicroformatRenderer || {};
    return { chave: 'yt_' + id, titulo: d.title || '', texto: d.shortDescription || '', data: String(mf.uploadDate || '').slice(0, 10) };
  } catch (e) { return null }
}

async function extrair(env, it, f) {
  const conteudo = 'Fonte: ' + f.nome + '\nData: ' + it.data + '\nTítulo: ' + it.titulo + '\n\n' + it.texto.slice(0, 12000);
  let r;
  try {
    r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: MODELO, max_tokens: 4000, system: SISTEMA,
        messages: [{ role: 'user', content: conteudo }],
        output_config: { format: { type: 'json_schema', schema: ESQUEMA } }
      })
    });
  } catch (e) { return null }
  if (!r.ok) return null;
  let d;
  try { d = await r.json() } catch (e) { return null }
  if (d.stop_reason === 'refusal' || d.stop_reason === 'max_tokens') return null;
  const bloco = (d.content || []).find((c) => c.type === 'text');
  try { return limparExtracao(JSON.parse(bloco ? bloco.text : '{}'), f.nome) } catch (e) { return null }
}

export function limparExtracao(x, nomeDaFonte) {
  const l = Array.isArray(x && x.lugares) ? x.lugares : [];
  return {
    publi: !!(x && x.publi),
    lugares: l.map((p) => ({
      nome: limpa(p.nome, 100), endereco: limpa(p.endereco, 140), bairro: limpa(p.bairro, 60),
      cidade: limpa(p.cidade, 60), voz: limpa(p.voz, 60) || nomeDaFonte,
      proprio: !!p.proprio, negativo: !!p.negativo
    })).filter((p) => p.nome).slice(0, 60)
  };
}

// Antes de pagar a IA: vídeo velho demais não contaria, e no canal que mistura
// receita e viagem (soComACidade), vídeo que nem cita a cidade é receita de bolo.
export function valeLer(it, f, agora) {
  const t = Date.parse(it.data || '');
  if (t && t < agora - JANELA_DIAS * 86400000) return false;
  const cid = f.cidades || [];
  if (!f.soComACidade || !cid.length) return true;
  const txt = ' ' + normalizar(it.titulo + ' ' + it.texto) + ' ';
  return cid.some((c) => txt.includes(' ' + normalizar(c) + ' ') || (c === 'São Paulo' && /\ssp\s/.test(txt)) || (c === 'Rio de Janeiro' && /\s(rj|rio)\s/.test(txt)) || (c === 'Salvador' && /\sssa\s/.test(txt)));
}

export function ehPubliPeloTexto(t) {
  return /#publi|\bpubli\b|publicidade|parceria paga|conte[uú]do patrocinado/i.test(String(t || ''));
}

// Só o que pode contar: dentro da janela, nem do próprio, nem negativo, numa
// cidade que a fonte cobre e que tem lista.
export function citacoesValidas(citacoes, agora) {
  const limite = agora - JANELA_DIAS * 86400000;
  return citacoes.filter((c) => {
    if (c.proprio || c.negativo || !c.nome) return false;
    const cid = cidadeDaLista(c.cidade);
    if (!cid) return false;
    if (c.cidadesDaFonte && c.cidadesDaFonte.length && !c.cidadesDaFonte.includes(cid)) return false;
    const t = Date.parse(c.data || '');
    return !t || t >= limite;
  }).map((c) => Object.assign({}, c, { cidade: cidadeDaLista(c.cidade) }));
}

export function cidadeDaLista(c) {
  const n = normalizar(c);
  if (!n) return '';
  if (n === 'sp' || n === 'sao paulo' || n.startsWith('sao paulo ')) return 'São Paulo';
  if (n === 'rj' || n === 'rio' || n === 'rio de janeiro' || n.startsWith('rio de janeiro ')) return 'Rio de Janeiro';
  if (n === 'ssa' || n === 'salvador' || n.startsWith('salvador ')) return 'Salvador';
  return CIDADES.find((x) => normalizar(x) === n) || '';
}

// O coração: agrupa por lugar (o id do Google; sem ele, o nome), conta vozes
// DIFERENTES e dá peso ao recente — a lista de sexta tem que ter novidade,
// não só os consagrados.
//
// QUEM ENTRA e EM QUE ORDEM são duas contas (08/12): entra primeiro quem tem
// 2+ vozes, e o que faltar pra 5 vem de uma voz só. A ORDEM da lista pronta é
// só a dos pontos (vozes × frescor). Antes quem tinha 2+ vozes ficava sempre
// acima de quem completava: em São Paulo só UM lugar tinha 2 vozes, então ele
// era o 1º toda semana, por regra, enquanto os outros quatro giravam.
//
// A LISTA TROCA INTEIRA TODA SEMANA (o Lucas, 08/12: "todos lugares devem ser
// trocados semanalmente"). jaSaiu = { chave: quando foi publicado pela última
// vez }. Quem estava na ÚLTIMA lista publicada não entra de jeito nenhum; quem
// saiu há menos de DESCANSO_SEMANAS só volta se faltar lugar novo pra fechar
// os 5, começando por quem saiu há mais tempo.
export function montarLista(validas, cidade, agora, jaSaiu, quantos) {
  const max = quantos || POR_CIDADE, minimo = Math.max(MINIMO_POR_CIDADE, max);
  const saiu = jaSaiu || {};
  const ultimaPub = Math.max(0, ...Object.values(saiu));
  const naUltima = (x) => ultimaPub > 0 && saiu[x.chave] === ultimaPub;
  const descansando = (x) => saiu[x.chave] > agora - DESCANSO_SEMANAS * 7 * 86400000;
  const cruzados = pontuar(validas, cidade, agora).filter((x) => !naUltima(x));
  const deUma = pontuar(validas, cidade, agora, 1).filter((x) => x.n === 1 && x.g && !naUltima(x))
    .map((x) => Object.assign({}, x, { umaVoz: true }));
  const lista = [], ja = new Set();
  const por = (cands, max) => { for (const x of cands) if (lista.length < max && !ja.has(x.chave)) { lista.push(x); ja.add(x.chave) } };
  por(cruzados.filter((x) => !descansando(x)), max);
  por(deUma.filter((x) => !descansando(x)), minimo);
  por(cruzados.concat(deUma).filter(descansando).sort((a, b) => saiu[a.chave] - saiu[b.chave]), minimo);
  return lista.sort(ordemDaLista);
}

// LUGAR ESCOLHIDO PELO DONO (18/12). Entra no topo da lista da cidade mesmo
// sem 2 vozes, ocupa uma das 5 vagas (sai o último do robô) e fica
// ESCOLHIDO_SEMANAS, ou até o dono tirar. Guardado em hs_manuais
// [{cidade, item, em}]. Sai igual aos outros, sem "Indicado por" (n = 0) e com
// texto próprio na ficha (spotDoHotspot).
const ESCOLHIDO_SEMANAS = 3;
export function lugarEscolhido(g) {
  return { chave: 'g:' + g.id, nome: g.nome, g, endereco: g.endereco, bairro: '', n: 0, vozes: [], pontos: 0, manual: true };
}
// Onde o escolhido entra (21/12, o Lucas: "não deixaria isso como regra" o
// 1º lugar): depois dos que o robô cruzou (2+ vozes) e antes dos que só
// completam a lista com 1 voz. Quem foi tirado continua na lista (pra
// "Voltar") e não ocupa vaga: o corte conta só os que saem.
export function comEscolhidos(lugares, manuais, tirados) {
  const t = new Set(tirados || []);
  const escolhidos = (manuais || []).map((m) => m.item);
  const chaves = new Set(escolhidos.map((x) => x.chave));
  const doRobo = (lugares || []).filter((x) => !chaves.has(x.chave) && !x.manual);
  const out = [];
  let vivos = escolhidos.filter((x) => !t.has(x.chave)).length;
  for (const x of doRobo) {
    if (t.has(x.chave)) { out.push(x); continue }
    if (vivos < POR_CIDADE) { out.push(x); vivos++ }
  }
  return ordenarComEscolhidos(out.concat(escolhidos));
}
export function ordenarComEscolhidos(lugares) {
  const l = lugares || [];
  const cruzado = (x) => !x.manual && !x.umaVoz;
  return l.filter(cruzado).concat(l.filter((x) => x.manual), l.filter((x) => !cruzado(x) && !x.manual));
}

// Lista com menos de POR_CIDADE (o dono tirou um, ou a lista foi montada antes
// desta regra) completa com os próximos da fila, sem buscar nada novo: só o que
// o robô já leu e já achou no Google. A marca da publicação desta mesma semana
// não conta como "já saiu" (são os lugares que estão nela).
async function completarListas(env, semana) {
  const tirados = new Set(semana.tirados || []);
  const vivos = (l) => l.lugares.filter((x) => !tirados.has(x.chave)).length;
  const faltam = semana.listas.filter((l) => vivos(l) < POR_CIDADE);
  if (!faltam.length) return false;
  const fontes = await lerFontes(env);
  const citacoes = await citacoesDasFontes(env, fontes, new Map(), new Map(), false);
  const validas = citacoesValidas(primeiraVezNaPagina(citacoes), Date.now());
  await juntarAoGoogle(env, validas, 0);
  const jaSaiu = await lerJaSaiu(env);
  const pub = await lerJSON(env, 'hs_publicada');
  if (pub && pub.semana === semana.criada) for (const k of Object.keys(jaSaiu)) if (jaSaiu[k] === pub.em) delete jaSaiu[k];
  let mudou = false;
  for (const l of faltam) {
    const ja = new Set(l.lugares.map((x) => x.chave));
    const fila = montarLista(validas, l.cidade, Date.now(), jaSaiu, POR_CIDADE * 3).filter((x) => x.g && !ja.has(x.chave) && !tirados.has(x.chave));
    for (const x of fila) {
      if (vivos(l) >= POR_CIDADE) break;
      l.lugares.push(x);
      mudou = true;
    }
    l.lugares = ordenarComEscolhidos(l.lugares);
  }
  return mudou;
}
async function lugarPeloId(env, id, cidade) {
  if (!env.GOOGLE_PLACES_KEY) return null;
  try {
    const r = await fetch('https://places.googleapis.com/v1/places/' + id + '?languageCode=pt-BR', {
      headers: { 'X-Goog-Api-Key': env.GOOGLE_PLACES_KEY, 'X-Goog-FieldMask': 'id,displayName,formattedAddress,location,types,primaryType,photos,googleMapsUri' }
    });
    if (!r.ok) return null;
    return lugarDoGoogle(await r.json(), cidade);
  } catch (e) { return null }
}

// Empate nos pontos: mais vozes, depois a citação mais recente (antes era ordem
// alfabética, e quem completava a lista era o que começava com A).
function ordemDaLista(a, b) {
  return b.pontos - a.pontos || b.n - a.n || String(b.ultima).localeCompare(String(a.ultima)) || a.nome.localeCompare(b.nome, 'pt-BR');
}

// Página (guia, coluna, capa) não tem data por lugar: a data do item é o dia em
// que o robô leu. Como a página é relida toda vez que muda uma vírgula, o lugar
// que continua lá ganhava a data de HOJE toda semana e nunca esfriava. O que
// vale é a 1ª vez que o lugar apareceu naquela página.
export function primeiraVezNaPagina(citacoes) {
  const primeira = new Map();
  const chave = (c) => c.fonte + '|' + normalizar(c.nome) + '|' + normalizar(c.cidade);
  for (const c of citacoes) {
    if (!c.pagina || !c.data) continue;
    const k = chave(c), d = primeira.get(k);
    if (!d || c.data < d) primeira.set(k, c.data);
  }
  return citacoes.map((c) => (c.pagina && primeira.has(chave(c)) ? Object.assign({}, c, { data: primeira.get(chave(c)) }) : c));
}

export function pontuar(citacoes, cidade, agora, minVozes) {
  const grupos = new Map();
  for (const c of citacoes) {
    if (c.cidade !== cidade) continue;
    // A lista é de restaurante, bar e café: o que o Google devolve como hotel é
    // menção a evento ou busca que caiu no prédio (18/11: o Rosewood em 4º).
    if (c.g && c.g.categoria === 'hotel') continue;
    const chave = c.g && c.g.id ? 'g:' + c.g.id : 'n:' + normalizar(c.nome);
    let gr = grupos.get(chave);
    if (!gr) { gr = { chave, nome: (c.g && c.g.nome) || c.nome, g: c.g || null, bairro: c.bairro, endereco: c.endereco, vozes: new Map(), primeira: c.data, ultima: c.data }; grupos.set(chave, gr) }
    // A mesma voz citando o lugar duas vezes conta uma — vale a mais recente.
    // E UMA FONTE é uma voz (18/11): o nome de quem indica vem escrito pela IA
    // e o mesmo canal saía ora como o nome do canal, ora como o do
    // apresentador — o mesmo vídeo repostado em corte virou "2 vozes" e pôs
    // um lugar em 1º de SP. Só a fonte que junta várias pessoas (a série
    // "Favoritos da cidade": cada chef é uma voz) conta pelo nome.
    const voz = c.fonte && !c.variasVozes ? 'f:' + (c.vozDe || c.fonte) : (normalizar(c.voz) || c.fonte);
    const peso = pesoDaData(c.data, agora);
    const atual = gr.vozes.get(voz);
    // Duas fontes da mesma casa (vozDe): basta uma não ser capa de notícia.
    const noticia = !!c.noticia && (!atual || atual.noticia);
    if (!atual || peso > atual.peso) gr.vozes.set(voz, { nome: c.voz, peso, noticia });
    else atual.noticia = noticia;
    if (!gr.endereco && c.endereco) gr.endereco = c.endereco;
    if (!gr.bairro && c.bairro) gr.bairro = c.bairro;
    if (c.data && (!gr.primeira || c.data < gr.primeira)) gr.primeira = c.data;
    if (c.data && (!gr.ultima || c.data > gr.ultima)) gr.ultima = c.data;
  }
  return [...grupos.values()]
    // Capa de notícia (noticia) cita lugar sem indicar: reforça, mas não faz
    // Hotspot sozinha nem em dupla — tem que haver ao menos um curador.
    .filter((g) => g.vozes.size >= (minVozes || MIN_VOZES) && [...g.vozes.values()].some((v) => !v.noticia))
    .map((g) => {
      const vozes = [...g.vozes.values()];
      return {
        chave: g.chave, nome: g.nome, bairro: g.bairro || '', endereco: (g.g && g.g.endereco) || g.endereco || '',
        g: g.g, vozes: vozes.map((v) => v.nome), n: vozes.length,
        pontos: Math.round(vozes.reduce((a, v) => a + v.peso, 0) * 100) / 100,
        novo: !!(g.primeira && agora - Date.parse(g.primeira) < 45 * 86400000),
        primeira: g.primeira || '', ultima: g.ultima || ''
      };
    })
    .sort(ordemDaLista);
}

// Cada voz perde metade da força a cada 3 semanas (08/12). Antes era em
// degraus — peso cheio por 45 dias, 0,6 até 120 — e a lista não tinha como
// mudar de uma sexta pra outra: quem juntou mais vozes ficava no topo por
// meses (no Rio, 4 vozes antigas = 2,4 ganhavam de 2 vozes da semana = 2,0).
const MEIA_VIDA_DIAS = 21;
export function pesoDaData(data, agora) {
  const t = Date.parse(data || '');
  if (!t) return 0.5;
  const dias = Math.max(0, (agora - t) / 86400000);
  return Math.pow(0.5, dias / MEIA_VIDA_DIAS);
}

async function acharNoGoogle(env, c) {
  const q = [c.nome, c.endereco || c.bairro, c.cidade].filter(Boolean).join(', ');
  let r;
  try {
    r = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json', 'X-Goog-Api-Key': env.GOOGLE_PLACES_KEY,
        'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location,places.types,places.primaryType,places.photos,places.googleMapsUri'
      },
      body: JSON.stringify({ textQuery: q, languageCode: 'pt-BR', regionCode: 'BR', pageSize: 1 })
    });
  } catch (e) { return null }
  if (!r.ok) return null;
  let d;
  try { d = await r.json() } catch (e) { return null }
  return lugarDoGoogle((d.places || [])[0], c.cidade);
}

// Só aceita o resultado se ele é mesmo na cidade: "Bar da Frente, Rio" não
// pode virar um Bar da Frente de outro estado.
export function lugarDoGoogle(p, cidade) {
  if (!p || !p.id) return null;
  const end = String(p.formattedAddress || '');
  if (cidade && !normalizar(end).includes(normalizar(cidade))) return null;
  const ph = (p.photos || [])[0];
  return {
    id: p.id, nome: (p.displayName && p.displayName.text) || '', endereco: end,
    lat: p.location ? p.location.latitude : null, lng: p.location ? p.location.longitude : null,
    tipo: p.primaryType || '', categoria: categoriaPelosTipos(p.types, p.primaryType),
    foto: ph && ph.name ? { ref: ph.name, s: idDaFoto(ph) } : null,
    maps: p.googleMapsUri || ''
  };
}

const COMIDA = new Set(['restaurant', 'food', 'bar', 'cafe', 'bakery', 'meal_takeaway', 'meal_delivery', 'night_club', 'coffee_shop', 'ice_cream_shop', 'pub', 'wine_bar', 'food_court', 'dessert_shop', 'confectionery']);
const HOSPEDAGEM = new Set(['lodging', 'hotel', 'hostel', 'motel', 'resort_hotel', 'bed_and_breakfast', 'guest_house', 'inn']);
export function categoriaPelosTipos(types, primario) {
  const t = [primario, ...(types || [])].filter(Boolean);
  if (t.some((x) => HOSPEDAGEM.has(x))) return 'hotel';
  if (t.some((x) => COMIDA.has(x) || /_restaurant$|_bar$|_shop$/.test(x))) return 'food';
  return 'experience';
}

// ─────────────────────────── prévia da newsletter ───────────────────────────

// O que a newsletter mostra de cada lugar da lista da semana: foto, faixa de
// preço, site e mapa, do Google. Nunca quem indicou (isso é só da página do
// dono). Aberta sem login: a lista vira pública na sexta de qualquer jeito, e o
// detalhe de cada lugar é buscado no Google UMA vez e guardado 30 dias — chamar
// de novo não gasta nada. Os tirados pelo dono não aparecem.
async function previa(env) {
  const semana = await lerJSON(env, 'hs_semana');
  if (!semana) return { listas: [] };
  const tirados = new Set(semana.tirados || []);
  const listas = [];
  for (const l of semana.listas) {
    const lugares = l.lugares.filter((x) => !tirados.has(x.chave) && x.g && x.g.id).slice(0, POR_CIDADE);
    await emLotes(lugares, 6, async (x) => { x.det = await detalheDoLugar(env, x.g.id) });
    listas.push({
      cidade: l.cidade,
      lugares: lugares.map((x) => ({
        id: x.g.id, categoria: ['food', 'hotel', 'experience'].includes(x.g.categoria) ? x.g.categoria : 'food',
        nome: x.g.nome || x.nome, endereco: x.g.endereco || '', bairro: x.bairro || '', tipo: x.g.tipo || '',
        foto: x.g.foto ? '/api/place-photo?ref=' + encodeURIComponent(x.g.foto.ref) + (x.g.foto.s ? '&s=' + x.g.foto.s : '') + '&w=800' : '',
        maps: x.g.maps || '', site: (x.det && x.det.site) || '', preco: (x.det && x.det.preco) || null,
        precoDe: (x.det && x.det.precoDe) || null, precoAte: (x.det && x.det.precoAte) || null, novo: !!x.novo,
        // Quantos perfis indicaram (a ficha mostra "Indicado por 6 perfis").
        // Só a conta: QUEM indicou continua sem sair daqui.
        n: x.n || 0,
        // O rascunho da IA pra newsletter (_historia.js), sem nome de ninguém.
        historia: x.historia ? { gancho: x.historia.gancho, historia: x.historia.historia, peca: x.historia.peca } : null
      }))
    });
  }
  return { v: 2, criada: semana.criada, listas };
}

// A lista publicada. Publicação de antes da vitrine existir (até 09/11): se a
// semana guardada é a mesma que foi publicada, monta agora e guarda.
async function vitrine(env) {
  const guardada = await lerJSON(env, 'hs_vitrine');
  if (guardada && guardada.v === 2) return guardada;
  const [semana, pub] = await Promise.all([lerJSON(env, 'hs_semana'), lerJSON(env, 'hs_publicada')]);
  const aMesma = !!(semana && pub && pub.semana === semana.criada);
  let v;
  // Vitrine guardada antes de a conta de perfis existir (16/11): completa uma vez.
  // A conta vem da busca mais recente, mesmo que já seja a da semana seguinte.
  if (guardada) v = comVozes(guardada, semana);
  else if (aMesma) v = await previa(env);
  else v = await vitrineDasViagens(env); // já rodou outra busca depois: lê o que está publicado
  v.v = 2;
  if (v.listas.some((l) => l.lugares.length)) await gravarKV(env, 'hs_vitrine', JSON.stringify(v), ANO);
  return v;
}
export function comVozes(vit, semana) {
  const n = new Map();
  for (const l of (semana && semana.listas) || []) for (const x of l.lugares || []) if (x.g && x.g.id) n.set(x.g.id, x.n || 0);
  for (const l of vit.listas || []) for (const x of l.lugares || []) if (x.n == null) x.n = n.get(x.id) || 0;
  return vit;
}
// O que está publicado de fato: as viagens "Hotspots em <cidade>" da conta-fonte.
async function vitrineDasViagens(env) {
  if (!env.SUPABASE_SERVICE_KEY_SP) return { listas: [] };
  const [conta] = await sbGet(env)('/rest/v1/profiles?select=id&username=eq.' + CONTA_FONTE);
  if (!conta) return { listas: [] };
  const trips = await sbGet(env)('/rest/v1/trips?select=id,name&user_id=eq.' + conta.id + '&name=like.Hotspots%20em%20*');
  const listas = [];
  for (const t of trips || []) {
    const spots = await sbGet(env)('/rest/v1/spots?select=name,address,category,tipo,maps_url,photo_url,my_note,created_at&trip_id=eq.' + t.id + '&order=created_at.asc');
    listas.push({
      cidade: t.name.replace(/^Hotspots em /, ''),
      lugares: (spots || []).map((x) => ({
        id: '', categoria: ['food', 'hotel', 'experience'].includes(x.category) ? x.category : 'food',
        nome: x.name, endereco: x.address || '', bairro: '', tipo: x.tipo || '',
        foto: String(x.photo_url || '').replace(/&w=\d+/, '&w=800'), maps: x.maps_url || '', site: '', preco: null, precoDe: null, precoAte: null, novo: false,
        n: Number((/^Citado por (\d+) vozes/.exec(x.my_note || '') || [])[1]) || 0
      }))
    });
  }
  return { listas };
}

const NIVEL = { PRICE_LEVEL_INEXPENSIVE: 1, PRICE_LEVEL_MODERATE: 2, PRICE_LEVEL_EXPENSIVE: 3, PRICE_LEVEL_VERY_EXPENSIVE: 4 };
async function detalheDoLugar(env, id) {
  if (!/^[A-Za-z0-9_-]{3,300}$/.test(id) || !env.GOOGLE_PLACES_KEY) return null;
  const k = 'hs_det_' + id;
  const guardado = await lerJSON(env, k);
  if (guardado) return guardado;
  let d = null;
  try {
    const r = await fetch('https://places.googleapis.com/v1/places/' + id + '?languageCode=pt-BR', {
      headers: { 'X-Goog-Api-Key': env.GOOGLE_PLACES_KEY, 'X-Goog-FieldMask': 'priceLevel,priceRange,websiteUri' }
    });
    if (r.ok) d = await r.json();
  } catch (e) {}
  if (!d) return null;
  const pr = d.priceRange || {};
  const det = {
    preco: NIVEL[d.priceLevel] || null,
    precoDe: pr.startPrice ? Number(pr.startPrice.units) || null : null,
    precoAte: pr.endPrice ? Number(pr.endPrice.units) || null : null,
    site: /^https:\/\//.test(d.websiteUri || '') ? d.websiteUri : ''
  };
  await gravarKV(env, k, JSON.stringify(det), 60 * 60 * 24 * 30);
  return det;
}

// ─────────────────────────── publicar ───────────────────────────

// Grava a lista da semana na conta-fonte: uma viagem "Hotspots em <cidade>"
// por cidade, com exatamente os lugares da semana (o que saiu da lista é
// apagado, o que continua fica — não perde a data de quando entrou).
async function publicar(env, forcar) {
  const semana = await lerJSON(env, 'hs_semana');
  if (!semana) return { ok: false, error: 'sem_lista' };
  const pub = await lerJSON(env, 'hs_publicada');
  // Sozinho, publica UMA vez por sexta: "Buscar novidades" do dono depois das
  // 8h montava outra lista e a chamada seguinte trocava a do ar sem aprovação.
  if (!forcar && pub) {
    const sexta = sextaDaJanela(Date.now());
    const saiuNesta = pub.em >= Date.parse(sexta + 'T11:00:00Z');
    if (saiuNesta || pub.semana === semana.criada) return { ok: true, pulou: 'ja_publicada', velha: !saiuNesta && semanaDe(pub.semana) !== sexta };
  }
  if (!env.SUPABASE_SERVICE_KEY_SP) return { ok: false, error: 'sem_chave' };
  const [conta] = await sbGet(env)('/rest/v1/profiles?select=id&username=eq.' + CONTA_FONTE);
  if (!conta) return { ok: false, error: 'sem_conta_fonte' };
  // Lista que ficou curta (montada antes da regra de 21/12) completa aqui.
  if (await completarListas(env, semana)) await gravarKV(env, 'hs_semana', JSON.stringify(semana), ANO);
  const tirados = new Set(semana.tirados || []);
  const resultado = [];
  for (const lista of semana.listas) {
    const lugares = lista.lugares.filter((l) => !tirados.has(l.chave) && l.g).slice(0, POR_CIDADE);
    const trip = await viagemDaCidade(env, conta.id, lista.cidade);
    if (!trip) { resultado.push({ cidade: lista.cidade, error: 'viagem' }); continue }
    const atuais = await sbGet(env)('/rest/v1/spots?select=id,name,maps_url&trip_id=eq.' + trip.id);
    const chaveDe = (s) => s.maps_url || normalizar(s.name);
    const ficam = new Set(lugares.map((l) => l.g.maps || normalizar(l.g.nome || l.nome)));
    const sair = atuais.filter((s) => !ficam.has(chaveDe(s)));
    const ja = new Set(atuais.map(chaveDe));
    const entrar = lugares.filter((l) => !ja.has(l.g.maps || normalizar(l.g.nome || l.nome)));
    if (sair.length) await sbEscrever(env, 'DELETE', '/rest/v1/spots?id=in.(' + sair.map((s) => s.id).join(',') + ')');
    if (entrar.length) await sbEscrever(env, 'POST', '/rest/v1/spots', entrar.map((l) => spotDoHotspot(l, conta.id, trip.id, lista.cidade)));
    resultado.push({ cidade: lista.cidade, entraram: entrar.length, sairam: sair.length, total: lugares.length });
  }
  // O que já saiu: a próxima rodada não repete nenhum destes (montarLista).
  // Publicar de novo a MESMA semana (o dono tirou um lugar) troca a marca dela,
  // não cria uma "lista anterior" a mais.
  const jaSaiu = await lerJaSaiu(env);
  const mesmaSemana = pub && pub.semana === semana.criada ? pub.em : 0;
  const agora = Date.now();
  for (const k of Object.keys(jaSaiu)) if (jaSaiu[k] === mesmaSemana || jaSaiu[k] < agora - JANELA_DIAS * 86400000) delete jaSaiu[k];
  for (const lista of semana.listas) for (const l of lista.lugares.filter((x) => !tirados.has(x.chave) && x.g).slice(0, POR_CIDADE)) jaSaiu[l.chave] = agora;
  await gravarKV(env, 'hs_ja_saiu', JSON.stringify(jaSaiu), ANO);
  await gravarKV(env, 'hs_publicada', JSON.stringify({ semana: semana.criada, em: agora, resultado }), ANO);
  // O que a aba Hotspots mostra até a próxima publicação.
  await gravarKV(env, 'hs_vitrine', JSON.stringify(await previa(env)), ANO);
  return { ok: true, resultado };
}

// { chave do lugar: quando foi publicado pela última vez }. Antes de existir
// (até 08/12), o que se sabe é a lista que está no ar: a vitrine.
async function lerJaSaiu(env) {
  const h = await lerJSON(env, 'hs_ja_saiu');
  if (h) return h;
  const [vit, pub] = await Promise.all([lerJSON(env, 'hs_vitrine'), lerJSON(env, 'hs_publicada')]);
  const em = (pub && pub.em) || (vit && vit.criada) || Date.now();
  const saiu = {};
  for (const l of (vit && vit.listas) || []) for (const x of l.lugares || []) if (x.id) saiu['g:' + x.id] = em;
  return saiu;
}

export function spotDoHotspot(l, uid, tripId, cidade) {
  const g = l.g;
  const cat = ['food', 'hotel', 'experience'].includes(g.categoria) ? g.categoria : 'food';
  const rec = {
    user_id: uid, trip_id: tripId, name: g.nome || l.nome, category: cat,
    // Texto nosso, curto e neutro: nada copiado de quem indicou, e nenhum nome.
    my_note: l.manual ? 'Em alta na cidade nas últimas semanas.' : 'Citado por ' + l.n + ' vozes da cena nas últimas semanas.',
    city: cidade, address: g.endereco || l.endereco || '', status: 'want',
    place_type: { food: 'Gastronomia', hotel: 'Hospedagem', experience: 'Experiência' }[cat],
    maps_url: g.maps || '', tipo: g.tipo || null,
    photo_url: g.foto ? '/api/place-photo?ref=' + encodeURIComponent(g.foto.ref) + (g.foto.s ? '&s=' + g.foto.s : '') + '&w=400' : ''
  };
  if (g.lat != null && g.lng != null) { rec.lat = g.lat; rec.lng = g.lng }
  return rec;
}

async function viagemDaCidade(env, uid, cidade) {
  const nome = 'Hotspots em ' + cidade;
  const [t] = await sbGet(env)('/rest/v1/trips?select=id&user_id=eq.' + uid + '&name=eq.' + encodeURIComponent(nome));
  if (t) return t;
  const r = await sbEscrever(env, 'POST', '/rest/v1/trips', { user_id: uid, name: nome, destinations: ['Brasil'], dates: '', status: 'planning', initial_city: cidade, privada: false });
  return Array.isArray(r) ? r[0] : null;
}

// ─────────────────────────── fontes ───────────────────────────

// Como a fonte conta. A lista guardada no KV foi gravada antes destas marcas
// existirem, então o que o código sabe da fonte (pelo id) completa o guardado.
//   variasVozes: junta várias pessoas, cada uma é uma voz (por padrão, toda
//                playlist — a série "Favoritos da cidade"). O resto é 1 voz.
//   noticia:     capa de jornal; reforça, não faz Hotspot sozinha.
export function jeitoDaFonte(f) {
  const c = FONTES_INICIAIS.concat(FONTES_DEPOIS).find((x) => x.id === f.id) || {};
  const de = (k, padrao) => (f[k] != null ? !!f[k] : c[k] != null ? !!c[k] : padrao);
  return { variasVozes: de('variasVozes', !!f.playlist), noticia: de('noticia', false), vozDe: f.vozDe || c.vozDe || '' };
}

// Fonte que o Lucas reprovou pelo resultado: sai da lista do KV UMA vez (fica
// anotado, então se o dono colar o link de novo na página de aprovar ela volta).
// 18/11: Diários Gastronômicos — três vídeos seguidos do mesmo boteco puseram
// o lugar em 1º de SP ("muito ruim").
// Rolê Certo SP, Vida de Barman e Neto Costa Explora: boteco, burger e rolê
// barato — o Lucas quer restaurante de nível mais alto.
export const FONTES_FORA = ['yt:UCKPsOdkRBBg9AxWNA0wd6sA', 'yt:UCkZtOcW672hb1fsrV_ECNrw', 'yt:UC9T3o-LtuvAfu0w9rG1w50w', 'yt:UC0iWYqFPnkgMI7Xvjb2T22A'];

// A lista do KV manda (é a que o dono edita). Fonte que o CÓDIGO ganhou depois
// (FONTES_DEPOIS) entra nela UMA vez: fica anotado que já foi oferecida, então
// o que o dono tirar na página de aprovar não volta.
async function lerFontes(env) {
  const guardadas = (await lerJSON(env, 'hs_fontes')) || FONTES_INICIAIS;
  const oferecidas = (await lerJSON(env, 'hs_fontes_oferecidas')) || [];
  const tiradas = FONTES_FORA.map((id) => 'fora:' + id);
  if (FONTES_DEPOIS.every((f) => oferecidas.includes(f.id)) && tiradas.every((t) => oferecidas.includes(t))) return guardadas;
  const sai = new Set(FONTES_FORA.filter((id) => !oferecidas.includes('fora:' + id)));
  const novas = FONTES_DEPOIS.filter((f) => !oferecidas.includes(f.id) && !guardadas.some((g) => g.id === f.id));
  const todas = guardadas.filter((g) => !sai.has(g.id)).concat(novas);
  await gravarKV(env, 'hs_fontes', JSON.stringify(todas), ANO * 10);
  await gravarKV(env, 'hs_fontes_oferecidas', JSON.stringify([...new Set(oferecidas.concat(FONTES_DEPOIS.map((f) => f.id), tiradas))]), ANO * 10);
  return todas;
}

// Um link colado na página de aprovar vira fonte: canal do YouTube (por
// /channel/UC..., /@nome ou um vídeo dele) ou uma página de guia.
async function fonteDoEndereco(endereco, cidades) {
  let u;
  try { u = new URL(endereco.trim()) } catch (e) { return null }
  if (u.protocol !== 'https:') return null;
  const cid = (Array.isArray(cidades) ? cidades : []).map(cidadeDaLista).filter(Boolean);
  if (/(^|\.)youtube\.com$|(^|\.)youtu\.be$/.test(u.hostname)) {
    // Link de playlist (…/playlist?list=PL… ou um vídeo dentro dela): a fonte é a playlist.
    const lista = (u.searchParams.get('list') || '').match(/^PL[A-Za-z0-9_-]{10,40}$/);
    if (lista) {
      let nome = '';
      try { nome = desescapar(((await (await fetch('https://www.youtube.com/feeds/videos.xml?playlist_id=' + lista[0])).text()).match(/<title>([^<]{1,80})/) || [])[1] || '') } catch (e) {}
      // Feed fora: o título da página da playlist ("Nome - YouTube").
      if (!nome || /error|not found/i.test(nome)) {
        nome = '';
        try { nome = desescapar(((await (await fetch('https://www.youtube.com/playlist?list=' + lista[0], { headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'pt-BR' } })).text()).match(/<title>([^<]{1,100}?) - YouTube<\/title>/) || [])[1] || '') } catch (e) {}
      }
      return { id: 'yt:pl:' + lista[0], tipo: 'youtube', playlist: lista[0], nome: nome || 'Playlist do YouTube', cidades: cid };
    }
    let canal = (u.pathname.match(/\/channel\/(UC[A-Za-z0-9_-]{22})/) || [])[1];
    let nome = '';
    if (!canal) {
      try {
        const h = await (await fetch(u.toString(), { headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'pt-BR' } })).text();
        canal = (h.match(/"(?:externalId|channelId)":"(UC[A-Za-z0-9_-]{22})"/) || [])[1];
        nome = desescapar((h.match(/"(?:ownerChannelName|title)":"([^"]{1,80})"/) || [])[1] || '');
      } catch (e) {}
    }
    if (!canal) return null;
    return { id: 'yt:' + canal, tipo: 'youtube', canal, nome: nome || canal, cidades: cid };
  }
  // TikTok: o perfil (…/@nome) ou um vídeo dele (…/@nome/video/123).
  if (/(^|\.)tiktok\.com$/.test(u.hostname)) {
    const perfil = (u.pathname.match(/^\/@([A-Za-z0-9_.]{2,30})/) || [])[1];
    if (!perfil) return null;
    return { id: 'tt:' + perfil.toLowerCase(), tipo: 'tiktok', perfil: perfil.toLowerCase(), nome: '@' + perfil, cidades: cid };
  }
  return { id: 'pg:' + (await resumo(u.toString())).slice(0, 12), tipo: 'pagina', url: u.toString(), nome: u.hostname.replace(/^www\./, ''), cidades: cid };
}

// ─────────────────────────── miúdos ───────────────────────────

function sbGet(env) {
  return (caminho) => fetch(SB_URL + caminho, {
    headers: { apikey: env.SUPABASE_SERVICE_KEY_SP, Authorization: 'Bearer ' + env.SUPABASE_SERVICE_KEY_SP }
  }).then((r) => (r.ok ? r.json() : [])).catch(() => []);
}
async function sbEscrever(env, metodo, caminho, corpo, prefer) {
  try {
    const r = await fetch(SB_URL + caminho, {
      method: metodo,
      headers: { apikey: env.SUPABASE_SERVICE_KEY_SP, Authorization: 'Bearer ' + env.SUPABASE_SERVICE_KEY_SP, 'Content-Type': 'application/json', Prefer: prefer || 'return=representation' },
      body: corpo ? JSON.stringify(corpo) : undefined
    });
    // return=minimal volta sem corpo: o "deu certo" é o status.
    if (r.ok && prefer && prefer.includes('return=minimal')) return true;
    return r.ok ? await r.json().catch(() => null) : null;
  } catch (e) { return null }
}
// O objeto JSON que começa logo depois de `marca`, contando chaves (o fim da
// atribuição muda de página pra página: `;var`, `;</script>`, `;window`...).
export function jsonDepoisDe(h, marca) {
  const i = h.indexOf(marca);
  if (i < 0) return null;
  const ini = h.indexOf('{', i);
  if (ini < 0) return null;
  let prof = 0, emTexto = false, escapa = false;
  for (let j = ini; j < h.length; j++) {
    const c = h[j];
    if (emTexto) { if (escapa) escapa = false; else if (c === '\\') escapa = true; else if (c === '"') emTexto = false; continue }
    if (c === '"') emTexto = true;
    else if (c === '{') prof++;
    else if (c === '}' && --prof === 0) { try { return JSON.parse(h.slice(ini, j + 1)) } catch (e) { return null } }
  }
  return null;
}
async function emLotes(itens, n, fn) {
  for (let i = 0; i < itens.length; i += n) await Promise.all(itens.slice(i, i + n).map(fn));
}
async function lerJSON(env, k) {
  const v = await lerKV(env, k);
  if (!v) return null;
  try { return JSON.parse(v) } catch (e) { return null }
}
export function normalizar(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[’'`´]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}
export function textoDaPagina(h) {
  return String(h || '').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<nav[\s\S]*?<\/nav>|<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n))
    .replace(/\s+/g, ' ').trim();
}
function desescapar(s) {
  return String(s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
}
function limpa(v, max) { return String(v || '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) }
async function resumo(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 24);
}
function json(obj, status) {
  return new Response(JSON.stringify(obj), { status: status || 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
}
