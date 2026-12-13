'use client';

import { useEffect, useState } from 'react';

// Keeps something mounted while its exit plays. While open is true it
// renders with data-state="open"; once open turns false it renders with
// data-state="closed" for `exitMs`, then unmounts. The CSS in globals.css
// does the moving, so reopening halfway through a close just reverses.
export function usePresence(open, exitMs = 260) {
    const [mounted, setMounted] = useState(open);
    // Adjusting state while rendering is the React way to follow a prop.
    if (open && !mounted) setMounted(true);

    useEffect(() => {
        if (open || !mounted) return;
        const t = setTimeout(() => setMounted(false), exitMs);
        return () => clearTimeout(t);
    }, [open, mounted, exitMs]);

    return { mounted: open || mounted, state: open ? 'open' : 'closed' };
}

// Backdrop plus a panel that is a bottom sheet on phones and, with
// `modalOnDesktop`, a centered modal from 768px up.
export default function Overlay({ open, onClose, modalOnDesktop = false, className = '', rootClassName = '', label, children }) {
    const { mounted, state } = usePresence(open, 260);

    useEffect(() => {
        if (!open) return;
        const onKey = (e) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open, onClose]);

    if (!mounted) return null;
    return (
        <div
            data-state={state}
            className={`ov-root fixed inset-0 z-40 flex items-end justify-center ${modalOnDesktop ? 'md:items-center' : ''} ${rootClassName}`}
        >
            <div data-state={state} className="ov-backdrop absolute inset-0 bg-black/40" onClick={onClose} />
            <div
                role="dialog"
                aria-modal="true"
                aria-label={label}
                data-state={state}
                className={`ov-sheet ${modalOnDesktop ? 'ov-modal-md md:shadow-float' : ''} relative w-full max-h-[90vh] bg-white rounded-t-sheet ${className}`}
            >
                {children}
            </div>
        </div>
    );
}
