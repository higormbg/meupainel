// Telas: Painel (o que pede atenção na semana), Vencimentos (lista e cadastro) e Mais.
// Cada tela devolve { html, depois? }. Todo texto da planilha passa por esc().

import { CONFIG } from './config.js?v=0.1.2';
import { api } from './api.js?v=0.1.2';
import {
  esc, icon, dataCurta, dataLonga, diaSemana, quandoTxt, reais, repeteTxt,
} from './ui.js?v=0.1.2';

const atencao = (it) => it.estado === 'vencido' || it.estado === 'prazo';
const editavel = (it) => it.origem === 'painel';

/** Etiqueta de quem é o item, quando não é da própria pessoa. */
function etiqueta(it, d) {
  if (it.origem === 'despesas') return '<span class="tag">Minhas Despesas</span>';
  return it.aba !== d.nome ? `<span class="tag">${esc(it.aba)}</span>` : '';
}

function quando(it, d) {
  const cls = it.estado === 'vencido' ? 'quando-vencido' : it.estado === 'prazo' ? 'quando-prazo' : '';
  const q = it.estado === 'semdata' ? 'sem data' : it.estado === 'feito' ? 'feito' : quandoTxt(it.dias);
  return `<span class="quando ${cls}">${esc(q)}</span>${it.vence ? ` · ${esc(dataCurta(it.vence, d.hoje))}` : ''}`;
}

const hrefEditar = (it) => `#/editar/${encodeURIComponent(it.aba)}/${encodeURIComponent(it.id)}`;

/** Linha do Painel: o que pede atenção, com o botão para resolver ali mesmo. */
function linhaAtencao(it, d) {
  const texto = `<span class="ponto ponto-${it.estado}" aria-hidden="true"></span>
    <span class="item-txt"><span class="item-nome">${esc(it.item)}${etiqueta(it, d)}</span><span class="item-sub">${quando(it, d)}</span></span>`;
  if (!editavel(it)) {
    return `<li class="item"><span class="item-toque">${texto}</span>
      <a class="btn-abrir" href="${esc(CONFIG.LINKS.lembretes)}" target="_blank" rel="noopener" aria-label="Abrir ${esc(it.item)} no Minhas Despesas">Abrir${icon('chevron', 'ico ico-sm')}</a></li>`;
  }
  return `<li class="item"><a class="item-toque" href="${hrefEditar(it)}">${texto}</a>
    <button class="btn-feito" data-action="feito" data-id="${esc(it.id)}" data-aba="${esc(it.aba)}" data-vence="${esc(it.vence)}" data-repete="${esc(it.repete)}">Já fiz</button></li>`;
}

/** Linha da lista de Vencimentos: toque abre o cadastro (ou o Minhas Despesas). */
function linhaLista(it, d) {
  const extra = it.vence && it.repete ? ` · ${esc(repeteTxt(it.repete))}` : '';
  const corpo = `<span class="ponto ponto-${it.estado}" aria-hidden="true"></span>
    <span class="item-txt"><span class="item-nome">${esc(it.item)}${etiqueta(it, d)}</span><span class="item-sub">${quando(it, d)}${extra}</span></span>
    ${icon(editavel(it) ? 'chevron' : 'link', 'ico ico-sm muted')}`;
  return editavel(it)
    ? `<li class="item"><a class="item-toque" href="${hrefEditar(it)}">${corpo}</a></li>`
    : `<li class="item"><a class="item-toque" href="${esc(CONFIG.LINKS.lembretes)}" target="_blank" rel="noopener">${corpo}</a></li>`;
}

function avisoFontes(d) {
  const nomes = { despesas: 'os lembretes do Minhas Despesas', faturas: 'as faturas do Minhas Despesas', voos: 'o Meus Voos' };
  const ruins = Object.keys(d.fontes || {}).filter((k) => d.fontes[k] === 'erro').map((k) => nomes[k]);
  return ruins.length ? `<p class="fine muted nota-fonte">${icon('alert', 'ico ico-sm')} Não deu para ler ${esc(ruins.join(' e '))} agora. O resto está em dia.</p>` : '';
}

