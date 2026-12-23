// Regras dos vencimentos no aparelho, iguais às da API (api/Regras.gs e api/Vencimentos.gs).
// Servem para mostrar a mudança na hora, enquanto a planilha é gravada, e para a demonstração.

import { diasEntre, somaMeses } from './ui.js?v=0.2.1';

const PESO = { vencido: 0, prazo: 1, depois: 2, feito: 3, semdata: 4 };

export function situacao(it, hoje) {
  if (!it.vence) return { estado: 'semdata', dias: null };
  const dias = diasEntre(hoje, it.vence);
  if (!it.repete && it.feitoEm) return { estado: 'feito', dias };
  if (dias < 0) return { estado: 'vencido', dias };
  if (dias <= it.avisar) return { estado: 'prazo', dias };
  return { estado: 'depois', dias };
}

/** Recalcula a situação de cada item e põe na ordem das telas. */
export const arrumar = (itens, hoje) => itens.map((it) => ({ ...it, ...situacao(it, hoje) }))
  .sort((a, b) => (PESO[a.estado] - PESO[b.estado]) || ((a.dias ?? 1e9) - (b.dias ?? 1e9)) || a.item.localeCompare(b.item, 'pt-BR'));

const mesmo = (it, id, aba) => it.origem === 'painel' && it.id === id && it.aba === aba;

/** Cadastro novo ou editado. Data trocada à mão: o "Já fiz" começa de novo. */
export function aplicarSalvar(itens, e, idNovo) {
  const velho = e.id ? itens.find((x) => mesmo(x, e.id, e.abaOriginal || e.aba)) : null;
  const zerado = { feitoEm: '', feitoPor: '', anterior: '' };
  const novo = {
    origem: 'painel', ativo: true, ...zerado, ...velho, id: e.id || idNovo, item: e.item, tipo: e.tipo, aba: e.aba, vence: e.vence,
    repete: Number(e.repete) || 0, avisar: Number(e.avisar) || 0, obs: e.obs, ...(velho && velho.vence === e.vence ? {} : zerado),
  };
  return [...itens.filter((x) => x !== velho), novo];
}

export const aplicarExcluir = (itens, id, aba) => itens.filter((x) => !mesmo(x, id, aba));

/** "Já fiz" (feito) ou "Desfazer". Se a data já não é a que a pessoa viu, nada muda. */
export function aplicarFeito(itens, { id, aba, vence, feito, hoje, por = '' }) {
  return itens.map((it) => {
    if (!mesmo(it, id, aba)) return it;
    if (feito) {
      if (it.vence !== vence || (!it.repete && it.feitoEm)) return it;
      return { ...it, anterior: it.vence, feitoEm: hoje, feitoPor: por, vence: it.repete ? somaMeses(it.vence, it.repete) : it.vence };
    }
    if (!it.feitoEm || (it.anterior && it.anterior !== vence)) return it;
    return { ...it, vence: it.anterior || it.vence, feitoEm: '', feitoPor: '', anterior: '' };
  });
}
