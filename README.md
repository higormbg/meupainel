# Meu Painel

O que precisa da sua atenção na semana, num lugar só. Mesmo esquema do Minhas Despesas e do Meus Voos: app web no GitHub Pages, API no Apps Script e planilha no Google Sheets, com login Google.

- **Painel:** vencimentos no prazo ou vencidos, com "Já fiz"; faturas e voos dos próximos 7 dias (lidos do Minhas Despesas e do Meus Voos).
- **Vencimentos:** documentos, casa, pets e garantias, cada um com data, repetição e quantos dias antes avisar. "Já fiz" pula a data para o próximo ciclo.
- **Fim de semana:** previsão de sábado e domingo, manhã e tarde (Open-Meteo), para saber se dá moto. Cidade na aba Tempo.
- **Garagem:** carro e moto com km, próxima revisão, gasto em 12 meses, valor na Tabela FIPE (conferida uma vez por mês) e o histórico de serviços. Registrar uma revisão atualiza a próxima data nos Vencimentos. Veículos na aba Veículos (código FIPE, ano, combustível e km entre revisões); histórico na aba Garagem.
- **Aviso:** um push por volta das 8h, só no dia em que um vencimento entra no prazo. Faturas e voos não geram push aqui, porque os outros apps já avisam.
- **Separação:** uma aba por pessoa e a aba Comum. Cada um vê a sua e a Comum.

## Estrutura

| Pasta | Conteúdo |
|---|---|
| `web/` | App (HTML, CSS e JS sem build), publicado no GitHub Pages |
| `api/` | Apps Script: login, vencimentos, leitura dos outros apps, aviso diário e push |
| `tools/testes/` | Testes com Apps Script simulado e dados fictícios (`node --test tools/testes/*.test.mjs`) |
| `docs/` | Instalação |

Nada de dado real fica no repositório: e-mails, IDs de planilha e segredos ficam nas propriedades do Apps Script. Veja `SECURITY.md`.
