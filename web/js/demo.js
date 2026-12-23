// Demonstração: vencimentos fictícios, com datas relativas a hoje. Nada aqui é dado real.
// Segue as mesmas regras da API (api/Regras.gs) de forma simplificada.

import { hojeIso, somaDias, somaMeses, diasEntre } from './ui.js?v=0.2.0';

function situacao(it, hoje) {
  if (!it.vence) return { estado: 'semdata', dias: null };
  const dias = diasEntre(hoje, it.vence);
  if (!it.repete && it.feitoEm) return { estado: 'feito', dias };
  if (dias < 0) return { estado: 'vencido', dias };
  if (dias <= it.avisar) return { estado: 'prazo', dias };
  return { estado: 'depois', dias };
}

export function criarDemo() {
  const h = hojeIso();
  const base = { repete: 0, avisar: 30, obs: '', ativo: true, feitoEm: '', feitoPor: '', anterior: '', origem: 'painel' };
  let n = 0;
  const mk = (o) => ({ ...base, id: `d${++n}`, ...o });
  let itens = [
    mk({ item: 'CNH', tipo: 'Documento', aba: 'Você', vence: somaDias(h, 24), repete: 120, avisar: 60, obs: 'Renovar no Detran (exame médico).' }),
    mk({ item: 'Passaporte', tipo: 'Documento', aba: 'Você', vence: somaDias(h, 170), repete: 120, avisar: 180 }),
    mk({ item: 'Vacinas do cachorro', tipo: 'Pet', aba: 'Comum', vence: somaDias(h, -2), repete: 12, avisar: 15 }),
    mk({ item: 'Reajuste do aluguel', tipo: 'Casa', aba: 'Comum', vence: somaDias(h, 75), repete: 12, avisar: 30 }),
    mk({ item: 'Garantia da geladeira', tipo: 'Garantia', aba: 'Comum', vence: '', avisar: 30 }),
    mk({ item: 'Seguro do carro', tipo: 'Seguro', aba: 'Minhas Despesas', origem: 'despesas', vence: somaDias(h, 12), repete: 12, obs: 'Cotar antes de renovar.' }),
    mk({ item: 'IPVA', tipo: 'Imposto', aba: 'Minhas Despesas', origem: 'despesas', vence: somaDias(h, 140), repete: 12 }),
    mk({ item: 'Revisão do carro', tipo: 'Outro', aba: 'Comum', vence: somaDias(h, 123), repete: 12 }),
    mk({ item: 'Revisão da moto', tipo: 'Outro', aba: 'Você', vence: somaDias(h, 176), repete: 6, avisar: 15 }),
    mk({ item: 'Assinatura anual', tipo: 'Assinatura', aba: 'Minhas Despesas', origem: 'despesas', vence: somaDias(h, 240), repete: 12 }),
    mk({ item: 'Trocar a chave do app', tipo: 'Sistema', aba: 'Minhas Despesas', origem: 'despesas', vence: somaDias(h, 338), repete: 12 }),
    mk({ item: 'Renovar acesso ao banco', tipo: 'Sistema', aba: 'Minhas Despesas', origem: 'despesas', vence: somaDias(h, 343) }),
  ];
  const faturas = [{ cartao: 'Cartão fictício', vence: somaDias(h, 4), dias: 4, valor: 1234.56 }, { cartao: 'Outro cartão', vence: somaDias(h, 6), dias: 6, valor: 480 }];
  const voos = [{ id: 'v1', voo: 'XX 1234', data: somaDias(h, 6), partida: '07:40', origem: 'AAA', destino: 'BBB', status: 'programado', dias: 6 }];

  const peso = { vencido: 0, prazo: 1, depois: 2, feito: 3, semdata: 4 };
  const dados = () => {
    const xs = itens.map((it) => ({ ...it, ...situacao(it, h) }))
      .sort((a, b) => (peso[a.estado] - peso[b.estado]) || ((a.dias ?? 1e9) - (b.dias ?? 1e9)) || a.item.localeCompare(b.item, 'pt-BR'));
    return {
      hoje: h, nome: 'Você', abas: ['Você', 'Comum'], itens: xs, faturas, voos,
      fontes: { despesas: 'ok', faturas: 'ok', voos: 'ok' }, aviso: { q: new Date().toISOString(), ok: true, m: 'nada novo' }, aparelhos: 0,
    };
  };
  return {
    dados,
    salvar(e) {
      const it = e.id ? itens.find((x) => x.id === e.id) : null;
      const novo = { ...base, ...(it || {}), ...e, id: e.id || `d${++n}`, repete: Number(e.repete) || 0, avisar: Number(e.avisar) || 0 };
      if (it && it.vence !== e.vence) Object.assign(novo, { feitoEm: '', feitoPor: '', anterior: '' });
      itens = [...itens.filter((x) => x.id !== novo.id), novo];
      return { id: novo.id, aba: novo.aba };
    },
    excluir(id) { itens = itens.filter((x) => x.id !== id); },
    feito(id, aba, vence, feito) {
      const it = itens.find((x) => x.id === id);
      if (!it) return { ok: true };
      if (feito) {
        if (it.vence !== vence) return { ok: true, semMudanca: true };
        Object.assign(it, { anterior: it.vence, feitoEm: h, feitoPor: 'você', vence: it.repete ? somaMeses(it.vence, it.repete) : it.vence });
      } else if (it.feitoEm) {
        Object.assign(it, { vence: it.anterior || it.vence, feitoEm: '', feitoPor: '', anterior: '' });
      }
      return { ok: true };
    },
  };
}
