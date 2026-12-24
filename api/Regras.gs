/**
 * Regras puras (sem serviços do Google), testadas em tools/testes/regras.test.mjs.
 * Datas sempre como texto AAAA-MM-DD no fuso de Brasília; a conta de dias usa UTC para não
 * sofrer com horário de verão.
 */

var JANELA_SEMANA = 7;           // Painel: faturas e voos dos próximos 7 dias
var AVISAR_PADRAO = 30;          // dias antes, quando a linha não diz
var TIPOS_VENC = ['Documento', 'Casa', 'Pet', 'Garantia', 'Saúde', 'Outro'];

/** "dd/mm/aaaa", "d/m/aaaa" ou "aaaa-mm-dd" para AAAA-MM-DD (vazio se não for data válida). */
function isoDeTexto_(v) {
  var s = str_(v).trim();
  var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  var y, mo, d;
  if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; } else {
    m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
    if (!m) return '';
    y = +m[3]; mo = +m[2]; d = +m[1];
  }
  var t = new Date(Date.UTC(y, mo - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) return '';
  return y + '-' + (mo < 10 ? '0' : '') + mo + '-' + (d < 10 ? '0' : '') + d;
}

function utcDe_(iso) { var p = iso.split('-').map(Number); return Date.UTC(p[0], p[1] - 1, p[2]); }

/** Dias de a até b (positivo se b é depois). */
function diasEntre_(a, b) { return Math.round((utcDe_(b) - utcDe_(a)) / 86400000); }

function somaDiasIso_(iso, n) {
  var t = new Date(utcDe_(iso) + n * 86400000);
  return t.toISOString().slice(0, 10);
}

/** Soma meses mantendo o dia (31/01 + 1 mês = 28 ou 29/02). */
function somaMesesIso_(iso, meses) {
  var p = iso.split('-').map(Number);
  var alvo = new Date(Date.UTC(p[0], p[1] - 1 + meses, 1));
  var ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  alvo.setUTCDate(Math.min(p[2], ultimo));
  return alvo.toISOString().slice(0, 10);
}

function inteiro_(v, padrao) {
  var n = Number(str_(v).replace(',', '.'));
  return isFinite(n) && str_(v).trim() !== '' ? Math.max(0, Math.round(n)) : padrao;
}

/**
 * Repetição: na planilha, um número (meses) ou "15 dias". Aqui, meses são positivos e dias são
 * negativos (-15), para caber num campo só.
 */
function repeticao_(v) {
  var m = /^(\d{1,3})\s*dias?$|^-(\d{1,3})$/i.exec(str_(v).trim());
  return m ? -Number(m[1] || m[2]) || 0 : inteiro_(v, 0);
}
function repeticaoParaCelula_(repete) { return repete < 0 ? -repete + ' dias' : repete; }

/** Próxima data depois do "Já fiz". Em meses conta do vencimento; em dias, de quando foi feito. */
function proximoCiclo_(vence, repete, hoje) {
  if (!repete) return vence;
  return repete < 0 ? somaDiasIso_(hoje, -repete) : somaMesesIso_(vence, repete);
}

/**
 * Linha da planilha → item. origem: 'painel' (abas daqui) ou 'despesas' (aba Lembretes do
 * Minhas Despesas, só leitura). Datas já em AAAA-MM-DD (quem lê converte).
 */
function itemDeLinha_(r, aba, origem) {
  var nome = origem === 'despesas' ? r['Lembrete'] : r['Item'];
  return {
    id: limpo_(r['ID'], 40), item: limpo_(nome, 120), tipo: limpo_(r['Tipo'], 30), aba: aba, origem: origem,
    vence: r.vence || '', repete: repeticao_(r['Repete (meses)']), avisar: inteiro_(r['Avisar (dias antes)'], AVISAR_PADRAO),
    obs: limpo_(origem === 'despesas' ? r['Como fazer'] : r['Observação'], 600),
    ativo: str_(r['Ativo']).trim().toLowerCase() !== 'não',
    feitoEm: r.feitoEm || '', feitoPor: str_(r['Feito por']).split('@')[0].slice(0, 40), anterior: r.anterior || '',
  };
}

/**
 * Situação de um item hoje:
 *  semdata · feito (não repete e já foi feito) · vencido · prazo (dentro do aviso) · depois.
 */
function situacao_(it, hoje) {
  if (!it.vence) return { estado: 'semdata', dias: null };
  var dias = diasEntre_(hoje, it.vence);
  if (!it.repete && it.feitoEm) return { estado: 'feito', dias: dias };
  if (dias < 0) return { estado: 'vencido', dias: dias };
  if (dias <= it.avisar) return { estado: 'prazo', dias: dias };
  return { estado: 'depois', dias: dias };
}

function precisaAtencao_(it) { return it.estado === 'vencido' || it.estado === 'prazo'; }

/** Ordem: vencidos (mais antigo primeiro), no prazo, depois, sem data; empate pelo nome. */
function ordenarItens_(xs) {
  var peso = { vencido: 0, prazo: 1, depois: 2, feito: 3, semdata: 4 };
  return xs.sort(function (a, b) {
    return (peso[a.estado] - peso[b.estado]) || ((a.dias === null ? 1e9 : a.dias) - (b.dias === null ? 1e9 : b.dias))
      || a.item.localeCompare(b.item, 'pt-BR');
  });
}

