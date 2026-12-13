'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { authFetch } from '@/lib/auth-client';
import RequireAuth from '@/components/RequireAuth';
import Icon from '@/components/Icon';
import { Toast } from '@/components/ui';

export default function TemplatesPage() {
    return (
        <RequireAuth>
            <TemplateMaker />
        </RequireAuth>
    );
}

const STATUS_STYLE = {
    APPROVED: { label: 'Approved', bg: '#DCFCE7', fg: '#166534' },
    PENDING: { label: 'In review', bg: '#FEF3C7', fg: '#92400E' },
    IN_APPEAL: { label: 'In appeal', bg: '#FEF3C7', fg: '#92400E' },
    REJECTED: { label: 'Rejected', bg: '#FEE2E2', fg: '#991B1B' },
    PAUSED: { label: 'Paused', bg: '#E4E4E7', fg: '#3F3F46' },
    DISABLED: { label: 'Disabled', bg: '#E4E4E7', fg: '#3F3F46' },
};

const FIELDS = [
    { key: 'name', label: 'Customer name', example: 'Nour' },
    { key: 'order_number', label: 'Order number', example: '4821' },
    { key: 'total', label: 'Total', example: '1,250' },
    { key: 'address', label: 'Address', example: '22 Abbas El Akkad St, Nasr City' },
];

const EMPTY = { name: '', language: 'en', category: 'UTILITY', header: '', body: '', footer: '', buttons: [] };

function slug(s) {
    return s
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 60);
}

