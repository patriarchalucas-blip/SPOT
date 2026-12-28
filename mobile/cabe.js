// QUANTAS PEÇAS CABEM NA SOBRA (28/12/2026, Android).
//
// Os cartões do placar da aba Você têm texto ("7 cidades") e, do lado, peças de
// tamanho fixo: as fotos em leque, as bandeiras. A largura era pensada pro
// iPhone de 390 pontos. Em 360 (o Android mais comum), com a letra grande do
// sistema ou em inglês, o texto perdia a briga: "cid…", "sp…", "18 países" em
// duas linhas. A regra agora é o contrário: o texto fica inteiro e as peças é
// que saem, uma a uma. Nada de largura de aparelho escrita à mão: mede-se o
// texto e a caixa (TelaViagens.js, useSobra) e faz-se a conta aqui.

// sobra: o que resta da fileira depois do que é fixo e do texto.
// primeira: largura da 1ª peça; cadaOutra: o que cada peça a mais acrescenta
// (elas se sobrepõem, então é menos que a largura); maximo: quantas existem.
export function quantasCabem(sobra, primeira, cadaOutra, maximo) {
  if (!(maximo > 0) || !(sobra >= primeira)) return 0;
  return Math.min(maximo, 1 + Math.floor((sobra - primeira) / cadaOutra));
}

// Bandeiras do cartão de países: as que não couberem viram número no "+N", e o
// "+N" também ocupa lugar (reserva) sempre que houver país fora da fileira.
export function bandeirasQueCabem(sobra, tem, jaFora, reserva, primeira, cadaOutra) {
  let n = quantasCabem(sobra - (jaFora > 0 ? reserva : 0), primeira, cadaOutra, tem);
  if (n < tem && !(jaFora > 0)) n = quantasCabem(sobra - reserva, primeira, cadaOutra, tem);
  return { mostra: n, mais: jaFora + (tem - n) };
}
