// Ficha de Personagem: subir de nível, classes (multiclasse) e Dados de Vida.
// Os diálogos imitam os do Android: cartão branco no meio da tela, botões embaixo.
'use strict';

// Pede um número (ex.: quanto curou o Dado de Vida que o jogador rolou). null = cancelou.
async function pedirNumero(titulo, textoDica, { min = 0, max = 999, valor = '', ok = 'OK' } = {}) {
  const v = await dialogo(titulo, (corpo, ctx) => {
    if (textoDica) corpo.append(el('p', 'dialogo-dica', textoDica));
    const i = entrada(valor, 'number', { foco: true, min, max, inputMode: 'numeric' });
    i.className = 'sublinhado grande';
    i.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') ctx.botoes[ok].click(); });
    corpo.append(i);
    ctx.ler = () => {
      if (String(i.value).trim() === '') { i.focus(); return undefined; }
      const n = numeroDe(i, NaN);
      if (!Number.isFinite(n) || n < min || n > max) { avisar(`Digite um número de ${min} a ${max}.`); return undefined; }
      return n;
    };
  }, [{ texto: 'Cancelar', valor: null }, { texto: ok, valor: (ctx) => ctx.ler() }]);
  return v;
}

// ---------- Diálogo (devolve uma Promise com o valor do botão; voltar/fora = null) ----------
function dialogo(titulo, montar, botoes) {
  esconderAviso();
  return new Promise((resolve) => {
    let resultado = null;
    const fundo = el('div', 'dialogo-fundo');
    const caixa = el('div', 'dialogo');
    caixa.setAttribute('role', 'dialog');
    caixa.setAttribute('aria-modal', 'true');
    const h = titulo ? el('h2', '', titulo) : null;
    if (h) { h.id = 'dlg-' + Math.random().toString(36).slice(2, 8); h.tabIndex = -1; caixa.setAttribute('aria-labelledby', h.id); caixa.append(h); }
    const corpo = el('div', 'dialogo-corpo');
    const ctx = { valor: null, corpo, botoes: {} };
    let porBotao = false;
    const fechar = (valor) => { resultado = valor; voltar(); };
    ctx.fechar = fechar;
    const rodape = el('div', 'dialogo-botoes');
    for (const b of botoes) {
      const x = el('button', '', b.texto);
      x.type = 'button';
      x.addEventListener('click', () => {
        const v = typeof b.valor === 'function' ? b.valor(ctx) : b.valor;
        if (v === undefined) return;   // undefined = não fecha (ex.: falta escolher algo)
        porBotao = true;
        fechar(v);
      });
      ctx.botoes[b.id || b.texto] = x;
      rodape.append(x);
    }
    caixa.append(corpo, rodape);
    fundo.append(caixa);
    document.body.append(fundo);
    if (montar) montar(corpo, ctx);
    if (corpo.querySelector('.valor-azul, .pv-colunas, .linha-dados-vida')) caixa.classList.add('edicao');
    // O 2º toque de um toque duplo (ex.: no "+ Álbum") não fecha o diálogo que acabou de abrir.
    const aberto = performance.now();
    fundo.addEventListener('click', (ev) => { if (ev.target === fundo && performance.now() - aberto > 350) fechar(null); });
    // Editores de um valor que já existe (botão com aoSair): voltar ou tocar fora também salva.
    // Passos de um fluxo e itens novos não: voltar = cancelar.
    // Valor inválido: a janela fica aberta na 1ª vez; voltar de novo descarta.
    const salvador = botoes.find(b => b.aoSair && typeof b.valor === 'function');
    let insistiu = false;
    const aoFechar = () => {
      if (!porBotao && salvador && resultado === null) {
        let v;
        try { v = salvador.valor(ctx); } catch { v = undefined; }
        if (v !== undefined) resultado = v;
        else if (!insistiu) {
          insistiu = true;
          setTimeout(() => abrirCamada(aoFechar));   // depois do popstate terminar
          const msg = document.querySelector('#snackbar.visivel span');
          avisar((msg ? msg.textContent + ' ' : '') + 'Corrija, ou volte de novo para descartar.');
          return;
        }
      }
      fundo.remove(); resolve(resultado);
    };
    abrirCamada(aoFechar);
    // O foco vai para o diálogo (o Tab não anda mais pela página de trás).
    // (no título, não num campo: no celular isso abriria o teclado sozinho)
    const foco = caixa.contains(document.activeElement) ? null : h || rodape.lastElementChild;
    if (foco) try { foco.focus({ preventScroll: true }); } catch { /* sem foco */ }
  });
}

// Lista de opções com bolinha (radio), como no Android.
function radios(opcoes, atual, aoMudar) {
  const caixa = el('div', 'radios');
  const nome = 'r' + Math.random().toString(36).slice(2);
  for (const [valor, texto, sub] of opcoes) {
    const l = el('label', 'radio');
    const r = el('input');
    r.type = 'radio'; r.name = nome; r.value = valor; r.checked = valor === atual;
    r.addEventListener('change', () => aoMudar(valor));
    const t = el('span');
    t.append(texto);
    if (sub) t.append(el('small', '', sub));
    l.append(r, t);
    caixa.append(l);
  }
  return caixa;
}

