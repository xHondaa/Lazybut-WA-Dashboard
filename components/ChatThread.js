'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { collection, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { DELIVERY } from '@/lib/deliveries';
import { getTemplateContent } from '@/lib/templates';
import Icon from '@/components/Icon';
import PhotoViewer from '@/components/PhotoViewer';
import { Avatar, IconButton, OrderBadges } from '@/components/ui';
import {
    clockTime,
    confirmationVars,
    dayLabel,
    formatEGP,
    messageMillis,
    orderItems,
    orderNumber,
    orderTotal,
    templateTitle,
} from '@/lib/inbox';
import { savedForms } from '@/lib/phone';

// Loads every message for one phone number, in every form it was saved.
export function useThreadMessages(phone) {
    const [messages, setMessages] = useState([]);

    useEffect(() => {
        if (!phone) return;
        const byId = new Map();
        const publish = () => {
            const list = [...byId.values()].sort((a, b) => messageMillis(a) - messageMillis(b));
            setMessages(list);
        };
        const listen = (customer) =>
            onSnapshot(
                query(collection(db, 'whatsappMessages'), where('customer', '==', customer), orderBy('timestamp', 'asc')),
                (snap) => {
                    snap.docChanges().forEach((ch) => {
                        if (ch.type === 'removed') byId.delete(ch.doc.id);
                        else byId.set(ch.doc.id, { id: ch.doc.id, ...ch.doc.data() });
                    });
                    publish();
                },
                (err) => console.error('Message listener failed:', err),
            );
        const stops = savedForms(phone).map(listen);
        return () => stops.forEach((stop) => stop());
    }, [phone]);

    return messages;
}


// The first steps (waiting, picked up, on the way) are routine. Showing them
// in every chat is noise; the order panel has the full list.
const CHAT_STEPS = new Set([
    'out_for_delivery', 'delivered', 'failed', 'pickup_failed', 'on_hold', 'needs_action',
    'investigation', 'lost', 'damaged', 'coming_back', 'returned', 'cancelled',
]);

// Plain-language reasons for WhatsApp Cloud API delivery errors.
// The bot saves error_code / error_title / error_message on failed messages.
const FAIL_REASONS = {
    131026: "Number isn't on WhatsApp, or the app is too old.",
    131049: 'WhatsApp held it back (per-person limit on marketing messages).',
    131050: 'Customer stopped marketing messages from us.',
    131047: 'Over 24h since their last message. Send a template.',
    131056: 'Too many messages to this number. Try later.',
    131021: "Can't message our own number.",
    131042: 'WhatsApp billing problem on our account.',
    131031: 'Our WhatsApp account is locked.',
    130472: 'WhatsApp test group. Not sent on purpose by Meta.',
    132000: "Template fields don't match the approved template.",
    132001: "Template doesn't exist or isn't approved in this language.",
    132012: 'Template field format is wrong.',
    132015: 'Template is paused for low quality.',
    132016: 'Template is disabled for low quality.',
};
function failReason(msg) {
    if (!msg) return '';
    const code = Number(msg.error_code);
    if (FAIL_REASONS[code]) return FAIL_REASONS[code];
    return msg.error_message || msg.error_title || '';
}

