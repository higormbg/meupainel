# Instalação

Uns 15 minutos, de preferência no computador. Tudo grátis.

## 1. Planilha

A planilha **Meu Painel** já está no seu Google Drive (pasta Meu Painel), com uma aba por pessoa, Comum e Auditoria. Copie o ID da URL:
`https://docs.google.com/spreadsheets/d/`**ESTE_TRECHO**`/edit`.

Pegue também o ID da planilha do **Minhas Despesas** e da **Meus Voos**, do mesmo jeito. O painel só lê essas duas; nunca grava nelas.

## 2. Apps Script (API)

1. Em <https://script.google.com>, **Novo projeto** e dê o nome `meupainel`.
2. Abra <https://higormbg.github.io/meupainel/instalar/codigo.txt>, copie tudo e cole no lugar do conteúdo de `Código.gs`. Salve.
3. Em **Configurações do projeto** (engrenagem), marque "Mostrar o arquivo de manifesto appsscript.json". Volte ao editor e troque o conteúdo do `appsscript.json` pelo de <https://higormbg.github.io/meupainel/instalar/manifesto.txt>. Salve.
4. Em **Configurações do projeto › Propriedades do script**, adicione:

| Propriedade | Valor |
|---|---|
| `SPREADSHEET_ID` | ID da planilha Meu Painel |
| `DONOS` | `seu-email@gmail.com=Nome1, email-dela@gmail.com=Nome2` (o nome depois do `=` é o nome da aba) |
| `DESPESAS_ID` | ID da planilha do Minhas Despesas |
| `VOOS_ID` | ID da planilha do Meus Voos |
| `BACKUP_ID` | Opcional: ID de uma planilha vazia sua, que recebe o backup semanal (guarda 8 semanas). Para copiar na hora, rode `backupAgora` |

5. No editor, escolha a função **`configurar`** e clique em **Executar**. Autorize (planilhas, enviar e-mail de alerta, serviços externos, gatilhos e agendas). O registro mostra quem tem acesso, se leu os outros dois apps e se criou as agendas.
6. Rode **`testarPainel`**: o registro mostra o que apareceria no seu painel hoje.
7. **Implantar › Nova implantação › App da Web**: executar como **Eu**, acesso **Qualquer pessoa**. Copie a URL que termina em `/exec`.

"Qualquer pessoa" só deixa a API receber chamadas. Quem não está em `DONOS` não vê nada, e a tentativa vira alerta por e-mail.

## 3. App

1. Em `web/js/config.js`: `MODE: 'live'` e `API_URL: '<URL /exec>'`.
2. Abra <https://higormbg.github.io/meupainel/> no Safari, entre com o Google e use **Compartilhar › Adicionar à Tela de Início**.
3. Abra pelo ícone e toque em **Mais › Ligar avisos**. No iPhone, o aviso só chega com o app aberto pela Tela de Início.

## 4. Agenda do Google

`configurar` cria uma agenda por pessoa na conta do dono (a aba dela mais a Comum) e compartilha com a pessoa, só para leitura; ela recebe um e-mail do Google para adicionar. É só de ida: o painel escreve, a agenda mostra. O script só enxerga as agendas que ele mesmo criou.

Para ver no iPhone: **Ajustes › Apps › Calendário › Contas**, ligue Calendários na conta Google. Se a agenda compartilhada não aparecer, marque-a em <https://calendar.google.com/calendar/syncselect>. Para desfazer, rode `desligarAgendas`.

Atualizando uma instalação antiga: cole o código e o manifesto novos, rode `configurar` e autorize **antes** de publicar a nova versão em **Implantar › Gerenciar implantações**.

## 5. Publicação automática da API (opcional)

Igual ao Minhas Despesas e ao Meus Voos: com os segredos `CLASPRC_JSON` (conteúdo do `.clasprc.json`) e `APPS_SCRIPT_ID` (Configurações do projeto › ID do script) em **Settings › Secrets and variables › Actions**, cada mudança em `api/` publica uma versão nova na mesma URL `/exec`.