// ---------- Subir de nível ----------
const classeDoSRD = (id) => D5.classes.find(c => c.id === id) || null;
// Primeiro atributo de uma classe (multiclasse 2024 pede 13 nele).
function requisitoMulticlasse(id) {
  const d = classeDoSRD(id);
  return d ? d.atributoPrincipal : [];
}
// Multiclasse 2024: Monge, Paladino e Patrulheiro pedem 13 nos DOIS atributos; Guerreiro em um deles.
const REQUISITO_AMBOS = ['monge', 'paladino', 'patrulheiro'];
const temRequisito = (id) => {
  const req = requisitoMulticlasse(id);
  if (!req.length) return true;
  return REQUISITO_AMBOS.includes(id) ? req.every(a => p.atributos[a] >= 13) : req.some(a => p.atributos[a] >= 13);
};
const textoRequisito = (id) => requisitoMulticlasse(id).map(a => NOME_ATRIBUTO[a]).join(REQUISITO_AMBOS.includes(id) ? ' e ' : ' ou ') + ' 13';

let subindoDeNivel = false;
async function subirDeNivel() {
  if (subindoDeNivel) return;              // dois toques rápidos não sobem dois níveis
  subindoDeNivel = true;
  try { await subirUmNivel(); } finally { subindoDeNivel = false; }
}
async function subirUmNivel() {
  if (p.nivel >= 20) { avisar('Nível 20 é o máximo.'); return; }
  // 1) Qual classe sobe (ou uma nova, multiclasse)
  const opcoes = p.classes.map((c, i) => [String(i), c.nome || 'Classe']);
  opcoes.push(['multi', 'Multiclasse']);
  const qual = await dialogo(`Subir ${p.nome} de nível?`, (corpo, ctx) => {
    ctx.valor = '0';
    corpo.append(radios(opcoes, '0', (v) => { ctx.valor = v; }));
  }, [{ texto: 'Cancelar', valor: null }, { texto: 'Continuar', valor: (ctx) => ctx.valor }]);
  if (qual === null) return;

  let alvo;
  if (qual === 'multi') {
    const ja = new Set(p.classes.map(c => c.id));
    const lista = D5.classes.filter(c => !ja.has(c.id));
    const id = await dialogo('Nova classe', (corpo, ctx) => {
      corpo.append(el('p', 'dialogo-dica', 'Multiclasse (regra 2024): pede 13 ou mais no atributo principal da classe nova e das suas classes.'));
      corpo.append(radios(lista.map(c => [c.id, c.nome,
        `d${c.dadoVida} · ${textoRequisito(c.id)}` + (temRequisito(c.id) ? '' : ' ✗')]),
        null, (v) => { ctx.valor = v; }));
    }, [{ texto: 'Cancelar', valor: null }, { texto: 'Aplicar', valor: (ctx) => ctx.valor || undefined }]);
    if (!id) return;
    // Multiclasse (2024): 13 no atributo principal da classe nova E de cada classe que já tem.
    const faltam = [id, ...p.classes.map(c => c.id)].filter(x => classeDoSRD(x) && !temRequisito(x));
    if (faltam.length) {
      const seguir = await dialogo('Requisito de multiclasse', (corpo) => {
        corpo.append(el('p', 'dialogo-dica', 'Para multiclasse é preciso 13 ou mais no atributo principal da classe nova e de cada classe que você já tem. Falta em: ' +
          faltam.map(x => `${classeDoSRD(x).nome} (${textoRequisito(x)})`).join(', ') + '.'));
      }, [{ texto: 'Cancelar', valor: false }, { texto: 'Continuar assim', valor: true }]);
      if (!seguir) return;
    }
    const d = classeDoSRD(id);
    alvo = { id, nome: d.nome, nivel: 0, dadoVida: d.dadoVida, subclasse: '', gastos: 0, nova: true };
  } else {
    alvo = { ...p.classes[Number(qual)], indice: Number(qual) };
  }
  const dados = classeDoSRD(alvo.id);
  const nivelClasse = alvo.nivel + 1;

  // 2) Pontos de Vida: valor do dado (Máx / Média / Rolar) + CON + bônus extra
  const ganhoPV = await dialogoPV(alvo.dadoVida);
  if (ganhoPV === null) return;

  // 3) Aumento no Valor de Atributo (ou talento) nos níveis da classe que dão isso
  let aumento = null;
  if (ganhaAumento(dados, nivelClasse)) {
    aumento = await dialogoAumento(nivelClasse === 19);
    if (aumento === null) return;
  }

  // 4) Subclasse no nível 3
  let subclasse = alvo.subclasse;
  if (nivelClasse === 3 && !subclasse && dados) {
    subclasse = await dialogoSubclasse(dados);
    if (subclasse === null) return;
  }

  // Aplica tudo de uma vez (com Desfazer)
  const antes = structuredClone(p);
  const pvAntes = p.pvMax, profAntes = profDe(p), espAntes = JSON.stringify(p.espacos);
  const conjAntes = contagemMagias();
  const recAntes = new Map(p.recursos.map(r => [r.nome, r]));
  guardarFoto(p, fotoDoNivel(p));             // para Configurações → Voltar ao nível anterior
  if (alvo.nova) p.classes.push({ id: alvo.id, nome: alvo.nome, nivel: 1, dadoVida: alvo.dadoVida, subclasse: '', gastos: 0 });
  else p.classes[alvo.indice].nivel = nivelClasse;
  const c = alvo.nova ? p.classes[p.classes.length - 1] : p.classes[alvo.indice];
  c.subclasse = subclasse || c.subclasse;
  p.nivel = nivelTotal(p.classes);
  p.pvMax += ganhoPV + pvExtraPorNivel();       // Robusto (+2) e Robustez Anã (+1) por nível
  p.pv += ganhoPV + pvExtraPorNivel();
  const conAntes = modDe(p, 'con');
  if (aumento && aumento.atributos) p.atributos = aplicarAumento(p.atributos, aumento.atributos, aumento.max || 20);
  if (aumento && aumento.talento) {
    p.caracteristicas.push({ nome: aumento.talento.nome, origem: `Talento (${c.nome} ${nivelClasse})`, descricao: aumento.talento.descricao });
    if (aumento.talentoAtributo) p.atributos[aumento.talentoAtributo] = Math.min(aumento.talento.aumento.max || 20, p.atributos[aumento.talentoAtributo] + aumento.talento.aumento.qtd);
  }
  // Constituição subiu de modificador: os PV máximos sobem 1 por nível (todos os níveis).
  const ganhoCon = (modDe(p, 'con') - conAntes) * p.nivel;
  if (ganhoCon) { p.pvMax += ganhoCon; p.pv += ganhoCon; }
  const novas = caracteristicasDoNivel(dados, nivelClasse, c.subclasse);
  for (const x of novas) p.caracteristicas.push({ nome: x.nome, origem: `${c.nome} ${nivelClasse}`, descricao: x.descricao });
  atualizarConjuracao();
  salvar();
  desenhar();

  // 5) O que mudou
  const conjDepois = contagemMagias();
  const linhas = [`Pontos de Vida máximos: ${pvAntes} → ${p.pvMax}`];
  if (profDe(p) !== profAntes) linhas.push(`Bônus de proficiência: ${comSinal(profAntes)} → ${comSinal(profDe(p))}`);
  if (JSON.stringify(p.espacos) !== espAntes) {
    linhas.push('Espaços de magia: ' + Object.entries(p.espacos).map(([n, e]) => `${n}º ${e.max}`).join(' · '));
  }
  if (conjDepois.truques !== conjAntes.truques) linhas.push(`Truques: ${conjAntes.truques} → ${conjDepois.truques}`);
  // Contadores novos ou que mudaram (Dados de Superioridade 4d8 → 5d8...).
  const rotulo = (r) => `${r.max}${r.dado ? 'd' + r.dado : ''}`;
  for (const r of p.recursos) {
    const a = recAntes.get(r.nome);
    if (!a) linhas.push(`${r.nome}: ${rotulo(r)} (novo contador)`);
    else if (rotulo(a) !== rotulo(r)) linhas.push(`${r.nome}: ${rotulo(a)} → ${rotulo(r)}`);
  }
  if (conjDepois.preparadas !== conjAntes.preparadas) linhas.push(`Magias preparadas: ${conjAntes.preparadas} → ${conjDepois.preparadas}`);
  if (alvo.nova) linhas.push('Multiclasse: você ganha só parte das proficiências da classe nova (veja a regra de Multiclasse).');
  await dialogo(`${c.nome} ${nivelClasse}`, (corpo) => {
    for (const l of linhas) corpo.append(el('p', 'dialogo-linha', l));
    for (const x of novas) {
      const d = el('details', 'novidade');
      d.append(el('summary', '', x.nome), el('p', '', x.descricao));
      corpo.append(d);
    }
    if (!dados) corpo.append(el('p', 'dialogo-dica', 'Classe fora do SRD: escreva as características novas em Detalhes.'));
  }, [{ texto: 'Continuar', valor: true }]);
  await escolherEstiloSeGanhou(novas, c.id);
  await escolherManobrasSeGanhou(c, nivelClasse);
  await escolherMagiasDoNivel(c.id, nivelClasse);   // truques, grimório, Sábio da Adivinhação, Erudito...
  if (aumento && aumento.talento) await aoGanharTalento(aumento.talento, aumento.talentoAtributo);
  magiasDaEspecie();                                  // Drow, Alto Elfo, Tiferino... ganham magias nos níveis 3 e 5
  avisar(`${p.nome} chegou ao nível ${p.nivel}`, 'Desfazer', () => {
    const i = personagens.indexOf(p);
    personagens[i] = antes; p = antes; salvar(); desenhar(true);
  });
}

