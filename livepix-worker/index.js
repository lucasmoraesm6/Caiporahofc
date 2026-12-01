const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type,Authorization",
  "Cache-Control": "no-store"
};

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" }
});
const text = (value, fallback = "") => String(value ?? fallback).trim();
const asCents = value => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
};

async function accessToken(env) {
  const cached = await env.EVENTS.get("oauth:token", "json");
  if (cached?.access_token && cached.expires_at > Date.now() + 60_000) return cached.access_token;

  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: env.LIVEPIX_CLIENT_ID,
    client_secret: env.LIVEPIX_CLIENT_SECRET,
    // LIVEPIX_SCOPE permits an account-specific override without editing source.
    scope: env.LIVEPIX_SCOPE || "account:read wallet:read messages:read payments:read webhooks"
  });
  const response = await fetch("https://oauth.livepix.gg/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.access_token) {
    throw new Error(`ETAPA=oauth; HTTP ${response.status}; resposta=${JSON.stringify(result).slice(0, 500)}`);
  }

  const expiresIn = Math.max(60, Number(result.expires_in || 3600));
  await env.EVENTS.put("oauth:token", JSON.stringify({
    access_token: result.access_token,
    scope: result.scope || null,
    expires_at: Date.now() + expiresIn * 1000
  }), { expirationTtl: Math.max(60, expiresIn - 60) });
  return result.access_token;
}

async function livepix(path, token, init = {}) {
  const response = await fetch("https://api.livepix.gg" + path, {
    ...init,
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
      ...(init.headers || {})
    }
  });
  if (response.status === 204) return {};
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const retryAfter = response.headers.get("Retry-After") || response.headers.get("X-RateLimit-Reset");
    throw new Error(`ETAPA=${path}; HTTP ${response.status}; Retry-After=${retryAfter || "não informado"}; resposta=${JSON.stringify(data).slice(0, 500)}`);
  }
  return data;
}

function normalize(resource, detail) {
  const d = detail?.data || detail || {};
  const proof = text(d.proof || resource.proof);
  const reference = text(d.reference || resource.reference);
  const id = text(d.id || resource.id);
  const type = text(resource.type);
  const created = Date.parse(d.createdAt || d.created_at || "");
  const receivedAt = new Date().toISOString();
  return {
    // Proof is the strongest cross-resource key: LivePix exposes it on both
    // payment and message details for the same Pix transaction.
    transactionKey: proof || reference || `${type}:${id}`,
    id,
    type,
    ts: Date.now(),
    receivedAt,
    createdAt: Number.isFinite(created) ? new Date(created).toISOString() : receivedAt,
    name: text(d.username || d.displayName || d.name, "Apoiador") || "Apoiador",
    message: text(d.message),
    amount: asCents(d.amount ?? d.value),
    currency: text(d.currency, "BRL") || "BRL",
    flagged: Boolean(d.flagged),
    proof,
    reference
  };
}

function eventStore(env) {
  const id = env.EVENT_STORE.idFromName("caiporah-livepix-global-v1");
  return env.EVENT_STORE.get(id);
}

