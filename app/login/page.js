'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
    browserLocalPersistence,
    browserSessionPersistence,
    sendPasswordResetEmail,
    setPersistence,
    signInWithEmailAndPassword,
} from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { useAuth } from '@/lib/auth-client';
import Icon from '@/components/Icon';

const RESEND_SECONDS = 60;

export default function LoginPage() {
    const { user, ready } = useAuth();
    const router = useRouter();
    const [view, setViewRaw] = useState('signin'); // signin | forgot | sent
    const [moved, setMoved] = useState(false);
    const setView = (v) => {
        setMoved(true);
        setViewRaw(v);
    };
    const [email, setEmail] = useState('');

    useEffect(() => {
        if (ready && user) router.replace('/dashboard');
    }, [ready, user, router]);

    return (
        <div
            className="min-h-dvh bg-white md:bg-panel flex flex-col md:items-center md:justify-center px-5 md:px-0"
            style={{ paddingTop: 'max(48px, env(safe-area-inset-top))' }}
        >
            <div className="w-full md:w-[400px] md:bg-white md:border md:border-line md:rounded-sheet md:p-8">
                {/* Each step fades up as it swaps in. The first one doesn't,
                    so the page doesn't move on load. */}
                <div key={view} className={moved ? 'fade-in-up' : ''}>
                {view === 'signin' && (
                    <SignIn email={email} setEmail={setEmail} onForgot={() => setView('forgot')} />
                )}
                {view === 'forgot' && (
                    <Forgot email={email} setEmail={setEmail} onBack={() => setView('signin')} onSent={() => setView('sent')} />
                )}
                {view === 'sent' && <Sent email={email} onBack={() => setView('signin')} />}
                </div>
            </div>
            <p className="mt-auto md:mt-6 py-6 flex items-center justify-center gap-1.5 text-xs text-muted">
                <Icon name="lock" size={14} />
                No account? Ask the store owner to add you.
            </p>
        </div>
    );
}

function Mark({ icon = 'chat' }) {
    return (
        <div className="h-12 w-12 rounded-card bg-primary text-white inline-flex items-center justify-center">
            <Icon name={icon} size={24} />
        </div>
    );
}

function Field({ label, error, right, children }) {
    return (
        <div className="flex flex-col gap-1.5">
            <span className="flex items-center justify-between text-sm font-semibold">
                {label}
                {right}
            </span>
            {children}
            {error && (
                <span className="fade-in-up flex items-center gap-1.5 text-[13px] font-medium text-danger">
                    <Icon name="error" size={15} />
                    {error}
                </span>
            )}
        </div>
    );
}

function inputClass(hasError) {
    return `h-12 w-full rounded-control border px-3.5 text-[15px] outline-none transition-colors ${
        hasError ? 'border-danger bg-red-50' : 'border-line focus:border-zinc-900 focus:border-[1.5px]'
    }`;
}

function signInError(code) {
    switch (code) {
        case 'auth/invalid-credential':
        case 'auth/wrong-password':
        case 'auth/user-not-found':
        case 'auth/invalid-email':
            return 'Wrong email or password.';
        case 'auth/too-many-requests':
            return 'Too many tries. Wait a few minutes or reset your password.';
        case 'auth/user-disabled':
            return 'This account is turned off. Ask the store owner.';
        case 'auth/network-request-failed':
            return 'No connection. Check your internet and try again.';
        default:
            return 'Could not sign in. Try again.';
    }
}

