// AS FONTES E OS ÍCONES DO APP DENTRO DO WIDGET (21/12/2026, pedido do Lucas).
//
// O widget roda numa EXTENSÃO do app, que é outro pacote: o que o app carrega
// (Archivo, Cinzel, os ícones em SVG) não existe lá. O `expo-widgets` não
// embute nada disso sozinho, então este plugin faz, na hora de montar o
// projeto do iPhone:
//   1. copia os .ttf pra pasta da extensão (ios/ExpoWidgetsTarget/) e lista
//      eles no Info.plist dela (UIAppFonts), que é o que faz o iPhone
//      registrar a fonte quando a extensão abre;
//   2. monta o catálogo de imagens da extensão (Assets.xcassets) com os PNG de
//      uma pasta: `<nome>@2x.png` + `<nome>@3x.png` viram a imagem `<nome>`;
//   3. põe fontes e catálogo na extensão dentro do projeto do Xcode (fase
//      "Resources"), senão eles não entram no pacote.
//
// No widget a fonte é chamada pelo nome INTERNO do arquivo (o "PostScript"),
// que é o nome que cada .ttf ganha aqui (`Archivo-Regular`, `Cinzel-Medium`...),
// e a imagem pelo nome do arquivo (`spot-pin`). Fonte que o iPhone não achar
// cai na do sistema; imagem que não achar fica em branco. Nada quebra.
// Os PNG dos ícones saem de `node ferramentas/icones-do-widget.mjs`.
//
// ORDEM NO app.json: este plugin vem ANTES do "expo-widgets". As etapas de
// montagem rodam de trás pra frente, então é assim que ele roda DEPOIS de a
// extensão existir. Na ordem errada ele para a build com o aviso abaixo.
//
// Uso: ["./plugins/recursos-do-widget.cjs", {
//   "fontes": { "<nome interno>.ttf": "./caminho/do/arquivo.ttf" },
//   "imagens": "./pasta/dos/png"
// }]

const fs = require('fs');
const path = require('path');

const ALVO = 'ExpoWidgetsTarget';
const CATALOGO = 'Assets.xcassets';
const FORA_DE_ORDEM =
  'recursos-do-widget: a extensão do widget ainda não existe. No app.json, este plugin tem que vir ANTES do "expo-widgets".';

const semAspas = (s) => String(s || '').replace(/^"|"$/g, '');

// Acrescenta UIAppFonts no Info.plist (texto) sem depender de biblioteca.
function comFontesNoPlist(xml, nomes) {
  const semAntigo = xml.replace(/\s*<key>UIAppFonts<\/key>\s*<array>[\s\S]*?<\/array>/, '');
  const bloco = '\t<key>UIAppFonts</key>\n\t<array>\n' + nomes.map((n) => '\t\t<string>' + n + '</string>\n').join('') + '\t</array>\n';
  const fim = semAntigo.lastIndexOf('</dict>');
  if (fim < 0) throw new Error('recursos-do-widget: Info.plist da extensão em formato inesperado.');
  return semAntigo.slice(0, fim) + bloco + semAntigo.slice(fim);
}

// Dos arquivos de uma pasta, as imagens completas: { nome: ['nome@2x.png', 'nome@3x.png'] }.
// Imagem sem um dos dois tamanhos é erro: sairia borrada num dos iPhones.
function imagensDaPasta(arquivos) {
  const por = {};
  for (const a of arquivos) {
    const m = String(a).match(/^([A-Za-z0-9-]+)@([23])x\.png$/);
    if (m) (por[m[1]] = por[m[1]] || {})[m[2]] = a;
  }
  const completas = {};
  for (const nome of Object.keys(por).sort()) {
    if (!por[nome][2] || !por[nome][3]) throw new Error('recursos-do-widget: a imagem ' + nome + ' precisa dos dois tamanhos (@2x e @3x).');
    completas[nome] = [por[nome][2], por[nome][3]];
  }
  return completas;
}

// O Contents.json de uma imagem do catálogo.
function fichaDaImagem(arquivos) {
  return JSON.stringify({
    images: [
      { idiom: 'universal', scale: '1x' },
      { idiom: 'universal', scale: '2x', filename: arquivos[0] },
      { idiom: 'universal', scale: '3x', filename: arquivos[1] },
    ],
    info: { author: 'xcode', version: 1 },
  }, null, 2) + '\n';
}

