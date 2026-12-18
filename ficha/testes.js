// Testes da lógica da Ficha (node ficha/testes.js). Não abrem a tela.
const assert = require('assert');
const L = require('../js/logica.js');
const R = require('./regras.js');
let passaram = 0, falharam = 0;
function teste(nome, fn) {
  try { fn(); passaram++; } catch (e) { falharam++; console.log('FALHOU:', nome, '\n ', e.message); }
}

teste('modificador e proficiência', () => {
  assert.deepStrictEqual([1, 8, 9, 10, 11, 16, 20, 30].map(R.modificador), [-5, -1, -1, 0, 0, 3, 5, 10]);
  assert.deepStrictEqual([1, 4, 5, 8, 9, 13, 17, 20].map(R.proficiencia), [2, 2, 3, 3, 4, 5, 6, 6]);
  assert.strictEqual(R.comSinal(3), '+3');
  assert.strictEqual(R.comSinal(0), '+0');
  assert.strictEqual(R.comSinal(-1), '-1');
});

const pandora = R.exemploPandora();
teste('Pandora bate com a ficha das fotos', () => {
  assert.strictEqual(R.iniciativa(pandora), 3);
  assert.strictEqual(R.profDe(pandora), 2);
  assert.deepStrictEqual(R.ATRIBUTOS.map(a => R.salvaguarda(pandora, a.id)), [5, 3, 2, 5, 3, -1]);
  assert.strictEqual(R.pericia(pandora, 'arcanismo'), 7);       // especialista
  assert.strictEqual(R.pericia(pandora, 'historia'), 5);
  assert.strictEqual(R.pericia(pandora, 'percepcao'), 3);
  assert.strictEqual(R.pericia(pandora, 'intuicao'), 1);
  assert.strictEqual(R.pericia(pandora, 'atletismo'), 5);
  assert.strictEqual(R.ataqueMagia(pandora), 5);
  assert.strictEqual(R.cdMagia(pandora), 13);
  const armas = pandora.ataques.map(a => `${R.comSinal(R.bonusAtaque(pandora, a))} ${R.exprDano(pandora, a)}`);
  assert.deepStrictEqual(armas, ['+7 1d8+5', '+5 1d4+3', '+5 1d6+3', '+5 1d4+3', '+6 1d12+1d4+4']);
});

teste('as expressões geradas rolam no parser do Rolador', () => {
  for (const a of pandora.ataques) L.validar(`Ataque: 1d20${R.comSinal(R.bonusAtaque(pandora, a))}; Dano: ${R.exprDano(pandora, a)}`);
  for (const m of pandora.magias) { const e = R.exprMagia(pandora, m); if (e) L.validar(e); }
  assert.strictEqual(R.exprMagia(pandora, pandora.magias.find(m => m.nome.startsWith('Raio'))), 'Ataque: 1d20+5; Dano: 1d8');
  assert.strictEqual(R.exprMagia(pandora, pandora.magias.find(m => m.nome.startsWith('Mísseis'))), '3×(1d4+1)');
});

teste('Pandora nível 3: Adivinho, Presságios, talentos e espaços', () => {
  assert.strictEqual(pandora.nivel, 3);
  assert.strictEqual(pandora.classes[0].subclasse, 'Adivinho');
  assert.deepStrictEqual(pandora.espacos, { 1: { max: 4, usados: 0 }, 2: { max: 2, usados: 0 } });
  assert.strictEqual(pandora.moedas.po, 9);
  assert.strictEqual(pandora.magias.filter(m => m.nivel === 2).length, 2);
});

teste('dano sem dados e sem modificador', () => {
  const a = R.limparAtaque({ atributo: '', dano: '', bonusDano: 2 });
  assert.strictEqual(R.exprDano(pandora, a), '2');
  assert.strictEqual(R.exprDano(pandora, R.limparAtaque({ atributo: 'des', dano: '1d6', somarMod: false })), '1d6');
});

teste('dano gasta PV temporários primeiro; cura para no máximo', () => {
  const x = { ...pandora, pv: 15, pvTemp: 5 };
  assert.deepStrictEqual(R.sofrerDano(x, 3), { pvTemp: 2, pv: 15 });
  assert.deepStrictEqual(R.sofrerDano(x, 8), { pvTemp: 0, pv: 12 });
  assert.deepStrictEqual(R.sofrerDano(x, 99), { pvTemp: 0, pv: 0 });
  assert.strictEqual(R.curar(x, 100), 20);
});

