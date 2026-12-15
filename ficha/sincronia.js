// Ficha de Personagem: sincronização online (Configurações → Sincronizar com o Mestre).
// A ficha vai para o Supabase com um código; o Mestre (Claude) lê e altera por lá.
// O app confere a cada poucos segundos: o que o Mestre mudou aparece sozinho, e as
// escolhas que ele oferece (Têmperas, bônus...) viram botões numa caixa no rodapé.
// Sem internet, tudo continua funcionando no aparelho e sobe quando a rede voltar.
'use strict';

const SYNC_URL = 'https://bfommmrznwqhxnkpfjla.supabase.co/rest/v1/rpc/';
const SYNC_CHAVE_API = 'sb_publishable_U3KwXKnyb92OQyEjYwSBHA_qs9nfImW';
const CHAVE_SYNC = 'ficha.sync';          // { [id do personagem]: { codigo, versao } }
const SYNC_INTERVALO = 4000;

let syncCfg = ler(CHAVE_SYNC, {}) || {};
let syncEnviado = {};                     // código → JSON da última versão enviada/recebida
let syncEscolhas = {};                    // código → lista de escolhas
let syncPendente = null;                  // dados do Mestre esperando a folha/diálogo fechar
let syncEnvioTimer = null, syncOcupado = false, syncEstado = '';

async function syncRpc(fn, corpo) {
  const r = await fetch(SYNC_URL + fn, {
    method: 'POST',
    headers: { apikey: SYNC_CHAVE_API, 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo),
  });
  if (!r.ok) throw new Error('Servidor respondeu ' + r.status);
  return r.json();
}
const syncDe = (x) => x && syncCfg[x.id];
const gravarSyncCfg = () => gravar(CHAVE_SYNC, syncCfg);
const novoCodigo = () => {
  const letras = 'abcdefghjkmnpqrstuvwxyz23456789';
  const n = crypto.getRandomValues(new Uint8Array(10));
  return [...n].map(v => letras[v % letras.length]).join('');
};
const ocupadoNaTela = () => !$('folha').hidden || !!document.querySelector('.dialogo-fundo');

// Chamado por salvar() em app.js: sobe as fichas sincronizadas que mudaram.
function aoSalvarSincronia() {
  clearTimeout(syncEnvioTimer);
  syncEnvioTimer = setTimeout(syncEnviar, 1200);
}

async function syncEnviar() {
  if (syncOcupado) { aoSalvarSincronia(); return; }
  syncOcupado = true;
  try {
    for (const x of personagens) {
      const s = syncDe(x);
      if (!s || (syncPendente && syncPendente.id === x.id)) continue;
      const json = JSON.stringify(x);
      if (syncEnviado[s.codigo] === json) continue;
      const r = await syncRpc('rpg_ficha_salvar', { p_codigo: s.codigo, p_dados: x, p_base: s.versao });
      if (r.ok) { s.versao = r.versao; syncEnviado[s.codigo] = json; syncEstado = 'ok'; }
      else syncAplicar(x.id, r, true);   // o Mestre mudou antes: vale a versão dele
      gravarSyncCfg();
    }
  } catch { syncEstado = 'offline'; }
  syncOcupado = false;
}

// Troca a ficha local pela do servidor (sem mandar de volta).
function syncAplicar(id, r, conflito = false) {
  const s = syncCfg[id];
  if (!s) return;
  if (r.escolhas) syncEscolhas[s.codigo] = r.escolhas;
  const i = personagens.findIndex(x => x.id === id);
  if (i < 0 || !r.dados || !r.dados.atributos) { s.versao = r.versao; gravarSyncCfg(); syncDesenharEscolhas(); return; }
  const novo = limparPersonagem(structuredClone(r.dados));
  novo.id = id;
  const novoJson = JSON.stringify(novo);
  const json = JSON.stringify(personagens[i]);
  const conhecido = syncEnviado[s.codigo];
  // No servidor a ficha é a mesma que já conhecíamos (só mudaram as escolhas): vale a edição local.
  if (novoJson === json || (conhecido && novoJson === conhecido)) {
    s.versao = r.versao; syncEnviado[s.codigo] = novoJson; gravarSyncCfg(); syncDesenharEscolhas();
    if (novoJson !== json) aoSalvarSincronia();
    return;
  }
  // Uma janela aberta mexe nesta ficha: aplica quando fechar (e nada sobe antes disso).
  if (ocupadoNaTela() && personagens[i] === p) { syncPendente = { id, r, conflito }; syncDesenharEscolhas(); return; }
  if (syncPendente && syncPendente.id === id) syncPendente = null;
  s.versao = r.versao;
  syncEnviado[s.codigo] = novoJson;
  gravarSyncCfg();
  personagens[i] = novo;
  if (p.id === id) p = novo;
  salvar();
  desenhar(true);
  syncDesenharEscolhas();
  avisar(conflito ? 'O Mestre mudou a ficha ao mesmo tempo; ficou a versão dele.' : 'Ficha atualizada pelo Mestre.');
}

async function syncConferir() {
  if (document.hidden || syncOcupado) return;
  if (syncPendente && !ocupadoNaTela()) { const x = syncPendente; syncPendente = null; syncAplicar(x.id, x.r, x.conflito); }
  const s = syncDe(p);
  if (!s) { syncDesenharEscolhas(); return; }
  syncOcupado = true;
  try {
    const r = await syncRpc('rpg_ficha_ler', { p_codigo: s.codigo, p_desde: s.versao });
    syncEstado = 'ok';
    syncOcupado = false;
    if (r && syncDe(p) === s) syncAplicar(p.id, r);
  } catch { syncEstado = 'offline'; syncOcupado = false; }
}
setInterval(syncConferir, SYNC_INTERVALO);
document.addEventListener('visibilitychange', () => { if (!document.hidden) syncConferir(); });

