// Gera os contornos do mundo JA PROJETADOS, pra o app nao precisar carregar
// biblioteca de mapa nem baixar geometria em tempo de execucao.
//
// Rodar de novo so se a projecao, o tamanho ou a fonte mudarem:
//   node gerar-mundo.mjs                 (baixa da CDN)
//   node gerar-mundo.mjs countries-50m.json   (arquivo ja baixado: o fetch do
//                                        Node falha por TLS na rede do trabalho; curl passa)
import fs from 'fs';
import {geoNaturalEarth1, geoPath, geoCentroid} from 'd3-geo';
import {feature} from 'topojson-client';
import {presimplify, simplify, quantile} from 'topojson-simplify';

// 17/12 (o Lucas aprovou o "contorno 50m" da prancha): 50m em vez de 110m.
// Quatro vezes mais detalhe (costa, ilhas, fronteira) e 241 paises em vez de
// 177: Malta, Singapura, Andorra... passam a existir no mapa e podem acender.
const FONTE='https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json';

const local=process.argv[2];
const bruto=local?JSON.parse(fs.readFileSync(local,'utf8')):await fetch(FONTE).then(r=>r.json());
// O 50m cru da 1 MB de contorno: pesado pra abrir e desenhar no iPhone. A
// simplificacao e TOPOLOGICA (a fronteira de dois paises e um traco so, tirado
// dos dois de uma vez), entao nao abre fresta nem sobrepoe vizinho. Fica o
// quantil RETENCAO dos pontos que mais pesam no desenho.
const RETENCAO=Number(process.env.RETENCAO||0.2);
const pre=presimplify(bruto);
const topo=simplify(pre,quantile(pre,RETENCAO));
const mundo=feature(topo,topo.objects.countries);
// Pais minusculo (Mônaco, ilha) pode sumir inteiro na simplificacao: esse
// fica com o contorno cru, que de tao pequeno nao pesa.
const cru=feature(bruto,bruto.objects.countries);

// Mesma projecao e mesmo enquadramento do site (MAP_W/MAP_H = 800x420, com
// 6px de margem), pra os dois desenharem o mesmo mapa.
const W=800,H=420;
const proj=geoNaturalEarth1().fitExtent([[6,6],[W-6,H-6]],mundo);
const caminho=geoPath(proj);

// Uma casa decimal: em 800px de largura, o erro maximo e de um decimo de
// pixel (no zoom maximo do app, 6x, ainda menos de um ponto de tela). Depois
// de arredondar, ponto repetido em seguida sai: no 50m isso e boa parte do
// arquivo e nao muda o desenho.
const arredonda=d=>d.split('M').filter(Boolean).map(anel=>{
  const fecha=/Z\s*$/.test(anel);
  const pts=anel.replace(/Z/g,'').split('L').map(s=>s.split(',').map(n=>String(Math.round(parseFloat(n)*10)/10)));
  const fora=[];
  for(const p of pts){
    const u=fora[fora.length-1];
    if(!u||u[0]!==p[0]||u[1]!==p[1])fora.push(p);
  }
  if(fora.length<3)return '';
  return 'M'+fora.map(p=>p.join(',')).join('L')+(fecha?'Z':'');
}).join('');

const paises=[];
// O site manda o pais visitado pelo campo `geo` da lista COUNTRIES (index.html).
// Os territorios pequenos que o 50m traz e o 110m nao tinha vem com nome
// abreviado da Natural Earth; aqui viram o nome que o site usa, senao nao
// acendem nem abrem ao toque. O resto ja casa (o site segue a Natural Earth).
const NOME_DO_SITE={
  'Micronesia':'Micronesia, Federated States of','Marshall Is.':'Marshall Islands',
  'N. Mariana Is.':'Northern Mariana Islands','U.S. Virgin Is.':'Virgin Islands, U.S.',
  'British Virgin Is.':'Virgin Islands, British','Saint Helena':'Saint Helena, Ascension and Tristan da Cunha',
  'Pitcairn Is.':'Pitcairn','Cayman Is.':'Cayman Islands','Turks and Caicos Is.':'Turks and Caicos Islands',
  'St. Vin. and Gren.':'Saint Vincent and the Grenadines','St. Kitts and Nevis':'Saint Kitts and Nevis',
  'Cook Is.':'Cook Islands','St. Pierre and Miquelon':'Saint Pierre and Miquelon',
  'Wallis and Futuna Is.':'Wallis and Futuna','St-Martin':'Saint Martin (French part)',
  'St-Barthélemy':'Saint Barthélemy','Fr. Polynesia':'French Polynesia','Åland':'Åland Islands',
  'Faeroe Is.':'Faroe Islands','Antigua and Barb.':'Antigua and Barbuda','Sint Maarten':'Sint Maarten (Dutch part)',
};

