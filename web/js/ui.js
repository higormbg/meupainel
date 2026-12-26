// Utilitários de interface: escape, ícones, aviso rápido e datas.

export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ICONS = {
  chave: '<path d="M14.500 6.500a4 4 0 0 1 5-3.300l-2.500 2.500.8 2.500 2.500.8 2.200-2.200a4 4 0 0 1-5.200 4.700L9 19.800a2.300 2.300 0 0 1-3.200-3.200l8.300-8.300a4 4 0 0 1 .4-1.800z" transform="translate(-1.500 .5)"/>',
  pneu: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 3v5M12 16v5M3 12h5M16 12h5"/>',
  medidor: '<path d="M4.500 18a9 9 0 1 1 15 0"/><path d="m12 14 4-5"/><circle cx="12" cy="14" r="1.300"/>',
  mais: '<circle cx="12" cy="12" r="9"/><path d="M8 12h.01M12 12h.01M16 12h.01" stroke-width="2.400"/>',
  garagem: '<path d="M3.500 20V9.500L12 4.500l8.500 5V20"/><path d="M7 20v-7.500h10V20M7 16.200h10"/>',
  visto: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  doc: '<rect x="4" y="6" width="16" height="13" rx="2.5"/><path d="M9.5 6V4h5v2M9 16c.6-1.6 5.4-1.6 6 0"/><circle cx="12" cy="11.3" r="1.7"/>',
  pet: '<circle cx="7" cy="10" r="1.7"/><circle cx="12" cy="7" r="1.7"/><circle cx="17" cy="10" r="1.7"/><path d="M12 12c-2.6 0-4.6 3-4 4.8.7 2 2.5.9 4 .9s3.3 1.1 4-.9c.6-1.8-1.4-4.8-4-4.8z"/>',
  carro: '<path d="M4 16v-3.5L6 7h12l2 5.500V16zM4 12.500h16"/><circle cx="7.5" cy="17" r="1.8"/><circle cx="16.5" cy="17" r="1.8"/>',
  moto: '<circle cx="5.5" cy="16" r="3"/><circle cx="18.5" cy="16" r="3"/><path d="M5.5 16l4-5h5l4 5M14.500 11 13 7h3"/>',
  tesoura: '<circle cx="6" cy="6.500" r="2.700"/><circle cx="6" cy="17.500" r="2.700"/><path d="M8.300 8 20 17.500M8.300 16 20 6.500"/>',
  bolo: '<path d="M4 20v-7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v7zM4 15.500c2.700 2 5.300 2 8 0s5.300-2 8 0M12 11V7.500M12 4.500v.010"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M5.600 18.400 7 17M17 7l1.400-1.400"/>',
  nuvem: '<path d="M7 18h10a4 4 0 0 0 .5-7.970A5.500 5.500 0 0 0 7 9.100 4.500 4.500 0 0 0 7 18z"/>',
  chuva: '<path d="M7 14.500h10a4 4 0 0 0 .5-7.970A5.500 5.500 0 0 0 7 5.600a4.500 4.500 0 0 0 0 8.900zM8.500 18l-1 2.500M12.500 18l-1 2.500M16.500 18l-1 2.500"/>',
  folha: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
  saude: '<path d="M12 20s-7.500-4.600-7.500-10A4.200 4.200 0 0 1 12 7.500 4.200 4.200 0 0 1 19.500 10c0 5.400-7.500 10-7.500 10z"/>',
  escudo: '<path d="M12 3l7.500 2.800V11c0 5-3.200 8.300-7.500 10-4.300-1.700-7.500-5-7.500-10V5.800z"/>',
  sair: '<path d="M8 16 17 7M9.500 7H17v7.500"/>',
  home: '<path d="M4 11.5 12 5l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  back: '<path d="M15 18l-6-6 6-6"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8L16.5 9.5"/>',
  card: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/>',
  plane: '<path d="M10.5 3.5 12 2l1.5 1.5v6l8 4.5v2l-8-2.5v5l2.5 2V22L12 21l-4 1v-1.5l2.5-2v-5l-8 2.5v-2l8-4.5z"/>',
  bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  link: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  out: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  wallet: '<path d="M4 7a2 2 0 0 1 2-2h12v4"/><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M16 13.5h2"/>',
};

