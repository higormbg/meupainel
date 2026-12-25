// Telas: Painel (o que pede atenção na semana), Vencimentos (lista e cadastro) e Mais.
// Cada tela devolve { html, depois? }. O cadastro abre numa folha por cima da tela. Todo texto da planilha passa por esc().

import { CONFIG } from './config.js?v=0.4.0';
import { api } from './api.js?v=0.4.0';
import {
  esc, icon, dataCurta, dataLonga, diaSemana, mesCurto, quandoTxt, reais, repeteTxt, somaMeses,
} from './ui.js?v=0.4.0';
import { tempoGuardado, buscarTempo, tempoHtml } from './tempo.js?v=0.4.0';
import { relogio, apontar, barra, noAno, maisPerto, chaveDe, diaDe, mesDe, nomeMes } from './grafico.js?v=0.4.0';

const atencao = (it) => it.estado === 'vencido' || it.estado === 'prazo';
const editavel = (it) => it.origem === 'painel';
const proximos = (d) => d.itens.filter((i) => i.estado === 'depois' && i.tipo !== 'Sistema');

// O que está aberto na tela sobrevive a um redesenho (por exemplo, quando os dados atualizam).
const tela = { aberto: '', dia: 0, chave: '', mes: '' };
export function zerarTela() { Object.assign(tela, { aberto: '', dia: 0, chave: '', mes: '' }); }

/** De onde vem o item, quando não é da própria pessoa. */
const deQuem = (it, d) => (it.origem === 'despesas' ? 'Minhas Despesas' : it.aba !== d.nome ? it.aba : '');

const ICONE_TIPO = { Documento: 'doc', Casa: 'home', Pet: 'pet', Garantia: 'folha', 'Saúde': 'saude', Seguro: 'escudo', Imposto: 'folha', Assinatura: 'refresh', Sistema: 'lock' };
function iconeDe(it) {
  if (/\bmoto\b/i.test(it.item)) return 'moto';
  if (/\bcarro\b|\bipva\b|ve[ií]culo/i.test(it.item)) return 'carro';
  return ICONE_TIPO[it.tipo] || 'calendar';
}

const hrefEditar = (it) => `#/editar/${encodeURIComponent(it.aba)}/${encodeURIComponent(it.id)}`;
const maiuscula = (s) => s.replace(/^./, (c) => c.toUpperCase());

const PASSAPORTE = /\bpassaporte\b/i;
/** Passaporte: muitos países só aceitam com 6 meses de validade pela frente. */
function limiteViagem(it, hoje) {
  if (!it.vence || it.estado === 'feito' || !PASSAPORTE.test(it.item)) return '';
  const ate = somaMeses(it.vence, -6);
  return ate > hoje ? `Para viajar, conte com ele até ${dataCurta(ate, hoje)}: muitos países pedem 6 meses de validade.`
    : 'Muitos países pedem 6 meses de validade: confira a regra do destino antes de viajar com ele.';
}