teste('descanso longo e subir de nível', () => {
  const x = R.limparPersonagem({ ...pandora, pv: 3, pvTemp: 4, classes: [{ ...pandora.classes[0], gastos: 2 }], espacos: { 1: { max: 3, usados: 3 }, 2: { max: 2, usados: 1 } } });
  const d = R.descansoLongo(x);
  assert.strictEqual(d.pv, 20); assert.strictEqual(d.pvTemp, 0); assert.strictEqual(d.classes[0].gastos, 0);
  assert.deepStrictEqual(d.espacos, { 1: { max: 3, usados: 0 }, 2: { max: 2, usados: 0 } });
  assert.strictEqual(x.espacos[1].usados, 3);                   // não mexe no original
  assert.strictEqual(R.ganhoDeNivel(pandora), 6);               // média do d6 (4) + CON 2
  assert.strictEqual(R.ganhoDeNivel(pandora, 1), 3);
  assert.strictEqual(R.ganhoDeNivel(R.limparPersonagem({ atributos: { con: 1 } }), 1), 1);  // nunca menos de 1
});

teste('limparPersonagem conserta dados estragados', () => {
  const x = R.limparPersonagem({ nivel: 99, pvMax: -5, pv: 'abc', atributos: { for: 50, des: 'x' }, pericias: { arcanismo: 7, nada: 1 },
    espacos: { 1: { max: 2, usados: 9 }, 10: { max: 3 } }, ataques: 'não', magias: [null, { nome: 'Luz', nivel: 12 }], dadoVida: 7 });
  assert.strictEqual(x.classes[0].dadoVida, 8);
  assert.strictEqual(x.nivel, 20);
  assert.strictEqual(x.pvMax, 1);
  assert.strictEqual(x.pv, 1);
  assert.strictEqual(x.atributos.for, 30);
  assert.strictEqual(x.atributos.des, 10);
  assert.deepStrictEqual(x.pericias, { arcanismo: 2 });
  assert.deepStrictEqual(x.espacos, { 1: { max: 2, usados: 2 } });
  assert.deepStrictEqual(x.ataques, []);
  assert.strictEqual(x.magias.length, 2);
  assert.strictEqual(x.magias[1].nivel, 9);
  assert.deepStrictEqual(R.limparPersonagem(x), x);             // limpar de novo não muda nada
});

teste('importar: um personagem, lista ou backup', () => {
  assert.strictEqual(R.lerImportacao(pandora).length, 1);
  assert.strictEqual(R.lerImportacao([pandora, pandora]).length, 2);
  assert.strictEqual(R.lerImportacao({ app: 'ficha-de-personagem', personagens: [pandora] })[0].nome, 'Pandora');
  assert.throws(() => R.lerImportacao({ qualquer: 1 }), /não é uma ficha/);
  assert.throws(() => R.lerImportacao({ personagens: [] }), /nenhuma ficha/);
});

teste('fichas antigas viram a lista de classes', () => {
  const velha = R.limparPersonagem({ nome: 'X', classe: 'Clériga', nivel: 5, dadoVida: 8, dadosVidaGastos: 2 });
  assert.deepStrictEqual(velha.classes, [{ id: 'clerigo', nome: 'Clériga', nivel: 5, dadoVida: 8, subclasse: '', gastos: 2 }]);
  assert.strictEqual(velha.nivel, 5);
  assert.deepStrictEqual(['Bardo', 'Barbarian', 'Feiticeira', 'Wizard', 'Monja', 'Xamã'].map(R.acharClasse), ['bardo', 'barbaro', 'feiticeiro', 'mago', 'monge', '']);
  const multi = R.limparPersonagem({ classes: [{ id: 'mago', nivel: 15, dadoVida: 6 }, { id: 'guerreiro', nivel: 9, dadoVida: 10, gastos: 1 }] });
  assert.strictEqual(multi.nivel, 20);                           // total cortado em 20
  assert.strictEqual(R.textoDadosDeVida(multi), '4d10+15d6');
  assert.strictEqual(R.dadosDeVidaRestantes(multi), 19);
  assert.strictEqual(R.classeENivelDe(multi), 'Classe 15 / Classe 5');
});

