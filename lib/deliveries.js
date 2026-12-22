'use client';

import { useEffect, useState } from 'react';
import { authFetch, useAuth } from '@/lib/auth-client';

// Bosta delivery status per order number. It lives in Supabase, next to the
// other Bosta data, and refreshes there every 10 minutes. The function checks
// the same Firebase sign-in as this app, so no key is needed here.
const API =
    process.env.NEXT_PUBLIC_DELIVERIES_URL || 'https://ivigxvuhbiibninaqete.supabase.co/functions/v1/chat-deliveries';
const REFRESH_MS = 2 * 60 * 1000;

async function load(query = '') {
    const res = await authFetch(`${API}${query}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
}

// Runs now, every 2 minutes while the tab is visible, and when it is shown again.
function usePolling(fn, key) {
    useEffect(() => {
        if (!key) return;
        let alive = true;
        const run = () => {
            if (document.visibilityState === 'visible') fn(() => alive);
        };
        run();
        const timer = setInterval(run, REFRESH_MS);
        document.addEventListener('visibilitychange', run);
        return () => {
            alive = false;
            clearInterval(timer);
            document.removeEventListener('visibilitychange', run);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key]);
}

// Latest status of every recent order: { "4821": { status, reason, attempts, tracking, changed_at } }
export function useDeliveries() {
    const { user } = useAuth();
    const [orders, setOrders] = useState({});
    usePolling((alive) => {
        load()
            .then((d) => alive() && setOrders(d.orders || {}))
            .catch((err) => console.warn('Delivery status unavailable:', err.message));
    }, user?.uid);
    return orders;
}

// One order with its full history. undefined = not known yet, null = Bosta has no parcel for it.
export function useDelivery(number) {
    const [state, setState] = useState({ number: null, delivery: undefined });
    usePolling((alive) => {
        load(`?order=${encodeURIComponent(number)}`)
            .then((d) => alive() && setState({ number, delivery: d.deliveries?.[0] || null }))
            .catch((err) => console.warn('Delivery history unavailable:', err.message));
    }, number);
    return number && state.number === number ? state.delivery : undefined;
}

const RED = { bg: '#FEE2E2', fg: '#991B1B' };
const BLUE = { bg: '#E0F2FE', fg: '#075985' };
const AMBER = { bg: '#FEF3C7', fg: '#92400E' };
const GREEN = { bg: '#DCFCE7', fg: '#166534' };
const GREY = { bg: '#E4E4E7', fg: '#3F3F46' };

export const DELIVERY = {
    requested: { label: 'Waiting for pickup', ...GREY },
    picked_up: { label: 'Picked up by Bosta', ...BLUE },
    on_the_way: { label: 'On the way', ...BLUE },
    out_for_delivery: { label: 'Out for delivery', ...BLUE },
    delivered: { label: 'Delivered', ...GREEN },
    failed: { label: 'Delivery failed', ...RED, problem: true },
    pickup_failed: { label: 'Pickup failed', ...RED, problem: true },
    on_hold: { label: 'On hold at Bosta', ...RED, problem: true },
    needs_action: { label: 'Bosta needs an answer', ...RED, problem: true },
    investigation: { label: 'Bosta is investigating', ...RED, problem: true },
    lost: { label: 'Lost by Bosta', ...RED, problem: true },
    damaged: { label: 'Damaged', ...RED, problem: true },
    coming_back: { label: 'Coming back', ...AMBER },
    returned: { label: 'Returned to us', ...AMBER },
    cancelled: { label: 'Shipment cancelled', ...GREY },
};

export const isProblem = (d) => Boolean(DELIVERY[d?.status]?.problem);

// Before pickup the order status (confirmed, waiting) still matters, so both show.
export const showsDelivery = (d) => Boolean(d && DELIVERY[d.status] && d.status !== 'requested');

export const bostaUrl = (tracking) => `https://business.bosta.co/orders/${encodeURIComponent(tracking)}`;

// Bosta tries 3 times, then returns the parcel.
export function deliverySummary(d) {
    if (d.status === 'failed') {
        const n = d.attempts || 1;
        return `Attempt ${n}${n <= 3 ? ' of 3' : ''} failed. ${d.reason || 'No reason given'}.`;
    }
    return d.reason ? `${DELIVERY[d.status].label}. ${d.reason}.` : '';
}
