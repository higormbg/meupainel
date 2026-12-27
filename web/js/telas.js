// Telas: Painel (blocos.js), Vencimentos (lista e cadastro), Garagem (garagem.js) e Mais.
// Cada tela devolve { html, depois? }. O cadastro abre numa folha por cima da tela. Todo texto da planilha passa por esc().

import { CONFIG } from './config.js?v=0.7.0';
import { api } from './api.js?v=0.7.0';
import {
  esc, icon, dataCurta, quandoTxt, repeteTxt, somaMeses,
} from './ui.js?v=0.7.0';
import { tempoGuardado, horaDoTempo, buscarTempo, tempoHtml, onde, pedirLocal } from './tempo.js?v=0.7.0';
import { garagemHtml, servicoHtml, resumo, doVeiculo } from './garagem.js?v=0.7.0';
import {
  barra, chaveDe, corDe, iconeDe, selo, blocoProximo, blocoFaturas, blocoVeiculo, blocoVoos, blocoDepois,
} from './blocos.js?v=0.7.0';

const atencao = (it) => it.estado === 'vencido' || it.estado === 'prazo';
const editavel = (it) => it.origem === 'painel';
const proximos = (d) => d.itens.filter((i) => i.estado === 'depois' && i.tipo !== 'Sistema');

// O que está aberto na tela sobrevive a um redesenho (por exemplo, quando os dados atualizam).
const tela = { aberto: '', abrir: '' };
export function zerarTela() { tela.aberto = tela.abrir; tela.abrir = ''; }
/** Tocou num item do Painel: a lista de Vencimentos já abre nele. */
export function abrirNaLista(chave) { tela.abrir = chave; }