// ---------- Voltar ao nível anterior (Configurações) ----------
// Com a foto guardada ao subir: volta exatamente como estava. Sem foto (subiu antes desta
// versão ou por Editar classes): tira o último nível da classe escolhida pelas regras.
async function voltarNivelAnterior() {
  if (p.nivel <= 1) { avisar('Nível 1 é o mínimo.'); return; }
  const foto = fotoAnterior(p);
  const antes = structuredClone(p);
  let resumo;
  if (foto) {
    const de = classeENivelDe(p), para = classeENivelDe({ ...p, classes: foto.ficha.classes });
    const ok = await dialogo('Voltar ao nível anterior?', (corpo) => {
      corpo.append(el('p', 'dialogo-linha', `${de} → ${para}`),
        el('p', 'dialogo-dica', 'Volta como estava antes de subir: PV máximos, atributos, talento, características, magias, espaços e contadores. Inventário, moedas, anotações e o dano sofrido continuam.'));
    }, [{ texto: 'Cancelar', valor: false }, { texto: 'Voltar', valor: true }]);
    if (!ok) return;
    const novo = voltarParaFoto(p, foto);
    personagens[personagens.indexOf(p)] = novo; p = novo;
    resumo = `${p.nome} voltou ao nível ${p.nivel}`;
  } else {
    const r = await voltarNivelSemFoto();
    if (!r) return;
    resumo = r;
  }
  salvar(); desenhar(true);
  avisar(resumo, 'Desfazer', () => {
    personagens[personagens.indexOf(p)] = antes; p = antes; salvar(); desenhar(true);
  });
  const subir = await dialogo(resumo, (corpo) => {
    corpo.append(el('p', 'dialogo-dica', 'Quer subir de nível agora e escolher de novo (PV, aumento de atributo ou talento, subclasse, magias)?'));
  }, [{ texto: 'Agora não', valor: false }, { texto: 'Subir de nível', valor: true }]);
  if (subir) await subirDeNivel();
}

