// Ficha de Personagem: magias novas ao criar e ao subir de nível (todas as classes que conjuram)
// e as regras do Mago 2024 — grimório, Recuperação Arcana, Memorizar Magia, Erudito, Maestria em
// Magia, Magias Assinatura — e do Adivinho (Sábio da Adivinhação, Adivinhação Especialista,
// O Terceiro Olho). Os Presságios ficam em acoes.js.
'use strict';

const nivelNaClasse = (id) => p.classes.filter(c => c.id === id).reduce((s, c) => s + c.nivel, 0);
const ehAdivinho = () => p.classes.some(c => c.id === 'mago' && semAcento(c.subclasse || '').includes('adivinh'));
const nomePericia = (id) => (PERICIAS.find(x => x.id === id) || { nome: id }).nome;
const refDaMagia = (m) => (m.ref && D5.magias.find(x => x.id === m.ref)) || null;

// Maior nível de magia que uma classe conjura num nível (pela tabela de espaços dela).
function maiorNivelDeMagia(d, nivel) {
  const conj = d && d.conjuracao;
  if (!conj || nivel < 1) return 0;
  if (conj.tipo === 'pacto') return (conj.nivelPacto && conj.nivelPacto[Math.min(20, nivel) - 1]) || 0;
  const n = conj.tipo === 'completa' ? nivel : Math.ceil(nivel / 2);
  return (ESPACOS_COMPLETO[Math.min(20, n)] || []).length;
}

// Quantas magias o personagem tem e quantas pode ter (truques e preparadas).
// Maestria e Assinatura ficam sempre preparadas e não contam no limite.
function infoMagias() {
  const c = contagemMagias();
  return {
    truquesBase: c.truques, preparadasBase: c.preparadas,
    truquesMax: Math.max(0, c.truques + p.ajusteMagias.truques), preparadasMax: Math.max(0, c.preparadas + p.ajusteMagias.preparadas),
    truques: p.magias.filter(m => m.nivel === 0 && !foraDoLimite(m)).length,
    preparadas: p.magias.filter(m => m.nivel > 0 && m.preparada && !m.especial && !foraDoLimite(m)).length,
    grimorio: p.magias.filter(noGrimorio).length,
  };
}

