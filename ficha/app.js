// Ficha de Personagem: a interface. Desenha as páginas, liga os toques, rola os dados
// (com o parser do Rolador, ../js/logica.js) e salva tudo no localStorage.
'use strict';

const VERSAO_FICHA = '25';

// ---------- 1. Ajudantes ----------
const $ = (id) => document.getElementById(id);
function el(tag, classe = '', conteudo = null) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (conteudo !== null) e.textContent = conteudo;
  return e;
}

// Ícones desenhados aqui mesmo (sem arquivos de imagem). "traco" = só contorno.
const ICONES = {
  pasta: { d: ['M2 6.5A2.5 2.5 0 0 1 4.5 4H9l2.2 2.2h8.3A2.5 2.5 0 0 1 22 8.7v9.8a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 18.5z'] },
  lixeira: { d: ['M9 2.5h6l1 2h4.5v2.5h-17V4.5H8z', 'M5.5 8.5h13l-1.1 12.2a1.5 1.5 0 0 1-1.5 1.3H8.1a1.5 1.5 0 0 1-1.5-1.3z'] },
  pontos: { d: ['M12 2a2.3 2.3 0 1 0 0 4.6A2.3 2.3 0 1 0 12 2z', 'M12 9.7a2.3 2.3 0 1 0 0 4.6a2.3 2.3 0 1 0 0-4.6z', 'M12 17.4a2.3 2.3 0 1 0 0 4.6a2.3 2.3 0 1 0 0-4.6z'] },
  fechar: { d: ['M6 6l12 12', 'M18 6L6 18'], traco: true },
  lapis: { d: ['M4 20h4L20 8l-4-4L4 16z', 'M13 7l4 4'], traco: true },
};
function icone(nome) {
  const ns = 'http://www.w3.org/2000/svg';
  const def = ICONES[nome];
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'ic' + (def.traco ? ' traco' : ''));
  svg.setAttribute('aria-hidden', 'true');
  for (const d of def.d) {
    const t = document.createElementNS(ns, 'path');
    t.setAttribute('d', d);
    svg.append(t);
  }
  return svg;
}
document.querySelectorAll('[data-icone]').forEach(i => i.replaceWith(icone(i.dataset.icone)));

// localStorage pode falhar (modo anônimo, memória cheia), então sempre com try/catch.
function ler(chave, padrao) {
  try { const v = localStorage.getItem(chave); return v === null ? padrao : JSON.parse(v); }
  catch { return padrao; }
}
function gravar(chave, valor) {
  try { localStorage.setItem(chave, JSON.stringify(valor)); return true; }
  catch { return false; }
}

// No APK (Capacitor) usa os recursos do celular; no navegador, os do navegador.
function nativo() {
  const C = window.Capacitor;
  return C && C.isNativePlatform && C.isNativePlatform() ? C.Plugins : null;
}
function vibrar() {
  const p = nativo();
  if (p && p.Haptics) { p.Haptics.impact({ style: 'LIGHT' }).catch(() => {}); return; }
  if (navigator.vibrate) navigator.vibrate(15);
}

// Mensagem rápida embaixo (com um botão opcional, como "Desfazer").
let avisoTimer = null;
function avisar(texto, acao = null, aoAgir = null) {
  let barra = $('snackbar');
  if (!barra) { barra = el('div', 'snackbar'); barra.id = 'snackbar'; barra.setAttribute('role', 'status'); document.body.append(barra); }
  barra.replaceChildren(el('span', '', texto));
  if (acao) {
    const b = el('button', '', acao);
    b.addEventListener('click', () => { esconderAviso(); aoAgir(); });
    barra.append(b);
  }
  barra.classList.add('visivel');
  // Tocar no texto do aviso fecha (o botão, como Desfazer, continua funcionando).
  barra.onclick = (ev) => { if (!ev.target.closest('button')) esconderAviso(); };
  clearTimeout(avisoTimer);
  avisoTimer = setTimeout(esconderAviso, 3000);   // no máximo 3 segundos
}
// Tocar em qualquer outra parte da tela fecha o aviso.
document.addEventListener('pointerdown', (ev) => {
  const b = $('snackbar');
  if (b && b.classList.contains('visivel') && !b.contains(ev.target)) esconderAviso();
}, true);
// Começou a digitar numa janela (folha ou diálogo): o aviso sai da frente.
document.addEventListener('focusin', (ev) => { if (ev.target.closest && ev.target.closest('#folha, .dialogo')) esconderAviso(); });
function esconderAviso() { const b = $('snackbar'); if (b) b.classList.remove('visivel'); }

// ---------- 2. Estado (o que fica salvo) ----------
const CHAVE = 'ficha.personagens', CHAVE_ATUAL = 'ficha.atual', CHAVE_LIXEIRA = 'ficha.lixeira', CHAVE_PAGINA = 'ficha.pagina';

function carregarLista(chave) {
  const v = ler(chave, null);
  return Array.isArray(v) ? v.map(limparPersonagem) : null;
}
let personagens = carregarLista(CHAVE);
let pandoraNova = null, migrouPocoes = false;
if (!personagens || !personagens.length) personagens = [exemploPandora()];   // primeira vez: a Pandora de exemplo
else if (!ler('ficha.pandora3', false) && !personagens.some(x => /^pandora$/i.test(x.nome) && x.nivel >= 3)) {
  // Uma vez só: quem já usava o app ganha a Pandora nível 3 ao lado das fichas que tem (nada é apagado).
  pandoraNova = exemploPandora();
  personagens.push(pandoraNova);
}
gravar('ficha.pandora3', true);
// Uma vez só: a Pandora nível 3 já instalada ganha as poções e os itens organizados por aba,
// as descrições das poções e as magias do Iniciado em Magia marcadas (sem apagar nada dela).
if (!ler('ficha.pandoraItens2', false)) {
  const curtas = ['', 'Cura 2d4+2', 'Cura 4d4+4', '3d4 de veneno', '1 hora'];
  for (const x of personagens) {
    if (!/^pandora$/i.test(x.nome) || x.nivel < 3) continue;
    if (!x.equipamentos.some(i => i.categoria === 'pocoes')) x.equipamentos.push(...pocoesPandora());
    for (const i of x.equipamentos) if (i.categoria === 'pocoes' && DESCRICOES_POCOES[i.nome] && curtas.includes(i.notas)) i.notas = DESCRICOES_POCOES[i.nome];
    if (!x.equipamentos.some(i => i.categoria !== 'pocoes')) x.equipamentos.unshift(...itensPandora());
    for (const m of x.magias) if (/^(Orientação|Badalar Fúnebre|Escudo da Fé)/.test(m.nome) && !m.notas) m.notas = 'Talento: Iniciado em Magia (Clérigo)';
    migrouPocoes = true;
  }
  gravar('ficha.pandoraItens2', true);
}
// Uma vez só: as poções ganham as descrições novas (lista do jogador), sem mexer em anotações próprias.
if (!ler('ficha.pocoes3', false)) {
  const antigas = new Set(['', 'Cura 2d4+2', 'Cura 4d4+4', '3d4 de veneno', '1 hora',
    'Comum. Ao beber, você recupera 2d4 + 2 Pontos de Vida. O líquido vermelho brilha quando agitado.',
    'Incomum. Ao beber, você recupera 4d4 + 4 Pontos de Vida. O líquido vermelho brilha quando agitado.',
    'Comum. Por 1 hora, você ganha Deslocamento de Escalada igual ao seu Deslocamento e tem Vantagem nos testes de Força (Atletismo) para escalar.',
    'Incomum. Por 10 minutos, você recebe o efeito "aumentar" da magia Aumentar/Reduzir (sem precisar de Concentração).',
    'Incomum. Por 1 hora, você tem Resistência a dano Ácido.',
    'Incomum. Passar o óleo leva 10 minutos: uma criatura Média ou menor (com o que veste e carrega) recebe o efeito de Movimentação Livre por 8 horas. Ou derrame no chão (ação Usar Magia): cobre um quadrado de 3 m com o efeito de Graxa por 8 horas.',
    'Visão no Escuro por 1 hora.',
    'Veneno para arma: 3d4 de dano Venenoso.',
  ]);
  for (const x of personagens) for (const i of x.equipamentos) {
    if (i.categoria !== 'pocoes') continue;
    if (i.nome === 'Poção do Crescimento') { i.nome = 'Poção de Crescimento'; migrouPocoes = true; }
    const c = pocaoDoCatalogo(i.nome);
    if (c && antigas.has(i.notas)) { i.notas = DESCRICOES_POCOES[i.nome] || textoPocao(c); migrouPocoes = true; }
  }
  gravar('ficha.pocoes3', true);
}
// Uma vez só: equipamento da Pandora organizado (lista das anotações). Gosma de mana e água com gás
// viram ampolas (120 ml, como a Poção de Cura) na aba Poções; nada que não esteja na lista é apagado.
if (!ler('ficha.pandoraItens3', false)) {
  for (const x of personagens) {
    if (!/^pandora$/i.test(x.nome)) continue;
    const eq = x.equipamentos;
    const achar = (re) => eq.find(i => re.test(i.nome));
    const tirar = (re) => { let q = 0; for (let k = eq.length - 1; k >= 0; k--) if (eq[k].categoria !== 'pocoes' && re.test(eq[k].nome)) { q += eq[k].qtd; eq.splice(k, 1); } return q; };
    tirar(/^Bracelete com ação$/i);
    const br = achar(/^Bracelete de alguém do navio/i) || achar(/^Bracelete Astral/i);
    if (br) { br.nome = 'Bracelete Astral dos Infernos'; br.categoria = 'magicos'; if (!br.notas) br.notas = NOTAS_ITENS_PANDORA[br.nome]; }
    const oleo = achar(/^Frasco de óleo$/i);
    if (oleo) oleo.nome = 'Óleo (frasco)';
    const vivo = achar(/^Frasco de algo vivo/i);
    if (vivo) vivo.categoria = 'magicos';
    const vara = achar(/^Varinha$/i);
    if (vara) vara.categoria = 'ferramentas';
    for (const i of eq) if (!i.notas && NOTAS_ITENS_PANDORA[i.nome]) i.notas = NOTAS_ITENS_PANDORA[i.nome];
    // Garrafões de 20 L e frascos de 500 ml → ampolas na aba Poções.
    const mana20 = tirar(/^Frascos? de 20 litros de gosma de mana/i), gas20 = tirar(/^Frascos? de 20 litros de água gaseificada/i);
    const mana = tirar(/^Frascos? de gosma de mana/i), gas = tirar(/^Frascos? de água com gás/i);
    const pocao = (nome, qtd, local) => {
      if (!qtd || eq.some(i => i.categoria === 'pocoes' && i.nome === nome && i.local === local)) return;
      eq.push(limparItem({ nome, qtd, categoria: 'pocoes', local, notas: DESCRICOES_POCOES[nome] }));
    };
    pocao('Gosma de Mana', mana * AMPOLAS_FRASCO, 'Mochila de Carga');
    pocao('Água com Gás', gas * AMPOLAS_FRASCO, 'Mochila de Carga');
    pocao('Gosma de Mana', mana20 * AMPOLAS_GARRAFAO, GARRAFOES);
    pocao('Água com Gás', gas20 * AMPOLAS_GARRAFAO, GARRAFOES);
    migrouPocoes = true;
  }
  gravar('ficha.pandoraItens3', true);
}
// Uma vez só: o Bracelete Astral ganha cargas e magias próprias (página Itens mágicos);
// o contador antigo "Cargas do Bracelete Astral" sai dos recursos (as cargas gastas passam para o item).
if (!ler('ficha.braceleteMagias', false)) {
  for (const x of personagens) {
    const br = x.equipamentos.find(i => /^Bracelete Astral dos Infernos/i.test(i.nome));
    if (!br) continue;
    const velho = x.recursos.findIndex(r => /^Cargas do Bracelete/i.test(r.nome));
    const usados = velho >= 0 ? x.recursos[velho].usados : 0;
    if (velho >= 0) x.recursos.splice(velho, 1);
    if (!br.cargas) br.cargas = limparCargas({ ...CARGAS_BRACELETE, usados });
    if (!br.magias) br.magias = structuredClone(MAGIAS_BRACELETE);
    migrouPocoes = true;
  }
  gravar('ficha.braceleteMagias', true);
}
// Uma vez só (v19): editar o item apagava as cargas e as magias do Bracelete Astral; devolve.
if (!ler('ficha.braceleteMagias2', false)) {
  for (const x of personagens) {
    const br = x.equipamentos.find(i => /^Bracelete Astral/i.test(i.nome));
    if (!br) continue;
    if (!br.cargas) { br.cargas = limparCargas(CARGAS_BRACELETE); migrouPocoes = true; }
    if (!br.magias) { br.magias = structuredClone(MAGIAS_BRACELETE); migrouPocoes = true; }
  }
  gravar('ficha.braceleteMagias2', true);
}
// Uma vez só (v23): fichas que já existiam ganham os contadores da classe e da subclasse
// (Surto de Ação, Indomável, Dados de Superioridade...). Os que já existem só têm o máximo ajustado.
if (!ler('ficha.contadores1', false)) {
  for (const x of personagens) {
    const antes = JSON.stringify(x.recursos);
    x.recursos = sincronizarContadores(x.recursos, contadoresDasClasses(x.classes, DADOS5E));
    if (JSON.stringify(x.recursos) !== antes) migrouPocoes = true;
  }
  gravar('ficha.contadores1', true);
}
// Uma vez só (v25): Aasimar ganha as três formas da Revelação Celestial (cada uma na Ação Bônus)
// e os contadores Mãos Curativas e Revelação Celestial.
if (!ler('ficha.aasimar1', false)) {
  const esp = DADOS5E.especies.find(e => e.id === 'aasimar');
  for (const x of personagens) {
    if (!esp || !x.caracteristicas.some(c => c.nome === 'Revelação Celestial')) continue;
    const origem = (x.caracteristicas.find(c => c.nome === 'Revelação Celestial') || {}).origem || 'Espécie: Aasimar';
    for (const t of esp.tracos) {
      const ja = x.caracteristicas.find(c => c.nome === t.nome);
      if (!ja && ['Asas Celestiais', 'Radiância Interior', 'Manto Necrótico'].includes(t.nome)) x.caracteristicas.push({ nome: t.nome, origem, descricao: t.descricao });
      else if (t.nome === 'Mãos Curativas') ja.descricao = t.descricao;
    }
    x.recursos = sincronizarContadores(x.recursos, contadoresDaEspecie(x));
    migrouPocoes = true;
  }
  gravar('ficha.aasimar1', true);
}
let lixeira = carregarLista(CHAVE_LIXEIRA) || [];
let p = pandoraNova || personagens.find(x => x.id === ler(CHAVE_ATUAL, '')) || personagens[0];

