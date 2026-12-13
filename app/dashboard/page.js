'use client';

import { useEffect, useMemo, useState, useRef } from 'react';
import { collection, query, orderBy, onSnapshot, where, limit, getDocs, startAfter } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { getTemplateContent } from '@/lib/templates';

function MessageStatus({ status, className = '' }) {
    if (!status) return null;

    const icons = {
        pending: (
            <svg viewBox="0 0 16 15" width="14" height="14" fill="currentColor" className={`text-emerald-200 ${className}`}>
                <path d="M8 1.5a6 6 0 1 0 0 12 6 6 0 0 0 0-12ZM0 7.5a8 8 0 1 1 16 0 8 8 0 0 1-16 0Z"/>
                <path d="M8 3.5v4l3 1.5-.5 1L7 8V3.5h1Z"/>
            </svg>
        ),
        sent: (
            <svg viewBox="0 0 16 15" width="14" height="14" fill="currentColor" className={`text-emerald-200 ${className}`}>
                <path d="M10.91 3.316l-.478-.372a.365.365 0 0 0-.51.063L4.566 9.879a.32.32 0 0 1-.484.033L1.891 7.769a.366.366 0 0 0-.515.006l-.423.433a.364.364 0 0 0 .006.514l3.258 3.185c.143.14.361.125.484-.033l6.272-8.048a.365.365 0 0 0-.063-.51z"/>
            </svg>
        ),
        delivered: (
            <svg viewBox="0 0 16 15" width="14" height="14" fill="currentColor" className={`text-emerald-200 ${className}`}>
                <path d="M15.01 3.316l-.478-.372a.365.365 0 0 0-.51.063L8.666 9.879a.32.32 0 0 1-.484.033l-.358-.325a.319.319 0 0 0-.484.032l-.378.483a.418.418 0 0 0 .036.541l1.32 1.266c.143.14.361.125.484-.033l6.272-8.048a.366.366 0 0 0-.064-.512zm-4.1 0l-.478-.372a.365.365 0 0 0-.51.063L4.566 9.879a.32.32 0 0 1-.484.033L1.891 7.769a.366.366 0 0 0-.515.006l-.423.433a.364.364 0 0 0 .006.514l3.258 3.185c.143.14.361.125.484-.033l6.272-8.048a.365.365 0 0 0-.063-.51z"/>
            </svg>
        ),
        read: (
            <svg viewBox="0 0 16 15" width="14" height="14" fill="currentColor" className={`text-sky-300 ${className}`}>
                <path d="M15.01 3.316l-.478-.372a.365.365 0 0 0-.51.063L8.666 9.879a.32.32 0 0 1-.484.033l-.358-.325a.319.319 0 0 0-.484.032l-.378.483a.418.418 0 0 0 .036.541l1.32 1.266c.143.14.361.125.484-.033l6.272-8.048a.366.366 0 0 0-.064-.512zm-4.1 0l-.478-.372a.365.365 0 0 0-.51.063L4.566 9.879a.32.32 0 0 1-.484.033L1.891 7.769a.366.366 0 0 0-.515.006l-.423.433a.364.364 0 0 0 .006.514l3.258 3.185c.143.14.361.125.484-.033l6.272-8.048a.365.365 0 0 0-.063-.51z"/>
            </svg>
        ),
        failed: (
            <svg viewBox="0 0 16 15" width="14" height="14" fill="currentColor" className={`text-red-300 ${className}`}>
                <path d="M8 1.5a6 6 0 1 0 0 12 6 6 0 0 0 0-12ZM0 7.5a8 8 0 1 1 16 0 8 8 0 0 1-16 0Z"/>
                <path d="M7 4h2v5H7V4Zm0 6h2v2H7v-2Z"/>
            </svg>
        ),
    };

    return icons[status] || icons.pending;
}