// A Natural Earth desenha territorio ultramarino DENTRO do pais-sede (a
// Guiana Francesa e um pedaco da "France"): quem foi a Paris via a Guiana
// acender e, ao tocar nela, abria a Franca. O site trata esses lugares como
// pais proprio (lista COUNTRIES), entao cada pedaco cujo centro cai na caixa
// do territorio sai do sede e vira o territorio. Caixa = [oeste,sul,leste,norte].
const TERRITORIOS={
  'France':[['French Guiana',[-55,1.5,-51,6.5]],['Guadeloupe',[-62,15.7,-60.8,16.7]],
    ['Martinique',[-61.4,14.2,-60.7,15]],['Réunion',[55,-21.6,56,-20.7]],['Mayotte',[44.8,-13.2,45.5,-12.4]]],
  'Netherlands':[['Bonaire, Sint Eustatius and Saba',[-69,11.5,-62.5,18]]],
  'Norway':[['Svalbard and Jan Mayen',[-10,70.5,36,82]]],
  'New Zealand':[['Tokelau',[-173,-10,-171,-8]]],
};
const naCaixa=([lon,lat],[o,s,l,n])=>lon>=o&&lon<=l&&lat>=s&&lat<=n;
// Devolve [{n, f}]: o sede sem os territorios e um feature por territorio.
function separar(f){
  const lista=TERRITORIOS[f.properties.name];
  if(!lista||f.geometry?.type!=='MultiPolygon')return [{n:f.properties.name,f}];
  const grupos=new Map([[f.properties.name,[]]]);
  for(const poli of f.geometry.coordinates){
    const c=geoCentroid({type:'Polygon',coordinates:poli});
    const t=lista.find(([,caixa])=>naCaixa(c,caixa));
    const n=t?t[0]:f.properties.name;
    if(!grupos.has(n))grupos.set(n,[]);
    grupos.get(n).push(poli);
  }
  return [...grupos].filter(([,p])=>p.length).map(([n,p])=>({n,f:{type:'Feature',properties:{name:n},geometry:{type:'MultiPolygon',coordinates:p}}}));
}

mundo.features.forEach((f,i)=>{
  const crus=separar(cru.features[i]);
  for(const {n,f:parte} of separar(f)){
    let r=arredonda(caminho(parte)||'');
    if(!r){const c=crus.find(x=>x.n===n);if(c)r=arredonda(caminho(c.f)||'');}
    if(r)paises.push({n:NOME_DO_SITE[n]||n,d:r});
  }
});
// Territorio que sumiu inteiro na simplificacao (Tokelau, Saba...) volta cru.
cru.features.forEach(f=>{
  for(const {n,f:parte} of separar(f)){
    if(paises.some(p=>p.n===(NOME_DO_SITE[n]||n)))continue;
    const r=arredonda(caminho(parte)||'');
    if(r)paises.push({n:NOME_DO_SITE[n]||n,d:r});
  }
});

// A projecao vai junto: rotulos.js poe o nome das cidades com a MESMA conta.
const escala=proj.scale(), [cx,cy]=proj.translate();

const saida='// GERADO POR gerar-mundo.mjs — nao editar a mao.\n'+
  '// Contornos do mundo ja projetados (Natural Earth 50m, '+W+'x'+H+'), pra o app\n'+
  '// nao carregar biblioteca de mapa nem baixar geometria. Funciona offline.\n'+
  'export const LARGURA='+W+';\n'+
  'export const ALTURA='+H+';\n'+
  'export const PROJECAO={escala:'+escala+',cx:'+cx+',cy:'+cy+'};\n'+
  'export const PAISES='+JSON.stringify(paises)+';\n';
fs.writeFileSync('mundo.js',saida);
console.log('paises:',paises.length,'| arquivo:',(saida.length/1024).toFixed(0)+' KB','| escala',escala,'centro',cx,cy);