async function voltarNivelSemFoto() {
  let i = p.classes.length - 1;
  if (p.classes.length > 1) {
    const qual = await dialogo('De qual classe tirar o nível?', (corpo, ctx) => {
      ctx.valor = String(i);
      corpo.append(radios(p.classes.map((c, k) => [String(k), `${c.nome || 'Classe'} ${c.nivel}`]), ctx.valor, (v) => { ctx.valor = v; }));
    }, [{ texto: 'Cancelar', valor: null }, { texto: 'Continuar', valor: (ctx) => ctx.valor }]);
    if (qual === null) return null;
    i = Number(qual);
  }
  const c = p.classes[i];
  const nivelC = c.nivel;
  const origens = new Set([`${c.nome} ${nivelC}`, `Talento (${c.nome} ${nivelC})`]);
  const sairao = p.caracteristicas.filter(x => origens.has(x.origem));
  const media = Math.floor(c.dadoVida / 2) + 1 + modDe(p, 'con') + pvExtraPorNivel();
  const perde = await pedirNumero('Voltar ao nível anterior',
    `${c.nome} ${nivelC} → ${nivelC > 1 ? `${c.nome} ${nivelC - 1}` : 'sem esta classe'}. Esta ficha subiu antes de o app guardar uma cópia, então diga quantos PV máximos ela ganhou nesse nível (a média é ${media}).` +
    (sairao.length ? ` Saem: ${sairao.map(x => x.nome).join(', ')}.` : '') +
    ' Aumento de atributo e magias aprendidas nesse nível você desfaz à mão.',
    { min: 0, max: p.pvMax - 1, valor: Math.max(0, Math.min(media, p.pvMax - 1)), ok: 'Voltar' });
  if (perde === null || perde === undefined) return null;
  const desejadosAntes = contadoresDe(p, D5).map(k => simplesSub(k.nome));
  if (nivelC > 1) c.nivel = nivelC - 1;
  else p.classes.splice(i, 1);
  c.gastos = Math.min(c.gastos, c.nivel);
  p.nivel = nivelTotal(p.classes);
  p.caracteristicas = p.caracteristicas.filter(x => !origens.has(x.origem));
  p.pvMax = Math.max(1, p.pvMax - Number(perde));
  p.pv = Math.max(0, Math.min(p.pvMax, p.pv - Number(perde)));
  // Contadores que eram desta classe e somem no nível de baixo (Indomável no 9 → 8...).
  const desejados = contadoresDe(p, D5);
  const ficam = new Set(desejados.map(k => simplesSub(k.nome)));
  p.recursos = p.recursos.filter(r => !desejadosAntes.includes(simplesSub(r.nome)) || ficam.has(simplesSub(r.nome)));
  for (const k of desejados) {
    const r = p.recursos.find(x => simplesSub(x.nome) === simplesSub(k.nome));
    if (r) { r.max = k.max; if (k.dado) r.dado = k.dado; r.usados = Math.min(r.usados, r.max); }
  }
  atualizarConjuracao();
  return `${p.nome} voltou ao nível ${p.nivel}`;
}