// ---------- Caixa de escolhas (rodapé) ----------
function syncDesenharEscolhas() {
  let caixa = $('caixa-escolhas');
  const s = syncDe(p);
  const pendentes = s ? (syncEscolhas[s.codigo] || []).filter(e => e && !e.escolhida && Array.isArray(e.opcoes)) : [];
  if (!pendentes.length) { if (caixa) caixa.remove(); return; }
  if (!caixa) { caixa = el('div', 'caixa-escolhas'); caixa.id = 'caixa-escolhas'; caixa.setAttribute('role', 'region'); caixa.setAttribute('aria-label', 'Escolhas do Mestre'); document.body.append(caixa); }
  const e = pendentes[0];
  const assinatura = s.codigo + e.id + (pendentes.length);
  if (caixa.dataset.assinatura === assinatura) return;
  caixa.dataset.assinatura = assinatura;
  const cab = el('div', 'escolhas-cab');
  cab.append(el('b', '', e.titulo || 'Escolha'), el('small', '', pendentes.length > 1 ? `o Mestre pede · mais ${pendentes.length - 1} depois` : 'o Mestre pede'));
  caixa.replaceChildren(cab);
  if (e.texto) caixa.append(el('p', 'escolhas-texto', e.texto));
  const lista = el('div', 'escolhas-opcoes');
  for (const o of e.opcoes) {
    const b = el('button', 'escolha-opcao');
    b.type = 'button';
    b.append(el('b', '', o.nome || o.id));
    if (o.desc) b.append(el('span', '', o.desc));
    b.addEventListener('click', async () => {
      const ok = await dialogo(o.nome || 'Confirmar', (corpo) => { if (o.desc) corpo.append(el('p', 'dialogo-dica', o.desc)); corpo.append(el('p', '', 'Enviar esta escolha ao Mestre? Não dá para trocar depois.')); },
        [{ texto: 'Cancelar', valor: false }, { texto: 'Escolher', valor: true }]);
      if (!ok) return;
      try {
        const r = await syncRpc('rpg_ficha_escolher', { p_codigo: s.codigo, p_escolha: e.id, p_opcao: o.id });
        if (r.escolhas) syncEscolhas[s.codigo] = r.escolhas;
        vibrar();
        avisar(r.ok ? `Escolha enviada: ${o.nome || o.id}. Avise o Mestre no chat.` : 'Essa escolha já tinha sido feita.');
        caixa.dataset.assinatura = '';
        syncDesenharEscolhas();
      } catch { avisar('Sem internet: a escolha não foi enviada. Tente de novo.'); }
    });
    lista.append(b);
  }
  caixa.append(lista);
}

// ---------- Seção nas Configurações ----------
function secaoSincronia() {
  const sec = el('div', 'config-sync');
  const montar = () => {
    sec.replaceChildren(el('h3', 'config-tit', 'Sincronizar com o Mestre'));
    const s = syncDe(p);
    if (s) {
      const cod = el('p', 'sync-codigo');
      cod.append('Código desta ficha: ', el('b', '', s.codigo));
      sec.append(cod,
        dica(syncEstado === 'offline' ? 'Sem conexão agora; as mudanças sobem quando a internet voltar.' : 'Ligada. Mande este código ao Mestre: ele vê e altera a ficha, e você recebe aqui em poucos segundos.'),
        linhaBotoes(
          botaoFolha('Copiar código', '', async () => { try { await navigator.clipboard.writeText(s.codigo); avisar('Código copiado.'); } catch { avisar(s.codigo); } }),
          botaoFolha('Desligar', 'perigo', () => { delete syncCfg[p.id]; gravarSyncCfg(); syncDesenharEscolhas(); montar(); avisar('Sincronização desligada (a ficha continua no aparelho).'); })));
      return;
    }
    const campoCod = entrada('', 'text', { maxLength: 32, placeholder: 'código', autocapitalize: 'off', spellcheck: false });
    sec.append(
      dica('Coloca esta ficha online com um código. O Mestre altera PV, recursos e bênçãos durante o jogo, e você escolhe bônus por botões.'),
      linhaBotoes(botaoFolha('Ligar e criar código', 'principal', async () => {
        const codigo = novoCodigo();
        try {
          const r = await syncRpc('rpg_ficha_salvar', { p_codigo: codigo, p_dados: p, p_base: 0 });
          syncCfg[p.id] = { codigo, versao: r.versao };
          syncEnviado[codigo] = JSON.stringify(p);
          gravarSyncCfg(); syncEstado = 'ok'; montar();
          avisar('Ficha online. Mande o código ao Mestre.');
        } catch { avisar('Sem internet: não consegui ligar agora.'); }
      })),
      campo('Já tem um código? (troca esta ficha pela que está online)', campoCod),
      linhaBotoes(botaoFolha('Conectar', '', async () => {
        const codigo = campoCod.value.trim().toLowerCase();
        if (!/^[a-z0-9]{8,32}$/.test(codigo)) { avisar('Código inválido.'); return; }
        try {
          const r = await syncRpc('rpg_ficha_ler', { p_codigo: codigo, p_desde: 0 });
          if (!r) { avisar('Não achei esse código.'); return; }
          syncCfg[p.id] = { codigo, versao: 0 };
          syncEnviado[codigo] = '';   // nada conhecido: vale a ficha online
          syncAplicar(p.id, r);
          montar();
        } catch { avisar('Sem internet agora.'); }
      })));
  };
  montar();
  return sec;
}

syncDesenharEscolhas();
setTimeout(syncConferir, 800);