teste('espaços de magia por classe (completo, meio, pacto e multiclasse)', () => {
  const dados = { classes: [
    { id: 'mago', conjuracao: { tipo: 'completa' } }, { id: 'paladino', conjuracao: { tipo: 'meia' } },
    { id: 'bruxo', conjuracao: { tipo: 'pacto', espacosPacto: [1, 2, 2, 2, 2], nivelPacto: [1, 1, 2, 2, 3] } }, { id: 'guerreiro', conjuracao: null },
  ] };
  assert.deepStrictEqual(R.espacosDasClasses([{ id: 'mago', nivel: 3 }], dados), { 1: 4, 2: 2 });
  assert.deepStrictEqual(R.espacosDasClasses([{ id: 'paladino', nivel: 1 }], dados), { 1: 2 });
  assert.deepStrictEqual(R.espacosDasClasses([{ id: 'paladino', nivel: 5 }], dados), { 1: 4, 2: 2 });
  assert.deepStrictEqual(R.espacosDasClasses([{ id: 'mago', nivel: 3 }, { id: 'paladino', nivel: 3 }], dados), { 1: 4, 2: 3, 3: 2 });  // conjurador 3 + 2 = 5
  assert.deepStrictEqual(R.espacosDasClasses([{ id: 'bruxo', nivel: 5 }], dados), { 3: 2 });
  assert.strictEqual(R.espacosDasClasses([{ id: 'guerreiro', nivel: 5 }], dados), null);
  // Cavaleiro Arcano (subclasse do Guerreiro): um terço, pela tabela da subclasse
  const D5 = require('./dados5e.js');
  const ca = (n) => R.espacosDasClasses([{ id: 'guerreiro', nivel: n, subclasse: 'Cavaleiro Arcano' }], D5);
  assert.deepStrictEqual([ca(3), ca(4), ca(7), ca(13), ca(19)], [{ 1: 2 }, { 1: 3 }, { 1: 4, 2: 2 }, { 1: 4, 2: 3, 3: 2 }, { 1: 4, 2: 3, 3: 3, 4: 1 }]);
  assert.strictEqual(R.espacosDasClasses([{ id: 'guerreiro', nivel: 5, subclasse: 'Campeão' }], D5), null);
  // Contadores automáticos do Guerreiro e das subclasses
  const cont = (n, sub) => Object.fromEntries(R.contadoresDasClasses([{ id: 'guerreiro', nivel: n, subclasse: sub }], D5).map(k => [k.nome, `${k.max}${k.dado ? 'd' + k.dado : ''}`]));
  assert.deepStrictEqual(cont(1, ''), { 'Retomar o Fôlego': '2' });
  assert.deepStrictEqual(cont(7, 'Mestre de Batalha'), { 'Retomar o Fôlego': '3', 'Surto de Ação': '1', 'Dados de Superioridade': '5d8' });
  assert.deepStrictEqual(cont(18, 'Mestre de Batalha'), { 'Retomar o Fôlego': '4', 'Surto de Ação': '2', 'Indomável': '3', 'Dados de Superioridade': '6d12' });
  assert.strictEqual(cont(11, 'Guerreiro Psiônico')['Dados de Energia Psiônica'], '8d10');
  const sinc = R.sincronizarContadores([{ ...R.limparRecurso({ nome: 'Surto de Ação', max: 1 }), usados: 1 }], R.contadoresDasClasses([{ id: 'guerreiro', nivel: 17, subclasse: 'Campeão' }], D5));
  assert.deepStrictEqual(sinc.map(r => `${r.nome} ${r.usados}/${r.max} ${r.reset}`), ['Surto de Ação 1/2 longo', 'Retomar o Fôlego 0/4 longo', 'Indomável 0/3 longo']);
  assert.deepStrictEqual(D5.classes.find(c => c.id === 'guerreiro').subclasses.map(s => s.nome), ['Campeão', 'Mestre de Batalha', 'Cavaleiro Arcano', 'Guerreiro Psiônico']);
  assert.deepStrictEqual(R.aplicarEspacos({ 1: { max: 3, usados: 3 } }, { 1: 4, 2: 2 }), { 1: { max: 4, usados: 3 }, 2: { max: 2, usados: 0 } });
});

