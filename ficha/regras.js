// Ficha de Personagem: regras e dados, sem mexer na tela.
// Funções PURAS (recebem dados e devolvem dados), por isso o ficha/testes.js consegue
// testar tudo no Node. As contas seguem o D&D 2024 (5.5).

const ATRIBUTOS = [
  { id: 'for', nome: 'Força' },
  { id: 'des', nome: 'Destreza' },
  { id: 'con', nome: 'Constituição' },
  { id: 'int', nome: 'Inteligência' },
  { id: 'sab', nome: 'Sabedoria' },
  { id: 'car', nome: 'Carisma' },
];
const NOME_ATRIBUTO = Object.fromEntries(ATRIBUTOS.map(a => [a.id, a.nome]));

// As 18 perícias (nomes do Livro do Jogador 2024 em português), por atributo.
const PERICIAS = [
  { id: 'atletismo', nome: 'Atletismo', atr: 'for' },
  { id: 'acrobacia', nome: 'Acrobacia', atr: 'des' },
  { id: 'furtividade', nome: 'Furtividade', atr: 'des' },
  { id: 'prestidigitacao', nome: 'Prestidigitação', atr: 'des' },
  { id: 'arcanismo', nome: 'Arcanismo', atr: 'int' },
  { id: 'historia', nome: 'História', atr: 'int' },
  { id: 'investigacao', nome: 'Investigação', atr: 'int' },
  { id: 'natureza', nome: 'Natureza', atr: 'int' },
  { id: 'religiao', nome: 'Religião', atr: 'int' },
  { id: 'adestrar', nome: 'Adestrar Animais', atr: 'sab' },
  { id: 'intuicao', nome: 'Intuição', atr: 'sab' },
  { id: 'medicina', nome: 'Medicina', atr: 'sab' },
  { id: 'percepcao', nome: 'Percepção', atr: 'sab' },
  { id: 'sobrevivencia', nome: 'Sobrevivência', atr: 'sab' },
  { id: 'atuacao', nome: 'Atuação', atr: 'car' },
  { id: 'enganacao', nome: 'Enganação', atr: 'car' },
  { id: 'intimidacao', nome: 'Intimidação', atr: 'car' },
  { id: 'persuasao', nome: 'Persuasão', atr: 'car' },
];
// Na tela de perícias: coluna da esquerda e da direita (Constituição não tem perícia).
const COLUNAS_PERICIAS = [['for', 'des', 'int'], ['sab', 'car']];
const NIVEIS_PERICIA = ['Sem proficiência', 'Proficiente', 'Especialista'];

const DADOS_DE_VIDA = [6, 8, 10, 12];
const MOEDAS = [
  { id: 'pl', nome: 'PL' }, { id: 'po', nome: 'PO' }, { id: 'pe', nome: 'PE' },
  { id: 'pp', nome: 'PP' }, { id: 'pc', nome: 'PC' },
];
const TEXTOS = [
  { id: 'caracteristicas', nome: 'Características' },
  { id: 'profArmaduras', nome: 'Proficiência em Armaduras' },
  { id: 'profArmas', nome: 'Proficiência em Armas' },
  { id: 'profFerramentas', nome: 'Proficiência em Ferramentas' },
  { id: 'idiomas', nome: 'Idiomas' },
  { id: 'equipamento', nome: 'Equipamento' },
];
const TEXTOS_FINAIS = [
  { id: 'personalidade', nome: 'Traços de Personalidade' },
  { id: 'ideais', nome: 'Ideais' },
  { id: 'vinculos', nome: 'Vínculos' },
  { id: 'defeitos', nome: 'Defeitos' },
  { id: 'notas', nome: 'Anotações' },
];

// ---------- Contas ----------
const modificador = (valor) => Math.floor((valor - 10) / 2);
// Bônus de proficiência pelo nível: +2 (1–4), +3 (5–8), +4 (9–12), +5 (13–16), +6 (17–20).
const proficiencia = (nivel) => Math.ceil(Math.min(20, Math.max(1, nivel)) / 4) + 1;
// "+3", "-1", "+0": o jeito de mostrar e também de juntar numa expressão de dados.
const comSinal = (n) => (n < 0 ? '-' : '+') + Math.abs(n);

const modDe = (p, atr) => modificador(p.atributos[atr]);
const profDe = (p) => proficiencia(p.nivel);
// Salvaguarda: modificador + proficiência (se tiver) + bônus extra do atributo + um atributo
// somado em todas (ex.: Aura de Proteção do Paladino soma Carisma).
const salvaguarda = (p, atr) => modDe(p, atr) + (p.salvaguardas[atr] ? profDe(p) : 0) +
  (p.salvaguardasBonus[atr] || 0) + (p.salvaguardaExtra ? Math.max(1, modDe(p, p.salvaguardaExtra)) : 0);
const pericia = (p, id) => {
  const def = PERICIAS.find(x => x.id === id);
  return modDe(p, def.atr) + profDe(p) * (p.pericias[id] || 0) + (p.periciasBonus[id] || 0);
};
// Iniciativa: Destreza + bônus extra + proficiência (inteira ou metade, arredondada para baixo)
// + outro atributo (algumas características somam um segundo modificador).
const iniciativa = (p) => modDe(p, 'des') + p.iniciativaBonus + Math.floor(profDe(p) * p.iniciativaProf) +
  (p.iniciativaAtributo ? modDe(p, p.iniciativaAtributo) : 0);

// ---------- Classe de Armadura ----------
// Tipo de armadura: até quanto da Destreza conta (leve: tudo; média: até 2; pesada: nada).
const TIPOS_ARMADURA = [
  ['nenhuma', 'Nenhuma', 10], ['leve', 'Leve', 10], ['media', 'Média', 2], ['pesada', 'Pesada', 0],
];
const maxDestreza = (tipo) => (TIPOS_ARMADURA.find(t => t[0] === tipo) || TIPOS_ARMADURA[0])[2];
function classeArmaduraDe(p) {
  const a = p.armadura;
  // Armadura Arcana (sem armadura: base 13) e Escudo Arcano (+5) ligados na ficha.
  const ef = p.efeitos || {};
  const base = ef.armaduraArcana && a.tipo === 'nenhuma' ? Math.max(a.base, 13) : a.base;
  return base + a.escudo + Math.min(modDe(p, 'des'), maxDestreza(a.tipo)) +
    (a.extra ? modDe(p, a.extra) : 0) + a.mod + (ef.escudoArcano ? 5 : 0);
}
// Deslocamento: andar, voo, natação, escalada e escavação (base + modificador, em metros).
const TIPOS_DESLOCAMENTO = [['andar', 'Andar'], ['voo', 'Voo'], ['natacao', 'Natação'], ['escavacao', 'Escavação'], ['escalada', 'Escalada']];
const deslocamentoDe = (p, tipo = 'andar') => Math.max(0, p.deslocamentos[tipo].base + p.deslocamentos[tipo].mod);
// "9" ou "4,5": metros com vírgula.
const metros = (n) => String(Math.round(n * 10) / 10).replace('.', ',');
// Lê "9 m", "30 pés", "4,5" → metros. Só número grande (20+) sem "m" é tratado como pés.
function lerMetros(t) {
  const s = String(t ?? '').toLowerCase();
  const n = parseFloat(s.replace(',', '.'));
  if (!Number.isFinite(n)) return null;
  if (/p[eé]s|ft|feet/.test(s) || (n >= 20 && !/\bm\b|metro/.test(s))) return Math.round(n * 0.3 * 10) / 10;
  return n;
}

// ---------- Recursos de classe (Fúria, Inspiração de Bardo, Sorte...) ----------
const restanteRecurso = (r) => Math.max(0, r.max - r.usados);
// O que aparece na caixa: "2d20" (2 restantes de d20), "3" ou o máximo se for fixo.
const textoRecurso = (r) => {
  const n = r.gastavel ? restanteRecurso(r) : r.max;
  return r.dado ? `${n}d${r.dado}` : String(n);
};
function descansarRecursos(recursos, longo) {
  return recursos.map(r => {
    if (!r.gastavel) return r;
    if (r.reset === 'curto' || (longo && r.reset === 'longo')) return { ...r, usados: 0 };
    const volta = longo ? r.recLongo : r.recCurto;
    return { ...r, usados: Math.max(0, r.usados - volta) };
  });
}
// Percepção passiva: 10 + Percepção (aparece na ajuda da perícia).
const percepcaoPassiva = (p) => 10 + pericia(p, 'percepcao');

// Ataque com arma: atributo + proficiência (se tiver) + bônus extra (arma mágica +1...).
function bonusAtaque(p, a) {
  return (a.atributo ? modDe(p, a.atributo) : 0) + (a.prof ? profDe(p) : 0) + a.bonus;
}
// Dano: os dados da arma + o modificador do atributo (se somar) + bônus extra.
// "1d12+1d4" com Destreza +3 e bônus +1 vira "1d12+1d4+4".
function exprDano(p, a) {
  const extra = (a.somarMod && a.atributo ? modDe(p, a.atributo) : 0) + a.bonusDano;
  const dados = a.dano.trim();
  if (!dados) return String(extra);
  return extra ? dados + comSinal(extra) : dados;
}

