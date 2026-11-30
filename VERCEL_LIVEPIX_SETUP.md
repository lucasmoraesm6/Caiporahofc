# LivePix + CAIPORAH Overlays

The GitHub Pages site is static. The LivePix webhook and private OAuth credentials must run on a server; never put OAuth client secrets or the Supabase service-role key in the overlay URL or browser code.

## Deploy the backend
1. Import this repository into Vercel. Vercel detects the `api/` serverless functions automatically.
2. In Supabase SQL Editor, run `supabase/livepix-goals.sql`.
3. In Vercel Project Settings → Environment Variables, add:
   - `LIVEPIX_CLIENT_ID`: the Client ID from your LivePix application.
   - `LIVEPIX_CLIENT_SECRET`: the Client Secret from that application.
   - `SUPABASE_URL`: your Supabase project URL.
   - `SUPABASE_SERVICE_ROLE_KEY`: your Supabase service-role key (server-side only; never expose it in the browser).
4. Redeploy the Vercel project.
5. In the LivePix application/account, register this webhook URL: `https://YOUR-VERCEL-DOMAIN/api/livepix-webhook`. Grant the OAuth scopes `account:read wallet:read webhooks`.
6. In the CAIPORAH editor, select **Meta LivePix · Permanente** and set **URL da API CAIPORAH** to `https://YOUR-VERCEL-DOMAIN/api/livepix-goal`. Keep the goal identifier as `default`.
7. The overlay polls the goal total every 10 seconds. The webhook only records a payment after fetching and verifying that payment from the LivePix API. Duplicate payment IDs are ignored by the database unique constraint.

## Notes
- This integration tracks confirmed BRL payments. It does not count messages, pending payments, subscriptions, or non-BRL transactions.
- The initial/manual value in the editor is only a visual fallback; the connected total comes from confirmed webhook payments.
- The API uses the official LivePix OAuth2, account, payment, and webhook endpoints documented at https://docs.livepix.gg/api.
- The current GitHub Pages URL alone cannot execute the private backend. The Vercel deployment and environment variables are required for live updates.