function salvar() {
  const ok = gravar(CHAVE, personagens) && gravar(CHAVE_ATUAL, p.id) && gravar(CHAVE_LIXEIRA, lixeira);
  if (!ok) avisar('Não consegui salvar: a memória do navegador está cheia.');
  if (typeof aoSalvarSincronia === 'function') aoSalvarSincronia();   // sincronia.js
}
if (pandoraNova || migrouPocoes) salvar();
// Para os campos de texto: salva um pouco depois de parar de digitar.
let salvarTimer = null;
function salvarDepois() { clearTimeout(salvarTimer); salvarTimer = setTimeout(salvar, 400); }
window.addEventListener('pagehide', () => { clearTimeout(salvarTimer); salvar(); });

// Muda algo no personagem e oferece "Desfazer" (volta a cópia de antes).
function comDesfazer(mensagem, mudar, aoDesfazer) {
  const antes = structuredClone(p);
  const alvo = p;                      // o Desfazer só vale para este personagem
  mudar();
  salvar();
  desenhar();
  avisar(typeof mensagem === 'function' ? mensagem() : mensagem, 'Desfazer', () => {
    const i = personagens.indexOf(alvo);
    if (i < 0 || p !== alvo) return;
    personagens[i] = antes;
    p = antes;
    salvar();
    desenhar(true);
    if (aoDesfazer) aoDesfazer();
  });
}

// ---------- 3. Botão voltar do celular ----------
// Cada janela por cima (folha, menu) é uma "camada" com uma entrada no histórico do
// navegador; assim o botão voltar do Android fecha a janela em vez de sair do app.
const camadas = [];
let depoisDeVoltar = null;
const focosAntes = [];   // o botão que abriu cada camada recebe o foco de volta ao fechar
function abrirCamada(fechar) {
  if (typeof cancelarGesto === 'function') cancelarGesto();
  focosAntes[camadas.length] = document.activeElement;
  camadas.push(fechar);
  history.pushState({ camada: camadas.length }, '');
}
const voltar = () => history.back();
// O toque age no "soltar o dedo"; o "click" que o navegador manda logo depois cai no que estiver
// embaixo do dedo. Se o toque abriu uma lista ou janela, esse click não pode escolher nada nela
// (ex.: "+ Nova magia" abria direto a primeira magia da lista).
let engolirAte = 0, engolirExceto = null;
function engolirCliqueFora(no) { engolirAte = performance.now() + 600; engolirExceto = no; }
document.addEventListener('click', (ev) => {
  if (!engolirAte) return;
  const valendo = ev.isTrusted && performance.now() < engolirAte;
  const fora = !(engolirExceto && engolirExceto.isConnected && engolirExceto.contains(ev.target));
  engolirAte = 0; engolirExceto = null;
  if (valendo && fora) { ev.stopPropagation(); ev.preventDefault(); }
}, true);
// Toque duplo num botão que fecha a janela: o segundo toque não vale no que estava embaixo.
// Só vale para toques de verdade (não para cliques feitos pelo código, como baixar o arquivo)
// e só no que já estava aberto embaixo: uma janela nova (mais camadas) recebe o toque normal.
let semCliqueAte = 0, camadasAoFechar = 0;
document.addEventListener('click', (ev) => {
  if (!ev.isTrusted || performance.now() >= semCliqueAte || camadas.length > camadasAoFechar) return;
  if (ev.target.closest('.snackbar')) return;
  ev.stopPropagation(); ev.preventDefault();
}, true);
window.addEventListener('popstate', (ev) => {
  const nivel = (ev.state && ev.state.camada) || 0;
  if (camadas.length > nivel) { semCliqueAte = performance.now() + 250; camadasAoFechar = nivel; cancelarGesto(); }
  while (camadas.length > nivel) camadas.pop()();
  const foco = focosAntes[camadas.length];
  focosAntes.length = camadas.length;
  // (campo de texto não: no celular abriria o teclado sozinho)
  if (foco && foco.isConnected && foco.focus && !/^(INPUT|TEXTAREA|SELECT)$/.test(foco.tagName)) try { foco.focus({ preventScroll: true }); } catch { /* sem foco */ }
  if (depoisDeVoltar) { const f = depoisDeVoltar; depoisDeVoltar = null; f(); }
});
if (history.state && history.state.camada > 0) history.go(-history.state.camada);

// ---------- 4. Páginas (arrastar para o lado, sem fim) ----------
// As páginas ficam numa roda: depois da última vem a primeira (e antes da primeira, a
// última). Cada página é posicionada com transform; o dedo arrasta na horizontal e a
// rolagem vertical dentro da página continua sendo a do navegador (touch-action: pan-y).
const paginas = $('paginas');
const PAGINAS = [...paginas.children];
const N_PAGINAS = PAGINAS.length;
let paginaIdx = 0;
let arrasto = 0;          // quanto o dedo já puxou (px)
let fimDoArrasto = -1e9;  // quando o último arrasto acabou: o "clique" logo depois não vale
const paginaAtual = () => paginaIdx;

// Distância (em páginas) de "i" até a atual, pelo caminho mais curto da roda.
function distanciaPagina(i) {
  let d = i - paginaIdx;
  if (d > N_PAGINAS / 2) d -= N_PAGINAS;
  if (d <= -N_PAGINAS / 2) d += N_PAGINAS;
  return d;
}
let larguraPaginas = 0;
function posicionarPaginas(animar, soMover = false) {
  const w = soMover && larguraPaginas ? larguraPaginas : (larguraPaginas = paginas.clientWidth);
  PAGINAS.forEach((pg, i) => {
    const d = distanciaPagina(i);
    if (soMover && Math.abs(d) > 1) return;                            // durante o arrasto: só as 3 da tela
    pg.style.transition = animar ? 'transform .3s cubic-bezier(.2,.75,.25,1)' : 'none';
    pg.style.transform = `translate3d(${d * w + arrasto}px,0,0)`;
    if (soMover) return;
    pg.style.visibility = Math.abs(d) <= 1 ? 'visible' : 'hidden';   // só a atual e as vizinhas
    pg.classList.toggle('perto', Math.abs(d) <= 1);
    pg.setAttribute('aria-hidden', String(d !== 0));
  });
}
function irParaPagina(i, animar = true) {
  paginaIdx = ((i % N_PAGINAS) + N_PAGINAS) % N_PAGINAS;
  arrasto = 0;
  desenharPagina(paginaIdx);   // se estava "suja", fica pronta antes de aparecer
  if (paginasSujas.size) agendarPaginas();   // e as novas vizinhas no tempo livre
  if (typeof desenharBarraSelecao === 'function') desenharBarraSelecao();
  posicionarPaginas(animar);
  marcarPonto();
  marcarAbas();
  gravar(CHAVE_PAGINA, paginaIdx);
}
let pontosTimer = null;
function marcarPonto() {
  const pontos = $('pontos');
  [...pontos.children].forEach((b, i) => b.classList.toggle('ativo', i === paginaIdx));
  pontos.classList.add('visivel');
  clearTimeout(pontosTimer);
  pontosTimer = setTimeout(() => pontos.classList.remove('visivel'), 1400);
}
PAGINAS.forEach((pg, i) => {
  const b = el('button');
  b.setAttribute('aria-label', pg.getAttribute('aria-label'));
  b.addEventListener('click', () => irParaPagina(i));
  $('pontos').append(b);
});