/** Linha das listas: toque abre os detalhes ali mesmo; no que pede atenção, arrastar conclui. */
function linha(it, d) {
  const chave = chaveDe(it), aberto = tela.aberto === chave, fonte = deQuem(it, d);
  const data = it.vence ? dataCurta(it.vence, d.hoje) : '';
  const sub = it.pendente ? 'Salvando…' : it.estado === 'semdata' ? 'Sem data' : it.estado === 'feito' ? `Feito em ${dataCurta(it.feitoEm, d.hoje)}` : atencao(it) ? data : `${data}, ${quandoTxt(it.dias)}`;
  const curto = atencao(it) || it.estado === 'semdata'; // cabe na mesma linha; nos outros, vai nos detalhes
  const naHora = atencao(it) || it.estado === 'semdata'; // longe do prazo não há o que marcar: só um "Editar" discreto
  const podeFeito = editavel(it) && !it.pendente && atencao(it);
  const ciclo = it.repete < 0 ? -it.repete : it.repete ? it.repete * 30.4 : 365;
  const detalhes = [it.obs, limiteViagem(it, d.hoje), fonte && !curto ? `De: ${fonte}.` : '', it.repete ? `Repete ${repeteTxt(it.repete)}.` : ''].filter(Boolean).map(esc).join('<br>');
  const botoes = it.pendente ? '' : editavel(it)
    ? `<a class="${naHora ? 'btn btn-sec' : 'link'}" href="${hrefEditar(it)}">${it.vence ? 'Editar' : 'Pôr a data'}</a>${podeFeito ? '<button class="btn btn-pri" data-action="feito">Já fiz</button>' : ''}`
    : `<a class="${naHora ? 'btn btn-sec' : 'link'}" href="${esc(CONFIG.LINKS.lembretes)}" target="_blank" rel="noopener">Abrir no Minhas Despesas ${icon('sair', 'ico ico-sm')}</a>`;
  return `<li class="li li-${esc(it.estado)}${aberto ? ' aberto' : ''}" data-chave="${esc(chave)}" data-id="${esc(it.id)}" data-aba="${esc(it.aba)}" data-vence="${esc(it.vence)}" data-repete="${esc(it.repete)}"${podeFeito ? ' data-arrasta' : ''}><div class="li-dentro">
    <div class="atras" aria-hidden="true">${icon('visto')}Já fiz</div>
    <div class="frente"><button class="linha" data-action="abrir" aria-expanded="${aberto}">${icon(iconeDe(it))}
      <span class="linha-txt"><b>${esc(it.item)}</b>${atencao(it) ? `<em>${esc(maiuscula(quandoTxt(it.dias)))}</em>` : ''}<span>${esc(sub)}${fonte && curto ? ` • ${esc(fonte)}` : ''}</span></span>${icon('chevron', 'ico seta')}</button>
      <div class="gaveta"><div><div class="gaveta-dentro">${it.vence && it.estado !== 'feito' ? barra(1 - it.dias / ciclo, `Quanto já passou até ${data}`) : ''}
        ${detalhes ? `<p>${detalhes}</p>` : ''}${botoes ? `<div class="acoes">${botoes}</div>` : ''}</div></div></div></div></div></li>`;
}
const cartao = (xs, d, cls = '') => `<ul class="lista ${cls}">${xs.map((it) => linha(it, d)).join('')}</ul>`;

/** Abre ou fecha os detalhes de um item (um por vez). */
export function abrirLinha(li) {
  const abrir = !li.classList.contains('aberto');
  document.querySelectorAll('.li.aberto').forEach((x) => { x.classList.remove('aberto'); x.querySelector('.linha').setAttribute('aria-expanded', 'false'); });
  li.classList.toggle('aberto', abrir);
  li.querySelector('.linha').setAttribute('aria-expanded', String(abrir));
  tela.aberto = abrir ? li.dataset.chave : '';
}

function avisoFontes(d) {
  const nomes = { despesas: 'os lembretes do Minhas Despesas', faturas: 'as faturas do Minhas Despesas', voos: 'o Meus Voos' };
  const ruins = Object.keys(d.fontes || {}).filter((k) => d.fontes[k] === 'erro').map((k) => nomes[k]);
  return ruins.length ? `<p class="fine muted nota-fonte">${icon('alert', 'ico ico-sm')} Não deu para ler ${esc(ruins.join(' e '))} agora. O resto está em dia.</p>` : '';
}

