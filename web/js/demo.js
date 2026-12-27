// Demonstração: vencimentos fictícios, com datas relativas a hoje. Nada aqui é dado real.
// Segue as mesmas regras da API (api/Regras.gs) de forma simplificada.

import { hojeIso, somaDias } from './ui.js?v=0.7.0';
import { aplicarServico } from './garagem.js?v=0.7.0';
import { arrumar, aplicarSalvar, aplicarExcluir, aplicarFeito } from './regras.js?v=0.7.0';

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
  let servicos = [
    ['Moto', -8, 12400, 'Revisão', 950, 'Oficina fictícia', 'Óleo, filtro e pastilha de freio'], ['Moto', -8, 12400, 'Pneus', 1400, 'Oficina fictícia', 'Pneu traseiro'], ['Moto', -190, 9800, 'Troca de óleo e filtro', 420, '', ''],
    ['Moto', -300, 8100, 'Seguro', 2100, '', ''], ['Moto', -560, 4000, 'Revisão', 600, 'Concessionária fictícia', ''],
    ['Carro', -2, 31200, 'Quilometragem', 0, '', ''], ['Carro', -240, 24800, 'Revisão', 870, 'Concessionária fictícia', 'Revisão dos 25 mil'], ['Carro', -420, 18000, 'IPVA e licenciamento', 2300, '', ''], ['Carro', -600, 12000, 'Película', 350, '', ''],
  ].map(([veiculo, dia, km, servico, valor, oficina, detalhes]) => ({ id: `d${++n}`, veiculo, data: somaDias(h, dia), km, servico, valor, oficina, detalhes }));
  const faturas = [{ cartao: 'Cartão fictício', vence: somaDias(h, 4), dias: 4, valor: 1234.56 }, { cartao: 'Outro cartão', vence: somaDias(h, 6), dias: 6, valor: 480 }];
  const voos = [{ id: 'v1', voo: 'XX 1234', data: somaDias(h, 6), partida: '07:40', origem: 'AAA', destino: 'BBB', status: 'programado', dias: 6 }];

  const dados = () => {
    const xs = arrumar(itens, h);
    return {
      hoje: h, nome: 'Você', abas: ['Você', 'Comum'], itens: xs, faturas, voos,
      veiculos: [{ nome: 'Carro', tipo: 'carro', modelo: 'Carro fictício', hist: [['2026-10', 102000], ['2026-11', 101000], ['2026-12', 100000]] }, { nome: 'Moto', tipo: 'moto', modelo: 'Moto fictícia', hist: [['2026-11', 50000], ['2026-12', 50600]] }],
      garagem: { veiculos: [{ nome: 'Moto', tipo: 'moto', revisaoKm: 6000 }, { nome: 'Carro', tipo: 'carro', revisaoKm: 10000 }], servicos },
      tempo: { cidade: 'Cidade fictícia', lat: 0, lon: 0 },
      fontes: { despesas: 'ok', faturas: 'ok', voos: 'ok' }, aviso: { q: new Date().toISOString(), ok: true, m: 'nada novo' }, backup: { q: new Date().toISOString(), ok: true, m: '6 abas copiadas' }, emDias: true, agenda: { q: new Date().toISOString(), ok: true, link: 'https://calendar.google.com/calendar/u/0?cid=demo' }, aparelhos: 0,
    };
  };
  return {
    dados,
    salvar(e) { itens = aplicarSalvar(itens, e, `d${++n}`); },
    servicoSalvar(s) { servicos = aplicarServico(servicos, s, `d${++n}`); },
    servicoExcluir(id) { servicos = servicos.filter((s) => s.id !== id); },
    excluir(id, aba) { itens = aplicarExcluir(itens, id, aba); },
    feito(id, aba, vence, feito) { itens = aplicarFeito(itens, { id, aba, vence, feito, hoje: h, por: 'você' }); },
  };
}