// ---------- Escolher várias magias de uma vez (diálogo com busca) ----------
// Tocar marca/desmarca; o "i" mostra a magia inteira. Devolve a lista escolhida ([] = pulou).
function escolherVariasMagias({ titulo, texto, qtd, filtro }) {
  const ja = new Set(p.magias.map(m => m.ref).filter(Boolean));
  // Também pelo nome (sem o "(V, S, M)"): magias anotadas à mão não têm ref.
  const nomeBase = (n) => semAcento(String(n).replace(/\s*\(.*$/, '').replace(/\s+-\s.*$/, '')).trim();
  const jaNomes = new Set(p.magias.map(m => nomeBase(m.nome)));
  const opcoes = D5.magias.filter(m => !ja.has(m.id) && !jaNomes.has(nomeBase(m.nome)) && filtro(m))
    .sort((a, b) => a.nivel - b.nivel || a.nome.localeCompare(b.nome, 'pt'));
  if (!opcoes.length || qtd <= 0) return Promise.resolve([]);
  const marcadas = new Set();
  return dialogo(titulo, (corpo, ctx) => {
    const conta = el('p', 'dialogo-dica');
    const atualizar = () => {
      conta.textContent = `${texto} Escolhidas: ${marcadas.size} de ${qtd}.`;
      ctx.botoes.ok.textContent = marcadas.size ? `Adicionar (${marcadas.size})` : 'Adicionar';
      ctx.botoes.ok.disabled = !marcadas.size;
    };
    const itens = opcoes.map(m => {
      const linha = el('div', 'item-escolha item-multi');
      const tocar = el('button', 'item-multi-nome');
      tocar.type = 'button';
      const t = el('span');
      t.append(el('b', '', m.nome), el('small', '', ESCOLAS_ABREV(m)));
      const marca = el('span', 'marca', '');
      tocar.append(t, marca);
      tocar.addEventListener('click', () => {
        if (marcadas.has(m)) marcadas.delete(m);
        else if (marcadas.size >= qtd) { avisar(qtd === 1 ? 'Só dá para escolher uma. Desmarque a outra antes.' : `Só dá para escolher ${qtd}. Desmarque uma antes.`); return; }
        else marcadas.add(m);
        marca.textContent = marcadas.has(m) ? '✓' : '';
        linha.classList.toggle('marcado', marcadas.has(m));
        atualizar();
      });
      const ver = el('button', 'item-multi-ver', 'i');
      ver.type = 'button';
      ver.setAttribute('aria-label', `Ver ${m.nome}`);
      ver.addEventListener('click', () => dialogo(m.nome, (c) => c.append(fichaDaMagia(m)), [{ texto: 'Fechar', valor: true }]));
      linha.append(tocar, ver);
      return { m, chave: semAcento(`${m.nome} ${m.en} ${m.en2 || ''} ${m.escola}`), no: linha };
    });
    corpo.append(conta);
    listaComBusca(corpo, itens, (n) => `Buscar entre ${n} magias`);
    atualizar();
  }, [{ texto: 'Pular', valor: [] }, { id: 'ok', texto: 'Adicionar', valor: () => [...marcadas] }]).then(r => {
    r = r || [];
    magiasPuladas += Math.max(0, Math.min(qtd, opcoes.length) - r.length);
    return r;
  });
}

// Põe as magias na ficha. Preparadas até o limite; as do grimório além disso ficam só no livro.
function adicionarMagias(lista, { gratis = false, classe = '' } = {}) {
  for (const m of lista) {
    const nova = magiaParaFicha(m);
    nova.origem = classe;
    if (nova.nivel > 0) {
      const info = infoMagias();
      nova.preparada = info.preparadas < info.preparadasMax;
    }
    if (gratis) nova.notas = 'Copiada de graça (Sábio da Adivinhação).';
    p.magias.push(nova);
  }
  if (lista.length) { salvar(); desenhar(); }
}

// ---------- Magias novas ao criar (nível 1) e ao subir de nível ----------
// Escolhas puladas (Voltar/Pular): avisa no fim quantas magias ainda faltam.
let magiasPuladas = 0;
async function escolherMagiasDoNivel(classeId, nivelClasse) {
  magiasPuladas = 0;
  await escolherMagiasDoNivelSem(classeId, nivelClasse);
  if (magiasPuladas) avisar(magiasPuladas === 1 ? 'Ficou 1 magia por escolher: use o + na página Magias.' : `Ficaram ${magiasPuladas} magias por escolher: use o + na página Magias.`);
}
async function escolherMagiasDoNivelSem(classeId, nivelClasse) {
  const d = classeDoSRD(classeId);
  if (!d || !d.conjuracao) return;
  const conj = d.conjuracao;
  const maior = maiorNivelDeMagia(d, nivelClasse);
  const daClasse = (m) => m.classes.includes(classeId);
  const antes = (lista) => (nivelClasse > 1 ? lista[nivelClasse - 2] || 0 : 0);
  const truques = (conj.truques[nivelClasse - 1] || 0) - antes(conj.truques);
  if (truques > 0) {
    adicionarMagias(await escolherVariasMagias({
      titulo: truques > 1 ? `${truques} truques novos` : 'Truque novo',
      texto: `${d.nome} ${nivelClasse}: truques de ${d.nome}.`, qtd: truques,
      filtro: (m) => m.nivel === 0 && daClasse(m),
    }), { classe: classeId });
  }
  if (classeId === 'mago') {
    // Grimório: 6 magias de 1º nível no começo e mais 2 a cada nível de Mago.
    const qtd = nivelClasse === 1 ? 6 : 2;
    adicionarMagias(await escolherVariasMagias({
      titulo: nivelClasse === 1 ? 'Grimório: 6 magias' : 'Grimório: 2 magias novas',
      texto: `Magias de Mago de até ${maior}º nível para o seu grimório (as preparadas ficam marcadas até o limite).`, qtd,
      filtro: (m) => m.nivel >= 1 && m.nivel <= maior && daClasse(m),
    }), { classe: classeId });
  } else {
    const prep = (conj.preparadas[nivelClasse - 1] || 0) - antes(conj.preparadas);
    if (prep > 0 && maior > 0) {
      adicionarMagias(await escolherVariasMagias({
        titulo: prep > 1 ? `${prep} magias novas` : 'Magia nova',
        texto: `${d.nome} ${nivelClasse}: magias de ${d.nome} de até ${maior}º nível.`, qtd: prep,
        filtro: (m) => m.nivel >= 1 && m.nivel <= maior && daClasse(m),
      }), { classe: classeId });
    }
  }
  if (classeId !== 'mago') return;
  // Sábio da Adivinhação: 2 de graça no 3; depois 1 a cada nível de espaço novo.
  if (ehAdivinho()) {
    const ganhouNivel = nivelClasse > 3 && maior > maiorNivelDeMagia(d, nivelClasse - 1);
    if (nivelClasse === 3 || ganhouNivel) {
      const limite = nivelClasse === 3 ? 2 : maior;
      adicionarMagias(await escolherVariasMagias({
        titulo: 'Sábio da Adivinhação',
        texto: nivelClasse === 3 ? 'Duas magias de Adivinhação de Mago de até 2º nível, de graça.' : `Uma magia de Adivinhação de Mago de até ${maior}º nível, de graça.`,
        qtd: nivelClasse === 3 ? 2 : 1,
        filtro: (m) => m.nivel >= 1 && m.nivel <= limite && daClasse(m) && m.escola === 'Adivinhação',
      }), { gratis: true, classe: 'mago' });
    }
  }
  if (nivelClasse === 2) await escolherErudito();
  if (nivelClasse === 18) await escolherMaestria();
  if (nivelClasse === 20) await escolherAssinatura();
  // Maestria e Assinatura saem da contagem: avisa que dá para preparar mais.
  const info = infoMagias();
  if (info.preparadas < info.preparadasMax) avisar(`Você pode preparar mais ${info.preparadasMax - info.preparadas === 1 ? '1 magia' : (info.preparadasMax - info.preparadas) + ' magias'} do grimório (página Magias, toque e "Marcar preparada").`);
}

// ---------- Erudito (Mago 2): Especialização numa perícia de estudo ----------
const PERICIAS_ERUDITO = ['arcanismo', 'historia', 'investigacao', 'medicina', 'natureza', 'religiao'];
async function escolherErudito() {
  const prof = PERICIAS_ERUDITO.filter(id => p.pericias[id] >= 1);
  const lista = (prof.length ? prof : PERICIAS_ERUDITO).map(id => [id, nomePericia(id) + (p.pericias[id] === 2 ? ' (já tem)' : '')]);
  const v = await dialogo('Erudito', (corpo, ctx) => {
    corpo.append(el('p', 'dialogo-dica', prof.length
      ? 'Escolha uma perícia em que você é proficiente: ela ganha Especialização (o dobro da proficiência).'
      : 'Você não é proficiente em nenhuma destas. Escolha uma: ela fica com proficiência e Especialização.'));
    corpo.append(radios(lista, null, (x) => { ctx.valor = x; }));
  }, [{ texto: 'Depois', valor: null }, { texto: 'Aplicar', valor: (ctx) => ctx.valor || undefined }]);
  if (!v) return;
  p.pericias[v] = 2;
  const c = p.caracteristicas.find(x => semAcento(x.nome) === 'erudito');
  if (c && !/Escolhida:/.test(c.descricao)) c.descricao += `\n\nEscolhida: ${nomePericia(v)}.`;
  salvar(); desenhar();
}

// ---------- Maestria em Magia (18) e Magias Assinatura (20) ----------
const tempoDeAcao = (m) => { const r = refDaMagia(m); return /^Ação( ou Ritual)?$/.test(r ? r.tempo : 'Ação'); };
async function escolherMaestria() {
  const escolhas = {};
  for (const n of [1, 2]) {
    const lista = p.magias.map((m, i) => [m, i]).filter(([m]) => m.nivel === n && noGrimorio(m) && tempoDeAcao(m));
    if (!lista.length) { avisar(`Maestria em Magia: o grimório não tem magia de ${n}º nível com tempo de Ação.`); continue; }
    const atual = lista.find(([m]) => m.especial === 'maestria');
    const v = await dialogo(`Maestria em Magia (${n}º nível)`, (corpo, ctx) => {
      corpo.append(el('p', 'dialogo-dica', 'Fica sempre preparada e você a lança no nível dela sem gastar espaço. Pode trocar depois de um Descanso Longo.'));
      ctx.valor = String(atual ? atual[1] : lista[0][1]);
      corpo.append(radios(lista.map(([m, i]) => [String(i), m.nome]), ctx.valor, (x) => { ctx.valor = x; }));
    }, [{ texto: 'Depois', valor: null }, { texto: 'Aplicar', valor: (ctx) => ctx.valor ?? undefined }]);
    if (v !== null) escolhas[n] = Number(v);
  }
  if (!Object.keys(escolhas).length) return;
  for (const [n, i] of Object.entries(escolhas)) {
    for (const m of p.magias) if (m.especial === 'maestria' && m.nivel === Number(n)) m.especial = '';
    p.magias[i].especial = 'maestria';
    p.magias[i].preparada = true;
  }
  salvar(); desenhar();
}
async function escolherAssinatura() {
  const lista = p.magias.map((m, i) => [m, i]).filter(([m]) => m.nivel === 3 && noGrimorio(m));
  if (lista.length < 1) { avisar('Magias Assinatura: o grimório não tem magias de 3º nível.'); return; }
  const v = await dialogo('Magias Assinatura', (corpo, ctx) => {
    corpo.append(el('p', 'dialogo-dica', 'Escolha duas magias de 3º nível: ficam sempre preparadas e cada uma pode ser lançada uma vez sem espaço (volta no Descanso Curto ou Longo).'));
    ctx.valor = new Set(lista.filter(([m]) => m.especial === 'assinatura').map(([, i]) => i));
    for (const [m, i] of lista) {
      const linha = caixaSelecaoSimples(m.nome, ctx.valor.has(i), (ligado, caixa) => {
        if (ligado && ctx.valor.size >= 2) { caixa.checked = false; avisar('São duas magias. Desmarque uma antes.'); return; }
        if (ligado) ctx.valor.add(i); else ctx.valor.delete(i);
      });
      corpo.append(linha);
    }
  }, [{ texto: 'Depois', valor: null }, { texto: 'Aplicar', valor: (ctx) => (ctx.valor.size ? [...ctx.valor] : undefined) }]);
  if (!v) return;
  for (const m of p.magias) if (m.especial === 'assinatura') { m.especial = ''; m.livreUsada = false; }
  for (const i of v) { p.magias[i].especial = 'assinatura'; p.magias[i].preparada = true; p.magias[i].livreUsada = false; }
  salvar(); desenhar();
}
function caixaSelecaoSimples(texto, ligado, aoMudar) {
  const l = el('label', 'linha-marcar');
  const c = el('input');
  c.type = 'checkbox';
  c.checked = ligado;
  c.addEventListener('change', () => aoMudar(c.checked, c));
  l.append(c, el('span', '', texto));
  return l;
}

// ---------- Lançar: escolher o espaço, Assinatura/Maestria, Ritual, Adivinhação Especialista ----------
async function lancarMagia(i, modo = 'espaco') {
  const m = p.magias[i];
  const ref = refDaMagia(m);
  if (!(await confirmarConcentracao(m, ref))) return;
  // Concentração e efeitos (Armadura Arcana, Escudo) só ligam quando a magia é lançada de fato,
  // e entram no mesmo Desfazer.
  const efeitos = () => ligarEfeitoDaMagia(m, ref);
  if (modo === 'ritual' || modo === 'maestria') {
    const msg = modo === 'ritual' ? `${m.nome} como Ritual: +10 minutos, sem gastar espaço.` : `${m.nome} (Maestria em Magia): sem gastar espaço.`;
    if (temEfeito(ref)) comDesfazer(msg, efeitos); else avisar(msg);
    return;
  }
  if (modo === 'assinatura' || modo === 'gratis') {
    comDesfazer(modo === 'assinatura' ? `${m.nome} (Assinatura): uso grátis gasto até o próximo descanso` : `${m.nome}: uso sem espaço gasto até o Descanso Longo`, () => { m.livreUsada = true; efeitos(); });
    return;
  }
  const antes = structuredClone(p);
  const alvo = p;
  // Espaço: o do nível da magia ou um maior (Usando um Espaço de Magia de Nível Superior).
  const livres = Object.entries(p.espacos).map(([n, e]) => [Number(n), e])
    .filter(([n, e]) => n >= m.nivel && e.max - e.usados > 0).sort((a, b) => a[0] - b[0]);
  if (!livres.length) { avisar(`Sem espaços de ${ORDINAIS[m.nivel]} ou maiores. Um descanso longo devolve.`); return; }
  let nivel = livres[0][0];
  if (livres.length > 1) {
    const v = await dialogo(`Lançar ${m.nome}`, (corpo, ctx) => {
      corpo.append(el('p', 'dialogo-dica', 'Qual espaço de magia? Num espaço maior, a magia pode ficar mais forte (veja "Usando um Espaço de Magia de Nível Superior").'));
      ctx.valor = String(nivel);
      corpo.append(radios(livres.map(([n, e]) => [String(n), `${ORDINAIS[n]} (restam ${e.max - e.usados})`]), ctx.valor, (x) => { ctx.valor = x; }));
    }, [{ texto: 'Cancelar', valor: null }, { texto: 'Lançar', valor: (ctx) => ctx.valor }]);
    if (v === null || p !== alvo) return;
    nivel = Number(v);
    // Outro lançamento pode ter gastado o espaço enquanto a escolha estava aberta.
    if (p.espacos[nivel].usados >= p.espacos[nivel].max) { avisar(`Sem espaços de ${ORDINAIS[nivel]} sobrando.`); return; }
  }
  const esp = p.espacos[nivel];
  comDesfazer(`${m.nome}: espaço de ${ORDINAIS[nivel]} gasto`, () => { esp.usados += 1; efeitos(); });
  // O diálogo da Adivinhação Especialista esconde o Desfazer: um novo, que volta os dois, aparece depois.
  if (await adivinhacaoEspecialista(m, nivel)) {
    avisar(`${m.nome} lançada`, 'Desfazer', () => {
      const k = personagens.indexOf(alvo); if (k < 0 || p !== alvo) return;
      personagens[k] = antes; p = antes; salvar(); desenhar(true);
    });
  }
}

// Adivinho 6+: magia de Adivinhação com espaço de 2º+ devolve um espaço gasto menor (até 5º).
async function adivinhacaoEspecialista(m, nivel) {
  const r = refDaMagia(m);
  if (!ehAdivinho() || nivelNaClasse('mago') < 6 || nivel < 2 || !r || r.escola !== 'Adivinhação') return false;
  const gastos = Object.entries(p.espacos).map(([n, e]) => [Number(n), e])
    .filter(([n, e]) => n < nivel && n <= 5 && e.usados > 0).sort((a, b) => b[0] - a[0]);
  if (!gastos.length) return false;
  const v = await dialogo('Adivinhação Especialista', (corpo, ctx) => {
    corpo.append(el('p', 'dialogo-dica', `Você lançou uma magia de Adivinhação com espaço de ${nivel}º nível: recupere um espaço gasto de nível menor (até 5º).`));
    ctx.valor = String(gastos[0][0]);
    corpo.append(radios(gastos.map(([n]) => [String(n), ORDINAIS[n]]), ctx.valor, (x) => { ctx.valor = x; }));
  }, [{ texto: 'Agora não', valor: null }, { texto: 'Recuperar', valor: (ctx) => ctx.valor }]);
  if (v !== null) { p.espacos[v].usados -= 1; salvar(); desenhar(); }
  return true;
}

// ---------- Descanso curto: Recuperação Arcana e Memorizar Magia ----------
async function descansoCurtoDoMago(direto = false) {
  // Assinatura e Terceiro Olho voltam no descanso curto (e o Terceiro Olho acaba ao começar um descanso).
  const voltou = p.magias.some(m => m.livreUsada && m.especial === 'assinatura') || p.terceiroOlho.usado || p.terceiroOlho.ativo;
  for (const m of p.magias) if (m.especial === 'assinatura') m.livreUsada = false;
  p.terceiroOlho = { ativo: '', usado: false };
  if (voltou) { salvar(); desenhar(); }
  const nivel = nivelNaClasse('mago');
  if (!nivel) return;
  if (!p.recuperacaoArcanaUsada) await recuperacaoArcana(nivel, direto);
  if (nivel >= 5) await memorizarMagia(direto);
}

async function recuperacaoArcana(nivelMago, direto = false) {
  const limite = Math.ceil(nivelMago / 2);
  const gastos = Object.entries(p.espacos).map(([n, e]) => [Number(n), e]).filter(([n, e]) => n <= 5 && n <= limite && e.usados > 0);
  if (!gastos.length) return;
  const escolha = {};
  const r = await dialogo('Recuperação Arcana', (corpo, ctx) => {
    const resto = el('p', 'dialogo-dica');
    const soma = () => Object.entries(escolha).reduce((s, [n, q]) => s + Number(n) * q, 0);
    const atualizar = () => { resto.textContent = `Some até ${limite} ${limite === 1 ? 'nível' : 'níveis'} de espaços (nenhum de 6º ou mais). Escolhido: ${soma()} de ${limite}. Uma vez por Descanso Longo.`; if (ctx.botoes.Recuperar) ctx.botoes.Recuperar.disabled = soma() === 0; };
    corpo.append(resto);
    for (const [n, e] of gastos) {
      escolha[n] = 0;
      const linha = el('div', 'linha-recuperar');
      const valor = el('b', '', '0');
      const menos = el('button', 'botao-redondo', '−'); menos.type = 'button';
      const mais = el('button', 'botao-redondo', '+'); mais.type = 'button';
      menos.addEventListener('click', () => { if (escolha[n] > 0) { escolha[n]--; valor.textContent = escolha[n]; atualizar(); } });
      mais.addEventListener('click', () => {
        if (escolha[n] >= e.usados) return;
        if (soma() + n > limite) { avisar(`Passa de ${limite} ${limite === 1 ? 'nível' : 'níveis'}.`); return; }
        escolha[n]++; valor.textContent = escolha[n]; atualizar();
      });
      linha.append(el('span', '', `${ORDINAIS[n]} (gastos: ${e.usados})`), menos, valor, mais);
      corpo.append(linha);
    }
    atualizar();
  }, [{ texto: 'Agora não', valor: null }, { texto: 'Recuperar', valor: () => (Object.values(escolha).some(q => q > 0) ? true : undefined) }]);
  if (!r) return;
  const aplicar = () => {
    for (const [n, q] of Object.entries(escolha)) p.espacos[n].usados -= q;
    p.recuperacaoArcanaUsada = true;
  };
  if (direto) { aplicar(); salvar(); desenhar(); } else comDesfazer('Recuperação Arcana: espaços de volta', aplicar);
}

async function memorizarMagia(direto = false) {
  const prep = p.magias.map((m, i) => [m, i]).filter(([m]) => noGrimorio(m) && m.preparada && !m.especial);
  const livro = p.magias.map((m, i) => [m, i]).filter(([m]) => noGrimorio(m) && !m.preparada);
  if (!prep.length || !livro.length) return;
  const r = await dialogo('Memorizar Magia', (corpo, ctx) => {
    corpo.append(el('p', 'dialogo-dica', 'Depois do Descanso Curto você pode trocar uma magia preparada por outra do grimório.'));
    const tirar = caixaSelecao('Deixar de preparar:', prep.map(([m, i]) => [String(i), m.nome]), String(prep[0][1]));
    const por = caixaSelecao('Preparar no lugar:', livro.map(([m, i]) => [String(i), `${m.nome} (${m.nivel}º)`]), String(livro[0][1]));
    corpo.append(tirar, por);
    ctx.ler = () => [Number(tirar.select.value), Number(por.select.value)];
  }, [{ texto: 'Não trocar', valor: null }, { texto: 'Trocar', valor: (ctx) => ctx.ler() }]);
  if (!r) return;
  const [a, b] = r;
  const aplicar = () => { p.magias[a].preparada = false; p.magias[b].preparada = true; };
  if (direto) { aplicar(); salvar(); desenhar(); } else comDesfazer(`${p.magias[b].nome} preparada no lugar de ${p.magias[a].nome}`, aplicar);
}

// ---------- O Terceiro Olho (Adivinho 10) ----------
const OPCOES_TERCEIRO_OLHO = [
  ['escuro', 'Visão no Escuro (36 m)'],
  ['idiomas', 'Ler qualquer idioma'],
  ['invisibilidade', 'Ver o Invisível sem gastar espaço'],
];
async function usarTerceiroOlho() {
  if (p.terceiroOlho.usado) {
    const ativo = (OPCOES_TERCEIRO_OLHO.find(o => o[0] === p.terceiroOlho.ativo) || [, 'nenhum'])[1];
    avisar(`Terceiro Olho já usado (ativo: ${ativo}). Volta depois de um Descanso Curto ou Longo.`);
    return;
  }
  const v = await dialogo('O Terceiro Olho', (corpo, ctx) => {
    corpo.append(el('p', 'dialogo-dica', 'Ação Bônus: escolha um benefício. Dura até você começar um Descanso Curto ou Longo.'));
    corpo.append(radios(OPCOES_TERCEIRO_OLHO, null, (x) => { ctx.valor = x; }));
  }, [{ texto: 'Cancelar', valor: null }, { texto: 'Usar', valor: (ctx) => ctx.valor || undefined }]);
  if (!v) return;
  comDesfazer('Terceiro Olho: ' + OPCOES_TERCEIRO_OLHO.find(o => o[0] === v)[1], () => { p.terceiroOlho = { ativo: v, usado: true }; });
}

// ---------- Caixa do Mago na página Ações ----------
function caixaDoMago() {
  const nivel = nivelNaClasse('mago');
  if (!nivel) return null;
  const caixa = el('div', 'caixa-mago');
  const info = infoMagias();
  const cab = el('div', 'portento-cab');
  cab.append(el('b', '', 'Mago'), el('small', '', `Grimório: ${info.grimorio} · Preparadas: ${info.preparadas} / ${info.preparadasMax}`));
  caixa.append(cab);
  const linha = (titulo, estado, aoTocar, classe = '') => {
    const b = el('button', 'linha-mago' + (classe ? ' ' + classe : ''));
    b.type = 'button';
    b.append(el('span', '', titulo), el('small', '', estado));
    b.addEventListener('click', aoTocar);
    caixa.append(b);
  };
  linha('Recuperação Arcana', p.recuperacaoArcanaUsada ? 'Usada (volta no Descanso Longo)' : `Disponível no Descanso Curto · até ${Math.ceil(nivel / 2)} ${Math.ceil(nivel / 2) === 1 ? 'nível' : 'níveis'}`,
    () => avisar(p.recuperacaoArcanaUsada ? 'Já usada. Volta depois de um Descanso Longo.' : 'Use ao terminar um Descanso Curto: menu ⋮ → Descanso → Descanso curto.'), p.recuperacaoArcanaUsada ? 'usado' : '');
  if (ehAdivinho() && nivel >= 10) {
    const ativo = OPCOES_TERCEIRO_OLHO.find(o => o[0] === p.terceiroOlho.ativo);
    linha('O Terceiro Olho (Ação Bônus)', ativo ? `Ativo: ${ativo[1]}` : p.terceiroOlho.usado ? 'Usado' : 'Disponível', usarTerceiroOlho, p.terceiroOlho.usado && !ativo ? 'usado' : ativo ? 'ativo' : '');
  }
  if (nivel >= 18) {
    const ms = p.magias.filter(m => m.especial === 'maestria').map(m => m.nome);
    linha('Maestria em Magia', ms.length ? ms.join(' · ') + ' (sem espaço)' : 'Toque para escolher', escolherMaestria);
  }
  if (nivel >= 20) {
    const as = p.magias.filter(m => m.especial === 'assinatura').map(m => m.nome + (m.livreUsada ? ' (usada)' : ''));
    linha('Magias Assinatura', as.length ? as.join(' · ') : 'Toque para escolher', escolherAssinatura);
  }
  // Rituais do grimório: o Mago lança sem preparar (Adepto de Rituais).
  const rituais = p.magias.map((m, i) => [m, i]).filter(([m]) => { const r = refDaMagia(m); return r && r.ritual && noGrimorio(m); });
  if (rituais.length) {
    const lista = el('div', 'rituais-mago');
    lista.append(el('small', '', 'Rituais do grimório (sem espaço, +10 min):'));
    for (const [m, i] of rituais) {
      const b = el('button', 'chip-acao', m.nome);
      b.type = 'button';
      b.addEventListener('click', () => folhaMagia(i));
      lista.append(b);
    }
    caixa.append(lista);
  }
  return caixa;
}

// ---------- Talentos que dão magias (Iniciado em Magia, Tocado pelas Fadas/Sombras...) ----------
// As magias vêm marcadas "Talento: ..." nas anotações: ficam preparadas e não contam no limite da classe.
const deTalento = (m) => /^(Talento|Espécie):/.test(m.notas || '');
// Não conta no limite de truques/preparadas: de talento ou espécie, ou marcada como extra.
const foraDoLimite = (m) => deTalento(m) || m.extra === true;
async function escolherMagiasDoTalento(t) {
  if (!t) return;
  const nota = `Talento: ${t.nome}`;
  const por = (lista) => {
    for (const m of lista) {
      if (p.magias.some(x => x.ref === m.id && deTalento(x))) continue;
      const nova = magiaParaFicha(m);
      nova.preparada = true;
      nova.notas = nota;
      p.magias.push(nova);
    }
    if (lista.length) { salvar(); desenhar(); }
  };
  const fixa = (id) => D5.magias.filter(m => m.id === id);
  const ini = t.id.match(/^iniciado-em-magia-(clerigo|druida|mago)$/);
  if (ini) {
    const cl = ini[1], nome = classeDoSRD(cl).nome;
    por(await escolherVariasMagias({ titulo: `${t.nome}: 2 truques`, texto: `Truques de ${nome}.`, qtd: 2, filtro: (m) => m.nivel === 0 && m.classes.includes(cl) }));
    por(await escolherVariasMagias({ titulo: `${t.nome}: magia de 1º nível`, texto: `Uma magia de 1º nível de ${nome} (uma vez por Descanso Longo sem espaço).`, qtd: 1, filtro: (m) => m.nivel === 1 && m.classes.includes(cl) }));
  } else if (t.id === 'tocado-pelas-fadas' || t.id === 'tocado-pelas-sombras') {
    const fadas = t.id === 'tocado-pelas-fadas';
    por(fixa(fadas ? 'passo-nebuloso' : 'invisibilidade'));
    const escolas = fadas ? ['Adivinhação', 'Encantamento'] : ['Ilusão', 'Necromancia'];
    por(await escolherVariasMagias({ titulo: `${t.nome}: magia de 1º nível`, texto: `Uma magia de 1º nível de ${escolas.join(' ou ')}.`, qtd: 1, filtro: (m) => m.nivel === 1 && escolas.includes(m.escola) }));
  } else if (t.id === 'telepata') por(fixa('detectar-pensamentos'));
  else if (t.id === 'telecinetico') por(fixa('mao-magica'));
  else if (t.id === 'conjurador-ritualista') {
    const qtd = profDe(p);
    por(await escolherVariasMagias({ titulo: `${t.nome}: rituais`, texto: `${qtd} magias de 1º nível com o marcador Ritual.`, qtd, filtro: (m) => m.nivel === 1 && m.ritual }));
  }
}

// ---------- Efeitos dos talentos na ficha (perícias, salvaguarda, PV, iniciativa, deslocamento) ----------
// Pede as escolhas que o talento tem (perícias) e aplica o que dá para aplicar sozinho.
async function aplicarEfeitoDoTalento(t, atributo = '') {
  if (!t) return;
  const todas = PERICIAS.map(s => s.id);
  const pedir = (titulo, texto, lista, qtd, rotulo = (id) => nomePericia(id)) => dialogo(titulo, (corpo, ctx) => {
    ctx.valor = new Set();
    corpo.append(el('p', 'dialogo-dica', texto));
    for (const id of lista) {
      corpo.append(caixaSelecaoSimples(rotulo(id), false, (ligado, caixa) => {
        if (ligado && ctx.valor.size >= qtd) { caixa.checked = false; avisar(`São ${qtd}. Desmarque uma antes.`); return; }
        if (ligado) ctx.valor.add(id); else ctx.valor.delete(id);
      }));
    }
  }, [{ texto: 'Depois', valor: null }, { texto: 'Aplicar', valor: (ctx) => (ctx.valor.size ? [...ctx.valor] : undefined) }]);
  const semProf = todas.filter(id => !(p.pericias[id] >= 1));
  const comProf = () => todas.filter(id => p.pericias[id] === 1);
  // Proficiência, ou Especialização se já for proficiente (Mente Aguçada, Observador).
  const profOuEsp = async (lista) => {
    const r = await pedir(t.nome, 'Escolha uma perícia: ganha proficiência, ou Especialização se você já for proficiente.', lista.filter(id => p.pericias[id] !== 2), 1,
      (id) => nomePericia(id) + (p.pericias[id] === 2 ? ' (já tem Especialização)' : p.pericias[id] === 1 ? ' → Especialização' : ''));
    if (r) p.pericias[r[0]] = Math.min(2, (p.pericias[r[0]] || 0) + 1);
  };
  switch (t.id) {
    case 'resiliente': if (atributo) p.salvaguardas[atributo] = true; break;
    case 'habilidoso': {
      const r = await pedir(t.nome, 'Escolha três perícias para ter proficiência (ferramentas: anote em Proficiências, na página Detalhes).', semProf, 3);
      if (r) for (const id of r) p.pericias[id] = 1;
      break;
    }
    case 'especialista-em-pericia': {
      const a = await pedir(t.nome, 'Uma perícia nova para ter proficiência.', semProf, 1);
      if (a) p.pericias[a[0]] = 1;
      const b = await pedir(t.nome, 'Uma perícia em que você é proficiente para ganhar Especialização.', comProf(), 1);
      if (b) p.pericias[b[0]] = 2;
      break;
    }
    case 'mente-agucada': await profOuEsp(['arcanismo', 'historia', 'investigacao', 'natureza', 'religiao']); break;
    case 'observador': await profOuEsp(['intuicao', 'investigacao', 'percepcao']); break;
    case 'dadiva-da-pericia': {
      for (const id of todas) if (!(p.pericias[id] >= 1)) p.pericias[id] = 1;
      const b = await pedir(t.nome, 'Uma perícia para ganhar Especialização.', comProf(), 1);
      if (b) p.pericias[b[0]] = 2;
      break;
    }
    case 'robusto': p.pvMax += 2 * p.nivel; p.pv += 2 * p.nivel; break;
    case 'dadiva-da-fortitude': p.pvMax += 40; p.pv += 40; break;
    case 'alerta': p.iniciativaProf = 1; break;
    case 'veloz': p.deslocamentos.andar.base = (p.deslocamentos.andar.base || 9) + 3; break;
    case 'dadiva-da-velocidade': p.deslocamentos.andar.base = (p.deslocamentos.andar.base || 9) + 9; break;
    default: return;
  }
  salvar(); desenhar();
}
// PV extra a cada nível: Robusto (+2) e Robustez Anã (+1).
const pvExtraPorNivel = () => (p.caracteristicas.some(c => c.nome === 'Robusto' && /Talento|Antecedente|Versátil/.test(c.origem)) ? 2 : 0) +
  (p.caracteristicas.some(c => c.nome === 'Robustez Anã') ? 1 : 0);
// Um talento novo na ficha: efeitos e magias.
async function aoGanharTalento(t, atributo = '') {
  await aplicarEfeitoDoTalento(t, atributo);
  await escolherMagiasDoTalento(t);
}

// ---------- Magias da espécie (Aasimar, linhagens élficas e gnômicas, legados ínferos) ----------
// Ficam sempre preparadas, marcadas "Espécie: ..." (não contam no limite da classe).
const MAGIAS_ESPECIE = {
  'Aasimar': { 1: ['luz'] },
  'Drow': { 1: ['luzes-dancantes'], 3: ['fogo-das-fadas'], 5: ['escuridao'] },
  'Alto Elfo': { 1: ['prestidigitacao'], 3: ['detectar-magia'], 5: ['passo-nebuloso'] },
  'Elfo da Floresta': { 1: ['arte-druidica'], 3: ['passos-longos'], 5: ['passos-sem-pegadas'] },
  'Gnomo da Floresta': { 1: ['ilusao-menor', 'falar-com-animais'] },
  'Gnomo das Rochas': { 1: ['reparar', 'prestidigitacao'] },
  'Abissal': { 1: ['rajada-de-veneno', 'taumaturgia'], 3: ['raio-nauseante'], 5: ['imobilizar-pessoa'] },
  'Ctônico': { 1: ['toque-arrepiante', 'taumaturgia'], 3: ['vitalidade-falsa'], 5: ['raio-do-enfraquecimento'] },
  'Infernal': { 1: ['raio-de-fogo', 'taumaturgia'], 3: ['repreensao-infernal'], 5: ['escuridao'] },
};
function magiasDaEspecie() {
  const raca = p.raca || '';
  const chave = Object.keys(MAGIAS_ESPECIE).find(k => raca === k || raca.includes(`(${k})`));
  if (!chave) return;
  let mudou = false;
  for (const [nivel, ids] of Object.entries(MAGIAS_ESPECIE[chave])) {
    if (p.nivel < Number(nivel)) continue;
    for (const id of ids) {
      const m = D5.magias.find(x => x.id === id);
      if (!m || p.magias.some(x => x.ref === id && deTalento(x))) continue;
      const nova = magiaParaFicha(m);
      nova.preparada = true;
      nova.notas = `Espécie: ${chave}` + (m.nivel ? ' (uma vez por Descanso Longo sem espaço)' : '');
      p.magias.push(nova);
      mudou = true;
    }
  }
  if (mudou) { salvar(); desenhar(); }
}

// Magias do grimório do Mago: as que entraram pelo Mago (ou de Mago, nas antigas), sem as de talento/espécie.
function noGrimorio(m) {
  if (deTalento(m) || m.nivel < 1) return false;
  if (m.origem) return m.origem === 'mago';
  const r = refDaMagia(m);
  return !r || r.classes.includes('mago');
}

// ---------- Tirar um talento da ficha: volta o que dá para voltar sozinho ----------
function desfazerEfeitoDoTalento(t) {
  const mudar = { robusto: () => { p.pvMax -= 2 * p.nivel; }, 'dadiva-da-fortitude': () => { p.pvMax -= 40; },
    alerta: () => { p.iniciativaProf = 0; }, veloz: () => { p.deslocamentos.andar.base -= 3; }, 'dadiva-da-velocidade': () => { p.deslocamentos.andar.base -= 9; } }[t.id];
  if (!mudar) return;
  mudar();
  p.pvMax = Math.max(1, p.pvMax);
  p.pv = Math.min(p.pv, p.pvMax);
  p.deslocamentos.andar.base = Math.max(0, p.deslocamentos.andar.base);
}
// O que não sai sozinho (para avisar).
function efeitoQueFica(t) {
  if (['resiliente'].includes(t.id)) return 'Confira a salvaguarda que ele deu.';
  if (['habilidoso', 'especialista-em-pericia', 'mente-agucada', 'observador', 'dadiva-da-pericia'].includes(t.id)) return 'Confira as perícias que ele deu.';
  if (/iniciado-em-magia|tocado-pelas|telepata|telecinetico|conjurador-ritualista/.test(t.id)) return 'As magias dele continuam na página de Magias.';
  if (t.aumento) return 'O aumento de atributo continua.';
  return '';
}
// Pacto (Bruxo): os espaços do pacto voltam no descanso curto.
function devolverEspacosDoPacto() {
  for (const c of p.classes) {
    const d = classeDoSRD(c.id);
    const conj = d && d.conjuracao;
    if (!conj || conj.tipo !== 'pacto' || !conj.espacosPacto) continue;
    const i = Math.min(20, c.nivel) - 1;
    const e = p.espacos[conj.nivelPacto[i]];
    if (e) e.usados = Math.max(0, e.usados - conj.espacosPacto[i]);
  }
}
// Trecho de uma linhagem/legado no texto do traço (só a parte da opção escolhida).
function trechoDaOpcao(texto, opcoes, escolhida) {
  const ini = texto.indexOf(escolhida + ':');
  if (ini < 0) return texto;
  const posicoes = opcoes.map(o => texto.indexOf(o + ':')).filter(x => x >= 0);
  const comeco = Math.min(...posicoes);
  const fim = Math.min(...posicoes.filter(x => x > ini), texto.length);
  return (texto.slice(0, comeco).trim() + '\n\n' + texto.slice(ini, fim).trim()).trim();
}

// ---------- Concentração e efeitos na CA ----------
// Lançar outra magia de Concentração encerra a anterior (pergunta antes).
async function confirmarConcentracao(m, ref) {
  if (!ref || !ref.concentracao) return true;
  if (p.concentracao && p.concentracao !== m.nome) {
    const ok = await dialogo('Concentração', (corpo) => corpo.append(el('p', 'dialogo-dica',
      `Você está concentrado em ${p.concentracao}. Lançar ${m.nome} encerra ${p.concentracao}.`)),
    [{ texto: 'Cancelar', valor: false }, { texto: 'Lançar', valor: true }]);
    if (!ok) return false;
  }
  return true;
}
function temEfeito(ref) {
  return !!ref && (ref.concentracao || ref.en === 'Mage Armor' || ref.en === 'Shield');
}
// Só muda o personagem; quem chama salva e desenha (dentro do comDesfazer).
function ligarEfeitoDaMagia(m, ref) {
  if (!ref) return;
  if (ref.concentracao) p.concentracao = m.nome;
  if (ref.en === 'Mage Armor') p.efeitos.armaduraArcana = true;
  else if (ref.en === 'Shield') p.efeitos.escudoArcano = true;
}
// Faixa com o que está ativo (Concentração, Armadura Arcana, Escudo): tocar no ✕ encerra.
function faixaEfeitos() {
  const itens = [];
  if (p.concentracao) itens.push([`Concentrando: ${p.concentracao}`, () => { p.concentracao = ''; }]);
  if (p.efeitos.armaduraArcana) itens.push(['Armadura Arcana (CA 13 + Des)', () => { p.efeitos.armaduraArcana = false; }]);
  if (p.efeitos.escudoArcano) itens.push(['Escudo Arcano (+5 CA)', () => { p.efeitos.escudoArcano = false; }]);
  if (!itens.length) return null;
  const faixa = el('div', 'faixa-efeitos');
  for (const [texto, encerrar] of itens) {
    const b = el('button', 'efeito-ativo');
    b.type = 'button';
    b.append(el('span', '', texto), el('b', '', '✕'));
    b.setAttribute('aria-label', 'Encerrar ' + texto);
    b.addEventListener('click', () => comDesfazer(`${texto}: encerrado`, encerrar));
    faixa.append(b);
  }
  return faixa;
}
// Dano com Concentração: lembra a salvaguarda de Constituição (CD 10 ou metade do dano, até 30).
function lembrarConcentracao(dano) {
  if (!p.concentracao || dano <= 0) return;
  const cd = Math.min(30, Math.max(10, Math.floor(dano / 2)));
  setTimeout(() => avisar(`Concentração (${p.concentracao}): salvaguarda de Constituição CD ${cd} (${comSinal(salvaguarda(p, 'con'))})`), 5200);   // depois do Desfazer do dano
}

// ---------- Equipamento inicial: "Escolha A ou B: (A) ...; ou (B) N PO" vira itens e moedas ----------
// "(A) itens e N PO; (B) ...; ou (C) N PO" → [{ letra, itens, po }] (a opção só de ouro tem itens vazios).
function lerEquipamento(texto) {
  const pedacos = String(texto || '').split(/\(([A-E])\)\s*/).slice(1);
  const opcoes = [];
  for (let k = 0; k + 1 < pedacos.length; k += 2) {
    const corpo = pedacos[k + 1].replace(/;?\s*(ou\s*)?$/, '').replace(/[.;]\s*$/, '').trim();
    const partes = corpo.replace(/ e (\d+ PO)$/, ', $1').split(/,\s*(?![^()]*\))/).map(s => s.trim()).filter(Boolean);
    const itens = [];
    let po = 0;
    for (const s of partes) {
      const ouro = s.match(/^(\d+)\s*PO$/);
      if (ouro) { po += Number(ouro[1]); continue; }
      const q = s.match(/^(\d+)\s+(.+)$/);
      let nome = q ? q[2] : s, qtd = q ? Number(q[1]) : 1;
      // Plural simples de volta ao singular para achar na lista ("2 Adagas" → Adaga).
      const arma = D5.armas.find(a => semAcento(a.nome) === semAcento(nome) || semAcento(a.nome) + 's' === semAcento(nome));
      if (arma) nome = arma.nome;
      const semPrefixo = semAcento(nome).replace(/^armadura de /, '');
      const armadura = D5.armaduras.find(a => semAcento(a.nome) === semPrefixo);
      itens.push({ nome, qtd, categoria: arma ? 'armas' : armadura ? 'armaduras' : /ferramenta|suprimentos|kit|instrumento|jogo/i.test(nome) ? 'ferramentas' : 'diversos', arma });
    }
    opcoes.push({ letra: pedacos[k], itens, po });
  }
  return opcoes.length >= 2 ? opcoes : null;
}
const textoOpcaoEquip = (o) => o.itens.length
  ? o.letra + ': ' + o.itens.map(i => (i.qtd > 1 ? i.qtd + '× ' : '') + i.nome).join(', ') + (o.po ? `, ${o.po} PO` : '')
  : `${o.letra}: ${o.po} PO`;
