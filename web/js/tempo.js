// Previsão do fim de semana pelo Open-Meteo (grátis, sem chave, uso não comercial, CC BY 4.0).
// Só a coordenada da cidade sai do aparelho. Olha das 8h às 18h, separado em manhã e tarde.

import { esc, icon, diaSemana, dataCurta, hojeIso, somaDias, pad2 } from './ui.js?v=0.4.0';

const CHAVE = 'mp_tempo';
const VALE_MS = 3 * 3600e3;

/** Sábado e domingo que vêm; no próprio sábado, os dois; no domingo, só ele. */
export function diasDoFimDeSemana(hoje) {
  const s = diaSemana(hoje);
  if (s === 'dom') return [hoje];
  const falta = { seg: 5, ter: 4, qua: 3, qui: 2, sex: 1, 'sáb': 0 }[s];
  return [somaDias(hoje, falta), somaDias(hoje, falta + 1)];
}

/** 'seco', 'talvez' ou 'chuva' para um grupo de horas; '' se não sobrou hora nenhuma. */
export function comoFica(horas) {
  if (!horas.length) return '';
  const prob = Math.max(...horas.map((h) => h.p)), mm = horas.reduce((t, h) => t + h.mm, 0);
  return prob >= 50 || mm >= 1 ? 'chuva' : prob >= 25 || mm >= 0.2 ? 'talvez' : 'seco';
}

/** Resposta do Open-Meteo → um resumo por dia. */
export function resumir(j) {
  const h = j.hourly, d = j.daily;
  return d.time.map((dia, i) => ({
    dia, max: d.temperature_2m_max[i], min: d.temperature_2m_min[i], codigo: d.weather_code[i],
    horas: h.time.map((t, k) => ({ t, h: Number(t.slice(11, 13)), p: h.precipitation_probability[k] || 0, mm: h.precipitation[k] || 0 }))
      .filter((x) => x.t.slice(0, 10) === dia && x.h >= 8 && x.h < 18).map(({ h: hora, p, mm }) => ({ h: hora, p, mm })),
  }));
}

function textoDia(manha, tarde) {
  const iguais = { seco: 'Seco o dia todo', talvez: 'Pode chover', chuva: 'Chuva' };
  if (!manha) return { seco: 'Tarde seca', talvez: 'Pode chover à tarde', chuva: 'Chuva à tarde' }[tarde];
  if (manha === tarde) return iguais[manha];
  return `${{ seco: 'Manhã seca', talvez: 'Pode chover de manhã', chuva: 'Chuva de manhã' }[manha]}, ${{ seco: 'tarde seca', talvez: 'pode chover à tarde', chuva: 'chuva à tarde' }[tarde]}`;
}

/** Bloco do painel. agora: "AAAA-MM-DDTHH" no fuso do aparelho; o que já passou sai da conta. */
export function tempoHtml(dias, cidade, moto, agora = agoraTxt()) {
  const hoje = agora.slice(0, 10), hora = Number(agora.slice(11, 13));
  const xs = (dias || []).filter((d) => d.dia >= hoje && d.max !== null).map((d) => {
    const horas = d.horas.filter((h) => d.dia > hoje || h.h >= hora);
    const manha = comoFica(horas.filter((h) => h.h < 12)), tarde = comoFica(horas.filter((h) => h.h >= 12));
    return { ...d, manha, tarde, pct: Math.max(0, ...horas.map((h) => h.p)) };
  }).filter((d) => d.tarde);
  if (!xs.length) return '';
  const secos = xs.filter((d) => d.tarde === 'seco' && (!d.manha || d.manha === 'seco'));
  const nome = (d) => (d.dia === hoje ? 'hoje' : { 'sáb': 'sábado', dom: 'domingo' }[diaSemana(d.dia)]);
  const dica = moto && secos.length ? `Bom para a moto: ${esc(secos.map(nome).join(' e '))}. ` : '';
  const ico = (d) => ([d.manha, d.tarde].includes('chuva') ? 'chuva' : d.manha === 'talvez' || d.tarde === 'talvez' || d.codigo >= 3 ? 'nuvem' : 'sol');
  return `<section class="sec"><div class="sec-cab"><h2>Fim de semana</h2><span class="muted fine">${esc(cidade)}</span></div><ul class="lista">${xs.map((d) => `
    <li><div class="linha">${icon(ico(d))}<span class="linha-txt"><b>${esc(nome(d).replace(/^./, (c) => c.toUpperCase()))}, ${esc(dataCurta(d.dia, hoje))}</b><span>${esc(textoDia(d.manha, d.tarde))}${d.pct >= 10 ? ` (${Math.round(d.pct)}%)` : ''}</span></span>
      <span class="linha-dir"><b>${Math.round(d.max)}°</b>mín. ${Math.round(d.min)}°</span></div></li>`).join('')}</ul>
    <p class="fine muted dica-lista">${dica}Das 8h às 18h. Previsão: <a class="fonte" href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>.</p></section>`;
}

const agoraTxt = () => `${hojeIso()}T${pad2(new Date().getHours())}`;
const chaveDe = (c, dias) => `${c.lat},${c.lon},${dias.join()}`;

function guardado(c) {
  try {
    const g = JSON.parse(localStorage.getItem(CHAVE) || 'null');
    return g && g.k === chaveDe(c, diasDoFimDeSemana(hojeIso())) ? g : null;
  } catch { return null; }
}
export function tempoGuardado(c) { const g = guardado(c); return g ? g.d : null; }

/** Previsão nova, ou a guardada se tiver menos de 3 horas. */
export async function buscarTempo(c, demo = false) {
  const dias = diasDoFimDeSemana(hojeIso());
  if (demo) return dias.map((dia, i) => ({ dia, max: 31 - i * 3, min: 19, codigo: i ? 61 : 1, horas: Array.from({ length: 10 }, (_, k) => ({ h: 8 + k, p: i && k > 4 ? 65 : 5, mm: 0 })) }));
  const g = guardado(c);
  if (g && Date.now() - g.t < VALE_MS) return g.d;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${Number(c.lat)}&longitude=${Number(c.lon)}&timezone=auto&hourly=precipitation_probability,precipitation&daily=weather_code,temperature_2m_max,temperature_2m_min&start_date=${dias[0]}&end_date=${dias[dias.length - 1]}`, { signal: ctrl.signal, referrerPolicy: 'no-referrer' });
    if (!r.ok) throw new Error(`tempo ${r.status}`);
    const d = resumir(await r.json());
    try { localStorage.setItem(CHAVE, JSON.stringify({ k: chaveDe(c, dias), t: Date.now(), d })); } catch { /* sem espaço */ }
    return d;
  } finally { clearTimeout(timer); }
}