export default function ChatThread({
    conversation,
    messages,
    status,
    shopify,
    delivery,
    localMessages,
    onBack,
    onOpenTemplates,
    onOpenOrder,
    onSendText,
    onRetry,
}) {
    const [draft, setDraft] = useState('');
    const [photoIndex, setPhotoIndex] = useState(null);
    // Messages newer than this arrived while the chat was open, so they
    // get the small "new message" entrance. Older ones just render.
    const [openedAt] = useState(() => Date.now());
    const endRef = useRef(null);
    const nearBottom = useRef(true);
    const firstScroll = useRef(true);
    const inputRef = useRef(null);
    const name = conversation.name || conversation.phone_e164;

    const { list, reactions } = useMemo(() => {
        const r = {};
        const l = [];
        for (const m of messages) {
            if (m.message_type === 'reaction') {
                const target = m.raw?.reaction?.message_id;
                const emoji = m.raw?.reaction?.emoji;
                if (target && emoji) (r[target] ||= []).push(emoji);
            } else {
                l.push(m);
            }
        }
        return { list: l, reactions: r };
    }, [messages]);

    // Bosta steps sit between the messages, at the time they happened. Steps
    // older than the first message would push the chat down, so they stay in
    // the order panel only.
    const timeline = useMemo(() => {
        const first = list.length ? messageMillis(list[0]) : 0;
        const steps = (delivery?.steps || [])
            .filter((s) => CHAT_STEPS.has(s.s) && DELIVERY[s.s])
            .map((s) => ({ id: `step-${s.s}-${s.at}`, step: s, ms: new Date(s.at).getTime() }))
            .filter((s) => s.ms >= first);
        return [...list.map((msg) => ({ id: msg.id, msg, ms: messageMillis(msg) })), ...steps].sort((a, b) => a.ms - b.ms);
    }, [list, delivery]);

    // Every customer photo in this chat, oldest first, for the viewer.
    const photos = useMemo(
        () =>
            list
                .filter((m) => m.message_type === 'image' && m.media_url)
                .map((m) => ({ id: m.id, url: m.media_url, ms: messageMillis(m) })),
        [list],
    );
    const openPhoto = (id) => setPhotoIndex(photos.findIndex((p) => p.id === id));

    const total = timeline.length + localMessages.length;
    const localCount = localMessages.length;
    const lastLocal = useRef(localCount);
    // Jump to the end when the chat opens. After that, follow new messages
    // only if you were already at the bottom or you just sent one, so a new
    // message doesn't yank you away from older ones you are reading.
    useEffect(() => {
        const sentNow = localCount > lastLocal.current;
        lastLocal.current = localCount;
        if (firstScroll.current) {
            if (total > 0) firstScroll.current = false;
            endRef.current?.scrollIntoView({ block: 'end' });
            return;
        }
        if (!nearBottom.current && !sentNow) return;
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        endRef.current?.scrollIntoView({ block: 'end', behavior: reduce ? 'auto' : 'smooth' });
    }, [total, localCount]);

    // Grow the composer with its text, up to 5 lines.
    useEffect(() => {
        const el = inputRef.current;
        if (!el) return;
        el.style.height = 'auto';
        el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
    }, [draft]);

    const submit = (e) => {
        e?.preventDefault();
        const text = draft.trim();
        if (!text) return;
        setDraft('');
        onSendText(text);
    };

    const order = conversation.latestOrder;
    const vars = confirmationVars(messages);
    const itemCount = (shopify?.items || orderItems(order)).reduce((s, i) => s + i.quantity, 0);
    const total$ = shopify?.total || orderTotal(order, vars);

    let lastDay = null;

    return (
        <div className="flex flex-col h-full min-h-0 bg-white">
            {/* Header */}
            <header className="flex items-center gap-3 px-4 md:px-5 h-14 md:h-16 border-b border-line shrink-0">
                <button
                    type="button"
                    onClick={onBack}
                    aria-label="Back to inbox"
                    className="md:hidden h-10 w-10 -ml-1 inline-flex items-center justify-center rounded-full hover:bg-surface"
                >
                    <Icon name="arrow_back" size={22} />
                </button>
                <Avatar name={conversation.name} size={36} />
                <div className="flex-1 min-w-0">
                    <div className="text-title-s font-semibold truncate">{name}</div>
                    {conversation.name && <div className="text-xs text-muted truncate">{conversation.phone_e164}</div>}
                </div>
                <IconButton icon="call" label={`Call ${name}`} href={`tel:${conversation.phone_e164}`} size={18} />
            </header>

            {/* Order strip (phone and tablet; desktop shows the side panel) */}
            {order && (
                <button
                    type="button"
                    onClick={onOpenOrder}
                    data-nopress
                    className="lg:hidden flex items-center gap-3 px-4 py-3 border-b border-line bg-panel text-left shrink-0"
                >
                    <Icon name="receipt_long" size={20} className="text-zinc-600" />
                    <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold truncate">
                            #BUT{orderNumber(order)}
                            {total$ ? ` · ${formatEGP(total$)}` : ''}
                        </div>
                        <div className="text-xs text-muted truncate flex items-center gap-1.5">
                            {itemCount > 0 && <span>{itemCount} items ·</span>}
                            <OrderBadges status={status} delivery={delivery} />
                        </div>
                    </div>
                    <span className="text-sm font-semibold underline underline-offset-2">Details</span>
                </button>
            )}
            {!order && (
                <button
                    type="button"
                    onClick={onOpenOrder}
                    data-nopress
                    className="lg:hidden flex items-center gap-3 px-4 py-3 border-b border-line bg-panel text-left shrink-0"
                >
                    <Icon name="link" size={20} className="text-zinc-600" />
                    <span className="flex-1 min-w-0 text-small text-muted truncate">No order linked to this chat</span>
                    <span className="text-sm font-semibold underline underline-offset-2">Link order</span>
                </button>
            )}

            {/* Messages */}
            <div
                onScroll={(e) => {
                    const el = e.currentTarget;
                    nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
                }}
                className="flex-1 min-h-0 overflow-y-auto bg-panel px-4 md:px-6 py-4"
            >
                {timeline.length === 0 && localMessages.length === 0 && (
                    <div className="h-full flex items-center justify-center text-sm text-muted">No messages yet</div>
                )}
                {timeline.map(({ id, msg, step, ms }, idx) => {
                    const next = timeline[idx + 1]?.msg;
                    const sameNext = msg && next && next.direction === msg.direction;
                    const day = new Date(ms).toDateString();
                    const showDay = day !== lastDay;
                    lastDay = day;
                    const r = msg?.message_id ? reactions[msg.message_id] : null;
                    return (
                        <div key={id}>
                            {showDay && <DayChip label={dayLabel(ms)} />}
                            {step && <StepChip step={step} ms={ms} />}
                            {msg && <Bubble msg={msg} ms={ms} reactions={r} onRetry={onSendText} onOpenPhoto={openPhoto} tight={sameNext} isNew={msg.direction !== 'outbound' && ms > openedAt} />}
                        </div>
                    );
                })}
                {localMessages.map((m) => (
                    <LocalBubble key={m.localId} m={m} onRetry={() => onRetry(m)} />
                ))}
                <div ref={endRef} />
            </div>

            {/* Quick templates + composer */}
            <div className="border-t border-line bg-white shrink-0" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
                <div className="flex gap-2 px-4 md:px-5 pt-3 overflow-x-auto scrollbar-hide">
                    <Chip icon="description" onClick={() => onOpenTemplates(null)}>
                        Templates
                    </Chip>
                    <Chip onClick={() => onOpenTemplates('order_reconfirm_en')}>Reconfirm</Chip>
                    <Chip onClick={() => onOpenTemplates('missing_location')}>Ask address</Chip>
                </div>
                <form onSubmit={submit} className="flex items-end gap-2 px-4 md:px-5 py-3">
                    <textarea
                        ref={inputRef}
                        rows={1}
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                                e.preventDefault();
                                submit();
                            }
                        }}
                        placeholder="Write a reply"
                        aria-label="Write a reply"
                        className="flex-1 resize-none rounded-control border border-line px-3.5 py-3 text-body focus:outline-none focus:border-zinc-400"
                    />
                    <button
                        type="submit"
                        disabled={!draft.trim()}
                        aria-label="Send"
                        className="h-11 w-11 shrink-0 inline-flex items-center justify-center rounded-control bg-primary text-white hover:bg-primary-hover disabled:opacity-40"
                    >
                        <Icon name="send" size={20} />
                    </button>
                </form>
            </div>

            <PhotoViewer
                photos={photos}
                index={photoIndex}
                onIndex={setPhotoIndex}
                onClose={() => setPhotoIndex(null)}
                name={name}
                timeLabel={(p) => `${dayLabel(p.ms)}, ${clockTime(p.ms)}`}
            />
        </div>
    );
}

