'use client';

import { useEffect, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import { Avatar } from '@/components/ui';
import { usePresence } from '@/components/Overlay';

const MIN = 1;
const MAX = 4;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Full-screen viewer for customer photos in one chat. Black overlay, photo
// scaled to fit, arrows and ← → to browse, Esc / X / click outside to close,
// wheel, pinch or double-click to zoom, drag to pan while zoomed.
export default function PhotoViewer({ photos, index, onIndex, onClose, name, timeLabel }) {
    const open = index !== null && index >= 0;
    const { mounted, state } = usePresence(open, 180);
    // Keep the last photo on screen while the viewer fades out.
    const [lastIndex, setLastIndex] = useState(index);
    if (open && index !== lastIndex) setLastIndex(index);
    const i = open ? index : lastIndex;
    const photo = photos[i];

    const [view, setView] = useState({ scale: 1, x: 0, y: 0 });
    const [viewFor, setViewFor] = useState(i);
    if (viewFor !== i) {
        setViewFor(i);
        setView({ scale: 1, x: 0, y: 0 });
    }

    const closeRef = useRef(null);
    const pointers = useRef(new Map());
    const pinch = useRef(null);
    const drag = useRef(null);
    const moved = useRef(false);

    const count = photos.length;
    const go = (d) => count > 1 && onIndex((i + d + count) % count);

    useEffect(() => {
        if (!open) return;
        const before = document.activeElement;
        const overflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        closeRef.current?.focus();
        return () => {
            document.body.style.overflow = overflow;
            before?.focus?.();
        };
    }, [open]);

    useEffect(() => {
        if (!open) return;
        const onKey = (e) => {
            if (e.key === 'Escape') onClose();
            else if (e.key === 'ArrowRight') go(1);
            else if (e.key === 'ArrowLeft') go(-1);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    });

    if (!mounted || !photo) return null;

    const zoomTo = (scale, x = 0, y = 0) => {
        const s = clamp(scale, MIN, MAX);
        setView(s === 1 ? { scale: 1, x: 0, y: 0 } : { scale: s, x, y });
    };

    const onWheel = (e) => {
        const s = clamp(view.scale * (e.deltaY < 0 ? 1.15 : 1 / 1.15), MIN, MAX);
        zoomTo(s, view.x, view.y);
    };

    const onPointerDown = (e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        moved.current = false;
        if (pointers.current.size === 2) {
            const [a, b] = [...pointers.current.values()];
            pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), scale: view.scale };
            drag.current = null;
        } else if (view.scale > 1) {
            drag.current = { sx: e.clientX, sy: e.clientY, x: view.x, y: view.y };
        }
    };
    const onPointerMove = (e) => {
        if (!pointers.current.has(e.pointerId)) return;
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pinch.current && pointers.current.size === 2) {
            const [a, b] = [...pointers.current.values()];
            const dist = Math.hypot(a.x - b.x, a.y - b.y);
            moved.current = true;
            zoomTo(pinch.current.scale * (dist / pinch.current.dist), view.x, view.y);
        } else if (drag.current) {
            const dx = e.clientX - drag.current.sx;
            const dy = e.clientY - drag.current.sy;
            if (Math.abs(dx) + Math.abs(dy) > 3) moved.current = true;
            setView((v) => ({ ...v, x: drag.current.x + dx, y: drag.current.y + dy }));
        }
    };
    const onPointerUp = (e) => {
        pointers.current.delete(e.pointerId);
        if (pointers.current.size < 2) pinch.current = null;
        if (pointers.current.size === 0) drag.current = null;
    };

    const zoomed = view.scale > 1;

    return (
        <div
            data-state={state}
            role="dialog"
            aria-modal="true"
            aria-label={`Photo ${i + 1} of ${count}`}
            className="viewer ov-root fixed inset-0 z-50 flex flex-col bg-zinc-950/95 text-white"
            style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
            <div className="flex items-center gap-3 px-4 md:px-5 h-16 shrink-0">
                <Avatar name={name} size={36} />
                <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                    <span className="text-[15px] leading-5 font-semibold truncate">{name}</span>
                    <span className="text-[13px] leading-[18px] text-zinc-400 truncate">{timeLabel(photo)}</span>
                </div>
                <a
                    href={photo.url}
                    download
                    target="_blank"
                    rel="noopener noreferrer"
                    data-press
                    aria-label="Save photo"
                    className="h-9 px-3 rounded-control bg-white/10 hover:bg-white/15 inline-flex items-center gap-1.5 text-[13px] font-medium"
                >
                    <Icon name="download" size={18} />
                    <span className="hidden sm:inline">Save</span>
                </a>
                <a
                    href={photo.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-press
                    aria-label="Open original"
                    className="h-9 px-3 rounded-control bg-white/10 hover:bg-white/15 inline-flex items-center gap-1.5 text-[13px] font-medium"
                >
                    <Icon name="open_in_new" size={18} />
                    <span className="hidden sm:inline">Open original</span>
                </a>
                <button
                    ref={closeRef}
                    type="button"
                    onClick={onClose}
                    aria-label="Close photo"
                    className="h-9 w-9 rounded-full bg-white/10 hover:bg-white/15 inline-flex items-center justify-center"
                >
                    <Icon name="close" size={18} />
                </button>
            </div>

            <div
                className="relative flex-1 min-h-0 flex items-center justify-center gap-6 px-4 md:px-5 overflow-hidden"
                onClick={(e) => e.target === e.currentTarget && onClose()}
            >
                {count > 1 && (
                    <button
                        type="button"
                        onClick={() => go(-1)}
                        aria-label="Previous photo"
                        className="hidden md:inline-flex h-11 w-11 shrink-0 rounded-full bg-white/10 hover:bg-white/15 items-center justify-center"
                    >
                        <Icon name="arrow_back" size={20} />
                    </button>
                )}
                <div
                    className="relative h-full flex-1 min-w-0 flex items-center justify-center"
                    onClick={(e) => e.target === e.currentTarget && onClose()}
                >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        key={photo.url}
                        src={photo.url}
                        alt={`Photo from ${name}`}
                        draggable={false}
                        onWheel={onWheel}
                        onPointerDown={onPointerDown}
                        onPointerMove={onPointerMove}
                        onPointerUp={onPointerUp}
                        onPointerCancel={onPointerUp}
                        onDoubleClick={() => (zoomed ? zoomTo(1) : zoomTo(2))}
                        className={`viewer-img max-h-full max-w-full object-contain rounded-badge select-none ${zoomed ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'}`}
                        style={{
                            transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
                            touchAction: 'none',
                        }}
                    />
                </div>
                {count > 1 && (
                    <button
                        type="button"
                        onClick={() => go(1)}
                        aria-label="Next photo"
                        className="hidden md:inline-flex h-11 w-11 shrink-0 rounded-full bg-white/10 hover:bg-white/15 items-center justify-center"
                    >
                        <Icon name="arrow_forward" size={20} />
                    </button>
                )}
            </div>

            <div className="shrink-0 flex flex-col items-center gap-2 px-4 pt-3 pb-5">
                {count > 1 && (
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => go(-1)}
                            aria-label="Previous photo"
                            className="md:hidden h-11 w-11 rounded-full bg-white/10 inline-flex items-center justify-center"
                        >
                            <Icon name="arrow_back" size={20} />
                        </button>
                        <span className="text-[13px] leading-[18px] text-zinc-300 tabular-nums">
                            {i + 1} of {count} photos in this chat
                        </span>
                        <button
                            type="button"
                            onClick={() => go(1)}
                            aria-label="Next photo"
                            className="md:hidden h-11 w-11 rounded-full bg-white/10 inline-flex items-center justify-center"
                        >
                            <Icon name="arrow_forward" size={20} />
                        </button>
                    </div>
                )}
                <span className="hidden md:block text-[11px] leading-[14px] text-zinc-500">
                    Esc or click outside to close · ← → to browse · scroll or double-click to zoom
                </span>
            </div>
        </div>
    );
}