const ataqueMagia = (p) => profDe(p) + modDe(p, p.conjuracao.atributo) + p.conjuracao.bonusAtaque;
const cdMagia = (p) => 8 + profDe(p) + modDe(p, p.conjuracao.atributo) + p.conjuracao.bonusCD;
// Tipos de espaços de magia (a caixa "Espaços" do diálogo de conjuração).
const TIPOS_ESPACOS = [
  ['auto', 'Pelas classes'], ['completo', 'Conjurador completo'], ['meio', 'Meio conjurador'],
  ['terco', 'Um terço'], ['pacto', 'Magia de Pacto'], ['manual', 'Manual'],
];
// Espaços pelo tipo e pelo nível de conjurador ("auto" usa as classes; "manual" não mexe).
function espacosPorTipo(p, dados) {
  const t = p.conjuracao.espacosTipo, n = p.conjuracao.nivel;
  if (t === 'manual') return null;
  if (t === 'auto') return espacosDasClasses(p.classes, dados);
  if (t === 'pacto') {
    const bruxo = dados && dados.classes.find(c => c.conjuracao && c.conjuracao.tipo === 'pacto');
    if (!bruxo || !n) return {};
    return { [bruxo.conjuracao.nivelPacto[n - 1]]: bruxo.conjuracao.espacosPacto[n - 1] };
  }
  const nivelConj = t === 'completo' ? n : t === 'meio' ? Math.ceil(n / 2) : Math.ceil(n / 3);
  const r = {};
  (ESPACOS_COMPLETO[Math.min(20, nivelConj)] || []).forEach((q, i) => { r[i + 1] = q; });
  return r;
}
// O que rolar ao tocar em "Rolar" numa magia (vazio = nada para rolar).
// Magia num espaço maior: lê "Usando um Espaço de Magia de Nível Superior" da descrição e soma
// os dados ("aumenta em 1d6 por nível acima do 3") ou os dardos/raios ("um dardo a mais").
function escalarEspaco(r, descricao, niveis) {
  if (!r || niveis <= 0) return r;
  const par = (String(descricao || '').split(/Usando um Espaço de Magia de Nível Superior\.?/)[1] || '').split('\n')[0];
  if (!par) return r;
  if (/(dardo|raio|feixe|criatura|alvo) a mais|(dardo|raio) adicional/.test(par) && /^\D*?(\d+)×/.test(r)) {
    return r.replace(/(\d+)×/, (_, n) => `${Number(n) + niveis}×`);
  }
  const d = par.match(/aumenta(?:m)? em (\d+)d(\d+)/);
  if (!d) return r;
  const [, qtd, faces] = d.map(Number);
  const todos = /dois danos|os danos|ambos/.test(par);
  let feito = false;
  return r.split(';').map(parte => {
    if (feito && !todos) return parte;
    const re = new RegExp(`(\\d+)d${faces}(?!\\d)`);
    if (!re.test(parte)) return parte;
    feito = true;
    return parte.replace(re, (_, n) => `${Number(n) + qtd * niveis}d${faces}`);
  }).join(';');
}
function exprMagia(p, m, nivelEspaco = 0, descricao = '') {
  let r = m.rolagem.trim();
  if (m.nivel === 0 && m.escala) r = escalarDados(r, escalaTruque(p.nivel));
  if (m.nivel > 0 && nivelEspaco > m.nivel) r = escalarEspaco(r, descricao, nivelEspaco - m.nivel);
  if (m.somarMod && r) {
    const mod = modDe(p, p.conjuracao.atributo);
    r = r.split(';').map((parte, i) => (i === 0 ? parte + comSinal(mod) : parte)).join(';');
  }
  if (!m.ataque) return r;
  const atq = 'Ataque: 1d20' + comSinal(ataqueMagia(p));
  if (!r) return atq;
  return atq + '; ' + (r.includes(':') ? r : 'Dano: ' + r);
}

// Vida: dano gasta primeiro os PV temporários; cura não passa do máximo.
function sofrerDano(p, dano) {
  const temp = Math.min(p.pvTemp, dano);
  return { pvTemp: p.pvTemp - temp, pv: Math.max(0, p.pv - (dano - temp)) };
}
const curar = (p, cura) => Math.min(p.pvMax, p.pv + cura);

// ---------- Classes (multiclasse: cada classe com seu nível e seu Dado de Vida) ----------
const nivelTotal = (classes) => Math.min(20, classes.reduce((s, c) => s + c.nivel, 0));
const dadosDeVidaRestantes = (p) => p.classes.reduce((s, c) => s + Math.max(0, c.nivel - c.gastos), 0);
// "2d6" ou, com multiclasse, "2d6+1d10" (os que ainda restam).
function textoDadosDeVida(p) {
  const por = {};
  for (const c of p.classes) por[c.dadoVida] = (por[c.dadoVida] || 0) + Math.max(0, c.nivel - c.gastos);
  const partes = Object.entries(por).filter(([, n]) => n).sort((a, b) => b[0] - a[0]).map(([d, n]) => `${n}d${d}`);
  return partes.join('+') || `0d${p.classes[0].dadoVida}`;
}
const classeENivelDe = (p) => p.classes.map(c => `${c.nome || 'Classe'} ${c.nivel}`).join(' / ');

