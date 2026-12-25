# Segurança

Mesmo modelo do Minhas Despesas e do Meus Voos: o repositório é público e nenhuma decisão de acesso acontece no app.

## O que pode ficar no repositório

- Google OAuth Client ID (público por natureza) e a URL `/exec` da API (inútil sem sessão válida).
- Código e a demonstração, com dados fictícios.

## O que nunca fica no repositório

- Vencimentos reais, e-mails autorizados, IDs das planilhas, `SESSION_SECRET` e chaves de push.

## API

- Login com ID token do Google validado no `tokeninfo` (audiência, emissor, validade, e-mail verificado e lista `DONOS`), depois sessão própria HMAC de 7 dias, revalidando a lista a cada chamada.
- Cada pessoa lê e grava só a própria aba e a Comum; o servidor confere em toda escrita. Das planilhas do Minhas Despesas e do Meus Voos, só leitura.
- Toda escrita valida os campos, usa `LockService` e vai para a aba Auditoria. Texto que começa com `=`, `+`, `-` ou `@` é gravado como texto, nunca como fórmula.
- Tabela FIPE: o servidor consulta fipe.parallelum.com.br (reserva: brasilapi.com.br) só com o código e o ano do veículo. Os veículos e a cidade ficam na planilha, nunca no repositório.
- Limite de requisições por usuário e por minuto (`CacheService`); requisições acima de 32 KB são recusadas.
- Alertas por e-mail (`Seguranca.gs`): conta fora de `DONOS` tentando entrar (na hora, no máximo 1 por hora por conta) e sessão adulterada 5 vezes em 10 minutos. Teto de 5 e-mails por dia. `revogarSessoes` no editor derruba todas as sessões.

## App

- CSP em meta tag: scripts só do próprio site e do login Google; sem estilo inline; conexões só com o Apps Script, o Google e o Open-Meteo (previsão do tempo; recebe só a coordenada da cidade). Um teste confere a CSP a cada publicação.
- O push chega sem conteúdo. O service worker pede o texto à API com a sessão do aparelho, então nada sobre os vencimentos passa pela Apple ou pelo Google.
- A sessão e a cópia local dos dados ficam no aparelho só enquanto a sessão vale; sair apaga as duas e desliga os avisos do aparelho.
- O app se recusa a abrir dentro de moldura de outro site.
