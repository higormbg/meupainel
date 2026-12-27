// Previsão do fim de semana pelo Open-Meteo (grátis, sem chave, uso não comercial, CC BY 4.0).
// Só sai do aparelho a coordenada da cidade ou, se a pessoa pedir, o local dela arredondado (cerca de 1 km). Olha das 8h às 18h, separado em manhã e tarde.

import { esc, icon, diaSemana, hojeIso, somaDias, pad2 } from './ui.js?v=0.6.2';

const CHAVE = 'mp_tempo';
const CHAVE_LOCAL = 'mp_local';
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

/** Texto curto do dia: se chove, quando; se não, se está seco. */
function textoDia(manha, tarde) {
  if (!manha || manha === tarde) return { seco: 'seco', talvez: 'pode chover', chuva: 'chuva' }[tarde];
  if (tarde === 'chuva') return 'chuva à tarde';
  if (manha === 'chuva') return 'chuva de manhã';
  return tarde === 'talvez' ? 'pode chover à tarde' : 'pode chover de manhã';
}

/** De onde é a previsão: o local pedido hoje neste aparelho ou, sem ele, a cidade da planilha. */
export function onde(c, hoje = hojeIso()) {
  try {
    const l = JSON.parse(localStorage.getItem(CHAVE_LOCAL) || 'null');
    if (l && l.dia === hoje) return { cidade: 'Meu local', lat: l.lat, lon: l.lon };
  } catch { /* sem local guardado */ }
  return c;
}
/** Pede a localização ao aparelho e guarda só para hoje. Falha se a pessoa não permitir. */
export function pedirLocal() {
  return new Promise((ok, erro) => {
    if (!navigator.geolocation) { erro(new Error('sem localização')); return; }
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      const l = { dia: hojeIso(), lat: Number(coords.latitude.toFixed(2)), lon: Number(coords.longitude.toFixed(2)) };
      try { localStorage.setItem(CHAVE_LOCAL, JSON.stringify(l)); } catch { /* sem espaço */ }
      ok(l);
    }, erro, { timeout: 12000, maximumAge: 300000 });
  });
}

/** Bloco do Painel. info: { cidade, hora }. agora: "AAAA-MM-DDTHH" no fuso do aparelho; o que já passou sai da conta. */
export function tempoHtml(dias, moto, agora = agoraTxt(), info = {}) {
  const hoje = agora.slice(0, 10), hora = Number(agora.slice(11, 13));
  const xs = (dias || []).filter((d) => d.dia >= hoje && d.max !== null).map((d) => {
    const horas = d.horas.filter((h) => d.dia > hoje || h.h >= hora);
    const manha = comoFica(horas.filter((h) => h.h < 12)), tarde = comoFica(horas.filter((h) => h.h >= 12));
    return { ...d, manha, tarde, pct: Math.max(0, ...horas.map((h) => h.p)), seco: tarde === 'seco' && (!manha || manha === 'seco') };
  }).filter((d) => d.tarde);
  if (!xs.length) return '';
  const ico = (d) => (d.seco && moto ? 'moto' : [d.manha, d.tarde].includes('chuva') ? 'chuva' : !d.seco || d.codigo >= 3 ? 'nuvem' : 'sol');
  return `<section class="bloco a-tempo" aria-label="Fim de semana"><span class="bloco-cab">${icon('sol')}<span>Fim de semana</span><button class="bloco-ver local" type="button" data-action="tempo-local" aria-label="Atualizar a previsão com a minha localização">${esc(info.cidade || 'Atualizar')}${icon('refresh')}</button></span>
    <span class="dias">${xs.map((d) => `<span class="dia">${icon(ico(d))}<span><b>${Math.round(d.max)}°</b><span>${d.dia === hoje ? 'hoje' : esc(diaSemana(d.dia))}, ${d.seco && moto ? 'seco, bom para a moto' : textoDia(d.manha, d.tarde)}${!d.seco && d.pct >= 10 ? ` (${Math.round(d.pct)}%)` : ''}</span></span></span>`).join('')}</span><span class="fonte">${info.hora ? `Atualizado às ${esc(info.hora)}, ` : ''}<a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a></span></section>`;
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
/** Hora da previsão guardada, "20:44". */
export function horaDoTempo(c) { const g = guardado(c); if (!g) return ''; const t = new Date(g.t); return `${pad2(t.getHours())}:${pad2(t.getMinutes())}`; }

/** Previsão nova, ou a guardada se tiver menos de 3 horas (forcar busca de novo). */
export async function buscarTempo(c, demo = false, forcar = false) {
  const dias = diasDoFimDeSemana(hojeIso());
  if (demo) return dias.map((dia, i) => ({ dia, max: 31 - i * 3, min: 19, codigo: i ? 61 : 1, horas: Array.from({ length: 10 }, (_, k) => ({ h: 8 + k, p: i && k > 4 ? 65 : 5, mm: 0 })) }));
  const g = guardado(c);
  if (!forcar && g && Date.now() - g.t < VALE_MS) return g.d;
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