teste('aumento de atributo e truques', () => {
  const a = { for: 8, des: 16, con: 14, int: 19, sab: 12, car: 8 };
  assert.deepStrictEqual(R.aplicarAumento(a, ['des']).des, 18);
  const dois = R.aplicarAumento(a, ['int', 'sab']);
  assert.deepStrictEqual([dois.int, dois.sab], [20, 13]);
  assert.strictEqual(R.aplicarAumento(a, ['int']).int, 20);       // não passa de 20
  assert.deepStrictEqual([1, 4, 5, 10, 11, 17].map(R.escalaTruque), [1, 1, 2, 2, 3, 4]);
  assert.strictEqual(R.escalarDados('Dano: 1d10; Fogo: 2d6+1', 3), 'Dano: 3d10; Fogo: 6d6+1');
  const raio = R.limparMagia({ nome: 'Raio de Fogo', nivel: 0, ataque: true, escala: true, rolagem: '1d10' });
  assert.strictEqual(R.exprMagia(R.limparPersonagem({ ...pandora, classes: [{ id: 'mago', nivel: 5, dadoVida: 6 }] }), raio), 'Ataque: 1d20+6; Dano: 2d10');
  const cura = R.limparMagia({ nome: 'Curar Ferimentos', nivel: 1, somarMod: true, rolagem: 'Cura: 2d8' });
  assert.strictEqual(R.exprMagia(pandora, cura), 'Cura: 2d8+3');
  const dc = { niveis: [{ nivel: 4, caracteristicas: [{ nome: 'Aumento no Valor de Atributo' }] }, { nivel: 5, caracteristicas: [{ nome: 'Outra' }] }] };
  assert.deepStrictEqual([R.ganhaAumento(dc, 4), R.ganhaAumento(dc, 5), R.ganhaAumento(null, 4)], [true, false, false]);
});

teste('CA, deslocamento, iniciativa, salvaguardas e perícias com bônus', () => {
  assert.strictEqual(R.classeArmaduraDe(pandora), 17);                 // ficha antiga: CA 17 vira Nenhuma + 4
  assert.deepStrictEqual(pandora.armadura, { base: 10, escudo: 0, tipo: 'nenhuma', extra: '', mod: 4, nome: '' });
  const couro = R.limparPersonagem({ ...pandora, armadura: { base: 12, tipo: 'leve', escudo: 2 } });
  assert.strictEqual(R.classeArmaduraDe(couro), 17);                   // 12 + 2 + Des 3
  const media = R.limparPersonagem({ ...pandora, armadura: { base: 14, tipo: 'media' } });
  assert.strictEqual(R.classeArmaduraDe(media), 16);                   // Des conta até 2
  const placas = R.limparPersonagem({ ...pandora, armadura: { base: 18, tipo: 'pesada', extra: 'sab' } });
  assert.strictEqual(R.classeArmaduraDe(placas), 19);                  // sem Des, + Sab 1
  assert.deepStrictEqual(['9 m', '30', '30 pés', '4,5', 'x'].map(R.lerMetros), [9, 9, 9, 4.5, null]);
  assert.strictEqual(R.deslocamentoDe(pandora), 9);
  assert.strictEqual(R.metros(4.5), '4,5');
  const ini = R.limparPersonagem({ ...pandora, iniciativaProf: 0.5, iniciativaAtributo: 'sab', iniciativaBonus: 1 });
  assert.strictEqual(R.iniciativa(ini), 3 + 1 + 1 + 1);
  const sv = R.limparPersonagem({ ...pandora, salvaguardasBonus: { des: 2 }, salvaguardaExtra: 'car', periciasBonus: { furtividade: 1 } });
  assert.strictEqual(R.salvaguarda(sv, 'des'), 3 + 2 + 1);             // Carisma -1 conta como +1 (mínimo 1)
  assert.strictEqual(R.pericia(sv, 'furtividade'), 4);
});

