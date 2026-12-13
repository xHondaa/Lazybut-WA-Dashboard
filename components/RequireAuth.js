'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-client';

export default function RequireAuth({ children }) {
    const { user, ready } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (ready && !user) router.replace('/login');
    }, [ready, user, router]);

    if (!ready || !user) {
        return (
            <div className="h-dvh flex items-center justify-center text-sm text-muted">
                Loading…
            </div>
        );
    }
    return children;
}
