import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/verify-token';
import { adminOrderUrl, shopifyConfigured, shopifyGraphQL } from '@/lib/shopify';

// GET /api/order?number=4821 -> the Shopify order #BUT4821, trimmed to what
// the order panel shows.

const QUERY = `query Order($q: String!) {
  orders(first: 1, query: $q) {
    nodes {
      legacyResourceId
      name
      createdAt
      cancelledAt
      displayFinancialStatus
      displayFulfillmentStatus
      paymentGatewayNames
      totalPriceSet { shopMoney { amount } }
      shippingAddress { address1 address2 city province }
      lineItems(first: 50) {
        nodes { title variantTitle quantity originalTotalSet { shopMoney { amount } } }
      }
    }
  }
}`;

export async function GET(request) {
    const { error } = await requireUser(request);
    if (error) return error;
    if (!shopifyConfigured()) return NextResponse.json({ error: 'not_configured' }, { status: 503 });

    const number = new URL(request.url).searchParams.get('number') || '';
    if (!/^\d{1,10}$/.test(number)) return NextResponse.json({ error: 'Bad order number' }, { status: 400 });

    try {
        const data = await shopifyGraphQL(QUERY, { q: `name:#BUT${number}` });
        const o = data.orders.nodes[0];
        if (!o) return NextResponse.json({ error: 'not_found' }, { status: 404 });

        const a = o.shippingAddress;
        return NextResponse.json({
            name: o.name,
            url: adminOrderUrl(o.legacyResourceId),
            createdAt: o.createdAt,
            cancelled: Boolean(o.cancelledAt),
            financialStatus: o.displayFinancialStatus,
            fulfillmentStatus: o.displayFulfillmentStatus,
            gateway: o.paymentGatewayNames?.[0] || null,
            total: Number(o.totalPriceSet?.shopMoney?.amount || 0),
            address: a ? [a.address1, a.address2, a.city, a.province].filter(Boolean).join(', ') : null,
            items: o.lineItems.nodes.map((li) => ({
                name: [li.title, li.variantTitle].filter((x) => x && x !== 'Default Title').join(' · '),
                quantity: li.quantity,
                price: Number(li.originalTotalSet?.shopMoney?.amount || 0),
            })),
        });
    } catch (err) {
        console.error('Shopify order lookup failed:', err);
        return NextResponse.json({ error: 'Shopify lookup failed' }, { status: 502 });
    }
}
