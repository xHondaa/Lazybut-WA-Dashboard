'use client';

import { useState } from 'react';
import Icon from '@/components/Icon';
import { usePresence } from '@/components/Overlay';
import { DELIVERY, showsDelivery } from '@/lib/deliveries';
import { avatarColor, initials, STATUS, PAYMENT } from '@/lib/inbox';

export function Avatar({ name, size = 40 }) {
    const text = initials(name || '');
    if (!text) {
        return (
            <div
                className="rounded-full bg-surface text-muted flex items-center justify-center shrink-0"
                style={{ width: size, height: size }}
            >
                <Icon name="person" size={Math.round(size * 0.5)} animate="none" />
            </div>
        );
    }
    const c = avatarColor(name);
    return (
        <div
            className="rounded-full flex items-center justify-center shrink-0 font-semibold"
            style={{ width: size, height: size, background: c.bg, color: c.fg, fontSize: size * 0.36 }}
        >
            {text}
        </div>
    );
}

export function StatusBadge({ status }) {
    const s = STATUS[status];
    if (!s) return null;
    return (
        <span
            className="trim inline-flex items-center h-5 px-1.5 rounded-badge text-[11px] font-medium whitespace-nowrap"
            style={{ background: s.bg, color: s.fg }}
        >
            <span>{s.label}</span>
        </span>
    );
}

// Bosta status once the parcel is moving, otherwise the order status.
// A cancelled order keeps its badge, so a cancelled parcel on the road stands out.
export function OrderBadges({ status, delivery }) {
    const d = DELIVERY[delivery?.status];
    if (!d) return <StatusBadge status={status} />;
    return (
        <>
            {(status === 'cancelled' || !showsDelivery(delivery)) && <StatusBadge status={status} />}
            <Badge bg={d.bg} fg={d.fg}>
                {d.label}
            </Badge>
        </>
    );
}

export function PaymentBadge({ type, notReceived = false }) {
    const p = PAYMENT[type];
    if (!p) return null;
    const style = notReceived
        ? { background: '#FEF2F2', color: '#991B1B' }
        : { background: p.bg, color: p.fg };
    return (
        <span
            className="trim inline-flex items-center gap-1 h-5 px-1.5 rounded-badge text-[11px] font-medium whitespace-nowrap"
            style={style}
        >
            <Icon name={notReceived ? 'hourglass_top' : p.icon} size={12} animate="none" />
            <span>{notReceived ? 'InstaPay not received' : p.label}</span>
        </span>
    );
}

export function OrderChip({ number }) {
    if (!number) return null;
    return (
        <span className="trim inline-flex items-center h-5 px-1.5 rounded-badge bg-surface text-[11px] font-medium text-zinc-600 whitespace-nowrap">
            <span>#BUT{number}</span>
        </span>
    );
}

export function IconButton({ icon, label, onClick, href, className = '', size = 20, ...rest }) {
    const cls = `h-9 w-9 inline-flex items-center justify-center rounded-control border border-line bg-white text-foreground hover:bg-surface transition-colors ${className}`;
    if (href) {
        return (
            <a href={href} aria-label={label} title={label} className={cls} data-press {...rest}>
                <Icon name={icon} size={size} />
            </a>
        );
    }
    return (
        <button type="button" onClick={onClick} aria-label={label} title={label} className={cls} {...rest}>
            <Icon name={icon} size={size} />
        </button>
    );
}

export function Toast({ text, tone = 'success' }) {
    // Remember the last message so it can still show while sliding away.
    const [last, setLast] = useState({ text, tone });
    if (text && (text !== last.text || tone !== last.tone)) setLast({ text, tone });
    const { mounted, state } = usePresence(!!text, 200);
    if (!mounted) return null;
    const t = text ? tone : last.tone;
    return (
        <div className="fixed left-1/2 -translate-x-1/2 bottom-24 md:bottom-8 z-50" role="status" aria-live="polite">
            <div
                data-state={state}
                className="toast flex items-center gap-2 rounded-card bg-zinc-900 text-white px-4 py-3 text-small font-medium shadow-float"
            >
                <Icon
                    name={t === 'error' ? 'error' : 'check_circle'}
                    size={18}
                    animate="mount"
                    className={t === 'error' ? 'text-red-400' : 'text-green-400'}
                />
                {text || last.text}
            </div>
        </div>
    );
}

// Generic 20px badge. Text is trimmed to cap height so it sits centered.
export function Badge({ bg, fg, children }) {
    return (
        <span
            className="trim inline-flex items-center h-5 px-1.5 rounded-badge text-[11px] font-medium whitespace-nowrap"
            style={{ background: bg, color: fg }}
        >
            <span>{children}</span>
        </span>
    );
}

// Square product photo from Shopify. Radius follows the design system:
// 10 for 40px and up, 6 below. Falls back to an image icon.
export function ProductThumb({ src, alt = '', size = 48 }) {
    const [failed, setFailed] = useState(false);
    const radius = size >= 40 ? 10 : 6;
    const box = { width: size, height: size, borderRadius: radius };
    if (!src || failed) {
        return (
            <div className="shrink-0 bg-surface text-zinc-400 flex items-center justify-center" style={box}>
                <Icon name="image" size={Math.round(size * 0.42)} animate="none" />
            </div>
        );
    }
    return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
            src={src}
            alt={alt}
            loading="lazy"
            onError={() => setFailed(true)}
            className="shrink-0 bg-surface object-cover border border-black/5"
            style={box}
        />
    );
}
