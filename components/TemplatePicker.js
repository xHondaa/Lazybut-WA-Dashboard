'use client';

import { useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { getTemplateContent } from '@/lib/templates';

// Templates the dashboard sends by hand. These three were already sent from
// the old quick buttons, so we know Meta accepts them with no variables.
export const BUILT_IN_TEMPLATES = [
    { id: 'order_reconfirm_en', title: 'Reconfirm order', icon: 'replay', language: 'en' },
    { id: 'missing_location', title: 'Ask for address again', icon: 'location_on', language: 'en' },
    { id: 'order_returned_en', title: 'Order returned', icon: 'assignment_return', language: 'en' },
];

function previewFor(t) {
    if (t.body) return t.body;
    return getTemplateContent(t.id);
}

export default function TemplatePicker({ open, initialId, customerName, extraTemplates = [], onClose, onSend }) {
    const all = useMemo(() => [...BUILT_IN_TEMPLATES, ...extraTemplates], [extraTemplates]);
    const languages = useMemo(() => [...new Set(all.map((t) => t.language))], [all]);
    const start = all.find((t) => t.id === initialId) || all[0];
    const [lang, setLang] = useState(start?.language || 'en');
    const [selected, setSelected] = useState(start?.id);

    useEffect(() => {
        if (!open) return;
        const onKey = (e) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open, onClose]);

    if (!open) return null;

    const list = all.filter((t) => t.language === lang);
    const current = all.find((t) => t.id === selected);

    return (
        <div className="fixed inset-0 z-40 flex items-end md:items-center justify-center">
            <div className="absolute inset-0 bg-black/40 animate-fade" onClick={onClose} />
            <div
                role="dialog"
                aria-modal="true"
                aria-label="Send a template"
                className="relative w-full md:w-[480px] max-h-[90vh] flex flex-col bg-white rounded-t-2xl md:rounded-2xl animate-sheet md:animate-fade"
            >
                <div className="md:hidden flex justify-center pt-2">
                    <div className="h-1 w-9 rounded-full bg-zinc-300" />
                </div>
                <div className="flex items-center justify-between px-5 pt-4 pb-3">
                    <h2 className="text-xl font-semibold">Send a template</h2>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close"
                        className="h-9 w-9 inline-flex items-center justify-center rounded-full border border-line hover:bg-surface"
                    >
                        <Icon name="close" size={18} />
                    </button>
                </div>

                {languages.length > 1 && (
                    <div className="flex gap-2 px-5 pb-3">
                        {languages.map((l) => (
                            <button
                                key={l}
                                type="button"
                                onClick={() => setLang(l)}
                                className={`h-8 px-3 rounded-full text-sm font-medium ${lang === l ? 'bg-zinc-900 text-white' : 'bg-surface text-foreground'}`}
                            >
                                {l === 'ar' ? 'العربية' : 'English'}
                            </button>
                        ))}
                    </div>
                )}

                <div className="flex-1 overflow-y-auto px-5 pb-3 flex flex-col gap-2">
                    {list.map((t) => {
                        const isOn = t.id === selected;
                        return (
                            <button
                                key={t.id}
                                type="button"
                                onClick={() => setSelected(t.id)}
                                className={`text-left rounded-xl border p-3 transition-colors ${isOn ? 'border-primary border-[1.5px]' : 'border-line hover:bg-panel'}`}
                            >
                                <div className="flex items-center gap-2.5">
                                    <Icon name={t.icon || 'description'} size={18} className="text-zinc-600" />
                                    <span className="flex-1 text-sm font-medium">{t.title}</span>
                                    <Icon
                                        name={isOn ? 'radio_button_checked' : 'radio_button_unchecked'}
                                        size={20}
                                        className={isOn ? 'text-primary' : 'text-zinc-300'}
                                    />
                                </div>
                                {isOn && (
                                    <div
                                        dir={t.language === 'ar' ? 'rtl' : 'ltr'}
                                        className="mt-2.5 rounded-lg bg-surface p-3 text-[13px] leading-5 whitespace-pre-line text-zinc-700"
                                    >
                                        {previewFor(t)}
                                    </div>
                                )}
                            </button>
                        );
                    })}
                </div>

                <div className="px-5 pt-2 pb-5" style={{ paddingBottom: 'max(20px, env(safe-area-inset-bottom))' }}>
                    <button
                        type="button"
                        disabled={!current}
                        onClick={() => current && onSend(current)}
                        className="w-full h-12 rounded-[10px] bg-primary text-white font-semibold hover:bg-primary-hover disabled:opacity-50"
                    >
                        Send to {customerName || 'customer'}
                    </button>
                </div>
            </div>
        </div>
    );
}