export async function telaPainel() {
  const d = await api.dados();
  const lista = d.itens.filter(atencao);
  const proximo = d.itens.find((i) => i.estado === 'depois');
  const blocoAtencao = lista.length
    ? `<section class="sec"><div class="sec-cab"><h2>Precisa de atenção</h2><span class="conta">${lista.length}</span></div>
        <ul class="lista">${lista.map((it) => linhaAtencao(it, d)).join('')}</ul></section>`
    : `<section class="sec"><div class="vazio-ok">${icon('check')}<span><b>Tudo em dia</b>
        <span class="muted fine">${proximo ? `Próximo: ${esc(proximo.item)}, ${esc(quandoTxt(proximo.dias))} (${esc(dataCurta(proximo.vence, d.hoje))}).` : 'Nenhum vencimento no prazo.'}</span></span></div></section>`;
  const faturas = d.faturas.length ? `<section class="sec"><div class="sec-cab"><h2>Faturas da semana</h2></div><ul class="lista">${d.faturas.map((f) => `
      <li class="item"><a class="item-toque" href="${esc(CONFIG.LINKS.despesas)}" target="_blank" rel="noopener">${icon('card', 'ico muted')}
        <span class="item-txt"><span class="item-nome">${esc(f.cartao)}</span><span class="item-sub">vence ${esc(diaSemana(f.vence))}, ${esc(dataCurta(f.vence, d.hoje))}</span></span>
        <span class="item-dir"><b>${esc(reais(f.valor))}</b></span></a></li>`).join('')}</ul></section>` : '';
  const voos = d.voos.length ? `<section class="sec"><div class="sec-cab"><h2>Voos da semana</h2></div><ul class="lista">${d.voos.map((v) => `
      <li class="item"><a class="item-toque" href="${esc(CONFIG.LINKS.voos)}" target="_blank" rel="noopener">${icon('plane', 'ico muted')}
        <span class="item-txt"><span class="item-nome">${esc(v.origem)} → ${esc(v.destino)}</span><span class="item-sub">${esc(v.voo)}${v.status && v.status !== 'programado' ? ` · ${esc(v.status)}` : ''}</span></span>
        <span class="item-dir"><b>${esc(v.partida)}</b>${esc(diaSemana(v.data))}, ${esc(dataCurta(v.data, d.hoje))}</span></a></li>`).join('')}</ul></section>` : '';
  return {
    html: `<p class="data-hoje">${esc(dataLonga(d.hoje))}${api.mode === 'demo' ? ' <span class="demo-tag">demonstração</span>' : ''}</p>${blocoAtencao}${faturas}${voos}${avisoFontes(d)}`,
  };
}

export async function telaVencimentos() {
  const d = await api.dados();
  const grupo = (titulo, xs, extra = '') => (xs.length ? `<section class="sec"><div class="sec-cab"><h2>${esc(titulo)}</h2><span class="conta">${xs.length}</span></div>
      ${extra}<ul class="lista">${xs.map((it) => linhaLista(it, d)).join('')}</ul></section>` : '');
  const feitos = d.itens.filter((i) => i.estado === 'feito');
  const html = d.itens.length
    ? `${grupo('Precisa de atenção', d.itens.filter(atencao))}
      ${grupo('Próximos', d.itens.filter((i) => i.estado === 'depois'))}
      ${grupo('Sem data', d.itens.filter((i) => i.estado === 'semdata'), '<p class="fine muted dica-lista">Toque para pôr a data.</p>')}
      ${feitos.length ? `<details class="feitos"><summary>Feitos · ${feitos.length}</summary><ul class="lista">${feitos.map((it) => linhaLista(it, d)).join('')}</ul></details>` : ''}
      ${avisoFontes(d)}`
    : `<div class="vazio">${icon('calendar', 'ico ico-xl')}<h1>Nenhum vencimento</h1><p class="muted">Toque em + para cadastrar o primeiro.</p></div>`;
  return { html };
}

