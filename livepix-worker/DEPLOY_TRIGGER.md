Deployment trigger for the CAIPORAH LivePix Worker GitHub Actions workflow.

A versão auditada mantém o KV EVENTS para cache OAuth e registro do webhook, e usa o Durable Object SQLite LivePixEventStore para a fila transacional e estatísticas consistentes.

O deploy precisa aplicar a migration v1 declarada em wrangler.toml (new_sqlite_classes = ["LivePixEventStore"]). Não remova o binding EVENTS nem os secrets LIVEPIX_CLIENT_ID e LIVEPIX_CLIENT_SECRET. LIVEPIX_SCOPE é opcional e permite substituir o escopo OAuth solicitado. ADMIN_TOKEN é necessário apenas para /api/test e /api/stats/reset.

Atualizado em 2026-11-30: deduplicação por recurso e comprovante/referência, agregação pagamento+mensagem, fila SQLite com atraso curto para enriquecimento, estatísticas por transação, QR com matriz QR Code real (H) e verificação automatizada.

Deployment trigger: source package synchronized and locally/CI validated on 2026-11-30.