function secaoNivelAnterior() {
  const sec = el('div', 'config-nivel');
  const foto = fotoAnterior(p);
  sec.append(el('h3', 'config-tit', 'Nível'),
    dica(p.nivel <= 1 ? 'Nível 1: não há nível anterior.'
      : foto ? `Volta ao nível ${p.nivel - 1} exatamente como estava antes de subir, e você pode subir de novo escolhendo outras coisas. Inventário, moedas e anotações não mudam.`
      : `Volta ao nível ${p.nivel - 1}. Esta ficha subiu antes de o app guardar cópias: ele tira a classe, as características e os PV desse nível; aumento de atributo e magias você confere.`));
  if (p.nivel > 1) sec.append(linhaBotoes(botaoFolha('Voltar ao nível anterior', '', () => { if (salvarAoFechar) salvarAoFechar(); fecharFolha(() => voltarNivelAnterior()); })));
  return sec;
}

function dialogoPV(dado) {
  const con = modDe(p, 'con');
  return dialogo('Pontos de Vida', (corpo, ctx) => {
    const atual = el('div', 'pv-colunas');
    const prox = el('b', '', '');
    const c1 = el('div'); c1.append(el('span', '', 'Atual'), el('b', '', String(p.pvMax)));
    const c2 = el('div'); c2.append(el('span', '', 'Próximo Nível'), prox);
    atual.append(c1, c2);
    const valor = entrada(mediaDadoVida(dado), 'number', { min: 1, max: dado, inputMode: 'numeric' });
    valor.className = 'sublinhado grande';
    const bonus = entrada(0, 'number');
    bonus.className = 'sublinhado';
    const conCampo = entrada(con, 'text', { readOnly: true, tabIndex: -1 });
    conCampo.className = 'sublinhado apagado';
    const calcular = () => {
      const v = Math.max(1, Math.min(dado, numeroDe(valor, 1)));
      ctx.valor = Math.max(1, v + con) + numeroDe(bonus, 0);
      prox.textContent = String(p.pvMax + ctx.valor);
    };
    const botoes = el('div', 'botoes-android');
    const b = (t, f) => { const x = el('button', '', t); x.type = 'button'; x.addEventListener('click', () => { f(); calcular(); }); return x; };
    botoes.append(
      b('Máx.', () => { valor.value = dado; }),
      b('Média', () => { valor.value = mediaDadoVida(dado); }),
      );
    const extras = el('div', 'pv-extras');
    const ex1 = el('label'); ex1.append(conCampo, el('span', '', 'Mod. CON'));
    const ex2 = el('label'); ex2.append(bonus, el('span', '', 'Bônus Extra'));
    extras.append(ex1, ex2);
    corpo.append(atual, valor, el('div', 'pv-dado', `Dado de Vida d${dado}`), botoes, extras);
    valor.addEventListener('input', calcular);
    bonus.addEventListener('input', calcular);
    calcular();
  }, [{ texto: 'Concluído', valor: (ctx) => ctx.valor }]);
}

// Selecionar um ou dois atributos (+2 em um ou +1 em dois). "Escolher Talento" troca por um talento.
async function dialogoAumento(epico) {
  for (;;) {
    const r = await dialogo(epico ? 'Dádiva Épica: aumente um ou dois atributos ou escolha um talento' : 'Selecione um ou dois atributos para aumentar', (corpo, ctx) => {
      ctx.valor = [];
      const lista = el('div', 'atributos-aumento');
      const caixas = [];
      const atualizar = () => {
        const marcados = caixas.filter(x => x.c.checked).map(x => x.id);
        ctx.valor = marcados;
        const novo = aplicarAumento(p.atributos, marcados);
        for (const x of caixas) {
          x.c.disabled = !x.c.checked && (marcados.length >= 2 || p.atributos[x.id] >= 20);
          const v = novo[x.id];
          x.valor.textContent = `${v}  (${comSinal(modificador(v))})`;
          x.valor.classList.toggle('subiu', v !== p.atributos[x.id]);
        }
      };
      for (const a of ATRIBUTOS) {
        const l = el('label', 'linha-aumento');
        const c = el('input'); c.type = 'checkbox';
        const valor = el('b');
        l.append(c, el('span', '', a.nome), valor);
        c.addEventListener('change', atualizar);
        caixas.push({ id: a.id, c, valor });
        lista.append(l);
      }
      corpo.append(lista);
      atualizar();
    }, [
      { texto: 'Escolher Talento', valor: 'talento' },
      { texto: 'Continuar', valor: (ctx) => (ctx.valor.length ? { atributos: ctx.valor } : undefined) },
    ]);
    if (r !== 'talento') return r;
    const t = await escolherTalento(epico ? 'Dádiva Épica' : 'Geral', { nivel: p.nivel + 1 });   // nível que vai ter
    if (!t) continue;                                  // voltou da lista: mostra os atributos de novo
    if (t.aumento && t.aumento.dividir) continue;      // "Aumento no Valor de Atributo" é o próprio diálogo
    const res = { talento: t };
    if (t.aumento && t.aumento.atributos.length) {
      const atr = await dialogo(`${t.nome}: +${t.aumento.qtd} em qual atributo?`, (corpo, ctx) => {
        ctx.valor = t.aumento.atributos[0];
        corpo.append(radios(t.aumento.atributos.map(a => [a, NOME_ATRIBUTO[a], `${p.atributos[a]} → ${Math.min(t.aumento.max || 20, p.atributos[a] + t.aumento.qtd)}`]),
          ctx.valor, (v) => { ctx.valor = v; }));
      }, [{ texto: 'Continuar', valor: (ctx) => ctx.valor }]);
      if (!atr) continue;
      res.talentoAtributo = atr;
    }
    return res;
  }
}

