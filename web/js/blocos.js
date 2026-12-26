// Painel em blocos: um por assunto, cada assunto com a sua cor (as cores ficam no app.css, .a-*).
// Também guarda o que é comum às listas: ícone, cor e barra. Todo texto da planilha passa por esc().

import { esc, icon, dataCurta, diasEntre, diaSemana, quandoTxt, reais } from './ui.js?v=0.6.0';

export const chaveDe = (it) => `${it.aba}/${it.id}`;

const ICONE_TIPO = { Documento: 'doc', Casa: 'home', Pet: 'pet', Garantia: 'folha', 'Saúde': 'saude', Seguro: 'escudo', Imposto: 'folha', Assinatura: 'refresh', Sistema: 'lock' };
const COR_TIPO = { Documento: 'doc', Casa: 'casa', Pet: 'pet', Garantia: 'casa', 'Saúde': 'pet', Seguro: 'doc', Imposto: 'doc', Assinatura: 'dinheiro', Sistema: 'neutro' };
const ehMoto = (it) => /\bmoto\b/i.test(it.item);
const ehCarro = (it) => /\bcarro\b|\bipva\b|ve[ií]culo/i.test(it.item);

export function iconeDe(it) {
  if (ehMoto(it)) return 'moto';
  if (ehCarro(it)) return 'carro';
  if (/cabelo|barb/i.test(it.item)) return 'tesoura';
  if (/anivers[aá]rio/i.test(it.item)) return 'bolo';
  return ICONE_TIPO[it.tipo] || 'calendar';
}
export const corDe = (it) => (ehMoto(it) || ehCarro(it) ? 'veiculo' : COR_TIPO[it.tipo] || 'pessoal');
/** Ícone num quadrado da cor do assunto. */
export const selo = (icone, cor) => `<span class="selo a-${cor}">${icon(icone)}</span>`;

/** Barra horizontal simples (0 a 1). */
export function barra(p, rotulo) {
  const w = Math.max(3, Math.min(100, Math.round(p * 100)));
  return `<svg class="barra" viewBox="0 0 100 6" preserveAspectRatio="none" role="img" aria-label="${esc(rotulo)}"><rect class="barra-f" width="100" height="6"/><rect class="barra-v" width="${w}" height="6"/></svg>`;
}

/** Data curta sem o ano quando está perto: no bloco, "3 jan" basta. */
const perto = (iso, hoje) => dataCurta(iso, diasEntre(hoje, iso) < 330 ? iso : hoje);
const maiuscula = (s) => s.replace(/^./, (c) => c.toUpperCase());
/** Valor sem centavos: no bloco vale o tamanho da conta; o exato está no outro app. */
const redondo = (n) => reais(Math.round(n)).replace(/,00$/, '');

const bloco = ({ cor, icone, nome, n, sub, extra = '', cls = '', attrs, tag = 'a' }) => `<${tag} class="bloco a-${cor} ${cls}" ${attrs}>
    <span class="bloco-cab">${icon(icone)}<span>${esc(nome)}</span></span>
    <span class="bloco-n">${esc(n)}</span>${extra}<span class="bloco-sub">${esc(sub)}</span></${tag}>`;

export function blocoProximo(it, d) {
  return bloco({ cor: corDe(it), icone: iconeDe(it), nome: 'Próximo', n: maiuscula(quandoTxt(it.dias).replace(/^em /, '')), sub: `${it.item}, ${perto(it.vence, d.hoje)}`,
    attrs: `href="#/vencimentos" data-action="ver-item" data-chave="${esc(chaveDe(it))}"` });
}

export function blocoFaturas(faturas, link, hoje) {
  const [f] = [...faturas].sort((a, b) => (a.vence < b.vence ? -1 : 1));
  const varias = faturas.length > 1;
  return bloco({ cor: 'dinheiro', icone: 'card', nome: varias ? `${faturas.length} faturas` : f.cartao, n: redondo(faturas.reduce((t, x) => t + x.valor, 0)),
    sub: `${varias ? 'a primeira ' : ''}vence ${diaSemana(f.vence)}, ${perto(f.vence, hoje)}`, attrs: `href="${esc(link)}" target="_blank" rel="noopener"` });
}

export function blocoVeiculo(v, r, d) {
  const n = r.km === null ? 'Sem km' : `${Number(r.km).toLocaleString('pt-BR')} km`;
  return bloco({ cor: 'veiculo', icone: v.tipo, nome: v.nome, n, sub: r.proxData ? `revisão ${perto(r.proxData, d.hoje)}` : 'revisão sem data',
    extra: r.rev && (r.proxData || r.proxKm !== null) ? barra(r.ciclo, `${Math.round(r.ciclo * 100)}% do caminho até a próxima revisão`) : '',
    attrs: `href="#/garagem" data-action="ver-veiculo" data-veiculo="${esc(v.nome)}"` });
}

export function blocoVoos(voos, link, hoje) {
  return `<a class="bloco bloco-largo a-tempo" href="${esc(link)}" target="_blank" rel="noopener"><span class="bloco-cab">${icon('plane')}<span>${voos.length > 1 ? 'Próximos voos' : 'Próximo voo'}</span></span>
    ${voos.map((v) => `<span class="bloco-linha"><b>${esc(v.origem)} → ${esc(v.destino)}</b><span>${esc(diaSemana(v.data))}, ${esc(perto(v.data, hoje))}${v.partida ? `, ${esc(v.partida)}` : ''}${v.status && v.status !== 'programado' ? `, ${esc(v.status)}` : ''}</span></span>`).join('')}</a>`;
}

/** O que vem depois do próximo, em linhas curtas. */
export function blocoDepois(xs, semData, d) {
  return `<div class="bloco bloco-largo a-neutro"><a class="bloco-cab" href="#/vencimentos">${icon('calendar')}<span>Depois</span><span class="bloco-ver">ver todos${semData ? ` (${semData} sem data)` : ''}</span></a>
    ${xs.map((it) => `<a class="bloco-linha" href="#/vencimentos" data-action="ver-item" data-chave="${esc(chaveDe(it))}"><b>${esc(it.item)}</b><span>${esc(perto(it.vence, d.hoje))}</span></a>`).join('')}</div>`;
}