// ---------- 4b. Abas de baixo (Ficha, Combate, Magias, Diário) e sub-abas ----------
const GRUPOS = [
  ['ficha', [['pg-principal', 'Resumo'], ['pg-pericias', 'Perícias']]],
  ['combate', [['pg-ataques', 'Ataques'], ['pg-acoes', 'Ações']]],
  ['magias', [['pg-magias', 'Magias'], ['pg-itens-magicos', 'Itens mágicos']]],
  ['diario', [['pg-detalhes', 'Detalhes'], ['pg-equipamento', 'Equipamento'], ['pg-galeria', 'Galeria']]],
];
const idxDe = (id) => PAGINAS.indexOf($(id));
const grupoDaPagina = (i) => GRUPOS.find(([, ps]) => ps.some(([id]) => idxDe(id) === i));
const ultimaDoGrupo = {};
let grupoDesenhado = '';
function marcarAbas() {
  const g = grupoDaPagina(paginaIdx);
  if (!g) return;
  ultimaDoGrupo[g[0]] = paginaIdx;
  for (const b of $('abas').querySelectorAll('[data-grupo]')) {
    const ativo = b.dataset.grupo === g[0];
    b.classList.toggle('ativo', ativo);
    if (ativo) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  const seg = $('segmento');
  if (grupoDesenhado !== g[0]) {
    grupoDesenhado = g[0];
    seg.replaceChildren(...g[1].map(([id, nome]) => {
      const b = el('button', '', nome);
      b.type = 'button';
      b.dataset.pagina = id;
      b.addEventListener('click', () => irParaPagina(idxDe(id), Math.abs(distanciaPagina(idxDe(id))) <= 1));
      return b;
    }));
    seg.classList.toggle('so-um', g[1].length < 2);
  }
  for (const b of seg.children) b.classList.toggle('ativo', idxDe(b.dataset.pagina) === paginaIdx);
}
for (const b of $('abas').querySelectorAll('[data-grupo]')) {
  b.addEventListener('click', () => {
    const g = GRUPOS.find(([n]) => n === b.dataset.grupo);
    const alvo = ultimaDoGrupo[g[0]] !== undefined ? ultimaDoGrupo[g[0]] : idxDe(g[1][0][0]);
    if (alvo === paginaIdx) { PAGINAS[alvo].scrollTo({ top: 0, behavior: 'smooth' }); return; }
    irParaPagina(alvo, Math.abs(distanciaPagina(alvo)) <= 1);
  });
}
// APK só da Ficha (scripts/copiar-ficha.js marca <html data-sozinha="1">): sem o Rolador junto,
// então sai o botão d20 e o atalho do menu.
const FICHA_SOZINHA = document.documentElement.dataset.sozinha === '1';
if (FICHA_SOZINHA) {
  $('abrir-rolador').remove();
  document.querySelectorAll('[data-menu="rolador"]').forEach(b => b.remove());
} else $('abrir-rolador').addEventListener('click', () => irParaApp('../index.html'));
// O aviso (snackbar) e a barra de seleção da Galeria ficam logo acima da barra de baixo:
// mede a altura de verdade (muda com o tamanho da letra do celular e a barra de gestos).
new ResizeObserver(() => document.documentElement.style.setProperty('--altura-abas', $('abas').offsetHeight + 'px')).observe($('abas'));
// Tocar no nome (barra de cima) troca o nome.
$('titulo').setAttribute('role', 'button');
$('titulo').tabIndex = 0;
$('titulo').addEventListener('click', () => editarNome());

let gesto = null;   // { id, x, y, t, modo: null | 'h' | 'v' }
paginas.addEventListener('pointerdown', (ev) => {
  if (ev.pointerType === 'mouse' && ev.button !== 0) return;
  if (arrasto) { arrasto = 0; posicionarPaginas(false); }
  // Começou na borda da tela: é o gesto de voltar do Android, não troca de página.
  if (ev.pointerType !== 'mouse' && (ev.clientX < 24 || ev.clientX > window.innerWidth - 24)) { gesto = null; return; }
  gesto = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, t: performance.now(), modo: null };
});
paginas.addEventListener('pointermove', (ev) => {
  if (!gesto || ev.pointerId !== gesto.id) return;
  if (ev.pointerType === 'mouse' && !ev.buttons) { cancelarGesto(); return; }   // soltou fora e voltou
  const dx = ev.clientX - gesto.x, dy = ev.clientY - gesto.y;
  if (!gesto.modo) {
    // Decide o rumo no começo: mais de lado que de cima a baixo = trocar de página.
    if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      gesto.modo = 'h';
      try { paginas.setPointerCapture(ev.pointerId); } catch { /* sem captura: segue igual */ }
      // As vizinhas vão aparecer: se alguma está "suja", desenha agora.
      desenharPagina((paginaIdx + 1) % N_PAGINAS);
      desenharPagina((paginaIdx + N_PAGINAS - 1) % N_PAGINAS);
    } else if (Math.abs(dy) > 12) gesto.modo = 'v';
  }
  if (gesto.modo === 'h') {
    arrasto = dx;
    posicionarPaginas(false, true);
  }
});
function soltarGesto(ev) {
  if (!gesto || ev.pointerId !== gesto.id) return;
  // Cancelado pelo sistema (gesto de voltar, notificação...): volta para a página em que estava.
  if (ev.type === 'pointercancel') { fimDoArrasto = performance.now(); cancelarGesto(); return; }
  if (gesto.modo === 'h') {
    fimDoArrasto = performance.now();
    const dx = ev.clientX - gesto.x;
    const velocidade = dx / Math.max(1, performance.now() - gesto.t);   // px por ms
    const w = paginas.clientWidth;
    arrasto = 0;
    if (dx < -w * 0.2 || velocidade < -0.45) irParaPagina(paginaIdx + 1);
    else if (dx > w * 0.2 || velocidade > 0.45) irParaPagina(paginaIdx - 1);
    else posicionarPaginas(true);
  }
  gesto = null;
}
// Soltar em qualquer lugar (até por cima de um diálogo que acabou de abrir) encerra o gesto.
window.addEventListener('pointerup', soltarGesto);
window.addEventListener('pointercancel', soltarGesto);
// Abriu uma janela por cima (folha, diálogo, menu): o gesto que estava começando não vale mais.
function cancelarGesto() {
  gesto = null;
  if (arrasto) { arrasto = 0; posicionarPaginas(true); }
}
// Depois de arrastar, o toque não vale como clique (não rola dado sem querer).
paginas.addEventListener('click', (ev) => {
  if (performance.now() - fimDoArrasto < 150) { ev.stopPropagation(); ev.preventDefault(); }
}, true);
// Setas do teclado (no computador) também passam as páginas.
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && camadas.length) { ev.preventDefault(); voltar(); return; }   // Esc fecha a janela de cima
  if (camadas.length || /input|textarea|select/i.test(document.activeElement.tagName)) return;
  if (ev.key === 'ArrowRight') irParaPagina(paginaIdx + 1);
  if (ev.key === 'ArrowLeft') irParaPagina(paginaIdx - 1);
});
// Mudou o tamanho: reposiciona; encaixa os textos de novo só se a LARGURA mudou (o teclado
// do celular muda só a altura).
let larguraObservada = 0;
let fichaPronta = false;
new ResizeObserver(() => {
  posicionarPaginas(false);
  if (paginas.clientWidth === larguraObservada) return;
  larguraObservada = paginas.clientWidth;
  if (!fichaPronta) return;            // os outros arquivos ainda estão carregando (inicio.js desenha)
  for (let i = 0; i < DESENHOS.length - 1; i++) paginasSujas.add(i);
  desenharPagina(paginaIdx);
  agendarPaginas();
}).observe(paginas);
// A caixa das páginas nunca rola sozinha (o navegador tenta, ao focar um campo de uma página
// vizinha): se rolar, volta e mostra a página daquele campo.
paginas.addEventListener('scroll', () => {
  if (!paginas.scrollLeft && !paginas.scrollTop) return;
  paginas.scrollLeft = 0;
  paginas.scrollTop = 0;
});
paginas.addEventListener('focusin', (ev) => {
  const pg = ev.target.closest('.pagina');
  const i = PAGINAS.indexOf(pg);
  if (i >= 0 && i !== paginaIdx) irParaPagina(i, false);
});

// ---------- 5. Tocar e segurar ----------
// Tocar faz a ação principal (quase sempre rolar); segurar meio segundo abre a edição.
function tocavel(no, aoTocar, aoSegurar = null) {
  no.classList.add('tocavel');
  // O toque vale no "soltar o dedo" (pointerup): logo depois de passar a página com um
  // arrasto rápido, o Android/Chrome às vezes não gera o "click", mas o pointerup chega.
  let timer = null, segurou = false, apertado = false, mexeu = false, x0 = 0, y0 = 0;
  // Segurando: depois de um instante a caixa escurece aos poucos até abrir a edição.
  let timerVisual = null;
  const cancelar = () => { clearTimeout(timer); clearTimeout(timerVisual); no.classList.remove('segurando'); };
  no.addEventListener('pointerdown', (ev) => {
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    segurou = false; mexeu = false; apertado = true; x0 = ev.clientX; y0 = ev.clientY;
    if (aoSegurar) {
      timerVisual = setTimeout(() => no.classList.add('segurando'), 120);
      timer = setTimeout(() => { segurou = true; no.classList.remove('segurando'); vibrar(); aoSegurar(); }, 500);
    }
  });
  no.addEventListener('pointermove', (ev) => { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 12) { mexeu = true; cancelar(); } });
  no.addEventListener('pointerup', (ev) => {
    cancelar();
    const valeu = apertado && !segurou && !mexeu && performance.now() - fimDoArrasto > 150;
    apertado = false;
    if (valeu) { engolirCliqueFora(no); aoTocar(ev); }
  });
  for (const tipo of ['pointercancel', 'pointerleave']) no.addEventListener(tipo, () => { cancelar(); apertado = false; });
  // O "click" só vale quando vem do teclado (Enter/Espaço), sem dedo nem mouse.
  no.addEventListener('click', (ev) => {
    ev.stopPropagation();
    if (ev.detail === 0 && !segurou) aoTocar(ev);
    segurou = false;
  });
  if (aoSegurar) no.addEventListener('contextmenu', (ev) => ev.preventDefault());
  return no;
}
function botao(classe, filhos, aoTocar, aoSegurar) {
  const b = el('button', classe);
  b.type = 'button';
  b.append(...filhos);
  return tocavel(b, aoTocar, aoSegurar);
}

// ---------- 6. Sem rolagens ----------
// A ficha é só de consulta: os dados são rolados no app Rolador de Dados (botão d20) ou na mesa.

// ---------- 7. Folha (janela que sobe de baixo) e campos ----------
// Formulário aberto na folha: se ela fechar por fora (X, fundo, voltar), salva o que mudou.
let salvarAoFechar = null;
const retratoFolha = () => [...$('folha-corpo').querySelectorAll('input, select, textarea')].map(i => (i.type === 'checkbox' || i.type === 'radio') ? i.checked : i.value).join('\u0001');
function abrirFolha(titulo, montar) {
  esconderAviso();
  salvarAoFechar = null;
  $('folha-titulo').textContent = titulo;
  const corpo = $('folha-corpo');
  corpo.replaceChildren();
  montar(corpo);
  if ($('folha').hidden) {
    $('folha').hidden = false;
    const aoFechar = () => {
      const s = salvarAoFechar;
      // Formulário com erro: fica aberto na 1ª vez (voltar de novo descarta).
      if (s && s() === 'manter') { setTimeout(() => abrirCamada(aoFechar)); return; }
      salvarAoFechar = null;
      $('folha').hidden = true; $('folha-corpo').replaceChildren();   // solta a lista fechada (memória)
    };
    abrirCamada(aoFechar);
  }
  corpo.scrollTop = 0;
  const primeiro = corpo.querySelector('[data-foco]');
  if (!primeiro) $('folha-titulo').focus({ preventScroll: true });   // leitor de tela começa pela folha
  if (primeiro) setTimeout(() => { primeiro.focus(); if (primeiro.select && !primeiro.value) primeiro.select(); }, 60);
}
// Fecha a folha (se aberta) e depois faz "depois".
function fecharFolha(depois = null) {
  if ($('folha').hidden) { if (depois) depois(); return; }
  salvarAoFechar = null;   // fechada pelo próprio app (Salvar, Excluir...): nada a salvar de novo
  depoisDeVoltar = depois;
  voltar();
}
// X e toque no fundo fecham como o "voltar": salvam o formulário aberto.
const fecharFolhaPorFora = () => { if (!$('folha').hidden) voltar(); };
$('fechar-folha').addEventListener('click', fecharFolhaPorFora);
$('folha').addEventListener('click', (ev) => { if (ev.target === $('folha')) fecharFolhaPorFora(); });

function campo(rotulo, entrada) {
  const l = el('label', 'campo');
  l.append(rotulo, entrada);
  return l;
}
function entrada(valor, tipo = 'text', extra = {}) {
  const i = el('input');
  i.type = tipo;
  i.value = valor ?? '';
  Object.assign(i, extra);
  if (extra.foco) i.dataset.foco = '';
  return i;
}
function areaTexto(valor) {
  const t = el('textarea');
  t.value = valor || '';
  return t;
}
function marcar(rotulo, ligado) {
  const l = el('label', 'marcar');
  const c = el('input'); c.type = 'checkbox'; c.checked = !!ligado;
  l.append(c, rotulo);
  l.caixa = c;
  return l;
}
// Botões lado a lado em que só um fica marcado (ex.: Nenhuma / Proficiente / Especialista).
function escolha(opcoes, atual, aoMudar) {
  const caixa = el('div', 'escolha');
  caixa.valor = atual;
  for (const [valor, nome] of opcoes) {
    const b = el('button', valor === atual ? 'ativo' : '', nome);
    b.type = 'button';
    b.addEventListener('click', () => {
      caixa.valor = valor;
      [...caixa.children].forEach(x => x.classList.toggle('ativo', x === b));
      if (aoMudar) aoMudar(valor);
    });
    caixa.append(b);
  }
  return caixa;
}
function botaoFolha(texto, classe, aoTocar) {
  const b = el('button', 'botao' + (classe ? ' ' + classe : ''), texto);
  b.type = 'button';
  b.addEventListener('click', aoTocar);
  return b;
}
const linhaBotoes = (...bs) => { const d = el('div', 'botoes'); d.append(...bs.filter(Boolean)); return d; };
const numeroDe = (input, padrao = 0) => { const n = parseInt(String(input.value).replace('−', '-'), 10); return Number.isFinite(n) ? n : padrao; };
const dica = (texto) => el('p', 'dica', texto);
// Confere uma expressão de dados sem rolar; devolve a mensagem de erro (ou '').
function erroDaExpr(expr) {
  try { validar(expr); return ''; } catch (e) { return e.message; }
}
const opcoesAtributos = (comNenhum) => {
  const op = ATRIBUTOS.map(a => [a.id, a.nome]);
  return comNenhum ? [...op, ['', 'Nenhum']] : op;
};
function selecao(opcoes, atual) {
  const s = el('select');
  for (const [v, n] of opcoes) { const o = el('option', '', n); o.value = v; s.append(o); }
  s.value = atual;
  return s;
}

