// Ficha de Personagem: página "Itens mágicos" (ao lado de Magias). Itens com cargas e magias
// próprias (Bracelete Astral...): lançar gasta cargas do item, não espaço de magia.
// No Descanso Longo o app pergunta quanto voltou (você rola na mesa ou no Rolador) ou deixa pular.
'use strict';

const itensComMagia = () => p.equipamentos.map((it, i) => [it, i]).filter(([it]) => (it.magias && it.magias.length) || it.cargas);

function desenharItensMagicos() {
  const pg = $('pg-itens-magicos');
  pg.replaceChildren();
  const itens = itensComMagia();
  if (!itens.length) {
    pg.append(el('p', 'vazio', 'Nenhum item mágico com magias. Itens como o Bracelete Astral aparecem aqui, com as cargas e as magias que eles lançam.'));
    return;
  }
  for (const [it, i] of itens) {
    const c = it.cargas;
    const corpo = el('div', 'lista-linhas');
    if (c) {
      // Cargas: uma bolinha por carga (cheia = disponível). Tocar ajusta.
      const resta = c.max - c.usados;
      const bolas = el('span', 'bolas bolas-cargas');
      for (let k = 0; k < c.max; k++) bolas.append(el('span', 'bola' + (k < resta ? ' cheia' : '')));
      const linha = botao('linha-espaco' + (resta ? '' : ' acabou'), [el('span', 'esp-nivel', 'Cargas'), bolas, el('span', 'esp-conta', `${resta}/${c.max}`)],
        () => ajustarCargas(i), () => ajustarCargas(i));
      linha.setAttribute('aria-label', `Cargas de ${it.nome}: ${resta} de ${c.max}. Tocar para ajustar.`);
      corpo.append(linha);
      if (c.recupera || c.quando !== 'nunca') {
        corpo.append(el('p', 'dica-cargas', `Recupera ${c.recupera || 'todas'} ${c.quando === 'curto' ? 'no Descanso Curto ou Longo' : c.quando === 'longo' ? 'no Descanso Longo (ao amanhecer)' : ''}`.trim()));
      }
    }
    for (const [k, m] of (it.magias || []).entries()) {
      const comp = componentesDaMagia(m);
      const pode = !c || c.max - c.usados >= m.cargas;
      const filhos = [el('span', 'carga-magia' + (pode ? '' : ' falta'), m.cargas === 1 ? '1 carga' : `${m.cargas} cargas`), el('span', 'nome', comp.nome)];
      if (comp.siglas.length) {
        const tags = el('span', 'comp-magia');
        for (const s of comp.siglas) tags.append(el('span', 'comp-' + s[0].toLowerCase(), s));
        filhos.push(tags);
      }
      corpo.append(botao('linha-item' + (pode ? '' : ' apagada'), filhos, () => folhaMagiaDeItem(i, k)));
    }
    const card = cartao(it.nome, it.sintonizado ? el('span', 'cab-info', 'sintonizado') : null);
    card.append(corpo);
    pg.append(card);
  }
  pg.append(el('p', 'legenda-comp', 'V verbal · S somático · M material (M* = custa PO) · C concentração · R ritual'));
}

// Ajustar quantas cargas restam (ex.: rolou na mesa quanto voltou ao amanhecer).
async function ajustarCargas(i) {
  const it = p.equipamentos[i];
  const c = it.cargas;
  const n = await pedirNumero(`Cargas: ${it.nome}`, `Quantas cargas restam agora? (0 a ${c.max})`, { min: 0, max: c.max, valor: c.max - c.usados });
  if (n === null || p.equipamentos[i] !== it) return;
  comDesfazer(`${it.nome}: ${n}/${c.max} cargas`, () => { it.cargas.usados = c.max - n; });
}

function folhaMagiaDeItem(i, k) {
  const it = p.equipamentos[i];
  const m = it.magias[k];
  const c = it.cargas;
  const ref = m.ref && magiaDoSRD(m.ref);
  abrirFolha(componentesDaMagia(m).nome, (corpo) => {
    corpo.append(dica(`${it.nome} · ${m.cargas === 1 ? '1 carga' : m.cargas + ' cargas'}` + (c ? ` · restam ${c.max - c.usados}/${c.max}` : '')
      + ` · CD ${cdMagia(p)} · Ataque ${comSinal(ataqueMagia(p))}`));
    if (ref) corpo.append(fichaDaMagia(ref));
    const resta = c ? c.max - c.usados : Infinity;
    corpo.append(linhaBotoes(resta >= m.cargas
      ? botaoFolha(`Lançar (gasta ${m.cargas === 1 ? '1 carga' : m.cargas + ' cargas'})`, 'principal', () => fecharFolha(() => lancarMagiaDeItem(i, k)))
      : botaoFolha(`Faltam cargas (${resta}/${m.cargas})`, 'apagado', () => avisar('Cargas voltam no Descanso Longo.'))));
  });
}

async function lancarMagiaDeItem(i, k) {
  const it = p.equipamentos[i];
  const m = it.magias[k];
  const ref = m.ref && magiaDoSRD(m.ref);
  const magia = { nome: componentesDaMagia(m).nome };
  if (!(await confirmarConcentracao(magia, ref))) return;
  if (p.equipamentos[i] !== it) return;
  const c = it.cargas;
  if (c && c.max - c.usados < m.cargas) { avisar(`Faltam cargas (${c.max - c.usados}/${m.cargas}).`); return; }
  comDesfazer(() => `${magia.nome}: −${m.cargas} ${m.cargas === 1 ? 'carga' : 'cargas'}` + (c ? ` (restam ${c.max - c.usados})` : ''), () => {
    if (c) c.usados += m.cargas;
    ligarEfeitoDaMagia(magia, ref);
  });
}

// Descanso Longo: para cada item com cargas gastas, pergunta quanto voltou (ou pula: não amanheceu).
async function recuperarCargasDosItens() {
  for (const [it, i] of itensComMagia()) {
    const c = it.cargas;
    if (!c || !c.usados || c.quando === 'nunca') continue;
    const alvo = p;
    const v = await dialogo(it.nome, (corpo, ctx) => {
      corpo.append(el('p', 'dialogo-dica', c.recupera
        ? `Recupera ${c.recupera} cargas ao amanhecer (gastas: ${c.usados} de ${c.max}). Role na mesa ou no Rolador e digite quanto voltou. Se o dia não virou, toque em Pular.`
        : `Volta a ter todas as ${c.max} cargas? Se o dia não virou, toque em Pular.`));
      let campo = null;
      if (c.recupera) {
        campo = entrada('', 'number', { foco: true, min: 0, max: c.max, inputMode: 'numeric' });
        campo.className = 'sublinhado grande';
        corpo.append(campo);
      }
      ctx.ler = () => {
        if (!campo) return c.usados;
        const n = numeroDe(campo, NaN);
        if (!Number.isFinite(n) || n < 0 || n > 99) { avisar('Digite quantas cargas voltaram.'); return undefined; }
        return n;
      };
    }, [{ texto: 'Pular', valor: null }, { texto: 'Recuperar', valor: (ctx) => ctx.ler() }]);
    if (v === null || p !== alvo || p.equipamentos[i] !== it) continue;
    const volta = Math.min(v, c.usados);
    comDesfazer(`${it.nome}: +${volta} ${volta === 1 ? 'carga' : 'cargas'} (${c.max - c.usados + volta}/${c.max})`, () => { c.usados -= volta; });
  }
}
