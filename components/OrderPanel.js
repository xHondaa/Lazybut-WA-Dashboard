'use client';

import { useEffect, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import { StatusBadge, PaymentBadge } from '@/components/ui';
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

export default function OrderPanel({ conversation, messages, status, shopify, onReconfirm, onClose }) {
    const [copied, setCopied] = useState(false);
    const copyTimer = useRef(null);
    useEffect(() => () => clearTimeout(copyTimer.current), []);
    const order = conversation.latestOrder;

    if (!order) {
        return (
            <div className="p-5 flex flex-col gap-3">
                {onClose && <SheetHeader onClose={onClose} />}
                <div className="text-[11px] font-semibold tracking-wide text-muted">ORDER</div>
                <StatusBadge status="no_order" />
                <p className="text-sm text-muted">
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
    const shopifyLine = shopify
        ? [FULFILLMENT[shopify.fulfillmentStatus], FINANCIAL[shopify.financialStatus]].filter(Boolean).join(' · ')
        : '';
    const pastOrders = conversation.orders.filter((o) => o !== order);

    const copyAddress = async () => {
        try {
            await navigator.clipboard.writeText(address);
            setCopied(true);
            clearTimeout(copyTimer.current);
            copyTimer.current = setTimeout(() => setCopied(false), 1500);
        } catch {
            /* clipboard blocked; nothing to do */
        }
    };

    return (
        <div className="p-5 flex flex-col gap-4">
            {onClose && <SheetHeader onClose={onClose} />}
            <div>
                <div className="text-[11px] font-semibold tracking-wide text-muted">ORDER</div>
                <div className="text-[28px] font-semibold leading-tight mt-1">#BUT{num}</div>
                <div className="flex flex-wrap gap-1.5 mt-2">
                    <StatusBadge status={status} />
                    {payment && <PaymentBadge type={payment} />}
                </div>
                {shopifyLine && <div className="mt-2 text-xs text-muted">Shopify: {shopifyLine}</div>}
            </div>

            {address && (
                <div className="rounded-xl border border-line p-3">
                    <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold tracking-wide text-muted">SHIP TO</span>
                        <button
                            type="button"
                            onClick={copyAddress}
                            className="inline-flex items-center gap-1 text-xs font-medium hover:text-primary"
                        >
                            <Icon
                                key={copied ? 'done' : 'copy'}
                                name={copied ? 'check' : 'content_copy'}
                                size={14}
                                animate="none"
                                className={copied ? 'icon-swap text-primary' : ''}
                            />
                            {copied ? 'Copied' : 'Copy'}
                        </button>
                    </div>
                    <p dir="auto" className="text-sm font-medium mt-1.5 leading-5 text-start">{address}</p>
                </div>
            )}

            {(items.length > 0 || total) && (
                <div className="rounded-xl border border-line p-3">
                    {items.length > 0 && (
                        <>
                            <div className="text-[11px] font-semibold tracking-wide text-muted">
                                {items.reduce((s, i) => s + i.quantity, 0)} ITEMS
                            </div>
                            <ul className="mt-2 flex flex-col gap-1.5">
                                {items.map((it, i) => (
                                    <li key={i} className="flex justify-between gap-3 text-sm">
                                        <span className="truncate">
                                            {it.quantity > 1 ? `${it.quantity} × ` : ''}
                                            {it.name}
                                        </span>
                                        <span className="whitespace-nowrap">{formatEGP(it.price)}</span>
                                    </li>
                                ))}
                            </ul>
                        </>
                    )}
                    {total && (
                        <div
                            className={`flex justify-between items-baseline ${items.length ? 'mt-3 pt-3 border-t border-line' : ''}`}
                        >
                            <span className="text-sm font-medium">Total</span>
                            <span className="text-lg font-semibold">{formatEGP(total)}</span>
                        </div>
                    )}
                </div>
            )}

            <div className="flex flex-col gap-2">
                {status !== 'confirmed' && status !== 'cancelled' && (
                    <button
                        type="button"
                        onClick={onReconfirm}
                        className="h-11 rounded-[10px] bg-primary text-white font-semibold hover:bg-primary-hover"
                    >
                        Send Reconfirm
                    </button>
                )}
                <a
                    href={shopify?.url || shopifyOrderUrl(order)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-11 rounded-[10px] border border-line inline-flex items-center justify-center gap-1.5 font-medium hover:bg-surface"
                >
                    Open in Shopify
                    <Icon name="open_in_new" size={16} />
                </a>
            </div>

            {pastOrders.length > 0 && (
                <p className="text-xs text-muted text-center">
                    Also ordered:{' '}
                    {pastOrders
                        .slice(0, 3)
                        .map((o) => {
                            const ms = toMillis(o.confirmation_sent_at);
                            const date = ms
                                ? new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
                                : '';
                            return `#BUT${orderNumber(o)}${date ? ` · ${date}` : ''}`;
                        })
                        .join(', ')}
                </p>
            )}
        </div>
    );
}

function SheetHeader({ onClose }) {
    return (
        <div className="flex justify-end -mb-2">
            <button
                type="button"
                onClick={onClose}
                aria-label="Close order details"
                className="h-9 w-9 inline-flex items-center justify-center rounded-full border border-line hover:bg-surface"
            >
                <Icon name="close" size={18} />
            </button>
        </div>
    );
}