// ---------- 8. Desenhar as páginas ----------
// Desenhar é a parte mais cara: a página que está na tela é refeita na hora e as outras
// ficam "sujas" e são refeitas no tempo livre do celular (as vizinhas primeiro), ou na hora
// em que forem aparecer (ao arrastar ou trocar de página).
const paginasSujas = new Set();
let detalhesTudo = false;
const DESENHOS = [
  () => desenharPrincipal(), () => desenharPericias(), () => desenharAtaques(), () => desenharAcoes(), () => desenharMagias(), () => desenharItensMagicos(),
  () => {
    // Detalhes é refeita sempre, menos enquanto alguém digita nela (para não perder o cursor).
    const pg = $('pg-detalhes');
    if (detalhesTudo || !pg.childElementCount || !digitandoEm(pg)) desenharDetalhes();
    else { $('det-classe').textContent = classeENivel(); desenharCaracteristicas(); }
  },
  () => {
    const pg = $('pg-equipamento');
    if (detalhesTudo || !pg.childElementCount || !digitandoEm(pg)) desenharEquipamento();
    detalhesTudo = false;
  },
  () => desenharGaleria(),   // Galeria: só quando "suja" (foto nova, item ligado...), ver galeria.js
];
const digitandoEm = (pg) => pg.contains(document.activeElement) && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
function desenhar(tudo = false) {
  $('titulo').textContent = p.nome;
  document.title = p.nome + ' · Ficha';
  for (let i = 0; i < DESENHOS.length - 1; i++) paginasSujas.add(i);   // todas menos a Galeria
  if (tudo) {
    detalhesTudo = true;
    if (typeof repararCaracteristicas === 'function' && repararCaracteristicas(p)) salvar();
    if (typeof fotosMarcadas !== 'undefined') fotosMarcadas = null;
    marcarGaleria();
  } else if (galeriaSuja) paginasSujas.add(DESENHOS.length - 1);
  desenharPagina(paginaIdx);
  agendarPaginas();
}
function desenharPagina(i) {
  if (!paginasSujas.has(i)) return;
  paginasSujas.delete(i);
  DESENHOS[i]();
  encaixarTextos(PAGINAS[i]);
}
let pedidoOcioso = null;
const quandoLivre = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 400 }) : (f) => setTimeout(() => f({ timeRemaining: () => 8, didTimeout: true }), 40);
const cancelarLivre = window.cancelIdleCallback || clearTimeout;
function agendarPaginas() {
  if (pedidoOcioso !== null) cancelarLivre(pedidoOcioso);
  pedidoOcioso = quandoLivre(function vez(prazo) {
    pedidoOcioso = null;
    // Vizinhas primeiro (aparecem ao arrastar), depois as outras; uma por vez se o tempo for curto.
    // As distantes ficam para quando forem aparecer (irParaPagina desenha na hora).
    const ordem = [...paginasSujas].filter(i => Math.abs(distanciaPagina(i)) <= 1)
      .sort((a, b) => Math.abs(distanciaPagina(a)) - Math.abs(distanciaPagina(b)));
    let feitas = 0;
    for (const i of ordem) {
      desenharPagina(i); feitas++;
      if (!prazo.didTimeout && prazo.timeRemaining() < 6) break;
    }
    if (feitas < ordem.length) pedidoOcioso = quandoLivre(vez);   // só volta se faltou vizinha
  });
}
const classeENivel = () => classeENivelDe(p);
// Texto que não cabe na caixa encolhe até caber (como os campos do app de referência):
// "1d12+3d10+1d8", nomes compridos, "Perfurante"...
// Para ficar leve, mede em lotes: primeiro lê todos, depois escreve todos (o navegador
// recalcula o layout só algumas vezes, e não uma vez por texto).
// Guarda o resultado de cada medida (mesma classe, mesmo texto, mesma largura de tela): as
// páginas são refeitas a cada mudança com quase tudo igual, e medir força o navegador a
// calcular o layout inteiro.
const medidasEncaixe = new Map();
let larguraEncaixe = '';
// A fonte chegou depois do primeiro desenho: mede tudo de novo com ela.
if (document.fonts) document.fonts.addEventListener('loadingdone', () => { medidasEncaixe.clear(); if (fichaPronta) desenhar(); });
function encaixarTextos(raiz = PAGINAS[paginaIdx]) {
  // Mede de novo se mudou a largura ou o tamanho da letra (zoom de texto do celular).
  const escala = innerWidth + ':' + getComputedStyle(document.documentElement).fontSize;
  if (larguraEncaixe !== escala) { medidasEncaixe.clear(); larguraEncaixe = escala; }
  // Com a fonte ainda carregando, a medida sairia errada: não guarda.
  const fonteCarregando = document.fonts && document.fonts.status === 'loading';
  // A chave leva o texto do "pai" (os vizinhos mudam a largura que sobra) e o do avô.
  const chave = (no) => { const pai = no.parentElement, avo = pai && pai.parentElement;
    return `${raiz.id}|${pai ? pai.className + ':' + pai.textContent : ''}|${avo ? avo.className + ':' + avo.childElementCount : ''}|${no.className.replace(' quebrado', '')}|${no.textContent}`; };
  let nos = [];
  for (const no of raiz.querySelectorAll('.encaixar')) {
    const guardado = medidasEncaixe.get(chave(no));
    if (guardado === undefined) { if (no.style.fontSize) no.style.fontSize = ''; no.classList.remove('quebrado'); nos.push(no); continue; }
    no.style.fontSize = guardado.tamanho;
    no.classList.toggle('quebrado', guardado.quebrado);
  }
  if (!nos.length) return;
  const medidos = nos.slice();
  const guardar = () => { for (const no of medidos) if (no.isConnected && no.clientWidth) medidasEncaixe.set(chave(no), { tamanho: no.style.fontSize, quebrado: no.classList.contains('quebrado') }); };
  for (let rodada = 0; rodada < 3 && nos.length; rodada++) {
    const medidas = nos.map(no => [no.clientWidth, no.scrollWidth]);              // leitura (1 layout)
    const passam = nos.filter((no, k) => medidas[k][0] && medidas[k][1] > medidas[k][0] + 1);
    if (!passam.length) break;
    const tamanhos = passam.map(no => parseFloat(getComputedStyle(no).fontSize));
    passam.forEach((no, k) => {                                                     // escrita
      const [cw, sw] = medidas[nos.indexOf(no)];
      const novo = Math.max(8, tamanhos[k] * Math.min(0.97, cw / sw));
      // Nem pequeno coube (ex.: quatro classes numa tela estreita): quebra em duas linhas.
      if (rodada === 2 || novo <= 8) { no.classList.add('quebrado'); no.style.fontSize = Math.max(10, novo).toFixed(1) + 'px'; }
      else no.style.fontSize = novo.toFixed(1) + 'px';
    });
    nos = passam.filter(no => !no.classList.contains('quebrado'));
  }
  if (medidasEncaixe.size > 3000) medidasEncaixe.clear();
  if (!fonteCarregando) guardar();
}
// Como na ficha de papel: positivo sem "+" (3), negativo com "-" (-1).
const semMais = (n) => String(n);

// Caixa com rótulo e número grande; textos compridos ("9 m", "2d20+1") ficam menores.
function caixaNumero(classe, rotulo, numero, aoTocar, aoSegurar) {
  const n = String(numero);
  return botao(classe, [el('span', 'rot encaixar', rotulo), el('span', 'num-grande encaixar' + (n.length > 3 ? ' longo' : ''), n)], aoTocar, aoSegurar);
}

// ---------- Peças do visual (cartões, abas recolhidas) ----------
// Cartão com título em letras pequenas (e, opcional, algo do lado direito do título).
function cartao(titulo, direita = null, classe = '') {
  const c = el('div', 'cartao' + (classe ? ' ' + classe : ''));
  if (titulo !== null) {
    const h = el('div', 'cartao-cab');
    h.append(el('span', '', titulo));
    if (direita) h.append(direita);
    c.append(h);
  }
  return c;
}
// Abas recolhidas (perícias, ações, magias, detalhes): o que fica aberto é lembrado.
const CHAVE_ABERTOS = 'ficha.abertos';
const abertos = (() => { const v = ler(CHAVE_ABERTOS, {}); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; })();
const estaAberto = (grupo, id, padrao) => (Array.isArray(abertos[grupo]) ? abertos[grupo].includes(id) : padrao);
function marcarAberto(grupo, id, aberto, todos) {
  // Primeira vez que mexe no grupo: guarda o estado de todas (as que estavam abertas pelo padrão também).
  const lista = Array.isArray(abertos[grupo]) ? abertos[grupo] : todos.filter(([k, pad]) => pad).map(([k]) => k);
  abertos[grupo] = aberto ? [...new Set([...lista, id])] : lista.filter(x => x !== id);
  gravar(CHAVE_ABERTOS, abertos);
}
// cabecalho: nós do título; corpo: o que aparece aberto. Tocar no título abre/fecha.
const padroesAcordeao = {};
function acordeao(grupo, id, cabecalho, corpo, padrao = false, aoSegurar = null) {
  (padroesAcordeao[grupo] = padroesAcordeao[grupo] || new Map()).set(id, padrao);
  const aberto = estaAberto(grupo, id, padrao);
  const c = el('div', 'cartao acordeao' + (aberto ? ' aberto' : ''));
  const caixa = el('div', 'acord-corpo');
  caixa.append(corpo);
  caixa.hidden = !aberto;
  const cab = botao('acord-cab', [...cabecalho, el('span', 'seta', '›')], () => {
    const a = caixa.hidden;
    caixa.hidden = !a;
    c.classList.toggle('aberto', a);
    cab.setAttribute('aria-expanded', String(a));
    marcarAberto(grupo, id, a, [...padroesAcordeao[grupo]]);
    if (a) {
      encaixarTextos(c.closest('.pagina') || undefined);
      if (!CSS.supports('field-sizing', 'content')) caixa.querySelectorAll('textarea').forEach(t => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; });
    }
  }, aoSegurar);
  cab.setAttribute('aria-expanded', String(aberto));
  c.append(cab, caixa);
  return c;
}
const ordemAtributos = ['for', 'des', 'con', 'int', 'sab', 'car'];

function desenharPrincipal() {
  const pg = $('pg-principal');
  pg.replaceChildren();
  pg.append(botao('classe-pc', [el('span', 'encaixar', classeENivel())], () => editarClasse(), () => editarClasse()));
  const faixaP = faixaEfeitos();
  if (faixaP) pg.append(faixaP);

  // CA | anel de PV | Iniciativa
  const heroi = el('div', 'heroi');
  const lado = (rot, num, tocar, segurar) => botao('lado-heroi', [el('span', 'rot-p', rot), el('span', 'num-serif encaixar', String(num))], tocar, segurar);
  const pct = Math.max(0, Math.min(1, p.pv / Math.max(1, p.pvMax)));
  const dentro = el('span', 'anel-dentro');
  dentro.append(el('span', 'rot-p', 'PV'), el('span', 'num-serif pv', String(p.pv)), el('span', 'de-max', `de ${p.pvMax}`));
  if (p.pvTemp) dentro.append(el('span', 'temp', `+${p.pvTemp} temp.`));
  const anel = botao('anel-pv' + (pct <= 0.25 ? ' baixo' : '') + (p.pvTemp ? ' com-temp' : ''), [dentro], folhaPV, folhaPV);
  anel.style.setProperty('--pct', (pct * 100).toFixed(1) + '%');
  anel.setAttribute('aria-label', `Pontos de Vida ${p.pv} de ${p.pvMax}`);
  heroi.append(lado('CA', classeArmaduraDe(p), editarCA, editarCA), anel,
    lado('Iniciativa', comSinal(iniciativa(p)), editarIniciativa, editarIniciativa));
  pg.append(heroi);

  const mini = el('div', 'linha-mini');
  const item = (rot, val, tocar) => botao('mini', [el('span', '', rot + ' '), el('b', '', val)], tocar, tocar);
  const dv = textoDadosDeVida(p) + (dadosDeVidaRestantes(p) < p.nivel ? ` de ${p.nivel}` : '');
  mini.append(item('Desl.', metros(deslocamentoDe(p)) + ' m', editarDeslocamento),
    item('Prof.', comSinal(profDe(p)), folhaProficiencia), item('Dados de Vida', dv, dialogoDadosVida));
  pg.append(mini, el('p', 'dica-anel', 'Toque no anel para curar ou tirar dano'));

  // Atributos: valor, modificador e salvaguarda (● = proficiente). Tocar abre a edição.
  const tab = cartao('Atributos');
  const corpo = el('div', 'tabela-atr');
  const cab = el('div', 'atr-cab');
  cab.append(el('span', '', ''), el('span', '', 'valor'), el('span', '', 'mod'), el('span', '', 'salv'));
  corpo.append(cab);
  // Destaque: o atributo mais alto (o principal da maioria das classes).
  const prefere = (p.magias.length && p.conjuracao && p.conjuracao.atributo) || null;
  const maiorAtr = ordemAtributos.reduce((a, b) => (p.atributos[b] > p.atributos[a] || (p.atributos[b] === p.atributos[a] && b === prefere) ? b : a));
  for (const id of ordemAtributos) {
    const nome = NOME_ATRIBUTO[id];
    const linha = el('div', 'linha-atr' + (id === maiorAtr ? ' destaque' : ''));
    const b = botao('atr-teste', [el('span', 'atr-nome encaixar', nome), el('span', 'atr-valor', String(p.atributos[id])), el('span', 'atr-mod num-serif', comSinal(modDe(p, id)))], editarAtributos, editarAtributos);
    b.setAttribute('aria-label', `${nome}: valor ${p.atributos[id]}, modificador ${comSinal(modDe(p, id))}. Editar atributos`);
    const sv = botao('atr-salv' + (p.salvaguardas[id] ? ' prof' : ''), [comSinal(salvaguarda(p, id))], editarAtributos, editarAtributos);
    sv.setAttribute('aria-label', `Salvaguarda de ${nome} ${comSinal(salvaguarda(p, id))}${p.salvaguardas[id] ? ' (proficiente)' : ''}. Editar atributos`);
    linha.append(b, sv);
    corpo.append(linha);
  }
  tab.append(corpo);
  pg.append(tab);
}


