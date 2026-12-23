'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useOrderLinks } from '@/lib/order-links';
import { phoneKey } from '@/lib/phone';
import { isProblem, useDeliveries, useDelivery } from '@/lib/deliveries';
import { authFetch, signOut } from '@/lib/auth-client';
import { getTemplateContent } from '@/lib/templates';
import RequireAuth from '@/components/RequireAuth';
import InboxList from '@/components/InboxList';
import ChatThread, { useThreadMessages } from '@/components/ChatThread';
import OrderPanel from '@/components/OrderPanel';
import TemplatePicker, { BUILT_IN_TEMPLATES } from '@/components/TemplatePicker';
import Icon from '@/components/Icon';
import Overlay from '@/components/Overlay';
import { Toast } from '@/components/ui';
import { lastWrittenMessage, messageMillis, orderNumber, orderStatus, previewText, templateTitle, toMillis, unreadCount } from '@/lib/inbox';

export default function DashboardPage() {
    return (
        <RequireAuth>
            <Dashboard />
        </RequireAuth>
    );
}

const RECENT_MESSAGES = 1000;

function useNotifications() {
    const [on, setOn] = useState(
        () => typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted',
    );
    const toggle = async () => {
        if (!('Notification' in window)) return;
        if (Notification.permission === 'default') {
            const p = await Notification.requestPermission();
            setOn(p === 'granted');
        } else {
            setOn(Notification.permission === 'granted');
        }
    };
    return [on, toggle];
}

// Live order details from Shopify, cached per order number for this visit.
const shopifyCache = new Map();

function fetchShopifyOrder(number) {
    if (!shopifyCache.has(number)) {
        const p = authFetch(`/api/order?number=${number}`)
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null);
        shopifyCache.set(number, p);
        // Don't cache failures, so the next open tries again.
        p.then((d) => !d && shopifyCache.delete(number));
    }
    return shopifyCache.get(number);
}

function useShopifyOrder(number) {
    const [state, setState] = useState({ number: null, data: null });
    useEffect(() => {
        if (!number) return;
        let alive = true;
        fetchShopifyOrder(number).then((data) => alive && setState({ number, data }));
        return () => {
            alive = false;
        };
    }, [number]);
    return state.number === number ? state.data : null;
}

