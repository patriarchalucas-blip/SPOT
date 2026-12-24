// ═══ ANDAIME DE CAPTURA DA APP STORE (redesenho, 01/12/2026) ═══
//
// Roda dentro do index.html servido em http://127.0.0.1:8795 e monta uma
// conta de demonstração. NÃO toca o Supabase: o fetch da página é trocado
// por um banco falso em memória ANTES do app começar (o capturar.cjs injeta
// este arquivo com evaluateOnNewDocument). Toda leitura de tabela, RPC e
// /api/ responde daqui; escrita responde "ok" e não guarda nada.
//
// Por que o banco falso e não mais trocar funções (dbGet, dbInsert...) como
// na primeira versão: o app de hoje tem dezenas de caminhos até o banco
// (sbFetch, dbGetTodas, consultas diretas com fetch). Trocar no fetch pega
// todos, inclusive os que ainda vão existir.
//
// A REGRA QUE VALE MAIS QUE QUALQUER OUTRA AQUI: todo spot tem que ter foto DO
// LUGAR QUE ELE DIZ SER. Na primeira versão eu peguei o que o acervo livre
// tinha à mão — a ficha da Cervejaria Ramiro saiu com peixe frito de uma casa
// americana embaixo de uma resenha sobre camarão português. Além de feio, é a
// diretriz 2.3.3 da Apple (captura que representa mal o app = recusa).
// Então: ou o Commons tem foto DAQUELE lugar, ou o lugar não entra. Cada foto
// abaixo foi olhada antes de entrar (01/12: os da lista de Hotspots e do Rio).
//
// Nomes de amigos são inventados (Ana, Rafa, Bia, Téo). Sem foto de rosto: o
// app mostra a inicial, como faz pra quem não pôs foto.

