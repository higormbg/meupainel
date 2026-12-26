// Gesto: arrastar um item para a direita ("Já fiz").

const LIMITE = 110; // px para valer o "Já fiz"
let g = null, arrastou = false;

/** Tem um gesto em andamento? (o app espera terminar antes de redesenhar) */
export const ocupado = () => !!g;

export function iniciarToque({ feito }) {
  document.addEventListener('pointerdown', (ev) => {
    arrastou = false;
    if (g || !ev.isPrimary || ev.button) return;
    const f = ev.target.closest('.frente');
    if (!f) return;
    g = { f, x: ev.clientX, y: ev.clientY, dx: 0, pode: f.closest('.li').hasAttribute('data-arrasta') };
  });
  document.addEventListener('pointermove', (ev) => {
    if (!g) return;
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
    a.f.classList.remove('puxa');
    if (a.on && a.dx > LIMITE && ev.type === 'pointerup') { a.f.style.transform = 'translateX(105%)'; feito(a.f.closest('.li')); } else a.f.style.transform = '';
  };
  document.addEventListener('pointerup', fim);
  document.addEventListener('pointercancel', fim);
  // Depois de arrastar, o "clique" que o navegador manda não vale.
  document.addEventListener('click', (ev) => { if (arrastou) { arrastou = false; ev.preventDefault(); ev.stopPropagation(); } }, true);
}
