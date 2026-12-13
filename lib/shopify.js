// Server-only Shopify Admin API helper.
// Auth, either:
//   SHOPIFY_CLIENT_ID + SHOPIFY_CLIENT_SECRET (Dev Dashboard app, client credentials grant), or
//   SHOPIFY_ADMIN_TOKEN (older admin-created custom app token).
// SHOPIFY_SHOP is the store subdomain, e.g. "lazybut".

const API_VERSION = '2026-01';
let cached = null; // { token, expiresAt }

function shop() {
    return (process.env.SHOPIFY_SHOP || 'lazybut').replace('.myshopify.com', '');
}

export function shopifyConfigured() {
    return Boolean(
        process.env.SHOPIFY_ADMIN_TOKEN || (process.env.SHOPIFY_CLIENT_ID && process.env.SHOPIFY_CLIENT_SECRET),
    );
}

async function accessToken() {
    if (process.env.SHOPIFY_ADMIN_TOKEN) return process.env.SHOPIFY_ADMIN_TOKEN;
    if (cached && cached.expiresAt > Date.now() + 60_000) return cached.token;

    const res = await fetch(`https://${shop()}.myshopify.com/admin/oauth/access_token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
            grant_type: 'client_credentials',
            client_id: process.env.SHOPIFY_CLIENT_ID,
            client_secret: process.env.SHOPIFY_CLIENT_SECRET,
        }),
        cache: 'no-store',
    });
    if (!res.ok) throw new Error(`Shopify token request failed (${res.status})`);
    const data = await res.json();
    cached = { token: data.access_token, expiresAt: Date.now() + (data.expires_in || 3600) * 1000 };
    return cached.token;
}

export async function shopifyGraphQL(query, variables = {}) {
    const res = await fetch(`https://${shop()}.myshopify.com/admin/api/${API_VERSION}/graphql.json`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': await accessToken() },
        body: JSON.stringify({ query, variables }),
        cache: 'no-store',
    });
    const data = await res.json();
    if (!res.ok || data.errors) {
        throw new Error(data.errors?.[0]?.message || `Shopify request failed (${res.status})`);
    }
    return data.data;
}

export function adminOrderUrl(legacyId) {
    return `https://admin.shopify.com/store/${shop()}/orders/${legacyId}`;
}