function ConversationStatusIcon({ status }) {
    if (!status) return null;

    const icons = {
        pending: (
            <svg viewBox="0 0 16 15" width="12" height="12" fill="currentColor" className="text-gray-400 inline">
                <path d="M8 1.5a6 6 0 1 0 0 12 6 6 0 0 0 0-12ZM0 7.5a8 8 0 1 1 16 0 8 8 0 0 1-16 0Z"/>
                <path d="M8 3.5v4l3 1.5-.5 1L7 8V3.5h1Z"/>
            </svg>
        ),
        sent: (
            <svg viewBox="0 0 16 15" width="12" height="12" fill="currentColor" className="text-gray-400 inline">
                <path d="M10.91 3.316l-.478-.372a.365.365 0 0 0-.51.063L4.566 9.879a.32.32 0 0 1-.484.033L1.891 7.769a.366.366 0 0 0-.515.006l-.423.433a.364.364 0 0 0 .006.514l3.258 3.185c.143.14.361.125.484-.033l6.272-8.048a.365.365 0 0 0-.063-.51z"/>
            </svg>
        ),
        delivered: (
            <svg viewBox="0 0 16 15" width="12" height="12" fill="currentColor" className="text-gray-400 inline">
                <path d="M15.01 3.316l-.478-.372a.365.365 0 0 0-.51.063L8.666 9.879a.32.32 0 0 1-.484.033l-.358-.325a.319.319 0 0 0-.484.032l-.378.483a.418.418 0 0 0 .036.541l1.32 1.266c.143.14.361.125.484-.033l6.272-8.048a.366.366 0 0 0-.064-.512zm-4.1 0l-.478-.372a.365.365 0 0 0-.51.063L4.566 9.879a.32.32 0 0 1-.484.033L1.891 7.769a.366.366 0 0 0-.515.006l-.423.433a.364.364 0 0 0 .006.514l3.258 3.185c.143.14.361.125.484-.033l6.272-8.048a.365.365 0 0 0-.063-.51z"/>
            </svg>
        ),
        read: (
            <svg viewBox="0 0 16 15" width="12" height="12" fill="currentColor" className="text-sky-500 inline">
                <path d="M15.01 3.316l-.478-.372a.365.365 0 0 0-.51.063L8.666 9.879a.32.32 0 0 1-.484.033l-.358-.325a.319.319 0 0 0-.484.032l-.378.483a.418.418 0 0 0 .036.541l1.32 1.266c.143.14.361.125.484-.033l6.272-8.048a.366.366 0 0 0-.064-.512zm-4.1 0l-.478-.372a.365.365 0 0 0-.51.063L4.566 9.879a.32.32 0 0 1-.484.033L1.891 7.769a.366.366 0 0 0-.515.006l-.423.433a.364.364 0 0 0 .006.514l3.258 3.185c.143.14.361.125.484-.033l6.272-8.048a.365.365 0 0 0-.063-.51z"/>
            </svg>
        ),
        failed: (
            <svg viewBox="0 0 16 15" width="12" height="12" fill="currentColor" className="text-red-400 inline">
                <path d="M8 1.5a6 6 0 1 0 0 12 6 6 0 0 0 0-12ZM0 7.5a8 8 0 1 1 16 0 8 8 0 0 1-16 0Z"/>
                <path d="M7 4h2v5H7V4Zm0 6h2v2H7v-2Z"/>
            </svg>
        ),
    };

    return icons[status] || icons.sent;
}

