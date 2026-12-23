'use client';

import Link from 'next/link';
import Icon from '@/components/Icon';
import { Avatar, IconButton, OrderBadges, OrderChip } from '@/components/ui';
import { listTime } from '@/lib/inbox';

const FILTERS = [
    { id: 'all', label: 'All chats' },
    { id: 'wrote', label: 'Wrote to us' },
    { id: 'needs_reply', label: 'Needs reply' },
    { id: 'problems', label: 'Problems' },
    { id: 'no_order', label: 'No order' },
];

export default function InboxList({
    rows,
    counts,
    loading,
    selectedPhone,
    onSelect,
    search,
    onSearch,
    filter,
    onFilter,
    notifyOn,
    onToggleNotify,
    onSignOut,
}) {
    return (
        <div className="flex flex-col h-full min-h-0 bg-white">
            <div className="px-4 pt-4 pb-3 shrink-0" style={{ paddingTop: 'max(16px, env(safe-area-inset-top))' }}>
                <div className="flex items-start justify-between">
                    <div>
                        <div className="text-caption font-semibold tracking-[0.06em] text-muted">LAZYBUT WHATSAPP</div>
                        <h1 className="text-title font-semibold">Inbox</h1>
                    </div>
                    <div className="flex gap-2 pt-1">
                        <Link
                            href="/dashboard/templates"
                            data-press
                            aria-label="Template maker"
                            title="Template maker"
                            className="h-9 w-9 inline-flex items-center justify-center rounded-control border border-line hover:bg-surface"
                        >
                            <Icon name="description" size={19} />
                        </Link>
                        <IconButton
                            icon="notifications"
                            label={notifyOn ? 'Notifications on' : 'Turn on notifications'}
                            onClick={onToggleNotify}
                            className={notifyOn ? '' : 'text-muted'}
                            size={19}
                        />
                        <IconButton icon="sign_out" label="Sign out" onClick={onSignOut} size={19} />
                    </div>
                </div>

                <label className="mt-3 flex items-center gap-2 h-11 px-3.5 rounded-control border border-line focus-within:border-zinc-400">
                    <Icon name="search" size={18} className="text-muted" />
                    <input
                        type="search"
                        value={search}
                        onChange={(e) => onSearch(e.target.value)}
                        placeholder="Name, phone or order number"
                        className="flex-1 bg-transparent text-body outline-none placeholder:text-zinc-400"
                    />
                </label>

                <div className="mt-3 flex gap-2 overflow-x-auto scrollbar-hide">
                    {FILTERS.map((f) => {
                        const on = filter === f.id;
                        return (
                            <button
                                key={f.id}
                                type="button"
                                onClick={() => onFilter(f.id)}
                                className={`h-8 px-3 shrink-0 rounded-full text-small font-medium inline-flex items-center gap-1.5 ${on ? 'bg-zinc-900 text-white' : 'bg-surface text-foreground hover:bg-zinc-200'}`}
                            >
                                {f.label}
                                {counts[f.id] > 0 && (
                                    <span className={`trim ${on ? 'text-white/80' : 'text-muted'}`}>{counts[f.id]}</span>
                                )}
                            </button>
                        );
                    })}
                </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto border-t border-line">
                {loading && <LoadingRows />}
                {!loading && rows.length === 0 && <EmptyState search={search} />}
                {!loading && rows.length > 0 && (
                    <div className="fade-in-up">
                        {rows.map((c) => (
                            <Row key={c.phone} c={c} selected={c.phone === selectedPhone} onClick={() => onSelect(c.phone)} />
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

function Row({ c, selected, onClick }) {
    const last = c.lastMessage;
    const preview = last ? `${last.direction === 'outbound' ? 'You: ' : ''}${last.text}` : '';
    return (
        <button
            type="button"
            onClick={onClick}
            data-nopress
            className={`w-full text-left flex gap-3 px-4 py-3 border-b border-line transition-colors ${selected ? 'bg-surface' : 'hover:bg-panel'}`}
        >
            <Avatar name={c.name} size={44} />
            <div className="flex-1 min-w-0">
                <div className="flex items-baseline justify-between gap-2">
                    <span className="text-body font-semibold truncate">{c.name || c.phone_e164}</span>
                    <span className={`text-caption font-medium whitespace-nowrap tabular-nums ${c.unread ? 'text-primary' : 'text-muted'}`}>
                        {listTime(c.lastAt)}
                    </span>
                </div>
                <div className="flex items-center justify-between gap-2 mt-1">
                    <span className={`text-small truncate ${c.unread ? 'text-foreground font-medium' : 'text-muted'}`}>
                        {preview}
                    </span>
                    {c.unread > 0 && (
                        <span className="trim icon-swap min-w-5 h-5 px-1.5 rounded-full bg-primary text-white text-[11px] font-semibold inline-flex items-center justify-center">
                            <span>{c.unread}</span>
                        </span>
                    )}
                </div>
                <div className="flex flex-wrap gap-1.5 mt-2">
                    <OrderChip number={c.orderNum} />
                    <OrderBadges status={c.status} delivery={c.delivery} />
                </div>
            </div>
        </button>
    );
}

function LoadingRows() {
    return (
        <div className="p-3 flex flex-col gap-2" aria-label="Loading chats">
            {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="flex items-center gap-3 p-2 animate-skeleton">
                    <div className="h-11 w-11 rounded-full bg-surface" />
                    <div className="flex-1 flex flex-col gap-2">
                        <div className="h-3 w-2/5 rounded bg-surface" />
                        <div className="h-3 w-4/5 rounded bg-surface" />
                    </div>
                </div>
            ))}
        </div>
    );
}

function EmptyState({ search }) {
    return (
        <div className="fade-in-up m-4 rounded-card border border-line p-8 flex flex-col items-center text-center">
            <Icon name="forum" size={32} className="text-zinc-400" />
            <div className="mt-3 text-heading font-semibold">All quiet here</div>
            <p className="mt-1 text-small text-muted">
                {search
                    ? `No chats match "${search}". Try a name, a phone number or an order number.`
                    : 'No chats in this list.'}
            </p>
        </div>
    );
}
