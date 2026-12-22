'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import { bostaUrl, DELIVERY, deliverySummary, showsDelivery } from '@/lib/deliveries';
import { Badge, OrderBadges, PaymentBadge, ProductThumb, StatusBadge } from '@/components/ui';
import { authFetch } from '@/lib/auth-client';
import { linkOrder, unlinkOrder } from '@/lib/order-links';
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

export default function OrderPanel({ conversation, messages, status, shopify, delivery, onReconfirm, onToast, onClose }) {
    // A previous order opened from the list. Lives here so the panel and
    // the phone sheet both show it in place.
    const [viewing, setViewing] = useState(null);
    // Picking a different order for this chat by hand.
    const [linking, setLinking] = useState(false);
    const rootRef = useRef(null);
    const order = conversation.latestOrder;

    // Opening or leaving a past order starts at the top of the panel or
    // sheet, not wherever the list was scrolled to.
    useEffect(() => {
        rootRef.current?.parentElement?.closest('.overflow-y-auto')?.scrollTo({ top: 0 });
        rootRef.current?.parentElement?.scrollTo?.({ top: 0 });
    }, [viewing, linking]);

    if (linking && order) {
        return (
            <div ref={rootRef} className="p-5 flex flex-col gap-4">
                <div className="flex items-center gap-2 min-h-9">
                    <button
                        type="button"
                        onClick={() => setLinking(false)}
                        aria-label="Back to order"
                        className="h-9 w-9 -ml-2 inline-flex items-center justify-center rounded-full hover:bg-surface"
                    >
                        <Icon name="arrow_back" size={20} />
                    </button>
                    <span className="flex-1 text-title-s font-semibold">Change order</span>
                    {onClose && <CloseButton onClose={onClose} />}
                </div>
                <p className="text-small text-muted">
                    Now showing #BUT{orderNumber(order)}
                    {order.manual_link ? ', linked by hand.' : ', matched by phone number.'}
                </p>
                <LinkOrder
                    phone={conversation.phone}
                    current={orderNumber(order)}
                    onToast={onToast}
                    onDone={() => setLinking(false)}
                />
                {order.manual_link && (
                    <button
                        type="button"
                        onClick={async () => {
                            try {
                                await unlinkOrder(conversation.phone);
                                onToast?.('Link removed');
                                setLinking(false);
                            } catch (err) {
                                console.error(err);
                                onToast?.("Couldn't remove the link", 'error');
                            }
                        }}
                        className="h-11 px-4 rounded-control border border-line text-body font-semibold text-danger hover:bg-red-50"
                    >
                        Remove link
                    </button>
                )}
            </div>
        );
    }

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
                <p className="text-small text-muted">
                    No order matches this number. If the customer ordered with another phone, link the order here.
                </p>
                <LinkOrder phone={conversation.phone} onToast={onToast} />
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
                    <OrderBadges status={status} delivery={delivery} />
                    {payment && <PaymentBadge type={payment} />}
                </div>
                {metaLine && <div className="text-[13px] leading-[18px] text-muted">{metaLine}</div>}
                {order.manual_link && (
                    <div className="flex items-center gap-1.5 text-small text-muted">
                        <Icon name="link" size={14} animate="none" />
                        <span className="truncate">
                            Linked by hand{order.manual_link.linked_by ? ` by ${order.manual_link.linked_by.split('@')[0]}` : ''}
                        </span>
                    </div>
                )}
            </div>

            {delivery && DELIVERY[delivery.status] && <DeliveryCard delivery={delivery} />}
            {delivery === null && (
                <div className={CARD}>
                    <span className={LABEL}>DELIVERY · BOSTA</span>
                    <p className="text-[15px] leading-5 font-medium">Not shipped with Bosta yet.</p>
                    <p className="text-small text-muted">The Bosta link shows here once the shipment is created.</p>
                </div>
            )}

            {(items.length > 0 || total) && <ItemsCard items={items} total={total} />}

            {address && <AddressCard address={address} label="SHIP TO" copy />}

            <PreviousOrders shopify={shopify} conversation={conversation} order={order} onOpen={setViewing} />

            <div className={`flex gap-2 ${onClose ? 'flex-wrap' : 'flex-col'}`}>
                {!showsDelivery(delivery) && status !== 'confirmed' && status !== 'cancelled' && (
                    <button
                        type="button"
                        onClick={onReconfirm}
                        className={`${onClose ? 'flex-1' : ''} h-11 shrink-0 px-4 rounded-control bg-primary text-white text-[15px] font-semibold hover:bg-primary-hover`}
                    >
                        Send reconfirm
                    </button>
                )}
                {delivery && (
                    <a
                        href={bostaUrl(delivery.tracking)}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-press
                        className={`${onClose ? 'flex-1' : ''} h-11 shrink-0 px-4 rounded-control bg-primary text-white inline-flex items-center justify-center gap-1.5 text-[15px] font-semibold hover:bg-primary-hover`}
                    >
                        Open in Bosta
                        <Icon name="open_in_new" size={16} />
                    </a>
                )}
                <ShopifyLink href={shopify?.url || shopifyOrderUrl(order)} grow={!onClose} />
            </div>
            <button
                type="button"
                onClick={() => setLinking(true)}
                className="self-center h-9 px-3 rounded-control inline-flex items-center gap-1.5 text-small font-semibold text-muted hover:bg-surface hover:text-foreground"
            >
                <Icon name="link" size={16} />
                Wrong order? Change it
            </button>
        </div>
    );
}

