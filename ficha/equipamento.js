// Ficha de Personagem: equipamento em abas (Armas, Armaduras, Mágicos, Consumíveis,
// Ferramentas, Diversos). Cada item tem nome, quantidade e anotações; mágicos podem ser
// sintonizados (até 3) e armas/armaduras, equipadas. O texto antigo vira "Anotações".
'use strict';

const CHAVE_ABA_EQUIP = 'ficha.abaEquipamento';
// Cinto de poções: no máximo 10 (somando todas as poções que estão num lugar com "cinto" no nome).
const MAX_CINTO = 10;
const ehCinto = (local) => /cinto/i.test(local || '');
const noCinto = (ignorar = null) => p.equipamentos.filter(i => i !== ignorar && i.categoria === 'pocoes' && ehCinto(i.local)).reduce((s, i) => s + i.qtd, 0);
const lugaresPocoes = () => [...new Set(['Cinto de poções', 'Mochila de Carga', ...p.equipamentos.filter(i => i.categoria === 'pocoes').map(i => i.local.trim()).filter(Boolean)])];

// Move poções de um lugar para outro (junta com a mesma poção que já estiver lá).
function moverPocao(it, destino, qtd) {
  qtd = Math.min(qtd, it.qtd);
  if (qtd <= 0) return;
  if (ehCinto(destino) && !ehCinto(it.local) && noCinto() + qtd > MAX_CINTO) {
    const cabe = MAX_CINTO - noCinto();
    avisar(cabe > 0 ? `No cinto cabem só mais ${cabe} (máximo ${MAX_CINTO}).` : `O cinto está cheio (${MAX_CINTO} poções).`);
    return;
  }
  comDesfazer(`${qtd} ${it.nome} → ${destino}`, () => {
    const lista = p.equipamentos;
    const origem = lista.find(x => x === it) || lista.find(x => x.categoria === 'pocoes' && x.nome === it.nome && x.local === it.local);
    if (!origem) return;
    const alvo = lista.find(x => x !== origem && x.categoria === 'pocoes' && x.nome === origem.nome && x.local === destino);
    if (alvo) alvo.qtd += qtd;
    else lista.splice(lista.indexOf(origem) + 1, 0, limparItem({ ...origem, qtd, local: destino, foto: origem.foto }));
    origem.qtd -= qtd;
    // A pilha mudou toda de lugar: não deixa uma linha ×0 para trás.
    if (origem.qtd === 0) lista.splice(lista.indexOf(origem), 1);
  });
}

// Folha de uma poção: descrição, beber, mover para outro lugar e editar.
function folhaPocao(i) {
  const it = p.equipamentos[i];
  abrirFolha(it.nome, (corpo) => {
    corpo.append(dica(`${it.local || 'Sem lugar'} · ×${it.qtd}` + (ehCinto(it.local) ? ` · cinto com ${noCinto()}/${MAX_CINTO}` : '')));
    if (it.notas) corpo.append(el('p', 'notas-magia', it.notas));
    const beber = ehBebida(it.nome) ? 'Beber' : 'Usar';
    if (it.qtd > 0) corpo.append(linhaBotoes(botaoFolha(`${beber} (gasta 1)`, 'principal', () => fecharFolha(() => beberPocao(i)))));
    const outros = lugaresPocoes().filter(l => l !== it.local);
    if (it.qtd > 0 && outros.length) {
      corpo.append(el('h3', 'sub-titulo', 'Mover para'));
      for (const l of outros) {
        corpo.append(linhaBotoes(
          botaoFolha(`1 → ${l}`, '', () => fecharFolha(() => moverPocao(it, l, 1))),
          it.qtd > 1 ? botaoFolha(`Todas (${it.qtd})`, '', () => fecharFolha(() => moverPocao(it, l, it.qtd))) : null));
      }
    }
    corpo.append(linhaBotoes(botaoFolha('Editar', '', () => fecharFolha(() => editarItem(i)))));
  });
}

