import Icon from '@/components/Icon';
import { avatarColor, initials, STATUS, PAYMENT } from '@/lib/inbox';

export function Avatar({ name, size = 40 }) {
    const text = initials(name || '');
    if (!text) {
        return (
            <div
                className="rounded-full bg-surface text-muted flex items-center justify-center shrink-0"
                style={{ width: size, height: size }}
            >
                <Icon name="person" size={Math.round(size * 0.5)} />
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
            className="inline-flex items-center h-5 px-1.5 rounded-md text-[11px] font-medium whitespace-nowrap"
            style={{ background: s.bg, color: s.fg }}
        >
            {s.label}
        </span>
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
            className="inline-flex items-center gap-1 h-5 px-1.5 rounded-md text-[11px] font-medium whitespace-nowrap"
            style={style}
        >
            <Icon name={notReceived ? 'hourglass_top' : p.icon} size={12} />
            {notReceived ? 'InstaPay not received' : p.label}
        </span>
    );
}

export function OrderChip({ number }) {
    if (!number) return null;
    return (
        <span className="inline-flex items-center h-5 px-1.5 rounded-md bg-surface text-[11px] font-medium text-zinc-600 whitespace-nowrap">
            #BUT{number}
        </span>
    );
}

export function IconButton({ icon, label, onClick, href, className = '', size = 20, ...rest }) {
    const cls = `h-9 w-9 inline-flex items-center justify-center rounded-[10px] border border-line bg-white text-foreground hover:bg-surface transition-colors ${className}`;
    if (href) {
        return (
            <a href={href} aria-label={label} title={label} className={cls} {...rest}>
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
    if (!text) return null;
    return (
        <div className="fixed left-1/2 -translate-x-1/2 bottom-24 md:bottom-8 z-50 animate-fade">
            <div className="flex items-center gap-2 rounded-xl bg-zinc-900 text-white px-4 py-3 text-sm font-medium shadow-lg">
                <Icon
                    name={tone === 'error' ? 'error' : 'check_circle'}
                    size={18}
                    className={tone === 'error' ? 'text-red-400' : 'text-green-400'}
                />
                {text}
            </div>
        </div>
    );
}