teste('recursos de classe e espaços por tipo', () => {
  assert.deepStrictEqual(pandora.recursos, [{ nome: 'Sorte', texto: 'Sorte', max: 2, dado: 20, gastavel: true, reset: 'longo', recCurto: 0, recLongo: 0, usados: 0 }]);
  assert.strictEqual(R.textoRecurso({ ...pandora.recursos[0], usados: 1 }), '1d20');
  const rs = [R.limparRecurso({ nome: 'A', max: 3, usados: 3, reset: 'curto' }), R.limparRecurso({ nome: 'B', max: 4, usados: 4, reset: 'longo', recCurto: 1 }),
    R.limparRecurso({ nome: 'C', max: 2, usados: 2, reset: 'nunca', recLongo: 1 })];
  assert.deepStrictEqual(R.descansarRecursos(rs, false).map(r => r.usados), [0, 3, 2]);
  assert.deepStrictEqual(R.descansarRecursos(rs, true).map(r => r.usados), [0, 0, 1]);
  const conj = (t, n) => R.espacosPorTipo(R.limparPersonagem({ ...pandora, conjuracao: { atributo: 'int', nivel: n, espacosTipo: t } }), null);
  assert.deepStrictEqual(conj('completo', 3), { 1: 4, 2: 2 });
  assert.deepStrictEqual(conj('meio', 5), { 1: 4, 2: 2 });
  assert.deepStrictEqual(conj('terco', 7), { 1: 4, 2: 2 });
  assert.strictEqual(conj('manual', 5), null);
  const bonus = R.limparPersonagem({ ...pandora, conjuracao: { atributo: 'int', nivel: 2, bonusAtaque: 1, bonusCD: 2 } });
  assert.deepStrictEqual([R.ataqueMagia(bonus), R.cdMagia(bonus)], [6, 15]);
});

teste('equipamento por categoria', () => {
  assert.strictEqual(pandora.equipamentos.filter(i => i.categoria === 'pocoes').length, 14);   // poções da Pandora, por lugar
  assert.deepStrictEqual([...new Set(pandora.equipamentos.filter(i => i.categoria === 'pocoes').map(i => i.local))], ['Cinto de poções', 'Mochila de Carga', 'Garrafões (20 L)']);
  // Ampolas de 120 ml (como a Poção de Cura): garrafão de 20 L = 166, frasco de 500 ml = 4
  assert.deepStrictEqual([R.AMPOLAS_GARRAFAO, R.AMPOLAS_FRASCO], [166, 4]);
  assert.strictEqual(pandora.equipamentos.filter(i => i.nome === 'Gosma de Mana').reduce((s, i) => s + i.qtd, 0), 3 * 166 + 8);
  assert.ok(!pandora.equipamentos.some(i => /Bracelete com ação/.test(i.nome)));
  // Bracelete Astral: 10 cargas (voltam 2d4+2 no Descanso Longo) e 7 magias com custo em cargas
  const br = pandora.equipamentos.find(i => i.nome === 'Bracelete Astral dos Infernos');
  assert.deepStrictEqual(br.cargas, { max: 10, usados: 0, recupera: '2d4+2', quando: 'longo' });
  assert.deepStrictEqual(br.magias.map(m => m.cargas), [1, 1, 1, 2, 3, 4, 5]);
  assert.ok(br.magias.every(m => R.limparPersonagem(pandora).equipamentos.length && m.ref));
  assert.ok(!('cargas' in R.limparItem({ nome: 'Corda' })), 'item comum não ganha cargas');
  assert.ok(R.ehBebida('Gosma de Mana') && R.ehBebida('Água com Gás') && !R.ehBebida('Óleo Escorregadio'));
  const noCinto = pandora.equipamentos.filter(i => i.categoria === 'pocoes' && /cinto/i.test(i.local)).reduce((s, i) => s + i.qtd, 0);
  assert.ok(noCinto <= 10, 'cinto leva no máximo 10');
  for (const c of ['armas', 'armaduras', 'magicos', 'consumiveis', 'ferramentas', 'diversos']) assert.ok(pandora.equipamentos.some(i => i.categoria === c), c);
  assert.ok(pandora.equipamentos.find(i => i.nome === 'Poção de Cura').notas.includes('2d4+2'));
  // Catálogo de poções: 17 da lista do jogador + gosma de mana e água com gás, todas com descrição; nomes com detalhe acham a base
  assert.strictEqual(R.CATALOGO_POCOES.length, 19);
  assert.strictEqual(R.pocaoDoCatalogo('Poção de Resistência (Ácido)').nome, 'Poção de Resistência');
  assert.strictEqual(R.pocaoDoCatalogo('Poção do Crescimento').nome, 'Poção de Crescimento');
  assert.ok(pandora.equipamentos.filter(i => i.categoria === 'pocoes').every(i => i.notas), 'toda poção da Pandora tem descrição');
  assert.ok(R.textoPocao(R.pocaoDoCatalogo('Gristaline')).startsWith('Incomum · Poção · 1 hora'));
  // Iniciado em Magia (Clérigo): as magias dele não contam no limite
  assert.deepStrictEqual(pandora.magias.filter(m => /^Talento:/.test(m.notas)).map(m => m.nome.split(' (')[0]), ['Orientação', 'Badalar Fúnebre', 'Escudo da Fé']);
  const x = R.limparPersonagem({ ...pandora, equipamentos: [{ nome: 'Poção de Cura', qtd: 3, categoria: 'consumiveis' }, { nome: 'Anel', categoria: 'magicos', sintonizado: true },
    { nome: '', qtd: -2, categoria: 'xyz' }, null] });
  assert.strictEqual(x.equipamentos.length, 4);
  assert.deepStrictEqual(x.equipamentos[2], { nome: 'Item', qtd: 0, categoria: 'diversos', notas: '', local: '', foto: '', sintonizado: false, equipado: false });
  assert.deepStrictEqual(R.limparPersonagem({ albuns: [' Mapas ', 'Mapas', '', 'Itens', 5] }).albuns, ['Mapas', 'Itens']);
  assert.strictEqual(R.sintonizados(x), 1);
  assert.deepStrictEqual(R.limparPersonagem(x).equipamentos, x.equipamentos);
});