function Dashboard() {
    const [orderConvs, setOrderConvs] = useState([]);
    const [loadingOrders, setLoadingOrders] = useState(true);
    const [recentByPhone, setRecentByPhone] = useState({});
    const [selectedPhone, setSelectedPhone] = useState(null);
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState('all');
    const [picker, setPicker] = useState({ open: false, initialId: null, n: 0 });
    const [orderSheet, setOrderSheet] = useState(false);
    // The inbox slides in only after "back", never on first load.
    const [cameBack, setCameBack] = useState(false);
    const [localByPhone, setLocalByPhone] = useState({});
    const [toast, setToast] = useState(null);
    const [approvedTemplates, setApprovedTemplates] = useState([]);
    const [notifyOn, toggleNotify] = useNotifications();
    const toastTimer = useRef(null);
    useEffect(() => () => clearTimeout(toastTimer.current), []);

    const showToast = useCallback((text, tone = 'success') => {
        clearTimeout(toastTimer.current);
        setToast({ text, tone });
        toastTimer.current = setTimeout(() => setToast(null), 2800);
    }, []);

    // Orders, grouped by phone, live. Newest order first.
    useEffect(
        () =>
            onSnapshot(
                query(collection(db, 'orders'), orderBy('confirmation_sent_at', 'desc'), limit(500)),
                (snap) => {
                    const groups = {};
                    snap.docs.forEach((d) => {
                        const o = { id: d.id, ...d.data() };
                        const phone = phoneKey(o.phone_e164);
                        if (!phone) return;
                        if (!groups[phone]) {
                            groups[phone] = { phone, phone_e164: `+${phone}`, name: o.name, orders: [], latestOrder: o };
                        }
                        groups[phone].orders.push(o);
                    });
                    setOrderConvs(Object.values(groups));
                    setLoadingOrders(false);
                },
                (err) => {
                    console.error('Orders listener failed:', err);
                    setLoadingOrders(false);
                },
            ),
        [],
    );

    // Latest messages, live. Drives previews, unread counts and alerts.
    // A chat whose messages fall outside this window can't show as "Needs reply".
    useEffect(() => {
        let first = true;
        return onSnapshot(
            query(collection(db, 'whatsappMessages'), orderBy('timestamp', 'desc'), limit(RECENT_MESSAGES)),
            (snap) => {
                const map = {};
                snap.docs.forEach((d) => {
                    const m = { id: d.id, ...d.data() };
                    const phone = phoneKey(m.customer);
                    if (!phone) return;
                    (map[phone] ||= []).push(m);
                });
                setRecentByPhone(map);

                const skip = first;
                first = false;
                if (skip || !('Notification' in window) || Notification.permission !== 'granted') return;
                snap.docChanges().forEach((ch) => {
                    if (ch.type !== 'added') return;
                    const m = ch.doc.data();
                    if (m.direction !== 'inbound' || m.message_type === 'reaction') return;
                    const phone = phoneKey(m.customer);
                    // Mobile Chrome throws on `new Notification`; ignore it there.
                    try {
                        new Notification('New WhatsApp message', {
                            body: `From +${phone}: ${previewText(m).slice(0, 100)}`,
                            icon: '/favicon.ico',
                            tag: phone,
                        });
                    } catch {
                        /* not supported on this device */
                    }
                });
            },
            (err) => console.error('Recent messages listener failed:', err),
        );
    }, []);

    // Templates approved by Meta (made in the template maker or elsewhere).
    // Only ones with no {{fields}} can be sent by hand for now.
    useEffect(() => {
        (async () => {
            try {
                const res = await authFetch('/api/templates');
                if (!res.ok) return;
                const { templates } = await res.json();
                const builtIn = new Set(BUILT_IN_TEMPLATES.map((t) => t.id));
                setApprovedTemplates(
                    (templates || [])
                        .filter((t) => t.status === 'APPROVED' && !t.body.includes('{{') && !builtIn.has(t.name))
                        .filter((t) => !t.name.startsWith('order_confirmation'))
                        .map((t) => ({
                            id: t.name,
                            title:
                                templateTitle(t.name) !== 'Template'
                                    ? templateTitle(t.name)
                                    : t.name.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()),
                            icon: 'description',
                            language: t.language.startsWith('ar') ? 'ar' : 'en',
                            languageCode: t.language,
                            body: [t.header, t.body, t.footer].filter(Boolean).join('\n\n'),
                        })),
                );
            } catch {
                /* template list is optional */
            }
        })();
    }, []);

    const orderLinks = useOrderLinks();
    const deliveries = useDeliveries();

    const allConvs = useMemo(() => {
        const known = new Set(orderConvs.map((c) => c.phone));
        const orderless = Object.keys(recentByPhone)
            .filter((p) => !known.has(p))
            .map((p) => ({ phone: p, phone_e164: `+${p}`, name: null, orders: [], latestOrder: null }));

        // An order linked by hand replaces the phone match. Use the Firebase
        // order when we have it; otherwise just the number, and Shopify fills in the rest.
        const allOrders = orderConvs.flatMap((c) => c.orders);
        const withLink = (c) => {
            const link = orderLinks[c.phone];
            if (!link?.order_number) return c;
            const n = String(link.order_number);
            const found = allOrders.find((o) => orderNumber(o) === n);
            const o = found ? { ...found, manual_link: link } : { id: `link-${n}`, order_number: n, manual_link: link };
            return {
                ...c,
                name: c.name || found?.name || null,
                latestOrder: o,
                orders: [o, ...c.orders.filter((x) => orderNumber(x) !== n)],
            };
        };
        return [...orderConvs, ...orderless].map(withLink);
    }, [orderConvs, recentByPhone, orderLinks]);

    const selectedConv = allConvs.find((c) => c.phone === selectedPhone) || null;
    const threadMessages = useThreadMessages(selectedPhone);

    const rows = useMemo(() => {
        return allConvs.map((c) => {
            const msgs = (c.phone === selectedPhone && threadMessages.length ? threadMessages : recentByPhone[c.phone]) || [];
            const visible = msgs.filter((m) => m.message_type !== 'reaction');
            const last = visible.reduce((a, b) => (!a || messageMillis(b) > messageMillis(a) ? b : a), null);
            const written = lastWrittenMessage(msgs);
            const orderNum = orderNumber(c.latestOrder);
            return {
                ...c,
                orderNum,
                delivery: (orderNum && deliveries[orderNum]) || null,
                status: orderStatus(c.latestOrder, msgs),
                unread: unreadCount(msgs),
                lastAt: last ? messageMillis(last) : toMillis(c.latestOrder?.confirmation_sent_at),
                lastMessage: last
                    ? { text: previewText(last), direction: last.direction, status: last.status }
                    : null,
                written: written
                    ? { text: previewText(written), direction: 'inbound', at: messageMillis(written) }
                    : null,
            };
        });
    }, [allConvs, recentByPhone, selectedPhone, threadMessages, deliveries]);

    const counts = useMemo(
        () => ({
            needs_reply: rows.filter((r) => r.unread > 0).length,
            problems: rows.filter((r) => isProblem(r.delivery)).length,
        }),
        [rows],
    );

    const visibleRows = useMemo(() => {
        const s = search.trim().toLowerCase();
        const digits = s.replace(/\D/g, '');
        return rows
            .filter((r) => {
                if (filter === 'wrote' && !r.written) return false;
                if (filter === 'needs_reply' && !r.unread) return false;
                if (filter === 'problems' && !isProblem(r.delivery)) return false;
                if (filter === 'no_order' && r.latestOrder) return false;
                if (!s) return true;
                return (
                    (r.name || '').toLowerCase().includes(s) ||
                    (digits && r.phone.includes(digits)) ||
                    (digits && r.orders.some((o) => String(orderNumber(o) || '').includes(digits)))
                );
            })
            // "Wrote to us" shows what the customer wrote, not the bot's reply after it.
            .map((r) => (filter === 'wrote' ? { ...r, lastMessage: r.written, lastAt: r.written.at } : r))
            .sort((a, b) => b.lastAt - a.lastAt);
    }, [rows, search, filter]);

    const selectedRowBase = rows.find((r) => r.phone === selectedPhone) || null;
    const shopifyOrder = useShopifyOrder(selectedRowBase?.orderNum || null);
    const deliveryFull = useDelivery(selectedRowBase?.orderNum || null);
    const delivery = deliveryFull ?? selectedRowBase?.delivery ?? deliveryFull;
    const selectedRow =
        selectedRowBase && shopifyOrder?.cancelled ? { ...selectedRowBase, status: 'cancelled' } : selectedRowBase;

    // ---------- Sending ----------

    const updateLocal = (phone, localId, patch) =>
        setLocalByPhone((prev) => ({
            ...prev,
            [phone]: (prev[phone] || [])
                .map((m) => (m.localId === localId ? (patch ? { ...m, ...patch } : null) : m))
                .filter(Boolean),
        }));

    const deliver = async (conv, item) => {
        const phone = conv.phone;
        updateLocal(phone, item.localId, { status: 'sending' });
        const order_number = conv.latestOrder?.order_number || null;
        try {
            const res = await authFetch(item.kind === 'text' ? '/api/send-message' : '/api/send-template', {
                method: 'POST',
                body: JSON.stringify(
                    item.kind === 'text'
                        ? { phone: conv.phone_e164, message: item.text, order_number }
                        : {
                              phone: conv.phone_e164,
                              templateName: item.templateName,
                              languageCode: item.languageCode,
                              variables: {},
                              order_number,
                          },
                ),
            });
            if (res.status === 401) {
                updateLocal(phone, item.localId, { status: 'failed' });
                showToast('Signed out. Sign in again to send.', 'error');
                return;
            }
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            // The real message arrives from Firebase; drop the local copy.
            setTimeout(() => updateLocal(phone, item.localId, null), 1500);
            if (item.kind === 'template') showToast(`${item.title} sent to ${conv.name || conv.phone_e164}`);
        } catch (err) {
            console.error('Send failed:', err);
            updateLocal(phone, item.localId, { status: 'failed' });
        }
    };

    const queue = (conv, item) => {
        const full = { localId: `${Date.now()}-${Math.random()}`, ts: Date.now(), status: 'sending', ...item };
        setLocalByPhone((prev) => ({ ...prev, [conv.phone]: [...(prev[conv.phone] || []), full] }));
        deliver(conv, full);
    };

    const sendText = (text) => selectedConv && queue(selectedConv, { kind: 'text', text });

    const sendTemplate = (tpl) => {
        if (!selectedConv) return;
        closeTemplates();
        queue(selectedConv, {
            kind: 'template',
            templateName: tpl.id,
            languageCode: tpl.languageCode,
            title: tpl.title,
            text: tpl.body || getTemplateContent(tpl.id),
        });
    };

    const openTemplates = (id) => {
        setOrderSheet(false);
        setPicker((p) => ({ open: true, initialId: id || BUILT_IN_TEMPLATES[0].id, n: p.n + 1 }));
    };

    // Only flips open, so the sheet keeps its content while it slides away.
    const closeTemplates = () => setPicker((p) => ({ ...p, open: false }));

    return (
        <div className="h-dvh flex bg-white overflow-hidden">
            {/* Inbox */}
            <aside
                className={`${selectedConv ? 'hidden md:flex' : `flex ${cameBack ? 'pop-in' : ''}`} w-full md:w-[340px] lg:w-[360px] xl:w-[400px] shrink-0 flex-col border-r border-line`}
            >
                <InboxList
                    rows={visibleRows}
                    counts={counts}
                    loading={loadingOrders}
                    selectedPhone={selectedPhone}
                    onSelect={(p) => {
                        setSelectedPhone(p);
                        setOrderSheet(false);
                    }}
                    search={search}
                    onSearch={setSearch}
                    filter={filter}
                    onFilter={setFilter}
                    notifyOn={notifyOn}
                    onToggleNotify={toggleNotify}
                    onSignOut={() => signOut()}
                />
            </aside>

            {/* Chat */}
            <main className={`${selectedConv ? 'flex push-in' : 'hidden md:flex'} flex-1 min-w-0 flex-col`}>
                {selectedConv ? (
                    <ChatThread
                        key={selectedConv.phone}
                        conversation={selectedConv}
                        messages={threadMessages}
                        status={selectedRow?.status}
                        shopify={shopifyOrder}
                        delivery={delivery}
                        localMessages={localByPhone[selectedConv.phone] || []}
                        onBack={() => {
                            setSelectedPhone(null);
                            setCameBack(true);
                        }}
                        onOpenTemplates={openTemplates}
                        onOpenOrder={() => setOrderSheet(true)}
                        onSendText={sendText}
                        onRetry={(m) => deliver(selectedConv, m)}
                    />
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center gap-2 bg-panel text-muted">
                        <Icon name="chat" size={36} className="text-zinc-300" />
                        <span className="text-sm">Pick a chat to start</span>
                    </div>
                )}
            </main>

            {/* Order panel, desktop */}
            {selectedConv && (
                <aside className="hidden lg:block w-[340px] xl:w-[360px] shrink-0 border-l border-line overflow-y-auto">
                    <OrderPanel
                        key={selectedConv.phone}
                        conversation={selectedConv}
                        messages={threadMessages}
                        status={selectedRow?.status}
                        shopify={shopifyOrder}
                        delivery={delivery}
                        onReconfirm={() => openTemplates('order_reconfirm_en')}
                        onToast={showToast}
                    />
                </aside>
            )}

            {/* Order sheet, phone and tablet */}
            <Overlay
                open={!!selectedConv && orderSheet}
                onClose={() => setOrderSheet(false)}
                rootClassName="lg:hidden"
                className="overflow-y-auto"
                label="Order details"
            >
                {selectedConv && (
                    <OrderPanel
                        key={selectedConv.phone}
                        conversation={selectedConv}
                        messages={threadMessages}
                        status={selectedRow?.status}
                        shopify={shopifyOrder}
                        delivery={delivery}
                        onReconfirm={() => openTemplates('order_reconfirm_en')}
                        onToast={showToast}
                        onClose={() => setOrderSheet(false)}
                    />
                )}
            </Overlay>

            <Overlay
                open={picker.open}
                onClose={closeTemplates}
                modalOnDesktop
                className="md:w-[480px] md:rounded-sheet"
                label="Send a template"
            >
                <TemplatePicker
                    key={picker.n}
                    initialId={picker.initialId}
                    customerName={selectedConv?.name || selectedConv?.phone_e164}
                    extraTemplates={approvedTemplates}
                    onClose={closeTemplates}
                    onSend={sendTemplate}
                />
            </Overlay>

            <Toast text={toast?.text} tone={toast?.tone} />
        </div>
    );
}
