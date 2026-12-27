/**
 * Vencimentos: abas da planilha "Meu Painel" (uma por pessoa + Comum, mesmas colunas) e,
 * só para leitura, a aba Lembretes do Minhas Despesas (IPVA, seguros, assinaturas...).
 * Cada pessoa vê e edita a própria aba e a Comum. Os lembretes do Minhas Despesas são
 * marcados lá (o app leva até a tela certa).
 */

/** Lê uma aba de vencimentos. Linha digitada direto na planilha sem ID ganha um aqui. */
function lerAbaVenc_(nome) {
  var sh = planilha_().getSheetByName(nome);
  if (!sh) return [];
  var rows = linhas_(sh).filter(function (r) { return str_(r['Item']).trim(); });
  var semId = rows.filter(function (r) { return !str_(r['ID']).trim(); });
  if (semId.length) {
    var col = COLS_VENC.indexOf('ID') + 1;
    semId.forEach(function (r) { r['ID'] = novoId_(); sh.getRange(r._linha, col).setValue(r['ID']); });
  }
  return rows.map(function (r) { return itemDeLinha_(comDatas_(r), nome, 'painel'); });
}

function comDatas_(r) {
  r.vence = dataCelula_(r['Vence em']);
  r.feitoEm = dataCelula_(r['Feito em']);
  r.anterior = dataCelula_(r['Vencimento anterior']);
  return r;
}

function novoId_() { return Utilities.getUuid().replace(/-/g, '').slice(0, 8); }

/** Todos os itens que esta pessoa vê, já com a situação de hoje e em ordem. */
function itensDe_(email, hoje, fontes) {
  var minha = abaDe_(email), dono = ehDono_(email);
  var itens = [];
  [minha, ABA_COMUM].forEach(function (aba) { if (aba) itens = itens.concat(lerAbaVenc_(aba)); });
  var md = lerLembretesDespesas_(fontes);
  itens = itens.concat(md);
  return ordenarItens_(itens.filter(function (it) { return visivel_(it, minha, dono); }).map(function (it) {
    var s = situacao_(it, hoje);
    it.estado = s.estado;
    it.dias = s.dias;
    return it;
  }));
}

function handleDados_(params, email) {
  var hoje = hojeIso_();
  var fontes = {};
  var minha = abaDe_(email);
  var itens = itensDe_(email, hoje, fontes);
  var faturas = faturasDaSemana_(lerFaturas_(fontes), hoje);
  var voos = voosDaSemana_(lerVoosExternos_(fontes), hoje, minha);
  var extras = extras_();
  return {
    hoje: hoje, nome: minha, abas: [minha, ABA_COMUM], itens: itens, faturas: faturas, voos: voos, fontes: fontes,
    veiculos: extras.veiculos, tempo: extras.tempo, garagem: lerGaragem_(),
    emDias: true, // o app só oferece repetição em dias se esta versão da API souber gravar
    backup: ehDono_(email) ? lerRotina_('backup') : null,
    aviso: lerRotina_('aviso'), agenda: agendaDe_(minha), aparelhos: lerAssinaturas_().filter(function (s) { return s.email === email; }).length,
  };
}

// ---------- Gravação ----------

function abasPermitidas_(email) { return [abaDe_(email), ABA_COMUM].filter(String); }

function acharLinha_(sh, id) {
  var n = sh.getLastRow();
  if (n < 2) return 0;
  var ids = sh.getRange(2, COLS_VENC.indexOf('ID') + 1, n - 1, 1).getValues().map(function (r) { return str_(r[0]); });
  var i = ids.indexOf(id);
  return i < 0 ? 0 : i + 2;
}

function comLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function handleSalvar_(params, email) {
  rateLimit_('write:' + email, 30);
  var permitidas = abasPermitidas_(email);
  var e = validarEntrada_(params.item, permitidas);
  var origem = str_(params.item && params.item.abaOriginal) || e.aba;
  if (permitidas.indexOf(origem) < 0) throw apiError_('FORBIDDEN', 'Você não pode mexer nessa aba.');
  var r = comLock_(function () {
    var feito = ['', '', ''];
    if (e.id) {
      var shVelha = aba_(origem, COLS_VENC);
      var lv = acharLinha_(shVelha, e.id);
      if (!lv) throw apiError_('NOT_FOUND', 'Vencimento não encontrado. Atualize a tela.');
      var antes = shVelha.getRange(lv, 1, 1, COLS_VENC.length).getValues()[0];
      // Mesma data: mantém o "Já fiz". Data trocada à mão: começa de novo.
      if (dataCelula_(antes[3]) === e.vence) feito = [antes[8], antes[9], antes[10]];
      if (origem !== e.aba) shVelha.deleteRow(lv);
    } else {
      e.id = novoId_();
    }
    var sh = aba_(e.aba, COLS_VENC);
    var linha = [e.id, seguro_(e.item), e.tipo, e.vence ? dataParaCelula_(e.vence) : '', repeticaoParaCelula_(e.repete), e.avisar, seguro_(e.obs), 'Sim']
      .concat(feito);
    var l = origem === e.aba ? acharLinha_(sh, e.id) : 0;
    if (l) sh.getRange(l, 1, 1, COLS_VENC.length).setValues([linha]);
    else sh.appendRow(linha);
    audit_(email, 'venc.salvar', e.aba + ' · ' + e.item + (e.vence ? ' · ' + e.vence : ' · sem data'));
    return { id: e.id, aba: e.aba };
  });
  comAgenda_([e.aba, origem]);
  return r;
}

function handleExcluir_(params, email) {
  rateLimit_('write:' + email, 30);
  var id = str_(params.id), aba = str_(params.aba);
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) throw apiError_('INVALID', 'Item inválido.');
  if (abasPermitidas_(email).indexOf(aba) < 0) throw apiError_('FORBIDDEN', 'Você não pode mexer nessa aba.');
  var r = comLock_(function () {
    var sh = aba_(aba, COLS_VENC);
    var l = acharLinha_(sh, id);
    if (!l) return { ok: true, semMudanca: true };
    var nome = str_(sh.getRange(l, 2).getValue());
    sh.deleteRow(l);
    audit_(email, 'venc.excluir', aba + ' · ' + nome);
    return { ok: true };
  });
  comAgenda_([aba]);
  return r;
}

/**
 * "Já fiz" / "Desfazer". O app manda a data que está vendo: se a planilha já mudou (toque
 * duplo, outro aparelho), nada acontece. Repete: a data pula para o próximo ciclo.
 */
function handleFeito_(params, email) {
  rateLimit_('write:' + email, 30);
  var id = str_(params.id), aba = str_(params.aba), visto = str_(params.vence);
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(id) || !isoDeTexto_(visto)) throw apiError_('INVALID', 'Item inválido.');
  if (abasPermitidas_(email).indexOf(aba) < 0) throw apiError_('FORBIDDEN', 'Você não pode mexer nessa aba.');
  var feito = params.feito !== false;
  var r = comLock_(function () {
    var sh = aba_(aba, COLS_VENC);
    var l = acharLinha_(sh, id);
    if (!l) throw apiError_('NOT_FOUND', 'Vencimento não encontrado. Atualize a tela.');
    var r = sh.getRange(l, 1, 1, COLS_VENC.length).getValues()[0];
    var vence = dataCelula_(r[3]), repete = repeticao_(r[4]), feitoEm = dataCelula_(r[8]), anterior = dataCelula_(r[10]);
    var detalhe;
    if (feito) {
      if (vence !== visto || (!repete && feitoEm)) return { ok: true, semMudanca: true };
      var nova = proximoCiclo_(vence, repete, hojeIso_());
      sh.getRange(l, 4).setValue(dataParaCelula_(nova));
      sh.getRange(l, 9, 1, 3).setValues([[new Date(), email, dataParaCelula_(vence)]]);
      detalhe = 'feito; próximo ' + nova;
    } else {
      // Desfazer: o app manda a data de antes (a que estava quando tocou em Já fiz).
      if (!feitoEm || (anterior && anterior !== visto)) return { ok: true, semMudanca: true };
      if (anterior) sh.getRange(l, 4).setValue(dataParaCelula_(anterior));
      sh.getRange(l, 9, 1, 3).setValues([['', '', '']]);
      detalhe = 'desfeito; vence ' + (anterior || vence);
    }
    audit_(email, feito ? 'venc.feito' : 'venc.desfeito', aba + ' · ' + str_(r[1]) + ' · ' + detalhe);
    return { ok: true };
  });
  comAgenda_([aba]);
  return r;
}
