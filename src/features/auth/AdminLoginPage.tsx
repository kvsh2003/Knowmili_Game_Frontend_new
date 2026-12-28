import { useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { env } from '@/config/env';
import { useAuthStore, type AuthUser } from '@/stores/auth.store';
import { postLoginPath } from './postLoginPath';

export function AdminLoginPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const user = useAuthStore((state) => state.user);
  const setSession = useAuthStore((state) => state.setSession);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const redirect = params.get('redirect');

  if (user?.role === 'ADMIN') {
    return <Navigate to={postLoginPath(user, redirect)} replace />;
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#11183C] px-4">
      <form
        className="w-full max-w-md rounded-[28px] bg-white p-6 shadow-xl"
        onSubmit={(event) => {
          event.preventDefault();
          setPending(true);
          setError('');
          void fetch(`${env.VITE_API_BASE_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: email.trim(), password }),
          })
            .then(async (res) => {
              const body = (await res.json().catch(() => null)) as {
                accessToken?: string;
                user?: AuthUser;
                message?: string | string[];
              } | null;
              if (!res.ok || !body?.accessToken || !body.user) {
                const message = Array.isArray(body?.message) ? body.message[0] : body?.message;
                throw new Error(message || 'Could not sign in.');
              }
              if (body.user.role !== 'ADMIN') {
                throw new Error('This entrance is for admin accounts.');
              }
              setSession(body.user, body.accessToken, (body as { refreshToken?: string }).refreshToken);
              void navigate(postLoginPath(body.user, redirect), { replace: true });
            })
            .catch((err: Error) => setError(err.message))
            .finally(() => setPending(false));
        }}
      >
        <p className="text-[11px] font-extrabold tracking-[0.16em] text-slate-400">KNOWMILI STUDIO</p>
        <h1 className="mt-2 text-2xl font-black">Admin sign in</h1>
        <p className="mt-1 text-sm text-slate-500">Sign in with an admin account to open the dashboard.</p>
        {error && <p className="mt-4 rounded-2xl bg-rose-50 px-3 py-2 text-sm font-bold text-rose-700">{error}</p>}
        <label className="mt-4 block text-xs font-extrabold text-slate-500">
          Email
          <input
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold text-black"
          />
        </label>
        <label className="mt-3 block text-xs font-extrabold text-slate-500">
          Password
          <input
            type="password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold text-black"
          />
        </label>
        <button type="submit" disabled={pending} className="mt-5 h-11 w-full rounded-full bg-[#ADFF2F] text-sm font-extrabold text-black disabled:opacity-50">
          {pending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </main>
  );
}
