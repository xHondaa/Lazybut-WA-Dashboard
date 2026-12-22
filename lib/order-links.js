'use client';

import { useEffect, useState } from 'react';
import { collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { phoneKey, savedForms } from '@/lib/phone';

// Orders linked to a chat by hand. One doc per chat, keyed by the phone
// number without "+": { order_number, linked_by, linked_at }.
// A link wins over the automatic phone match.
const LINKS = 'chatOrderLinks';

export function useOrderLinks() {
    const [links, setLinks] = useState({});
    useEffect(
        () =>
            onSnapshot(
                collection(db, LINKS),
                (snap) => {
                    const map = {};
                    snap.docs.forEach((d) => {
                        const key = phoneKey(d.id);
                        // A link saved under the clean number wins.
                        if (d.id === key || !map[key]) map[key] = d.data();
                    });
                    setLinks(map);
                },
                (err) => console.error('Order links listener failed:', err),
            ),
        [],
    );
    return links;
}

export function linkOrder(phone, number) {
    return setDoc(doc(db, LINKS, phone), {
        order_number: String(number),
        linked_by: auth.currentUser?.email || null,
        linked_at: serverTimestamp(),
    });
}

export function unlinkOrder(phone) {
    return Promise.all(savedForms(phone).map((id) => deleteDoc(doc(db, LINKS, id))));
}