// Acha a classe do SRD pelo nome escrito (em português ou inglês, masculino ou feminino).
const PREFIXOS_CLASSE = [
  ['barb', 'barbaro'], ['bard', 'bardo'], ['cler', 'clerigo'], ['drui', 'druida'], ['guer', 'guerreiro'], ['figh', 'guerreiro'],
  ['mon', 'monge'], ['pala', 'paladino'], ['patr', 'patrulheiro'], ['rang', 'patrulheiro'], ['ladi', 'ladino'], ['rogu', 'ladino'],
  ['feit', 'feiticeiro'], ['sorc', 'feiticeiro'], ['brux', 'bruxo'], ['warl', 'bruxo'], ['mag', 'mago'], ['wiza', 'mago'],
];
function acharClasse(nome) {
  const n = String(nome || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const achado = PREFIXOS_CLASSE.find(([pre]) => n.startsWith(pre));
  return achado ? achado[1] : '';
}

// Espaços de magia de um conjurador completo pelo nível de conjurador (1–20).
const ESPACOS_COMPLETO = [
  [], [2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1, 1], [4, 3, 3, 3, 3, 1, 1, 1, 1], [4, 3, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 3, 2, 2, 1, 1],
];
// Nível de conjurador somado (regra de multiclasse 2024): completo conta inteiro, meio
// conjurador (Paladino, Patrulheiro) conta metade arredondada para cima. Bruxo (Magia de
// Pacto) é à parte e soma os espaços dele no nível do pacto.
// Devolve { 1: max, 2: max, ... } ou null se nenhuma classe conjura.
// Conjuração de uma classe da ficha: a da classe (Mago, Clérigo...) ou a da subclasse
// (Cavaleiro Arcano: um terço, lista do Mago). null = não conjura.
const simplesSub = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
function subclasseDe(c, d) {
  const n = simplesSub(c.subclasse);
  if (!d || !n) return null;
  return (d.subclasses || []).find(x => x && (simplesSub(x.nome) === n || simplesSub(x.en) === n)) || null;
}
function conjuracaoDe(c, d) {
  if (!d) return null;
  if (d.conjuracao) return d.conjuracao;
  const s = subclasseDe(c, d);
  return (s && s.conjuracao) || null;
}
// Contadores que a classe e a subclasse dão no nível atual (Surto de Ação, Dados de Superioridade...).
function contadoresDasClasses(classes, dados) {
  const lista = [];
  for (const c of classes) {
    const d = dados && dados.classes.find(x => x.id === c.id);
    if (!d) continue;
    const s = subclasseDe(c, d);
    for (const k of [...(d.contadores || []), ...((s && s.contadores) || [])]) {
      const i = Math.min(20, Math.max(1, c.nivel)) - 1;
      const max = Array.isArray(k.max) ? k.max[i] : k.max;
      if (!max) continue;
      lista.push({ nome: k.nome, texto: k.texto, max, dado: Array.isArray(k.dado) ? k.dado[i] : (k.dado || 0), reset: k.reset || 'longo', recCurto: k.recCurto || 0 });
    }
  }
  return lista;
}
// Aasimar: pela espécie escrita na ficha ou por algum traço dele (fichas feitas à mão também).
const ehAasimar = (x) => /aasimar/.test(simplesSub(x.raca)) ||
  (x.caracteristicas || []).some(c => /aasimar/.test(simplesSub(c.origem)) || ['revelacao celestial', 'celestial revelation'].includes(simplesSub(c.nome)));
const FORMAS_AASIMAR = ['Asas Celestiais', 'Radiância Interior', 'Manto Necrótico'];
// Põe na ficha de um Aasimar o que falta da Revelação Celestial (o traço e as três formas,
// que aparecem na Ação Bônus) e os contadores. Não repete o que já existe. Devolve se mudou.
function repararAasimar(x, dados) {
  const esp = dados && dados.especies && dados.especies.find(e => e.id === 'aasimar');
  if (!esp || !ehAasimar(x)) return false;
  const antes = JSON.stringify([x.caracteristicas, x.recursos]);
  const tem = (n) => x.caracteristicas.some(c => simplesSub(c.nome) === simplesSub(n));
  const origem = 'Espécie: Aasimar';
  const faltaFormas = !FORMAS_AASIMAR.some(tem);
  for (const t of esp.tracos) {
    if (t.nome === 'Revelação Celestial' ? !tem(t.nome) : FORMAS_AASIMAR.includes(t.nome) && faltaFormas) x.caracteristicas.push({ nome: t.nome, origem, descricao: t.descricao });
    if (t.nome === 'Mãos Curativas') { const m = x.caracteristicas.find(c => simplesSub(c.nome) === 'maos curativas' && /Usar Magia/.test(c.descricao)); if (m) m.descricao = t.descricao; }
  }
  x.recursos = sincronizarContadores(x.recursos, contadoresDaEspecie(x));
  return JSON.stringify([x.caracteristicas, x.recursos]) !== antes;
}
// Contadores da espécie (Aasimar).
function contadoresDaEspecie(x) {
  const tem = (n) => (x.caracteristicas || []).some(c => simplesSub(c.nome) === simplesSub(n));
  const lista = [];
  if (!ehAasimar(x)) return lista;
  if (tem('Mãos Curativas') || /aasimar/.test(simplesSub(x.raca))) lista.push({ nome: 'Mãos Curativas', texto: 'Mãos Curativas', max: 1, dado: 0, reset: 'longo', recCurto: 0 });
  if (x.nivel >= 3) lista.push({ nome: 'Revelação Celestial', texto: 'Revelação Celestial', max: 1, dado: 0, reset: 'longo', recCurto: 0 });
  return lista;
}
// Todos os contadores automáticos da ficha: classes, subclasses e espécie.
const contadoresDe = (x, dados) => [...contadoresDasClasses(x.classes, dados), ...contadoresDaEspecie(x)];
// Manobras do Mestre de Batalha conhecidas no nível de Guerreiro (3 no 3º; +2 no 7, 10 e 15).
const qtdManobras = (nivel) => (nivel >= 15 ? 9 : nivel >= 10 ? 7 : nivel >= 7 ? 5 : nivel >= 3 ? 3 : 0);
// Cria os contadores que faltam e atualiza o máximo e o dado dos que já existem (pelo nome).
// Os gastos continuam (sem passar do novo máximo); nada é apagado.
function sincronizarContadores(recursos, desejados) {
  const r = recursos.map(x => ({ ...x }));
  for (const k of desejados) {
    const ja = r.find(x => simplesSub(x.nome) === simplesSub(k.nome));
    if (ja) { ja.max = k.max; if (k.dado) ja.dado = k.dado; ja.usados = Math.min(ja.usados, k.max); }
    else r.push(limparRecurso({ ...k, gastavel: true, usados: 0 }));
  }
  return r;
}
function espacosDasClasses(classes, dados) {
  let nivelConj = 0, conjura = false;
  const pacto = {};
  for (const c of classes) {
    const d = dados && dados.classes.find(x => x.id === c.id);
    const conj = conjuracaoDe(c, d);
    if (!conj) continue;
    conjura = true;
    if (conj.tipo === 'completa') nivelConj += c.nivel;
    else if (conj.tipo === 'meia') nivelConj += Math.ceil(c.nivel / 2);
    // Um terço (Cavaleiro Arcano): sozinho, arredonda para cima (tabela da subclasse); multiclasse, para baixo.
    else if (conj.tipo === 'terco') nivelConj += classes.length === 1 ? Math.ceil(c.nivel / 3) : Math.floor(c.nivel / 3);
    else if (conj.tipo === 'pacto' && conj.espacosPacto) {
      const i = Math.min(20, c.nivel) - 1;
      const n = conj.nivelPacto[i];
      if (n) pacto[n] = (pacto[n] || 0) + conj.espacosPacto[i];
    }
  }
  if (!conjura) return null;
  const espacos = {};
  (ESPACOS_COMPLETO[Math.min(20, nivelConj)] || []).forEach((q, i) => { espacos[i + 1] = q; });
  for (const [n, q] of Object.entries(pacto)) espacos[n] = (espacos[n] || 0) + q;
  return espacos;
}
// Troca os máximos de espaços mantendo os já gastos (sem passar do novo máximo).
function aplicarEspacos(atuais, novos) {
  const r = {};
  for (const [n, max] of Object.entries(novos)) if (max) r[n] = { max, usados: Math.min(max, (atuais[n] || {}).usados || 0) };
  return r;
}
// A classe ganha Aumento no Valor de Atributo (ou Dádiva Épica) neste nível?
function ganhaAumento(classeDados, nivel) {
  const n = classeDados && classeDados.niveis.find(x => x.nivel === nivel);
  return !!n && n.caracteristicas.some(c => /Aumento no Valor de Atributo|Dádiva Épica/i.test(c.nome));
}
// Aumento de atributos: um atributo +2 ou dois +1 (sem passar de "max", 20 normalmente).
function aplicarAumento(atributos, escolhidos, max = 20) {
  const novo = { ...atributos };
  const qtd = escolhidos.length === 1 ? 2 : 1;
  for (const a of escolhidos.slice(0, 2)) novo[a] = Math.min(max, novo[a] + qtd);
  return novo;
}
// Truques ficam mais fortes nos níveis 5, 11 e 17 do personagem (mais dados).
const escalaTruque = (nivel) => 1 + (nivel >= 5) + (nivel >= 11) + (nivel >= 17);
function escalarDados(expr, vezes) {
  if (vezes <= 1) return expr;
  return expr.split(';').map(parte => parte.replace(/(\d*)d(\d+)/, (m, q, f) => `${(Number(q) || 1) * vezes}d${f}`)).join(';');
}
// Descanso longo (2024): PV cheios, PV temporários acabam, espaços de magia voltam e
// recupera todos os Dados de Vida gastos.
function descansoLongo(p) {
  const espacos = {};
  for (const [n, e] of Object.entries(p.espacos)) espacos[n] = { ...e, usados: 0 };
  return { ...p, pv: p.pvMax, pvTemp: 0, classes: p.classes.map(c => ({ ...c, gastos: 0 })), espacos, recursos: descansarRecursos(p.recursos, true), roguelike: descansarRoguelike(p.roguelike, true),
    magias: (p.magias || []).map(m => (m.livreUsada ? { ...m, livreUsada: false } : m)),
    recuperacaoArcanaUsada: false, terceiroOlho: { ativo: '', usado: false }, concentracao: '', efeitos: { armaduraArcana: false, escudoArcano: false } };
}
// Ganho de PV ao subir de nível: média do dado de vida (arredondada para cima) + CON.
const mediaDadoVida = (d) => d / 2 + 1;
const ganhoDeNivel = (p, rolado = null, dado = p.classes[0].dadoVida) => Math.max(1, (rolado ?? mediaDadoVida(dado)) + modDe(p, 'con'));

const ORDINAIS = ['Truques', '1º Nível', '2º Nível', '3º Nível', '4º Nível', '5º Nível', '6º Nível', '7º Nível', '8º Nível', '9º Nível'];

// ---------- Personagem novo e conferência do que vem do armazenamento ----------
function novoPersonagem(nome = 'Novo personagem') {
  return limparPersonagem({ nome });
}
const novoId = () => 'p-' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);

const inteiro = (v, padrao, min, max) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : padrao;
};
const texto = (v, max = 4000) => (typeof v === 'string' ? v.slice(0, max) : '');

function limparAtaque(a) {
  a = a && typeof a === 'object' ? a : {};
  return {
    nome: texto(a.nome, 60) || 'Arma',
    alcance: texto(a.alcance, 30),
    tipo: texto(a.tipo, 30),
    atributo: ['', ...ATRIBUTOS.map(x => x.id)].includes(a.atributo) ? a.atributo : 'for',
    prof: a.prof !== false,
    bonus: inteiro(a.bonus, 0, -20, 30),
    dano: texto(a.dano, 60),
    somarMod: a.somarMod !== false,
    bonusDano: inteiro(a.bonusDano, 0, -20, 50),
    notas: texto(a.notas, 400),         // propriedades e maestria (ex.: Versátil (1d10) · Maestria: Drenar)
  };
}

// ---------- Equipamento (inventário por categoria) ----------
const CATEGORIAS_ITEM = [
  ['armas', 'Armas'], ['armaduras', 'Armaduras'], ['magicos', 'Mágicos'], ['pocoes', 'Poções'],
  ['consumiveis', 'Consumíveis'], ['ferramentas', 'Ferramentas'], ['diversos', 'Diversos'],
];
const MAX_SINTONIZADOS = 3;   // regra 2024: até 3 itens mágicos sintonizados
function limparItem(i) {
  i = i && typeof i === 'object' ? i : {};
  return {
    nome: texto(i.nome, 80) || 'Item',
    qtd: inteiro(i.qtd, 1, 0, 9999),
    categoria: CATEGORIAS_ITEM.some(c => c[0] === i.categoria) ? i.categoria : 'diversos',
    notas: texto(i.notas, 2000),
    local: texto(i.local, 40),          // Poções: onde está (Cinto, Mochila...), para agrupar
    foto: texto(i.foto, 40),             // id de uma foto da Galeria (imagem do item)
    sintonizado: i.sintonizado === true,
    equipado: i.equipado === true,
    // Item com cargas e magias (Bracelete Astral...): só aparece quando o item tem.
    ...(i.cargas && typeof i.cargas === 'object' ? { cargas: limparCargas(i.cargas) } : {}),
    ...(Array.isArray(i.magias) && i.magias.length ? { magias: i.magias.slice(0, 30).filter(m => m && typeof m === 'object').map(m => ({
      nome: texto(m.nome, 80) || 'Magia', ref: texto(m.ref, 60), cargas: inteiro(m.cargas, 1, 0, 50) })) } : {}),
  };
}
// Cargas de um item: máximo, gastas, quanto volta (texto, ex.: 2d4+2) e em qual descanso.
function limparCargas(c) {
  const max = inteiro(c.max, 1, 0, 99);
  return { max, usados: inteiro(c.usados, 0, 0, max), recupera: texto(c.recupera, 20), quando: ['curto', 'longo', 'nunca'].includes(c.quando) ? c.quando : 'longo' };
}
const sintonizados = (p) => p.equipamentos.filter(i => i.sintonizado).length;

