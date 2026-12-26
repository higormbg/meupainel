// Blocos do Painel (web/js/blocos.js), com dados fictícios.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const web = new URL('../../web/js/', import.meta.url);
const url = (t) => `data:text/javascript;base64,${Buffer.from(t).toString('base64')}`;
const ui = url(readFileSync(new URL('ui.js', web), 'utf8'));
const B = await import(url(readFileSync(new URL('blocos.js', web), 'utf8').replace(/'\.\/ui\.js[^']*'/, `'${ui}'`)));
const d = { hoje: '2026-12-25' };
const it = (o) => ({ id: 'x', aba: 'Beto', item: 'Coisa', tipo: 'Outro', vence: '2027-01-03', dias: 9, ...o });

test('cada assunto tem a sua cor e o seu ícone', () => {
  assert.equal(B.corDe(it({ item: 'Seguro da moto', tipo: 'Seguro' })), 'veiculo');
  assert.equal(B.corDe(it({ tipo: 'Pet' })), 'pet');
  assert.equal(B.corDe(it({ tipo: 'inventado' })), 'pessoal');
  assert.equal(B.iconeDe(it({ item: 'Cortar o cabelo' })), 'tesoura');
});

test('próximo: dias grandes, ano só quando está longe, texto escapado', () => {
  const h = B.blocoProximo(it({ item: 'Corte <b>' }), d);
  assert.match(h, /9 dias/);
  assert.match(h, /Corte &lt;b&gt;, 3 jan</);
  assert.match(B.blocoProximo(it({ vence: '2028-02-01', dias: 403 }), d), /1 fev 2028/);
  assert.match(B.blocoProximo(it({ vence: '2026-12-26', dias: 1 }), d), /Amanhã/);
});

test('faturas: uma mostra o cartão; várias mostram a soma e a primeira', () => {
  const f = (cartao, vence, valor) => ({ cartao, vence, valor });
  assert.match(B.blocoFaturas([f('Um', '2027-01-01', 1200.4)], '#', d.hoje), /Um<\/span>[\s\S]*R\$\s1\.200<[\s\S]*vence sex, 1 jan</);
  assert.match(B.blocoFaturas([f('Um', '2027-01-01', 100), f('Dois', '2026-12-30', 50)], '#', d.hoje), /2 faturas[\s\S]*R\$\s150<[\s\S]*a primeira vence qua, 30 dez/);
});