// Subclasses conhecidas de uma classe (a do SRD e as extras, como o Adivinho do Mago).
const subclassesDe = (dados) => (dados && (dados.subclasses || [dados.subclasse])) || [];
// Acha a subclasse pelo nome escrito: "Adivinho", "Adivinhação", "Diviner", "Escola de Adivinhação"...
// Tira "Caminho do", "Colégio do", "Domínio da", "School of", "Path of the"... dos DOIS lados
// (o nome escrito e o nome da lista), para "Berserker" achar "Caminho do Berserker".
const baseSubclasse = (t) => semAcento(String(t || ''))
  .replace(/^(escola|colegio|circulo|caminho|juramento|dominio|patrono|patrona)( d[aeo]s?| de)? /, '')
  .replace(/^(school|college|circle|path|oath|domain|way|warrior) of (the )?/, '')
  .replace(/^(o|a|os|as|the) /, '').trim();
function subclasseConhecida(dados, nome) {
  const n = baseSubclasse(nome);
  if (n.length < 4) return null;
  return subclassesDe(dados).find(s => {
    const a = baseSubclasse(s.nome), b = baseSubclasse(s.en);
    return n === a || n === b || n.slice(0, 5) === a.slice(0, 5) || (b && n.slice(0, 5) === b.slice(0, 5));
  }) || null;
}

// Fichas antigas: "Característica de <subclasse>" com o texto "escreva o que ela faz" vira as
// características de verdade daquele nível, quando a subclasse é conhecida.
const TEXTO_PROVISORIO = /^Característica da sua subclasse/;
function repararCaracteristicas(x) {
  let mudou = false;
  const nova = [];
  for (const c of x.caracteristicas) {
    const m = TEXTO_PROVISORIO.test(c.descricao || '') && c.nome.match(/^Característica de (.+)$/);
    const nivel = m && Number((c.origem.match(/(\d+)/) || [])[1]);
    const dados = m && classeDoSRD(acharClasse(c.origem));
    // "Característica de Subclasse" (ganha antes de escolher a subclasse): usa a subclasse que a classe tem agora.
    const nomeSub = m && (/^subclasse$/i.test(m[1]) ? ((x.classes.find(k => k.id === (dados && dados.id)) || {}).subclasse || '') : m[1]);
    const sub = dados && subclasseConhecida(dados, nomeSub);
    const reais = sub ? sub.caracteristicas.filter(s => s.nivel === nivel) : [];
    if (reais.length) {
      mudou = true;
      for (const r of reais) if (!nova.some(n => n.nome === r.nome) && !x.caracteristicas.some(n => n.nome === r.nome)) nova.push({ nome: r.nome, origem: c.origem, descricao: r.descricao });
    } else nova.push(c);
  }
  if (mudou) x.caracteristicas = nova;
  if (typeof repararDescricoes === 'function' && repararDescricoes(x)) mudou = true;
  if (repararAasimar(x, D5)) mudou = true;    // formas da Revelação Celestial (fichas feitas à mão também)
  return mudou;
}

async function dialogoSubclasse(dados) {
  const r = await dialogo(`Subclasse de ${dados.nome}`, (corpo, ctx) => {
    const lista = subclassesDe(dados);
    ctx.valor = lista[0].nome;
    const outra = entrada('', 'text', { placeholder: 'Nome de outra subclasse', maxLength: 60 });
    outra.className = 'sublinhado';
    outra.hidden = true;
    corpo.append(radios([...lista.map(s => [s.nome, s.nome, s.fonte || 'SRD']), ['', 'Outra (escrever)']], ctx.valor, (v) => {
      ctx.valor = v; outra.hidden = v !== ''; if (!outra.hidden) outra.focus();
    }), outra);
    ctx.outra = outra;
  }, [{ texto: 'Pular', valor: '' }, { texto: 'Aplicar', valor: (ctx) => ctx.valor || ctx.outra.value.trim() || undefined }]);
  return r;
}

