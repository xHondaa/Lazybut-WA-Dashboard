'use client';

import { useEffect, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import { Badge, PaymentBadge, ProductThumb, StatusBadge } from '@/components/ui';
import {
    confirmationVars,
    formatEGP,
    orderAddress,
    orderItems,
    orderNumber,
    orderPayment,
    paymentFromGateway,
    orderTotal,
    shopifyOrderUrl,
    toMillis,
} from '@/lib/inbox';

const FULFILLMENT = {
    UNFULFILLED: 'Not shipped',
    PARTIALLY_FULFILLED: 'Partly shipped',
    FULFILLED: 'Shipped',
    IN_PROGRESS: 'Preparing',
    ON_HOLD: 'On hold',
    SCHEDULED: 'Scheduled',
};
const FINANCIAL = {
    PENDING: 'Payment pending',
    PAID: 'Paid',
    PARTIALLY_PAID: 'Partly paid',
    REFUNDED: 'Refunded',
    PARTIALLY_REFUNDED: 'Partly refunded',
    VOIDED: 'Voided',
    AUTHORIZED: 'Authorized',
};

// Badge for an older order, from its Shopify state.
function pastBadge(o) {
    if (o.cancelled) return { label: 'Cancelled', bg: '#FEE2E2', fg: '#991B1B' };
    if (o.fulfillmentStatus === 'FULFILLED') return { label: 'Shipped', bg: '#DCFCE7', fg: '#166534' };
    return { label: FULFILLMENT[o.fulfillmentStatus] || 'Open', bg: '#F4F4F5', fg: '#3F3F46' };
}

const day = (iso) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '');
const dayTime = (iso) =>
    iso
        ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true })
        : '';

const LABEL = 'text-[11px] leading-[14px] font-semibold tracking-[0.06em] text-muted';
const CARD = 'rounded-card border border-line p-4 flex flex-col gap-3';

export default function OrderPanel({ conversation, messages, status, shopify, onReconfirm, onClose }) {
    // A previous order opened from the list. Lives here so the panel and
    // the phone sheet both show it in place.
    const [viewing, setViewing] = useState(null);
    const rootRef = useRef(null);
    const order = conversation.latestOrder;

    // Opening or leaving a past order starts at the top of the panel or
    // sheet, not wherever the list was scrolled to.
    useEffect(() => {
        rootRef.current?.parentElement?.closest('.overflow-y-auto')?.scrollTo({ top: 0 });
        rootRef.current?.parentElement?.scrollTo?.({ top: 0 });
    }, [viewing]);

    if (viewing) {
        return (
            <div ref={rootRef}>
                <PastOrderView key={viewing.name} order={viewing} onBack={() => setViewing(null)} onClose={onClose} />
            </div>
        );
    }

    if (!order) {
        return (
            <div className="p-5 flex flex-col gap-3">
                <PanelHeader onClose={onClose} />
                <div>
                    <StatusBadge status="no_order" />
                </div>
                <p className="text-[13px] leading-[18px] text-muted">
                    This number has no Shopify order yet. Messages still show here.
                </p>
            </div>
        );
    }

    const vars = confirmationVars(messages);
    const num = orderNumber(order);
    const address = shopify?.address || orderAddress(order, vars);
    const total = shopify?.total || orderTotal(order, vars);
    const items = shopify?.items?.length ? shopify.items : orderItems(order);
    const payment = shopify ? paymentFromGateway(shopify.gateway) : orderPayment(order);
    const metaLine = [
        shopify?.createdAt ? `Placed ${dayTime(shopify.createdAt)}` : '',
        FULFILLMENT[shopify?.fulfillmentStatus],
        FINANCIAL[shopify?.financialStatus],
    ]
        .filter(Boolean)
        .join(' · ');

    return (
        <div ref={rootRef} className="p-5 flex flex-col gap-4">
            <div className="flex flex-col gap-2">
                <PanelHeader onClose={onClose} />
                <div className="text-[28px] leading-8 font-semibold tabular-nums">#BUT{num}</div>
                <div className="flex flex-wrap gap-1.5">
                    <StatusBadge status={status} />
                    {payment && <PaymentBadge type={payment} />}
                </div>
                {metaLine && <div className="text-[13px] leading-[18px] text-muted">{metaLine}</div>}
            </div>

            {(items.length > 0 || total) && <ItemsCard items={items} total={total} />}

            {address && <AddressCard address={address} label="SHIP TO" copy />}

            <PreviousOrders shopify={shopify} conversation={conversation} order={order} onOpen={setViewing} />

            <div className={`flex gap-2 ${onClose ? '' : 'flex-col'}`}>
                {status !== 'confirmed' && status !== 'cancelled' && (
                    <button
                        type="button"
                        onClick={onReconfirm}
                        className="flex-1 h-11 px-4 rounded-control bg-primary text-white text-[15px] font-semibold hover:bg-primary-hover"
                    >
                        Send reconfirm
                    </button>
                )}
                <ShopifyLink href={shopify?.url || shopifyOrderUrl(order)} grow={!onClose} />
            </div>
        </div>
    );
}