/** De onde vem o item, quando não é da própria pessoa. */
const deQuem = (it, d) => (it.origem === 'despesas' ? 'Minhas Despesas' : it.aba !== d.nome ? it.aba : '');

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
    <div class="frente"><button class="linha" data-action="abrir" aria-expanded="${aberto}">${selo(iconeDe(it), corDe(it))}
      <span class="linha-txt"><b>${esc(it.item)}</b>${atencao(it) ? `<em>${esc(maiuscula(quandoTxt(it.dias)))}</em>` : ''}<span>${esc(sub)}${fonte && curto ? ` • ${esc(fonte)}` : ''}</span></span>${icon('chevron', 'ico seta')}</button>
      <div class="gaveta"><div><div class="gaveta-dentro">${it.vence && it.estado !== 'feito' ? barra(1 - it.dias / ciclo, `Quanto já passou até ${data}`) : ''}
        ${detalhes ? `<p>${detalhes}</p>` : ''}${botoes ? `<div class="acoes">${botoes}</div>` : ''}</div></div></div></div></div></li>`;
}
const cartao = (xs, d) => `<ul class="lista">${xs.map((it) => linha(it, d)).join('')}</ul>`;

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

/** Previsão do fim de semana: mostra a guardada e troca quando a nova chega. Sem internet, fica como está. */
const temMoto = (d) => (d.veiculos || []).some((v) => v.tipo === 'moto');
const tempoBloco = (d, dias) => { const c = onde(d.tempo); return tempoHtml(dias, temMoto(d), undefined, { cidade: c.cidade, hora: horaDoTempo(c) }); };
async function mostrarTempo(d, forcar = false) {
  const t = await buscarTempo(onde(d.tempo), api.mode === 'demo', forcar);
  const el = document.getElementById('tempo');
  if (el) el.innerHTML = tempoBloco(d, t);
}
function ligarTempo(d) {
  if (d.tempo) mostrarTempo(d).catch(() => { /* sem previsão agora */ });
}
/** Botão do bloco: previsão nova, no lugar onde a pessoa está. Devolve o recado para o aviso. */
export async function tempoNoMeuLocal() {
  const d = await api.dados();
  const negou = await pedirLocal().then(() => false, () => true);
  await mostrarTempo(d, true);
  return negou ? `Sem acesso à localização. A previsão é de ${onde(d.tempo).cidade}.` : 'Previsão atualizada para o seu local.';
}

/** Painel: primeiro o que pede atenção; depois um bloco por assunto. */
export async function telaPainel() {
  const d = await api.dados();
  const urgentes = d.itens.filter(atencao);
  const [proximo, ...resto] = proximos(d).slice(0, 4);
  const semData = d.itens.filter((i) => i.estado === 'semdata').length;
  const g = d.garagem;
  const dupla = [proximo ? blocoProximo(proximo, d) : '', d.faturas.length ? blocoFaturas(d.faturas, CONFIG.LINKS.despesas, d.hoje) : ''].filter(Boolean);
  return {
    titulo: urgentes.length ? `${urgentes.length} ${urgentes.length > 1 ? 'pedem' : 'pede'} atenção` : d.itens.length ? 'Tudo em dia' : 'Meu Painel',
    html: `<div class="blocos">
      ${urgente('Vencido', urgentes.filter((i) => i.estado === 'vencido'), d, ' tem-vencido')}${urgente('No prazo', urgentes.filter((i) => i.estado === 'prazo'), d)}
      ${par(dupla)}
      ${d.voos.length ? blocoVoos(d.voos, CONFIG.LINKS.voos, d.hoje) : ''}
      <div id="tempo" class="bloco-largo">${d.tempo ? tempoBloco(d, tempoGuardado(onde(d.tempo))) : ''}</div>
      ${g ? par(g.veiculos.map((v) => blocoVeiculo(v, resumo(v, doVeiculo(g, v.nome), d.itens, d.hoje), d))) : ''}
      ${resto.length || semData ? blocoDepois(resto, semData, d) : ''}
      ${d.itens.length ? '' : `<a class="bloco bloco-largo a-neutro" href="#/novo"><span class="bloco-cab">${icon('plus')}<span>Cadastrar o primeiro vencimento</span></span></a>`}
      </div>${avisoFontes(d)}`,
    depois: () => ligarTempo(d),
  };
}
const urgente = (nome, xs, d, cls = '') => (xs.length ? `<section class="urgente${cls}" aria-label="${nome}">${cartao(xs, d)}</section>` : '');
/** Blocos de dois em dois; se sobrar um, ele ocupa a largura toda. */
const par = (xs) => xs.map((x, i) => (xs.length % 2 && i === xs.length - 1 ? x.replace('class="bloco ', 'class="bloco bloco-largo ') : x)).join('');

export async function telaVencimentos() {
  const d = await api.dados();
  const grupo = (titulo, xs) => (xs.length ? `<section class="sec"><div class="sec-cab"><h2>${esc(titulo)}</h2><span class="conta">${xs.length}</span></div>${cartao(xs, d)}</section>` : '');
  const dobra = (titulo, xs) => (xs.length ? `<details class="feitos"><summary>${icon('chevron', 'ico ico-sm')}${esc(titulo)} (${xs.length})</summary>${cartao(xs, d)}</details>` : '');
  const depois = proximos(d);
  const html = d.itens.length
    ? `<div>${grupo('Precisa de atenção', d.itens.filter(atencao))}
      ${grupo('Sem data', d.itens.filter((i) => i.estado === 'semdata'))}</div><div>
      ${grupo('Próximos 6 meses', depois.filter((i) => i.dias <= 182))}
      ${grupo('Mais para frente', depois.filter((i) => i.dias > 182))}
      ${dobra('Manutenção dos apps', d.itens.filter((i) => i.estado === 'depois' && i.tipo === 'Sistema'))}
      ${dobra('Feitos', d.itens.filter((i) => i.estado === 'feito'))}
      ${avisoFontes(d)}</div>`
    : `<div class="vazio">${icon('calendar', 'ico ico-xl')}<h1>Nenhum vencimento</h1><p class="muted">Toque em + para cadastrar o primeiro.</p></div>`;
  return { html, depois: () => document.querySelector('.li.aberto')?.scrollIntoView({ block: 'center' }) };
}

// ---------- Garagem ----------

const garagem = { veiculo: '', filtro: '' };
export async function telaGaragem() {
  const d = await api.dados();
  if (!d.garagem) return { html: `<div class="vazio">${icon('garagem', 'ico ico-xl')}<h1>Garagem ainda não ligada</h1><p class="muted">Falta atualizar o Apps Script ou cadastrar o veículo na aba Veículos da planilha.</p></div>` };
  return { html: garagemHtml(d, garagem) };
}
export function mudarGaragem(muda) { Object.assign(garagem, muda); }
export async function telaServico(id, rascunho = null) {
  const d = await api.dados();
  if (!d.garagem) throw new Error('A Garagem ainda não está ligada.');
  return { html: servicoHtml(d, id, garagem, rascunho) };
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
        ${d.tempo || (d.veiculos || []).length ? `<div class="mais-linha">${icon('carro')}<span class="item-txt"><span class="item-nome">Tabela FIPE e previsão do tempo</span><span class="item-sub">FIPE uma vez por mês; previsão do Open-Meteo, só com a cidade ou, se você tocar em atualizar, o seu local aproximado.</span></span></div>` : ''}
        ${d.agenda && /^https:\/\/calendar\.google\.com\//.test(d.agenda.link || '') ? `<a class="mais-linha" href="${esc(d.agenda.link)}" target="_blank" rel="noopener">${icon('calendar')}<span class="item-txt"><span class="item-nome">Minha agenda no Google</span><span class="item-sub">Os meus vencimentos e os do casal. Toque para abrir ou adicionar.</span></span>${fonte(d.agenda.ok ? 'ok' : 'erro')}</a>` : ''}
        ${d.backup ? `<div class="mais-linha">${icon('escudo')}<span class="item-txt"><span class="item-nome">Backup semanal</span><span class="item-sub">${esc(quandoHora(d.backup.q))}: ${esc(d.backup.m)}</span></span><span class="estado-${d.backup.ok ? 'ok' : 'erro'}">${d.backup.ok ? 'ok' : 'falhou'}</span></div>` : ''}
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
