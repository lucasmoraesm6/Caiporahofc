const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type,Authorization",
  "Cache-Control": "no-store"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" } });
}

async function accessToken(env) {
  const cached = await env.EVENTS.get("oauth:token", "json");
  if (cached?.access_token && cached.expires_at > Date.now() + 60000) return cached.access_token;
  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: env.LIVEPIX_CLIENT_ID,
    client_secret: env.LIVEPIX_CLIENT_SECRET,
    scope: "account:read wallet:read webhooks"
  });
  const response = await fetch("https://oauth.livepix.gg/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.access_token) {
    const detail = JSON.stringify(result).slice(0, 500);
    throw new Error("ETAPA=oauth; HTTP " + response.status + "; resposta=" + detail);
  }
  await env.EVENTS.put("oauth:token", JSON.stringify({
    access_token: result.access_token,
    expires_at: Date.now() + Math.max(60, Number(result.expires_in || 3600)) * 1000
  }), { expirationTtl: Math.max(60, Number(result.expires_in || 3600) - 60) });
  return result.access_token;
}

async function livepix(path, token, init = {}) {
  const response = await fetch("https://api.livepix.gg" + path, {
    ...init,
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json", ...(init.headers || {}) }
  });
  if (response.status === 204) return {};
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = JSON.stringify(data).slice(0, 500);
    const retryAfter = response.headers.get("Retry-After");
    throw new Error("ETAPA=" + path + "; HTTP " + response.status + "; Retry-After=" + (retryAfter || "não informado") + "; resposta=" + detail);
  }
  return data;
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
        eventsHasGet: typeof env?.EVENTS?.get === "function",
        eventsHasPut: typeof env?.EVENTS?.put === "function"
      });
    }

    if (!env.LIVEPIX_CLIENT_ID || !env.LIVEPIX_CLIENT_SECRET || !env.EVENTS) {
      return json({ ok: false, error: "Configuração incompleta: secrets e binding EVENTS são obrigatórios." }, 503);
    }

    if (url.pathname === "/api/health" && request.method === "GET") {
      try {
        const token = await accessToken(env);
        const account = await livepix("/v2/account", token);
        return json({ ok: true, connected: true, stage: "account", account: account.data || null,
          note: "OAuth e consulta da conta funcionaram. Webhook será verificado separadamente." });
      } catch (error) {
        return json({ ok: false, error: error.message }, 502);
      }
    }

    if (url.pathname === "/api/webhook-check" && request.method === "GET") {
      try {
        const token = await accessToken(env);
        const existing = await livepix("/v2/webhooks?limit=100", token);
        const webhookUrl = new URL("/webhook/livepix", url.origin).toString();
        const hooks = Array.isArray(existing.data) ? existing.data : [];
        return json({ ok: true, stage: "webhooks-read", registered: hooks.some(h => h.url === webhookUrl),
          webhook: webhookUrl, total: hooks.length });
      } catch (error) {
        return json({ ok: false, error: error.message }, 502);
      }
    }

    // Register with a single POST: LivePix rate-limits GET and POST calls on this endpoint.
    // A KV marker prevents accidental duplicate POSTs after a successful registration.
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

    if (url.pathname === "/webhook/livepix" && request.method === "POST") {
      try {
        const event = await request.json();
        const resource = event?.resource || {};
        if (event?.event !== "new" || !resource.id || !["message", "payment"].includes(resource.type)) {
          return json({ received: true, ignored: true });
        }
        const token = await accessToken(env);
        const detail = await livepix("/v2/" + (resource.type === "message" ? "messages/" : "payments/") + encodeURIComponent(resource.id), token);
        const record = {
          id: resource.id,
          type: resource.type,
          receivedAt: new Date().toISOString(),
          data: detail.data || detail
        };
        const key = "event:" + Date.now() + ":" + resource.id;
        await env.EVENTS.put(key, JSON.stringify(record), { expirationTtl: 60 * 60 * 24 * 7 });
        await env.EVENTS.put("latest:" + resource.type, JSON.stringify(record), { expirationTtl: 60 * 60 * 24 * 7 });
        return json({ received: true });
      } catch (error) {
        // A non-200 response makes LivePix retry the webhook.
        return json({ received: false, error: error.message }, 500);
      }
    }

    if (url.pathname === "/api/events" && request.method === "GET") {
      try {
        const [message, payment] = await Promise.all([
          env.EVENTS.get("latest:message", "json"),
          env.EVENTS.get("latest:payment", "json")
        ]);
        return json({ ok: true, message, payment });
      } catch (error) {
        return json({ ok: false, error: error.message }, 500);
      }
    }

    return json({ ok: false, error: "Rota não encontrada." }, 404);
  }
};