export default function Dashboard() {
    const [conversations, setConversations] = useState([]); // Changed from orders to conversations
    const [selectedConversation, setSelectedConversation] = useState(null);
    const [search, setSearch] = useState('');
    const [lastByPhone, setLastByPhone] = useState({});
    const [lastMessageByPhone, setLastMessageByPhone] = useState({});
    const [loading, setLoading] = useState(false);
    const [activeTab, setActiveTab] = useState('orders');

    // Request notification permission on load
    useEffect(() => {
        if ('Notification' in window && Notification.permission === 'default') {
            Notification.requestPermission();
        }
    }, []);

    // Track all messages and group by phone number
    useEffect(() => {
        const q = query(
            collection(db, 'whatsappMessages'),
            orderBy('timestamp', 'desc'),
            limit(200)
        );

        let isFirstSnapshot = true;

        const unsub = onSnapshot(q, (snapshot) => {
            const phoneMap = {};

            // Process ALL docs, not just changes
            snapshot.docs.forEach((doc) => {
                const data = doc.data();
                const phone = data.customer?.replace('+', '');
                if (!phone) return;
                if (data.message_type === 'reaction') return;

                const ts = data.created_at?.toDate ? data.created_at.toDate().getTime() : new Date(data.timestamp).getTime();
                if (!Number.isFinite(ts)) return;

                if (!phoneMap[phone] || ts > phoneMap[phone].timestamp) {
                    phoneMap[phone] = {
                        timestamp: ts,
                        text: data.text || (data.message_type === 'button' ? `🔘 ${data.button_title}` : (data.message_type === 'template' ? `📋 ${data.template_name}` : (data.message_type === 'image' ? '📷 Image' : (data.message_type === 'video' ? '🎥 Video' : (data.message_type === 'audio' || data.message_type === 'voice' ? '🎤 Voice message' : `[${data.message_type}]`))))),
                        direction: data.direction,
                        order_number: data.order_number,
                        status: data.status || null
                    };
                }
            });

            // Send browser notifications for NEW inbound messages only.
            // The first snapshot holds the 200 latest messages, so skip it.
            const skipNotifications = isFirstSnapshot;
            isFirstSnapshot = false;

            snapshot.docChanges().forEach((change) => {
                if (change.type === 'added' && !skipNotifications) {
                    const data = change.doc.data();

                    if (data.direction === 'inbound') {
                        if ('Notification' in window && Notification.permission === 'granted') {
                            const phone = data.customer?.replace('+', '');
                            const messageText = data.text ||
                                (data.message_type === 'button' ? `🔘 ${data.button_title}` :
                                    (data.message_type === 'image' ? '📷 Image' :
                                        (data.message_type === 'video' ? '🎥 Video' :
                                            (data.message_type === 'audio' || data.message_type === 'voice' ? '🎤 Voice message' :
                                                `[${data.message_type}]`))));

                            // Mobile Chrome throws on `new Notification`, which used to
                            // stop the conversation list from updating. Ignore it there.
                            try {
                                new Notification('New WhatsApp Message', {
                                    body: `From +${phone}: ${messageText.substring(0, 100)}`,
                                    icon: '/favicon.ico',
                                    tag: phone,
                                });
                            } catch (err) {
                                console.warn('Notification not supported here:', err);
                            }
                        }
                    }
                }
            });

            setLastByPhone(Object.fromEntries(
                Object.entries(phoneMap).map(([phone, data]) => [phone, data.timestamp])
            ));
            setLastMessageByPhone(phoneMap);
        });

        return unsub;
    }, []);

    // Load all orders and group by phone
    useEffect(() => {
        const loadOrders = async () => {
            setLoading(true);
            try {
                const q = query(
                    collection(db, 'orders'),
                    orderBy('confirmation_sent_at', 'desc'),
                    limit(500) // Load a lot to ensure we get all unique phones
                );

                const snapshot = await getDocs(q);
                const orders = snapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                }));

                // Group orders by phone number
                const phoneGroups = {};
                orders.forEach(order => {
                    const phone = order.phone_e164?.replace('+', '');
                    if (!phone) return;

                    if (!phoneGroups[phone]) {
                        phoneGroups[phone] = {
                            phone: phone,
                            phone_e164: order.phone_e164,
                            name: order.name,
                            orders: [],
                            latestOrder: order
                        };
                    }
                    phoneGroups[phone].orders.push(order);
                });

                setConversations(Object.values(phoneGroups));
            } catch (error) {
                console.error('Error loading orders:', error);
            } finally {
                setLoading(false);
            }
        };

        loadOrders();
    }, []);

    // Build orderless conversations from messages that have no matching order
    const orderlessConversations = useMemo(() => {
        const orderPhones = new Set(conversations.map(c => c.phone));
        const result = [];
        Object.entries(lastMessageByPhone).forEach(([phone, data]) => {
            if (!orderPhones.has(phone)) {
                result.push({
                    phone: phone,
                    phone_e164: `+${phone}`,
                    name: null,
                    orders: [],
                    latestOrder: null
                });
            }
        });
        return result;
    }, [conversations, lastMessageByPhone]);

    const displayConversations = useMemo(() => {
        const toMillis = (ts) => {
            if (!ts) return 0;
            if (ts.toDate) return ts.toDate().getTime();
            return new Date(ts).getTime() || 0;
        };

        const source = activeTab === 'orders' ? conversations : orderlessConversations;

        return source
            .filter((conv) => {
                if (!search) return true;
                const searchLower = search.toLowerCase();
                return (
                    (conv.phone_e164 || '').includes(search) ||
                    (conv.name || '').toLowerCase().includes(searchLower) ||
                    conv.orders.some(o => String(o.order_number || '').includes(search))
                );
            })
            .sort((a, b) => {
                const aLast = lastByPhone[a.phone] || (a.latestOrder ? toMillis(a.latestOrder.confirmation_sent_at) : 0);
                const bLast = lastByPhone[b.phone] || (b.latestOrder ? toMillis(b.latestOrder.confirmation_sent_at) : 0);
                return bLast - aLast;
            });
    }, [conversations, orderlessConversations, activeTab, search, lastByPhone]);

    return (
        <div className="flex flex-col md:flex-row h-screen bg-gray-50">
            {/* Conversations list */}
            <div className={`${selectedConversation ? 'hidden md:block' : 'block'} w-full md:w-1/3 bg-white border-r border-gray-200 overflow-y-auto`}>
                <div className="p-4 border-b border-gray-200 bg-emerald-600">
                    <h1 className="text-xl font-bold text-white">Conversations</h1>
                    <div className="mt-3">
                        <input
                            className="w-full rounded-lg border border-emerald-200 bg-white px-3 py-2 text-sm text-gray-700 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-300"
                            placeholder="Search by name, phone, or order..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                    <div className="flex mt-3 gap-1">
                        <button
                            onClick={() => setActiveTab('orders')}
                            className={`flex-1 py-1.5 text-sm font-medium rounded-lg transition-colors ${
                                activeTab === 'orders'
                                    ? 'bg-white text-emerald-700'
                                    : 'text-emerald-100 hover:bg-emerald-500'
                            }`}
                        >
                            Orders ({conversations.length})
                        </button>
                        <button
                            onClick={() => setActiveTab('messages')}
                            className={`flex-1 py-1.5 text-sm font-medium rounded-lg transition-colors ${
                                activeTab === 'messages'
                                    ? 'bg-white text-emerald-700'
                                    : 'text-emerald-100 hover:bg-emerald-500'
                            }`}
                        >
                            Messages ({orderlessConversations.length})
                        </button>
                    </div>
                </div>

                {loading ? (
                    <div className="p-4 text-center text-gray-500">Loading conversations...</div>
                ) : (
                    displayConversations.map(conv => {
                        const lastMsg = lastMessageByPhone[conv.phone];
                        return (
                            <div
                                key={conv.phone}
                                onClick={() => setSelectedConversation(conv)}
                                className={`p-4 border-b border-gray-100 hover:bg-gray-50 cursor-pointer transition-colors ${
                                    selectedConversation?.phone === conv.phone ? 'bg-emerald-50' : ''
                                }`}
                            >
                                <div className="font-semibold text-gray-900">{conv.name || conv.phone_e164}</div>
                                <div className="text-sm text-gray-600">
                                    {conv.orders.length > 0
                                        ? `${conv.orders.length} order${conv.orders.length > 1 ? 's' : ''} • ${conv.phone_e164}`
                                        : conv.phone_e164
                                    }
                                </div>
                                {lastMsg && (
                                    <div className={`flex items-center gap-1 text-xs mt-1 truncate ${
                                        lastMsg.direction === 'outbound' ? 'text-gray-500' : 'text-gray-700 font-medium'
                                    }`}>
                                        {lastMsg.direction === 'outbound' && <ConversationStatusIcon status={lastMsg.status || 'sent'} />}
                                        <span className="truncate">{lastMsg.text}</span>
                                    </div>
                                )}
                            </div>
                        );
                    })
                )}
            </div>

            {/* Message thread */}
            <div className={`${selectedConversation ? 'flex' : 'hidden md:flex'} w-full md:w-2/3 flex-col bg-gray-50 flex-1`}>
                {selectedConversation ? (
                    <MessageThread
                        key={selectedConversation.phone}
                        conversation={selectedConversation}
                        onBack={() => setSelectedConversation(null)}
                    />
                ) : (
                    <div className="flex-1 flex items-center justify-center text-gray-400">
                        Select a conversation
                    </div>
                )}
            </div>
        </div>
    );
}