// Modo roguelike (configurável por personagem): bênçãos permanentes ganhas na campanha
// (Têmperas, Brasas...) e Cicatrizes. Desligado por padrão; nada muda nas fichas que não usam.
function limparRoguelike(x) {
  const r = x && typeof x === 'object' ? x : {};
  return {
    ativo: r.ativo === true,
    nome: texto(r.nome, 24) || 'Bênçãos',
    cicatrizes: r.cicatrizes !== false,
    itens: Array.isArray(r.itens) ? r.itens.filter(i => i && typeof i === 'object').slice(0, 60).map((i) => {
      const max = inteiro(i.max, 0, 0, 20);
      return {
        nome: texto(i.nome, 60) || 'Bênção',
        descricao: texto(i.descricao, 3000),
        origem: texto(i.origem, 60),
        acao: ['acao', 'bonus', 'reacao', 'livre'].includes(i.acao) ? i.acao : '',
        max,
        usados: inteiro(i.usados, 0, 0, max),
        reset: ['curto', 'longo', 'nunca'].includes(i.reset) ? i.reset : 'longo',
      };
    }) : [],
    marcas: Array.isArray(r.marcas) ? r.marcas.filter(i => i && typeof i === 'object').slice(0, 30).map(i => ({
      nome: texto(i.nome, 60) || 'Cicatriz', descricao: texto(i.descricao, 2000), origem: texto(i.origem, 60),
    })) : [],
  };
}
function descansarRoguelike(r, longo) {
  return { ...r, itens: r.itens.map(i => (i.max && (i.reset === 'curto' || (longo && i.reset === 'longo')) ? { ...i, usados: 0 } : i)) };
}
function limparRecurso(r) {
  const max = inteiro(r.max, 1, 0, 99);
  return {
    nome: texto(r.nome, 40) || 'Recurso',
    texto: texto(r.texto, 20) || texto(r.nome, 20) || 'Recurso',
    max,
    dado: [0, 2, 3, 4, 6, 8, 10, 12, 20, 100].includes(Number(r.dado)) ? Number(r.dado) : 0,
    gastavel: r.gastavel !== false,
    reset: ['curto', 'longo', 'nunca'].includes(r.reset) ? r.reset : 'longo',
    recCurto: inteiro(r.recCurto, 0, 0, 99),
    recLongo: inteiro(r.recLongo, 0, 0, 99),
    usados: inteiro(r.usados, 0, 0, max),
  };
}
function limparAplicado(a) {
  a = a && typeof a === 'object' ? a : {};
  return {
    aumentos: bonusPor(a.aumentos, ATRIBUTOS.map(x => x.id)),
    pericias: Array.isArray(a.pericias) ? a.pericias.filter(id => PERICIAS.some(s => s.id === id)) : [],
    ferramenta: texto(a.ferramenta, 200),
  };
}
const bonusPor = (x, ids) => {
  const r = {};
  for (const id of ids) { const n = inteiro(x && x[id], 0, -30, 30); if (n) r[id] = n; }
  return r;
};

function limparMagia(m) {
  m = m && typeof m === 'object' ? m : {};
  return {
    nome: texto(m.nome, 80) || 'Magia',
    nivel: inteiro(m.nivel, 0, 0, 9),
    preparada: m.preparada !== false,
    ataque: m.ataque === true,          // rola o Ataque Mágico (1d20 + bônus) antes do dano
    escala: m.escala === true,          // truque que ganha dados nos níveis 5, 11 e 17
    somarMod: m.somarMod === true,      // soma o modificador de conjuração na 1ª parte (curas)
    salvaguarda: NOME_ATRIBUTO[m.salvaguarda] ? m.salvaguarda : '',
    ref: texto(m.ref, 60),              // id da magia no SRD (para mostrar a descrição)
    rolagem: texto(m.rolagem, 120),
    notas: texto(m.notas, 2000),
    // Mago 18/20: Maestria em Magia (sem espaço à vontade) ou Assinatura (uma vez por descanso).
    especial: ['maestria', 'assinatura'].includes(m.especial) ? m.especial : '',
    origem: texto(m.origem, 20),        // classe que deu a magia (grimório do Mago)
    livreUsada: m.livreUsada === true,
    extra: m.extra === true,            // magia a mais (talento, espécie, item): não conta no limite
  };
}