// Características que a classe ganha num nível: as genéricas ("Característica de Subclasse",
// "Aumento no Valor de Atributo") viram as da subclasse do SRD ou somem (o talento já entra à parte).
function caracteristicasDoNivel(dados, nivel, subclasse) {
  if (!dados) return [];
  const n = dados.niveis.find(x => x.nivel === nivel);
  const lista = [];
  for (const c of (n ? n.caracteristicas : [])) {
    if (/Aumento no Valor de Atributo|Dádiva Épica/i.test(c.nome)) continue;
    const sub = subclasseConhecida(dados, subclasse);
    if (/Característica de Subclasse/i.test(c.nome)) {
      if (sub) lista.push(...sub.caracteristicas.filter(s => s.nivel === nivel));
      else lista.push({ nome: `Característica de ${subclasse || 'Subclasse'}`, descricao: 'Característica da sua subclasse (fora das listas do app): escreva o que ela faz.' });
      continue;
    }
    if (/^Subclasse de/i.test(c.nome) && subclasse) {
      // Subclasse conhecida: o texto é o resumo dela (não o texto genérico da classe).
      // Só o índice (cada característica entra separada, com o texto, no nível dela).
      const niveis = sub ? [...new Set(sub.caracteristicas.map(f => f.nivel))] : [];
      lista.push({ nome: subclasse, descricao: sub ? `Subclasse de ${dados.nome}. Características (cada uma aparece separada, com o texto, quando você chega ao nível):\n` +
        niveis.map(n => `Nível ${n}: ${sub.caracteristicas.filter(f => f.nivel === n).map(f => f.nome).join(', ')}`).join('\n') : c.descricao });
      if (sub) lista.push(...sub.caracteristicas.filter(s => s.nivel === nivel));
      continue;
    }
    lista.push(c);
  }
  return lista;
}

// Truques e magias preparadas somados das classes que conjuram (para mostrar o que mudou).
function contagemMagias() {
  let truques = 0, preparadas = 0;
  for (const c of p.classes) {
    const conj = conjuracaoDe(c, classeDoSRD(c.id));
    if (!conj) continue;
    truques += (conj.truques || [])[c.nivel - 1] || 0;
    preparadas += (conj.preparadas || [])[c.nivel - 1] || 0;
  }
  return { truques, preparadas };
}

// Espaços de magia, atributo e nível de conjurador seguem as classes do SRD (ou o tipo
// escolhido no diálogo de conjuração; "Manual" não mexe nos espaços).
function atualizarConjuracao() {
  const conjDe = (c) => conjuracaoDe(c, classeDoSRD(c.id));
  const conjuradoras = p.classes.filter(c => conjDe(c));
  if (conjuradoras.length) {
    // Nível de conjurador: Bruxo (Magia de Pacto) só conta se for a única classe que conjura.
    // Cavaleiro Arcano (um terço) conta um terço do nível.
    const semPacto = conjuradoras.filter(c => conjDe(c).tipo !== 'pacto');
    p.conjuracao.nivel = (semPacto.length ? semPacto : conjuradoras).reduce((s, c) => s + (conjDe(c).tipo === 'terco' ? Math.ceil(c.nivel / 3) : c.nivel), 0);
    if (!p.magias.length) p.conjuracao.atributo = conjDe(conjuradoras[0]).atributo;
  }
  const novos = espacosPorTipo(p, D5);
  if (novos) p.espacos = aplicarEspacos(p.espacos, novos);
  // Contadores da classe e da subclasse (Surto de Ação, Dados de Superioridade...).
  p.recursos = sincronizarContadores(p.recursos, contadoresDe(p, D5));
}