function Chip({ icon, children, onClick }) {
    return (
        <button
            type="button"
            onClick={onClick}
            className="h-8 px-3 shrink-0 inline-flex items-center gap-1.5 rounded-full bg-surface text-[13px] font-medium hover:bg-zinc-200"
        >
            {icon && <Icon name={icon} size={16} />}
            {children}
        </button>
    );
}

function DayChip({ label }) {
    return (
        <div className="flex justify-center my-3">
            <span className="text-[11px] font-medium text-muted bg-surface rounded-badge px-2 py-0.5">{label}</span>
        </div>
    );
}

// One Bosta step in the chat: "Delivery failed · Customer not answering · 2:48 PM".
function StepChip({ step, ms }) {
    const d = DELIVERY[step.s];
    return (
        <div className="flex justify-center my-3">
            <span
                className={`text-[11px] font-medium text-center rounded-badge px-2 py-0.5 ${d.problem ? '' : 'text-muted bg-surface'}`}
                style={d.problem ? { background: d.bg, color: d.fg } : undefined}
            >
                {[d.label, step.reason, clockTime(ms)].filter(Boolean).join(' · ')}
            </span>
        </div>
    );
}

function Ticks({ status }) {
    if (status === 'failed') return <Icon animate="none" name="error" size={14} className="text-danger" />;
    if (status === 'read') return <Icon animate="none" name="done_all" size={14} className="text-sky-500" />;
    if (status === 'delivered') return <Icon animate="none" name="done_all" size={14} className="text-zinc-400" />;
    if (status === 'pending') return <Icon animate="none" name="schedule" size={13} className="text-zinc-400" />;
    return <Icon animate="none" name="check" size={14} strokeWidth={2} className="text-zinc-400" />;
}