(function () {
const P = u => '/img?u=' + encodeURIComponent(u);
const T = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/';
const U = 'https://upload.wikimedia.org/wikipedia/commons/';

// ── Fotos, uma por lugar, todas do lugar nomeado ───────────────────────────
// O Commons só entrega miniatura em larguras-padrão (1280, 1920...): 640 dá 400.
const FOTO = {
  // São Paulo — onde a Marina mora, e a lista de Hotspots da semana
  'Mercado Municipal':   T + 'f/fd/Municipal_Market_of_S%C3%A3o_Paulo_city.jpg/1920px-Municipal_Market_of_S%C3%A3o_Paulo_city.jpg',
  'Pinacoteca':          T + 'c/c4/Pinacoteca_de_S%C3%A3o_Paulo%2C_Brazil.jpg/1920px-Pinacoteca_de_S%C3%A3o_Paulo%2C_Brazil.jpg',
  'Bar Estadão':         T + 'e/e4/Webysther_20160305155624_-_Bar_e_Lanches_Estad%C3%A3o.jpg/1280px-Webysther_20160305155624_-_Bar_e_Lanches_Estad%C3%A3o.jpg',
  'Bar Léo':             T + '4/4a/Bar_L%C3%A9o_%286023731827%29.jpg/1280px-Bar_L%C3%A9o_%286023731827%29.jpg',
  'Ponto Chic':          T + '3/30/Ponto_Chic_%28S%C3%A3o_Paulo%2C_SP%2C_Brasil%29_.jpg/1280px-Ponto_Chic_%28S%C3%A3o_Paulo%2C_SP%2C_Brasil%29_.jpg',
  'Lanchonete Frevo':    T + 'f/f9/Lanchonete_Frevo_%2812957569014%29.jpg/1280px-Lanchonete_Frevo_%2812957569014%29.jpg',
  'Café Girondino':      T + '6/6f/Caf%C3%A9_Girondino%2C_em_S%C3%A3o_Paulo_%2828897479610%29.jpg/1280px-Caf%C3%A9_Girondino%2C_em_S%C3%A3o_Paulo_%2828897479610%29.jpg',
  'Bar da Dona Onça':    T + '1/19/BAr_da_Dona_On%C3%A7a_%284875937678%29.jpg/1280px-BAr_da_Dona_On%C3%A7a_%284875937678%29.jpg',
  'Padaria Santa Tereza': T + '6/64/Canja_da_padaria_Santa_Tereza_%285888245453%29.jpg/1280px-Canja_da_padaria_Santa_Tereza_%285888245453%29.jpg',
  'Sesc 24 de Maio':     T + '2/2a/SESC_24_de_Maio_%2801%29.jpg/1280px-SESC_24_de_Maio_%2801%29.jpg',
  'Beco do Batman':      T + '7/70/Beco_do_Batman_-_Vila-Madalena%2C_S%C3%A3o_Paulo_-_SP_07.jpg/1280px-Beco_do_Batman_-_Vila-Madalena%2C_S%C3%A3o_Paulo_-_SP_07.jpg',
  'Sesc Pompeia':        T + 'e/e6/Lina_Bo_Bardi%2C_SESC_Pomp%C3%A9ia_%285391718290%29.jpg/1280px-Lina_Bo_Bardi%2C_SESC_Pomp%C3%A9ia_%285391718290%29.jpg',
  'Feira da Liberdade':  T + '1/14/Feira_da_liberdade_s%C3%A3o_paulo_rua.jpg/1280px-Feira_da_liberdade_s%C3%A3o_paulo_rua.jpg',
  // Rio de Janeiro — a viagem em planejamento (lista com roteiro)
  'Museu do Amanhã':     T + '6/63/Museu_do_Amanh%C3%A3_rio.jpg/1280px-Museu_do_Amanh%C3%A3_rio.jpg',
  'Confeitaria Colombo': T + 'e/e0/Confeitaria_Colombo_%282%29_%286738795079%29.jpg/1280px-Confeitaria_Colombo_%282%29_%286738795079%29.jpg',
  'Escadaria Selarón':   T + '1/1f/Colorful_Selaron_Stairs_3.jpg/1280px-Colorful_Selaron_Stairs_3.jpg',
  'Rio Scenarium':       T + '8/80/Rio_Scenarium.jpg/1280px-Rio_Scenarium.jpg',
  'Bondinho Pão de Açúcar': T + 'e/ed/Sugarloaf_Cable_Car_viewed_from_Rio_de_Janeiro%2C_Brazil.jpg/1280px-Sugarloaf_Cable_Car_viewed_from_Rio_de_Janeiro%2C_Brazil.jpg',
  'Bar Lagoa':           T + 'a/a3/Moqueca_de_Namorado_no_Bar_Lagoa_%285045128405%29.jpg/1280px-Moqueca_de_Namorado_no_Bar_Lagoa_%285045128405%29.jpg',
  'Parque Lage':         T + '0/01/Parque_Lage%2C_Rio_de_Janeiro_Project_2345_01.jpg/1280px-Parque_Lage%2C_Rio_de_Janeiro_Project_2345_01.jpg',
  'Cervantes':           T + '5/5a/Cervantes_Especial_Filet_Mignon_Frois_Pate_and_Pineapple_sandwich_Copacabana_Rio_De_Janeiro.jpg/1280px-Cervantes_Especial_Filet_Mignon_Frois_Pate_and_Pineapple_sandwich_Copacabana_Rio_De_Janeiro.jpg',
  // Lisboa
  'Cervejaria Ramiro':   T + 'd/d0/Cervejaria_Ramiro_%2842079848325%29.jpg/1920px-Cervejaria_Ramiro_%2842079848325%29.jpg',
  'Time Out Market':     T + '9/98/Time_Out_Market_Lisboa.jpg/1920px-Time_Out_Market_Lisboa.jpg',
  'A Brasileira':        U + '4/44/A_BRASILEIRA_DO_CHIADO_3.jpg',
  'Confeitaria Nacional': U + '5/5b/ConfeitariaNacional.png',
  'Pastéis de Belém':    T + '2/23/Pasteis_de_nata_from_Belem_%2821848817309%29.jpg/1920px-Pasteis_de_nata_from_Belem_%2821848817309%29.jpg',
  'Altis Avenida Hotel': T + 'c/c6/Altis_Avenida_Hotel%2C_Pra%C3%A7a_dos_Restauradores%2C_Lisbon_%2854872658752%29.jpg/1920px-Altis_Avenida_Hotel%2C_Pra%C3%A7a_dos_Restauradores%2C_Lisbon_%2854872658752%29.jpg',
  'Torre de Belém':      T + '6/65/Torre_Bel%C3%A9m_April_2009-4a.jpg/1920px-Torre_Bel%C3%A9m_April_2009-4a.jpg',
  'Elevador de Santa Justa': U + 'a/ad/Elevador_de_Santa_Justa%2C_Lisboa%2C_Portugal%2C_2022-07-24%2C_DD_06.jpg',
  'Miradouro da Senhora do Monte': T + '5/52/Miradouro_Nossa_Senhora_do_Monte_I.jpg/1920px-Miradouro_Nossa_Senhora_do_Monte_I.jpg',
  // Porto
  'Livraria Lello':      T + '6/6e/Exterior_view_of_Livraria_Lello_01.jpg/1920px-Exterior_view_of_Livraria_Lello_01.jpg',
  'Ponte Luís I':        T + 'b/b8/Puente_Don_Luis_I%2C_Oporto%2C_Portugal%2C_2012-05-09%2C_DD_01.JPG/1920px-Puente_Don_Luis_I%2C_Oporto%2C_Portugal%2C_2012-05-09%2C_DD_01.JPG',
  'Mercado do Bolhão':   T + '3/31/Mercado_do_Bolhao_%2826431828935%29.jpg/1920px-Mercado_do_Bolhao_%2826431828935%29.jpg',
  // Dubrovnik
  'Buža Bar':            T + '2/2c/Walls_of_Dubrovnik_Bar_%285967296829%29.jpg/1920px-Walls_of_Dubrovnik_Bar_%285967296829%29.jpg',
  'Muralhas da Cidade':  T + 'b/b4/Casco_viejo_de_Dubrovnik%2C_Croacia%2C_2014-04-14%2C_DD_04.JPG/1920px-Casco_viejo_de_Dubrovnik%2C_Croacia%2C_2014-04-14%2C_DD_04.JPG',
  // Japão
  'Fushimi Inari':       T + '0/0e/Torii_path_with_lantern_at_Fushimi_Inari_Taisha_Shrine%2C_Kyoto%2C_Japan.jpg/1920px-Torii_path_with_lantern_at_Fushimi_Inari_Taisha_Shrine%2C_Kyoto%2C_Japan.jpg',
  'Kinkaku-ji':          T + '0/0e/Kinkaku-ji_the_Golden_Temple_in_Kyoto_overlooking_the_lake_-_high_rez.JPG/1920px-Kinkaku-ji_the_Golden_Temple_in_Kyoto_overlooking_the_lake_-_high_rez.JPG',
  'Sensō-ji':            T + '7/73/Senso-ji_temple_in_Tokyo_%2851864021067%29.jpg/1920px-Senso-ji_temple_in_Tokyo_%2851864021067%29.jpg',
  // Sevilha
  'Real Alcázar':        T + '0/08/Escalier_Castille_Leon_Alcazar_Seville_Spain.jpg/1920px-Escalier_Castille_Leon_Alcazar_Seville_Spain.jpg',
  'La Giralda':          T + '4/44/La_Giralda%2C_Seville%2C_Spain_-_Sep_2009.jpg/1920px-La_Giralda%2C_Seville%2C_Spain_-_Sep_2009.jpg',
  'Plaza de España':     T + 'b/b6/Plaza_de_Espa%C3%B1a_%28Sevilla%29_-_01.jpg/1920px-Plaza_de_Espa%C3%B1a_%28Sevilla%29_-_01.jpg',
  // Florença
  'Ponte Vecchio':       T + '0/08/Ponte_Vecchio_Arno_Florence.jpg/1920px-Ponte_Vecchio_Arno_Florence.jpg',
  'Galeria Uffizi':      T + '5/55/Ceiling_of_Uffizi_Gallery.jpg/1920px-Ceiling_of_Uffizi_Gallery.jpg',
  'Duomo de Florença':   T + '4/43/Florence_Cathedral_%28Duomo%29.jpg/1920px-Florence_Cathedral_%28Duomo%29.jpg'
};

// Capa de país e de cidade. A chave é o destino da viagem (país) ou o nome
// da cidade — as duas passam pelo mesmo fetchCityPhoto.
const CAPA = {
  'São Paulo': T + 'b/b5/Panorama_of_Sao_Paulo_from_Avenida_Santa_Catarina.jpg/1920px-Panorama_of_Sao_Paulo_from_Avenida_Santa_Catarina.jpg',
  // Portugal = o bonde 28 de Lisboa (a de Alfama abria num recorte só de árvore)
  'Portugal':  T + '9/9a/Tram_28%3B_Lisbon_%285282021178%29.jpg/1920px-Tram_28%3B_Lisbon_%285282021178%29.jpg',
  'Croácia':   FOTO['Muralhas da Cidade'],
  'Japão':     FOTO['Fushimi Inari'],
  'Espanha':   FOTO['Plaza de España'],
  'Itália':    FOTO['Ponte Vecchio'],
  'Lisboa':    T + '9/9a/Tram_28%3B_Lisbon_%285282021178%29.jpg/1920px-Tram_28%3B_Lisbon_%285282021178%29.jpg',
  'Porto':     T + 'c/c5/Oporto%27s_Ribeira_Waterfront_-_Apr_2011.jpg/1920px-Oporto%27s_Ribeira_Waterfront_-_Apr_2011.jpg',
  'Dubrovnik': FOTO['Muralhas da Cidade'],
  'Tóquio':    FOTO['Sensō-ji'],
  'Quioto':    FOTO['Kinkaku-ji'],
  'Sevilha':   FOTO['Plaza de España'],
  'Florença':  FOTO['Ponte Vecchio'],
  'Rio de Janeiro': FOTO['Bondinho Pão de Açúcar']
};

// ── Pessoas ────────────────────────────────────────────────────────────────
// Ids no formato uuid: o app só liga foto/nome ao perfil (data-perfil) quando
// o id parece uuid.
const EU = '00000000-0000-4000-8000-00000000d000';
const ANA = '00000000-0000-4000-8000-0000000000a1';
const RAFA = '00000000-0000-4000-8000-0000000000a2';
const BIA = '00000000-0000-4000-8000-0000000000a3';
const TEO = '00000000-0000-4000-8000-0000000000a4';
const PERFIS = [
  { id: EU, display_name: 'Marina Duarte', username: 'marinaduarte', home_city: 'São Paulo', home_country: 'Brasil', avatar_url: null, bio: null, created_at: '2026-06-01T12:00:00Z' },
  { id: ANA, display_name: 'Ana Ribeiro', username: 'anaribeiro', home_city: 'São Paulo', home_country: 'Brasil', avatar_url: null, created_at: '2026-06-02T12:00:00Z' },
  { id: RAFA, display_name: 'Rafa Mendes', username: 'rafamendes', home_city: 'São Paulo', home_country: 'Brasil', avatar_url: null, created_at: '2026-06-03T12:00:00Z' },
  { id: BIA, display_name: 'Bia Couto', username: 'biacouto', home_city: 'Rio de Janeiro', home_country: 'Brasil', avatar_url: null, created_at: '2026-06-04T12:00:00Z' },
  { id: TEO, display_name: 'Téo Nakamura', username: 'teonk', home_city: 'São Paulo', home_country: 'Brasil', avatar_url: null, created_at: '2026-06-05T12:00:00Z' }
];

let seq = 0;
const novoId = () => '00000000-0000-4000-8000-' + String(++seq).padStart(12, '0');
const CRIADO = '2026-09-01T12:00:00Z';

// ── Os spots da Marina. A resenha combina com a foto daquele lugar. ────────
// [país, cidade, nome, categoria, status, nota, resenha, preço, tipo, lat, lng]
const SPOTS_MEUS = [
  ['Brasil', 'São Paulo', 'Mercado Municipal', 'food', 'been', 4.5, 'O sanduíche de mortadela é exagero, e é por isso que vale. Vai de manhã.', 2, '', -23.5418, -46.6297],
  ['Brasil', 'São Paulo', 'Pinacoteca', 'experience', 'been', 5, 'O prédio sozinho já vale. Termina no café, olhando o Jardim da Luz.', null, 'museum', -23.5342, -46.6339],
  ['Brasil', 'São Paulo', 'Bar Léo', 'food', 'been', 4.5, 'Chope bem tirado e bolinho de bacalhau. Balcão cheio às seis.', 2, 'bar', -23.5389, -46.6395],
  ['Brasil', 'São Paulo', 'Café Girondino', 'food', 'want', null, null, null, 'cafe', -23.5453, -46.6340],
  ['Portugal', 'Lisboa', 'Cervejaria Ramiro', 'food', 'been', 5, 'O camarão da costa vale a fila inteira. Fui três vezes na mesma semana e não me arrependo de nenhuma.', 2, 'seafood_restaurant'],
  ['Portugal', 'Lisboa', 'Pastéis de Belém', 'food', 'been', 4.5, 'Quente, com canela por cima. A fila anda rápido, não desiste.', 1, 'bakery'],
  ['Portugal', 'Lisboa', 'Time Out Market', 'food', 'been', 4, 'Bom pra decidir em grupo quando ninguém concorda. Vai fora do horário de pico.', 2, ''],
  ['Portugal', 'Lisboa', 'A Brasileira', 'food', 'been', 3.5, 'Café caro e cheio de turista, mas o salão vale a parada de dez minutos.', 2, 'cafe'],
  ['Portugal', 'Lisboa', 'Confeitaria Nacional', 'food', 'want', null, null, null, 'bakery'],
  ['Portugal', 'Lisboa', 'Altis Avenida Hotel', 'hotel', 'been', 4.5, 'Fica em cima do Restauradores: você sai do quarto e já está no centro.', null, 'hotel'],
  ['Portugal', 'Lisboa', 'Miradouro da Senhora do Monte', 'experience', 'been', 5, 'Subi no fim da tarde. É o melhor lugar da cidade pra ver o sol descer, e é de graça.', null, ''],
  ['Portugal', 'Lisboa', 'Torre de Belém', 'experience', 'been', 4, 'Bonita por fora, apertada por dentro. Vale a foto e a caminhada até lá.', null, ''],
  ['Portugal', 'Lisboa', 'Elevador de Santa Justa', 'experience', 'want', null, null, null, ''],
  ['Portugal', 'Porto', 'Livraria Lello', 'experience', 'been', 3.5, 'Bonita de doer, mas cheia. Vai na primeira hora ou não vai.', null, ''],
  ['Portugal', 'Porto', 'Ponte Luís I', 'experience', 'been', 5, 'Atravessa a pé pelo tabuleiro de cima no fim do dia. Sem pressa.', null, ''],
  ['Portugal', 'Porto', 'Mercado do Bolhão', 'food', 'want', null, null, null, ''],
  ['Croácia', 'Dubrovnik', 'Buža Bar', 'experience', 'been', 5, 'Bar num buraco na muralha, mesa em cima da pedra, o mar batendo embaixo.', null, 'bar'],
  ['Croácia', 'Dubrovnik', 'Muralhas da Cidade', 'experience', 'been', 4.5, 'Duas horas de volta inteira. Vai cedo, o sol não perdoa.', null, ''],
  ['Japão', 'Quioto', 'Fushimi Inari', 'experience', 'been', 5, 'Sobe além do primeiro portal. A partir dali o caminho esvazia e fica só você.', null, ''],
  ['Japão', 'Quioto', 'Kinkaku-ji', 'experience', 'been', 4.5, 'Chega na abertura. Meia hora depois não dá mais pra ver o reflexo no lago.', null, ''],
  ['Japão', 'Tóquio', 'Sensō-ji', 'experience', 'want', null, null, null, ''],
  ['Espanha', 'Sevilha', 'Real Alcázar', 'experience', 'been', 5, 'Compra a entrada antes. O jardim sozinho vale a manhã inteira.', null, ''],
  ['Espanha', 'Sevilha', 'La Giralda', 'experience', 'been', 4.5, 'A subida é rampa, não escada — dá pra fazer com calma.', null, ''],
  ['Espanha', 'Sevilha', 'Plaza de España', 'experience', 'want', null, null, null, ''],
  ['Itália', 'Florença', 'Ponte Vecchio', 'experience', 'been', 5, 'Passa de manhã cedo, antes das lojas abrirem. É outra ponte.', null, ''],
  ['Itália', 'Florença', 'Galeria Uffizi', 'experience', 'been', 5, 'Reserva horário. Sem reserva são duas horas de fila na rua.', null, 'museum'],
  ['Itália', 'Florença', 'Duomo de Florença', 'experience', 'want', null, null, null, ''],
  // Rio: a próxima viagem (Quero ir), com posição — o roteiro mede a distância a pé.
  ['Rio', 'Rio de Janeiro', 'Museu do Amanhã', 'experience', 'want', null, null, null, 'museum', -22.8945, -43.1797],
  ['Rio', 'Rio de Janeiro', 'Confeitaria Colombo', 'food', 'want', null, null, 2, 'cafe', -22.9050, -43.1786],
  ['Rio', 'Rio de Janeiro', 'Escadaria Selarón', 'experience', 'want', null, null, null, '', -22.9153, -43.1793],
  ['Rio', 'Rio de Janeiro', 'Rio Scenarium', 'food', 'want', null, null, 2, 'bar', -22.9089, -43.1825],
  ['Rio', 'Rio de Janeiro', 'Bondinho Pão de Açúcar', 'experience', 'want', null, null, null, '', -22.9548, -43.1657],
  ['Rio', 'Rio de Janeiro', 'Bar Lagoa', 'food', 'want', null, null, 2, 'bar', -22.9727, -43.2050],
  ['Rio', 'Rio de Janeiro', 'Parque Lage', 'experience', 'want', null, null, null, 'park', -22.9605, -43.2121],
  ['Rio', 'Rio de Janeiro', 'Cervantes', 'food', 'want', null, null, 1, 'sandwich_shop', -22.9640, -43.1777]
];

const PAISES_SO_VISITADOS = ['México', 'Marrocos', 'Grécia', 'Islândia', 'Tailândia',
  'Peru', 'Argentina', 'Chile', 'França', 'Holanda', 'Turquia', 'Vietnã'];

// ── Os spots dos amigos (o que aparece na ficha e no feed de Hotspots) ──────
// [dono, cidade, nome, categoria, status, nota, frase, quando, tipo]
const SPOTS_DELES = [
  [ANA, 'São Paulo', 'Mercado Municipal', 'food', 'been', 5, 'Vai direto no balcão do pastel de bacalhau. O resto é cenário.', '2026-11-28T14:00:00Z', ''],
  [RAFA, 'São Paulo', 'Mercado Municipal', 'food', 'been', 4, 'Chega antes das dez que ainda dá pra andar entre as bancas.', '2026-11-21T11:00:00Z', ''],
  [ANA, 'São Paulo', 'Bar Estadão', 'food', 'been', 4.5, 'Pernil às três da manhã. Nenhum outro lugar da cidade resolve igual.', '2026-11-29T03:10:00Z', 'sandwich_shop'],
  [RAFA, 'São Paulo', 'Ponto Chic', 'food', 'been', 4.5, 'O bauru original. Não inventa: pede o clássico.', '2026-11-27T13:00:00Z', 'sandwich_shop'],
  [BIA, 'São Paulo', 'Lanchonete Frevo', 'food', 'been', 4.5, 'Beirute e suco de laranja no balcão. Sem frescura nenhuma.', '2026-11-26T16:00:00Z', 'sandwich_shop'],
  [RAFA, 'São Paulo', 'Sesc 24 de Maio', 'experience', 'been', 5, 'Piscina no terraço, de graça, com o centro inteiro em volta.', '2026-11-25T15:00:00Z', ''],
  [TEO, 'São Paulo', 'Beco do Batman', 'experience', 'been', 4, 'Vai num dia de semana de manhã e o beco é só seu.', '2026-11-24T10:00:00Z', ''],
  [BIA, 'São Paulo', 'Café Girondino', 'food', 'been', 4, 'Café coado e torta de frango na vitrine antiga. Ótimo pra esperar a chuva.', '2026-11-22T17:00:00Z', 'cafe'],
  [TEO, 'São Paulo', 'Feira da Liberdade', 'experience', 'want', null, null, '2026-11-20T10:00:00Z', ''],
  [BIA, 'Rio de Janeiro', 'Confeitaria Colombo', 'food', 'been', 4.5, 'Toma o café no salão de baixo, não no de cima. É outro lugar.', '2026-10-30T15:00:00Z', 'cafe'],
  [ANA, 'Rio de Janeiro', 'Escadaria Selarón', 'experience', 'been', 5, 'Chega às sete e a escada é só sua.', '2026-10-12T09:00:00Z', ''],
  // As viagens da Ana: o perfil dela (tela 05) mostra o mapa e as cidades.
  // Cinco são da lista Quero ir da Marina — o "a Ana já foi".
  [ANA, 'São Paulo', 'Bar Léo', 'food', 'been', 5, 'O chope mais bem tirado da cidade. Pede o bolinho de bacalhau junto.', '2026-09-20T19:00:00Z', 'bar'],
  [ANA, 'São Paulo', 'Pinacoteca', 'experience', 'been', 4.5, 'Vai no sábado, que é de graça. O café do fundo é o segredo.', '2026-08-16T11:00:00Z', 'museum'],
  [ANA, 'Lisboa', 'Cervejaria Ramiro', 'food', 'been', 5, 'Pede o prego no fim, como sobremesa. Todo mundo faz.', '2026-05-10T20:00:00Z', 'seafood_restaurant'],
  [ANA, 'Lisboa', 'Pastéis de Belém', 'food', 'been', 5, 'Come ali mesmo, quente. Levar pra viagem não é a mesma coisa.', '2026-05-11T10:00:00Z', 'bakery'],
  [ANA, 'Lisboa', 'Elevador de Santa Justa', 'experience', 'been', 4, 'A fila é pra subir. Dá pra chegar no mirante pelo Carmo, sem fila.', '2026-05-12T16:00:00Z', ''],
  [ANA, 'Porto', 'Livraria Lello', 'experience', 'been', 4, 'Compra o ingresso online e vai às nove.', '2026-05-14T09:00:00Z', ''],
  [ANA, 'Porto', 'Ponte Luís I', 'experience', 'been', 5, 'Atravessa no fim da tarde e desce pra Ribeira.', '2026-05-14T18:00:00Z', ''],
  [ANA, 'Tóquio', 'Sensō-ji', 'experience', 'been', 4.5, 'De noite, sem ninguém, com tudo aceso.', '2025-04-03T21:00:00Z', ''],
  [ANA, 'Quioto', 'Fushimi Inari', 'experience', 'been', 5, 'Sobe até o meio, no mínimo. Lá em cima o barulho some.', '2025-04-06T08:00:00Z', ''],
  [ANA, 'Sevilha', 'Plaza de España', 'experience', 'been', 5, 'Aluga o barquinho. É bobo e é ótimo.', '2024-10-02T17:00:00Z', ''],
  [ANA, 'Sevilha', 'Real Alcázar', 'experience', 'been', 4.5, 'Primeiro horário, ingresso comprado antes.', '2024-10-03T09:30:00Z', ''],
  [ANA, 'Florença', 'Duomo de Florença', 'experience', 'been', 4.5, 'Sobe na cúpula, não no campanário.', '2024-09-25T10:00:00Z', ''],
  [ANA, 'Florença', 'Ponte Vecchio', 'experience', 'been', 4, 'Bonita de longe. De perto é só loja.', '2024-09-25T19:00:00Z', '']
];
const PAIS_DA_CIDADE = { 'São Paulo': 'Brasil', 'Rio de Janeiro': 'Brasil', 'Lisboa': 'Portugal', 'Porto': 'Portugal',
  'Tóquio': 'Japão', 'Quioto': 'Japão', 'Sevilha': 'Espanha', 'Florença': 'Itália' };

// ── Hotspots da semana em São Paulo (o que /api/hotspots op vitrine devolve)
// n = quantos perfis diferentes indicaram o lugar.
const HOTSPOTS_SP = [
  ['Bar Estadão', 'food', 'sandwich_shop', 'República', 7],
  ['Bar Léo', 'food', 'bar', 'Santa Ifigênia', 6],
  ['Mercado Municipal', 'food', '', 'Centro', 5],
  ['Ponto Chic', 'food', 'sandwich_shop', 'Centro', 5],
  ['Lanchonete Frevo', 'food', 'sandwich_shop', 'Jardins', 4],
  ['Café Girondino', 'food', 'cafe', 'Centro', 4],
  ['Bar da Dona Onça', 'food', 'brazilian_restaurant', 'República', 3],
  ['Padaria Santa Tereza', 'food', 'bakery', 'Sé', 3],
  ['Sesc 24 de Maio', 'experience', '', 'República', 3],
  ['Beco do Batman', 'experience', 'art_gallery', 'Vila Madalena', 2],
  ['Sesc Pompeia', 'experience', '', 'Pompeia', 2],
  ['Feira da Liberdade', 'experience', '', 'Liberdade', 2]
];

// ── O banco falso ──────────────────────────────────────────────────────────
const DB = { trips: [], spots: [], profiles: PERFIS, follows: [], listas: [], lista_membros: [], lista_spots: [],
  spot_curtidas: [], spot_comments: [], comentario_curtidas: [], cidades_visitadas: [], spot_fotos: [], spotai_conversas: [] };

function montarBanco() {
  const viagem = (nome, extra) => Object.assign({
    id: novoId(), user_id: EU, name: nome, destinations: [nome], dates: '', date_start: null, date_end: null,
    status: 'done', initial_city: '', privada: false, proxima: false, created_at: CRIADO
  }, extra || {});
  const porPais = {};
  ['Portugal', 'Croácia', 'Japão', 'Espanha', 'Itália'].forEach((p, i) => {
    porPais[p] = viagem(p, { initial_city: ['Lisboa', 'Dubrovnik', 'Tóquio', 'Sevilha', 'Florença'][i] });
  });
  // "Onde você mora" (ehCasa): a viagem de casa tem dates '__casa__'.
  porPais.Brasil = viagem('São Paulo', { destinations: ['Brasil'], dates: '__casa__', status: 'planning', initial_city: 'São Paulo' });
  // A próxima viagem: só Quero ir, criada como próxima — fica no Perfil, não na Você.
  porPais.Rio = viagem('Brasil', { destinations: ['Rio de Janeiro'], status: 'planning', proxima: true, privada: true, initial_city: 'Rio de Janeiro', created_at: '2026-11-15T12:00:00Z' });
  DB.trips = [...Object.values(porPais), ...PAISES_SO_VISITADOS.map(p => viagem(p, { dates: '__quickvisit__' }))];

  DB.spots = SPOTS_MEUS.map(([pais, cidade, nome, cat, status, nota, resenha, preco, tipo, lat, lng]) => ({
    id: novoId(), user_id: EU, trip_id: porPais[pais].id, name: nome, category: cat, subcategory: null,
    city: cidade, address: cidade + ', ' + (pais === 'Rio' ? 'Brasil' : pais), status, my_rating: nota, my_review: resenha, my_note: null,
    photo_url: FOTO[nome] ? P(FOTO[nome]) : null, photo_author: null, photo_author_url: null,
    place_type: null, tipo: tipo || null, rating_google: null, phone: null, website_url: null, maps_url: null,
    lat: lat == null ? null : lat, lng: lng == null ? null : lng,
    from_user_id: null, price_level: preco, opening_hours: null, created_at: CRIADO, fui_em: status === 'been' ? CRIADO : null
  }));

  // Uma viagem por amigo e país (o país do spot sai da viagem).
  const viagemDele = {};
  const viagemDo = (u, pais) => {
    const k = u + '|' + pais;
    if (!viagemDele[k]) {
      viagemDele[k] = { id: novoId(), user_id: u, name: pais, destinations: [pais], dates: '', status: 'done', privada: false, proxima: false, created_at: CRIADO };
      DB.trips.push(viagemDele[k]);
    }
    return viagemDele[k];
  };
  SPOTS_DELES.forEach(([dono, cidade, nome, cat, status, nota, frase, quando, tipo]) => {
    const meu = SPOTS_MEUS.find(x => x[2] === nome) || [];
    const pais = PAIS_DA_CIDADE[cidade];
    DB.spots.push({
      id: novoId(), user_id: dono, trip_id: viagemDo(dono, pais).id, name: nome, category: cat, subcategory: null,
      city: cidade, address: cidade + ', ' + pais, status, my_rating: nota, my_review: frase, my_note: null,
      photo_url: FOTO[nome] ? P(FOTO[nome]) : null, photo_author: null, photo_author_url: null,
      place_type: null, tipo: tipo || null, rating_google: null, phone: null, website_url: null, maps_url: null,
      lat: meu[9] == null ? null : meu[9], lng: meu[10] == null ? null : meu[10],
      price_level: null, created_at: quando, fui_em: status === 'been' ? quando : null
    });
  });

  DB.follows = [ANA, RAFA, BIA, TEO].map((u, i) => ({
    id: novoId(), follower_id: i % 2 ? EU : u, following_id: i % 2 ? u : EU, status: 'accepted',
    created_at: '2026-07-0' + (i + 1) + 'T12:00:00Z', accepted_at: '2026-07-0' + (i + 1) + 'T13:00:00Z'
  }));
  // Curtidas: dão número ao coração dos cartões dos amigos.
  const spotDe = (u, n) => DB.spots.find(s => s.user_id === u && s.name === n);
  [[spotDe(ANA, 'Mercado Municipal'), [EU, RAFA, BIA]], [spotDe(RAFA, 'Mercado Municipal'), [TEO]],
    [spotDe(ANA, 'Bar Estadão'), [RAFA, BIA, TEO]], [spotDe(RAFA, 'Ponto Chic'), [ANA, EU]]]
    .forEach(([s, quem]) => quem.forEach(u => DB.spot_curtidas.push({ id: novoId(), spot_id: s.id, user_id: u, created_at: CRIADO })));

  // ── Listas (V4): a viagem ao Rio com roteiro de 2 dias, e duas listas soltas
  const meuSpot = n => DB.spots.find(s => s.user_id === EU && s.name === n);
  const rio = { id: novoId(), nome: 'Rio em janeiro', tipo: 'viagem', dono_id: EU, quando: null,
    data_ini: '2027-01-15', data_fim: '2027-01-17', roteiro_dias: 2, feita_em: null, created_at: '2026-11-15T12:00:00Z' };
  const botecos = { id: novoId(), nome: 'Botecos pra levar gente de fora', tipo: 'lista', dono_id: EU, quando: null,
    data_ini: null, data_fim: null, roteiro_dias: null, feita_em: null, created_at: '2026-11-10T12:00:00Z' };
  const cafes = { id: novoId(), nome: 'Cafés no centro', tipo: 'lista', dono_id: EU, quando: null,
    data_ini: null, data_fim: null, roteiro_dias: null, feita_em: null, created_at: '2026-11-05T12:00:00Z' };
  const daAna = { id: novoId(), nome: 'Sanduíches de SP', tipo: 'lista', dono_id: ANA, quando: null,
    data_ini: null, data_fim: null, roteiro_dias: null, feita_em: null, created_at: '2026-11-08T12:00:00Z' };
  DB.listas = [rio, botecos, cafes, daAna];
  DB.lista_membros = [
    { lista_id: rio.id, user_id: EU, papel: 'dono', created_at: rio.created_at },
    { lista_id: rio.id, user_id: ANA, papel: 'membro', created_at: rio.created_at },
    { lista_id: rio.id, user_id: BIA, papel: 'membro', created_at: rio.created_at },
    { lista_id: botecos.id, user_id: EU, papel: 'dono', created_at: botecos.created_at },
    { lista_id: botecos.id, user_id: RAFA, papel: 'membro', created_at: botecos.created_at },
    { lista_id: cafes.id, user_id: EU, papel: 'dono', created_at: cafes.created_at },
    { lista_id: daAna.id, user_id: ANA, papel: 'dono', created_at: daAna.created_at },
    { lista_id: daAna.id, user_id: EU, papel: 'membro', created_at: daAna.created_at }
  ];
  const item = (l, nome, cat, quem, dia, turno, spot) => DB.lista_spots.push({
    id: novoId(), lista_id: l.id, spot_id: spot ? spot.id : null, nome, foto: FOTO[nome] ? P(FOTO[nome]) : null,
    categoria: cat, cidade: spot ? spot.city : 'São Paulo', posto_por: quem, dia: dia || null, turno: turno == null ? null : turno,
    // o primeiro posto é o MAIS NOVO: é a foto da frente da pilha na aba Listas
    created_at: new Date(Date.parse('2026-11-30T12:00:00Z') - DB.lista_spots.length * 3600000).toISOString()
  });
  // dia 1: centro · dia 2: Urca e Lagoa. Turnos: 0 manhã, 1 almoço, 2 tarde, 3 jantar.
  item(rio, 'Escadaria Selarón', 'experience', ANA, 1, 2, meuSpot('Escadaria Selarón'));
  item(rio, 'Museu do Amanhã', 'experience', EU, 1, 0, meuSpot('Museu do Amanhã'));
  item(rio, 'Confeitaria Colombo', 'food', BIA, 1, 1, meuSpot('Confeitaria Colombo'));
  item(rio, 'Rio Scenarium', 'food', EU, 1, 3, meuSpot('Rio Scenarium'));
  item(rio, 'Bondinho Pão de Açúcar', 'experience', EU, 2, 0, meuSpot('Bondinho Pão de Açúcar'));
  item(rio, 'Bar Lagoa', 'food', BIA, 2, 1, meuSpot('Bar Lagoa'));
  item(rio, 'Parque Lage', 'experience', ANA, 2, 2, meuSpot('Parque Lage'));
  item(rio, 'Cervantes', 'food', EU, 2, 3, meuSpot('Cervantes'));
  item(botecos, 'Bar Léo', 'food', EU, null, null, meuSpot('Bar Léo'));
  item(botecos, 'Bar Estadão', 'food', RAFA, null, null, null);
  item(botecos, 'Bar da Dona Onça', 'food', EU, null, null, null);
  item(cafes, 'Café Girondino', 'food', EU, null, null, meuSpot('Café Girondino'));
  item(cafes, 'Padaria Santa Tereza', 'food', EU, null, null, null);
  item(daAna, 'Ponto Chic', 'food', ANA, null, null, null);
  item(daAna, 'Lanchonete Frevo', 'food', ANA, null, null, null);
  item(daAna, 'Bar Estadão', 'food', ANA, null, null, null);
}
montarBanco();

// Conversas antigas com o SpotAI (migração 042), pro histórico não abrir vazio.
(function () {
  const lugar = (nome, bairro, i) => ({ id: 'd' + i, nome, endereco: 'R. Exemplo, ' + (i + 1) + ' - ' + bairro + ', São Paulo - SP, Brasil', lat: -23.55, lng: -46.63,
    nota: 4.3 + (i % 4) / 10, preco: 1 + (i % 3), precoDe: null, precoAte: null, tipo: 'bar', maps: '', site: '', foto: FOTO[nome] ? P(FOTO[nome]) : '', categoria: 'food' });
  const ha = dias => new Date(Date.now() - dias * 86400000).toISOString();
  DB.spotai_conversas.push(
    { id: novoId(), user_id: EU, titulo: 'Bar bom pra date', created_at: ha(2), updated_at: ha(2),
      turnos: [{ q: 'Bar bom pra date', d: { etiquetas: ['Bar', 'Pra date'], categoria: 'food', lugares: [lugar('Bar Léo', 'Santa Ifigênia', 0), lugar('Bar da Dona Onça', 'República', 1), lugar('Bar Estadão', 'República', 2)] } }] },
    { id: novoId(), user_id: EU, titulo: 'Café tranquilo pra trabalhar', created_at: ha(9), updated_at: ha(9),
      turnos: [{ q: 'Café tranquilo pra trabalhar', d: { etiquetas: ['Café', 'Pra trabalhar'], categoria: 'food', lugares: [lugar('Café Girondino', 'Centro', 3), lugar('Padaria Santa Tereza', 'Sé', 4)] } }] }
  );
})();

const HOTSPOTS = { listas: [{ cidade: 'São Paulo', semana: '2026-11-27', lugares: HOTSPOTS_SP.map(([nome, categoria, tipo, bairro, n]) => ({
  nome, categoria, tipo, bairro, n, foto: FOTO[nome] ? P(FOTO[nome]) : '', endereco: bairro + ', São Paulo', site: '', maps: '', preco: null
})) }] };

// ── Um PostgREST de bolso: o bastante pros filtros que o app usa ───────────
function valor(v) { return v === 'null' ? null : v === 'true' ? true : v === 'false' ? false : v; }
function casa(linha, col, expr) {
  const neg = expr.startsWith('not.'); if (neg) expr = expr.slice(4);
  const i = expr.indexOf('.'); const op = expr.slice(0, i); let v = expr.slice(i + 1);
  const x = linha[col];
  let ok;
  if (op === 'eq') ok = String(x) === String(valor(v)) || (x == null && valor(v) == null);
  else if (op === 'neq') ok = String(x) !== String(v);
  else if (op === 'in') ok = v.replace(/^\(|\)$/g, '').split(',').map(s => s.replace(/^"|"$/g, '')).includes(String(x));
  else if (op === 'is') ok = valor(v) === null ? x == null : x === valor(v);
  else if (op === 'gt') ok = x > v; else if (op === 'gte') ok = x >= v;
  else if (op === 'lt') ok = x < v; else if (op === 'lte') ok = x <= v;
  else if (op === 'ilike' || op === 'like') { const re = new RegExp('^' + v.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$', 'i'); ok = re.test(String(x || '')); }
  else if (op === 'cs' || op === 'ov') ok = true;
  else ok = true;
  return neg ? !ok : ok;
}
function filtrar(tabela, qs) {
  let linhas = (DB[tabela] || []).slice();
  const p = new URLSearchParams(qs);
  for (const [k, v] of p) {
    if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k)) continue;
    if (k === 'or') {
      const partes = v.replace(/^\(|\)$/g, '').split(/,(?![^(]*\))/);
      linhas = linhas.filter(l => partes.some(pt => { const j = pt.indexOf('.'); return casa(l, pt.slice(0, j), pt.slice(j + 1)); }));
      continue;
    }
    linhas = linhas.filter(l => casa(l, k, v));
  }
  if (+p.get('offset') > 0) return [];
  const ord = p.get('order');
  if (ord) {
    const [col, dir] = ord.split(',')[0].split('.');
    linhas.sort((a, b) => String(a[col] || '').localeCompare(String(b[col] || '')) * (dir === 'desc' ? -1 : 1));
  }
  const lim = +p.get('limit'); if (lim) linhas = linhas.slice(0, lim);
  return linhas;
}
const json = (corpo, status) => new Response(JSON.stringify(corpo), { status: status || 200, headers: { 'Content-Type': 'application/json' } });

function responderApi(caminho, corpo) {
  let pedido = {}; try { pedido = JSON.parse(corpo || '{}'); } catch (e) {}
  if (caminho.startsWith('/api/hotspots')) return json(HOTSPOTS);
  if (caminho.startsWith('/api/importar')) return json({ ligado: false });
  if (caminho.startsWith('/api/lugar')) return json({ sugestoes: [], spots: [], places: [] });
  if (caminho.startsWith('/api/places')) return json({ places: [] });
  return json({});
}

const fetchDeVerdade = window.fetch.bind(window);
window.fetch = async function (entrada, op) {
  const url = typeof entrada === 'string' ? entrada : (entrada && entrada.url) || '';
  const metodo = ((op && op.method) || (entrada && entrada.method) || 'GET').toUpperCase();
  const m = url.match(/supabase\.co\/rest\/v1\/([a-z_]+)(?:\/([a-z_]+))?\??(.*)$/);
  if (m) {
    if (m[1] === 'rpc') return json([]);
    if (metodo === 'GET' || metodo === 'HEAD') return json(filtrar(m[1], m[3]));
    // As conversas do SpotAI são gravadas de verdade (na memória): a que é feita
    // na hora tem que aparecer no histórico.
    if (m[1] === 'spotai_conversas') {
      let b = {}; try { b = JSON.parse((op && op.body) || '{}'); } catch (e) {}
      const id = (new URLSearchParams(m[3]).get('id') || '').replace(/^eq\./, '');
      const agora = new Date().toISOString();
      if (metodo === 'POST') { const l = Object.assign({ id: novoId(), user_id: EU, created_at: agora, updated_at: agora }, b); DB.spotai_conversas.push(l); return json([l], 201); }
      if (metodo === 'PATCH') { const l = DB.spotai_conversas.find(x => x.id === id); if (l) Object.assign(l, b, { updated_at: agora }); return json(l ? [l] : []); }
      if (metodo === 'DELETE') { const fica = id ? DB.spotai_conversas.filter(x => x.id !== id) : []; DB.spotai_conversas.length = 0; DB.spotai_conversas.push(...fica); return json([]); }
    }
    // escrita: responde como se tivesse gravado, sem guardar
    let corpo = []; try { corpo = JSON.parse((op && op.body) || '[]'); } catch (e) {}
    return json(Array.isArray(corpo) ? corpo : [Object.assign({ id: novoId() }, corpo)], metodo === 'POST' ? 201 : 200);
  }
  if (/supabase\.co\/(auth|storage|functions)/.test(url)) return json({});
  const caminho = url.replace(/^https?:\/\/[^/]+/, '');
  if (caminho.startsWith('/api/')) return responderApi(caminho, op && op.body);
  return fetchDeVerdade(entrada, op);
};

// ── Entrar na conta de demonstração (depois que o app carregou) ────────────
window.prepararDemo = async function () {
  const nada = async () => ({});
  // Sem sessão de verdade: o token é de mentira e nunca vence.
  window.ensureToken = async () => 'falso';
  // Sem GPS no Chrome automático: "onde estou" = onde mora.
  window.cidadeOndeEstou = async () => 'São Paulo';
  // Cópias guardadas no aparelho e avisos que só fazem sentido com conta real.
  ['guardarDadosLocais', 'usarDadosLocais', 'maybeShowCheckin', 'buscarFotosQueFaltam',
    'autoBackfillPlaceLinks', 'corrigirPaisesDesconhecidos', 'avisarPedidosEsperando',
    // Folhas de primeira vez (pedido de localização, 08/12): não são a tela.
    'talvezPedirLocal'
  ].forEach(n => { if (typeof window[n] === 'function') window[n] = nada; });
  // Capa de viagem/cidade: a do Commons, não a do Unsplash/Google.
  window.fetchCityPhoto = async c => (CAPA[c] ? P(CAPA[c]) : '');

  S.user = { id: EU, email: 'marina@exemplo.com', user_metadata: { full_name: 'Marina Duarte' } };
  S.token = 'falso';
  S.profile = Object.assign({}, PERFIS[0]);
  if (typeof fetchOwnProfile === 'function') { try { await fetchOwnProfile(true); } catch (e) {} }
  S.profile = Object.assign({}, PERFIS[0], S.profile || {});
  // 'O que cada aba faz' (04/12) sobe na primeira vez de cada aba: a conta
  // da captura já viu todas.
  if (typeof chaveDaAba === 'function') ['dashboard', 'hotspots', 'explore', 'listas'].forEach(id => { try { localStorage.setItem(chaveDaAba(id), '1'); } catch (e) {} });

  return {
    viagens: DB.trips.filter(t => t.user_id === EU).length,
    spots: DB.spots.filter(s => s.user_id === EU).length,
    semFoto: DB.spots.filter(s => !s.photo_url).map(s => s.name)
  };
};

window.DEMO = { DB, FOTO, CAPA, P, EU, ANA, RAFA, BIA, TEO, HOTSPOTS };
})();