teste('portento e subclasses extras', () => {
  const x = R.limparPersonagem({ ...pandora, portento: [{ valor: 25 }, { valor: 7, usado: true }, null, { valor: 3 }, { valor: 1 }] });
  assert.deepStrictEqual(x.portento, [{ valor: 20, usado: false }, { valor: 7, usado: true }, { valor: 3, usado: false }]);
  const D = require('./dados5e.js');
  const mago = D.classes.find(c => c.id === 'mago');
  assert.deepStrictEqual(mago.subclasses.map(s => s.id), ['evocador', 'adivinho']);
  const adiv = mago.subclasses[1];
  assert.deepStrictEqual(adiv.caracteristicas.map(c => c.nivel), [3, 3, 6, 10, 14]);
  // os níveis do Adivinho batem com os de "Característica de Subclasse" do Mago
  for (const nv of [6, 10, 14]) assert.ok(mago.niveis[nv - 1].caracteristicas.some(c => /Subclasse/.test(c.nome)), 'mago ' + nv);
});

teste('todos os talentos de 2024, com descrição', () => {
  const D = require('./dados5e.js');
  const en = new Set(D.talentos.map(t => t.en));
  for (const n of ['Lucky', 'Tough', 'War Caster', 'Sentinel', 'Great Weapon Master', 'Fey-Touched', 'Dueling', 'Boon of Speed', 'Alert', 'Ability Score Improvement'])
    assert.ok(en.has(n), 'falta ' + n);
  assert.ok(D.talentos.length >= 79);
  for (const t of D.talentos) {
    assert.ok(t.descricao && t.descricao.length > 30, 'sem descrição: ' + t.id);
    assert.ok(['Origem', 'Geral', 'Estilo de Luta', 'Dádiva Épica'].includes(t.categoria), t.id);
  }
  assert.strictEqual(new Set(D.talentos.map(t => t.id)).size, D.talentos.length);
});