// Poções do catálogo (e as que acabaram) que o personagem não tem agora.
let faltamAberto = false;
function pocoesQueFaltam() {
  const pocoes = p.equipamentos.filter(i => i.categoria === 'pocoes');
  const chave = (nome) => (pocaoDoCatalogo(nome) || { nome }).nome;
  const tem = new Set(pocoes.filter(i => i.qtd > 0).map(i => chave(i.nome)));
  const vistas = new Set(), lista = [];
  for (const c of CATALOGO_POCOES) {
    if (tem.has(c.nome)) continue;
    const zerada = pocoes.find(i => chave(i.nome) === c.nome);
    lista.push({ nome: zerada ? zerada.nome : c.nome, notas: (zerada && zerada.notas) || textoPocao(c) });
    vistas.add(c.nome);
  }
  for (const i of pocoes) {
    const k = chave(i.nome);
    if (tem.has(k) || vistas.has(k)) continue;
    vistas.add(k);
    lista.push({ nome: i.nome, notas: i.notas });
  }
  return lista;
}
// Põe 1 poção num lugar (junta com a mesma poção que já estiver lá).
function adicionarPocao(f, destino) {
  if (ehCinto(destino) && noCinto() >= MAX_CINTO) { avisar(`O cinto está cheio (${MAX_CINTO} poções).`); return; }
  comDesfazer(`+1 ${f.nome} → ${destino}`, () => {
    const alvo = p.equipamentos.find(x => x.categoria === 'pocoes' && x.nome === f.nome && x.local === destino);
    if (alvo) { alvo.qtd += 1; if (!alvo.notas) alvo.notas = f.notas; }
    else p.equipamentos.push(limparItem({ nome: f.nome, qtd: 1, categoria: 'pocoes', local: destino, notas: f.notas }));
  });
}
function folhaPocaoQueFalta(f) {
  abrirFolha(f.nome, (corpo) => {
    corpo.append(dica('Você não tem esta poção agora.'));
    if (f.notas) corpo.append(el('p', 'notas-magia', f.notas));
    corpo.append(el('h3', 'sub-titulo', 'Ganhei uma: guardar em'));
    for (const l of lugaresPocoes()) corpo.append(linhaBotoes(botaoFolha(`+1 → ${l}`, '', () => fecharFolha(() => adicionarPocao(f, l)))));
  });
}

let abaEquip = CATEGORIAS_ITEM.some(c => c[0] === ler(CHAVE_ABA_EQUIP, '')) ? ler(CHAVE_ABA_EQUIP, '') : 'diversos';