const TIPOS = ['Documento', 'Casa', 'Pet', 'Garantia', 'Saúde', 'Outro'];
const REPETE = [[0, 'Não repete'], [1, 'Todo mês'], [6, 'A cada 6 meses'], [12, 'Todo ano'], [24, 'A cada 2 anos'], [60, 'A cada 5 anos'], [120, 'A cada 10 anos']];
const AVISAR = [[0, 'No dia'], [7, '7 dias antes'], [15, '15 dias antes'], [30, '30 dias antes'], [60, '60 dias antes'], [90, '90 dias antes'], [180, '6 meses antes']];

function opcoes(lista, atual) {
  const xs = lista.some(([v]) => Number(v) === Number(atual)) ? lista : [...lista, [Number(atual), `${atual}`]];
  return xs.map(([v, t]) => `<option value="${esc(v)}" ${Number(v) === Number(atual) ? 'selected' : ''}>${esc(t)}</option>`).join('');
}

export async function telaForm(aba, id) {
  const d = await api.dados();
  const it = id ? d.itens.find((x) => x.id === id && x.aba === aba && editavel(x)) : null;
  if (id && !it) return { html: `<div class="vazio">${icon('alert', 'ico ico-xl')}<h1>Não encontrado</h1><p class="muted">Ele pode ter sido apagado em outro aparelho.</p><a class="btn" href="#/vencimentos">Voltar</a></div>` };
  const v = it || { item: '', tipo: 'Documento', vence: '', repete: 12, avisar: 30, obs: '', aba: d.nome };
  const desfazer = it && it.feitoEm
    ? `<button type="button" class="btn btn-sec" data-action="desfazer" data-id="${esc(it.id)}" data-aba="${esc(it.aba)}" data-vence="${esc(it.anterior || it.vence)}">Desfazer o último "Já fiz"</button>
       <p class="fine muted">Feito em ${esc(dataCurta(it.feitoEm, d.hoje))}${it.feitoPor ? ` por ${esc(it.feitoPor)}` : ''}.</p>` : '';
  return {
    volta: '#/vencimentos',
    html: `<form class="form" id="form-venc" data-id="${esc(it ? it.id : '')}" data-aba-original="${esc(it ? it.aba : '')}" novalidate>
      <label class="f">O que vence<input name="item" required maxlength="120" value="${esc(v.item)}" placeholder="Ex.: Passaporte" autocomplete="off"></label>
      <div class="f-linha">
        <label class="f">Vence em<input type="date" name="vence" value="${esc(v.vence)}"></label>
        <label class="f">Tipo<select name="tipo">${TIPOS.map((t) => `<option ${t === v.tipo ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
      </div>
      <div class="f-linha">
        <label class="f">Repete<select name="repete">${opcoes(REPETE, v.repete)}</select></label>
        <label class="f">Avisar<select name="avisar">${opcoes(AVISAR, v.avisar)}</select></label>
      </div>
      <label class="f">De quem<select name="aba">${d.abas.map((a) => `<option value="${esc(a)}" ${a === v.aba ? 'selected' : ''}>${esc(a === 'Comum' ? 'Comum (os dois veem)' : `Só meu (${a})`)}</option>`).join('')}</select></label>
      <label class="f">Observação<textarea name="obs" maxlength="600" rows="3" placeholder="Como renovar, onde está o documento...">${esc(v.obs)}</textarea></label>
      <p class="fine muted">O aviso chega uma vez, por volta das 8h do dia em que entra no prazo. "Já fiz" pula a data para o próximo ciclo.</p>
      <div class="acoes"><button class="btn btn-pri" type="submit">Salvar</button></div>
      ${desfazer}
      ${it ? `<button type="button" class="btn btn-sec btn-perigo" data-action="excluir">Excluir</button>
        <div class="confirmar" id="confirmar" hidden><p>Excluir "${esc(it.item)}"? Não dá para desfazer.</p>
          <div class="acoes"><button type="button" class="btn" data-action="excluir-nao">Cancelar</button>
          <button type="button" class="btn btn-pri" data-action="excluir-sim" data-id="${esc(it.id)}" data-aba="${esc(it.aba)}">Excluir</button></div></div>` : ''}
    </form>`,
  };
}

/** Situação dos avisos neste aparelho: 'ligado', 'desligado' ou o motivo de não dar. */
async function estadoPush() {
  if (api.mode !== 'live') return 'demo';
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return 'instalar';
  if (Notification.permission === 'denied') return 'negado';
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = reg && await reg.pushManager.getSubscription();
  return sub ? 'ligado' : 'desligado';
}

const quandoHora = (iso) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

export async function telaMais() {
  const d = await api.dados();
  const push = await estadoPush().catch(() => 'desligado');
  const txtPush = {
    ligado: '<span class="estado-ok">Ligado neste aparelho</span>',
    desligado: 'Desligado neste aparelho',
    instalar: 'No iPhone, primeiro adicione o app à Tela de Início (Compartilhar › Adicionar à Tela de Início) e abra por lá.',
    negado: 'Notificações bloqueadas. Libere em Ajustes › Notificações › Meu Painel.',
    demo: 'Indisponível na demonstração.',
  }[push];
  const botoes = push === 'ligado'
    ? '<button class="btn" data-action="push-teste">Mandar um teste</button><button class="btn" data-action="push-desligar">Desligar</button>'
    : push === 'desligado' ? '<button class="btn btn-pri" data-action="push-ligar">Ligar avisos</button>' : '';
  const fonte = (st) => (st === 'ok' ? '<span class="estado-ok">ok</span>' : st === 'erro' ? '<span class="estado-erro">não leu</span>' : '<span class="muted">desligado</span>');
  const f = d.fontes || {};
  const ultima = d.aviso ? `${quandoHora(d.aviso.q)} · ${d.aviso.ok ? '' : 'erro: '}${d.aviso.m}` : 'Ainda não rodou (roda todo dia por volta das 8h).';
  return {
    html: `<section class="sec"><div class="sec-cab"><h2>Avisos no celular</h2></div><div class="lista">
        <div class="mais-linha">${icon('bell')}<span class="item-txt"><span class="item-nome">Um aviso por volta das 8h</span><span class="item-sub">Só no dia em que um vencimento entra no prazo. Nos outros dias, nada. ${txtPush}</span></span></div>
        ${botoes ? `<div class="mais-acoes">${botoes}</div>` : ''}
        <div class="mais-linha">${icon('clock')}<span class="item-txt"><span class="item-nome">Última checagem</span><span class="item-sub">${esc(ultima)}</span></span></div>
      </div></section>
      <section class="sec"><div class="sec-cab"><h2>De onde vêm os dados</h2></div><div class="lista">
        <div class="mais-linha">${icon('calendar')}<span class="item-txt"><span class="item-nome">Vencimentos</span><span class="item-sub">Planilha Meu Painel: abas ${esc(d.abas.join(' e '))}</span></span><span class="estado-ok">ok</span></div>
        <a class="mais-linha" href="${esc(CONFIG.LINKS.despesas)}" target="_blank" rel="noopener">${icon('wallet')}<span class="item-txt"><span class="item-nome">Minhas Despesas</span><span class="item-sub">Lembretes e faturas (só leitura)</span></span>${fonte(f.despesas === 'erro' || f.faturas === 'erro' ? 'erro' : f.despesas)}</a>
        <a class="mais-linha" href="${esc(CONFIG.LINKS.voos)}" target="_blank" rel="noopener">${icon('plane')}<span class="item-txt"><span class="item-nome">Meus Voos</span><span class="item-sub">Voos dos próximos 7 dias (só leitura)</span></span>${fonte(f.voos)}</a>
      </div></section>
      <div class="acoes"><button class="btn btn-sec" data-action="sair">${icon('out')} Sair</button></div>
      <p class="fine muted rodape">${esc(CONFIG.APP_NAME)} v${esc(CONFIG.VERSION)}${CONFIG.BUILD ? ` · ${esc(CONFIG.BUILD)}` : ''}</p>`,
  };
}

export async function ligarPush() {
  const { chave } = await api.push('chave');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('Permissão de notificação negada.');
  const reg = await navigator.serviceWorker.ready;
  const raw = atob(chave.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((chave.length + 3) % 4));
  const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes });
  await api.push('assinar', { endpoint: sub.endpoint });
}

export async function desligarPush() {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = reg && await reg.pushManager.getSubscription();
  if (sub) { await api.push('cancelar', { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); }
}