function CloseButton({ onClose }) {
    return (
        <button
            type="button"
            onClick={onClose}
            aria-label="Close order details"
            className="h-9 w-9 inline-flex items-center justify-center rounded-full border border-line hover:bg-surface"
        >
            <Icon name="close" size={18} />
        </button>
    );
}

// Find a Shopify order by number, show it, then link it to this chat.
function LinkOrder({ phone, current = null, onToast, onDone }) {
    const [value, setValue] = useState('');
    const [found, setFound] = useState(null); // { state: 'loading'|'found'|'not_found'|'offline'|'error', number, order }
    const [saving, setSaving] = useState(false);
    const inputRef = useRef(null);
    const inputId = useId();

    useEffect(() => {
        // Phones open the keyboard over the sheet; only focus on wide screens.
        if (window.matchMedia('(min-width: 1024px)').matches) inputRef.current?.focus();
    }, []);

    const number = value;

    const find = async (e) => {
        e.preventDefault();
        if (!number) return;
        if (number === current) {
            setFound({ state: 'same', number });
            return;
        }
        setFound({ state: 'loading', number });
        try {
            const res = await authFetch(`/api/order?number=${number}`);
            if (res.ok) setFound({ state: 'found', number, order: await res.json() });
            else if (res.status === 404) setFound({ state: 'not_found', number });
            else if (res.status === 503) setFound({ state: 'offline', number });
            else setFound({ state: 'error', number });
        } catch {
            setFound({ state: 'error', number });
        }
    };

    const save = async () => {
        setSaving(true);
        try {
            await linkOrder(phone, found.number);
            onToast?.(`#BUT${found.number} linked to this chat`);
            onDone?.();
        } catch (err) {
            console.error(err);
            onToast?.("Couldn't link the order. Check Firestore rules.", 'error');
            setSaving(false);
        }
    };

    const o = found?.state === 'found' ? found.order : null;
    const itemCount = o ? o.items.reduce((s, i) => s + i.quantity, 0) : 0;

    return (
        <div className="flex flex-col gap-3">
            <form onSubmit={find} className="flex flex-col gap-2">
                <label htmlFor={inputId} className={LABEL}>
                    ORDER NUMBER
                </label>
                <div className="flex gap-2">
                    <div className="flex-1 min-w-0 h-11 rounded-control border border-line flex items-center px-3 gap-1 focus-within:border-zinc-400 focus-within:ring-2 focus-within:ring-zinc-200">
                        <span className="text-body text-muted">#BUT</span>
                        <input
                            ref={inputRef}
                            id={inputId}
                            name="order-number"
                            inputMode="numeric"
                            autoComplete="off"
                            placeholder="4821"
                            value={value}
                            onChange={(e) => {
                                // Pasting "#BUT4821" keeps only the digits.
                                setValue(e.target.value.replace(/\D/g, '').slice(0, 10));
                                if (found && found.state !== 'loading') setFound(null);
                            }}
                            className="flex-1 min-w-0 bg-transparent outline-none text-body tabular-nums"
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={!number || found?.state === 'loading'}
                        className="h-11 px-4 rounded-control border border-line text-body font-semibold hover:bg-surface disabled:opacity-50"
                    >
                        {found?.state === 'loading' ? 'Finding…' : 'Find'}
                    </button>
                </div>
            </form>

            {found?.state === 'not_found' && (
                <p role="alert" className="text-small text-red-700">
                    No order #BUT{found.number} in Shopify.
                </p>
            )}
            {found?.state === 'error' && (
                <p role="alert" className="text-small text-red-700">
                    Couldn&apos;t reach Shopify. Try again.
                </p>
            )}
            {found?.state === 'same' && (
                <p className="text-small text-muted">This chat already shows #BUT{found.number}.</p>
            )}

            {found?.state === 'offline' && (
                <div className={CARD}>
                    <p className="text-small text-muted">
                        Shopify isn&apos;t connected, so the number can&apos;t be checked. Link it only if you&apos;re sure.
                    </p>
                    <LinkButton saving={saving} onClick={save} label={`Link #BUT${found.number} anyway`} />
                </div>
            )}

            {o && (
                <div className={`${CARD} fade-in-up`}>
                    <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-col gap-0.5 min-w-0">
                            <span className="text-title-s font-semibold tabular-nums">{o.name}</span>
                            <span className="text-small text-muted tabular-nums">
                                {[day(o.createdAt), itemCount ? `${itemCount} ${itemCount === 1 ? 'item' : 'items'}` : '', o.total ? formatEGP(o.total) : '']
                                    .filter(Boolean)
                                    .join(' · ')}
                            </span>
                        </div>
                        {(() => {
                            const b = pastBadge(o);
                            return (
                                <Badge bg={b.bg} fg={b.fg}>
                                    {b.label}
                                </Badge>
                            );
                        })()}
                    </div>
                    {o.items.length > 0 && (
                        <ul className="flex flex-col gap-2">
                            {o.items.slice(0, 3).map((it, i) => (
                                <li key={i} className="flex items-center gap-3">
                                    <ProductThumb src={it.image} alt={it.name} size={40} />
                                    <span className="flex-1 min-w-0 text-small truncate">
                                        {it.quantity > 1 ? `${it.quantity} × ` : ''}
                                        {it.name}
                                    </span>
                                </li>
                            ))}
                            {o.items.length > 3 && (
                                <li className="text-small text-muted">+{o.items.length - 3} more</li>
                            )}
                        </ul>
                    )}
                    {o.address && <p className="text-small text-muted">{o.address}</p>}
                    <LinkButton saving={saving} onClick={save} label="Link to this chat" />
                </div>
            )}
        </div>
    );
}

