// AS FONTES DO APP DENTRO DO WIDGET (21/12/2026, pedido do Lucas).
//
// O widget roda numa EXTENSÃO do app, que é outro pacote: as fontes que o app
// carrega (Archivo, Cinzel) não existem lá, e o texto caía na fonte do iPhone.
// O `expo-widgets` não embute fonte sozinho, então este plugin faz, na hora de
// montar o projeto do iPhone:
//   1. copia os .ttf pra pasta da extensão (ios/ExpoWidgetsTarget/);
//   2. lista eles no Info.plist dela (UIAppFonts), que é o que faz o iPhone
//      registrar a fonte quando a extensão abre;
//   3. põe os arquivos na extensão dentro do projeto do Xcode (fase
//      "Resources"), senão eles não entram no pacote.
//
// No widget a fonte é chamada pelo nome INTERNO do arquivo (o "PostScript"),
// que é o nome que cada .ttf ganha aqui: `Archivo-Regular`, `Cinzel-Medium`...
// (WidgetSpotAI.js). Fonte que não for achada cai na do sistema: nada quebra.
//
// ORDEM NO app.json: este plugin vem ANTES do "expo-widgets". As etapas de
// montagem rodam de trás pra frente, então é assim que ele roda DEPOIS de a
// extensão existir. Na ordem errada ele para a build com o aviso abaixo.
//
// Uso: ["./plugins/fontes-do-widget", { "fontes": { "<nome interno>.ttf": "./caminho/do/arquivo.ttf" } }]

const fs = require('fs');
const path = require('path');

const ALVO = 'ExpoWidgetsTarget';
const FORA_DE_ORDEM =
  'fontes-do-widget: a extensão do widget ainda não existe. No app.json, este plugin tem que vir ANTES do "expo-widgets".';

const semAspas = (s) => String(s || '').replace(/^"|"$/g, '');

// Acrescenta UIAppFonts no Info.plist (texto) sem depender de biblioteca.
function comFontesNoPlist(xml, nomes) {
  const semAntigo = xml.replace(/\s*<key>UIAppFonts<\/key>\s*<array>[\s\S]*?<\/array>/, '');
  const bloco = '\t<key>UIAppFonts</key>\n\t<array>\n' + nomes.map((n) => '\t\t<string>' + n + '</string>\n').join('') + '\t</array>\n';
  const fim = semAntigo.lastIndexOf('</dict>');
  if (fim < 0) throw new Error('fontes-do-widget: Info.plist da extensão em formato inesperado.');
  return semAntigo.slice(0, fim) + bloco + semAntigo.slice(fim);
}

function withFontesDoWidget(config, opcoes) {
  // Pedido aqui dentro (e não no topo) pra o teste do Node ler este arquivo
  // sem as bibliotecas do app instaladas.
  const { withDangerousMod, withXcodeProject } = require('expo/config-plugins');
  const fontes = (opcoes && opcoes.fontes) || {};
  const nomes = Object.keys(fontes);
  for (const n of nomes) {
    if (!/^[A-Za-z0-9-]+\.(ttf|otf)$/.test(n)) throw new Error('fontes-do-widget: nome de fonte inválido: ' + n);
  }
  if (!nomes.length) return config;

  // 3. Os arquivos na extensão, dentro do projeto do Xcode.
  config = withXcodeProject(config, (c) => {
    const projeto = c.modResults;
    const alvos = projeto.pbxNativeTargetSection();
    const alvo = Object.keys(alvos).find((k) => !/_comment$/.test(k) && semAspas(alvos[k].name) === ALVO);
    if (!alvo) throw new Error(FORA_DE_ORDEM);
    // Montar o projeto duas vezes não duplica nada.
    const jaTem = (alvos[alvo].buildPhases || []).some((f) => f.comment === 'Resources');
    if (jaTem) return c;
    projeto.addBuildPhase(nomes, 'PBXResourcesBuildPhase', 'Resources', alvo);
    // E dentro da pasta da extensão: é por ela que o Xcode acha o arquivo.
    const grupo = projeto.findPBXGroupKey({ name: ALVO }) || projeto.findPBXGroupKey({ path: ALVO });
    if (!grupo) throw new Error(FORA_DE_ORDEM);
    const refs = projeto.pbxFileReferenceSection();
    for (const n of nomes) {
      const fileRef = Object.keys(refs).find((k) => !/_comment$/.test(k) && semAspas(refs[k].path) === n);
      if (!fileRef) throw new Error('fontes-do-widget: a fonte ' + n + ' não entrou no projeto.');
      // A biblioteca escreve 'undefined' nos campos que não conhece; fonte é
      // arquivo comum, que o Xcode só copia.
      delete refs[fileRef].fileEncoding;
      delete refs[fileRef].explicitFileType;
      refs[fileRef].lastKnownFileType = 'file';
      projeto.addToPbxGroup({ fileRef, basename: n }, grupo);
    }
    return c;
  });

  // 1 e 2. Os arquivos na pasta e a lista no Info.plist da extensão.
  config = withDangerousMod(config, [
    'ios',
    (c) => {
      const pasta = path.join(c.modRequest.platformProjectRoot, ALVO);
      const plist = path.join(pasta, 'Info.plist');
      if (!fs.existsSync(plist)) throw new Error(FORA_DE_ORDEM);
      for (const n of nomes) {
        const origem = path.resolve(c.modRequest.projectRoot, fontes[n]);
        if (!fs.existsSync(origem)) throw new Error('fontes-do-widget: não achei ' + fontes[n]);
        fs.copyFileSync(origem, path.join(pasta, n));
      }
      fs.writeFileSync(plist, comFontesNoPlist(fs.readFileSync(plist, 'utf8'), nomes));
      return c;
    },
  ]);

  return config;
}

module.exports = withFontesDoWidget;
module.exports.comFontesNoPlist = comFontesNoPlist;