function cartaoEquipamento(campoTexto) {
  const c = el('div', 'cartao-texto cartao-equip');
  c.id = 'det-equipamento';
  c.append(el('h3', '', 'Equipamento'));
  const abas = el('div', 'abas-equip');
  abas.setAttribute('role', 'tablist');
  const lista = el('div', 'lista-equip');
  const rodape = el('div', 'equip-rodape');
  const desenharAbas = () => {
    abas.replaceChildren(...CATEGORIAS_ITEM.map(([id, nome]) => {
      const n = p.equipamentos.filter(i => i.categoria === id).length;
      const b = el('button', 'aba-equip' + (id === abaEquip ? ' ativa' : ''));
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(id === abaEquip));
      b.append(nome);
      if (n) b.append(el('small', '', String(n)));
      b.addEventListener('click', () => { abaEquip = id; gravar(CHAVE_ABA_EQUIP, id); desenharAbas(); desenharLista(); });
      return b;
    }));
  };
  const desenharLista = () => {
    const itens = p.equipamentos.map((it, i) => [it, i]).filter(([it]) => it.categoria === abaEquip);
    lista.replaceChildren();
    if (!itens.some(([it]) => abaEquip !== 'pocoes' || it.qtd > 0)) lista.append(el('p', 'equip-vazio', abaEquip === 'pocoes'
      ? 'Nenhuma poção. Toque em + Item e diga onde ela está (Cinto, Mochila...) para agrupar.' : 'Nenhum item nesta aba.'));
    if (abaEquip === 'pocoes') {
      // Poções agrupadas por onde estão (Cinto de poções, Mochila...), com o total de cada grupo.
      const grupos = new Map();
      for (const par of itens) {
        if (par[0].qtd <= 0) continue;     // as que acabaram vão para "Poções que não tenho"
        const g = par[0].local.trim() || 'Sem lugar';
        if (!grupos.has(g)) grupos.set(g, []);
        grupos.get(g).push(par);
      }
      // Cinto primeiro, depois mochila e outros lugares; garrafões (estoque) e "Sem lugar" por último.
      const peso = (g) => (ehCinto(g) ? 0 : g === 'Sem lugar' ? 3 : /garraf/i.test(g) ? 2 : 1);
      const ordem = [...grupos.keys()].sort((a, b) => peso(a) - peso(b) || a.localeCompare(b, 'pt'));
      for (const g of ordem) {
        const doGrupo = grupos.get(g);
        const cab = el('div', 'grupo-pocoes');
        const conta = el('small');
        cab.append(el('span', '', g), conta);
        cab.dataset.grupo = g;
        lista.append(cab);
        totalDoGrupo(cab, doGrupo.map(([it]) => it));
        for (const [it, i] of doGrupo) lista.append(linhaItem(it, i));
      }
      const faltam = pocoesQueFaltam();
      if (faltam.length) {
        const caixa = el('details', 'pocoes-faltam');
        caixa.open = faltamAberto;
        caixa.addEventListener('toggle', () => { faltamAberto = caixa.open; });
        caixa.append(el('summary', '', `Poções que não tenho (${faltam.length})`));
        for (const f of faltam) {
          const b = el('button', 'abrir-item');
          b.type = 'button';
          b.append(el('b', '', f.nome), el('small', '', f.notas.split('\n')[0]));
          b.addEventListener('click', () => folhaPocaoQueFalta(f));
          const linha = el('div', 'item-equip esgotado');
          linha.append(b);
          caixa.append(linha);
        }
        lista.append(caixa);
      }
    } else for (const [it, i] of itens) lista.append(linhaItem(it, i));
    rodape.replaceChildren();
    const info = el('span', 'equip-info',
      abaEquip === 'magicos' ? `Sintonizados: ${sintonizados(p)}/${MAX_SINTONIZADOS}` : '');
    const add = el('button', 'botao', '+ Item');
    add.type = 'button';
    add.addEventListener('click', () => editarItem(null));
    rodape.append(info, add);
  };
  // Total de um grupo de poções (cinto/mochila): recalculado a cada − / +.
  function totalDoGrupo(cab, itens) {
    cab.itens = itens;
    const total = itens.reduce((s, it) => s + it.qtd, 0), g = cab.dataset.grupo;
    cab.querySelector('small').textContent = ehCinto(g) ? `${total}/${MAX_CINTO} no cinto` : `${total} ${total === 1 ? 'unidade' : 'unidades'}`;
    cab.classList.toggle('cheio', ehCinto(g) && total >= MAX_CINTO);
  }
  const atualizarTotais = () => lista.querySelectorAll('.grupo-pocoes').forEach(cab => totalDoGrupo(cab, cab.itens));
  // Linha: nome (toque abre) e − quantidade + (gastar uma poção, uma flecha...).
  function linhaItem(it, i) {
    const linha = el('div', 'item-equip' + (it.qtd === 0 ? ' esgotado' : ''));
    // Imagem do item (da Galeria): miniatura; tocar abre em tela cheia.
    if (it.foto) {
      const mini = el('button', 'mini-item');
      mini.type = 'button';
      mini.setAttribute('aria-label', `Imagem de ${it.nome}`);
      const img = el('img'); img.alt = ''; img.decoding = 'async';
      mini.append(img);
      urlDaFoto(it.foto).then(u => { if (u) img.src = u; else mini.remove(); });
      mini.addEventListener('click', () => verFotoPorId(it.foto));
      linha.append(mini);
    }
    const abrir = el('button', 'abrir-item');
    abrir.type = 'button';
    const nome = el('b', '', it.nome);
    const marcas = [it.sintonizado && 'sintonizado', it.equipado && 'equipado'].filter(Boolean).join(' · ');
    if (marcas) nome.append(el('span', 'marcas', marcas));
    abrir.append(nome);
    if (it.notas) abrir.append(el('small', '', it.notas.split('\n')[0]));
    abrir.addEventListener('click', () => (it.categoria === 'pocoes' ? folhaPocao(i) : editarItem(i)));
    const qtd = el('div', 'qtd-equip');
    const menos = el('button', '', '−'); menos.type = 'button'; menos.setAttribute('aria-label', `Tirar 1 ${it.nome}`);
    const mais = el('button', '', '+'); mais.type = 'button'; mais.setAttribute('aria-label', `Pôr 1 ${it.nome}`);
    const n = el('span', '', `×${it.qtd}`);
    const mudar = (d) => {
      if (d > 0 && it.categoria === 'pocoes' && ehCinto(it.local) && noCinto() >= MAX_CINTO) { avisar(`O cinto está cheio (${MAX_CINTO} poções).`); return; }
      it.qtd = Math.max(0, Math.min(9999, it.qtd + d));
      n.textContent = `×${it.qtd}`;
      linha.classList.toggle('esgotado', it.qtd === 0);
      if (it.categoria === 'pocoes') { atualizarTotais(); mostrarUsar(); }
      salvarDepois();
      vibrar();
    };
    menos.addEventListener('click', () => mudar(-1));
    mais.addEventListener('click', () => mudar(1));
    qtd.append(menos, n, mais);
    linha.append(abrir, qtd);
    // Poção com estoque: "Beber"/"Usar" (gasta uma, pergunta a cura e oferece Desfazer).
    // (sem estoque o botão fica invisível, mas ocupa o lugar: as quantidades ficam alinhadas)
    let mostrarUsar = () => {};
    if (it.categoria === 'pocoes' && typeof beberPocao === 'function') {
      const usar = el('button', 'usar-pocao', ehBebida(it.nome) ? 'Beber' : 'Usar');
      usar.type = 'button';
      usar.addEventListener('click', () => { if (it.qtd > 0) beberPocao(i); });
      mostrarUsar = () => {
        const tem = it.qtd > 0;
        usar.style.visibility = tem ? '' : 'hidden'; usar.tabIndex = tem ? 0 : -1;
        if (tem) usar.removeAttribute('aria-hidden'); else usar.setAttribute('aria-hidden', 'true');
      };
      mostrarUsar();
      linha.append(usar);
    }
    return linha;
  }
  c.redesenhar = () => { desenharAbas(); desenharLista(); };
  c.redesenhar();
  const notas = el('label', 'notas-equip');
  notas.append(el('span', '', 'Anotações'), campoTexto('equipamento'));
  c.append(abas, lista, rodape, notas);
  return c;
}