function MessageThread({ conversation, onBack }) {
    const [messages, setMessages] = useState([]);
    const [newMessage, setNewMessage] = useState('');
    const [sending, setSending] = useState(false);
    const [sendingTemplate, setSendingTemplate] = useState(false); // New state
    const messagesEndRef = useRef(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    // Load all messages for this phone number
    useEffect(() => {
        if (!conversation?.phone) return;

        // Query for messages with customer field (with or without +)
        const qWithoutPlus = query(
            collection(db, 'whatsappMessages'),
            where('customer', '==', conversation.phone),
            orderBy('timestamp', 'asc')
        );

        const qWithPlus = query(
            collection(db, 'whatsappMessages'),
            where('customer', '==', `+${conversation.phone}`),
            orderBy('timestamp', 'asc')
        );

        let allMessages = [];

        const unsubWithoutPlus = onSnapshot(qWithoutPlus, (snapshot) => {
            const messages = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

            // Merge with existing messages, avoid duplicates
            allMessages = [...allMessages.filter(m => !messages.find(nm => nm.id === m.id)), ...messages];

            // Sort by timestamp
            allMessages.sort((a, b) => {
                const aTime = new Date(a.timestamp).getTime();
                const bTime = new Date(b.timestamp).getTime();
                return aTime - bTime;
            });

            setMessages([...allMessages]);
            setTimeout(() => scrollToBottom(), 200);
        });

        const unsubWithPlus = onSnapshot(qWithPlus, (snapshot) => {
            const messages = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

            // Merge with existing messages, avoid duplicates
            allMessages = [...allMessages.filter(m => !messages.find(nm => nm.id === m.id)), ...messages];

            // Sort by timestamp
            allMessages.sort((a, b) => {
                const aTime = new Date(a.timestamp).getTime();
                const bTime = new Date(b.timestamp).getTime();
                return aTime - bTime;
            });

            setMessages([...allMessages]);
            setTimeout(() => scrollToBottom(), 200);
        });

        return () => {
            unsubWithoutPlus();
            unsubWithPlus();
        };
    }, [conversation?.phone]);

    // Separate reactions from regular messages and build a lookup map
    const { displayMessages, reactionsMap } = useMemo(() => {
        const reactions = {};
        const regular = [];

        for (const msg of messages) {
            if (msg.message_type === 'reaction' && msg.raw?.reaction?.message_id) {
                const targetId = msg.raw.reaction.message_id;
                const emoji = msg.raw.reaction.emoji;
                if (emoji) {
                    if (!reactions[targetId]) reactions[targetId] = [];
                    reactions[targetId].push(emoji);
                }
            } else {
                regular.push(msg);
            }
        }

        return { displayMessages: regular, reactionsMap: reactions };
    }, [messages]);

    useEffect(() => {
        if (displayMessages.length > 0) {
            scrollToBottom();
        }
    }, [displayMessages.length]);

    const getMessageContent = (msg) => {
        // Handle images
        if (msg.message_type === 'image') {
            // Use permanent media_url if available
            const imageUrl = msg.media_url;

            if (!imageUrl) {
                return `📷 [Image not available]`;
            }

            return (
                <div>
                    <img
                        src={imageUrl}
                        alt="Received image"
                        className="rounded max-w-full"
                        onError={(e) => {
                            e.target.style.display = 'none';
                            e.target.nextSibling.style.display = 'block';
                        }}
                    />
                    <div style={{display: 'none'}} className="text-sm text-gray-500">
                        Image unavailable
                    </div>
                </div>
            );
        }

        // Handle audio/voice
        if (msg.message_type === 'audio' || msg.message_type === 'voice') {
            const audioUrl = msg.media_url;

            if (!audioUrl) {
                return `🎤 [Voice message not available]`;
            }

            return (
                <div>
                    <div className="flex items-center gap-2 mb-1">
                        🎤 <span className="text-xs">Voice message</span>
                    </div>
                    <audio controls className="max-w-full">
                        <source src={audioUrl} type="audio/ogg" />
                        <source src={audioUrl} type="audio/mpeg" />
                    </audio>
                </div>
            );
        }

        // Handle videos
        if (msg.message_type === 'video') {
            const videoUrl = msg.media_url;

            if (!videoUrl) {
                return `🎥 [Video not available]`;
            }

            return (
                <div>
                    <div className="flex items-center gap-2 mb-1">
                        🎥 <span className="text-xs">Video</span>
                    </div>
                    <video controls className="rounded max-w-full" style={{ maxHeight: '400px' }}>
                        <source src={videoUrl} type="video/mp4" />
                    </video>
                </div>
            );
        }

        // Handle documents
        if (msg.message_type === 'document') {
            const docUrl = msg.media_url;
            const filename = msg.media_filename?.split('/').pop() || 'document';

            if (!docUrl) {
                return `📄 [Document not available]`;
            }

            return (
                <div className="flex items-center gap-2">
                    📄
                    <a
                        href={docUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline text-sm"
                    >
                        {filename}
                    </a>
                </div>
            );
        }

        // Handle stickers
        if (msg.message_type === 'sticker') {
            const stickerUrl = msg.media_url;

            if (!stickerUrl) {
                return `🎭 [Sticker not available]`;
            }

            return (
                <div>
                    <img
                        src={stickerUrl}
                        alt="Sticker"
                        className="rounded"
                        style={{ maxWidth: '150px', maxHeight: '150px' }}
                    />
                </div>
            );
        }

        // Handle button clicks
        if (msg.message_type === 'button' && msg.button_title) {
            return `🔘 ${msg.button_title}`;
        }

        // Handle template messages
        if (msg.message_type === 'template' && msg.template_name) {
            return getTemplateContent(msg.template_name, msg.variables);
        }

        // Handle regular text
        if (msg.text) {
            return msg.text;
        }

        return `[${msg.message_type || 'Unknown message type'}]`;
    };

    const handleSendTemplate = async (templateName, variables = {}) => {
        if (sendingTemplate) return;

        setSendingTemplate(true);

        try {
            const response = await fetch('/api/send-template', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    phone: conversation.phone_e164,
                    templateName: templateName,
                    variables: variables,
                    order_number: conversation.orders[0]?.order_number || null
                })
            });

            if (!response.ok) throw new Error('Failed to send template');

            console.log('✅ Template sent successfully');
        } catch (error) {
            console.error('Error sending template:', error);
            alert('Failed to send template. Try again.');
        } finally {
            setSendingTemplate(false);
        }
    };


    const handleSendMessage = async (e) => {
        e.preventDefault();
        if (!newMessage.trim() || sending) return;

        setSending(true);

        try {
            const response = await fetch('/api/send-message', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    phone: conversation.phone_e164,
                    message: newMessage,
                    order_number: conversation.orders[0]?.order_number || null
                })
            });

            if (!response.ok) throw new Error('Failed to send message');
            setNewMessage('');
        } catch (error) {
            console.error('Error sending message:', error);
            alert('Failed to send message. Try again.');
        } finally {
            setSending(false);
        }
    };

    return (
        <>
            {/* Header */}
            <div className="p-4 bg-emerald-600 border-b border-emerald-700">
                <div className="flex items-center gap-3">
                    <button
                        onClick={onBack}
                        className="md:hidden p-1 -ml-1 text-white hover:bg-emerald-500 rounded"
                    >
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                        </svg>
                    </button>
                    <div className="flex-1 min-w-0">
                        <div className="font-semibold text-white truncate">{conversation.name || conversation.phone_e164}</div>
                        <div className="text-sm text-emerald-100">{conversation.phone_e164}</div>
                        {conversation.orders.length > 0 && (
                            <div className="text-xs text-emerald-200 mt-1 truncate">
                                Orders: {conversation.orders.map(o => `#${o.order_number}`).join(', ')}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Quick Templates Bar */}
            <div className="p-2 md:p-3 bg-amber-50 border-b border-amber-200 flex gap-2 overflow-x-auto scrollbar-hide">
                <button
                    onClick={() => handleSendTemplate('missing_location')}
                    disabled={sendingTemplate}
                    className="px-2.5 md:px-3 py-1.5 text-xs md:text-sm bg-amber-500 text-white rounded-lg hover:bg-amber-600 disabled:bg-gray-300 disabled:cursor-not-allowed whitespace-nowrap transition-colors flex-shrink-0"
                >
                    📍 Address
                </button>
                <button
                    onClick={() => handleSendTemplate('order_reconfirm_en')}
                    disabled={sendingTemplate}
                    className="px-2.5 md:px-3 py-1.5 text-xs md:text-sm bg-amber-500 text-white rounded-lg hover:bg-amber-600 disabled:bg-gray-300 disabled:cursor-not-allowed whitespace-nowrap transition-colors flex-shrink-0"
                >
                    🔁 Reconfirm
                </button>
                <button
                    onClick={() => handleSendTemplate('order_returned_en')}
                    disabled={sendingTemplate}
                    className="px-2.5 md:px-3 py-1.5 text-xs md:text-sm bg-red-500 text-white rounded-lg hover:bg-red-600 disabled:bg-gray-300 disabled:cursor-not-allowed whitespace-nowrap transition-colors flex-shrink-0"
                >
                    📦 Returned
                </button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 bg-gray-50">
                {displayMessages.map((msg, idx) => {
                    const msgDate = new Date(msg.timestamp);
                    const msgDay = msgDate.toDateString();
                    const prevDay = idx > 0 ? new Date(displayMessages[idx - 1].timestamp).toDateString() : null;
                    const showDateSeparator = msgDay !== prevDay;

                    const today = new Date();
                    const yesterday = new Date(today);
                    yesterday.setDate(yesterday.getDate() - 1);

                    let dateLabel;
                    if (msgDay === today.toDateString()) {
                        dateLabel = 'Today';
                    } else if (msgDay === yesterday.toDateString()) {
                        dateLabel = 'Yesterday';
                    } else {
                        dateLabel = msgDate.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
                    }

                    const msgReactions = msg.message_id ? reactionsMap[msg.message_id] : null;
                    const hasReactions = msgReactions && msgReactions.length > 0;
                    return (
                        <div key={msg.id}>
                            {showDateSeparator && (
                                <div className="flex items-center justify-center my-4">
                                    <span className="bg-white text-gray-500 text-xs px-3 py-1 rounded-lg shadow-sm border border-gray-100">
                                        {dateLabel}
                                    </span>
                                </div>
                            )}
                            <div className={`${hasReactions ? 'mb-5' : 'mb-3'} flex ${msg.direction === 'outbound' ? 'justify-end' : 'justify-start'}`}>
                                <div className="relative">
                                    <div className={`max-w-xs px-4 py-2 rounded-lg shadow-sm ${
                                        msg.direction === 'outbound'
                                            ? 'bg-emerald-500 text-white'
                                            : msg.message_type === 'button'
                                                ? 'bg-blue-50 text-gray-800 border border-blue-200'
                                                : 'bg-white text-gray-800 border border-gray-200'
                                    }`}>
                                        <div className="break-words">{getMessageContent(msg)}</div>
                                        <div className={`flex items-center justify-end gap-1 text-xs mt-1 ${msg.direction === 'outbound' ? 'text-emerald-100' : 'text-gray-500'}`}>
                                            <span>{msgDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</span>
                                            {msg.direction === 'outbound' && <MessageStatus status={msg.status || 'sent'} />}
                                        </div>
                                    </div>
                                    {hasReactions && (
                                        <div className={`absolute -bottom-3 ${msg.direction === 'outbound' ? 'left-1' : 'right-1'} bg-white rounded-full px-1.5 py-0.5 shadow-md border border-gray-100 text-sm leading-none`}>
                                            {[...new Set(msgReactions)].map((emoji, i) => (
                                                <span key={i}>{emoji}</span>
                                            ))}
                                            {msgReactions.length > 1 && (
                                                <span className="text-xs text-gray-500 ml-0.5">{msgReactions.length}</span>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                })}
                <div ref={messagesEndRef} />
            </div>

            {/* Message input */}
            <form onSubmit={handleSendMessage} className="p-3 md:p-4 bg-white border-t border-gray-200">
                <div className="flex gap-2 items-end">
                    <textarea
                        value={newMessage}
                        onChange={(e) => setNewMessage(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                if (newMessage.trim() && !sending) {
                                    handleSendMessage(e);
                                }
                            }
                        }}
                        placeholder="Type a message..."
                        disabled={sending}
                        rows={2}
                        className="flex-1 rounded-lg border border-gray-300 px-4 py-2 text-gray-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:bg-gray-100 resize-none"
                    />
                    <button
                        type="submit"
                        disabled={!newMessage.trim() || sending}
                        className="px-4 md:px-6 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors h-fit"
                    >
                        {sending ? '...' : 'Send'}
                    </button>
                </div>
            </form>
        </>
    );
}