export function icon(name, cls = 'ico') {
  return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

let toastTimer = null;
/** Aviso curto embaixo. `botao` = { txt, fn } mostra uma ação (ex.: Desfazer). */
export function toast(msg, botao = null) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.className = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.textContent = msg;
  if (botao) {
    const b = document.createElement('button');
    b.textContent = botao.txt;
    b.addEventListener('click', () => { el.classList.remove('is-on'); botao.fn(); });
    el.appendChild(b);
  }
  el.classList.toggle('com-botao', !!botao);
  el.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-on'), botao ? 6000 : 3600);
}

export const pad2 = (n) => String(n).padStart(2, '0');

/** Data de hoje no fuso do aparelho, AAAA-MM-DD. */
export function hojeIso() {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

const utc = (iso) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); };
export const diasEntre = (a, b) => Math.round((utc(b) - utc(a)) / 86400000);
export const somaDias = (iso, n) => new Date(utc(iso) + n * 86400000).toISOString().slice(0, 10);
export function somaMeses(iso, meses) {
  const [y, m, d] = iso.split('-').map(Number);
  const alvo = new Date(Date.UTC(y, m - 1 + meses, 1));
  const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  alvo.setUTCDate(Math.min(d, ultimo));
  return alvo.toISOString().slice(0, 10);
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const SEMANA_LONGA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

/** "12 jun 2027" (ou "12 jun" se for este ano) a partir de AAAA-MM-DD. */
export function dataCurta(iso, hoje = hojeIso()) {
  const [y, m, d] = String(iso || '').split('-').map(Number);
  if (!y) return '';
  return `${d} ${MESES[m - 1]}${String(y) !== hoje.slice(0, 4) ? ` ${y}` : ''}`;
}

/** "dez" (ou "dez 2025", se for de outro ano) a partir de AAAA-MM. */
export function mesCurto(ym, hoje = hojeIso()) {
  const [y, m] = String(ym).split('-');
  return `${MESES[Number(m) - 1]}${y !== hoje.slice(0, 4) ? ` ${y}` : ''}`;
}

export function diaSemana(iso) {
  const [y, m, d] = String(iso || '').split('-').map(Number);
  return y ? SEMANA[new Date(y, m - 1, d).getDay()] : '';
}

/** "segunda, 21 de dezembro" */
export function dataLonga(iso) {
  const [y, m, d] = String(iso || '').split('-').map(Number);
  if (!y) return '';
  const nomes = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  return `${SEMANA_LONGA[new Date(y, m - 1, d).getDay()]}, ${d} de ${nomes[m - 1]}`;
}

/** Texto curto de quando vence: "hoje", "amanhã", "em 12 dias", "em 4 anos", "venceu há 3 dias". */
export function quandoTxt(dias) {
  if (dias === null || dias === undefined) return 'sem data';
  if (dias === 0) return 'hoje';
  if (dias === 1) return 'amanhã';
  if (dias > 1) {
    const meses = Math.round(dias / 30.44);
    return dias <= 60 ? `em ${dias} dias` : meses < 24 ? `em ${meses} meses` : `em ${Math.round(dias / 365.25)} anos`;
  }
  if (dias === -1) return 'venceu ontem';
  return `venceu há ${-dias} dias`;
}

export const reais = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Próxima data depois do "Já fiz". Repetição em meses conta do vencimento; em dias (negativa), de quando foi feito. */
export function proximoCiclo(vence, repete, hoje) {
  if (!repete) return vence;
  return repete < 0 ? somaDias(hoje, -repete) : somaMeses(vence, repete);
}

/** "10 anos", "1 ano", "6 meses", "não repete". */
export function repeteTxt(meses) {
  const m = Number(meses) || 0;
  if (!m) return 'não repete';
  if (m < 0) return `a cada ${-m} dias`;
  if (m % 12 === 0) return m === 12 ? 'todo ano' : `a cada ${m / 12} anos`;
  return m === 1 ? 'todo mês' : `a cada ${m} meses`;
}