// Diálogo de um item (novo ou existente), no estilo dos outros diálogos de edição.
async function editarItem(i) {
  const novo = i === null;
  const it = novo ? limparItem({ nome: '', categoria: abaEquip }) : structuredClone(p.equipamentos[i]);
  let urlSolta = null;          // prévia da foto nova: liberada se o diálogo fechar sem salvar
  const r = await dialogo(novo ? 'Novo item' : 'Item', (corpo, ctx) => {
    const nome = campoSub('Nome', novo ? '' : it.nome, { tipo: 'text', largo: true });
    nome.input.maxLength = 80;
    const cat = caixaSelecao('Aba:', CATEGORIAS_ITEM, it.categoria);
    // Poções: onde está (sugere os lugares que já existem).
    const local = campoSub('Onde está (Cinto, Mochila...)', it.local, { tipo: 'text', largo: true });
    local.input.maxLength = 40;
    const lugares = el('datalist');
    lugares.id = 'lugares-pocoes';
    for (const l of lugaresPocoes()) { const o = el('option'); o.value = l; lugares.append(o); }
    local.input.setAttribute('list', lugares.id);
    local.append(lugares);
    const qtd = entrada(it.qtd, 'number', { min: 0, max: 9999, inputMode: 'numeric' });
    qtd.className = 'sublinhado';
    const passo = (d) => { const b = el('button', 'botao-android pequeno', d > 0 ? '+' : '-'); b.type = 'button'; b.addEventListener('click', () => { qtd.value = Math.max(0, numeroDe(qtd, 0) + d); }); return b; };
    const stepper = el('div', 'stepper');
    stepper.append(passo(-1), qtd, passo(1));
    const sint = marcarAndroid(`Sintonizado (${sintonizados(p) - (it.sintonizado ? 1 : 0)}/${MAX_SINTONIZADOS} em uso)`, it.sintonizado);
    const equip = marcarAndroid('Equipado', it.equipado);
    const atacar = marcarAndroid('Também pôr em Ataques', false);
    const notas = el('textarea', 'notas-item');
    notas.value = it.notas;
    notas.placeholder = 'Anotações (dano, CA, efeito, cargas...)';
    const marcas = el('div', 'coluna-marcar');
    marcas.append(sint, equip, atacar);
    // Da lista do SRD (armas e armaduras): preenche nome e anotações.
    const daLista = el('button', 'botao-texto-android', 'Escolher da lista (SRD)');
    daLista.type = 'button';
    const mostrar = () => {
      const c = cat.select.value;
      sint.hidden = c !== 'magicos';
      equip.hidden = !['armas', 'armaduras', 'magicos'].includes(c);
      atacar.hidden = !(novo && c === 'armas');
      daLista.hidden = !['armas', 'armaduras'].includes(c);
      local.hidden = c !== 'pocoes';
    };
    cat.select.addEventListener('change', mostrar);
    daLista.addEventListener('click', async () => {
      const c = cat.select.value;
      const escolhido = await dialogo(c === 'armas' ? 'Armas' : 'Armaduras', (cp, cx) => {
        for (const x of c === 'armas' ? D5.armas : D5.armaduras) {
          const b = el('button', 'item-dialogo');
          b.type = 'button';
          b.append(el('b', '', x.nome), el('small', '', c === 'armas' ? `${x.dano} ${x.tipo} · ${x.propriedades || x.categoria}` : `CA ${x.ca} · ${x.categoria}`));
          b.addEventListener('click', () => cx.fechar(x));
          cp.append(b);
        }
      }, [{ texto: 'Cancelar', valor: null }]);
      if (!escolhido) return;
      nome.input.value = escolhido.nome;
      notas.value = c === 'armas'
        ? [`${escolhido.dano} ${escolhido.tipo}`, escolhido.propriedades, escolhido.maestria && `Maestria: ${escolhido.maestria}`, escolhido.peso].filter(Boolean).join(' · ')
        : [`CA ${escolhido.ca}`, escolhido.forca && `For ${escolhido.forca}`, escolhido.furtividade && `Furtividade: ${escolhido.furtividade}`, escolhido.peso].filter(Boolean).join(' · ');
      ctx.escolhido = c === 'armas' ? escolhido : null;
      if (c === 'armas') atacar.caixa.checked = true;
    });
    // Imagem do item: da Galeria ou uma foto nova (que entra no álbum "Itens").
    ctx.foto = it.foto;
    const imagem = el('div', 'imagem-item');
    const previa = el('button', 'previa-item');
    previa.type = 'button';
    previa.setAttribute('aria-label', 'Ver imagem');
    previa.addEventListener('click', () => { if (ctx.foto) verFotoPorId(ctx.foto); });
    const mostrarFoto = () => {
      previa.replaceChildren();
      previa.hidden = !ctx.foto && !ctx.arquivo;
      tirarFoto.hidden = previa.hidden;
      if (previa.hidden) return;
      const img = el('img'); img.alt = '';
      // Foto nova ainda não guardada: mostra direto do arquivo.
      if (ctx.arquivo) img.src = ctx.urlArquivo;
      else urlDaFoto(ctx.foto).then(u => { if (u) img.src = u; else { previa.hidden = true; tirarFoto.hidden = true; } });
      previa.append(img);
    };
    const daGaleria = el('button', 'botao-android', 'Da galeria'); daGaleria.type = 'button';
    const novaFoto = el('button', 'botao-android', 'Nova foto'); novaFoto.type = 'button';
    const tirarFoto = el('button', 'botao-android', 'Tirar imagem'); tirarFoto.type = 'button';
    const esquecerArquivo = () => { if (ctx.urlArquivo) URL.revokeObjectURL(ctx.urlArquivo); ctx.arquivo = null; ctx.urlArquivo = null; };
    daGaleria.addEventListener('click', async () => { const id = await escolherFotoDaGaleria(); if (id) { esquecerArquivo(); ctx.foto = id; mostrarFoto(); } });
    // Foto nova: só vai para a Galeria se o item for salvo (Cancelar não deixa foto sobrando).
    novaFoto.addEventListener('click', () => {
      const arq = el('input'); arq.type = 'file'; arq.accept = 'image/*';
      arq.addEventListener('change', () => {
        if (!arq.files[0]) return;
        esquecerArquivo();
        ctx.arquivo = arq.files[0];
        ctx.urlArquivo = urlSolta = URL.createObjectURL(ctx.arquivo);
        ctx.foto = '';
        mostrarFoto();
      });
      arq.click();
    });
    tirarFoto.addEventListener('click', () => { esquecerArquivo(); ctx.foto = ''; mostrarFoto(); });
    const botoesFoto = el('div', 'botoes-android'); botoesFoto.append(daGaleria, novaFoto, tirarFoto);
    imagem.append(previa, botoesFoto);
    mostrarFoto();
    corpo.append(nome, cat, local, el('h3', 'sub-titulo', 'Quantidade'), stepper, marcas, daLista, el('h3', 'sub-titulo', 'Imagem'), imagem, notas);
    mostrar();
    ctx.ler = () => {
      const n = nome.input.value.trim();
      if (!n) { avisar('Escreva o nome do item.'); return undefined; }
      const c = cat.select.value;
      if (c === 'pocoes' && ehCinto(local.input.value) && noCinto(novo ? null : p.equipamentos[i]) + numeroDe(qtd, 1) > MAX_CINTO) {
        avisar(`O cinto leva no máximo ${MAX_CINTO} poções (já tem ${noCinto(novo ? null : p.equipamentos[i])}).`); return undefined;
      }
      if (c === 'magicos' && sint.caixa.checked && !it.sintonizado && sintonizados(p) >= MAX_SINTONIZADOS) {
        avisar(`Já tem ${MAX_SINTONIZADOS} itens sintonizados (o máximo).`); return undefined;
      }
      return {
        // ...it: guarda o que o formulário não mostra (cargas e magias do item).
        item: limparItem({ ...it, nome: n, qtd: numeroDe(qtd, 1), categoria: c, notas: notas.value, foto: ctx.foto, local: c === 'pocoes' ? local.input.value.trim() : it.local,
          sintonizado: c === 'magicos' && sint.caixa.checked, equipado: !equip.hidden && equip.caixa.checked }),
        ataque: novo && c === 'armas' && atacar.caixa.checked ? (ctx.escolhido || null) : undefined,
        arquivo: ctx.arquivo, urlArquivo: ctx.urlArquivo,
      };
    };
  }, novo
    ? [{ texto: 'Cancelar', valor: null }, { texto: 'Concluído', valor: (ctx) => ctx.ler() }]
    : [{ texto: 'Apagar', valor: 'apagar' }, { texto: 'Concluído', valor: (ctx) => ctx.ler(), aoSair: true }]);
  if (!r || r === 'apagar') { if (urlSolta) URL.revokeObjectURL(urlSolta); }
  if (!r) return;
  if (r === 'apagar') {
    const nomeItem = p.equipamentos[i].nome;
    comDesfazer(`${nomeItem} apagado`, () => { p.equipamentos.splice(i, 1); });
    return;
  }
  let fotoNova = '';
  if (r.arquivo) {
    if (!p.albuns.some(a => semAcento(a) === 'itens')) p.albuns.push('Itens');
    const [id] = await guardarFotos([r.arquivo], 'Itens', r.item.nome);
    URL.revokeObjectURL(r.urlArquivo);
    if (id) r.item.foto = fotoNova = id;
  }
  // Nada mudou (abriu e voltou): sem "salvo" nem Desfazer.
  if (!novo && !r.arquivo && r.ataque === undefined && JSON.stringify(r.item) === JSON.stringify(p.equipamentos[i])) return;
  marcarGaleria();
  comDesfazer(novo ? `${r.item.nome} adicionado` : `${r.item.nome} salvo`, () => {
    if (novo) p.equipamentos.push(r.item); else p.equipamentos[i] = r.item;
    abaEquip = r.item.categoria;
    gravar(CHAVE_ABA_EQUIP, abaEquip);
    // Arma nova pode ir junto para a página de Ataques (com os números da lista, se veio dela).
    if (r.ataque !== undefined) p.ataques.push(limparAtaque(r.ataque ? armaParaFicha(r.ataque) : { nome: r.item.nome, atributo: 'for', dano: '1d6' }));
  }, () => {
    // Desfez o item novo: a foto tirada só para ele sai da Galeria também.
    if (novo && fotoNova) fotosDB.apagar(fotoNova).then(marcarGaleria).catch(() => {});
  });
}