teste('dados do SRD em português: completos e coerentes', () => {
  const D = require('./dados5e.js');
  assert.strictEqual(D.classes.length, 12);
  assert.strictEqual(D.magias.length, 391);           // todas as do Livro do Jogador 2024 (339 do SRD + 52)
  assert.strictEqual(D.antecedentes.length, 16);
  assert.strictEqual(D.especies.length, 10);
  for (const m of D.magias) assert.ok(m.descricao && m.tempo && m.alcance && m.duracao && m.componentes && m.classes.length, m.en);
  const ids = new Set(D.classes.map(c => c.id));
  const pericias = new Set(R.PERICIAS.map(x => x.id));
  for (const c of D.classes) {
    assert.strictEqual(c.niveis.length, 20, c.id);
    assert.ok([6, 8, 10, 12].includes(c.dadoVida), c.id);
    assert.ok(c.pericias.lista.every(x => pericias.has(x)), c.id + ' perícias');
    assert.ok(c.subclasse && c.subclasse.caracteristicas.length, c.id + ' subclasse');
    if (c.conjuracao) assert.ok(c.conjuracao.truques.length === 20 && c.conjuracao.preparadas.length === 20, c.id);
    for (const nv of [4, 8, 12, 16, 19]) assert.ok(R.ganhaAumento(c, nv), `${c.id} nível ${nv} sem aumento/dádiva`);
  }
  for (const m of D.magias) {
    assert.ok(m.classes.length && m.classes.every(x => ids.has(x)), m.id + ' classes');
    assert.ok(m.nivel >= 0 && m.nivel <= 9 && m.descricao.length > 20, m.id);
    if (m.rolagem) L.validar(m.rolagem);
  }
  for (const a of D.armas) L.validar(a.dano);
  for (const a of D.antecedentes) {
    assert.ok(D.talentos.some(t => t.id === a.talento), a.id + ' talento');
    assert.ok(a.pericias.every(x => pericias.has(x)), a.id + ' perícias');
  }
  assert.ok(D.talentos.some(t => t.aumento && t.aumento.dividir), 'talento Aumento no Valor de Atributo');
  // Mago 2024: 3 truques no 1, 4 no 4; Paladino sem truques; Bruxo 5 com 2 espaços de 3º
  const mago = D.classes.find(c => c.id === 'mago'), bruxo = D.classes.find(c => c.id === 'bruxo');
  assert.deepStrictEqual([mago.conjuracao.truques[0], mago.conjuracao.truques[3]], [3, 4]);
  assert.deepStrictEqual(R.espacosDasClasses([{ id: 'bruxo', nivel: 5 }], D), { 3: 2 });
  assert.deepStrictEqual(R.espacosDasClasses([{ id: 'paladino', nivel: 2 }], D), { 1: 2 });
  assert.strictEqual(bruxo.conjuracao.tipo, 'pacto');
});

teste('magia em espaço maior soma dados; CA nova e efeitos', () => {
  const D = require('./dados5e.js');
  const m = (en) => D.magias.find(x => x.en === en);
  assert.strictEqual(R.escalarEspaco(m('Fireball').rolagem, m('Fireball').descricao, 2), 'Dano: 10d6');
  assert.strictEqual(R.escalarEspaco(m('Magic Missile').rolagem, m('Magic Missile').descricao, 2), 'Dano: 5×(1d4+1)');
  assert.strictEqual(R.escalarEspaco('Dano: 8d6', m('Fireball').descricao, 0), 'Dano: 8d6');
  const p = R.limparPersonagem({ nome: 'x', atributos: { des: 14 } });
  assert.strictEqual(R.classeArmaduraDe(p), 12);                     // ficha nova: 10 + Des
  p.efeitos.armaduraArcana = true;
  assert.strictEqual(R.classeArmaduraDe(p), 15);
  p.efeitos.escudoArcano = true;
  assert.strictEqual(R.classeArmaduraDe(p), 20);
  assert.deepStrictEqual(R.descansoLongo(p).efeitos, { armaduraArcana: false, escudoArcano: false });
});

teste('modo roguelike: desligado por padrão, limpa dados e recarrega no descanso', () => {
  const novo = R.limparPersonagem({ nome: 'X' });
  assert.strictEqual(novo.roguelike.ativo, false);
  assert.strictEqual(novo.roguelike.nome, 'Bênçãos');
  const r = R.limparRoguelike({ ativo: true, nome: 'Têmperas', itens: [
    { nome: 'Batida de Bigorna', max: 1, usados: 5, reset: 'curto', acao: 'livre' },
    { nome: 'Badalo Interno', max: 1, usados: 1, reset: 'longo' },
    { nome: 'Pés de Pedra', max: 0 }, null], marcas: [{ nome: 'Ombro rígido' }] });
  assert.strictEqual(r.itens.length, 3);
  assert.strictEqual(r.itens[0].usados, 1);   // não passa do máximo
  assert.strictEqual(r.itens[2].reset, 'longo');
  const curto = R.descansarRoguelike(r, false);
  assert.deepStrictEqual(curto.itens.map(i => i.usados), [0, 1, 0]);
  const longo = R.descansarRoguelike(r, true);
  assert.deepStrictEqual(longo.itens.map(i => i.usados), [0, 0, 0]);
  const lp = R.descansoLongo(R.limparPersonagem({ nome: 'Y', roguelike: r }));
  assert.strictEqual(lp.roguelike.itens[1].usados, 0);
  assert.strictEqual(lp.roguelike.marcas[0].nome, 'Ombro rígido');
});

