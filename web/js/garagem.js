// Garagem: resumo e histórico de serviços do carro e da moto. Todo texto da planilha passa por esc().

import { esc, icon, dataCurta, diasEntre, mesCurto, reais, repeteTxt, somaMeses } from './ui.js?v=0.6.0';
import { barra, selo } from './blocos.js?v=0.6.0';

const GRUPOS = [
  ['revisao', 'Revisão', 'chave', /revis|[oó]leo/i],
  ['pneus', 'Pneus', 'pneu', /pneu/i],
  ['seguro', 'Seguro', 'escudo', /seguro/i],
  ['documentos', 'Documentos', 'folha', /ipva|licenc|transfer|multa/i],
  ['km', 'Km', 'medidor', /quilometragem/i],
];
const OUTROS = ['outros', 'Outros', 'mais'];
export const SERVICOS = ['Revisão', 'Troca de óleo e filtro', 'Pneus', 'Freio', 'Bateria', 'Seguro', 'IPVA e licenciamento', 'Quilometragem', 'Outro'];
const grupoDe = (s) => GRUPOS.find((g) => g[3].test(s.servico)) || OUTROS;
export const ehRevisao = (servico) => grupoDe({ servico })[0] === 'revisao';

const kmTxt = (n) => `${Number(n).toLocaleString('pt-BR')} km`;
const dinheiro = (n) => reais(n).replace(/,00$/, '');

/** Do mais novo para o mais antigo; no mesmo dia, maior km primeiro. */
export const ordenar = (xs) => [...xs].sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : (b.km ?? 0) - (a.km ?? 0)));
export const doVeiculo = (g, nome) => ordenar(g.servicos.filter((s) => s.veiculo === nome));

/** O vencimento "Revisão do carro" / "Revisão da moto" que a pessoa vê e pode mudar. */
export const vencimentoRevisao = (v, itens) => itens.find((i) => i.origem === 'painel' && /revis/i.test(i.item) && new RegExp(`\\b${v.tipo}\\b`, 'i').test(i.item));

/** Números do cartão: km atual, próxima revisão (data e km) e gasto em 12 meses. */
export function resumo(v, servicos, itens, hoje) {
  const xs = ordenar(servicos);
  const comKm = xs.find((s) => s.km !== null);
  const rev = xs.find((s) => ehRevisao(s.servico));
  const venc = vencimentoRevisao(v, itens);
  const ini = somaMeses(hoje, -12);
  const km = comKm ? comKm.km : null;
  const proxKm = rev && rev.km !== null && v.revisaoKm ? rev.km + v.revisaoKm : null;
  const proxData = venc && venc.vence ? venc.vence : '';
  // Quanto já andou do ciclo: vale o que estiver mais perto de vencer, tempo ou km.
  const porTempo = rev && proxData && proxData > rev.data ? diasEntre(rev.data, hoje) / diasEntre(rev.data, proxData) : 0;
  const porKm = proxKm !== null && km !== null ? (km - rev.km) / v.revisaoKm : 0;
  return { km, kmEm: comKm ? comKm.data : '', rev, proxKm, proxData, ciclo: Math.max(0, Math.min(1, Math.max(porTempo, porKm))),
    gasto12: xs.filter((s) => s.data > ini).reduce((t, s) => t + s.valor, 0) };
}

