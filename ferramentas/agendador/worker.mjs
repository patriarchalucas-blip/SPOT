// O AGENDADOR DOS HOTSPOTS no Cloudflare (12/12/2026, pedido do Lucas: "sim,
// resolve" — o e-mail de sexta 8h chegou sábado 01h06).
//
// Por que existe: as Functions do Cloudflare Pages não têm horário marcado, e
// quem chamava o robô era só o GitHub Actions (.github/workflows/hotspots.yml).
// O agendamento do GitHub é "melhor esforço": em 10–12/12 ele atrasou a rodada
// de quarta 14 h e a publicação de sexta 17 h. O Cron Trigger do Cloudflare
// dispara no minuto (vem no plano Workers Paid, que o Spot já paga).
//
// O GitHub continua de RESERVA: as três operações já se protegem contra
// repetição ("rodar" uma vez por semana, "publicar" uma vez por semana e só
// na janela de sexta, a newsletter com marca por pessoa e cidade), então
// quem chegar primeiro faz e o outro só ouve "pulou".
//
// Publicar: `npx wrangler deploy` nesta pasta (pede `npx wrangler login` uma
// vez, na conta do Spot). Não tem segredo: só chama o endereço público.

export const ALVO = 'https://meuspot.app/api/hotspots';

// Horário (UTC) → operação. Os mesmos do workflow do GitHub.
export const HORARIOS = {
  '0 2 * * 4': 'rodar',            // quarta 23h em Brasília
  '0 12 * * 4': 'rodar',           // quinta 9h, se a de quarta falhou (não repete)
  '5 11 * * 5': 'publicar',        // sexta 8h05
  '35 11 * * 5': 'publicar',       // de novo, se a 1ª falhou (não repete)
  '10 12 * * *': 'newsletter_resto' // todo dia 9h10: o que parou no teto
};

// O RELÓGIO DOS ROBÔS (23/12/2026): a cada 15 minutos manda o painel conferir
// quem atrasou (functions/api/robos.js, op "vigiar"). No GitHub ele roda de
// hora em hora, de reserva (.github/workflows/vigia.yml).
export const VIGIA = { cron: '*/15 * * * *', alvo: 'https://meuspot.app/api/robos', op: 'vigiar' };

export async function chamar(cron, buscar = fetch) {
  const op = cron === VIGIA.cron ? VIGIA.op : HORARIOS[cron];
  if (!op) return { ok: false, erro: 'horario_desconhecido', cron };
  const r = await buscar(cron === VIGIA.cron ? VIGIA.alvo : ALVO, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'spot-agendador' },
    body: JSON.stringify({ op })
  });
  const texto = await r.text();
  // Fica no log do Worker (painel do Cloudflare → Workers → spot-agendador → Logs).
  console.log(op, r.status, texto.slice(0, 500));
  return { ok: r.ok, op, status: r.status };
}

export default {
  async scheduled(evento, env, ctx) {
    ctx.waitUntil(chamar(evento.cron));
  }
};