// Tudo passa por aqui: dado estragado ou de versão antiga não quebra a tela.
function limparPersonagem(x) {
  x = x && typeof x === 'object' ? x : {};
  const atributos = {};
  for (const a of ATRIBUTOS) atributos[a.id] = inteiro(x.atributos && x.atributos[a.id], 10, 1, 30);
  const salvaguardas = {};
  for (const a of ATRIBUTOS) if (x.salvaguardas && x.salvaguardas[a.id]) salvaguardas[a.id] = true;
  const pericias = {};
  for (const s of PERICIAS) {
    const n = inteiro(x.pericias && x.pericias[s.id], 0, 0, 2);
    if (n) pericias[s.id] = n;
  }
  // Classes: lista nova; fichas antigas tinham classe/nivel/dadoVida soltos.
  let classes = Array.isArray(x.classes) ? x.classes.filter(c => c && typeof c === 'object').slice(0, 12) : [];
  if (!classes.length) classes = [{ id: acharClasse(x.classe), nome: x.classe, nivel: x.nivel, dadoVida: x.dadoVida, gastos: x.dadosVidaGastos }];
  classes = classes.map(c => {
    const nv = inteiro(c.nivel, 1, 1, 20);
    return {
      id: typeof c.id === 'string' ? c.id.slice(0, 30) : '',
      nome: texto(c.nome, 40),
      nivel: nv,
      dadoVida: DADOS_DE_VIDA.includes(Number(c.dadoVida)) ? Number(c.dadoVida) : 8,
      subclasse: texto(c.subclasse, 60),
      gastos: inteiro(c.gastos, 0, 0, nv),
    };
  });
  // O total não passa de 20: corta os níveis do fim.
  while (classes.reduce((s, c) => s + c.nivel, 0) > 20) {
    const ultima = classes[classes.length - 1];
    if (ultima.nivel > 1) ultima.nivel -= 1; else classes.pop();
  }
  const nivel = nivelTotal(classes);
  const pvMax = inteiro(x.pvMax, 10, 1, 9999);
  const espacos = {};
  for (let n = 1; n <= 9; n++) {
    const e = x.espacos && x.espacos[n];
    const max = inteiro(e && e.max, 0, 0, 20);
    if (max) espacos[n] = { max, usados: inteiro(e.usados, 0, 0, max) };
  }
  const moedas = {};
  for (const m of MOEDAS) moedas[m.id] = inteiro(x.moedas && x.moedas[m.id], 0, 0, 1e9);
  const textos = {};
  for (const t of [...TEXTOS, ...TEXTOS_FINAIS]) textos[t.id] = texto(x.textos && x.textos[t.id], 20000);
  // Classe de Armadura: fichas antigas tinham só o número (vira "Nenhuma" + modificador).
  const des = modificador(atributos.des);
  const arm = x.armadura && typeof x.armadura === 'object' ? x.armadura : x.ca !== undefined ? { mod: inteiro(x.ca, 10, 0, 50) - 10 - des } : {};
  const armadura = {
    base: inteiro(arm.base, 10, 0, 30),
    escudo: inteiro(arm.escudo, 0, 0, 10),
    tipo: TIPOS_ARMADURA.some(t => t[0] === arm.tipo) ? arm.tipo : 'nenhuma',
    extra: NOME_ATRIBUTO[arm.extra] ? arm.extra : '',
    mod: inteiro(arm.mod, 0, -30, 30),
    nome: texto(arm.nome, 60),
  };
  // Deslocamentos: fichas antigas tinham um texto ("9 m").
  const desl = x.deslocamentos && typeof x.deslocamentos === 'object' ? x.deslocamentos : { andar: { base: lerMetros(x.deslocamento) ?? 9 } };
  const deslocamentos = {};
  for (const [t] of TIPOS_DESLOCAMENTO) {
    const d = desl[t] && typeof desl[t] === 'object' ? desl[t] : {};
    const base = Number(d.base), mod = Number(d.mod);
    deslocamentos[t] = { base: Number.isFinite(base) ? Math.min(300, Math.max(0, base)) : 0, mod: Number.isFinite(mod) ? Math.min(300, Math.max(-300, mod)) : 0 };
  }
  // Recursos de classe: fichas antigas tinham uma "rolagem rápida" (ex.: Sorte 2d20).
  let recursos = Array.isArray(x.recursos) ? x.recursos : null;
  if (!recursos) {
    const at = x.atalho && typeof x.atalho === 'object' ? x.atalho : { nome: 'Sorte', expr: '2d20' };
    const m = String(at.expr || '').match(/^\s*(\d+)d(\d+)\s*$/);
    recursos = [m ? { nome: at.nome, texto: at.nome, max: Number(m[1]), dado: Number(m[2]), gastavel: true, reset: 'longo' }
      : { nome: at.nome || 'Recurso', texto: at.nome || 'Recurso', max: 1, dado: 0, gastavel: true, reset: 'longo' }];
  }
  recursos = recursos.filter(r => r && typeof r === 'object').slice(0, 20).map(limparRecurso);
  const conj = x.conjuracao && typeof x.conjuracao === 'object' ? x.conjuracao : {};
  return {
    id: typeof x.id === 'string' && x.id ? x.id.slice(0, 40) : novoId(),
    nome: texto(x.nome, 60) || 'Sem nome',
    classes,
    nivel,
    raca: texto(x.raca, 60),
    antecedente: texto(x.antecedente, 60),
    alinhamento: texto(x.alinhamento, 60),
    xp: inteiro(x.xp, 0, 0, 1e9),
    pvMax,
    pv: inteiro(x.pv, pvMax, 0, pvMax),
    pvTemp: inteiro(x.pvTemp, 0, 0, 9999),
    armadura,
    deslocamentos,
    iniciativaBonus: inteiro(x.iniciativaBonus, 0, -20, 30),
    iniciativaProf: [0, 0.5, 1].includes(Number(x.iniciativaProf)) ? Number(x.iniciativaProf) : 0,
    iniciativaAtributo: NOME_ATRIBUTO[x.iniciativaAtributo] ? x.iniciativaAtributo : '',
    atributos, salvaguardas, pericias,
    salvaguardasBonus: bonusPor(x.salvaguardasBonus, ATRIBUTOS.map(a => a.id)),
    salvaguardaExtra: NOME_ATRIBUTO[x.salvaguardaExtra] ? x.salvaguardaExtra : '',
    periciasBonus: bonusPor(x.periciasBonus, PERICIAS.map(s => s.id)),
    recursos,
    // O que o antecedente deu (para desfazer ao trocar de antecedente, sem somar duas vezes).
    antecedenteAplicado: limparAplicado(x.antecedenteAplicado),
    recursoDestaque: inteiro(x.recursoDestaque, 0, 0, Math.max(0, recursos.length - 1)),
    atributoDestaque: NOME_ATRIBUTO[x.atributoDestaque] ? x.atributoDestaque : 'des',
    ataques: Array.isArray(x.ataques) ? x.ataques.slice(0, 40).map(limparAtaque) : [],
    conjuracao: {
      atributo: NOME_ATRIBUTO[conj.atributo] ? conj.atributo : 'int',
      nivel: inteiro(conj.nivel, nivel, 0, 20),
      bonusAtaque: inteiro(conj.bonusAtaque, 0, -20, 30),
      bonusCD: inteiro(conj.bonusCD, 0, -20, 30),
      espacosTipo: TIPOS_ESPACOS.some(t => t[0] === conj.espacosTipo) ? conj.espacosTipo : 'auto',
    },
    espacos,
    magias: Array.isArray(x.magias) ? x.magias.slice(0, 400).map(limparMagia) : [],
    // Mago: Recuperação Arcana usada (volta no descanso longo) e o Terceiro Olho do Adivinho.
    recuperacaoArcanaUsada: x.recuperacaoArcanaUsada === true,
    // Ajuste no máximo de truques e magias preparadas (talento, item, regra da mesa): soma ao da classe.
    ajusteMagias: { truques: inteiro(x.ajusteMagias && x.ajusteMagias.truques, 0, -20, 20), preparadas: inteiro(x.ajusteMagias && x.ajusteMagias.preparadas, 0, -30, 30) },
    // Magia em que está concentrado e efeitos ligados (Armadura Arcana, Escudo Arcano).
    concentracao: texto(x.concentracao, 80),
    efeitos: { armaduraArcana: !!(x.efeitos && x.efeitos.armaduraArcana === true), escudoArcano: !!(x.efeitos && x.efeitos.escudoArcano === true) },
    terceiroOlho: {
      ativo: ['escuro', 'idiomas', 'invisibilidade'].includes(x.terceiroOlho && x.terceiroOlho.ativo) ? x.terceiroOlho.ativo : '',
      usado: !!(x.terceiroOlho && x.terceiroOlho.usado === true),
    },
    moedas, textos,
    roguelike: limparRoguelike(x.roguelike),
    // Cópias da parte "de nível" da ficha antes de cada subida (para Voltar ao nível anterior).
    niveisAnteriores: Array.isArray(x.niveisAnteriores) ? x.niveisAnteriores
      .filter(f => f && typeof f === 'object' && f.ficha && typeof f.ficha === 'object' && Number.isInteger(f.nivel) && f.nivel >= 1 && f.nivel < nivel)
      .slice(-MAX_NIVEIS_ANTERIORES) : [],
    // Portento (Adivinho): os d20 rolados no descanso longo, cada um usado uma vez.
    portento: Array.isArray(x.portento) ? x.portento.filter(v => v && typeof v === 'object').slice(0, 3)
      .map(v => ({ valor: inteiro(v.valor, 10, 1, 20), usado: v.usado === true })) : [],
    // Álbuns da Galeria (nomes), para um álbum vazio continuar existindo.
    albuns: Array.isArray(x.albuns) ? [...new Set(x.albuns.map(a => texto(a, 40).trim()).filter(Boolean))].slice(0, 40) : [],
    equipamentos: Array.isArray(x.equipamentos) ? x.equipamentos.slice(0, 500).map(limparItem) : [],
    // Características ganhas (classe, espécie, antecedente, talentos), cada uma com sua descrição.
    caracteristicas: Array.isArray(x.caracteristicas) ? x.caracteristicas.filter(c => c && typeof c === 'object').slice(0, 300).map(c => ({
      // "Portento" (nome antigo) agora se chama "Presságios".
      nome: ({ Portento: 'Presságios', 'Portento Maior': 'Presságios Maiores' })[texto(c.nome, 80)] || texto(c.nome, 80) || 'Característica',
      origem: texto(c.origem, 60), descricao: texto(c.descricao, 6000).replace(/\bno Portento\b/g, 'nos Presságios'),
    })) : [],
  };
}

// ---------- Voltar ao nível anterior ----------
// O que muda ao subir de nível (e volta junto). Inventário, moedas, textos, PV atuais,
// armadura e ataques ficam como estão.
const CAMPOS_NIVEL = ['classes', 'nivel', 'pvMax', 'atributos', 'salvaguardas', 'salvaguardasBonus', 'salvaguardaExtra',
  'pericias', 'periciasBonus', 'iniciativaBonus', 'iniciativaProf', 'iniciativaAtributo', 'deslocamentos',
  'recursos', 'espacos', 'magias', 'conjuracao', 'ajusteMagias', 'caracteristicas'];
const MAX_NIVEIS_ANTERIORES = 5;
function fotoDoNivel(x) {
  const ficha = {};
  for (const k of CAMPOS_NIVEL) ficha[k] = JSON.parse(JSON.stringify(x[k] ?? null));
  return { nivel: x.nivel, ficha };
}
// Guarda a foto antes de subir (só as últimas 5, para não encher o aparelho).
function guardarFoto(x, foto) {
  x.niveisAnteriores = [...(x.niveisAnteriores || []).filter(f => f.nivel < foto.nivel), foto].slice(-MAX_NIVEIS_ANTERIORES);
}
// A foto que serve para voltar um nível (a do nível logo abaixo do atual), ou null.
function fotoAnterior(x) {
  const lista = x.niveisAnteriores || [];
  const f = lista[lista.length - 1];
  return f && f.nivel === x.nivel - 1 ? f : null;
}
// Volta a ficha à foto. O dano sofrido continua (PV atuais caem o que o máximo caiu),
// e o que foi gasto (espaços, contadores) continua gasto, até o novo máximo.
function voltarParaFoto(x, foto) {
  const novo = { ...x, ...JSON.parse(JSON.stringify(foto.ficha)) };
  novo.pv = Math.max(0, Math.min(novo.pvMax, x.pv - Math.max(0, x.pvMax - novo.pvMax)));
  for (const [n, e] of Object.entries(novo.espacos || {})) {
    const atual = x.espacos && x.espacos[n];
    if (atual) e.usados = Math.min(e.max, atual.usados);
  }
  novo.recursos = (novo.recursos || []).map(r => {
    const atual = (x.recursos || []).find(a => a.nome === r.nome);
    return atual ? { ...r, usados: Math.min(r.max, atual.usados) } : r;
  });
  novo.niveisAnteriores = (x.niveisAnteriores || []).filter(f => f !== foto && f.nivel < foto.nivel);
  return limparPersonagem(novo);
}

