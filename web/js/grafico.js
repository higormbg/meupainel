// Relógio do ano em SVG, sem biblioteca: hoje no topo, 365 dias no sentido horário, um ponto por
// vencimento. Só atributos de apresentação e CSSOM (a CSP bloqueia style inline).

import { esc, dataCurta, somaDias, quandoTxt } from './ui.js?v=0.2.2';

const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MES_LONGO = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const C = 180, R = 138, ANO = 365;
const ponto = (dia, r) => { const a = (dia / ANO) * 2 * Math.PI; return [(C + r * Math.sin(a)).toFixed(1), (C - r * Math.cos(a)).toFixed(1)]; };

export const chaveDe = (it) => `${it.aba}/${it.id}`;
export const diaDe = (it) => Math.max(0, it.dias);
export const mesDe = (dia, hoje) => somaDias(hoje, Math.round(dia)).slice(0, 7);
export const nomeMes = (mes) => MES_LONGO[Number(mes.slice(5)) - 1];
const pede = (it) => it.estado === 'vencido' || it.estado === 'prazo';

/** Itens do relógio, do mais próximo ao mais distante: com data, até 1 ano (manutenção dos apps só no prazo). */
export const noAno = (itens) => itens
  .filter((i) => i.vence && i.estado !== 'feito' && i.dias < ANO && (pede(i) || i.tipo !== 'Sistema'))
  .sort((a, b) => a.dias - b.dias);

/** Item mais perto de um dia do anel, se estiver a até `folga` dias. */
export function maisPerto(itens, dia, folga = 7) {
  let melhor = null, menor = folga;
  itens.forEach((it) => { const x = Math.abs(diaDe(it) - dia); if (x < menor) { menor = x; melhor = it; } });
  return melhor;
}

export function relogio(itens, hoje) {
  const [y, m, d] = hoje.split('-').map(Number);
  const meses = MES.map((_, i) => {
    const n = (Date.UTC(y, m - 1 + i, 15) - Date.UTC(y, m - 1, d)) / 86400000;
    const [tx, ty] = ponto(i ? n : Math.max(n, -8), 170), mes = (m - 1 + i) % 12;
    return `<text x="${tx}" y="${(Number(ty) + 4.5).toFixed(1)}" data-mes="${mes + 1}">${MES[mes]}</text>`;
  }).join('');
  const pontos = noAno(itens).map((it) => {
    const [x, yy] = ponto(diaDe(it), R);
    return `<circle class="pt pt-${esc(it.estado)}" data-chave="${esc(chaveDe(it))}" cx="${x}" cy="${yy}" r="5.5"/>`;
  }).join('');
  return `<div class="relogio" id="relogio"><svg viewBox="0 0 360 360">
      <defs><linearGradient id="metal" x1="1" y1="0" x2="0" y2="1"><stop class="m1" offset="0"/><stop class="m2" offset="1"/></linearGradient></defs>
      <g aria-hidden="true"><circle class="trilho" cx="${C}" cy="${C}" r="${R}"/><circle class="trecho" cx="${C}" cy="${C}" r="${R}" stroke="url(#metal)" pathLength="${ANO}" transform="rotate(-90 ${C} ${C})" stroke-dasharray="0 ${ANO}"/>
      ${meses}${pontos}<g class="mao"><circle cx="${C}" cy="${C - R}" r="13"/></g></g>
      <circle class="anel-toque" id="anel" cx="${C}" cy="${C}" r="${R + 6}" tabindex="0" role="slider" aria-label="Percorrer os vencimentos do ano" aria-valuemin="0" aria-valuemax="${ANO - 1}"/></svg>
    <button class="centro" id="centro" data-action="relogio-hoje"></button></div>`;
}

/** Leva o ponteiro a um dia (e a um item, se houver) e escreve o centro. */
export function apontar(raiz, { dia, item, itens, hoje, girando = false }) {
  if (item) dia = diaDe(item);
  raiz.className = `relogio${girando ? ' girando' : ''}${item && pede(item) ? ` rel-${item.estado}` : ''}`;
  raiz.querySelector('.trecho').setAttribute('stroke-dasharray', `${dia} ${ANO}`);
  raiz.querySelector('.mao').style.transform = `rotate(${(dia / ANO) * 360}deg)`;
  raiz.querySelectorAll('.pt').forEach((p) => p.classList.toggle('on', !!item && p.dataset.chave === chaveDe(item)));
  const mes = Number(mesDe(dia, hoje).slice(5)), data = dataCurta(somaDias(hoje, Math.round(dia)), hoje);
  raiz.querySelectorAll('text').forEach((t) => t.classList.toggle('on', Number(t.dataset.mes) === mes));
  const juntos = item ? itens.filter((i) => i.vence === item.vence).length - 1 : 0;
  const n = item ? Math.abs(item.dias) : 0;
  const un = item && item.dias < 0 ? (n === 1 ? 'dia de atraso' : 'dias de atraso') : n === 1 ? 'dia para' : 'dias para';
  raiz.querySelector('#centro').innerHTML = item
    ? `${n ? `<b>${n}</b><span>${un}</span>` : '<b class="menor">Hoje</b>'}<strong>${esc(item.item)}</strong>${juntos ? `<span>e mais ${juntos}</span>` : ''}`
    : `<b class="menor">${esc(data.split(' ').slice(0, 2).join(' '))}</b><span>${itens.length ? 'nada neste dia' : 'nada com data ainda'}</span>`;
  const anel = raiz.querySelector('#anel');
  anel.setAttribute('aria-valuenow', String(Math.round(dia)));
  anel.setAttribute('aria-valuetext', item ? `${item.item}, ${quandoTxt(item.dias)}` : data);
}

/** Barra horizontal simples (0 a 1). */
export function barra(p, rotulo) {
  const w = Math.max(3, Math.min(100, Math.round(p * 100)));
  return `<svg class="barra" viewBox="0 0 100 6" preserveAspectRatio="none" role="img" aria-label="${esc(rotulo)}"><rect class="barra-f" width="100" height="6"/><rect class="barra-v" width="${w}" height="6"/></svg>`;
}
