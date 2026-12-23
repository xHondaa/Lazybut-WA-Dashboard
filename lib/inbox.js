// Shared helpers for the inbox: avatars, badges, time labels, order fields
// and conversation status. Plain functions, no React.

// ---------- Avatars ----------

const AVATAR_COLORS = [
    { bg: '#FFE4E6', fg: '#9F1239' }, // rose
    { bg: '#E0F2FE', fg: '#075985' }, // sky
    { bg: '#CCFBF1', fg: '#115E59' }, // teal
    { bg: '#FFEDD5', fg: '#9A3412' }, // orange
    { bg: '#E0E7FF', fg: '#3730A3' }, // indigo
];

// Same name always gives the same color.
export function avatarColor(name = '') {
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
        hash = (hash * 31 + name.charCodeAt(i)) | 0;
    }
    return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export function initials(name = '') {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '';
    const first = parts[0][0] || '';
    const second = parts.length > 1 ? parts[parts.length - 1][0] : '';
    return (first + second).toUpperCase();
}

// ---------- Status badges ----------

export const STATUS = {
    waiting: { label: 'Waiting to confirm', bg: '#FEF3C7', fg: '#92400E' },
    confirmed: { label: 'Confirmed', bg: '#DCFCE7', fg: '#166534' },
    reconfirm_sent: { label: 'Reconfirm sent', bg: '#DBEAFE', fg: '#1E40AF' },
    address_received: { label: 'Address received', bg: '#EDE9FE', fg: '#5B21B6' },
    no_order: { label: 'No order yet', bg: '#E4E4E7', fg: '#3F3F46' },
    cancelled: { label: 'Order cancelled', bg: '#FEE2E2', fg: '#991B1B' },
};

export const PAYMENT = {
    cod: { label: 'Cash on delivery', bg: '#ECFCCB', fg: '#3F6212', icon: 'payments' },
    card: { label: 'Paid by card', bg: '#CCFBF1', fg: '#115E59', icon: 'credit_card' },
    instapay: { label: 'InstaPay', bg: '#F3E8FF', fg: '#6B21A8', icon: 'account_balance' },
};

// ---------- Time ----------

export function toMillis(ts) {
    if (!ts) return 0;
    if (typeof ts.toDate === 'function') return ts.toDate().getTime();
    if (typeof ts === 'number') return ts < 1e12 ? ts * 1000 : ts;
    const n = new Date(ts).getTime();
    return Number.isFinite(n) ? n : 0;
}

export function messageMillis(msg) {
    return toMillis(msg.created_at) || toMillis(msg.timestamp);
}

function sameDay(a, b) {
    return a.toDateString() === b.toDateString();
}