function LinkButton({ saving, onClick, label }) {
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={saving}
            className="h-11 px-4 rounded-control bg-primary text-white text-body font-semibold hover:bg-primary-hover disabled:opacity-50"
        >
            {saving ? 'Linking…' : label}
        </button>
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

// Newest step first, like the Bosta page.
function DeliveryCard({ delivery }) {
    const steps = [...(delivery.steps || [])].reverse();
    const summary = deliverySummary(delivery);
    return (
        <div className={CARD}>
            <div className="flex items-center justify-between">
                <span className={LABEL}>DELIVERY · BOSTA</span>
                <CopyButton text={delivery.tracking} label="Copy tracking" />
            </div>
            {summary && <p className="text-[15px] leading-5 font-medium">{summary}</p>}
            {steps.length > 0 && (
                <ul className={`flex flex-col gap-2 ${summary ? 'pt-3 border-t border-line' : ''}`}>
                    {steps.map((s) => {
                        const d = DELIVERY[s.s];
                        if (!d) return null;
                        return (
                            <li key={`${s.s}-${s.at}`} className="flex items-baseline justify-between gap-3 text-small">
                                <span style={d.problem ? { color: d.fg } : undefined}>{d.label}</span>
                                <span className="text-muted whitespace-nowrap tabular-nums">{dayTime(s.at)}</span>
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}

function CopyButton({ text, label = 'Copy' }) {
    const [copied, setCopied] = useState(false);
    const timer = useRef(null);
    useEffect(() => () => clearTimeout(timer.current), []);

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            clearTimeout(timer.current);
            timer.current = setTimeout(() => setCopied(false), 1500);
        } catch {
            /* clipboard blocked; nothing to do */
        }
    };

    return (
        <button
            type="button"
            onClick={copy}
            className="inline-flex items-center gap-1 text-[13px] font-medium hover:text-primary"
        >
            <Icon
                key={copied ? 'done' : 'copy'}
                name={copied ? 'check' : 'content_copy'}
                size={16}
                animate="none"
                className={copied ? 'icon-swap text-primary' : ''}
            />
            {copied ? 'Copied' : label}
        </button>
    );
}

function AddressCard({ address, label, copy = false }) {
    return (
        <div className="rounded-card border border-line p-4 flex flex-col gap-2">
            <div className="flex items-center justify-between">
                <span className={LABEL}>{label}</span>
                {copy && <CopyButton text={address} />}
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
