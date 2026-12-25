/**
 * Garagem: histórico de serviços do carro e da moto (aba "Garagem"), dos dois da casa. Quais são
 * os veículos vem da aba "Veículos" (Fipe.gs), que também diz de quantos em quantos km é a revisão.
 * A próxima data de revisão fica nos Vencimentos; aqui, só o histórico.
 */

var ABA_GARAGEM = 'Garagem';
var COLS_GARAGEM = ['Veículo', 'Data', 'Km', 'Serviço', 'Valor (R$)', 'Oficina', 'Detalhes', 'ID'];

/** Número inteiro de km ("14.493", "14493 km" ou número). null se vazio ou inválido. */
function km_(v) {
  if (typeof v === 'number') return isFinite(v) && v >= 0 ? Math.round(v) : null;
  var s = str_(v).replace(/km/i, '').replace(/[.\s]/g, '');
  return /^\d{1,7}$/.test(s) ? Number(s) : null;
}

/** Posição de cada coluna pelo nome. A coluna ID é criada se a aba for antiga. */
function colunasGaragem_(sh) {
  var cab = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(str_);
  if (cab.indexOf('ID') < 0) { cab.push('ID'); sh.getRange(1, cab.length).setValue('ID'); }
  return cab;
}

function veiculosGaragem_() {
  return linhasDeAba_(planilha_(), ABA_VEICULOS).filter(function (r) { return str_(r['Veículo']).trim(); }).map(function (r) {
    return { nome: limpo_(r['Veículo'], 60), tipo: /moto/i.test(str_(r['Tipo'])) ? 'moto' : 'carro', revisaoKm: km_(r['Revisão (km)']) || 0 };
  });
}

/** { veiculos, servicos } para a tela; null se não houver veículo cadastrado. */
function lerGaragem_() {
  try {
    var veiculos = veiculosGaragem_(), sh = planilha_().getSheetByName(ABA_GARAGEM);
    if (!veiculos.length || !sh) return null;
    var nomes = veiculos.map(function (v) { return v.nome; });
    var linhas = linhas_(sh).filter(function (r) { return nomes.indexOf(limpo_(r['Veículo'], 60)) >= 0 && str_(r['Serviço']).trim(); });
    var semId = linhas.filter(function (r) { return !str_(r['ID']).trim(); });
    if (semId.length) {
      var col = colunasGaragem_(sh).indexOf('ID') + 1;
      semId.forEach(function (r) { r['ID'] = novoId_(); sh.getRange(r._linha, col).setValue(r['ID']); });
    }
    return {
      veiculos: veiculos,
      servicos: linhas.map(function (r) {
        return {
          id: limpo_(r['ID'], 40), veiculo: limpo_(r['Veículo'], 60), data: dataCelula_(r['Data']), km: km_(r['Km']),
          servico: limpo_(r['Serviço'], 80), valor: numero_(r['Valor (R$)']), oficina: limpo_(r['Oficina'], 80), detalhes: limpo_(r['Detalhes'], 600),
        };
      }).filter(function (s) { return s.data; }),
    };
  } catch (e) {
    console.warn('Garagem: ' + e);
    return null;
  }
}

function validarServico_(s, nomes, hoje) {
  s = s || {};
  var id = str_(s.id), veiculo = str_(s.veiculo), servico = limpo_(s.servico, 80), data = isoDeTexto_(s.data);
  if (id && !/^[A-Za-z0-9_-]{1,40}$/.test(id)) throw apiError_('INVALID', 'Registro inválido.');
  if (nomes.indexOf(veiculo) < 0) throw apiError_('INVALID', 'Veículo não encontrado.');
  if (!servico) throw apiError_('INVALID', 'Diga qual foi o serviço.');
  if (!data) throw apiError_('INVALID', 'Data inválida.');
  if (data > hoje) throw apiError_('INVALID', 'A data ainda não chegou.');
  var km = str_(s.km).trim() === '' ? null : km_(s.km);
  if (km === null && str_(s.km).trim() !== '') throw apiError_('INVALID', 'Quilometragem inválida.');
  var valor = numero_(s.valor);
  if (valor < 0 || valor > 9999999) throw apiError_('INVALID', 'Valor inválido.');
  return { id: id, veiculo: veiculo, data: data, km: km, servico: servico, valor: valor, oficina: limpo_(s.oficina, 80), detalhes: limpo_(s.detalhes, 600) };
}

function linhaGaragem_(sh, cab, id) {
  var n = sh.getLastRow();
  if (n < 2) return 0;
  var i = sh.getRange(2, cab.indexOf('ID') + 1, n - 1, 1).getValues().map(function (r) { return str_(r[0]); }).indexOf(id);
  return i < 0 ? 0 : i + 2;
}

function handleServicoSalvar_(params, email) {
  rateLimit_('write:' + email, 30);
  var s = validarServico_(params.servico, veiculosGaragem_().map(function (v) { return v.nome; }), hojeIso_());
  return comLock_(function () {
    var sh = aba_(ABA_GARAGEM, COLS_GARAGEM), cab = colunasGaragem_(sh);
    var l = s.id ? linhaGaragem_(sh, cab, s.id) : sh.getLastRow() + 1;
    if (!l) throw apiError_('NOT_FOUND', 'Registro não encontrado. Atualize a tela.');
    if (!s.id) s.id = novoId_();
    var novo = {
      'Veículo': seguro_(s.veiculo), 'Data': dataParaCelula_(s.data), 'Km': s.km === null ? '' : s.km, 'Serviço': seguro_(s.servico),
      'Valor (R$)': s.valor || '', 'Oficina': seguro_(s.oficina), 'Detalhes': seguro_(s.detalhes), 'ID': s.id,
    };
    // Colunas que alguém tenha criado na planilha ficam como estão.
    var linha = sh.getRange(l, 1, 1, cab.length).getValues()[0].map(function (v, i) { return temChave_(novo, cab[i]) ? novo[cab[i]] : v; });
    sh.getRange(l, 1, 1, cab.length).setValues([linha]);
    sh.getRange(l, cab.indexOf('Data') + 1).setNumberFormat('dd/MM/yyyy');
    audit_(email, 'garagem.salvar', s.veiculo + ' · ' + s.servico + ' · ' + s.data);
    return { id: s.id };
  });
}

function handleServicoExcluir_(params, email) {
  rateLimit_('write:' + email, 30);
  var id = str_(params.id);
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) throw apiError_('INVALID', 'Registro inválido.');
  return comLock_(function () {
    var sh = aba_(ABA_GARAGEM, COLS_GARAGEM), cab = colunasGaragem_(sh), l = linhaGaragem_(sh, cab, id);
    if (!l) return { ok: true, semMudanca: true };
    var r = sh.getRange(l, 1, 1, cab.length).getValues()[0];
    sh.deleteRow(l);
    audit_(email, 'garagem.excluir', str_(r[cab.indexOf('Veículo')]) + ' · ' + str_(r[cab.indexOf('Serviço')]) + ' · ' + dataCelula_(r[cab.indexOf('Data')]));
    return { ok: true };
  });
}