function SignIn({ email, setEmail, onForgot }) {
    const [password, setPassword] = useState('');
    const [show, setShow] = useState(false);
    const [keep, setKeep] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const submit = async (e) => {
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        setError('');
        try {
            await setPersistence(auth, keep ? browserLocalPersistence : browserSessionPersistence);
            await signInWithEmailAndPassword(auth, email.trim(), password);
            // The page redirects once Firebase reports the user.
        } catch (err) {
            setError(signInError(err.code));
            setBusy(false);
        }
    };

    return (
        <form onSubmit={submit} className="flex flex-col">
            <Mark />
            <h1 className="mt-5 text-[28px] font-semibold leading-tight">Sign in</h1>
            <p className="mt-1 text-sm text-muted">Lazybut WhatsApp inbox. Team members only.</p>

            <div className="mt-6 flex flex-col gap-4">
                <Field label="Email">
                    <input
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@lazybut.net"
                        className={inputClass(false)}
                    />
                </Field>
                <Field
                    label="Password"
                    error={error}
                    right={
                        <button type="button" onClick={onForgot} className="text-[13px] font-semibold text-primary">
                            Forgot password?
                        </button>
                    }
                >
                    <div className="relative">
                        <input
                            type={show ? 'text' : 'password'}
                            autoComplete="current-password"
                            required
                            value={password}
                            onChange={(e) => {
                                setPassword(e.target.value);
                                if (error) setError('');
                            }}
                            className={`${inputClass(!!error)} pr-11`}
                        />
                        <button
                            type="button"
                            onClick={() => setShow((s) => !s)}
                            aria-label={show ? 'Hide password' : 'Show password'}
                            className="absolute right-1 top-1 h-10 w-10 inline-flex items-center justify-center text-muted"
                        >
                            <Icon name={show ? 'eye_off' : 'visibility'} size={20} />
                        </button>
                    </div>
                </Field>

                <label className="flex items-center gap-2.5 text-sm font-medium cursor-pointer select-none">
                    <input
                        type="checkbox"
                        checked={keep}
                        onChange={(e) => setKeep(e.target.checked)}
                        className="h-[18px] w-[18px] accent-[#16A34A]"
                    />
                    Keep me signed in on this device
                </label>
            </div>

            <button
                type="submit"
                disabled={busy}
                className="mt-6 h-12 rounded-control bg-primary text-white font-semibold hover:bg-primary-hover disabled:opacity-60"
            >
                {busy ? 'Signing in…' : 'Sign in'}
            </button>
        </form>
    );
}

function Forgot({ email, setEmail, onBack, onSent }) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const submit = async (e) => {
        e.preventDefault();
        setBusy(true);
        setError('');
        try {
            await sendPasswordResetEmail(auth, email.trim());
            onSent();
        } catch (err) {
            // Firebase hides whether an account exists, so treat "not found" as sent.
            if (err.code === 'auth/user-not-found') onSent();
            else setError(err.code === 'auth/invalid-email' ? 'Check the email address.' : 'Could not send the link. Try again.');
        } finally {
            setBusy(false);
        }
    };

    return (
        <form onSubmit={submit} className="flex flex-col">
            <button type="button" onClick={onBack} aria-label="Back to sign in" className="-ml-2 mb-4 h-10 w-10 inline-flex items-center justify-center rounded-full hover:bg-surface">
                <Icon name="arrow_back" size={22} />
            </button>
            <Mark icon="lock_reset" />
            <h1 className="mt-5 text-[28px] font-semibold leading-tight">Forgot password</h1>
            <p className="mt-1 text-sm text-muted">Enter your email. We will send you a link to set a new password.</p>
            <div className="mt-6">
                <Field label="Email" error={error}>
                    <input
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@lazybut.net"
                        className={inputClass(!!error)}
                    />
                </Field>
            </div>
            <button
                type="submit"
                disabled={busy}
                className="mt-6 h-12 rounded-control bg-primary text-white font-semibold hover:bg-primary-hover disabled:opacity-60"
            >
                {busy ? 'Sending…' : 'Send reset link'}
            </button>
        </form>
    );
}

function Sent({ email, onBack }) {
    const [left, setLeft] = useState(RESEND_SECONDS);

    useEffect(() => {
        if (left <= 0) return;
        const t = setTimeout(() => setLeft((s) => s - 1), 1000);
        return () => clearTimeout(t);
    }, [left]);

    const resend = async () => {
        try {
            await sendPasswordResetEmail(auth, email.trim());
        } catch {
            /* same answer either way */
        }
        setLeft(RESEND_SECONDS);
    };

    return (
        <div className="flex flex-col">
            <Mark icon="mark_email_read" />
            <h1 className="mt-5 text-[28px] font-semibold leading-tight">Check your email</h1>
            <p className="mt-1 text-sm text-muted">
                If <span className="font-semibold text-foreground">{email}</span> has an account, a reset link is on its
                way. It can take a minute.
            </p>
            <button
                type="button"
                onClick={onBack}
                className="mt-6 h-12 rounded-control bg-primary text-white font-semibold hover:bg-primary-hover"
            >
                Back to sign in
            </button>
            <button
                type="button"
                disabled={left > 0}
                onClick={resend}
                className="mt-3 h-11 text-sm font-semibold disabled:text-muted"
            >
                {left > 0 ? `Resend link in 0:${String(left).padStart(2, '0')}` : 'Resend link'}
            </button>
        </div>
    );
}
