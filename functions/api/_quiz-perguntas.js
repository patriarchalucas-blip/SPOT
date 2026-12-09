// As perguntas do quiz da sexta (newsletter dos Hotspots), aprovadas pelo
// Lucas em 08/12/2026. Cada uma foi conferida numa fonte pública (fontes[]).
//
// REGRAS (o Lucas, 08/12): uma resposta certa só; nada de lugar da lista dos
// Hotspots; nada de história de origem (dá discussão) — a resposta é número ou
// documento; e no "um é inventado" o inventado é o lugar INTEIRO.
//
// id = a sexta em que a pergunta sai (AAAA-MM-DD). Ela só abre nesse dia
// (horário de Brasília), pra resposta não vazar antes. Números mudam (estrela
// Michelin, recordes, safra): conferir de novo na semana de cada uma.
//
// Texto: **assim** vira negrito na tela. Nada aqui vem de usuário.

export const PERGUNTAS = [
  {
    id: '2026-12-11', formato: 'Um é inventado',
    pergunta: 'Três hotéis existem. Um a gente inventou. Qual?',
    opcoes: ['Rede no Japão onde dinossauros robôs fazem o check-in', 'Quarto dentro de um Boeing 727, no alto da mata · Costa Rica', 'Hotel de gelo, derrete e é refeito todo inverno · Suécia', 'Hotel onde o check-out é feito por uma ovelha treinada · Escócia'],
    certa: 3,
    titulo: 'A ovelha é invenção nossa.',
    texto: 'Nenhuma ovelha foi contratada até hoje. **O mais perto disso foi uma que entrou sozinha num hotel no País de Gales, em 2020**, e não fechou a conta de ninguém. O dinossauro, por incrível que pareça, existe.',
    fontes: [
      ['Henn na Hotel', 'https://soranews24.com/2025/01/23/henn-na-hotel-haneda-what-its-really-like-to-stay-at-tokyos-weird-hotel-with-dinosaur-robots/'],
      ['Costa Verde', 'https://costaverde.com/airplane-hotel'],
      ['Icehotel', 'https://icehotel.com/icehotel-original']
    ]
  },
  {
    id: '2026-12-18', formato: 'De onde é?',
    pergunta: 'A palavra “ketchup” vem de um molho de onde?',
    opcoes: ['China', 'Estados Unidos', 'Inglaterra', 'Índia'],
    certa: 0,
    titulo: 'Da China. E era de peixe.',
    texto: '**Kê-tsiap era um molho de peixe fermentado do sul da China.** O tomate só entrou na receita bem depois, quando o ketchup já tinha ido parar na Inglaterra. O seu hambúrguer tem um avô de peixe.',
    fontes: [
      ['NPR', 'https://www.npr.org/sections/codeswitch/2013/12/02/248195661/ketchup-the-all-american-condiment-that-comes-from-asia'],
      ['Smithsonian', 'https://www.smithsonianmag.com/smart-news/ketchup-fishy-origins-180963511/']
    ]
  },
  {
    id: '2026-12-25', formato: 'Verdade ou lenda?',
    pergunta: '“Existe um decreto federal dizendo o que pode ser chamado de caipirinha.”',
    opcoes: ['Verdade', 'Lenda'],
    certa: 0,
    titulo: 'Verdade. Tem decreto.',
    texto: 'Está no Decreto 12.709, de 2025: caipirinha é a “bebida típica da República Federativa do Brasil”, feita com **cachaça, limão e açúcar**, e de 15% a 36% de álcool. Vale pra bebida que sai da fábrica, então a caipiroska do bar está a salvo. Por enquanto.',
    fontes: [['Planalto · Decreto 12.709/2025, art. 74', 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/decreto/d12709.htm']]
  },
  {
    id: '2027-01-01', formato: 'Quanto custou?',
    pergunta: 'Quanto custou a garrafa de vinho mais cara já vendida em leilão?',
    opcoes: ['US$ 81 mil', 'US$ 812 mil', 'US$ 8,1 milhões'],
    certa: 1,
    titulo: 'US$ 812 mil. Uma garrafa.',
    texto: 'Uma garrafa normal, de 750 ml, de Romanée-Conti 1945, **em março de 2026**. Bateu o recorde de 2018, que era da mesma safra e do mesmo produtor. Pelo visto 1945 foi um bom ano.',
    fontes: [
      ['Acker (leiloeiro)', 'https://www.businesswire.com/news/home/20260330007067/en/Acker-Makes-History-with-Sale-of-Worlds-Most-Expensive-Bottle-of-Wine-Ever-Sold-at-Auction'],
      ['The Drinks Business', 'https://www.thedrinksbusiness.com/2026/04/bottle-of-1945-drc-sells-for-us812500-setting-new-world-record/']
    ]
  },
  {
    id: '2027-01-08', formato: 'Estrela Michelin',
    pergunta: 'Qual cidade tem mais restaurantes com três estrelas Michelin?',
    opcoes: ['Paris', 'Tóquio', 'Nova York', 'Kyoto'],
    certa: 1,
    titulo: 'Tóquio, com 12.',
    texto: '**Paris, a dona da ideia, ficou com 9** no guia de 2026; Kyoto tem 6 e Nova York, 5. O guia é francês, mas quem leva o maior número de três estrelas é o Japão.',
    fontes: [
      ['Tóquio 2026', 'https://guide.michelin.com/en/article/michelin-guide-ceremony/michelin-guide-tokyo-2026-stars-reveal'],
      ['Paris 2026', 'https://www.parisselectbook.com/en/?p=235759'],
      ['Kyoto 2026', 'https://guide.michelin.com/qa/en/article/michelin-guide-ceremony/michelin-guide-kyoto-osaka-2026-stars-reveal'],
      ['Nova York 2025', 'https://guide.michelin.com/ie/en/article/michelin-guide-ceremony/all-the-stars-in-the-michelin-guide-to-new-york-city-2025']
    ]
  },
  {
    id: '2027-01-15', formato: 'Um é inventado',
    pergunta: 'Três existem. Um a gente inventou. Qual?',
    opcoes: ['Restaurante 5 m debaixo do mar, com estrela Michelin · Noruega', 'Jantar numa mesa pendurada num guindaste a 50 m · Bélgica', 'Restaurante temporário onde garçons com demência às vezes erram o pedido · Tóquio', 'Bar onde a cerveja é paga com piada · Praga'],
    certa: 3,
    titulo: 'O bar de Praga é invenção nossa.',
    texto: 'Infelizmente, piada ainda não paga cerveja. **Em Tóquio, 37% dos pedidos vieram errados e 99% dos clientes saíram felizes.** Já o restaurante debaixo d’água tem estrela e tudo.',
    fontes: [
      ['Under', 'https://www.visitnorway.com/things-to-do/food-and-drink/restaurants/under-the-worlds-largest-underwater-restaurant/'],
      ['Dinner in the Sky', 'https://www.euronews.com/video/2020/09/22/the-world-is-at-your-feet-at-belgium-s-dinner-in-the-sky'],
      ['Restaurante dos Pedidos Errados', 'https://www.japan.go.jp/tomodachi/2019/winter2019/restaurant_of_mistaken_orders.html']
    ]
  },
  {
    id: '2027-01-22', formato: 'De onde é?',
    pergunta: 'Qual país mais exporta castanha-do-pará?',
    opcoes: ['Brasil', 'Bolívia', 'Peru'],
    certa: 1,
    titulo: 'A Bolívia.',
    texto: '**A Bolívia vende metade de toda a castanha-do-pará exportada no mundo**, umas seis vezes mais que o Brasil. E o Brasil ainda fica atrás do Peru. O nome é do Pará; o negócio, nem tanto.',
    fontes: [
      ["World's Top Exports (2025)", 'https://www.worldstopexports.com/top-brazil-nuts-exports-imports-by-country-plus-average-prices'],
      ['OEC (2023)', 'https://oec.world/profile/hs/freshdried-brazil-nuts']
    ]
  },
  {
    id: '2027-01-29', formato: 'Verdade ou lenda?',
    pergunta: '“A pimenta do Tabasco envelhece em barris de carvalho que já guardaram bourbon.”',
    opcoes: ['Verdade', 'Lenda'],
    certa: 0,
    titulo: 'Verdade. Até três anos.',
    texto: '**A pasta de pimenta descansa até três anos nesses barris** antes de virar molho. Ou seja: aquele vidrinho é mais velho que muita amizade.',
    fontes: [['Tabasco (site oficial)', 'https://www.tabasco.com/blog/about-our-barrels/']]
  },
  {
    id: '2027-02-05', formato: 'Quem ganha?',
    pergunta: 'Quem tem mais cafeína: a semente de guaraná ou o grão de café?',
    opcoes: ['Guaraná', 'Café', 'Empatam'],
    certa: 0,
    titulo: 'O guaraná, com folga.',
    texto: 'Segundo a Embrapa, a semente de guaraná tem de 3,5% a 4% de cafeína, **mais que o dobro do café.** Ou seja: o refrigerante da sua infância vem de um primo mais forte do seu cafezinho.',
    fontes: [['Embrapa · Brasil em 50 Alimentos', 'https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/1160571/1/Guarana-Brasil50Alimentos.pdf']]
  },
  {
    id: '2027-02-12', formato: 'De onde é?',
    pergunta: 'De que país veio a ideia de pôr salmão cru no sushi?',
    opcoes: ['Japão', 'Noruega', 'Estados Unidos', 'Chile'],
    certa: 1,
    titulo: 'Da Noruega.',
    texto: 'Até os anos 1980, japonês não comia salmão cru. **A Noruega tinha salmão sobrando e fez campanha no Japão** pra vender pra comer cru. Deu tão certo que hoje parece tradição milenar.',
    fontes: [
      ['The Fish Site', 'https://thefishsite.com/articles/raw-talent-how-the-advent-of-salmon-sushi-in-japan-created-a-global-megatrend'],
      ['Wikipedia', 'https://en.wikipedia.org/wiki/Bj%C3%B8rn_E._Olsen']
    ]
  },
  {
    id: '2027-02-19', formato: 'Quanto?',
    pergunta: 'Quanto do suco de laranja produzido no mundo vem do Brasil?',
    opcoes: ['Cerca de 1/4', 'Cerca de metade', 'Cerca de 70%'],
    certa: 2,
    titulo: 'Uns 70%.',
    texto: '**De cada 10 litros de suco de laranja feitos no mundo, uns 7 são brasileiros** (USDA, safra 2025/26). O suco do café da manhã do hotel em Lisboa provavelmente saiu de São Paulo.',
    fontes: [
      ['Citrus Industry (resumo do USDA)', 'https://citrusindustry.net/2026/02/25/world-orange-orange-juice-projections/'],
      ['USDA', 'https://www.fas.usda.gov/report-release-announcement/citrus-world-markets-and-trade-8']
    ]
  },
  {
    id: '2027-02-26', formato: 'Quanto custa?',
    pergunta: 'Quanto custa uma noite no quarto de hotel mais caro do mundo?',
    opcoes: ['US$ 11 mil', 'US$ 115 mil', 'US$ 1,1 milhão'],
    certa: 1,
    titulo: 'Uns US$ 115 mil. Por noite.',
    texto: 'É a cobertura do The Mark, em Nova York, **segundo o Guinness (2025)**: cinco quartos, seis banheiros e, pelo menos, café da manhã incluso.',
    fontes: [['Guinness', 'https://www.guinnessworldrecords.com/world-records/69311-most-expensive-hotel-room']]
  }
];

// Reserva: nenhuma por enquanto (a do hotel mais caro virou a de 26/02).
// A de Michelin de comida de rua saiu em 08/12: o Lucas não gostou.
