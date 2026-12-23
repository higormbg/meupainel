// Gestos: girar o anel do relógio e arrastar um item para a direita ("Já fiz").

const LIMITE = 110; // px para valer o "Já fiz"
let g = null, arrastou = false;

/** Tem um gesto em andamento? (o app espera terminar antes de redesenhar) */
export const ocupado = () => !!g;

function diaDoDedo(ev) {
  const r = document.getElementById('relogio').getBoundingClientRect();
  const a = Math.atan2(ev.clientX - r.left - r.width / 2, -(ev.clientY - r.top - r.height / 2));
  let dia = ((a / 2 / Math.PI + 1) % 1) * 365;
  // Não pula do fim do ano para hoje (nem o contrário) no meio do giro.
  if (g.dia !== undefined) { if (g.dia > 300 && dia < 65) dia = 364; else if (g.dia < 65 && dia > 300) dia = 0; }
  g.dia = dia;
  return Math.min(364, dia);
}

export function iniciarToque({ girar, soltar, feito }) {
  const doAnel = (ev) => ev.target.id === 'anel';
  document.addEventListener('touchstart', (ev) => { if (doAnel(ev)) ev.preventDefault(); }, { passive: false });
  document.addEventListener('pointerdown', (ev) => {
    arrastou = false;
    if (g || !ev.isPrimary || ev.button) return;
    if (doAnel(ev)) {
      g = { anel: true };
      try { ev.target.setPointerCapture(ev.pointerId); } catch { /* segue sem captura */ }
      girar(diaDoDedo(ev));
      return;
    }
    const f = ev.target.closest('.frente');
    if (!f) return;
    const r = f.getBoundingClientRect();
    f.style.setProperty('--x', `${ev.clientX - r.left}px`);
    f.style.setProperty('--y', `${ev.clientY - r.top}px`);
    f.classList.add('luz');
    g = { f, x: ev.clientX, y: ev.clientY, dx: 0, pode: f.closest('.li').hasAttribute('data-arrasta') };
  });
  document.addEventListener('pointermove', (ev) => {
    if (!g) return;
    if (g.anel) {
      if (document.getElementById('relogio')) girar(diaDoDedo(ev)); else g = null;
      return;
    }
    const dx = ev.clientX - g.x, dy = ev.clientY - g.y;
    if (!g.on) {
      if (!g.pode || dx < 9 || dx < Math.abs(dy)) return;
      g.on = arrastou = true;
    }
    g.dx = Math.max(0, dx);
    g.f.classList.add('puxa');
    g.f.style.transform = `translateX(${g.dx}px)`;
    g.f.closest('.li').classList.toggle('pronto', g.dx > LIMITE);
  });
  const fim = (ev) => {
    if (!g) return;
    const a = g; g = null;
    if (a.anel) { soltar(); return; }
    a.f.classList.remove('puxa');
    setTimeout(() => a.f.classList.remove('luz'), 160);
    if (a.on && a.dx > LIMITE && ev.type === 'pointerup') { a.f.style.transform = 'translateX(105%)'; feito(a.f.closest('.li')); } else a.f.style.transform = '';
  };
  document.addEventListener('pointerup', fim);
  document.addEventListener('pointercancel', fim);
  // Depois de arrastar, o "clique" que o navegador manda não vale.
  document.addEventListener('click', (ev) => { if (arrastou) { arrastou = false; ev.preventDefault(); ev.stopPropagation(); } }, true);
}
