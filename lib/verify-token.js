import { createRemoteJWKSet, jwtVerify } from 'jose';
import { NextResponse } from 'next/server';

// Checks a Firebase Auth ID token with Google's public keys.
// No service account needed. See:
// https://firebase.google.com/docs/auth/admin/verify-id-tokens#verify_id_tokens_using_a_third-party_jwt_library

const JWKS = createRemoteJWKSet(
    new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'),
);

function allowedEmails() {
    return (process.env.ALLOWED_EMAILS || '')
        .split(',')
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean);
}

// Returns the token claims, or a 401/403 response to send back.
export async function requireUser(request) {
    const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
    const header = request.headers.get('authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;

    if (!token || !projectId) {
        return { error: NextResponse.json({ error: 'Sign in first' }, { status: 401 }) };
    }

    try {
        const { payload } = await jwtVerify(token, JWKS, {
            issuer: `https://securetoken.google.com/${projectId}`,
            audience: projectId,
        });

        // Optional extra lock: only these emails may send messages.
        const allowed = allowedEmails();
        if (allowed.length && !allowed.includes(String(payload.email || '').toLowerCase())) {
            return { error: NextResponse.json({ error: 'Not allowed' }, { status: 403 }) };
        }

        return { user: payload };
    } catch {
        return { error: NextResponse.json({ error: 'Sign in again' }, { status: 401 }) };
    }
}