/**
 * Quem vê o quê. Cada pessoa vê a própria aba e a Comum. Dos lembretes do Minhas Despesas
 * (do casal), os de Tipo "Sistema" (manutenção dos apps) aparecem só para o dono do script.
 */
function visivel_(it, minhaAba, ehDono) {
  if (!it.ativo) return false;
  if (it.origem === 'despesas') return it.tipo !== 'Sistema' || ehDono;
  return it.aba === ABA_COMUM || it.aba === minhaAba;
}

function textoDias_(dias) {
  if (dias === 0) return 'vence hoje';
  if (dias === 1) return 'vence amanhã';
  if (dias > 1) return 'vence em ' + dias + ' dias';
  if (dias === -1) return 'venceu ontem';
  return 'venceu há ' + (-dias) + ' dias';
}

function chaveAviso_(it) { return [it.origem, it.aba, it.id, it.vence].join(':'); }

/**
 * Push das 8h: só o que ENTROU no prazo (ou venceu) desde a última checagem.
 * avisados: chaves já avisadas. Devolve os novos e as chaves de hoje (que viram os avisados).
 */
function novidades_(itens, avisados) {
  var ja = {};
  (avisados || []).forEach(function (k) { ja[k] = true; });
  var atuais = itens.filter(precisaAtencao_);
  return {
    novos: atuais.filter(function (it) { return !ja[chaveAviso_(it)]; }),
    chaves: atuais.map(chaveAviso_),
  };
}

function listaNomes_(nomes) {
  if (nomes.length <= 1) return nomes.join('');
  return nomes.slice(0, -1).join(', ') + ' e ' + nomes[nomes.length - 1];
}

function textoAviso_(novos) {
  if (!novos.length) return null;
  if (novos.length === 1) {
    var it = novos[0];
    return { titulo: it.estado === 'vencido' ? 'Venceu' : 'Vencimento chegando', corpo: it.item + ': ' + textoDias_(it.dias) + '.' };
  }
  var nomes = novos.slice(0, 4).map(function (x) { return x.item; });
  if (novos.length > 4) nomes.push('mais ' + (novos.length - 4));
  return { titulo: novos.length + ' vencimentos chegando', corpo: listaNomes_(nomes) + '.' };
}

/** Faturas (aba "Faturas OF" do Minhas Despesas) que vencem nos próximos 7 dias e não foram pagas. */
function faturasDaSemana_(faturas, hoje) {
  var fim = somaDiasIso_(hoje, JANELA_SEMANA);
  return faturas.filter(function (f) {
    return f.vence && f.vence >= hoje && f.vence <= fim && f.total > 0 && (f.pago || 0) < f.total - 0.009;
  }).map(function (f) {
    return { cartao: f.cartao, vence: f.vence, dias: diasEntre_(hoje, f.vence), valor: Math.round((f.total - (f.pago || 0)) * 100) / 100 };
  }).sort(function (a, b) { return a.vence < b.vence ? -1 : a.vence > b.vence ? 1 : a.cartao.localeCompare(b.cartao); });
}

/** Minúsculas e sem acento: o nome pode estar escrito diferente no Meus Voos. */
function semAcento_(v) { return str_(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }

/** Voos (aba Voos do Meus Voos) dos próximos 7 dias em que a pessoa está ("quem" vazio = todos). */
function voosDaSemana_(voos, hoje, nome) {
  var fim = somaDiasIso_(hoje, JANELA_SEMANA);
  var alvo = semAcento_(nome);
  return voos.filter(function (v) {
    if (!v.data || v.data < hoje || v.data > fim) return false;
    var quem = semAcento_(v.quem);
    return !quem || !alvo || quem.split(',').map(function (q) { return q.trim(); }).indexOf(alvo) >= 0;
  }).map(function (v) {
    return { id: v.id, voo: v.voo, data: v.data, partida: v.partida, origem: v.origem, destino: v.destino, status: v.status, dias: diasEntre_(hoje, v.data) };
  }).sort(function (a, b) { return (a.data + a.partida) < (b.data + b.partida) ? -1 : 1; });
}

/** Validação do que vem do app ao salvar um vencimento. */
function validarEntrada_(e, abasPermitidas) {
  e = e || {};
  var item = limpo_(e.item, 120);
  if (!item) throw apiError_('INVALID', 'Dê um nome ao vencimento.');
  var aba = str_(e.aba);
  if (abasPermitidas.indexOf(aba) < 0) throw apiError_('FORBIDDEN', 'Você não pode gravar nessa aba.');
  var vence = e.vence ? isoDeTexto_(e.vence) : '';
  if (e.vence && !vence) throw apiError_('INVALID', 'Data inválida.');
  var tipo = TIPOS_VENC.indexOf(str_(e.tipo)) >= 0 ? str_(e.tipo) : 'Outro';
  var repete = repeticao_(e.repete), avisar = inteiro_(e.avisar, AVISAR_PADRAO);
  if (repete > 240 || repete < -365) throw apiError_('INVALID', 'Repetição longa demais (máximo 20 anos).');
  if (avisar > 365) throw apiError_('INVALID', 'Aviso com antecedência demais (máximo 1 ano).');
  var id = str_(e.id);
  if (id && !/^[A-Za-z0-9_-]{1,40}$/.test(id)) throw apiError_('INVALID', 'Item inválido.');
  return { id: id, item: item, aba: aba, tipo: tipo, vence: vence, repete: repete, avisar: avisar, obs: limpo_(e.obs, 600) };
}