/** Bloco logo abaixo do relógio: o que pede atenção ou, com o anel girado, o mês escolhido. */
function blocoLista(d) {
  if (tela.mes) {
    const xs = noAno(d.itens).filter((i) => mesDe(diaDe(i), d.hoje) === tela.mes);
    return `<div class="sec-cab"><h2>${esc(nomeMes(tela.mes))}</h2><button class="link" data-action="relogio-hoje">Voltar para hoje</button></div>
      ${xs.length ? cartao(xs, d, 'destaque') : '<div class="lista vazio-ok"><b>Mês livre</b>Nada vence aqui.</div>'}`;
  }
  const xs = d.itens.filter(atencao);
  return `<div class="sec-cab"><h2>Precisa de atenção</h2></div>${xs.length
    ? `${cartao(xs, d, 'destaque')}${xs.some(editavel) ? '<p class="fine muted dica-lista">Toque para abrir ou arraste para a direita para concluir.</p>' : ''}`
    : '<div class="lista destaque vazio-ok"><b>Tudo em dia</b>Nenhum vencimento no prazo.</div>'}`;
}

// ---------- Relógio ----------

let atual = null; // dados da tela em uso
function pintar(girando = false) {
  const raiz = document.getElementById('relogio');
  if (!raiz || !atual) return;
  const itens = noAno(atual.itens);
  const item = tela.mes ? itens.find((i) => chaveDe(i) === tela.chave) : itens[0];
  apontar(raiz, { dia: tela.dia, item, itens, hoje: atual.hoje, girando });
}
function levar(dia, item, girando) {
  tela.dia = item ? diaDe(item) : dia;
  tela.chave = item ? chaveDe(item) : '';
  const mes = mesDe(tela.dia, atual.hoje);
  const mudou = mes !== tela.mes;
  tela.mes = mes;
  pintar(girando);
  if (mudou) { tela.aberto = ''; document.getElementById('bloco-lista').innerHTML = blocoLista(atual); }
}
export function girarRelogio(dia) { if (atual) levar(dia, maisPerto(noAno(atual.itens), dia), true); }
export function soltarRelogio() { const r = document.getElementById('relogio'); if (r) r.classList.remove('girando'); }
export function relogioHoje() {
  zerarTela();
  pintar();
  document.getElementById('bloco-lista').innerHTML = blocoLista(atual);
}
/** Setas do teclado: pula de um vencimento para o outro. */
export function passoRelogio(passo) {
  const xs = atual ? noAno(atual.itens) : [];
  if (!xs.length) return;
  const i = tela.chave ? xs.findIndex((x) => chaveDe(x) === tela.chave) : 0;
  levar(0, xs[Math.max(0, Math.min(xs.length - 1, i + passo))], false);
}

