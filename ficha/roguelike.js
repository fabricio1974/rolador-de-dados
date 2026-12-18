// Ficha de Personagem: modo roguelike (Configurações → ligar por personagem).
// Bênçãos permanentes ganhas na campanha (o nome é escolhido: Têmperas, Brasas...),
// cada uma com usos e recarga, e as Cicatrizes (marcas permanentes de uma derrota).
// Aparecem no topo da página Ações; as que gastam Ação, Ação Bônus ou Reação também
// entram nessas listas. Os dados ficam em p.roguelike (limparRoguelike, em regras.js).
'use strict';

const ACOES_ROGUELIKE = [['', 'Passiva'], ['acao', 'Ação'], ['bonus', 'Ação Bônus'], ['reacao', 'Reação'], ['livre', 'Sem ação']];
const RECARGAS_ROGUELIKE = [['curto', 'Descanso curto'], ['longo', 'Descanso longo'], ['nunca', 'Não recarrega']];
const restanteBencao = (b) => Math.max(0, b.max - b.usados);
const usosTexto = (b) => (b.max ? `${restanteBencao(b)}/${b.max}` : 'passiva');

function folhaConfiguracoes() {
  abrirFolha('Configurações', (corpo) => {
    const r = p.roguelike;
    const ligado = marcar('Modo roguelike', r.ativo);
    const nome = entrada(r.nome, 'text', { maxLength: 24 });
    const cic = marcar('Mostrar Cicatrizes', r.cicatrizes);
    corpo.append(
      el('h3', 'config-tit', p.nome),
      ligado,
      dica('Para campanhas em que cada vitória dá uma bênção permanente (Têmperas, Brasas...). Elas aparecem no topo da página Ações, com usos e recarga; as que gastam Ação, Ação Bônus ou Reação entram também nessas listas. Vale só para este personagem e vai junto ao exportar a ficha.'),
      campo('Nome das bênçãos', nome),
      cic,
      dica('Cicatrizes: marcas permanentes de uma derrota (por exemplo, a regra de derrota do Ato I).'),
      secaoNivelAnterior(),
      secaoSincronia());
    const aplicar = () => {
      const novo = { ativo: ligado.caixa.checked, nome: nome.value.trim() || 'Bênçãos', cicatrizes: cic.caixa.checked };
      if (novo.ativo === r.ativo && novo.nome === r.nome && novo.cicatrizes === r.cicatrizes) return;
      Object.assign(p.roguelike, novo);
      salvar(); setTimeout(() => desenhar(true));
    };
    salvarAoFechar = aplicar;
    corpo.append(linhaBotoes(botaoFolha('Salvar', 'principal', () => { aplicar(); salvarAoFechar = null; fecharFolha(); })));
  });
}

// Caixa do topo da página Ações. Também põe as bênçãos com ação nas listas de Ação etc.
function caixaRoguelike(secoes, pilula) {
  const r = p.roguelike;
  r.itens.forEach((b, i) => {
    if (!b.acao) return;
    const esgotada = b.max && !restanteBencao(b);
    secoes[b.acao].push(pilula(b.nome, `${r.nome} · ${usosTexto(b)}`, () => verBencao(i), () => editarBencao(i), 'bencao-acao' + (esgotada ? ' esgotado' : '')));
  });
  const caixa = el('div', 'caixa-roguelike');
  const cab = el('div', 'portento-cab');
  const tit = el('span', 'portento-tit');
  tit.append(el('b', '', r.nome), el('small', '', 'permanentes · toque para ver ou usar'));
  const novo = el('button', 'cab-botao', '+ Nova');
  novo.type = 'button';
  novo.addEventListener('click', () => editarBencao(-1));
  cab.append(tit, novo);
  caixa.append(cab);
  const lista = el('div', 'roguelike-lista');
  if (!r.itens.length) lista.append(el('span', 'portento-vazio', `Nenhuma ainda. Toque em + Nova quando ganhar ${r.nome.toLowerCase()}.`));
  r.itens.forEach((b, i) => {
    const esgotada = b.max && !restanteBencao(b);
    const chip = botao('chip-bencao' + (esgotada ? ' esgotado' : ''), [el('span', 'encaixar', b.nome), el('small', '', usosTexto(b))], () => verBencao(i), () => editarBencao(i));
    chip.setAttribute('aria-label', `${b.nome}: ${b.max ? `${restanteBencao(b)} de ${b.max} usos` : 'passiva'}`);
    lista.append(chip);
  });
  caixa.append(lista);
  if (r.cicatrizes) {
    const cabC = el('div', 'portento-cab cicatriz-cab');
    const titC = el('span', 'portento-tit');
    titC.append(el('b', '', 'Cicatrizes'), el('small', '', 'marcas de derrotas'));
    const nova = el('button', 'cab-botao', '+ Cicatriz');
    nova.type = 'button';
    nova.addEventListener('click', () => editarCicatriz(-1));
    cabC.append(titC, nova);
    const listaC = el('div', 'roguelike-lista');
    if (!r.marcas.length) listaC.append(el('span', 'portento-vazio', 'Nenhuma.'));
    r.marcas.forEach((m, i) => listaC.append(botao('chip-bencao cicatriz', [el('span', 'encaixar', m.nome)], () => editarCicatriz(i), () => editarCicatriz(i))));
    caixa.append(cabC, listaC);
  }
  return caixa;
}