teste('voltar ao nível anterior: foto guardada ao subir', () => {
  const x = R.limparPersonagem({ nome: 'G', classes: [{ id: 'guerreiro', nome: 'Guerreiro', nivel: 4, dadoVida: 10 }], pvMax: 40, pv: 40,
    atributos: { for: 16 }, recursos: [{ nome: 'Retomar o Fôlego', max: 3, usados: 0, reset: 'longo' }], moedas: { po: 10 } });
  R.guardarFoto(x, R.fotoDoNivel(x));
  // Sobe: nível 5, +8 PV, Força 18, característica nova, contador maior.
  x.classes[0].nivel = 5; x.nivel = 5; x.pvMax = 48; x.pv = 48; x.atributos.for = 18;
  x.caracteristicas.push({ nome: 'Ataque Extra', origem: 'Guerreiro 5', descricao: '' });
  x.recursos[0].max = 4;
  // Depois de subir: gastou 2, levou 10 de dano, ganhou ouro.
  x.recursos[0].usados = 4; x.pv = 38; x.moedas.po = 50;
  const y = R.limparPersonagem(JSON.parse(JSON.stringify(x)));   // salvar/carregar
  assert.strictEqual(R.fotoAnterior(y).nivel, 4);
  const v = R.voltarParaFoto(y, R.fotoAnterior(y));
  assert.strictEqual(v.nivel, 4);
  assert.strictEqual(v.classes[0].nivel, 4);
  assert.strictEqual(v.pvMax, 40);
  assert.strictEqual(v.pv, 30);                 // o dano continua
  assert.strictEqual(v.atributos.for, 16);
  assert.ok(!v.caracteristicas.some(c => c.nome === 'Ataque Extra'));
  assert.strictEqual(v.recursos[0].max, 3);
  assert.strictEqual(v.recursos[0].usados, 3);  // gasto continua, até o máximo
  assert.strictEqual(v.moedas.po, 50);          // inventário e moedas não voltam
  assert.strictEqual(v.niveisAnteriores.length, 0);
  assert.strictEqual(R.fotoAnterior(v), null);
  // Foto velha (nível não bate) não serve.
  const z = R.limparPersonagem({ ...JSON.parse(JSON.stringify(x)), classes: [{ id: 'guerreiro', nome: 'Guerreiro', nivel: 7, dadoVida: 10 }] });
  assert.strictEqual(R.fotoAnterior(z), null);
});

teste('Aasimar: contadores da espécie; quantidade de manobras', () => {
  const x = R.limparPersonagem({ nome: 'A', classes: [{ id: 'guerreiro', nome: 'Guerreiro', nivel: 2, dadoVida: 10 }],
    caracteristicas: [{ nome: 'Mãos Curativas', origem: 'Espécie: Aasimar' }, { nome: 'Revelação Celestial', origem: 'Espécie: Aasimar' }] });
  assert.deepStrictEqual(R.contadoresDaEspecie(x).map(k => k.nome), ['Mãos Curativas']);
  x.nivel = 3;
  assert.deepStrictEqual(R.contadoresDaEspecie(x).map(k => k.nome), ['Mãos Curativas', 'Revelação Celestial']);
  assert.deepStrictEqual([2, 3, 6, 7, 10, 14, 15, 20].map(R.qtdManobras), [0, 3, 3, 5, 7, 7, 9, 9]);
  const D = require('./dados5e.js');
  assert.strictEqual(D.manobras.length, 28);
  const a = D.especies.find(e => e.id === 'aasimar').tracos.map(t => t.nome);
  for (const n of ['Asas Celestiais', 'Radiância Interior', 'Manto Necrótico']) assert.ok(a.includes(n), n);
  // Ficha feita à mão: só a espécie escrita, sem traços.
  const m = R.limparPersonagem({ nome: 'Icaro', raca: 'Aasimar', classes: [{ id: 'guerreiro', nome: 'Guerreiro', nivel: 4, dadoVida: 10 }] });
  assert.strictEqual(R.repararAasimar(m, D), true);
  assert.deepStrictEqual(m.caracteristicas.map(c => c.nome), ['Revelação Celestial', 'Asas Celestiais', 'Radiância Interior', 'Manto Necrótico']);
  assert.ok(m.recursos.some(r => r.nome === 'Revelação Celestial'));
  assert.strictEqual(R.repararAasimar(m, D), false);          // não repete
  const h = R.limparPersonagem({ nome: 'H', raca: 'Humano' });
  assert.strictEqual(R.repararAasimar(h, D), false);
});

console.log(`\n${passaram} passaram, ${falharam} falharam.`);
if (falharam) process.exit(1);