export function clockTime(ms) {
    return new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

// Inbox row time: "9:38 PM", "Yesterday", "Mon", "3 Nov".
export function listTime(ms) {
    if (!ms) return '';
    const d = new Date(ms);
    const now = new Date();
    if (sameDay(d, now)) return clockTime(ms);
    const y = new Date(now);
    y.setDate(now.getDate() - 1);
    if (sameDay(d, y)) return 'Yesterday';
    if (now - d < 6 * 24 * 3600 * 1000) return d.toLocaleDateString('en-US', { weekday: 'short' });
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

// Chat date chip: "Today", "Yesterday", "3 Nov 2026".
export function dayLabel(ms) {
    const d = new Date(ms);
    const now = new Date();
    if (sameDay(d, now)) return 'Today';
    const y = new Date(now);
    y.setDate(now.getDate() - 1);
    if (sameDay(d, y)) return 'Yesterday';
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

// ---------- Messages ----------

export function previewText(data) {
    if (data.text) return data.text;
    switch (data.message_type) {
        case 'button': return data.button_title || 'Button reply';
        case 'template': return templateTitle(data.template_name);
        case 'image': return 'Photo';
        case 'video': return 'Video';
        case 'audio':
        case 'voice': return 'Voice message';
        case 'document': return 'Document';
        case 'sticker': return 'Sticker';
        case 'location': return 'Location';
        case 'contacts': return 'Contact';
        default: return data.message_type ? `[${data.message_type}]` : '';
    }
}

const TEMPLATE_TITLES = {
    order_confirmation: 'Order confirmation',
    order_confirmation_ar: 'Order confirmation',
    order_reconfirm_en: 'Reconfirm template',
    missing_location: 'Ask for address template',
    order_returned_en: 'Order returned template',
    order_shipping_en: 'Order on its way',
    order_shipping_ar: 'Order on its way',
    order_cancellation_en: 'Cancel or edit question',
    order_cancellation_ar: 'Cancel or edit question',
};

export function templateTitle(name = '') {
    return TEMPLATE_TITLES[name.trim()] || 'Template';
}

// ---------- Order fields ----------
// The Firebase order shape is not documented, so each reader tries the
// common field names and falls back to the confirmation template variables.

function firstValue(...vals) {
    for (const v of vals) {
        if (v !== undefined && v !== null && v !== '') return v;
    }
    return null;
}

export function orderNumber(order) {
    if (!order) return null;
    const raw = firstValue(order.order_number, order.orderNumber, order.name_number);
    if (raw === null) return null;
    return String(raw).replace(/^#?BUT/i, '').replace(/^#/, '');
}

export function orderAddress(order, vars = {}) {
    if (!order) return vars.address || null;
    const a = firstValue(order.address, order.shipping_address, order.shippingAddress);
    if (a && typeof a === 'object') {
        return [a.address1, a.address2, a.city, a.province].filter(Boolean).join(', ') || null;
    }
    return a || vars.address || null;
}

export function orderTotal(order, vars = {}) {
    const t = firstValue(
        order?.total_price, order?.totalPrice, order?.total, order?.price, vars.price,
    );
    if (t === null) return null;
    const n = Number(String(t).replace(/[^\d.]/g, ''));
    return Number.isFinite(n) && n > 0 ? n : null;
}

export function orderItems(order) {
    const list = firstValue(order?.line_items, order?.lineItems, order?.items);
    if (!Array.isArray(list)) return [];
    return list.map((it) => ({
        name: [firstValue(it.title, it.name, it.product_title), it.variant_title]
            .filter((x) => x && x !== 'Default Title')
            .join(' · '),
        quantity: Number(firstValue(it.quantity, 1)),
        price: Number(firstValue(it.price, it.total, 0)) * Number(firstValue(it.quantity, 1)),
    }));
}

export function orderPayment(order) {
    const raw = firstValue(
        order?.payment_method,
        order?.payment_gateway,
        order?.gateway,
        Array.isArray(order?.payment_gateway_names) ? order.payment_gateway_names[0] : null,
    );
    return paymentFromGateway(raw);
}

export function paymentFromGateway(raw) {
    if (!raw) return null;
    const s = String(raw).toLowerCase();
    if (s.includes('instapay')) return 'instapay';
    if (s.includes('cash') || s.includes('cod')) return 'cod';
    return 'card';
}

export function formatEGP(n) {
    if (n === null || n === undefined) return '';
    return `${Number(n).toLocaleString('en-US')} EGP`;
}

export function shopifyOrderUrl(order) {
    const id = firstValue(order?.shopify_order_id, order?.order_id, order?.shopifyId);
    if (id && /^\d+$/.test(String(id)) && String(id).length > 8) {
        return `https://admin.shopify.com/store/lazybut/orders/${id}`;
    }
    const num = orderNumber(order);
    return `https://admin.shopify.com/store/lazybut/orders?query=${encodeURIComponent(`BUT${num || ''}`)}`;
}

// ---------- Conversation status ----------
// Uses a status field on the order if there is one. Otherwise reads the
// chat: button replies, templates we sent, and replies after them.

const CONFIRM_RE = /confirm|yes|تأكيد|أكد|اكد|ايوه|أيوه|نعم/i;
const CANCEL_RE = /cancel|الغاء|إلغاء|الغي|ألغي/i;

export function orderStatus(order, messages = []) {
    if (!order) return 'no_order';

    const field = String(
        firstValue(order.status, order.confirmation_status, order.order_status) || '',
    ).toLowerCase();
    if (field.includes('cancel')) return 'cancelled';
    if (field.includes('confirm') && !field.includes('un')) return 'confirmed';
    if (order.cancelled === true) return 'cancelled';
    if (order.confirmed === true) return 'confirmed';

    let status = 'waiting';
    let askedForAddress = false;
    const sorted = [...messages].sort((a, b) => messageMillis(a) - messageMillis(b));
    for (const m of sorted) {
        if (m.message_type === 'reaction') continue;
        const tpl = (m.template_name || '').trim();
        if (m.direction === 'outbound') {
            if (tpl === 'order_reconfirm_en') status = 'reconfirm_sent';
            if (tpl.startsWith('order_shipping')) status = 'confirmed';
            if (tpl === 'missing_location') askedForAddress = true;
            continue;
        }
        if (m.message_type === 'button') {
            const t = m.button_title || '';
            if (CANCEL_RE.test(t)) status = 'cancelled';
            else if (CONFIRM_RE.test(t)) status = 'confirmed';
            continue;
        }
        if (askedForAddress && (m.text || '').trim().length > 0) {
            status = 'address_received';
            askedForAddress = false;
        }
    }
    return status;
}

// Unread = customer messages since our last reply.
export function unreadCount(messages = []) {
    const sorted = [...messages].sort((a, b) => messageMillis(b) - messageMillis(a));
    let count = 0;
    for (const m of sorted) {
        if (m.message_type === 'reaction') continue;
        if (m.direction === 'outbound' && m.status !== 'failed') break;
        if (m.direction === 'outbound') continue;
        count++;
    }
    return count;
}

// True when the customer wrote or sent something themselves: text, photo, voice
// note, file. Button taps, emoji reactions and WhatsApp notices don't count.
export function isWrittenByCustomer(m) {
    if (m.direction !== 'inbound') return false;
    if (m.button_title || m.button_id) return false;
    return !['button', 'interactive', 'reaction', 'system'].includes(m.message_type);
}

// The last thing the customer wrote, or null if they only pressed buttons.
export function lastWrittenMessage(messages = []) {
    return messages
        .filter(isWrittenByCustomer)
        .reduce((a, b) => (!a || messageMillis(b) > messageMillis(a) ? b : a), null);
}

// Variables from the order confirmation template we sent, if any.
export function confirmationVars(messages = []) {
    for (let i = messages.length - 1; i >= 0; i--) {
        const m = messages[i];
        if ((m.template_name || '').startsWith('order_confirmation') && m.variables) {
            return m.variables;
        }
    }
    return {};
}