function withRecursosDoWidget(config, opcoes) {
  // Pedido aqui dentro (e não no topo) pra o teste do Node ler este arquivo
  // sem as bibliotecas do app instaladas.
  const { withDangerousMod, withXcodeProject } = require('expo/config-plugins');

  const fontes = (opcoes && opcoes.fontes) || {};
  const nomes = Object.keys(fontes);
  for (const n of nomes) {
    if (!/^[A-Za-z0-9-]+\.(ttf|otf)$/.test(n)) throw new Error('recursos-do-widget: nome de fonte inválido: ' + n);
  }
  const pastaDasImagens = (opcoes && opcoes.imagens) || '';
  const recursos = nomes.concat(pastaDasImagens ? [CATALOGO] : []);
  if (!recursos.length) return config;

  // 3. Fontes e catálogo na extensão, dentro do projeto do Xcode.
  config = withXcodeProject(config, (c) => {
    const projeto = c.modResults;
    const alvos = projeto.pbxNativeTargetSection();
    const alvo = Object.keys(alvos).find((k) => !/_comment$/.test(k) && semAspas(alvos[k].name) === ALVO);
    if (!alvo) throw new Error(FORA_DE_ORDEM);
    // Montar o projeto duas vezes não duplica nada.
    const jaTem = (alvos[alvo].buildPhases || []).some((f) => f.comment === 'Resources');
    if (jaTem) return c;
    projeto.addBuildPhase(recursos, 'PBXResourcesBuildPhase', 'Resources', alvo);
    // E dentro da pasta da extensão: é por ela que o Xcode acha o arquivo.
    const grupo = projeto.findPBXGroupKey({ name: ALVO }) || projeto.findPBXGroupKey({ path: ALVO });
    if (!grupo) throw new Error(FORA_DE_ORDEM);
    const refs = projeto.pbxFileReferenceSection();
    for (const n of recursos) {
      const fileRef = Object.keys(refs).find((k) => !/_comment$/.test(k) && semAspas(refs[k].path) === n);
      if (!fileRef) throw new Error('recursos-do-widget: ' + n + ' não entrou no projeto.');
      // A biblioteca escreve 'undefined' nos campos que não conhece. Fonte é
      // arquivo comum, que o Xcode só copia; o catálogo ele compila.
      delete refs[fileRef].fileEncoding;
      delete refs[fileRef].explicitFileType;
      refs[fileRef].lastKnownFileType = n === CATALOGO ? 'folder.assetcatalog' : 'file';
      projeto.addToPbxGroup({ fileRef, basename: n }, grupo);
    }
    return c;
  });

  // 1 e 2. Os arquivos na pasta da extensão e a lista de fontes no Info.plist.
  config = withDangerousMod(config, [
    'ios',
    (c) => {
      const pasta = path.join(c.modRequest.platformProjectRoot, ALVO);
      const plist = path.join(pasta, 'Info.plist');
      if (!fs.existsSync(plist)) throw new Error(FORA_DE_ORDEM);
      for (const n of nomes) {
        const origem = path.resolve(c.modRequest.projectRoot, fontes[n]);
        if (!fs.existsSync(origem)) throw new Error('recursos-do-widget: não achei ' + fontes[n]);
        fs.copyFileSync(origem, path.join(pasta, n));
      }
      if (nomes.length) fs.writeFileSync(plist, comFontesNoPlist(fs.readFileSync(plist, 'utf8'), nomes));
      if (pastaDasImagens) {
        const origem = path.resolve(c.modRequest.projectRoot, pastaDasImagens);
        if (!fs.existsSync(origem)) throw new Error('recursos-do-widget: não achei a pasta ' + pastaDasImagens);
        const imagens = imagensDaPasta(fs.readdirSync(origem));
        const catalogo = path.join(pasta, CATALOGO);
        fs.rmSync(catalogo, { recursive: true, force: true });
        fs.mkdirSync(catalogo, { recursive: true });
        fs.writeFileSync(path.join(catalogo, 'Contents.json'), JSON.stringify({ info: { author: 'xcode', version: 1 } }, null, 2) + '\n');
        for (const [nome, arquivos] of Object.entries(imagens)) {
          const conjunto = path.join(catalogo, nome + '.imageset');
          fs.mkdirSync(conjunto);
          for (const a of arquivos) fs.copyFileSync(path.join(origem, a), path.join(conjunto, a));
          fs.writeFileSync(path.join(conjunto, 'Contents.json'), fichaDaImagem(arquivos));
        }
      }
      return c;
    },
  ]);

  return config;
}

module.exports = withRecursosDoWidget;
module.exports.comFontesNoPlist = comFontesNoPlist;
module.exports.imagensDaPasta = imagensDaPasta;
