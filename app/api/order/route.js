import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/verify-token';
import { adminOrderUrl, shopifyConfigured, shopifyGraphQL } from '@/lib/shopify';

// GET /api/order?number=4821 -> the Shopify order #BUT4821 with product
// images, plus the same customer's other orders (newest first).

const ORDER_FIELDS = `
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
    nodes {
      title
      variantTitle
      quantity
      originalTotalSet { shopMoney { amount } }
      image { url(transform: { maxWidth: 192, maxHeight: 192 }) }
    }
  }
`;

const ORDER_QUERY = `query Order($q: String!) { orders(first: 1, query: $q) { nodes { ${ORDER_FIELDS} } } }`;

// Asked separately: reading the customer needs the read_customers scope. If
// the app lacks it, the order still loads and past orders are just missing.
const CUSTOMER_QUERY = `query Customer($q: String!) { orders(first: 1, query: $q) { nodes { customer { id } } } }`;
const PAST_QUERY = `query Past($q: String!) {
  orders(first: 11, query: $q, sortKey: CREATED_AT, reverse: true) { nodes { ${ORDER_FIELDS} } }
}`;

function shape(o) {
    const a = o.shippingAddress;
    return {
        name: o.name,
        number: o.name.replace(/\D/g, ''),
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
            image: li.image?.url || null,
        })),
    };
}

async function pastOrders(q, currentName) {
    try {
        const c = await shopifyGraphQL(CUSTOMER_QUERY, { q });
        const id = c.orders.nodes[0]?.customer?.id?.split('/').pop();
        if (!id) return [];
        const data = await shopifyGraphQL(PAST_QUERY, { q: `customer_id:${id}` });
        return data.orders.nodes.filter((o) => o.name !== currentName).slice(0, 10).map(shape);
    } catch (err) {
        console.warn('Past orders unavailable:', err.message);
        return null;
    }
}

export async function GET(request) {
    const { error } = await requireUser(request);
    if (error) return error;
    if (!shopifyConfigured()) return NextResponse.json({ error: 'not_configured' }, { status: 503 });

    const number = new URL(request.url).searchParams.get('number') || '';
    if (!/^\d{1,10}$/.test(number)) return NextResponse.json({ error: 'Bad order number' }, { status: 400 });

    try {
        const q = `name:#BUT${number}`;
        const data = await shopifyGraphQL(ORDER_QUERY, { q });
        const o = data.orders.nodes[0];
        if (!o) return NextResponse.json({ error: 'not_found' }, { status: 404 });
        return NextResponse.json({ ...shape(o), past: await pastOrders(q, o.name) });
    } catch (err) {
        console.error('Shopify order lookup failed:', err);
        return NextResponse.json({ error: 'Shopify lookup failed' }, { status: 502 });
    }
}