async function storeRequest(env, path, method = "GET", body) {
  const stub = eventStore(env);
  return stub.fetch("https://event-store" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
}

function authorized(request, env) {
  return Boolean(env.ADMIN_TOKEN) && request.headers.get("Authorization") === "Bearer " + env.ADMIN_TOKEN;
}

export class LivePixEventStore {
  constructor(ctx) {
    this.ctx = ctx;
    this.sql = ctx.storage.sql;
    this.ready = ctx.blockConcurrencyWhile(async () => {
      this.sql.exec(`CREATE TABLE IF NOT EXISTS seen_resources (
        resource_key TEXT PRIMARY KEY,
        seen_at INTEGER NOT NULL
      )`);
      this.sql.exec(`CREATE TABLE IF NOT EXISTS support_transactions (
        transaction_key TEXT PRIMARY KEY,
        payload TEXT NOT NULL,
        due_at INTEGER NOT NULL,
        published INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL
      )`);
      this.sql.exec(`CREATE TABLE IF NOT EXISTS event_log (
        seq INTEGER PRIMARY KEY AUTOINCREMENT,
        transaction_key TEXT NOT NULL UNIQUE,
        ts INTEGER NOT NULL,
        payload TEXT NOT NULL
      )`);
      this.sql.exec("CREATE INDEX IF NOT EXISTS event_log_ts_idx ON event_log(ts)");
      this.sql.exec(`CREATE TABLE IF NOT EXISTS support_stats (
        id INTEGER PRIMARY KEY CHECK(id = 1),
        total INTEGER NOT NULL,
        count INTEGER NOT NULL,
        top TEXT,
        last TEXT,
        since TEXT NOT NULL
      )`);
      this.sql.exec("INSERT OR IGNORE INTO support_stats(id,total,count,top,last,since) VALUES(1,0,0,NULL,NULL,?)", new Date().toISOString());
    });
  }

  async fetch(request) {
    await this.ready;
    const url = new URL(request.url);
    if (request.method === "POST" && url.pathname === "/ingest") {
      const record = await request.json();
      return this.ingest(record);
    }
    if (request.method === "GET" && url.pathname === "/events") return this.events(url);
    if (request.method === "GET" && url.pathname === "/stats") return this.stats();
    if (request.method === "POST" && url.pathname === "/stats/reset") return this.resetStats();
    return json({ ok: false, error: "Rota interna não encontrada." }, 404);
  }

  async ingest(record) {
    const now = Date.now();
    const type = text(record?.type);
    const id = text(record?.id);
    if (!id || !["message", "payment"].includes(type)) return json({ ok: false, error: "Evento inválido." }, 400);

    const resourceKey = `${type}:${id}`;
    const seen = this.sql.exec("SELECT resource_key FROM seen_resources WHERE resource_key = ?", resourceKey).toArray();
    if (seen.length) return json({ ok: true, duplicate: true });

    const transactionKey = text(record.transactionKey, resourceKey) || resourceKey;
    const currentRows = this.sql.exec(
      "SELECT payload, due_at, published FROM support_transactions WHERE transaction_key = ?",
      transactionKey
    ).toArray();
    const current = currentRows[0] ? JSON.parse(currentRows[0].payload) : null;

    // Prefer message details (username/message/flagged) over the payment-only
    // representation, regardless of webhook arrival order.
    const merged = current
      ? (type === "message" ? { ...current, ...record } : { ...record, ...current })
      : { ...record };
    merged.transactionKey = transactionKey;
    merged.type = (type === "message" || current?.type === "message") ? "message" : "payment";
    merged.id = transactionKey;
    merged.name = text(merged.name, "Apoiador") || "Apoiador";
    merged.message = text(merged.message);
    merged.amount = asCents(merged.amount);
    merged.flagged = Boolean(merged.flagged);
    merged.ts = current?.ts || now;
    merged.receivedAt = current?.receivedAt || new Date(now).toISOString();

    this.sql.exec("INSERT INTO seen_resources(resource_key,seen_at) VALUES(?,?)", resourceKey, now);
    const dueAt = currentRows[0]?.published ? now : now + 2500;
    this.sql.exec(`
      INSERT INTO support_transactions(transaction_key,payload,due_at,published,updated_at)
      VALUES(?,?,?,0,?)
      ON CONFLICT(transaction_key) DO UPDATE SET
        payload=excluded.payload,
        due_at=CASE WHEN support_transactions.published=1 THEN support_transactions.due_at ELSE excluded.due_at END,
        updated_at=excluded.updated_at
    `, transactionKey, JSON.stringify(merged), dueAt, now);

    if (currentRows[0]?.published) {
      this.sql.exec("UPDATE event_log SET payload=?, ts=? WHERE transaction_key=?", JSON.stringify(merged), now, transactionKey);
    }

    // Test events share the real alert queue but never affect donation totals/counts.
    if (!merged.test) {
      if (!current) this.applyStats(merged, true);
      else if (type === "message" || merged.amount > current.amount) {
        this.applyStats({ ...merged, amount: Math.max(0, merged.amount - current.amount) }, false, merged);
      }
    }

    await this.scheduleNextAlarm();
    return json({ ok: true, duplicate: false, merged: Boolean(current), transactionKey });
  }

  applyStats(record, newTransaction, fullRecord = record) {
    const rows = this.sql.exec("SELECT total,count,top,last,since FROM support_stats WHERE id=1").toArray();
    const stats = rows[0] || { total: 0, count: 0, top: null, last: null, since: new Date().toISOString() };
    const top = stats.top ? JSON.parse(stats.top) : null;
    const last = stats.last ? JSON.parse(stats.last) : null;
    const amountDelta = asCents(record.amount);
    const entry = {
      id: text(fullRecord.transactionKey),
      name: text(fullRecord.name, "Apoiador") || "Apoiador",
      amount: asCents(fullRecord.amount),
      at: fullRecord.receivedAt || new Date().toISOString()
    };
    let nextTop = top;
    let nextLast = last;
    if (!top || top.id === entry.id || entry.amount > top.amount) nextTop = entry;
    if (newTransaction || !last || last.id === entry.id || Date.parse(entry.at) >= Date.parse(last.at)) nextLast = entry;
    this.sql.exec(`UPDATE support_stats SET total=?, count=?, top=?, last=? WHERE id=1`,
      Number(stats.total) + amountDelta,
      Number(stats.count) + (newTransaction ? 1 : 0),
      nextTop ? JSON.stringify(nextTop) : null,
      nextLast ? JSON.stringify(nextLast) : null
    );
  }

  scheduleNextAlarm() {
    const rows = this.sql.exec("SELECT MIN(due_at) AS due_at FROM support_transactions WHERE published=0").toArray();
    const dueAt = rows[0]?.due_at;
    if (dueAt != null) return this.ctx.storage.setAlarm(Number(dueAt));
    return this.ctx.storage.deleteAlarm?.();
  }

  async alarm() {
    await this.ready;
    const now = Date.now();
    const pending = this.sql.exec(
      "SELECT transaction_key,payload FROM support_transactions WHERE published=0 AND due_at<=? ORDER BY due_at ASC",
      now
    ).toArray();
    for (const row of pending) {
      const payload = JSON.parse(row.payload);
      payload.ts = now;
      payload.receivedAt = new Date(now).toISOString();
      this.sql.exec("INSERT OR IGNORE INTO event_log(transaction_key,ts,payload) VALUES(?,?,?)",
        row.transaction_key, now, JSON.stringify(payload));
      this.sql.exec("UPDATE support_transactions SET payload=?,published=1 WHERE transaction_key=?",
        JSON.stringify(payload), row.transaction_key);
    }
    // Keep a bounded history for browser overlays while retaining lifetime stats.
    this.sql.exec("DELETE FROM event_log WHERE seq NOT IN (SELECT seq FROM event_log ORDER BY seq DESC LIMIT 1000)");
    await this.scheduleNextAlarm();
  }

  events(url) {
    const raw = url.searchParams.get("since");
    const now = Date.now();
    const since = raw === "now" ? now : Number(raw);
    const rows = raw === null || !Number.isFinite(since) ? [] : this.sql.exec(
      "SELECT payload FROM event_log WHERE ts>? ORDER BY seq ASC LIMIT 1000", since
    ).toArray();
    const events = rows.map(row => JSON.parse(row.payload));
    const allLatest = this.sql.exec("SELECT payload FROM event_log ORDER BY seq DESC LIMIT 1000").toArray();
    const latest = allLatest.map(row => JSON.parse(row.payload));
    return json({
      ok: true,
      now,
      events,
      message: latest.find(item => item.type === "message") || null,
      payment: latest.find(item => item.type === "payment") || null
    });
  }

  stats() {
    const row = this.sql.exec("SELECT total,count,top,last,since FROM support_stats WHERE id=1").toArray()[0];
    return json({ ok: true, stats: row ? {
      total: Number(row.total), count: Number(row.count),
      top: row.top ? JSON.parse(row.top) : null,
      last: row.last ? JSON.parse(row.last) : null,
      since: row.since
    } : { total: 0, count: 0, top: null, last: null, since: new Date().toISOString() } });
  }

  resetStats() {
    this.sql.exec("UPDATE support_stats SET total=0,count=0,top=NULL,last=NULL,since=? WHERE id=1", new Date().toISOString());
    return json({ ok: true });
  }
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    const url = new URL(request.url);

    if (url.pathname === "/api/config-check" && request.method === "GET") {
      return json({
        ok: true,
        hasClientId: Boolean(env?.LIVEPIX_CLIENT_ID),
        hasClientSecret: Boolean(env?.LIVEPIX_CLIENT_SECRET),
        hasEventsBinding: Boolean(env?.EVENTS),
        hasEventStoreBinding: Boolean(env?.EVENT_STORE),
        hasAdminToken: Boolean(env?.ADMIN_TOKEN)
      });
    }

    if (url.pathname === "/webhook/livepix" && request.method === "POST") {
      try {
        if (!env.LIVEPIX_CLIENT_ID || !env.LIVEPIX_CLIENT_SECRET || !env.EVENTS || !env.EVENT_STORE) {
          return json({ received: false, error: "Worker sem secrets ou bindings necessários." }, 503);
        }
        const event = await request.json();
        const resource = event?.resource || {};
        if (event?.event !== "new" || !resource.id || !["message", "payment"].includes(resource.type)) {
          return json({ received: true, ignored: true });
        }
        const token = await accessToken(env);
        const endpoint = resource.type === "message" ? "messages" : "payments";
        const detail = await livepix(`/v2/${endpoint}/${encodeURIComponent(resource.id)}`, token);
        const record = normalize(resource, detail);
        const response = await storeRequest(env, "/ingest", "POST", record);
        if (!response.ok) throw new Error("ETAPA=event-store; " + (await response.text()).slice(0, 400));
        return json({ received: true, ...(await response.json()) });
      } catch (error) {
        // LivePix retries failed deliveries. Do not acknowledge before durable persistence.
        return json({ received: false, error: error.message }, 500);
      }
    }

    if (!env.LIVEPIX_CLIENT_ID || !env.LIVEPIX_CLIENT_SECRET || !env.EVENTS || !env.EVENT_STORE) {
      return json({ ok: false, error: "Configuração incompleta: secrets LIVEPIX_CLIENT_ID/LIVEPIX_CLIENT_SECRET, KV EVENTS e Durable Object EVENT_STORE são obrigatórios." }, 503);
    }

    if (url.pathname === "/api/health" && request.method === "GET") {
      try {
        const token = await accessToken(env);
        const account = await livepix("/v2/account", token);
        const cached = await env.EVENTS.get("oauth:token", "json");
        const grantedScopes = text(cached?.scope);
        const scopeSet = new Set(grantedScopes.split(/\s+/).filter(Boolean));
        const scopeCheck = {
          messagesRead: scopeSet.has("messages:read"),
          paymentsRead: scopeSet.has("payments:read"),
          webhooks: scopeSet.has("webhooks")
        };
        return json({ ok: true, connected: true, stage: "account", account: account.data || null,
          grantedScopes: grantedScopes || null, scopeCheck,
          note: "OAuth e consulta da conta funcionaram. A leitura de mensagens e pagamentos depende dos escopos efetivamente concedidos." });
      } catch (error) {
        return json({ ok: false, error: error.message }, 502);
      }
    }

    if (url.pathname === "/api/webhook-check" && request.method === "GET") {
      // Do not call GET /v2/webhooks here: LivePix rate-limits this endpoint
      // and a health check must never consume webhook-management quota.
      // The KV marker only confirms registration performed by this Worker;
      // delivery itself must be verified in the LivePix dashboard.
      const webhookUrl = new URL("/webhook/livepix", url.origin).toString();
      const markerKey = "webhook:registered:" + webhookUrl;
      try {
        const saved = await env.EVENTS.get(markerKey, "json");
        return json({
          ok: true,
          stage: saved?.registered ? "registration-recorded" : "manual-confirmation",
          registered: saved?.registered === true ? true : null,
          deliveryVerified: false,
          webhook: webhookUrl,
          webhookId: saved?.webhookId || null,
          note: saved?.registered
            ? "Registro salvo pelo Worker. A entrega dos eventos deve ser conferida no histórico do painel LivePix."
            : "Este diagnóstico não consulta nem cria webhooks. Confira o registro e as entregas no painel LivePix."
        });
      } catch (error) {
        return json({ ok: false, error: "Não foi possível consultar o marcador local do webhook: " + error.message }, 500);
      }
    }

    if (url.pathname === "/api/webhook-register" && request.method === "GET") {
      try {
        const webhookUrl = new URL("/webhook/livepix", url.origin).toString();
        const markerKey = "webhook:registered:" + webhookUrl;
        const saved = await env.EVENTS.get(markerKey, "json");
        if (saved?.registered) {
          return json({ ok: true, stage: "webhook-already-registered", registered: true, webhook: webhookUrl, webhookId: saved.webhookId || null });
        }
        const token = await accessToken(env);
        const created = await livepix("/v2/webhooks", token, {
          method: "POST",
          body: JSON.stringify({ url: webhookUrl })
        });
        const webhookId = created?.data?.id || null;
        await env.EVENTS.put(markerKey, JSON.stringify({ registered: true, webhookId, createdAt: new Date().toISOString() }));
        return json({ ok: true, stage: "webhook-registered", registered: true, webhook: webhookUrl, webhookId });
      } catch (error) {
        return json({ ok: false, error: error.message }, 502);
      }
    }

    if (url.pathname === "/api/events" && request.method === "GET") {
      try {
        const response = await storeRequest(env, "/events" + url.search, "GET");
        return new Response(response.body, { status: response.status, headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" } });
      } catch (error) {
        return json({ ok: false, error: error.message }, 500);
      }
    }

    if (url.pathname === "/api/stats" && request.method === "GET") {
      try {
        const response = await storeRequest(env, "/stats", "GET");
        return new Response(response.body, { status: response.status, headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" } });
      } catch (error) {
        return json({ ok: false, error: error.message }, 500);
      }
    }

    if (url.pathname === "/api/stats/reset" && request.method === "POST") {
      if (!authorized(request, env)) return json({ ok: false, error: "Não autorizado." }, 401);
      const response = await storeRequest(env, "/stats/reset", "POST", {});
      return new Response(response.body, { status: response.status, headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" } });
    }

    if (url.pathname === "/api/test" && request.method === "POST") {
      if (!authorized(request, env)) return json({ ok: false, error: "Não autorizado." }, 401);
      const body = await request.json().catch(() => ({}));
      const id = "teste-" + crypto.randomUUID();
      const record = normalize({ id, type: "message" }, {
        id,
        username: body.name || "Apoiador de teste",
        message: body.message || "Alerta de teste CAIPORAH!",
        amount: asCents(body.amount ?? 500),
        currency: "BRL",
        flagged: false
      });
      record.test = true;
      const response = await storeRequest(env, "/ingest", "POST", record);
      if (!response.ok) return json({ ok: false, error: await response.text() }, 502);
      return json({ ok: true, event: record, store: await response.json() });
    }

    return json({ ok: false, error: "Rota não encontrada." }, 404);
  }
};
