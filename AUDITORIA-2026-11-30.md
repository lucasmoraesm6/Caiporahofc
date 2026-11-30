# CAIPORAH Overlays — auditoria e correções

## Alterações incluídas

- Catálogo consolidado preservado: 21 overlays únicos, 12 estilos e 12 paletas.
- Os 17 layouts QR e os 7 layouts de alerta LivePix foram mantidos.
- QR reconstruído como matriz QR Code com correção de erro H e zona silenciosa de quatro módulos. A matriz foi decodificada localmente para `https://livepix.gg/caiporah`.
- O padding CSS externo do QR foi zerado; a margem técnica de leitura faz parte da própria matriz, evitando espaço decorativo adicional entre QR e moldura.
- O identificador novo da Barra de Meta passou a ser `goalbar`. O alias antigo `goal` continua apontando para o widget oficial `lpgoal`; `followergoal`, `subgoal` e `donationgoal` apontam para a Barra de Meta nova.
- O diagnóstico do Estúdio agora exibe se o token OAuth devolveu `messages:read` e `payments:read`.
- A fila de eventos migrou do KV para um Durable Object SQLite. O KV `EVENTS` continua sendo usado para cache do token OAuth e marcação do webhook.
- Eventos de pagamento e mensagem com o mesmo comprovante/referência são combinados em um alerta, com espera curta de 2,5 segundos para permitir o enriquecimento com nome e mensagem.
- Recursos repetidos são ignorados; pagamentos sem mensagem também entram nas estatísticas. O histórico recente mantém até 1.000 alertas; os totais são persistidos separadamente.
- A validação antiga do CI (que exigia 50 overlays e o catálogo legado) foi substituída por testes para a arquitetura atual de 21 overlays.

## Testes executados localmente

- `node scripts/verify-project.mjs` — aprovado.
- `node scripts/render-matrix.mjs` — 2.297 combinações de layout, preset e estilo executadas sem exceção no harness DOM.
- `cd livepix-worker && npm test` — 4 testes aprovados usando SQLite simulado.
- `node --check` nos scripts JavaScript inline — aprovado.
- `wrangler.toml` — sintaxe TOML validada; binding KV preservado e migration SQLite v1 presente.
- QR — decodificado localmente por OpenCV para o endereço esperado.

## Limitações que ainda exigem ambiente real

- Não foi possível abrir a aplicação num navegador headless real neste ambiente; o Chromium não iniciou. O teste de 2.297 combinações usa um harness DOM, não substitui a conferência visual num navegador.
- Não foram usadas credenciais LivePix reais nem efetuado pagamento real. A resposta OAuth e os webhooks reais ainda precisam ser conferidos após o deploy.
- A documentação pública da LivePix mostra um exemplo de escopos `account:read wallet:read webhooks`, mas não enumera claramente os escopos individuais para mensagens e pagamentos. O Worker solicita `messages:read payments:read` e agora mostra os escopos efetivamente devolvidos pelo OAuth; se não forem concedidos, o Estúdio sinaliza a ausência.
- A migration `LivePixEventStore` precisa ser aplicada pelo deploy Wrangler. Não publique sem confirmar que o binding `EVENT_STORE` foi criado.

## Deploy

1. Manter os secrets `LIVEPIX_CLIENT_ID`, `LIVEPIX_CLIENT_SECRET` e `ADMIN_TOKEN` configurados.
2. Manter o binding KV `EVENTS` com o namespace já existente.
3. Publicar com Wrangler usando o `wrangler.toml` atualizado, que cria o Durable Object SQLite `LivePixEventStore` na migration `v1`.
4. Conferir `/api/config-check`, `/api/health` e `/api/webhook-check` antes de registrar webhook ou testar apoio.
5. Confirmar que o OAuth devolveu os escopos de mensagens e pagamentos. Não realizar apoio de teste até a conexão estar verde.