function PanelHeader({ onClose, label = 'ORDER' }) {
    return (
        <div className="flex items-center justify-between min-h-9">
            <span className={LABEL}>{label}</span>
            {onClose && (
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close order details"
                    className="h-9 w-9 inline-flex items-center justify-center rounded-full border border-line hover:bg-surface"
                >
                    <Icon name="close" size={18} />
                </button>
            )}
        </div>
    );
}

function ShopifyLink({ href, grow }) {
    return (
        <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            data-press
            className={`${grow ? '' : 'shrink-0'} h-11 px-4 rounded-control border border-line inline-flex items-center justify-center gap-1.5 text-[15px] font-semibold hover:bg-surface`}
        >
            Open in Shopify
            <Icon name="open_in_new" size={16} />
        </a>
    );
}

function ItemsCard({ items, total }) {
    const count = items.reduce((s, i) => s + i.quantity, 0);
    return (
        <div className={CARD}>
            {items.length > 0 && (
                <>
                    <span className={LABEL}>ITEMS · {count}</span>
                    <ul className="flex flex-col gap-3">
                        {items.map((it, i) => (
                            <li key={i} className="flex items-center gap-3">
                                <ProductThumb src={it.image} alt={it.name} size={48} />
                                <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                                    <span className="text-[15px] leading-5 font-medium truncate">{it.name}</span>
                                    <span className="text-[13px] leading-[18px] text-muted tabular-nums">
                                        Qty {it.quantity}
                                        {it.quantity > 1 && it.price ? ` · ${formatEGP(it.price / it.quantity)} each` : ''}
                                    </span>
                                </div>
                                <span className="text-[15px] leading-5 font-medium whitespace-nowrap tabular-nums">
                                    {it.price ? formatEGP(it.price) : 'Free'}
                                </span>
                            </li>
                        ))}
                    </ul>
                </>
            )}
            {total ? (
                <div className={`flex justify-between items-baseline ${items.length ? 'pt-3 border-t border-line' : ''}`}>
                    <span className="text-[15px] leading-5 font-semibold">Total</span>
                    <span className="text-[17px] leading-[22px] font-semibold tabular-nums">{formatEGP(total)}</span>
                </div>
            ) : null}
        </div>
    );
}

function AddressCard({ address, label, copy = false }) {
    const [copied, setCopied] = useState(false);
    const timer = useRef(null);
    useEffect(() => () => clearTimeout(timer.current), []);

    const copyAddress = async () => {
        try {
            await navigator.clipboard.writeText(address);
            setCopied(true);
            clearTimeout(timer.current);
            timer.current = setTimeout(() => setCopied(false), 1500);
        } catch {
            /* clipboard blocked; nothing to do */
        }
    };

    return (
        <div className="rounded-card border border-line p-4 flex flex-col gap-2">
            <div className="flex items-center justify-between">
                <span className={LABEL}>{label}</span>
                {copy && (
                    <button
                        type="button"
                        onClick={copyAddress}
                        className="inline-flex items-center gap-1 text-[13px] font-medium hover:text-primary"
                    >
                        <Icon
                            key={copied ? 'done' : 'copy'}
                            name={copied ? 'check' : 'content_copy'}
                            size={16}
                            animate="none"
                            className={copied ? 'icon-swap text-primary' : ''}
                        />
                        {copied ? 'Copied' : 'Copy'}
                    </button>
                )}
            </div>
            <p dir="auto" className="text-[15px] leading-5 font-medium text-start">
                {address}
            </p>
        </div>
    );
}

