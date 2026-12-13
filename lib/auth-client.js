'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut as fbSignOut } from 'firebase/auth';
import { auth } from '@/lib/firebase';

const AuthContext = createContext({ user: null, ready: false });

export function AuthProvider({ children }) {
    const [state, setState] = useState({ user: null, ready: false });

    useEffect(() => {
        return onAuthStateChanged(auth, (user) => setState({ user, ready: true }));
    }, []);

    return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useAuth() {
    return useContext(AuthContext);
}

export function signOut() {
    return fbSignOut(auth);
}

// fetch() that sends the signed-in user's Firebase ID token, so the API
// routes can check who is calling.
export async function authFetch(url, options = {}) {
    const user = auth.currentUser;
    if (!user) throw new Error('Not signed in');
    const token = await user.getIdToken();
    return fetch(url, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...(options.headers || {}),
            Authorization: `Bearer ${token}`,
        },
    });
}