async function escolherEquipamentoInicial(fontes) {
  const opcoes = fontes.map(([nome, texto]) => [nome, lerEquipamento(texto)]).filter(([, e]) => e);
  if (!opcoes.length) return;
  const r = await dialogo('Equipamento inicial', (corpo, ctx) => {
    ctx.valor = {};
    corpo.append(el('p', 'dialogo-dica', 'Escolha uma opção para cada um (a última é só ouro). Os itens vão para o inventário e as armas para Ataques.'));
    for (const [nome, e] of opcoes) {
      ctx.valor[nome] = e[0].letra;
      corpo.append(el('h3', 'sub-titulo', nome));
      const r = radios(e.map(o => [o.letra, textoOpcaoEquip(o)]), e[0].letra, (v) => { ctx.valor[nome] = v; });
      r.classList.add('radios-largos');
      corpo.append(r);
    }
  }, [{ texto: 'Depois', valor: null }, { texto: 'Aplicar', valor: (ctx) => ctx.valor }]);
  if (!r) return;
  for (const [nome, e] of opcoes) {
    const o = e.find(x => x.letra === r[nome]) || e[0];
    p.moedas.po += o.po;
    for (const it of o.itens) {
      // Mesmo item vindo da classe e do antecedente (ex.: Adagas): soma a quantidade.
      const ja = p.equipamentos.find(x => semAcento(x.nome) === semAcento(it.nome));
      if (ja) ja.qtd = (Number(ja.qtd) || 1) + it.qtd;
      else p.equipamentos.push(limparItem({ nome: it.nome, qtd: it.qtd, categoria: it.categoria }));
      if (it.arma && !p.ataques.some(a => a.nome === it.arma.nome)) p.ataques.push(limparAtaque(armaParaFicha(it.arma)));
    }
  }
  salvar(); desenhar();
}