// Personagem de exemplo (o que aparece na primeira vez): Pandora, Maga (Adivinho) nível 3.
// Copiada da ficha antiga dela; as características de classe vêm das listas do app (SRD).
function caracteristicasPandora() {
  const D = typeof DADOS5E !== 'undefined' ? DADOS5E : null;
  const d = D && D.classes.find(c => c.id === 'mago');
  if (!d) return [];
  const sub = (d.subclasses || [d.subclasse]).find(s => s && s.nome === 'Adivinho');
  const lista = [];
  for (const n of d.niveis.filter(x => x.nivel <= 3)) {
    for (const c of n.caracteristicas) {
      if (/Aumento no Valor|Característica de Subclasse|^Subclasse de/i.test(c.nome)) {
        if (/^Subclasse de/i.test(c.nome) && sub) lista.push(...sub.caracteristicas.filter(f => f.nivel === n.nivel).map(f => ({ ...f, origem: `Mago ${n.nivel}` })));
        continue;
      }
      lista.push({ nome: c.nome, descricao: c.descricao, origem: `Mago ${n.nivel}` });
    }
  }
  const talento = (nome) => (D.talentos || []).find(t => t.nome === nome) || null;
  lista.push({ nome: 'Sorte', origem: 'Talento', descricao: 'Pontos de Sorte iguais ao seu Bônus de Proficiência (voltam no Descanso Longo). Gaste 1 para ter Vantagem num Teste de D20 seu, ou para impor Desvantagem numa jogada de ataque contra você.' });
  const ini = talento('Iniciado em Magia (Clérigo)');
  lista.push({ nome: 'Iniciado em Magia (Clérigo)', origem: 'Talento', descricao: ini ? ini.descricao : 'Dois truques e uma magia de nível 1 de Clérigo.' });
  return lista.map(c => ({ nome: c.nome, origem: c.origem, descricao: c.descricao || '' }));
}
// Poções que a Pandora pode ter (lista do jogador). Preço por raridade: venda · material · fabricação.
const PRECO_POCAO = { Comum: 'Venda 50 PO · material 25 PO · fabricação 5 h', Incomum: 'Venda 100 PO · material 50 PO · fabricação 10 h' };
const CATALOGO_POCOES = [
  { nome: 'Poção de Cura', raridade: 'Comum', tipo: 'Poção', efeito: 'Você recupera 2d4+2 pontos de vida.' },
  { nome: 'Poção de Escalada', raridade: 'Comum', tipo: 'Poção', duracao: '1 hora', efeito: 'Você ganha deslocamento de escalada igual ao seu deslocamento e tem vantagem em testes de Força (Atletismo) para escalar.' },
  { nome: 'Poção de Compreensão', raridade: 'Comum', tipo: 'Poção', duracao: '1 hora', efeito: 'Você recebe o efeito da magia Compreender Idiomas: entende o significado de qualquer idioma falado que ouvir e de qualquer texto escrito que tocar.' },
  { nome: 'Veneno Básico', raridade: 'Comum', tipo: 'Veneno (aplicado em arma)', aplicacao: 'Ação bônus. Cobre uma arma ou até 3 munições e dura 1 minuto.', efeito: 'Ao acertar, o alvo faz salvaguarda de Constituição CD 10. Se falhar, sofre +1d4 de dano de veneno.' },
  { nome: 'Poção de Cura Maior', raridade: 'Incomum', tipo: 'Poção', efeito: 'Você recupera 4d4+4 pontos de vida.' },
  { nome: 'Poção de Resistência', raridade: 'Incomum', tipo: 'Poção', duracao: '1 hora', efeito: 'Você tem resistência a um tipo de dano, definido na fabricação: ácido, frio, fogo, energia, elétrico, necrótico, veneno, psíquico, radiante ou trovão.' },
  { nome: 'Poção de Amizade Animal', raridade: 'Incomum', tipo: 'Poção', efeito: 'Ao beber, você conjura a versão de nível 3 da magia Amizade Animal (salvaguarda CD 13).' },
  { nome: 'Poção de Sopro de Fogo', raridade: 'Incomum', tipo: 'Poção', duracao: '1 hora ou 3 usos', efeito: 'Como ação bônus, você exala fogo num alvo a até 9 m. O alvo faz salvaguarda de Destreza CD 13: sofre 4d6 de dano de fogo se falhar, metade se passar. O efeito acaba depois de 3 sopros ou quando passar 1 hora.' },
  { nome: 'Poção de Crescimento', raridade: 'Incomum', tipo: 'Poção', duracao: '10 minutos (sem concentração)', efeito: 'Você recebe o efeito "aumentar" de Aumentar/Reduzir: seu tamanho dobra, você tem vantagem em testes e salvaguardas de Força e seus ataques com arma causam +1d4 de dano.' },
  { nome: 'Poção de Força do Gigante da Colina', raridade: 'Incomum', tipo: 'Poção', duracao: '1 hora', efeito: 'Seu valor de Força passa a ser 21. Não tem efeito se sua Força já for 21 ou mais.' },
  { nome: 'Poção de Pugilismo', raridade: 'Incomum', tipo: 'Poção', duracao: '10 minutos', efeito: 'Cada ataque desarmado que acertar causa +1d6 de dano de energia.' },
  { nome: 'Poção de Respirar na Água', raridade: 'Incomum', tipo: 'Poção', duracao: '24 horas', efeito: "Você consegue respirar debaixo d'água." },
  { nome: 'Poção de Visão no Escuro', raridade: 'Incomum', tipo: 'Poção', duracao: '8 horas', efeito: 'Você ganha visão no escuro de 18 m.', obs: 'Da mesa, efeito a confirmar com o Fábio.' },
  { nome: 'Óleo Escorregadio', raridade: 'Incomum', tipo: 'Óleo', efeito: 'Uso 1 (untar): leva 10 minutos para aplicar e cobre uma criatura Média ou menor com o equipamento. A criatura recebe o efeito de Liberdade de Movimento por 8 horas: imune a agarrão e a ficar Impedida, e ignora terreno difícil.\nUso 2 (derramar): ação Mágica. Cria uma área de Graxa de 3 × 3 m no chão, que dura 8 horas.' },
  { nome: 'Veneno Avançado', raridade: 'Incomum', tipo: 'Veneno (aplicado em arma)', aplicacao: 'Ação bônus. Cobre uma arma ou até 3 munições e dura 1 minuto.', efeito: 'Ao acertar, o alvo faz salvaguarda de Constituição CD 10. Se falhar, sofre +3d4 de dano de veneno.', obs: 'Regra da mesa.' },
  { nome: 'Folhas dos Sonhos', raridade: 'Incomum', tipo: 'Droga', efeito: 'Ao consumir, você pode entrar num transe e fica Inconsciente por 1 hora. Sofrer dano encerra o transe. Se completar a hora inteira, uma vez antes do seu próximo descanso longo você pode usar sua reação para rolar de novo um teste de d20 e ficar com o novo resultado.\nVício: usar essa reação vicia. Enquanto viciado, você tem desvantagem em salvaguardas; uma nova dose suspende esse efeito até o fim do próximo descanso longo. O vício só acaba com Restauração Maior ou depois de 30 dias sem consumir.', obs: 'Grim Hollow, Campaign Guide 2024, p. 262.' },
  { nome: 'Gosma de Mana', raridade: 'Da mesa', tipo: 'Poção (ampola de 120 ml)', efeito: 'Recupera um espaço de magia de 1º ciclo (1º nível).', obs: 'Garrafão de 20 L ≈ 166 ampolas; frasco de 500 ml ≈ 4 ampolas.' },
  { nome: 'Água com Gás', raridade: 'Da mesa', tipo: 'Poção (ampola de 120 ml)', efeito: 'Ação bônus: você ganha 1d4 Pontos de Vida temporários.', obs: 'Garrafão de 20 L ≈ 166 ampolas; frasco de 500 ml ≈ 4 ampolas.' },
  { nome: 'Gristaline', raridade: 'Incomum', tipo: 'Poção', duracao: '1 hora', efeito: 'Seu valor de Força passa a ser 19 (se já não for maior). Durante o efeito, você tem desvantagem em testes e salvaguardas de Inteligência.\nPasta nojenta feita de ossos moídos de mouruge, carne podre e lama.', obs: 'Grim Hollow, Monster Grimoire 2024, p. 414.' },
];
// Bebida (Beber) ou outra coisa (Usar: veneno, óleo, droga).
const ehBebida = (nome) => /po[cç][aã]o|gosma|[aá]gua/i.test(nome || '');
// Ampola = o tamanho da Poção de Cura (4 onças ≈ 120 ml). Garrafão de 20 L e frasco de 500 ml em ampolas.
const ML_AMPOLA = 120, AMPOLAS_GARRAFAO = Math.floor(20000 / ML_AMPOLA), AMPOLAS_FRASCO = Math.floor(500 / ML_AMPOLA);
// Acha a poção do catálogo pelo nome ("Poção de Resistência (Ácido)" acha "Poção de Resistência").
const semAcentoPocao = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
function pocaoDoCatalogo(nome) {
  const n = semAcentoPocao(nome).replace(/^pocao do /, 'pocao de ');
  return CATALOGO_POCOES.find(c => n === semAcentoPocao(c.nome) || n.startsWith(semAcentoPocao(c.nome) + ' (')) || null;
}
// Texto da poção: 1ª linha curta (raridade · tipo · duração), depois o efeito e o preço.
function textoPocao(c) {
  return [
    [c.raridade, c.tipo, c.duracao].filter(Boolean).join(' · '),
    c.aplicacao ? `Aplicação: ${c.aplicacao}` : '',
    c.efeito,
    c.obs || '',
    PRECO_POCAO[c.raridade] || '',
  ].filter(Boolean).join('\n');
}
const DESCRICOES_POCOES = Object.fromEntries(CATALOGO_POCOES.map(c => [c.nome, textoPocao(c)]));
DESCRICOES_POCOES['Poção de Resistência (Ácido)'] = textoPocao(CATALOGO_POCOES.find(c => c.nome === 'Poção de Resistência')).replace('definido na fabricação: ácido, frio, fogo, energia, elétrico, necrótico, veneno, psíquico, radiante ou trovão', 'ácido (definido na fabricação)');
const GARRAFOES = 'Garrafões (20 L)';
// Poções da Pandora (da ficha antiga), já separadas por onde estão.
function pocoesPandora() {
  const cinto = 'Cinto de poções', bolsa = 'Mochila de Carga';
  return [
    { nome: 'Poção de Cura', qtd: 1, local: cinto },
    { nome: 'Poção de Cura Maior', qtd: 2, local: cinto },
    { nome: 'Veneno Avançado', qtd: 1, local: cinto },
    { nome: 'Óleo Escorregadio', qtd: 1, local: cinto },
    { nome: 'Poção de Visão no Escuro', qtd: 0, local: cinto },
    { nome: 'Poção de Resistência (Ácido)', qtd: 0, local: cinto },
    { nome: 'Poção de Cura', qtd: 8, local: bolsa },
    { nome: 'Poção de Crescimento', qtd: 1, local: bolsa },
    { nome: 'Poção de Escalada', qtd: 2, local: bolsa },
    { nome: 'Gristaline', qtd: 1, local: bolsa },
    { nome: 'Gosma de Mana', qtd: 2 * AMPOLAS_FRASCO, local: bolsa },
    { nome: 'Água com Gás', qtd: AMPOLAS_FRASCO, local: bolsa },
    { nome: 'Gosma de Mana', qtd: 3 * AMPOLAS_GARRAFAO, local: GARRAFOES },
    { nome: 'Água com Gás', qtd: 2 * AMPOLAS_GARRAFAO, local: GARRAFOES },
  ].map(x => limparItem({ ...x, categoria: 'pocoes', notas: DESCRICOES_POCOES[x.nome] || '' }));
}
// O resto do equipamento da Pandora (do texto da ficha antiga), cada coisa na sua aba.
const BRACELETE_ASTRAL = 'Item maravilhoso, muito raro (requer sintonização por um Bruxo, Clérigo ou Mago).\n' +
  'Pulseira que permite ver, comungar ou manifestar fenômenos com poderes de além do Plano Material.\n' +
  'Esfera: com uma ação, tire o bracelete e segure-o na palma da mão. Ele se abre em quatro anéis que giram sozinhos (um astrolábio).\n' +
  'Cargas: 10, usadas só na forma de esfera. Recupera 2d4 + 2 cargas gastas ao amanhecer. Ao gastar a última carga, volta a ser bracelete; você também pode fechá-lo com uma ação.\n' +
  'Magias (segurando a esfera, com seu modificador de conjuração e sua CD; componente material de 100 PO ou mais ainda é necessário, os mais baratos são ignorados):\n' +
  '• 1 carga: Detectar o Bem e o Mal\n• 1 carga: Proteção contra o Bem e o Mal\n• 1 carga: Repreensão Infernal\n• 2 cargas: Esfera Flamejante\n' +
  '• 3 cargas: Círculo Mágico\n• 4 cargas: Escudo de Fogo\n• 5 cargas: Dissipar o Bem e o Mal';