function Bubble({ msg, ms, reactions, onRetry, isNew, onOpenPhoto, tight }) {
    const out = msg.direction === 'outbound';
    const isTemplate = msg.message_type === 'template' && msg.template_name;
    return (
        <div
            className={`flex ${out ? 'justify-end' : 'justify-start'} ${reactions?.length ? 'mb-5' : tight ? 'mb-1' : 'mb-3'} ${isNew ? 'bubble-in from-left' : ''}`}
        >
            <div className="relative max-w-[85%] md:max-w-[70%]">
                <div
                    className={`rounded-card px-3 py-2 text-[15px] leading-5 ${out ? 'bg-primary-soft' : 'bg-white border border-line'}`}
                >
                    {isTemplate && (
                        <div className="flex items-center gap-1 text-[11px] font-semibold tracking-wide text-zinc-500 mb-1">
                            <Icon animate="none" name="description" size={13} />
                            {templateTitle(msg.template_name).toUpperCase()}
                        </div>
                    )}
                    <MessageBody msg={msg} onOpenPhoto={onOpenPhoto} />
                    <div className="flex items-center justify-end gap-1 mt-1 text-[11px] text-muted">
                        <span>{clockTime(ms)}</span>
                        {out && <Ticks status={msg.status || 'sent'} />}
                    </div>
                </div>
                {out && msg.status === 'failed' && (
                    <div className="flex items-center justify-end gap-1.5 mt-1 text-xs">
                        <Icon animate="none" name="error" size={14} className="text-danger" />
                        <span className="font-medium text-danger">Not sent.</span>
                        {failReason(msg) && (
                            <span className="text-muted" title={[msg.error_code, msg.error_title, msg.error_message].filter(Boolean).join(' · ')}>
                                {failReason(msg)}
                            </span>
                        )}
                        {msg.message_type === 'text' && msg.text && (
                            <button type="button" onClick={() => onRetry(msg.text)} className="font-semibold underline underline-offset-2">
                                Try again
                            </button>
                        )}
                    </div>
                )}
                {reactions?.length > 0 && (
                    <div
                        className={`absolute -bottom-3.5 ${out ? 'left-2' : 'right-2'} bg-white rounded-full border border-line px-1.5 py-0.5 text-sm leading-none`}
                    >
                        {[...new Set(reactions)].join('')}
                        {reactions.length > 1 && <span className="text-[11px] text-muted ml-0.5">{reactions.length}</span>}
                    </div>
                )}
            </div>
        </div>
    );
}