function PreviousOrders({ shopify, conversation, order, onOpen }) {
    const past = shopify?.past;
    if (Array.isArray(past)) {
        if (past.length === 0) return null;
        const sum = past.filter((o) => !o.cancelled).reduce((s, o) => s + o.total, 0);
        return (
            <section className="flex flex-col gap-3 pt-2">
                <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-[17px] leading-[22px] font-semibold">Previous orders</h3>
                    <span className="text-[13px] leading-[18px] text-muted tabular-nums">
                        {past.length} {past.length === 1 ? 'order' : 'orders'}
                        {sum ? ` · ${formatEGP(sum)}` : ''}
                    </span>
                </div>
                {past.map((o) => (
                    <PastOrderCard key={o.name} o={o} onOpen={() => onOpen(o)} />
                ))}
            </section>
        );
    }

    // No Shopify data: list the older order numbers we know from Firebase.
    const older = conversation.orders.filter((o) => o !== order);
    if (older.length === 0) return null;
    return (
        <section className="flex flex-col gap-3 pt-2">
            <h3 className="text-[17px] leading-[22px] font-semibold">Previous orders</h3>
            {older.slice(0, 5).map((o, i) => {
                const ms = toMillis(o.confirmation_sent_at);
                return (
                    <div key={i} className="rounded-card border border-line p-4 flex items-center justify-between">
                        <span className="text-[15px] leading-5 font-semibold tabular-nums">#BUT{orderNumber(o)}</span>
                        <span className="text-[13px] leading-[18px] text-muted">{ms ? day(new Date(ms).toISOString()) : ''}</span>
                    </div>
                );
            })}
        </section>
    );
}

function PastOrderCard({ o, onOpen }) {
    const b = pastBadge(o);
    const few = o.items.length <= 2;
    const shown = few ? o.items : o.items.slice(0, 3);
    const extra = o.items.length - shown.length;
    return (
        <button
            type="button"
            onClick={onOpen}
            data-nopress
            className="text-left rounded-card border border-line p-4 flex flex-col gap-3 hover:bg-panel transition-colors"
        >
            <div className="w-full flex items-center justify-between gap-3">
                <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="text-[15px] leading-5 font-semibold tabular-nums">{o.name}</span>
                    <span className="text-[13px] leading-[18px] text-muted tabular-nums">
                        {day(o.createdAt)} · {formatEGP(o.total)}
                    </span>
                </div>
                <Badge bg={b.bg} fg={b.fg}>
                    {b.label}
                </Badge>
            </div>
            {o.items.length > 0 && (
                <div className="w-full flex items-center gap-1.5">
                    {shown.map((it, i) => (
                        <ProductThumb key={i} src={it.image} alt={it.name} size={32} />
                    ))}
                    {extra > 0 && (
                        <span className="trim h-8 w-8 rounded-badge bg-surface inline-flex items-center justify-center text-[11px] font-semibold text-zinc-600">
                            <span>+{extra}</span>
                        </span>
                    )}
                    <span className="flex-1 min-w-0 pl-1.5 text-[13px] leading-[18px] text-zinc-600 truncate">
                        {few ? o.items.map((it) => it.name).join(', ') : ''}
                    </span>
                    <Icon name="arrow_forward" size={16} animate="none" className="text-zinc-400" />
                </div>
            )}
        </button>
    );
}

function PastOrderView({ order: o, onBack, onClose }) {
    const b = pastBadge(o);
    const meta = [day(o.createdAt), FULFILLMENT[o.fulfillmentStatus], o.gateway].filter(Boolean).join(' · ');
    return (
        <div className="fade-in-up p-5 flex flex-col gap-4">
            <div className="flex items-center gap-3">
                <button
                    type="button"
                    onClick={onBack}
                    aria-label="Back to this order"
                    className="h-9 w-9 shrink-0 inline-flex items-center justify-center rounded-full border border-line hover:bg-surface"
                >
                    <Icon name="arrow_back" size={18} />
                </button>
                <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                    <span className="text-[20px] leading-6 font-semibold tabular-nums">{o.name}</span>
                    <span className="text-[13px] leading-[18px] text-muted truncate">{meta}</span>
                </div>
                <Badge bg={b.bg} fg={b.fg}>
                    {b.label}
                </Badge>
                {onClose && (
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close order details"
                        className="h-9 w-9 shrink-0 inline-flex items-center justify-center rounded-full border border-line hover:bg-surface"
                    >
                        <Icon name="close" size={18} />
                    </button>
                )}
            </div>
            <ItemsCard items={o.items} total={o.total} />
            {o.address && <AddressCard address={o.address} label="SHIPPED TO" />}
            <ShopifyLink href={o.url} grow />
        </div>
    );
}