const NOTAS_ITENS_PANDORA = {
  'Bracelete Astral dos Infernos': BRACELETE_ASTRAL,
  'Varinha': 'Foco Arcano (10 PO, 0,5 kg). Uma Maga pode usá-la como foco de conjuração: substitui os componentes materiais sem custo em PO (os M* continuam precisando do material).',
  'Óleo (frasco)': 'Óleo comum (1 PP).\nJogar: no lugar de um ataque, numa criatura ou objeto a até 6 m. Salvaguarda de Destreza (CD 8 + seu mod. de Destreza + Proficiência) ou fica coberto de óleo; se sofrer dano de Fogo antes de secar (1 minuto), leva +5 de dano de Fogo.\nDerramar: ação Usar, cobre um quadrado de 1,5 m a até 1,5 m de você. Aceso, queima por 2 rodadas e causa 5 de dano de Fogo a quem entrar ou terminar o turno ali (uma vez por turno).\nCombustível: queima 6 horas numa lamparina ou lanterna.',
  'Pergaminho de Necromancia (nível 5)': 'Magia de necromancia de nível 5 (qual magia: ainda não se sabe).',
  'Pergaminho de Bola de Fogo (nível 3)': 'Magia Bola de Fogo, nível 3.',
  'Frasco de algo vivo': 'Um feto vivo de uma tentativa de absorver a ilha. Quem beber pode ficar muito poderoso ou se tornar hospedeiro de algo.',
  'Kit de Sacerdote': 'Pacote de Sacerdote (33 PO): mochila, cobertor, água benta, lamparina, 7 dias de rações, túnica e caixa de fogo.',
  'Cantil de água de coco': '',
};
// O resto do equipamento da Pandora, cada coisa na sua aba.
function itensPandora() {
  const n = (nome) => NOTAS_ITENS_PANDORA[nome] || '';
  return [
    { nome: 'Adaga', qtd: 4, categoria: 'armas', notas: '1d4 Perfurante · Acuidade, Leve, Arremesso (6/18 m)' },
    { nome: 'Espada Longa', qtd: 1, categoria: 'armas', notas: '1d8 Cortante · Versátil (1d10)' },
    { nome: 'Arco Curto', qtd: 1, categoria: 'armas', notas: '1d6 Perfurante · Munição (24/96 m), Duas Mãos' },
    { nome: 'Armadura de Couro Batido', qtd: 1, categoria: 'armaduras', equipado: true, notas: 'Leve · CA 12 + Des' },
    { nome: 'Mochila de Carga (Bag of Holding)', qtd: 1, categoria: 'magicos', notas: 'Incomum. Por dentro: 60 cm de lado e 1,2 m de fundo; aguenta até 225 kg, sem passar de 1,8 m³. Pesa 2,25 kg, cheia ou vazia. Tirar um item dela é uma ação Usar. Rasgada ou sobrecarregada, é destruída e o conteúdo vai para o Plano Astral. Dentro de outro espaço extradimensional (Mochila Prática de Heward, Buraco Portátil), destrói os dois e abre um portal para o Plano Astral. Ar para 10 minutos, dividido entre quem estiver dentro. Anotado na ficha: (63).' },
    { nome: 'Bracelete Astral dos Infernos', qtd: 1, categoria: 'magicos', notas: n('Bracelete Astral dos Infernos'), cargas: CARGAS_BRACELETE, magias: MAGIAS_BRACELETE },
    { nome: 'Frasco de algo vivo', qtd: 1, categoria: 'magicos', notas: n('Frasco de algo vivo') },
    { nome: 'Pergaminho de Necromancia (nível 5)', qtd: 1, categoria: 'consumiveis', notas: n('Pergaminho de Necromancia (nível 5)') },
    { nome: 'Pergaminho de Bola de Fogo (nível 3)', qtd: 1, categoria: 'consumiveis', notas: n('Pergaminho de Bola de Fogo (nível 3)') },
    { nome: 'Óleo (frasco)', qtd: 2, categoria: 'consumiveis', notas: n('Óleo (frasco)') },
    { nome: 'Cantil de água de coco', qtd: 1, categoria: 'consumiveis' },
    { nome: 'Ferramentas de Ladrão', qtd: 1, categoria: 'ferramentas' },
    { nome: 'Kit de Jogos', qtd: 1, categoria: 'ferramentas' },
    { nome: 'Varinha', qtd: 1, categoria: 'ferramentas', notas: n('Varinha') },
    { nome: 'Kit de Sacerdote', qtd: 1, categoria: 'diversos', notas: n('Kit de Sacerdote') },
    { nome: 'Casca de árvore (mapa)', qtd: 1, categoria: 'diversos' },
    { nome: 'Frasco de tinta lacrado', qtd: 1, categoria: 'diversos' },
    { nome: 'Cristais coloridos que brilham', qtd: 1, categoria: 'diversos' },
  ].map(limparItem);
}
const RECURSO_BRACELETE = { nome: 'Cargas do Bracelete Astral', texto: 'Bracelete', max: 10, gastavel: true, reset: 'nunca' };
// Bracelete: 10 cargas, volta 2d4+2 ao amanhecer (no app: no Descanso Longo, rolando ou pulando).
const CARGAS_BRACELETE = { max: 10, usados: 0, recupera: '2d4+2', quando: 'longo' };
const MAGIAS_BRACELETE = [
  { nome: 'Detectar o Bem e o Mal', ref: 'detectar-o-bem-e-o-mal', cargas: 1 },
  { nome: 'Proteção contra o Bem e o Mal', ref: 'protecao-contra-o-bem-e-o-mal', cargas: 1 },
  { nome: 'Repreensão Infernal', ref: 'repreensao-infernal', cargas: 1 },
  { nome: 'Esfera Flamejante', ref: 'esfera-flamejante', cargas: 2 },
  { nome: 'Círculo Mágico', ref: 'circulo-magico', cargas: 3 },
  { nome: 'Escudo de Fogo', ref: 'escudo-de-fogo', cargas: 4 },
  { nome: 'Dissipar o Bem e o Mal', ref: 'dissipar-o-bem-e-o-mal', cargas: 5 },
];
function exemploPandora() {
  const talento = 'Talento: Iniciado em Magia (Clérigo)';
  return limparPersonagem({
    nome: 'Pandora', classes: [{ id: 'mago', nome: 'Maga', nivel: 3, dadoVida: 6, subclasse: 'Adivinho' }],
    raca: 'Humana', antecedente: 'Personalizado', xp: 0,
    pvMax: 20, pv: 20, ca: 17, deslocamento: '9 m',
    atributos: { for: 21, des: 16, con: 14, int: 16, sab: 12, car: 8 },
    salvaguardas: { int: true, sab: true },
    pericias: { percepcao: 1, sobrevivencia: 1, arcanismo: 2, historia: 1, investigacao: 1 },
    atributoDestaque: 'des',
    recursos: [{ nome: 'Sorte', texto: 'Sorte', max: 2, dado: 20, gastavel: true, reset: 'longo' }],
    ataques: [
      { nome: 'Espada Longa', alcance: '1,5 m', tipo: 'Cortante', atributo: 'for', dano: '1d8' },
      { nome: 'Adaga', alcance: '6/18 m', tipo: 'Perfurante', atributo: 'des', dano: '1d4' },
      { nome: 'Arco Curto', alcance: '24/96 m', tipo: 'Perfurante', atributo: 'des', dano: '1d6' },
      { nome: 'Katana', alcance: '1,5 m', tipo: 'Cortante', atributo: 'des', dano: '1d4' },
      { nome: 'Katana', alcance: '1,5 m', tipo: 'Cortante', atributo: 'des', bonus: 1, dano: '1d12+1d4', bonusDano: 1 },
    ],
    conjuracao: { atributo: 'int', nivel: 3 },
    espacos: { 1: { max: 4, usados: 0 }, 2: { max: 2, usados: 0 } },
    magias: [
      { nome: 'Prestidigitação (V, S)', nivel: 0, ref: 'prestidigitacao' },
      { nome: 'Raio de Gelo (V, S)', nivel: 0, ataque: true, rolagem: '1d8', ref: 'raio-de-gelo' },
      { nome: 'Proteção Contra Lâminas', nivel: 0, preparada: false, ref: 'protecao-contra-laminas' },
      { nome: 'Orientação (V, S)', nivel: 0, rolagem: '1d4', ref: 'orientacao', notas: talento },
      { nome: 'Badalar Fúnebre (V, S)', nivel: 0, rolagem: '1d8', notas: talento },
      { nome: 'Trovão (S)', nivel: 0, rolagem: '1d6' },
      { nome: 'Convocar Familiar (V, S, M) - 10 PO', nivel: 1, preparada: false, ref: 'convocar-familiar' },
      { nome: 'Escudo Arcano (V, S)', nivel: 1, ref: 'escudo-arcano' },
      { nome: 'Faca de Gelo (S, M)', nivel: 1, ataque: true, rolagem: 'Dano: 1d10; Explosão: 2d6', ref: 'faca-de-gelo' },
      { nome: 'Orbe Cromático (V, S)', nivel: 1, ataque: true, rolagem: '3d8', ref: 'orbe-cromatico' },
      { nome: 'Mãos Flamejantes (V, S)', nivel: 1, rolagem: '3d6', ref: 'maos-flamejantes' },
      { nome: 'Escudo da Fé (V, S, M, C)', nivel: 1, ref: 'escudo-da-fe', notas: talento },
      { nome: 'Disco Flutuante de Tenser (V, S, M, R)', nivel: 1, preparada: false, ref: 'disco-flutuante' },
      { nome: 'Compreender Idiomas (V, S, M)', nivel: 1, preparada: false, ref: 'compreender-idiomas' },
      { nome: 'Mísseis Mágicos', nivel: 1, rolagem: '3×(1d4+1)', ref: 'misseis-magicos' },
      { nome: 'Imobilizar Pessoa', nivel: 2, salvaguarda: 'sab', ref: 'imobilizar-pessoa' },
      { nome: 'Passo Nebuloso', nivel: 2, ref: 'passo-nebuloso' },
    ],
    caracteristicas: caracteristicasPandora(),
    equipamentos: [...itensPandora(), ...pocoesPandora()],
    moedas: { po: 9, pp: 9 },
    textos: {
      caracteristicas: 'Bônus de Fábio:\nDestreza\n- Armaduras leves.\n- Espada longa / katanas.\n- Ferramentas de ladrão.\nConstituição\n- CON × Nível em PV temporários.\nInteligência\n- Kit de herbalismo (5 PO).\n- Kit de veneno (50 PO).\n- Kit de alquimista (50 PO).\nSabedoria\n- Kit de navegador (25 PO).\n\nHumana:\n- Após o Descanso Longo, ganho Inspiração Heroica.\n\nTalentos:\n- Sorte: rerrolar o d20, Proficiência × por dia.\n- Iniciado em Magia (Clérigo).\n\nMaga:\n- Recuperação Arcana (recupero espaços de magia até nível/2).\n- Adivinho: metade do ouro e do tempo para copiar magias de Adivinhação.\n- Presságios: influencia jogadas de ataque, salvaguardas e testes.',
      profArmas: 'Armas simples.',
      profFerramentas: 'Ferramentas de calígrafo.',
      idiomas: 'Comum, Élfico, Pequenino.',
      equipamento: '4 Adagas\n1 espada longa\n1 ferramentas de ladrão\n1 arco curto\n1 pergaminho de necromancia lvl 5.\n1 pergaminho de bola de fogo lvl 3.\n1 bracelete de alguém do navio.\n1 kit de jogos\n1 kit de sacerdote\n1 armadura de couro batido\n1 frasco de água com gás (ação bônus 1d4 PV temp.)\n1 cantil de água de coco.\nCasca de árvore (mapa).\n1 frasco de tinta lacrado.\n2 frascos de gosma de mana\n1 frasco de algo vivo\n2 frascos de 20 litros de água gaseificada.\n3 frascos de 20 litros de gosma de mana.\n1 varinha.\n2 frascos de óleo.\n1 cristais coloridos que brilham.\n\nBracelete com ação.\n\n12.\n\nPoção de cura maior 2 (4d4+4)\nPoção de visão no escuro 0 (1 hora)\nVeneno avançado 1 (3d4 veneno)\nPoção do crescimento 1\nPoção de escalada 2\nGristaline 1\n\n8 poções de cura na bag.\n\nCinto de poções:\n0 Poção de visão no escuro.\n1 veneno avançado\n1 óleo escorregadio\n0 Resistência a elementos (ácido)\n1 poção de cura (2d4+2)\n2 cura maior (4d4+4)\n\nBag of holding (63)',
      ideais: 'BAG OF HOLDING (Mochila de Carga)\nItem Maravilhoso, Incomum\nEsta mochila tem um espaço interior consideravelmente maior do que as suas dimensões exteriores — aproximadamente 2 pés quadrados (60 cm de lado) e 4 pés (1,2 m) de profundidade no interior. A mochila pode suportar até 500 libras (cerca de 225 kg), não excedendo um volume de 64 pés cúbicos (cerca de 1,8 metros cúbicos). A mochila pesa 5 libras (cerca de 2,25 kg), independentemente do seu conteúdo. Retirar um item da mochila requer uma ação Utilizar (Utilize).\nSe a mochila for sobrecarregada, perfurada ou rasgada, ela é destruída e o seu conteúdo é espalhado pelo Plano Astral. Se a mochila for virada do avesso, o seu conteúdo cai intacto, mas a mochila deve ser desvirada para a posição normal antes de poder ser usada novamente. A mochila contém ar suficiente para 10 minutos de respiração, divididos pelo número de criaturas que estejam a respirar no seu interior.\nColocar uma Mochila de Carga (Bag of Holding) dentro de um espaço extradimensional criado por uma Mochila Prática de Heward (Heward\'s Handy Haversack), um Buraco Portátil (Portable Hole) ou item semelhante destrói instantaneamente ambos os itens e abre um portal para o Plano Astral. O portal origina-se onde um item foi colocado dentro do outro. Qualquer criatura dentro de uma Esfera de 10 pés (3 metros) de raio centrada no portal é sugada através dele para um local aleatório no Plano Astral. Em seguida, o portal fecha-se. O portal é de sentido único e não pode ser reaberto.',
      notas: 'Nobre de Aurora Dourada: Arthur.\n\nRuana',
    },
  });
}