function Unavailable({ icon, label }) {
    return (
        <div className="flex items-center gap-2 text-sm text-muted">
            <Icon name={icon} size={18} />
            {label} not available
        </div>
    );
}

function MessageBody({ msg, onOpenPhoto }) {
    const url = msg.media_url;
    switch (msg.message_type) {
        case 'image':
            if (!url) return <Unavailable icon="image" label="Photo" />;
            return (
                <button
                    type="button"
                    onClick={() => onOpenPhoto?.(msg.id)}
                    aria-label="Open photo full screen"
                    data-nopress
                    className="block cursor-zoom-in"
                >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt="Photo from customer" className="rounded-badge max-w-full max-h-80 object-cover" />
                </button>
            );
        case 'sticker':
            if (!url) return <Unavailable icon="image" label="Sticker" />;
            // eslint-disable-next-line @next/next/no-img-element
            return <img src={url} alt="Sticker" className="max-w-[140px] max-h-[140px]" />;
        case 'audio':
        case 'voice':
            if (!url) return <Unavailable icon="chat" label="Voice message" />;
            return (
                <audio controls className="max-w-full">
                    <source src={url} type="audio/ogg" />
                    <source src={url} type="audio/mpeg" />
                </audio>
            );
        case 'video':
            if (!url) return <Unavailable icon="image" label="Video" />;
            return (
                <video controls className="rounded-control max-w-full max-h-80">
                    <source src={url} type="video/mp4" />
                </video>
            );
        case 'document': {
            if (!url) return <Unavailable icon="description" label="Document" />;
            const filename = msg.media_filename?.split('/').pop() || 'Document';
            return (
                <a href={url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 underline">
                    <Icon name="description" size={18} />
                    {filename}
                </a>
            );
        }
        case 'button':
            return (
                <span className="inline-flex items-center gap-1.5 font-medium">
                    <Icon name="check_circle" size={16} className="text-primary" />
                    Tapped: {msg.button_title}
                </span>
            );
        case 'template': {
            const text = getTemplateContent(msg.template_name, msg.variables || {});
            return (
                <div dir="auto" className="whitespace-pre-line break-words">
                    {text}
                </div>
            );
        }
        default:
            return (
                <div dir="auto" className="whitespace-pre-line break-words">
                    {msg.text || `[${msg.message_type || 'message'}]`}
                </div>
            );
    }
}

function LocalBubble({ m, onRetry }) {
    const failed = m.status === 'failed';
    return (
        <div className="flex justify-end mb-2 bubble-in from-right">
            <div className="max-w-[85%] md:max-w-[70%] flex flex-col items-end">
                <div
                    className={`rounded-card px-3 py-2 text-[15px] leading-5 bg-primary-soft ${failed ? 'opacity-70' : ''}`}
                >
                    {m.kind === 'template' && (
                        <div className="flex items-center gap-1 text-[11px] font-semibold tracking-wide text-zinc-500 mb-1">
                            <Icon animate="none" name="description" size={13} />
                            {m.title.toUpperCase()}
                        </div>
                    )}
                    <div dir="auto" className="whitespace-pre-line break-words">
                        {m.text}
                    </div>
                    <div className="flex items-center justify-end gap-1 mt-1 text-[11px] text-muted">
                        <span>{clockTime(m.ts)}</span>
                        <Ticks status={failed ? 'failed' : 'pending'} />
                    </div>
                </div>
                {failed && (
                    <div className="fade-in-up flex items-center gap-1.5 mt-1 text-xs">
                        <Icon animate="none" name="error" size={14} className="text-danger" />
                        <span className="font-medium text-danger">Not sent.</span>
                        <button type="button" onClick={onRetry} className="font-semibold underline underline-offset-2">
                            Try again
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
