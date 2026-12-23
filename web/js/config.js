// Configuração pública do app.
// Tudo aqui é visível para qualquer pessoa: NUNCA coloque segredos, e-mails autorizados ou IDs
// de planilha neste arquivo. Veja SECURITY.md.

export const CONFIG = Object.freeze({
  APP_NAME: 'Meu Painel',
  // A cada publicação: suba VERSION aqui e em sw.js.
  VERSION: '0.2.1',
  RELEASE_DATE: '2026-12-23',
  // Data e hora da publicação (horário de Brasília). O deploy preenche sozinho.
  BUILD: '',
  // Número do ajuste: soma 1 a cada mudança publicada. O deploy preenche sozinho.
  AJUSTE: '',

  // 'demo' usa vencimentos fictícios (js/demo.js), sem login.
  // 'live' usa a API do Apps Script e exige API_URL.
  MODE: 'live',

  // Mesmo Client ID do Minhas Despesas e do Meus Voos: a origem (higormbg.github.io) é a mesma.
  GOOGLE_CLIENT_ID: '408089292111-hr51798btbhq1uh8p3h8s43smfoe5jnt.apps.googleusercontent.com',

  // URL /exec da implantação do Apps Script deste projeto. Preencher na instalação.
  API_URL: 'https://script.google.com/macros/s/AKfycbwITMQmKVbRn2vEuWhMydLa53HcTthe4xUF-VfYv1IDoXtH-H6A6r9w06AvqJLVPPN01g/exec',

  // Os outros apps (o painel leva até eles para o que é marcado lá).
  LINKS: {
    despesas: 'https://higormbg.github.io/minhasdespesas/',
    lembretes: 'https://higormbg.github.io/minhasdespesas/#/mais/lembretes',
    voos: 'https://higormbg.github.io/meusvoos/',
  },
});