async function verBencao(i) {
  const b = p.roguelike.itens[i];
  const tipo = ACOES_ROGUELIKE.find(([v]) => v === b.acao)[1];
  const rec = RECARGAS_ROGUELIKE.find(([v]) => v === b.reset)[1];
  const info = [tipo, b.max ? `${restanteBencao(b)} de ${b.max} usos · ${rec}` : '', b.origem].filter(Boolean).join(' · ');
  const botoes = [{ texto: 'Editar', valor: 'editar' }];
  if (b.max) {
    if (b.usados) botoes.push({ texto: 'Devolver 1', valor: 'devolver' });
    if (restanteBencao(b)) botoes.push({ texto: 'Usar', valor: 'usar' });
  } else botoes.push({ texto: 'OK', valor: false });
  const v = await dialogo(b.nome, (corpo) => corpo.append(el('p', 'dialogo-dica', info), el('p', 'regra-acao', b.descricao || 'Sem descrição.')), botoes);
  if (v === 'editar') editarBencao(i);
  else if (v === 'usar') comDesfazer(`${b.nome}: restam ${restanteBencao(b) - 1} de ${b.max}`, () => { p.roguelike.itens[i].usados += 1; });
  else if (v === 'devolver') comDesfazer(`${b.nome}: ${restanteBencao(b) + 1} de ${b.max}`, () => { p.roguelike.itens[i].usados -= 1; });
}

function editarBencao(i) {
  const r = p.roguelike;
  const novo = i < 0;
  const b = novo ? { nome: '', descricao: '', origem: '', acao: '', max: 0, usados: 0, reset: 'longo' } : r.itens[i];
  const nome = entrada(b.nome, 'text', { foco: true, maxLength: 60 });
  const origem = entrada(b.origem, 'text', { maxLength: 60, placeholder: 'Ex.: 1º Trabalho' });
  const desc = areaTexto(b.descricao);
  const acao = selecao(ACOES_ROGUELIKE, b.acao);
  const max = entrada(String(b.max), 'number', { min: 0, max: 20, inputMode: 'numeric' });
  const reset = selecao(RECARGAS_ROGUELIKE, b.reset);
  const tirar = novo ? null : botaoFolha('Tirar', 'perigo', async () => {
    const sim = await dialogo(`Tirar ${b.nome}?`, null, [{ texto: 'Cancelar', valor: false }, { texto: 'Tirar', valor: true }]);
    if (sim) fecharFolha(() => comDesfazer(`Removida: ${b.nome}`, () => r.itens.splice(i, 1)));
  });
  formSimples(novo ? `Nova: ${r.nome}` : b.nome, [
    campo('Nome', nome), campo('Origem', origem), campo('O que faz', desc),
    campo('Tipo', acao), campo('Usos (0 = passiva)', max), campo('Recarga', reset),
  ], () => {
    if (!nome.value.trim()) return 'Escreva um nome.';
    const m = Math.min(20, Math.max(0, numeroDe(max, 0)));
    const dados = { nome: nome.value.trim().slice(0, 60), origem: origem.value.trim().slice(0, 60), descricao: desc.value.slice(0, 3000),
      acao: acao.value, max: m, usados: Math.min(b.usados, m), reset: reset.value };
    if (novo) r.itens.push(dados); else r.itens[i] = dados;
  }, [tirar], { novo });
}

function editarCicatriz(i) {
  const r = p.roguelike;
  const novo = i < 0;
  const m = novo ? { nome: '', descricao: '', origem: '' } : r.marcas[i];
  const nome = entrada(m.nome, 'text', { foco: true, maxLength: 60 });
  const origem = entrada(m.origem, 'text', { maxLength: 60, placeholder: 'Ex.: derrota no 2º Trabalho' });
  const desc = areaTexto(m.descricao);
  const tirar = novo ? null : botaoFolha('Tirar', 'perigo', async () => {
    const sim = await dialogo(`Tirar ${m.nome}?`, null, [{ texto: 'Cancelar', valor: false }, { texto: 'Tirar', valor: true }]);
    if (sim) fecharFolha(() => comDesfazer(`Removida: ${m.nome}`, () => r.marcas.splice(i, 1)));
  });
  formSimples(novo ? 'Nova cicatriz' : m.nome, [campo('Nome', nome), campo('Origem', origem), campo('Efeito', desc)], () => {
    if (!nome.value.trim()) return 'Escreva um nome.';
    const dados = { nome: nome.value.trim().slice(0, 60), origem: origem.value.trim().slice(0, 60), descricao: desc.value.slice(0, 2000) };
    if (novo) r.marcas.push(dados); else r.marcas[i] = dados;
  }, [tirar], { novo });
}