// ---------- Classes (editar à mão) ----------
function editarClasse() {
  abrirFolha('Classes', (corpo) => {
    const linhas = [];
    const lista = el('div', 'lista-classes');
    const opcoes = [...D5.classes.map(c => [c.id, c.nome]), ['', 'Outra']];
    const novaLinha = (c) => {
      const linha = el('div', 'linha-classe');
      const sel = selecao(opcoes, c.id);
      const nome = entrada(c.nome, 'text', { maxLength: 40, placeholder: 'Nome da classe' });
      const nivel = entrada(c.nivel, 'number', { min: 1, max: 20, inputMode: 'numeric' });
      const dado = selecao(DADOS_DE_VIDA.map(d => [String(d), 'd' + d]), String(c.dadoVida));
      const sub = entrada(c.subclasse, 'text', { maxLength: 60, placeholder: 'Subclasse' });
      // Sugestões: as subclasses que o app conhece para a classe escolhida.
      const sugestoes = el('datalist');
      sugestoes.id = 'subclasses-' + Math.random().toString(36).slice(2);
      sub.setAttribute('list', sugestoes.id);
      const sugerir = () => sugestoes.replaceChildren(...subclassesDe(classeDoSRD(sel.value)).map(s => { const o = el('option'); o.value = s.nome; return o; }));
      sel.addEventListener('change', sugerir);
      sugerir();
      sel.addEventListener('change', () => {
        const d = classeDoSRD(sel.value);
        if (d) { nome.value = d.nome; dado.value = String(d.dadoVida); }
      });
      const tirar = el('button', 'tirar');
      tirar.type = 'button';
      tirar.setAttribute('aria-label', 'Tirar classe');
      tirar.append(icone('fechar'));
      tirar.addEventListener('click', () => { if (linhas.length > 1) { linhas.splice(linhas.indexOf(reg), 1); linha.remove(); } });
      const l1 = el('div', 'campos-lado'); l1.append(campo('Classe', sel), campo('Nível', nivel));
      const l2 = el('div', 'campos-lado'); l2.append(campo('Nome na ficha', nome), campo('Dado de Vida', dado));
      linha.append(l1, l2, campo('Subclasse', sub), sugestoes, tirar);
      const reg = { sel, nome, nivel, dado, sub, gastos: c.gastos };
      linhas.push(reg);
      lista.append(linha);
    };
    p.classes.forEach(novaLinha);
    const semNada = !p.caracteristicas.length && p.nivel === 1;
    const aplicar1 = marcar('Aplicar o nível 1: salvaguardas, PV, características e espaços de magia', semNada);
    const erro = el('p', 'erro');
    corpo.append(lista,
      linhaBotoes(botaoFolha('+ Classe (multiclasse)', '', () => novaLinha({ id: '', nome: '', nivel: 1, dadoVida: 8, subclasse: '', gastos: 0 }))),
      aplicar1,
      dica('Para subir um nível com PV, atributos e características novas, use ⋮ → Subir de nível.'),
      erro,
      linhaBotoes(botaoFolha('Salvar', 'principal', () => {
        const classes = linhas.map(r => {
          const d = classeDoSRD(r.sel.value);
          return { id: r.sel.value, nome: r.nome.value.trim() || (d ? d.nome : 'Classe'), nivel: numeroDe(r.nivel, 1),
            dadoVida: Number(r.dado.value), subclasse: r.sub.value.trim(), gastos: r.gastos || 0 };
        });
        if (classes.some(c => c.nivel < 1 || c.nivel > 20)) { erro.textContent = 'O nível de cada classe vai de 1 a 20.'; return; }
        if (classes.reduce((s, c) => s + c.nivel, 0) > 20) { erro.textContent = 'A soma dos níveis passa de 20.'; return; }
        const antes = structuredClone(p);
        p.classes = classes.map(c => ({ ...c, gastos: Math.min(c.gastos, c.nivel) }));
        p.nivel = nivelTotal(p.classes);
        if (aplicar1.caixa.checked) aplicarNivel1();
        acrescentarCaracteristicasDaSubclasse();
        atualizarConjuracao();
        salvar();
        fecharFolha(() => {
          desenhar(true);
          avisar('Classes salvas', 'Desfazer', () => { const i = personagens.indexOf(p); personagens[i] = antes; p = antes; salvar(); desenhar(true); });
        });
      })));
  });
}

// Personagem novo: o que a primeira classe dá no nível 1.
function aplicarNivel1() {
  const c = p.classes[0];
  const d = classeDoSRD(c.id);
  if (!d) return;
  p.salvaguardas = Object.fromEntries(d.salvaguardas.map(a => [a, true]));
  p.pvMax = Math.max(1, d.dadoVida + modDe(p, 'con'));
  p.pv = p.pvMax;
  if (d.conjuracao) p.conjuracao.atributo = d.conjuracao.atributo;
  for (const x of caracteristicasDoNivel(d, 1, c.subclasse)) p.caracteristicas.push({ nome: x.nome, origem: `${c.nome} 1`, descricao: x.descricao });
  if (d.armas) p.textos.profArmas = [p.textos.profArmas, d.armas].filter(Boolean).join('\n');
  if (d.armaduras) p.textos.profArmaduras = [p.textos.profArmaduras, d.armaduras].filter(Boolean).join('\n');
  if (d.ferramentas) p.textos.profFerramentas = [p.textos.profFerramentas, d.ferramentas].filter(Boolean).join('\n');
}

// Subclasse conhecida (ex.: Adivinho) escrita à mão no editor: põe as características dela que
// o personagem já deveria ter pelo nível e ainda não tem (sem repetir as que já estão).
function acrescentarCaracteristicasDaSubclasse() {
  for (const c of p.classes) {
    const sub = subclasseConhecida(classeDoSRD(c.id), c.subclasse);
    if (!sub) continue;
    const tem = new Set(p.caracteristicas.map(x => semAcento(x.nome)));
    for (const x of sub.caracteristicas.filter(s => s.nivel <= c.nivel)) {
      if (tem.has(semAcento(x.nome))) continue;
      p.caracteristicas.push({ nome: x.nome, origem: `${c.nome} ${x.nivel} (${sub.nome})`, descricao: x.descricao });
    }
  }
}

// Ganhou "Estilo de Luta" (Guerreiro 1, Paladino 2, Patrulheiro 2...): escolher qual agora.
async function escolherEstiloSeGanhou(novas, classeId = '') {
  if (!novas.some(x => /^Estilo de Luta/i.test(x.nome))) return;
  const t = await escolherTalento('Estilo de Luta', { estilo: true, classe: classeId });
  if (!t) return;
  p.caracteristicas.push({ nome: t.nome, origem: 'Estilo de Luta', descricao: t.descricao });
  salvar();
  desenhar();
}