// Lê o que foi importado: um personagem, uma lista ou o backup inteiro do app.
function lerImportacao(dados) {
  let lista;
  if (Array.isArray(dados)) lista = dados;
  else if (dados && Array.isArray(dados.personagens)) lista = dados.personagens;
  else if (dados && typeof dados === 'object' && dados.atributos) lista = [dados];
  else throw new Error('Esse arquivo não é uma ficha.');
  const limpos = lista.filter(x => x && typeof x === 'object').map(limparPersonagem);
  if (!limpos.length) throw new Error('Esse arquivo não tem nenhuma ficha.');
  return limpos;
}

if (typeof module !== 'undefined') {
  module.exports = {
    limparRoguelike, descansarRoguelike,
    ATRIBUTOS, NOME_ATRIBUTO, PERICIAS, COLUNAS_PERICIAS, NIVEIS_PERICIA, DADOS_DE_VIDA, MOEDAS, TEXTOS, TEXTOS_FINAIS, ORDINAIS,
    modificador, proficiencia, comSinal, modDe, profDe, salvaguarda, pericia, iniciativa, percepcaoPassiva,
    bonusAtaque, exprDano, ataqueMagia, cdMagia, exprMagia, TIPOS_ESPACOS, espacosPorTipo,
    TIPOS_ARMADURA, maxDestreza, classeArmaduraDe, TIPOS_DESLOCAMENTO, deslocamentoDe, metros, lerMetros,
    fotoDoNivel, guardarFoto, fotoAnterior, voltarParaFoto, conjuracaoDe, subclasseDe, contadoresDasClasses, ehAasimar, repararAasimar, contadoresDaEspecie, contadoresDe, qtdManobras, sincronizarContadores, restanteRecurso, textoRecurso, descansarRecursos, limparRecurso, CATEGORIAS_ITEM, MAX_SINTONIZADOS, limparItem, sintonizados,
    nivelTotal, textoDadosDeVida, classeENivelDe, acharClasse, ESPACOS_COMPLETO, escalarEspaco, espacosDasClasses, aplicarEspacos,
    ganhaAumento, aplicarAumento, escalaTruque, escalarDados, sofrerDano, curar, dadosDeVidaRestantes, descansoLongo,
    mediaDadoVida, ganhoDeNivel, novoPersonagem, limparPersonagem, limparAtaque, limparMagia, exemploPandora, pocoesPandora, itensPandora, DESCRICOES_POCOES, CATALOGO_POCOES, pocaoDoCatalogo, textoPocao, ehBebida, AMPOLAS_GARRAFAO, AMPOLAS_FRASCO, GARRAFOES, NOTAS_ITENS_PANDORA, RECURSO_BRACELETE, CARGAS_BRACELETE, MAGIAS_BRACELETE, limparCargas, lerImportacao,
  };
}