/** Valor de cada veículo na Tabela FIPE e quanto mudou desde o mês mais antigo guardado (até 12 meses). */
export function variacaoFipe(hist) {
  const [ini, fim] = [hist[0], hist[hist.length - 1]];
  return hist.length < 2 ? null : { pct: fim[1] / ini[1] - 1, desde: ini[0], meses: (Number(fim[0].slice(0, 4)) - Number(ini[0].slice(0, 4))) * 12 + Number(fim[0].slice(5)) - Number(ini[0].slice(5)) };
}
const pct1 = (n) => `${n < 0 ? '−' : '+'}${Math.abs(n * 100).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
function veiculosHtml(d) {
  const xs = d.veiculos || [];
  if (!xs.length) return '';
  return `<section class="sec"><div class="sec-cab"><h2>Carro e moto</h2></div><ul class="lista">${xs.map((v) => {
    const [mes, valor] = v.hist[v.hist.length - 1], x = variacaoFipe(v.hist);
    return `<li><div class="linha">${icon(v.tipo)}<span class="linha-txt"><b>${esc(v.nome)}</b><span>Tabela FIPE de ${esc(mesCurto(mes, d.hoje))}</span></span>
      <span class="linha-dir"><b>${esc(reais(valor).replace(/,00$/, ''))}</b>${x ? `${esc(pct1(x.pct))} ${x.meses >= 12 ? 'em 1 ano' : `desde ${esc(mesCurto(x.desde, d.hoje))}`}` : ''}</span></div></li>`;
  }).join('')}</ul></section>`;
}

/** Previsão do fim de semana: mostra a guardada e troca quando a nova chega. Sem internet, fica como está. */
const temMoto = (d) => (d.veiculos || []).some((v) => v.tipo === 'moto');
function ligarTempo(d) {
  if (!d.tempo) return;
  buscarTempo(d.tempo, api.mode === 'demo').then((t) => {
    const el = document.getElementById('tempo');
    if (el) el.innerHTML = tempoHtml(t, d.tempo.cidade, temMoto(d));
  }).catch(() => { /* sem previsão agora */ });
}

export async function telaPainel() {
  const d = await api.dados();
  const itens = noAno(d.itens);
  if (tela.chave && !itens.some((i) => chaveDe(i) === tela.chave)) zerarTela();
  const prox = proximos(d).slice(0, 3);
  const maior = Math.max(1, ...d.faturas.map((f) => f.valor));
  const faturas = d.faturas.length ? `<section class="sec"><div class="sec-cab"><h2>Faturas da semana</h2></div><ul class="lista">${d.faturas.map((f) => `
      <li><a class="linha" href="${esc(CONFIG.LINKS.despesas)}" target="_blank" rel="noopener">${icon('card')}
        <span class="linha-txt"><b>${esc(f.cartao)}</b><span>vence ${esc(diaSemana(f.vence))}, ${esc(dataCurta(f.vence, d.hoje))}</span>${d.faturas.length > 1 ? barra(f.valor / maior, `${Math.round((f.valor / maior) * 100)}% da maior fatura`) : ''}</span>
        <span class="linha-dir"><b>${esc(reais(f.valor))}</b></span></a></li>`).join('')}</ul></section>` : '';
  const voos = d.voos.length ? `<section class="sec"><div class="sec-cab"><h2>Voos da semana</h2></div><ul class="lista">${d.voos.map((v) => `
      <li><a class="linha" href="${esc(CONFIG.LINKS.voos)}" target="_blank" rel="noopener">${icon('plane')}
        <span class="linha-txt"><b>${esc(v.origem)} → ${esc(v.destino)}</b><span>${esc(v.voo)}${v.status && v.status !== 'programado' ? `, ${esc(v.status)}` : ''}</span></span>
        <span class="linha-dir"><b>${esc(v.partida)}</b>${esc(diaSemana(v.data))}, ${esc(dataCurta(v.data, d.hoje))}</span></a></li>`).join('')}</ul></section>` : '';
  const semData = d.itens.filter((i) => i.estado === 'semdata').length;
  return {
    html: `<section class="sec sec-relogio" aria-label="Seu ano">${relogio(d.itens, d.hoje)}</section>
      <div class="col-lista"><section class="sec" id="bloco-lista">${blocoLista(d)}</section>
      ${prox.length || semData ? `<section class="sec"><div class="sec-cab"><h2>Próximos</h2></div>${prox.length ? cartao(prox, d) : ''}
        <a class="btn btn-sec btn-todos" href="#/vencimentos">Ver todos${semData ? ` (${semData} sem data)` : ''}</a></section>` : ''}</div>
      <div class="col-extra">${faturas}${voos}<div id="tempo">${d.tempo ? tempoHtml(tempoGuardado(d.tempo), d.tempo.cidade, temMoto(d)) : ''}</div>${veiculosHtml(d)}${avisoFontes(d)}</div>`,
    depois: () => { atual = d; ligarTempo(d); requestAnimationFrame(() => pintar()); },
  };
}

export async function telaVencimentos() {
  const d = await api.dados();
  const grupo = (titulo, xs, cls = '') => (xs.length ? `<section class="sec"><div class="sec-cab"><h2>${esc(titulo)}</h2><span class="conta">${xs.length}</span></div>${cartao(xs, d, cls)}</section>` : '');
  const dobra = (titulo, xs) => (xs.length ? `<details class="feitos"><summary>${icon('chevron', 'ico ico-sm')}${esc(titulo)} (${xs.length})</summary>${cartao(xs, d)}</details>` : '');
  const depois = proximos(d);
  const html = d.itens.length
    ? `<div>${grupo('Precisa de atenção', d.itens.filter(atencao), 'destaque')}
      ${grupo('Sem data', d.itens.filter((i) => i.estado === 'semdata'))}</div><div>
      ${grupo('Próximos 6 meses', depois.filter((i) => i.dias <= 182))}
      ${grupo('Mais para frente', depois.filter((i) => i.dias > 182))}
      ${dobra('Manutenção dos apps', d.itens.filter((i) => i.estado === 'depois' && i.tipo === 'Sistema'))}
      ${dobra('Feitos', d.itens.filter((i) => i.estado === 'feito'))}
      ${avisoFontes(d)}</div>`
    : `<div class="vazio">${icon('calendar', 'ico ico-xl')}<h1>Nenhum vencimento</h1><p class="muted">Toque em + para cadastrar o primeiro.</p></div>`;
  return { html };
}

const TIPOS = ['Documento', 'Casa', 'Pet', 'Garantia', 'Saúde', 'Outro'];
const REPETE = [[0, 'Não repete'], [1, 'Todo mês'], [6, 'A cada 6 meses'], [12, 'Todo ano'], [24, 'A cada 2 anos'], [60, 'A cada 5 anos'], [120, 'A cada 10 anos']];
const AVISAR = [[0, 'No dia'], [7, '7 dias antes'], [15, '15 dias antes'], [30, '30 dias antes'], [60, '60 dias antes'], [90, '90 dias antes'], [180, '6 meses antes'], [270, '9 meses antes'], [365, '1 ano antes']];

function opcoes(lista, atual) {
  const xs = lista.some(([v]) => Number(v) === Number(atual)) ? lista : [...lista, [Number(atual), `${atual}`]];
  return xs.map(([v, t]) => `<option value="${esc(v)}" ${Number(v) === Number(atual) ? 'selected' : ''}>${esc(t)}</option>`).join('');
}

/** rascunho: o que a pessoa digitou numa gravação que falhou, para não perder. */
export async function telaForm(aba, id, rascunho = null) {
  const d = await api.dados();
  const it = id ? d.itens.find((x) => x.id === id && x.aba === aba && editavel(x)) : null;
  if (id && !it) return { html: `<div class="vazio">${icon('alert', 'ico ico-xl')}<h1>Não encontrado</h1><p class="muted">Ele pode ter sido apagado em outro aparelho.</p><button class="btn" data-action="voltar">Voltar</button></div>` };
  const v = rascunho || it || { item: '', tipo: 'Documento', vence: '', repete: 12, avisar: 30, obs: '', aba: d.nome };
  const desfazer = it && it.feitoEm
    ? `<button type="button" class="btn btn-sec" data-action="desfazer" data-id="${esc(it.id)}" data-aba="${esc(it.aba)}" data-vence="${esc(it.anterior || it.vence)}">Desfazer o último "Já fiz"</button>
       <p class="fine muted">Feito em ${esc(dataCurta(it.feitoEm, d.hoje))}${it.feitoPor ? ` por ${esc(it.feitoPor)}` : ''}.</p>` : '';
  return {
    html: `<form class="form" id="form-venc" data-id="${esc(it ? it.id : '')}" data-aba-original="${esc(it ? it.aba : '')}" novalidate>
      <label class="f">O que vence<input name="item" required maxlength="120" value="${esc(v.item)}" placeholder="Ex.: Passaporte" autocomplete="off"></label>
      <div class="f-linha">
        <label class="f">Vence em<input type="date" name="vence" value="${esc(v.vence)}"></label>
        <label class="f">Tipo<select name="tipo">${TIPOS.map((t) => `<option ${t === v.tipo ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
      </div>
      <div class="f-linha">
        <label class="f">Repete<select name="repete">${opcoes(d.emDias ? [REPETE[0], [-15, 'A cada 15 dias'], ...REPETE.slice(1)] : REPETE, v.repete)}</select></label>
        <label class="f">Avisar<select name="avisar">${opcoes(AVISAR, v.avisar)}</select></label>
      </div>
      <label class="f">De quem<select name="aba">${d.abas.map((a) => `<option value="${esc(a)}" ${a === v.aba ? 'selected' : ''}>${esc(a === 'Comum' ? 'Comum (os dois veem)' : `Só meu (${a})`)}</option>`).join('')}</select></label>
      <label class="f">Observação<textarea name="obs" maxlength="600" rows="3" placeholder="Como renovar, onde está o documento...">${esc(v.obs)}</textarea></label>
      <p class="fine muted">O aviso chega uma vez, por volta das 8h do dia em que entra no prazo. "Já fiz" pula a data para o próximo ciclo.</p>
      <div class="acoes"><button type="button" class="btn btn-sec" data-action="voltar">Cancelar</button><button class="btn btn-pri" type="submit">Salvar</button></div>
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

const quandoHora = (iso) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

/** Versão que está no ar agora (o service worker nunca guarda o sw.js). '' se não deu para ler. */
export async function versaoPublicada() {
  try {
    const r = await fetch('sw.js', { cache: 'no-store' });
    return (/const VERSION = 'mp-([\d.]+)'/.exec(r.ok ? await r.text() : '') || [])[1] || '';
  } catch { return ''; }
}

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
  const ultima = d.aviso ? `${quandoHora(d.aviso.q)}: ${d.aviso.ok ? '' : 'erro: '}${d.aviso.m}` : 'Ainda não rodou (roda todo dia por volta das 8h).';
  const conferido = api.conferidoEm();
  const sobre = [
    ['Ajuste nº', CONFIG.AJUSTE ? `${esc(CONFIG.AJUSTE)} <span class="muted">(cada mudança soma 1)</span>` : 'local'],
    ['Versão', `${esc(CONFIG.VERSION)}${CONFIG.BUILD ? `, ${esc(CONFIG.BUILD)}` : ''}`],
    ['Última publicada', '…', 'publicada'],
    ['Desenvolvido por', 'Higor Gomes'],
    ['Dados conferidos', conferido ? esc(quandoHora(conferido)) : 'ainda não'],
  ];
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
        ${d.tempo || (d.veiculos || []).length ? `<div class="mais-linha">${icon('carro')}<span class="item-txt"><span class="item-nome">Tabela FIPE e previsão do tempo</span><span class="item-sub">FIPE uma vez por mês; tempo do Open-Meteo, só com a cidade. Nada pessoal é enviado.</span></span></div>` : ''}
        ${d.agenda && /^https:\/\/calendar\.google\.com\//.test(d.agenda.link || '') ? `<a class="mais-linha" href="${esc(d.agenda.link)}" target="_blank" rel="noopener">${icon('calendar')}<span class="item-txt"><span class="item-nome">Minha agenda no Google</span><span class="item-sub">Os meus vencimentos e os do casal. Toque para abrir ou adicionar.</span></span>${fonte(d.agenda.ok ? 'ok' : 'erro')}</a>` : ''}
      </div></section>
      <section class="sec sec-sobre"><div class="sec-cab"><h2>Sobre</h2></div><div class="lista sobre">
        <p class="muted">Dados protegidos: só usuários autorizados recebem informações da API.</p>
        <dl>${sobre.map(([k, v, id]) => `<div><dt>${k}</dt><dd${id ? ` id="${id}"` : ''}>${v}</dd></div>`).join('')}</dl></div></section>
      <div class="mais-botoes"><button class="btn btn-sec" data-action="versao">Procurar versão nova</button>
        <button class="btn btn-sec" data-action="atualizar">Atualizar dados</button>
        <button class="btn btn-sec btn-perigo" data-action="sair">Sair</button></div>`,
    depois: () => { versaoPublicada().then((v) => { const el = document.getElementById('publicada'); if (el) el.textContent = v || 'não deu para ver'; }); },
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