function TemplateMaker() {
    const [templates, setTemplates] = useState([]);
    const [state, setState] = useState('loading'); // loading | ready | not_configured | error
    const [errorText, setErrorText] = useState('');
    const [view, setView] = useState('list'); // list | new (phone only)
    const [form, setForm] = useState(EMPTY);
    const [busy, setBusy] = useState(false);
    const [formError, setFormError] = useState('');
    const [toast, setToast] = useState(null);
    const toastTimer = useRef(null);
    useEffect(() => () => clearTimeout(toastTimer.current), []);
    const [selected, setSelected] = useState(null);

    const load = useCallback(async () => {
        try {
            const res = await authFetch('/api/templates');
            const data = await res.json();
            if (res.status === 503) return setState('not_configured');
            if (!res.ok) {
                setErrorText(data.error || 'Could not load templates');
                return setState('error');
            }
            setTemplates(data.templates || []);
            setState('ready');
        } catch {
            setErrorText('Could not load templates');
            setState('error');
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    const set = (patch) => setForm((f) => ({ ...f, ...patch }));

    const usedFields = useMemo(() => {
        const found = new Set([...form.body.matchAll(/\{\{\s*([a-z_]+)\s*\}\}/g)].map((m) => m[1]));
        return FIELDS.filter((f) => found.has(f.key));
    }, [form.body]);

    const fullName = form.name ? `${slug(form.name)}_${form.language}` : '';
    const nameTaken = templates.some((t) => t.name === fullName && t.language.startsWith(form.language));

    const insertField = (key) => set({ body: `${form.body}${form.body && !form.body.endsWith(' ') ? ' ' : ''}{{${key}}}` });

    const submit = async (e) => {
        e.preventDefault();
        setFormError('');
        if (!fullName) return setFormError('Give the template a name.');
        if (nameTaken) return setFormError('A template with this name already exists. Pick another name.');
        if (!form.body.trim()) return setFormError('Write the message.');
        setBusy(true);
        try {
            const res = await authFetch('/api/templates', {
                method: 'POST',
                body: JSON.stringify({
                    name: fullName,
                    language: form.language,
                    category: form.category,
                    header: form.header,
                    body: form.body,
                    footer: form.footer,
                    buttons: form.buttons,
                    examples: Object.fromEntries(FIELDS.map((f) => [f.key, f.example])),
                }),
            });
            const data = await res.json();
            if (!res.ok) {
                setFormError(data.error || 'Meta refused the template.');
                return;
            }
            setToast(`Sent to Meta. Status: ${STATUS_STYLE[data.status]?.label || data.status}`);
            clearTimeout(toastTimer.current);
            toastTimer.current = setTimeout(() => setToast(null), 3000);
            setForm(EMPTY);
            setView('list');
            load();
        } catch {
            setFormError('Could not reach the server. Try again.');
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="h-dvh flex flex-col bg-white">
            <header
                className="flex items-center gap-3 px-3 md:px-6 h-16 border-b border-line shrink-0"
                style={{ paddingTop: 'env(safe-area-inset-top)' }}
            >
                {view === 'new' ? (
                    <button
                        type="button"
                        onClick={() => setView('list')}
                        aria-label="Back to templates"
                        className="md:hidden h-10 w-10 inline-flex items-center justify-center rounded-full hover:bg-surface"
                    >
                        <Icon name="arrow_back" size={22} />
                    </button>
                ) : null}
                <Link
                    href="/dashboard"
                    aria-label="Back to inbox"
                    className={`${view === 'new' ? 'hidden md:inline-flex' : 'inline-flex'} h-10 w-10 items-center justify-center rounded-full hover:bg-surface`}
                >
                    <Icon name="arrow_back" size={22} />
                </Link>
                <h1 className="text-lg font-semibold flex-1">{view === 'new' ? 'New template' : 'Templates'}</h1>
                {view === 'list' && state === 'ready' && (
                    <button
                        type="button"
                        onClick={() => setView('new')}
                        className="md:hidden h-9 px-3 rounded-control bg-primary text-white text-sm font-semibold"
                    >
                        New template
                    </button>
                )}
            </header>

            {state === 'loading' && <div className="flex-1 flex items-center justify-center text-sm text-muted">Loading templates…</div>}
            {state === 'not_configured' && <NotConfigured />}
            {state === 'error' && (
                <div className="flex-1 flex flex-col items-center justify-center gap-3 text-sm">
                    <span className="flex items-center gap-1.5 text-danger font-medium">
                        <Icon name="error" size={16} />
                        {errorText}
                    </span>
                    <button type="button" onClick={load} className="font-semibold underline">
                        Try again
                    </button>
                </div>
            )}

            {state === 'ready' && (
                <div className="flex-1 min-h-0 flex">
                    {/* Existing templates */}
                    <section
                        className={`${view === 'new' ? 'hidden md:flex' : 'flex'} w-full md:w-[340px] lg:w-[380px] shrink-0 flex-col border-r border-line min-h-0`}
                    >
                        <div className="px-4 py-3 text-[11px] font-semibold tracking-wide text-muted">
                            {templates.length} TEMPLATES ON META
                        </div>
                        <ul className="flex-1 overflow-y-auto">
                            {templates.map((t) => {
                                const s = STATUS_STYLE[t.status] || { label: t.status, bg: '#E4E4E7', fg: '#3F3F46' };
                                const open = selected === t.id;
                                return (
                                    <li key={t.id} className="border-b border-line">
                                        <button
                                            type="button"
                                            onClick={() => setSelected(open ? null : t.id)}
                                            className="w-full text-left px-4 py-3 hover:bg-panel"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="font-medium text-sm truncate">{t.name}</span>
                                                <span
                                                    className="trim h-5 px-1.5 rounded-badge text-[11px] font-medium inline-flex items-center whitespace-nowrap"
                                                    style={{ background: s.bg, color: s.fg }}
                                                >
                                                    <span>{s.label}</span>
                                                </span>
                                            </div>
                                            <div className="text-xs text-muted mt-0.5">
                                                {t.language.startsWith('ar') ? 'Arabic' : 'English'} ·{' '}
                                                {t.category === 'MARKETING' ? 'Marketing' : 'Utility'}
                                            </div>
                                            {open && (
                                                <div
                                                    dir="auto"
                                                    className="mt-2 rounded-control bg-surface p-3 text-[13px] leading-5 whitespace-pre-line"
                                                >
                                                    {t.header && <div className="font-semibold mb-1">{t.header}</div>}
                                                    {t.body}
                                                    {t.footer && <div className="text-muted mt-1 text-xs">{t.footer}</div>}
                                                    {t.rejectedReason && (
                                                        <div className="mt-2 text-xs text-danger font-medium">
                                                            Rejected: {t.rejectedReason.replace(/_/g, ' ').toLowerCase()}
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    </section>

                    {/* Editor + preview */}
                    <section className={`${view === 'new' ? 'flex push-in' : 'hidden md:flex'} flex-1 min-w-0 min-h-0 overflow-y-auto`}>
                        <form onSubmit={submit} className="w-full flex flex-col xl:flex-row gap-8 p-4 md:p-8">
                            <div className="flex-1 max-w-xl flex flex-col gap-5">
                                <h2 className="hidden md:block text-[22px] font-semibold">New template</h2>

                                <Field label="Name" hint={fullName ? `Saved as ${fullName}` : 'Short, so you can find it later.'}>
                                    <input
                                        value={form.name}
                                        onChange={(e) => set({ name: e.target.value })}
                                        placeholder="Order delayed"
                                        className="h-11 rounded-control border border-line px-3.5 outline-none focus:border-zinc-900"
                                    />
                                </Field>

                                <Field label="Language">
                                    <Segmented
                                        value={form.language}
                                        onChange={(language) => set({ language })}
                                        options={[
                                            { value: 'en', label: 'English' },
                                            { value: 'ar', label: 'العربية' },
                                        ]}
                                    />
                                </Field>

                                <Field
                                    label="Type"
                                    hint={
                                        form.category === 'UTILITY'
                                            ? 'Order updates and questions about an order. Cheaper per message.'
                                            : 'Offers and promos. Meta charges more and customers can mute these.'
                                    }
                                >
                                    <Segmented
                                        value={form.category}
                                        onChange={(category) => set({ category })}
                                        options={[
                                            { value: 'UTILITY', label: 'Order update' },
                                            { value: 'MARKETING', label: 'Marketing' },
                                        ]}
                                    />
                                </Field>

                                <Field label="Title (optional)" hint={`${form.header.length}/60`}>
                                    <input
                                        dir="auto"
                                        maxLength={60}
                                        value={form.header}
                                        onChange={(e) => set({ header: e.target.value })}
                                        className="h-11 rounded-control border border-line px-3.5 outline-none focus:border-zinc-900"
                                    />
                                </Field>

                                <Field label="Message" hint={`${form.body.length}/1024`}>
                                    <textarea
                                        dir="auto"
                                        rows={6}
                                        maxLength={1024}
                                        value={form.body}
                                        onChange={(e) => set({ body: e.target.value })}
                                        placeholder="Hi {{name}}, your order #BUT{{order_number}} is running a day late. Sorry for the wait."
                                        className="rounded-control border border-line px-3.5 py-3 leading-6 outline-none focus:border-zinc-900 resize-y"
                                    />
                                    <div className="flex flex-wrap gap-2 mt-2">
                                        {FIELDS.map((f) => (
                                            <button
                                                key={f.key}
                                                type="button"
                                                onClick={() => insertField(f.key)}
                                                className="h-8 px-3 rounded-full bg-surface text-[13px] font-medium hover:bg-zinc-200"
                                            >
                                                + {f.label}
                                            </button>
                                        ))}
                                    </div>
                                    {usedFields.length > 0 && (
                                        <p className="mt-2 text-xs text-muted">
                                            Templates with fields are filled in by the order automation. The inbox can only send
                                            templates without fields by hand for now.
                                        </p>
                                    )}
                                </Field>

                                <Field label="Footer (optional)" hint={`${form.footer.length}/60`}>
                                    <input
                                        dir="auto"
                                        maxLength={60}
                                        value={form.footer}
                                        onChange={(e) => set({ footer: e.target.value })}
                                        placeholder="Lazybut"
                                        className="h-11 rounded-control border border-line px-3.5 outline-none focus:border-zinc-900"
                                    />
                                </Field>

                                <Field label="Reply buttons (optional)" hint="Up to 3. The customer taps one to answer.">
                                    <div className="flex flex-col gap-2">
                                        {form.buttons.map((b, i) => (
                                            <div key={i} className="flex gap-2">
                                                <input
                                                    dir="auto"
                                                    maxLength={25}
                                                    value={b}
                                                    onChange={(e) =>
                                                        set({ buttons: form.buttons.map((x, j) => (j === i ? e.target.value : x)) })
                                                    }
                                                    placeholder={i === 0 ? 'Yes, confirm' : 'Button text'}
                                                    className="flex-1 h-11 rounded-control border border-line px-3.5 outline-none focus:border-zinc-900"
                                                />
                                                <button
                                                    type="button"
                                                    aria-label="Remove button"
                                                    onClick={() => set({ buttons: form.buttons.filter((_, j) => j !== i) })}
                                                    className="h-11 w-11 inline-flex items-center justify-center rounded-control border border-line hover:bg-surface"
                                                >
                                                    <Icon name="close" size={18} />
                                                </button>
                                            </div>
                                        ))}
                                        {form.buttons.length < 3 && (
                                            <button
                                                type="button"
                                                onClick={() => set({ buttons: [...form.buttons, ''] })}
                                                className="h-11 rounded-control border border-dashed border-zinc-300 text-sm font-medium hover:bg-panel"
                                            >
                                                + Add button
                                            </button>
                                        )}
                                    </div>
                                </Field>

                                {formError && (
                                    <p className="flex items-center gap-1.5 text-sm font-medium text-danger">
                                        <Icon name="error" size={16} />
                                        {formError}
                                    </p>
                                )}

                                <div className="flex flex-col gap-2">
                                    <button
                                        type="submit"
                                        disabled={busy}
                                        className="h-12 rounded-control bg-primary text-white font-semibold hover:bg-primary-hover disabled:opacity-60"
                                    >
                                        {busy ? 'Sending…' : 'Send to Meta for review'}
                                    </button>
                                    <p className="text-xs text-muted text-center">
                                        Meta usually reviews in a few minutes, sometimes up to 24 hours. Once approved it shows up
                                        in the Templates picker.
                                    </p>
                                </div>
                            </div>

                            <div className="xl:w-[340px] shrink-0 xl:sticky xl:top-0 self-start">
                                <div className="text-[11px] font-semibold tracking-wide text-muted mb-2">PREVIEW</div>
                                <Preview form={form} />
                            </div>
                        </form>
                    </section>
                </div>
            )}

            <Toast text={toast} />
        </div>
    );
}

function Field({ label, hint, children }) {
    return (
        <div className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">{label}</span>
            {children}
            {hint && <span className="text-xs text-muted">{hint}</span>}
        </div>
    );
}

function Segmented({ value, onChange, options }) {
    return (
        <div className="inline-flex p-1 rounded-control bg-surface self-start">
            {options.map((o) => (
                <button
                    key={o.value}
                    type="button"
                    onClick={() => onChange(o.value)}
                    className={`h-8 px-3.5 rounded-control text-sm font-medium ${value === o.value ? 'bg-white shadow-sm' : 'text-muted'}`}
                >
                    {o.label}
                </button>
            ))}
        </div>
    );
}

function fillExamples(text) {
    return FIELDS.reduce((t, f) => t.split(`{{${f.key}}}`).join(f.example), text);
}

function Preview({ form }) {
    const rtl = form.language === 'ar';
    const empty = !form.body && !form.header;
    return (
        <div className="rounded-sheet bg-[#EFEAE2] p-4 min-h-[200px]">
            <div className="max-w-[300px]">
                <div className="rounded-card rounded-tl-sm bg-white px-3 py-2 shadow-sm" dir={rtl ? 'rtl' : 'ltr'}>
                    {empty ? (
                        <span className="text-sm text-muted">Your message shows here.</span>
                    ) : (
                        <>
                            {form.header && <div className="font-semibold text-[15px] mb-1">{fillExamples(form.header)}</div>}
                            <div className="text-[15px] leading-5 whitespace-pre-line break-words">{fillExamples(form.body)}</div>
                            {form.footer && <div className="text-xs text-muted mt-1.5">{form.footer}</div>}
                        </>
                    )}
                    <div className="text-[11px] text-muted text-right mt-1">9:41 PM</div>
                </div>
                {form.buttons.filter(Boolean).map((b, i) => (
                    <div
                        key={i}
                        className="mt-1 rounded-card bg-white text-center py-2 text-[15px] font-medium text-[#0284C7] shadow-sm"
                    >
                        {b}
                    </div>
                ))}
            </div>
        </div>
    );
}

function NotConfigured() {
    return (
        <div className="flex-1 flex items-center justify-center p-6">
            <div className="max-w-md rounded-card border border-line p-6">
                <Icon name="lock" size={28} className="text-zinc-400" />
                <h2 className="mt-3 text-lg font-semibold">Connect Meta first</h2>
                <p className="mt-1 text-sm text-muted leading-6">
                    The template maker talks to Meta directly. Add these two values in Vercel, under Settings, Environment
                    Variables, then redeploy:
                </p>
                <ul className="mt-3 text-sm flex flex-col gap-1 font-mono">
                    <li>WHATSAPP_BUSINESS_ACCOUNT_ID</li>
                    <li>WHATSAPP_ACCESS_TOKEN</li>
                </ul>
                <p className="mt-3 text-sm text-muted leading-6">
                    The Railway app already uses the same token. The account ID is in Meta Business Suite, WhatsApp Manager.
                </p>
            </div>
        </div>
    );
}