/** Quanto o valor na Tabela FIPE mudou desde o mês mais antigo guardado (até 12 meses). */
export function variacaoFipe(hist) {
  const [ini, fim] = [hist[0], hist[hist.length - 1]];
  return hist.length < 2 ? null : { pct: fim[1] / ini[1] - 1, desde: ini[0], meses: (Number(fim[0].slice(0, 4)) - Number(ini[0].slice(0, 4))) * 12 + Number(fim[0].slice(5)) - Number(ini[0].slice(5)) };
}
const pct1 = (n) => `${n < 0 ? '−' : '+'}${Math.abs(n * 100).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;

function cartao(v, d, ligado) {
  const r = resumo(v, doVeiculo(d.garagem, v.nome), d.itens, d.hoje);
  const f = (d.veiculos || []).find((x) => x.nome === v.nome);
  const [mes, valor] = f ? f.hist[f.hist.length - 1] : [];
  const x = f && variacaoFipe(f.hist);
  const prox = [r.proxData ? dataCurta(r.proxData, d.hoje) : '', r.proxKm !== null ? kmTxt(r.proxKm) : ''].filter(Boolean).join(' ou ');
  const dados = [
    ['Próxima revisão', prox || 'sem data', r.rev && r.rev.km === null ? 'Falta o km da última revisão.' : prox.includes(' ou ') ? 'O que vier antes.' : ''],
    ['Gasto em 12 meses', dinheiro(r.gasto12), ''],
    ...(f ? [['Tabela FIPE', dinheiro(valor), `${mesCurto(mes, d.hoje)}${x ? `, ${pct1(x.pct)} ${x.meses >= 12 ? 'em 1 ano' : `desde ${mesCurto(x.desde, d.hoje)}`}` : ''}`]] : []),
  ];
  return `<button class="lista veiculo a-veiculo${ligado ? ' ligado' : ''}" data-action="veiculo" data-veiculo="${esc(v.nome)}" aria-pressed="${ligado}">
    <span class="veic-cab">${icon(v.tipo)}<span class="veic-nome">${esc(v.nome)}</span></span>
    <span class="veic-km"><b>${r.km === null ? '–' : esc(Number(r.km).toLocaleString('pt-BR'))}</b> km${r.kmEm ? `<small>em ${esc(dataCurta(r.kmEm, d.hoje))}</small>` : ''}</span>
    ${r.rev && prox ? barra(r.ciclo, `${Math.round(r.ciclo * 100)}% do caminho até a próxima revisão`) : ''}
    <span class="veic-dados">${dados.map(([k, n, obs]) => `<span><span class="muted">${esc(k)}</span><b>${esc(n)}</b>${obs ? `<small>${esc(obs)}</small>` : ''}</span>`).join('')}</span></button>`;
}

function linha(s, d) {
  const g = grupoDe(s);
  const sub = [dataCurta(s.data, d.hoje), s.km !== null ? kmTxt(s.km) : ''].filter(Boolean).join(', ');
  const det = [s.oficina, s.detalhes].filter(Boolean).map(esc).join('<br>');
  return `<li class="li" data-chave="g/${esc(s.id)}"><div class="li-dentro"><div class="frente"><button class="linha" data-action="abrir" aria-expanded="false">${selo(g[2], 'veiculo')}
      <span class="linha-txt"><b>${esc(s.servico)}</b><span>${s.pendente ? 'Salvando…' : esc(sub)}</span></span>
      ${s.valor ? `<span class="linha-dir"><b>${esc(dinheiro(s.valor))}</b></span>` : ''}${icon('chevron', 'ico seta')}</button>
      <div class="gaveta"><div><div class="gaveta-dentro">${det ? `<p>${det}</p>` : '<p>Sem detalhes.</p>'}
        ${s.pendente ? '' : `<div class="acoes"><a class="link" href="#/servico/${encodeURIComponent(s.id)}">Editar</a></div>`}</div></div></div></div></div></li>`;
}

/** Tela inteira. estado = { veiculo, filtro }. */
export function garagemHtml(d, estado) {
  const g = d.garagem;
  const v = g.veiculos.find((x) => x.nome === estado.veiculo) || g.veiculos[0];
  const xs = doVeiculo(g, v.nome);
  const grupos = [...GRUPOS, OUTROS].filter(([k]) => xs.some((s) => grupoDe(s)[0] === k));
  const filtro = grupos.some(([k]) => k === estado.filtro) ? estado.filtro : '';
  const vistos = filtro ? xs.filter((s) => grupoDe(s)[0] === filtro) : xs;
  const anos = [...new Set(vistos.map((s) => s.data.slice(0, 4)))];
  const total = (a) => vistos.filter((s) => s.data.startsWith(a)).reduce((t, s) => t + s.valor, 0);
  return `<div class="col-veiculos">${g.veiculos.map((x) => cartao(x, d, x === v)).join('')}</div>
    <div class="col-historico"><div class="sec-cab"><h2>Histórico</h2><span class="conta">${esc(v.nome)}</span></div>
      ${grupos.length > 1 ? `<div class="filtros" role="group" aria-label="Filtrar">${[['', 'Tudo'], ...grupos].map(([k, t]) => `<button class="filtro" data-action="filtro" data-filtro="${k}" aria-pressed="${k === filtro}">${t}</button>`).join('')}</div>` : ''}
      ${anos.length ? anos.map((a) => `<section class="sec sec-ano"><div class="sec-cab"><h3>${a}</h3><span class="conta">${total(a) ? esc(dinheiro(total(a))) : ''}</span></div>
        <ul class="lista">${vistos.filter((s) => s.data.startsWith(a)).map((s) => linha(s, d)).join('')}</ul></section>`).join('')
    : '<div class="lista vazio-ok"><b>Nada registrado</b>Toque em + para anotar o primeiro serviço.</div>'}</div>`;
}

/** Cadastro de um serviço (novo ou editar). */
export function servicoHtml(d, id, estado, rascunho) {
  const s = id ? d.garagem.servicos.find((x) => x.id === id) : null;
  if (id && !s) return `<div class="vazio">${icon('alert', 'ico ico-xl')}<h1>Não encontrado</h1><p class="muted">Ele pode ter sido apagado em outro aparelho.</p><button class="btn" data-action="voltar">Voltar</button></div>`;
  const nomes = d.garagem.veiculos.map((x) => x.nome);
  const v = rascunho || s || { veiculo: nomes.includes(estado.veiculo) ? estado.veiculo : nomes[0], servico: 'Revisão', data: d.hoje, km: null, valor: 0, oficina: '', detalhes: '' };
  const servicos = SERVICOS.includes(v.servico) ? SERVICOS : [v.servico, ...SERVICOS];
  const op = (xs, atual) => xs.map((x) => `<option ${x === atual ? 'selected' : ''}>${esc(x)}</option>`).join('');
  return `<form class="form" id="form-servico" data-id="${esc(s ? s.id : '')}" novalidate>
      <div class="f-linha"><label class="f">Veículo<select name="veiculo">${op(nomes, v.veiculo)}</select></label>
        <label class="f">Serviço<select name="servico">${op(servicos, v.servico)}</select></label></div>
      <div class="f-linha"><label class="f">Data<input type="date" name="data" max="${esc(d.hoje)}" value="${esc(v.data)}"></label>
        <label class="f">Km<input name="km" inputmode="numeric" maxlength="9" autocomplete="off" value="${v.km === null ? '' : esc(v.km)}" placeholder="No painel"></label></div>
      <div class="f-linha"><label class="f">Valor (R$)<input name="valor" inputmode="decimal" maxlength="12" autocomplete="off" value="${v.valor ? esc(Number(v.valor).toFixed(2).replace('.', ',')) : ''}" placeholder="0,00"></label>
        <label class="f">Oficina<input name="oficina" maxlength="80" autocomplete="off" value="${esc(v.oficina)}"></label></div>
      <label class="f">Detalhes<textarea name="detalhes" maxlength="600" rows="3" placeholder="Peças, marca do óleo, número da OS...">${esc(v.detalhes)}</textarea></label>
      ${s ? '' : '<p class="fine muted">Revisão e troca de óleo já atualizam a próxima data nos Vencimentos. Para guardar só o km, escolha Quilometragem.</p>'}
      <div class="acoes"><button type="button" class="btn btn-sec" data-action="voltar">Cancelar</button><button class="btn btn-pri" type="submit">Salvar</button></div>
      ${s ? `<button type="button" class="btn btn-sec btn-perigo" data-action="excluir">Excluir</button>
        <div class="confirmar" id="confirmar" hidden><p>Excluir "${esc(s.servico)}" de ${esc(dataCurta(s.data, ''))}? Não dá para desfazer.</p>
          <div class="acoes"><button type="button" class="btn" data-action="excluir-nao">Cancelar</button>
          <button type="button" class="btn btn-pri" data-action="servico-excluir" data-id="${esc(s.id)}">Excluir</button></div></div>` : ''}
    </form>`;
}

/** Formulário → serviço, ou { erro }. */
export function lerServico(campos, d, id) {
  const txt = (k) => String(campos.get(k) ?? '').trim();
  const kmLimpo = txt('km').replace(/km/i, '').replace(/[.\s]/g, '');
  const v = txt('valor').replace(/[R$\s]/g, '');
  const valor = Number(/,\d{1,2}$/.test(v) ? v.replace(/\./g, '').replace(',', '.') : v.replace(/\.(?=\d{3}(\D|$))/g, ''));
  const s = { id: id || '', veiculo: txt('veiculo'), servico: txt('servico'), data: txt('data'), km: kmLimpo === '' ? null : Number(kmLimpo), valor, oficina: txt('oficina'), detalhes: txt('detalhes') };
  if (!s.data) return { erro: 'Ponha a data do serviço.' };
  if (s.data > d.hoje) return { erro: 'A data ainda não chegou.' };
  if (kmLimpo && !/^\d{1,7}$/.test(kmLimpo)) return { erro: 'Confira o km.' };
  if (!Number.isFinite(valor) || valor < 0) return { erro: 'Confira o valor.' };
  if (s.servico === 'Quilometragem' && s.km === null) return { erro: 'Ponha o km que está no painel.' };
  if (s.km !== null) {
    // O km só cresce: não pode ficar abaixo de um registro mais antigo nem acima de um mais novo.
    const outros = d.garagem.servicos.filter((x) => x.veiculo === s.veiculo && x.id !== s.id && x.km !== null);
    const antes = Math.max(-1, ...outros.filter((x) => x.data < s.data).map((x) => x.km));
    const depois = Math.min(Infinity, ...outros.filter((x) => x.data > s.data).map((x) => x.km));
    if (s.km < antes) return { erro: `Confira o km: antes dessa data já estava em ${kmTxt(antes)}.` };
    if (s.km > depois) return { erro: `Confira o km: depois dessa data estava em ${kmTxt(depois)}.` };
  }
  return { servico: s };
}

/** Revisão nova registrada: como fica o vencimento dela. null se não muda nada. */
export function proximaRevisao(s, d) {
  if (!ehRevisao(s.servico)) return null;
  const v = d.garagem.veiculos.find((x) => x.nome === s.veiculo), it = v && vencimentoRevisao(v, d.itens);
  if (!it || !(it.repete > 0)) return null;
  if (d.garagem.servicos.some((x) => x.veiculo === s.veiculo && ehRevisao(x.servico) && x.data > s.data)) return null; // registro antigo
  const vence = somaMeses(s.data, it.repete);
  return vence === it.vence ? null : { ...it, vence, abaOriginal: it.aba, repeteTxt: repeteTxt(it.repete) };
}

export const aplicarServico = (xs, s, idNovo) => [...xs.filter((x) => !s.id || x.id !== s.id), { ...s, id: s.id || idNovo }];