// Escolher uma foto da Galeria (o álbum "Itens" primeiro). Devolve o id ou null.
async function escolherFotoDaGaleria() {
  let fotos = [];
  try { fotos = await fotosDB.doPersonagem(p.id); } catch { /* sem banco */ }
  if (!fotos.length) { avisar('A Galeria está vazia: use "Nova foto".'); return null; }
  fotos.sort((a, b) => ((b.album === 'Itens') - (a.album === 'Itens')) || b.criado - a.criado);
  const r = await dialogo('Escolher imagem', (corpo, ctx) => {
    const grade = el('div', 'galeria escolher');
    for (const f of fotos) {
      const b = el('button', 'foto');
      b.type = 'button';
      b.setAttribute('aria-label', f.legenda || 'Foto');
      const img = el('img'); img.src = urlDe(f, true); img.alt = ''; img.loading = 'lazy';
      b.append(img);
      if (f.legenda) b.append(el('span', 'legenda-foto', f.legenda));
      const usam = p.equipamentos.filter(x => x.foto === f.id);
      if (usam.length) b.append(el('span', 'selo-item', usam[0].nome + (usam.length > 1 ? ` +${usam.length - 1}` : '')));
      b.addEventListener('click', () => ctx.fechar(f.id));
      grade.append(b);
    }
    corpo.append(grade);
  }, [{ texto: 'Cancelar', valor: null }]);
  return r || null;
}