function desenharPericias() {
  const pg = $('pg-pericias');
  pg.replaceChildren();
  for (const atr of ordemAtributos) {
    const lista = PERICIAS.filter(x => x.atr === atr);
    if (!lista.length) continue;
    const nProf = lista.filter(s => p.pericias[s.id]).length;
    const corpo = el('div', 'lista-linhas');
    for (const s of lista) {
      const nivel = p.pericias[s.id] || 0;
      corpo.append(botao('linha-item' + (nivel ? '' : ' apagada'),
        [el('span', 'pdot' + (nivel === 2 ? ' espec' : nivel === 1 ? ' prof' : '')), el('span', 'nome encaixar', s.nome), el('span', 'num-serif' + (nivel === 2 ? ' ouro' : ''), comSinal(pericia(p, s.id)))],
        () => editarPericia(s.id), () => editarPericia(s.id)));
    }
    pg.append(acordeao('pericias', atr,
      [el('span', 'acord-mod num-serif', comSinal(modDe(p, atr))), el('span', 'acord-nome', NOME_ATRIBUTO[atr]), el('span', 'acord-info', `${lista.length}${nProf ? ' · ' + nProf + ' prof.' : ''}`)],
      corpo, true, editarAtributos));
  }
  const leg = el('p', 'passiva');
  leg.append(el('span', 'pdot prof'), 'proficiente  ', el('span', 'pdot espec'), 'especialista · ', `Percepção passiva ${percepcaoPassiva(p)}`);
  pg.append(leg);
}

function desenharAtaques() {
  const pg = $('pg-ataques');
  pg.replaceChildren();
  // Fichas de cima: proficiência, atributo de destaque, recurso (e ataque mágico, se tiver magias).
  const fichas = el('div', 'fichas');
  const ficha = (rot, val, tocar, segurar, classe = '') => botao('ficha-chip' + (classe ? ' ' + classe : ''), [el('span', 'encaixar', rot), el('b', '', String(val))], tocar, segurar);
  const dest = p.atributoDestaque;
  const rec = p.recursos[p.recursoDestaque];
  if (p.magias.length) fichas.append(ficha('Ataque mágico', comSinal(ataqueMagia(p)), editarConjuracao, editarConjuracao, 'ouro'),
    ficha('CD', cdMagia(p), editarConjuracao, editarConjuracao, 'ouro'));
  fichas.append(ficha('Prof.', comSinal(profDe(p)), folhaProficiencia, folhaProficiencia),
    ficha(NOME_ATRIBUTO[dest], comSinal(modDe(p, dest)), editarDestaque, editarDestaque),
    ficha(rec ? rec.texto : 'Recurso', rec ? textoRecurso(rec) : '+', () => (rec ? usarRecurso(p.recursoDestaque) : editarDestaque()), editarDestaque,
      rec && rec.gastavel && !restanteRecurso(rec) ? 'esgotado' : ''));
  pg.append(fichas);

  const tab = cartao('Armas', el('span', '', String(p.ataques.length)));
  const corpo = el('div', 'tabela-armas');
  if (!p.ataques.length) corpo.append(el('p', 'vazio', 'Nenhuma arma ainda.'));
  else {
    const cab = el('div', 'arma-cab');
    cab.append(el('span', '', 'arma'), el('span', '', 'acerto'), el('span', '', 'dano'));
    corpo.append(cab);
  }
  p.ataques.forEach((a, i) => {
    const linha = el('div', 'linha-arma');
    const nome = el('span', 'arma-nome');
    nome.append(el('b', 'encaixar', a.nome), el('small', 'encaixar', [a.alcance, a.tipo].filter(Boolean).join(' · ') || '—'));
    const b = botao('arma-toque', [nome, el('span', 'num-serif ouro', comSinal(bonusAtaque(p, a))), el('span', 'arma-dano encaixar', exprDano(p, a))], () => editarArma(i), () => editarArma(i));
    b.setAttribute('aria-label', `${a.nome}: acerto ${comSinal(bonusAtaque(p, a))}, dano ${exprDano(p, a)}. Editar`);
    const tirar = el('button', 'tirar-x', '×');
    tirar.type = 'button';
    tirar.setAttribute('aria-label', `Tirar ${a.nome}`);
    // Pergunta antes de tirar, para não apagar sem querer.
    tirar.addEventListener('click', async () => {
      const sim = await dialogo(`Tirar ${a.nome}?`, null, [{ texto: 'Cancelar', valor: false }, { texto: 'Tirar', valor: true }]);
      if (sim) comDesfazer(`Removido: ${a.nome}`, () => p.ataques.splice(i, 1));
    });
    linha.append(b, tirar);
    corpo.append(linha);
  });
  tab.append(corpo);
  pg.append(tab, botao('botao-tracejado', ['+ Nova arma'], escolherArma), el('p', 'passiva', 'Toque na arma para ver ou editar'));
}

// Tocar no recurso: gasta um uso (o dado, se tiver, você rola no Rolador); fixo abre a edição.
function usarRecurso(i) {
  const r = p.recursos[i];
  if (!r.gastavel) { editarDestaque(); return; }
  if (!restanteRecurso(r)) { avisar(`${r.nome}: nenhum uso restante. ${r.reset === 'nunca' ? '' : 'O descanso ' + (r.reset === 'curto' ? 'curto' : 'longo') + ' devolve.'}`); return; }
  const antes = structuredClone(p);
  r.usados += 1;
  salvar();
  desenhar();
  avisar(`${r.nome}: restam ${restanteRecurso(r)} de ${r.max}`, 'Desfazer', () => {
    const k = personagens.indexOf(p); personagens[k] = antes; p = antes; salvar(); desenhar(true);
  });
}


// Componentes da magia para a prévia da lista: V, S, M (M* = tem custo em PO), C (concentração), R (ritual).
// Vêm do SRD; sem SRD, do "(V, S, M)" escrito no nome. O nome mostrado perde esse "(V, S, M) - 10 PO".
const RE_COMP_NOME = /\s*\(\s*([VSMCR](?:\s*,\s*[VSMCR])*)\s*\)(\s*-\s*\d[\d.]*\s*PO)?\s*$/i;
function componentesDaMagia(m) {
  const limpo = (t) => semAcento(t).replace(/\(.*?\)|['*]/g, '').replace(/\s+/g, ' ').trim();
  const doNome = m.nome.match(RE_COMP_NOME);
  const nome = doNome ? m.nome.replace(RE_COMP_NOME, '') || m.nome : m.nome;
  const srd = (m.ref && magiaDoSRD(m.ref)) || D5.magias.find(x => limpo(x.nome) === limpo(nome));
  let v, s, mat, ouro, c, r;
  if (srd) {
    const comp = srd.componentes || '';
    v = /\bV\b/.test(comp); s = /\bS\b/.test(comp); mat = /\bM\b/.test(comp);
    ouro = /\d[\d.]*\s*\+?\s*PO/i.test(comp);
    c = srd.concentracao === true; r = srd.ritual === true;
  } else if (doNome) {
    const l = doNome[1].toUpperCase();
    v = l.includes('V'); s = l.includes('S'); mat = l.includes('M'); c = l.includes('C'); r = l.includes('R');
    ouro = !!doNome[2];
  } else return { nome, siglas: [], titulo: '' };
  const siglas = [v && 'V', s && 'S', mat && (ouro ? 'M*' : 'M'), c && 'C', r && 'R'].filter(Boolean);
  const titulo = [v && 'Verbal', s && 'Somático', mat && (ouro ? 'Material com custo em PO' : 'Material'), c && 'Concentração', r && 'Ritual'].filter(Boolean).join(' · ');
  return { nome, siglas, titulo };
}

function desenharMagias() {
  const pg = $('pg-magias');
  pg.replaceChildren();
  const fichas = el('div', 'fichas');
  const ficha = (rot, val, tocar, segurar, classe = '') => botao('ficha-chip' + (classe ? ' ' + classe : ''), [el('span', 'encaixar', rot), el('b', '', String(val))], tocar, segurar);
  fichas.append(
    ficha('CD', cdMagia(p), editarConjuracao, editarConjuracao, 'ouro'),
    ficha('Ataque', comSinal(ataqueMagia(p)), editarConjuracao, editarConjuracao, 'ouro'),
    ficha('Nv. Conj.', p.conjuracao.nivel, editarConjuracao, editarConjuracao),
  );
  pg.append(fichas);
  const faixaM = faixaEfeitos();
  if (faixaM) pg.append(faixaM);
  const info = infoMagias();
  if (info.truquesBase || info.preparadasBase || info.truquesMax || info.preparadasMax) {
    const conta = el('div', 'conta-magias');
    const parte = (rot, atual, max) => { const s = el('span', atual > max ? 'passou' : ''); s.append(rot + ' ', el('b', '', `${atual}/${max}`)); return s; };
    if (info.truquesMax) conta.append(parte('Truques', info.truques, info.truquesMax));
    if (info.preparadasMax) conta.append(parte('Preparadas', info.preparadas, info.preparadasMax));
    if (nivelNaClasse('mago')) conta.append(el('span', '', `Grimório ${info.grimorio}`));
    // Tocar nos contadores muda o máximo (talento, item, regra da mesa).
    conta.append(el('span', 'editar-conta', '✎'));
    conta.classList.add('tocavel');
    conta.setAttribute('role', 'button');
    conta.setAttribute('aria-label', 'Mudar o máximo de truques e magias preparadas');
    conta.tabIndex = 0;
    conta.addEventListener('click', editarLimitesMagias);
    pg.append(conta);
  }

  // Espaços: uma bolinha por espaço (cheia = disponível). Tocar gasta um; segurar edita.
  const mais = el('button', 'cab-botao', '+ Espaços');
  mais.type = 'button';
  mais.addEventListener('click', folhaEspacos);
  const esp = cartao('Espaços', mais);
  const corpoEsp = el('div', 'lista-espacos');
  for (let n = 1; n <= 9; n++) {
    const e = p.espacos[n];
    if (!e || !e.max) continue;
    const resta = e.max - e.usados;
    const bolas = el('span', 'bolas');
    for (let k = 0; k < e.max; k++) bolas.append(el('span', 'bola' + (k < resta ? ' cheia' : '')));
    const b = botao('linha-espaco' + (resta ? '' : ' acabou'), [el('span', 'esp-nivel', `${n}º nível`), bolas, el('span', 'esp-conta', `${resta}/${e.max}`)], () => gastarEspaco(n), () => editarNivelMagia(n));
    b.setAttribute('aria-label', `Gastar espaço de ${ORDINAIS[n]} (restam ${resta} de ${e.max})`);
    corpoEsp.append(b);
  }
  if (!corpoEsp.childElementCount) corpoEsp.append(el('p', 'vazio', 'Sem espaços de magia.'));
  esp.append(corpoEsp);
  pg.append(esp);

  for (let n = 0; n <= 9; n++) {
    const doNivel = p.magias.map((m, i) => [m, i]).filter(([m]) => m.nivel === n);
    const e = p.espacos[n];
    if (n > 0 && !e && !doNivel.length) continue;
    const corpo = el('div', 'lista-linhas');
    for (const [m, i] of doNivel) {
      const prep = m.preparada || m.especial || n === 0;
      const comp = componentesDaMagia(m);
      const filhos = [el('span', 'pdot' + (prep ? ' prof' : '')), el('span', 'nome encaixar', comp.nome)];
      if (comp.siglas.length) {
        const tags = el('span', 'comp-magia');
        tags.title = comp.titulo;
        for (const s of comp.siglas) tags.append(el('span', 'comp-' + s[0].toLowerCase(), s));
        filhos.push(tags);
      }
      if (m.especial) filhos.push(el('span', 'estrela-magia' + (m.livreUsada ? ' usada' : ''), '★'));
      corpo.append(botao('linha-item' + (prep ? '' : ' apagada'), filhos, () => folhaMagia(i), () => editarMagia(i)));
    }
    const nova = botao('linha-item nova', ['+ Nova magia'], () => escolherMagia(n));
    nova.setAttribute('aria-label', `Nova magia (${ORDINAIS[n]})`);
    corpo.append(nova);
    const prepN = doNivel.filter(([m]) => m.preparada || m.especial).length;
    pg.append(acordeao('magias', 'n' + n,
      [el('span', 'acord-nome', ORDINAIS[n]), el('span', 'acord-info', n === 0 ? String(doNivel.length) : `${doNivel.length} · ${prepN} prep.`)],
      corpo, n <= 1, () => editarNivelMagia(n)));
  }
  if (p.magias.length) pg.append(el('p', 'legenda-comp', 'V verbal · S somático · M material (M* = custa PO) · C concentração · R ritual'));
}

function gastarEspaco(n) {
  const esp = p.espacos[n];
  if (esp.usados >= esp.max) { avisar(`Sem espaços de ${ORDINAIS[n]}. Um descanso longo devolve.`); return; }
  comDesfazer(`Espaço de ${ORDINAIS[n]} gasto (restam ${esp.max - esp.usados - 1})`, () => { esp.usados += 1; });
}

// Campos de texto que salvam sozinhos (Detalhes e Equipamento).
const crescerTexto = CSS.supports('field-sizing', 'content') ? () => {} : (t) => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; };
function campoTextoDe(id) {
  const t = areaTexto(p.textos[id]);
  t.rows = 1;
  t.placeholder = 'Toque para escrever';
  t.addEventListener('input', () => { p.textos[id] = t.value; crescerTexto(t); salvarDepois(); });
  return t;
}
function ajustarTextos(pg) {
  if (CSS.supports('field-sizing', 'content')) return;
  const tas = [...pg.querySelectorAll('textarea')];
  tas.forEach(t => { t.style.height = 'auto'; });
  const alturas = tas.map(t => t.scrollHeight);
  tas.forEach((t, k) => { t.style.height = alturas[k] + 'px'; });
}

function desenharDetalhes() {
  const pg = $('pg-detalhes');
  const rolagemAntes = pg.scrollTop;
  pg.replaceChildren();
  const campoLinha = (chave, rotulo, tipo = 'text', dicaVazio = 'Toque para escrever') => {
    const i = entrada(p[chave], tipo);
    if (tipo !== 'number') i.placeholder = dicaVazio;
    if (tipo === 'number') i.inputMode = 'numeric';
    i.setAttribute('aria-label', rotulo);
    i.addEventListener('input', () => {
      p[chave] = tipo === 'number' ? Math.max(0, numeroDe(i)) : i.value.slice(0, 60);
      salvarDepois();
    });
    return i;
  };
  // Linha "rótulo | valor" do cartão Quem é; "▾" abre a lista do SRD (dá para escrever à mão também).
  const linha = (rotulo, conteudo, escolher = null) => {
    const l = el('div', 'linha-kv');
    l.append(el('span', 'kv-rot', rotulo), conteudo);
    if (escolher) { const b = el('button', 'escolher', '▾'); b.type = 'button'; b.setAttribute('aria-label', 'Escolher ' + rotulo); b.addEventListener('click', escolher); l.append(b); }
    return l;
  };
  const quem = cartao('Quem é');
  const corpo = el('div', 'lista-kv');
  const classe = botao('valor-texto', [classeENivel()], () => editarClasse());
  classe.id = 'det-classe';
  corpo.append(linha('Classe', classe), linha('Espécie', campoLinha('raca', 'Espécie'), escolherEspecie),
    linha('Antecedente', campoLinha('antecedente', 'Antecedente'), escolherAntecedente),
    linha('Alinhamento', campoLinha('alinhamento', 'Alinhamento', 'text', 'Ex.: Neutra e Boa')), linha('Experiência', campoLinha('xp', 'Experiência', 'number')));
  quem.append(corpo);
  pg.append(quem);

  const idiomas = cartao('Idiomas', null, 'cartao-campo');
  const ti = campoTextoDe('idiomas');
  ti.setAttribute('aria-label', 'Idiomas');
  idiomas.append(ti);
  pg.append(idiomas);

  const carac = el('div', 'carac-lista');
  carac.id = 'det-caracteristicas';
  pg.append(acordeao('detalhes', 'carac', [el('span', 'acord-nome', 'Características e Talentos'), el('span', 'acord-info', String(p.caracteristicas.length))], carac, true));
  desenharCaracteristicas();
  const textos = [...TEXTOS.filter(t => t.id !== 'equipamento' && t.id !== 'idiomas'), ...TEXTOS_FINAIS];
  for (const t of textos) {
    const nome = t.id === 'caracteristicas' ? 'Outras Características' : t.nome;
    const ta = campoTextoDe(t.id);
    ta.setAttribute('aria-label', nome);
    const resumo = (p.textos[t.id] || '').trim();
    pg.append(acordeao('detalhes', t.id, [el('span', 'acord-nome', nome), el('span', 'acord-info', resumo ? '' : 'vazio')], ta, t.id === 'notas'));
  }
  ajustarTextos(pg);
  if (rolagemAntes) pg.scrollTop = rolagemAntes;   // a página não pula para outro lugar depois de editar
}

// Equipamento: moedas em cima e o inventário em abas (Armas, Mágicos, Consumíveis...).
function desenharEquipamento() {
  const pg = $('pg-equipamento');
  const rolagemAntes = pg.scrollTop;
  pg.replaceChildren();
  const moedas = el('div', 'moedas-nova');
  for (const m of MOEDAS) {
    const c = el('label', 'moeda' + (m.id === 'po' ? ' ouro' : ''));
    const i = entrada(p.moedas[m.id], 'number', { inputMode: 'numeric', min: 0 });
    i.setAttribute('aria-label', m.nome);
    i.addEventListener('input', () => { p.moedas[m.id] = Math.max(0, numeroDe(i)); salvarDepois(); });
    c.append(el('span', '', m.nome), i);
    moedas.append(c);
  }
  pg.append(moedas, cartaoEquipamento(campoTextoDe));
  ajustarTextos(pg);
  if (rolagemAntes) pg.scrollTop = rolagemAntes;
}

// ---------- 9. Edição (folhas) ----------
function formSimples(titulo, campos, aoSalvar, extras = [], { novo = false } = {}) {
  abrirFolha(titulo, (corpo) => {
    const erro = el('p', 'erro');
    corpo.append(...campos, erro);
    const salvarForm = () => {
      const msg = aoSalvar();
      if (msg) { erro.textContent = msg; return; }
      salvar();
      fecharFolha(() => desenhar());
    };
    corpo.append(linhaBotoes(...extras, botaoFolha('Salvar', 'principal', salvarForm)));
    const inicial = retratoFolha();
    // Item novo: voltar = cancelar. Já existente: voltar salva o que mudou.
    let insistiu = false;
    salvarAoFechar = novo ? null : () => {
      if (retratoFolha() === inicial) return;
      const antes = structuredClone(p);
      const msg = aoSalvar();
      if (msg) {
        if (insistiu) { avisar('Alterações descartadas.'); return; }
        insistiu = true; erro.textContent = msg;
        avisar(msg + ' Corrija, ou volte de novo para descartar.');
        return 'manter';
      }
      salvar(); setTimeout(() => desenhar());
    };
    corpo.querySelectorAll('input').forEach(i => i.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') salvarForm(); }));
  });
}

function editarNome() {
  const nome = entrada(p.nome, 'text', { foco: true, maxLength: 60 });
  formSimples('Nome', [campo('Nome do personagem', nome)], () => {
    if (!nome.value.trim()) return 'Escreva um nome.';
    p.nome = nome.value.trim();
  });
}

function folhaPV() {
  abrirFolha('Pontos de Vida', (corpo) => {
    const visor = el('div', 'pv-visor');
    visor.append(String(p.pv), el('small', '', ` / ${p.pvMax}`));
    if (p.pvTemp) visor.append(el('span', 'temp', `+${p.pvTemp} PV temporários`));
    const qtd = entrada('', 'number', { foco: true, min: 1, inputMode: 'numeric', placeholder: 'Quantidade' });
    const erro = el('p', 'erro');
    const agir = (tipo) => () => {
      const n = numeroDe(qtd, 0);
      if (n <= 0) { erro.textContent = 'Digite a quantidade.'; qtd.focus(); return; }
      fecharFolha(() => {
        if (tipo === 'dano') {
          // Dano massivo (2024): o dano que sobra depois de chegar a 0 PV é igual ou maior que o máximo.
          const sobra = n - p.pvTemp - p.pv;
          const msg = sobra >= p.pvMax ? `−${n} PV · Dano massivo: morte instantânea!`
            : p.pv === 0 ? `−${n} PV · Já em 0 PV: 1 falha na salvaguarda contra a morte (2 se for crítico)`
            : p.pv + p.pvTemp - n <= 0 ? `−${n} PV · 0 PV: Inconsciente` : `−${n} PV`;
          comDesfazer(msg, () => { Object.assign(p, sofrerDano(p, n)); });
          lembrarConcentracao(n);
        } else if (tipo === 'cura') comDesfazer(`+${n} PV`, () => { p.pv = curar(p, n); });
        else comDesfazer(`${Math.max(n, p.pvTemp)} PV temporários`, () => { p.pvTemp = Math.max(p.pvTemp, n); });
      });
    };
    const max = entrada(p.pvMax, 'number', { min: 1, inputMode: 'numeric' });
    max.addEventListener('change', () => {
      const n = numeroDe(max, 0);
      if (n < 1) { max.value = p.pvMax; return; }
      p.pvMax = Math.min(9999, n);
      p.pv = Math.min(p.pv, p.pvMax);
      salvar();
      desenhar();
      visor.firstChild.textContent = String(p.pv);
      visor.children[0].textContent = ` / ${p.pvMax}`;
    });
    corpo.append(visor, campo('Quantidade', qtd), erro,
      linhaBotoes(botaoFolha('Dano', 'ruim', agir('dano')), botaoFolha('Cura', 'bom', agir('cura')), botaoFolha('Temp.', '', agir('temp'))),
      campo('PV máximo', max),
      dica('Dano gasta primeiro os PV temporários. PV temporários não se somam: fica o maior.'));
  });
}

function folhaProficiencia() {
  abrirFolha('Bônus de Proficiência', (corpo) => {
    corpo.append(dica(`${comSinal(profDe(p))} no nível ${p.nivel}. Ele muda sozinho com o nível: +2 (1–4), +3 (5–8), +4 (9–12), +5 (13–16), +6 (17–20).`),
      linhaBotoes(botaoFolha('Mudar classe e nível', 'principal', () => fecharFolha(() => editarClasse()))));
  });
}

function editarArma(i, modelo = null) {
  const a = i === null ? limparAtaque(modelo || { nome: '', atributo: 'for', dano: '1d8' }) : structuredClone(p.ataques[i]);
  const nome = entrada(i === null && !modelo ? '' : a.nome, 'text', { foco: i === null && !modelo, maxLength: 60, placeholder: 'Ex.: Espada Longa' });
  const alcance = entrada(a.alcance, 'text', { maxLength: 30, placeholder: '1,5 m' });
  const tipo = entrada(a.tipo, 'text', { maxLength: 30, placeholder: 'Cortante' });
  const atr = selecao(opcoesAtributos(true), a.atributo);
  const prof = marcar('Proficiente com a arma', a.prof);
  const bonus = entrada(a.bonus, 'number');
  const dano = entrada(a.dano, 'text', { maxLength: 60, autocapitalize: 'off', spellcheck: false, placeholder: '1d8' });
  const somar = marcar('Somar o modificador do atributo no dano', a.somarMod);
  const bonusDano = entrada(a.bonusDano, 'number');
  const notas = entrada(a.notas, 'text', { maxLength: 400, placeholder: 'Propriedades, maestria...' });
  const previa = el('p', 'dica');
  const ler = () => Object.assign(a, {
    nome: nome.value.trim() || 'Arma', alcance: alcance.value.trim(), tipo: tipo.value.trim(), atributo: atr.value,
    prof: prof.caixa.checked, bonus: numeroDe(bonus), dano: dano.value.trim(), somarMod: somar.caixa.checked, bonusDano: numeroDe(bonusDano),
    notas: notas.value.trim(),
  });
  const atualizar = () => { ler(); previa.textContent = `Ataque ${comSinal(bonusAtaque(p, a))} · Dano ${exprDano(p, a)}`; };
  const l1 = el('div', 'campos-lado'); l1.append(campo('Alcance', alcance), campo('Tipo de dano', tipo));
  const l2 = el('div', 'campos-lado'); l2.append(campo('Atributo', atr), campo('Bônus no ataque', bonus));
  const l3 = el('div', 'campos-lado'); l3.append(campo('Dados de dano', dano), campo('Bônus no dano', bonusDano));
  const campos = [campo('Nome', nome), l1, l2, prof, l3, somar, campo('Propriedades', notas), previa];
  formSimples(i === null ? 'Nova arma' : 'Editar arma', campos, () => {
    ler();
    if (a.dano) { const erro = erroDaExpr(a.dano); if (erro) return 'Dano: ' + erro; }
    const limpo = limparAtaque(a);
    if (i === null) p.ataques.push(limpo); else p.ataques[i] = limpo;
  }, i === null ? [] : [botaoFolha('Apagar', 'perigo', () => {
    const nomeArma = p.ataques[i].nome;
    fecharFolha(() => comDesfazer(`Removido: ${nomeArma}`, () => p.ataques.splice(i, 1)));
  })], { novo: i === null });
  $('folha-corpo').addEventListener('input', atualizar);
  $('folha-corpo').addEventListener('change', atualizar);
  atualizar();
}

function editarNivelMagia(n) {
  if (n === 0) { escolherMagia(0); return; }
  const esp = p.espacos[n] || { max: 0, usados: 0 };
  const max = entrada(esp.max, 'number', { foco: true, min: 0, max: 20, inputMode: 'numeric' });
  const resta = entrada(esp.max - esp.usados, 'number', { min: 0, max: 20, inputMode: 'numeric' });
  const lado = el('div', 'campos-lado'); lado.append(campo('Espaços (total)', max), campo('Restam', resta));
  formSimples(ORDINAIS[n], [lado, dica('Tocar no número de espaços gasta um. O descanso longo devolve todos.')], () => {
    const m = numeroDe(max, -1);
    if (m < 0 || m > 20) return 'Os espaços vão de 0 a 20.';
    const r = Math.min(m, Math.max(0, numeroDe(resta, m)));
    if (m) p.espacos[n] = { max: m, usados: m - r }; else delete p.espacos[n];
  }, [botaoFolha('Nova magia', '', () => escolherMagia(n))]);
}

function folhaEspacos() {
  abrirFolha('Espaços de magia', (corpo) => {
    corpo.append(dica('Quantos espaços de cada nível o personagem tem (0 esconde o nível sem magias).'));
    const grade = el('div', 'campos-lado');
    const entradas = [];
    for (let n = 1; n <= 9; n++) {
      const i = entrada((p.espacos[n] || {}).max || 0, 'number', { min: 0, max: 20, inputMode: 'numeric' });
      entradas[n] = i;
      grade.append(campo(ORDINAIS[n], i));
    }
    corpo.append(grade, linhaBotoes(botaoFolha('Salvar', 'principal', () => {
      for (let n = 1; n <= 9; n++) {
        const m = Math.max(0, Math.min(20, numeroDe(entradas[n], 0)));
        const antes = p.espacos[n];
        if (m) p.espacos[n] = { max: m, usados: Math.min(m, antes ? antes.usados : 0) };
        else delete p.espacos[n];
      }
      salvar();
      fecharFolha(() => desenhar());
    })));
  });
}

function folhaMagia(i) {
  const m = p.magias[i];
  abrirFolha(m.nome, (corpo) => {
    corpo.append(dica(`${m.nivel === 0 ? 'Truque' : ORDINAIS[m.nivel] + ' · ' + (m.preparada ? 'Preparada' : 'Não preparada')}` +
      (m.salvaguarda ? ` · Salvaguarda de ${NOME_ATRIBUTO[m.salvaguarda]} CD ${cdMagia(p)}` : '')));
    const ref = m.ref && magiaDoSRD(m.ref);
    if (ref) corpo.append(fichaDaMagia(ref));
    if (m.notas) corpo.append(el('p', 'notas-magia', m.notas));
    const expr = exprMagia(p, m);
    if (expr) corpo.append(dica('Dados: ' + expr));
    const lancar = m.nivel > 0 && (m.preparada || m.especial) ? botaoFolha('Lançar (gasta espaço)', 'principal', () => fecharFolha(() => lancarMagia(i))) : null;
    // Sem espaço: Maestria em Magia (à vontade), Assinatura (uma vez por descanso) e Ritual.
    const extras = [];
    if (m.especial === 'maestria') extras.push(botaoFolha('Sem espaço (Maestria)', '', () => fecharFolha(() => lancarMagia(i, 'maestria'))));
    if (m.especial === 'assinatura') {
      extras.push(m.livreUsada ? botaoFolha('Assinatura já usada', 'apagado', () => avisar('Volta depois de um Descanso Curto ou Longo.'))
        : botaoFolha('Sem espaço (Assinatura)', '', () => fecharFolha(() => lancarMagia(i, 'assinatura'))));
    }
    // Ritual: preparada, ou qualquer uma do grimório para o Mago (Adepto de Rituais).
    // Talento e espécie: uma vez por Descanso Longo sem espaço.
    if (m.nivel > 0 && deTalento(m)) {
      extras.push(m.livreUsada ? botaoFolha('Uso sem espaço gasto', 'apagado', () => avisar('Volta depois de um Descanso Longo.'))
        : botaoFolha('Sem espaço (1× por Descanso Longo)', '', () => fecharFolha(() => lancarMagia(i, 'gratis'))));
    }
    if (ref && ref.ritual && (m.preparada || nivelNaClasse('mago'))) extras.push(botaoFolha('Como Ritual (+10 min)', '', () => fecharFolha(() => lancarMagia(i, 'ritual'))));
    if (m.nivel > 0 && !m.preparada && !m.especial) corpo.append(dica('Não preparada: marque como preparada para lançar com espaço.'));
    if (m.especial) corpo.prepend(el('p', 'selo-especial', m.especial === 'maestria' ? '★ Maestria em Magia: sempre preparada' : '★ Magia Assinatura: sempre preparada'));
    corpo.append(
      linhaBotoes(lancar),
      extras.length ? linhaBotoes(...extras) : '',
      linhaBotoes(
        m.nivel === 0 ? null : botaoFolha(m.preparada ? 'Desmarcar preparada' : 'Marcar preparada', '', () => {
          m.preparada = !m.preparada; salvar(); fecharFolha(() => desenhar());
        }),
        botaoFolha('Editar', '', () => editarMagia(i))));
  });
}

function editarMagia(i, nivelNovo = 0) {
  const m = i === null ? limparMagia({ nome: '', nivel: nivelNovo }) : structuredClone(p.magias[i]);
  const nome = entrada(i === null ? '' : m.nome, 'text', { foco: i === null, maxLength: 80, placeholder: 'Ex.: Bola de Fogo (V, S, M)' });
  const nivel = selecao(ORDINAIS.map((o, n) => [String(n), n ? o : 'Truque']), String(m.nivel));
  const prep = marcar('Preparada', m.preparada);
  const atq = marcar(`Usa o Ataque Mágico (${comSinal(ataqueMagia(p))})`, m.ataque);
  const extra = marcar('Magia extra (talento, espécie, item): não conta no limite', m.extra || deTalento(m));
  const rolagem = entrada(m.rolagem, 'text', { maxLength: 120, autocapitalize: 'off', spellcheck: false, placeholder: 'Ex.: 8d6 ou Dano: 3d8; Fogo: 1d6' });
  const notas = areaTexto(m.notas);
  formSimples(i === null ? 'Nova magia' : 'Editar magia', [campo('Nome', nome), campo('Nível', nivel), prep, atq, extra,
    campo('Dados (dano, cura...)', rolagem), campo('Anotações', notas)], () => {
    if (!nome.value.trim()) return 'Escreva o nome da magia.';
    if (rolagem.value.trim()) { const erro = erroDaExpr(rolagem.value); if (erro) return erro; }
    // ...m: guarda o que o formulário não mostra (ref do SRD, salvaguarda, origem...).
    const limpa = limparMagia({ ...m, nome: nome.value.trim(), nivel: Number(nivel.value), preparada: prep.caixa.checked,
      ataque: atq.caixa.checked, rolagem: rolagem.value.trim(), notas: notas.value, extra: extra.caixa.checked && !deTalento({ notas: notas.value }) });
    if (i === null) p.magias.push(limpa); else p.magias[i] = limpa;
  }, i === null ? [] : [botaoFolha('Apagar', 'perigo', () => {
    const n = p.magias[i].nome;
    fecharFolha(() => comDesfazer(`${n} apagada`, () => p.magias.splice(i, 1)));
  })], { novo: i === null });
}

// ---------- 10. Personagens, lixeira, menu ----------
function trocarPara(x) {
  p = x;
  salvar();
  esconderAviso();                     // um Desfazer pendente era do personagem anterior
  desenhar(true);
}

// Manda um personagem para a lixeira (dá para restaurar em ⋮ → Restaurar personagem).
function mandarParaLixeira(x) {
  personagens.splice(personagens.indexOf(x), 1);
  lixeira.unshift(x);
  lixeira = lixeira.slice(0, 10);
  if (!personagens.length) personagens.push(novoPersonagem());
  if (x === p) trocarPara(personagens[0]); else { salvar(); desenhar(); }
  avisar(`${x.nome} foi para a lixeira`, 'Desfazer', restaurar(0));
}
async function apagarPersonagem() {
  const ok = await dialogo(`Apagar ${p.nome}?`, (corpo) => {
    corpo.append(el('p', 'dialogo-dica', 'Vai para a lixeira: dá para trazer de volta em ⋮ → Restaurar personagem.'));
  }, [{ texto: 'Cancelar', valor: false }, { texto: 'Apagar', valor: true }]);
  if (ok) mandarParaLixeira(p);
}
const restaurar = (i) => () => {
  const x = lixeira.splice(i, 1)[0];
  if (!x) return;
  if (personagens.some(y => y.id === x.id)) x.id = limparPersonagem({}).id;
  personagens.push(x);
  trocarPara(x);
};
function folhaRestaurar() {
  abrirFolha('Restaurar personagem', (corpo) => {
    if (!lixeira.length) { corpo.append(dica('A lixeira está vazia.')); return; }
    corpo.append(dica('Toque para trazer de volta (a lixeira guarda os 10 últimos).'));
    lixeira.forEach((x, i) => {
      const b = el('button', 'item-lista');
      const t = el('span');
      t.append(el('b', '', x.nome), el('small', '', classeENivelDe(x)));
      b.append(t);
      b.addEventListener('click', () => fecharFolha(restaurar(i)));
      corpo.append(b);
    });
  });
}

function folhaDescanso() {
  abrirFolha('Descanso', (corpo) => {
    corpo.append(
      dica('Curto (1 hora): recursos de descanso curto voltam e você pode gastar Dados de Vida para curar. Longo (8 horas): PV cheios, PV temporários acabam, espaços de magia, recursos e Dados de Vida voltam.'),
      linhaBotoes(
        botaoFolha('Descanso curto', '', () => fecharFolha(async () => {
          // Dados de Vida, Recuperação Arcana, Memorizar Magia... e um Desfazer só no fim (um diálogo
          // novo esconde a mensagem anterior, então os Desfazer de cada passo se perderiam).
          const antes = structuredClone(p);
          p.recursos = descansarRecursos(p.recursos, false);
          p.roguelike = descansarRoguelike(p.roguelike, false);
          salvar(); desenhar();
          devolverEspacosDoPacto();                  // Bruxo: Magia de Pacto volta no descanso curto
          while (await dialogoDadosVida(true) === 'gastou') { /* gastou um dado: pode gastar outro */ }
          await descansoCurtoDoMago(true);
          const alvo = p;
          avisar('Descanso curto feito', 'Desfazer', () => {
            const k = personagens.indexOf(alvo);
            if (k < 0 || p !== alvo) return;
            personagens[k] = antes; p = antes; salvar(); desenhar(true);
          });
        })),
        botaoFolha('Descanso longo', 'principal', () => fecharFolha(() => {
          // Os Presságios antigos se perdem: o jogador rola os novos e anota (página Ações).
          const msg = temPortento() ? 'Descanso longo feito · anote os novos Presságios em Ações' : 'Descanso longo: tudo recuperado';
          comDesfazer(msg, () => {
            Object.assign(p, descansoLongo(p));
            if (temPortento()) p.portento = [];
          });
          recuperarCargasDosItens();   // Bracelete Astral etc.: rola (ou pula) quanto volta
        }))));
  });
}

function exportar(todos) {
  const dados = { app: 'ficha-de-personagem', versao: 1, criadoEm: new Date().toISOString(), personagens: todos ? personagens : [p] };
  const base = todos ? 'fichas' : p.nome.normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'ficha';
  const nome = `${base}.json`;
  const nat = nativo();
  if (nat && nat.Filesystem && nat.Share) {
    // No APK não existe "baixar arquivo": grava e abre o Compartilhar do Android.
    nat.Filesystem.writeFile({ path: nome, data: JSON.stringify(dados), directory: 'CACHE', encoding: 'utf8' })
      .then(({ uri }) => nat.Share.share({ title: nome, url: uri, dialogTitle: 'Salvar ficha' }))
      .catch(() => avisar('Não consegui exportar.'));
    return;
  }
  const a = el('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(dados, null, 1)], { type: 'application/json' }));
  a.download = nome;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function folhaExportar() {
  abrirFolha('Exportar', (corpo) => {
    corpo.append(dica('Gera um arquivo .json para guardar ou passar para outro celular (⋮ → Importar ficha). As fotos da Galeria não vão no arquivo.'),
      linhaBotoes(botaoFolha('Todas as fichas', '', () => fecharFolha(() => exportar(true))),
        botaoFolha(`Só ${p.nome}`, 'principal', () => fecharFolha(() => exportar(false)))));
  });
}
$('arquivo-importar').addEventListener('change', async (ev) => {
  const arquivo = ev.target.files[0];
  ev.target.value = '';
  if (!arquivo) return;
  let lidos;
  try { lidos = lerImportacao(JSON.parse(await arquivo.text())); }
  catch (e) { avisar(e instanceof SyntaxError ? 'Esse arquivo não é uma ficha.' : e.message); return; }
  for (const x of lidos) {
    if (personagens.some(y => y.id === x.id)) x.id = limparPersonagem({}).id;   // importar duas vezes cria cópias
    personagens.push(x);
  }
  trocarPara(lidos[0]);
  avisar(lidos.length === 1 ? `${lidos[0].nome} importado` : `${lidos.length} fichas importadas`);
});

function folhaAjuda() {
  abrirFolha('Ajuda', (corpo) => {
    const ajuda = el('div', 'ajuda');
    const secao = (t, ...ps) => { ajuda.append(el('h3', '', t)); for (const x of ps) ajuda.append(el('p', '', x)); };
    secao('Só consulta', FICHA_SOZINHA ? 'A ficha não rola dados: role na mesa (ou num app de dados) e anote aqui o que precisar (PV, Dados de Vida, Presságios).'
      : 'A ficha não rola dados: role no Rolador de Dados (o botão d20 no meio da barra de baixo) ou na mesa, e anote aqui o que precisar (PV, Dados de Vida, Presságios).');
    secao('Abas', 'Barra de baixo: Ficha, Combate, Magias e Diário. Os botões no topo trocam a parte da aba (Resumo e Perícias; Ataques e Ações; Detalhes, Equipamento e Galeria). Arrastar para o lado também passa de uma para a outra.');
    secao('Tocar e segurar', 'Tocar num número, atributo, perícia ou arma abre a edição dele. Tocar no nome da personagem (lá em cima) troca o nome.');
    secao('Resumo', 'Toque no anel de PV para Dano, Cura e PV temporários. Embaixo: Deslocamento, Proficiência e Dados de Vida (gaste no descanso curto: role o dado e digite quanto curou). Na tabela de atributos, ● na coluna Salv. = proficiente na salvaguarda.');
    secao('Perícias', 'Cada atributo abre e fecha com um toque. Bolinha cheia = proficiente; com anel = especialista (dobro da proficiência).');
    secao('Ataques', 'Tabela com o acerto e o dano de cada arma. O × tira a arma (dá para desfazer). As fichas de cima mostram o ataque e a CD de magia, a proficiência, o atributo de destaque e um recurso (tocar no recurso gasta um uso).');
    secao('Ações', 'O que dá para fazer com Ação, Ação Bônus e Reação, em grupos que abrem e fecham: armas, magias preparadas pelo tempo de conjuração, características, poções do inventário (beber é Ação Bônus: role a cura e digite) e as ações que todo mundo tem (toque para ler a regra).');
    secao('Presságios (Adivinho)', 'Depois de cada Descanso Longo, role 2d20 (3 no nível 14) e toque em Anotar na página Ações. Toque num valor para marcar como usado.');
    secao('Magias', 'Toque numa bolinha da linha de espaços para gastar um (segure para editar). Toque numa magia para ver ou lançar; + Nova magia abre a lista. Magias apagadas não estão preparadas.');
    secao('Mago', 'Ao criar e ao subir de nível, o app pede os truques e as magias novas do grimório (6 no nível 1, mais 2 por nível). O topo da página de Magias mostra Truques, Preparadas e o Grimório.');
    secao('Personagem novo', 'Na pasta → Novo Personagem → Criador de Personagem: nome, espécie, classe e antecedente; valores de atributo (Livre, Padrão 15/14/13/12/10/8 ou Compra de Pontos 27); bônus do antecedente; perícias; equipamento inicial.');
    secao('Subir de nível', '⋮ → Subir de nível: escolha a classe (ou Multiclasse), os PV (Máx., Média ou digite o que rolou), o aumento de atributos ou um talento nos níveis 4, 8, 12, 16 e 19, e a subclasse no nível 3.');
    secao('Diário', 'Detalhes: quem é a personagem, idiomas, características e textos (abrem e fecham). Equipamento: moedas e itens por categoria. Galeria: fotos e desenhos (ficam só neste aparelho e não vão no arquivo exportado).');
    secao('Salvo no aparelho', 'Tudo fica salvo neste navegador/celular. Use ⋮ → Exportar ficha para guardar uma cópia.');
    corpo.append(ajuda);
  });
}
function folhaSobre() {
  abrirFolha('Sobre', (corpo) => {
    corpo.append(dica(`Ficha de Personagem · versão ${VERSAO_FICHA}. Regras do D&D 2024 (5.5). A ficha é só de consulta: os dados são rolados na mesa${FICHA_SOZINHA ? '' : ' ou no Rolador de Dados'}.`),
      dica('Classes, magias, espécies, antecedentes, talentos, armas e armaduras: tradução para o português do System Reference Document 5.2.1 ("SRD 5.2.1"), da Wizards of the Coast LLC, disponível em https://www.dndbeyond.com/srd, sob a licença Creative Commons Atribuição 4.0 Internacional (https://creativecommons.org/licenses/by/4.0/legalcode). A tradução não é oficial.'),
      FICHA_SOZINHA ? linhaBotoes(botaoFolha('Procurar atualização', 'principal', () => fecharFolha(() => procurarAtualizacao(true))))
        : linhaBotoes(botaoFolha('Abrir o Rolador de Dados', 'principal', () => irParaApp('../index.html'))));
  });
}

// ---------- Atualizar o app (só no APK da Ficha) ----------
// As versões ficam na página Releases do GitHub com a etiqueta ficha-vN. O app confere
// sozinho a cada 12 h (aviso com BAIXAR) e também por ⋮ → Atualizar o app.
const RELEASES_FICHA = 'https://api.github.com/repos/fabricio1974/rolador-de-dados/releases?per_page=30';
const CHAVE_VERIFICACAO = 'ficha.ultimaVerificacao';
function versaoNovaDaFicha(releases) {
  let melhor = null;
  for (const r of Array.isArray(releases) ? releases : []) {
    const m = r && typeof r.tag_name === 'string' && r.tag_name.match(/^ficha-v(\d+)$/);
    const apk = m && Array.isArray(r.assets) && r.assets.find(a => a && /\.apk$/.test(a.name || '') && a.browser_download_url);
    if (apk && Number(m[1]) > Number(VERSAO_FICHA) && (!melhor || Number(m[1]) > melhor.versao)) melhor = { versao: Number(m[1]), url: apk.browser_download_url };
  }
  return melhor;
}
async function procurarAtualizacao(manual = false) {
  if (!FICHA_SOZINHA) { if (manual) avisar('No site a ficha já se atualiza sozinha.'); return; }
  if (!manual && Date.now() - Number(ler(CHAVE_VERIFICACAO, 0)) < 12 * 3600 * 1000) return;
  gravar(CHAVE_VERIFICACAO, Date.now());
  if (manual) avisar('Procurando versão nova...');
  let nova = null, ok = false;
  try {
    const r = await fetch(RELEASES_FICHA, { headers: { Accept: 'application/vnd.github+json' } });
    ok = r.ok;
    if (r.ok) nova = versaoNovaDaFicha(await r.json());
  } catch { ok = false; }
  if (nova) {
    const baixar = await dialogo('Versão nova da Ficha', (corpo) => corpo.append(
      el('p', 'dialogo-dica', `A versão ${nova.versao} está pronta (você tem a ${VERSAO_FICHA}). Toque em Baixar, abra o arquivo baixado e instale por cima: suas fichas continuam salvas.`)),
      [{ texto: 'Depois', valor: false }, { texto: 'Baixar', valor: true }]);
    // Endereço externo: no APK o Capacitor abre no navegador do celular, que baixa o arquivo.
    if (baixar) location.href = nova.url;
  } else if (manual) avisar(ok ? `Você já tem a versão mais nova (${VERSAO_FICHA}).` : 'Não consegui verificar agora. Confira a internet.');
}
if (FICHA_SOZINHA) {
  document.querySelectorAll('[data-menu="atualizar"]').forEach(b => { b.hidden = false; });
  setTimeout(() => procurarAtualizacao(false), 3000);
}

function abrirMenu() {
  $('menu').hidden = false;
  abrirCamada(() => { $('menu').hidden = true; });
}
$('abrir-menu').addEventListener('click', abrirMenu);
$('menu').addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-menu]');
  const acoes = {
    nivel: subirDeNivel, descanso: folhaDescanso, exportar: folhaExportar,
    importar: () => $('arquivo-importar').click(), restaurar: folhaRestaurar,
    rolador: () => irParaApp('../index.html'), ajuda: folhaAjuda, sobre: folhaSobre, config: folhaConfiguracoes,
    atualizar: () => procurarAtualizacao(true),
  };
  depoisDeVoltar = b ? acoes[b.dataset.menu] : null;
  voltar();
});
$('abrir-personagens').addEventListener('click', () => dialogoPersonagens());   // fica em dialogos.js
$('apagar-personagem').addEventListener('click', apagarPersonagem);

// Ir para o outro app (rolador ⇄ ficha): se viemos de lá, volta no histórico em vez de
// empilhar mais uma página (assim o botão voltar do Android não fica indo e vindo).
function irParaApp(url) {
  try {
    const alvo = new URL(url, location.href).pathname;
    if (document.referrer && new URL(document.referrer).pathname === alvo && history.length > 1) { history.back(); return; }
  } catch { /* endereço estranho: abre normal */ }
  location.href = url;
}
