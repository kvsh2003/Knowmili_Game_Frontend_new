import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { KeyRound, Loader2, Settings2, X } from 'lucide-react';
import { env } from '@/config/env';
import { useAuthStore, type AuthUser } from '@/stores/auth.store';
import { postLoginPath, teacherPostRegisterPath } from './postLoginPath';

interface GoogleTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GoogleTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

interface GoogleAccountsWindow {
  google?: {
    accounts?: {
      oauth2?: {
        initTokenClient: (config: {
          client_id: string;
          scope: string;
          callback: (response: GoogleTokenResponse) => void;
          error_callback?: (err: { type?: string; message?: string }) => void;
        }) => GoogleTokenClient;
      };
    };
  };
}

let gsiScriptPromise: Promise<void> | null = null;

function isGsiReady(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as unknown as GoogleAccountsWindow;
  return Boolean(win.google?.accounts?.oauth2);
}

function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve();
  }
  if (isGsiReady()) {
    return Promise.resolve();
  }
  if (gsiScriptPromise) {
    return gsiScriptPromise;
  }

  gsiScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]',
    );
    if (existing) {
      if (isGsiReady() || existing.dataset.loaded === 'true') {
        resolve();
        return;
      }
      existing.addEventListener(
        'load',
        () => {
          existing.dataset.loaded = 'true';
          resolve();
        },
        { once: true },
      );
      existing.addEventListener(
        'error',
        () => {
          gsiScriptPromise = null;
          reject(new Error('Failed to load Google Identity Services script'));
        },
        { once: true },
      );
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => {
      script.dataset.loaded = 'true';
      resolve();
    };
    script.onerror = () => {
      gsiScriptPromise = null;
      reject(new Error('Failed to load Google Identity Services script'));
    };
    document.head.appendChild(script);
  });

  return gsiScriptPromise;
}

function GoogleMarkSvg() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.275c0-.85-.075-1.675-.215-2.475H12v4.69h6.45c-.28 1.49-1.125 2.755-2.395 3.6v2.99h3.875c2.265-2.085 3.56-5.16 3.56-8.805Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.955-1.075 7.94-2.92l-3.875-2.99c-1.075.72-2.45 1.15-4.065 1.15-3.125 0-5.77-2.11-6.715-4.945H1.28v3.09C3.255 21.305 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.285 14.295A7.19 7.19 0 0 1 4.91 12c0-.795.135-1.57.375-2.295v-3.09H1.28A11.99 11.99 0 0 0 0 12c0 1.935.465 3.765 1.28 5.385l4.005-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.605 4.585 1.795l3.435-3.435C17.95 1.19 15.235 0 12 0 7.31 0 3.255 2.695 1.28 6.615l4.005 3.09C6.23 6.86 8.875 4.75 12 4.75Z"
      />
    </svg>
  );
}

export interface GoogleAuthButtonProps {
  mode: 'login' | 'register';
  accountType?: 'STUDENT' | 'TEACHER';
  explicitAccountType?: boolean;
  onError?: (message: string | null) => void;
}

export function GoogleAuthButton({
  mode,
  accountType = 'STUDENT',
  explicitAccountType = false,
  onError,
}: GoogleAuthButtonProps) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setSession = useAuthStore((state) => state.setSession);

  const [clientId, setClientId] = useState<string>((env.VITE_GOOGLE_CLIENT_ID || '').trim());
  const [loading, setLoading] = useState(false);
  const [hadAuthFailure, setHadAuthFailure] = useState(false);
  const [setupModalOpen, setSetupModalOpen] = useState(false);
  const [draftClientId, setDraftClientId] = useState('');
  const [setupError, setSetupError] = useState<string | null>(null);
  const [savingSetup, setSavingSetup] = useState(false);

  const reportError = useCallback(
    (msg: string | null, markFailure = false) => {
      if (markFailure) setHadAuthFailure(true);
      onError?.(msg);
    },
    [onError],
  );

  const fetchServerGoogleConfig = useCallback(async () => {
    if (typeof fetch !== 'function') return;
    try {
      const res = await fetch(`${env.VITE_API_BASE_URL}/auth/google/config`, {
        cache: 'no-store',
      });
      if (res.ok) {
        const data = (await res.json()) as { clientId?: string };
        if (data.clientId?.trim()) {
          setClientId(data.clientId.trim());
        }
      }
    } catch {
      // ignore during offline or unit tests
    }
  }, []);

  useEffect(() => {
    void fetchServerGoogleConfig();
  }, [fetchServerGoogleConfig]);

  // Preload Google Identity Services as soon as a Client ID is configured so popup launches synchronously on click
  useEffect(() => {
    if (!clientId.trim()) return;
    void loadGoogleIdentityScript().catch(() => {
      // handled on click if network blocks gsi
    });
  }, [clientId]);

  const completeGoogleBackendExchange = useCallback(
    async (googleAccessToken: string) => {
      setLoading(true);
      reportError(null);
      try {
        const res = await fetch(`${env.VITE_API_BASE_URL}/auth/google`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            accessToken: googleAccessToken,
            accountType,
            mode,
            explicitAccountType: mode === 'register' ? true : Boolean(explicitAccountType),
          }),
        });

        const data = (await res.json()) as {
          accessToken?: string;
          refreshToken?: string;
          user?: AuthUser;
          isNewUser?: boolean;
          needsTeacherSetup?: boolean;
          message?: string | string[];
        };

        if (!res.ok || !data.accessToken || !data.user) {
          const msg = Array.isArray(data.message) ? data.message[0] : data.message;
          reportError(msg ?? 'Google authentication failed.', true);
          return;
        }

        setHadAuthFailure(false);
        setSession(data.user, data.accessToken, data.refreshToken ?? null);

        const goTeacherSetup =
          data.user.role === 'TEACHER' &&
          (data.needsTeacherSetup === true || data.isNewUser === true);

        const redirectParam = searchParams.get('redirect');
        const destination = goTeacherSetup
          ? teacherPostRegisterPath(data.user.id)
          : postLoginPath(
              data.user,
              data.isNewUser && mode === 'register' ? null : redirectParam,
            );

        void navigate(destination, { replace: true });
      } catch {
        reportError('Unable to reach the server to verify your Google account.', true);
      } finally {
        setLoading(false);
      }
    },
    [accountType, explicitAccountType, mode, navigate, reportError, searchParams, setSession],
  );

  const openTokenClientPopup = useCallback(
    (activeClientId: string) => {
      const win = window as unknown as GoogleAccountsWindow;
      const oauth2 = win.google?.accounts?.oauth2;
      if (!oauth2) {
        setLoading(false);
        reportError(
          'Google Identity Services is unavailable. Check your internet connection or ad-blocker.',
          true,
        );
        return;
      }

      const tokenClient = oauth2.initTokenClient({
        client_id: activeClientId,
        scope: 'openid email profile',
        callback: (tokenRes) => {
          if (tokenRes.error || !tokenRes.access_token) {
            setLoading(false);
            if (tokenRes.error && tokenRes.error !== 'access_denied') {
              reportError(
                tokenRes.error_description ??
                  `Google sign-in error (${tokenRes.error}). Check your Google Client ID and Authorized JavaScript Origins.`,
                true,
              );
            }
            return;
          }
          void completeGoogleBackendExchange(tokenRes.access_token);
        },
        error_callback: (err) => {
          setLoading(false);
          if (err.type === 'popup_failed_to_open') {
            reportError(
              'Google sign-in popup was blocked by your browser. Please allow popups for this site and try again.',
              true,
            );
          } else if (err.type && err.type !== 'popup_closed') {
            reportError(
              err.message ?? 'Google sign-in popup could not be completed. Check your Google Client ID.',
              true,
            );
          }
        },
      });

      tokenClient.requestAccessToken({ prompt: 'select_account' });
    },
    [completeGoogleBackendExchange, reportError],
  );

  const launchGooglePopup = useCallback(
    (activeClientId: string) => {
      reportError(null);
      setLoading(true);

      // Synchronous fast-path preserves browser user gesture so popup blockers don't trigger
      if (isGsiReady()) {
        try {
          openTokenClientPopup(activeClientId);
        } catch (err) {
          setLoading(false);
          reportError(
            err instanceof Error ? err.message : 'Unable to start Google authentication.',
            true,
          );
        }
        return;
      }

      void loadGoogleIdentityScript()
        .then(() => {
          openTokenClientPopup(activeClientId);
        })
        .catch((err: unknown) => {
          setLoading(false);
          reportError(
            err instanceof Error ? err.message : 'Unable to start Google authentication.',
            true,
          );
        });
    },
    [openTokenClientPopup, reportError],
  );

  const openSetupModal = () => {
    setDraftClientId(clientId.trim());
    setSetupError(null);
    setSetupModalOpen(true);
  };

  const handleButtonClick = () => {
    const trimmed = clientId.trim();
    if (!trimmed) {
      openSetupModal();
      return;
    }
    launchGooglePopup(trimmed);
  };

  const handleSaveClientId = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draftClientId.trim().replace(/^['"]+|['"]+$/g, '').trim();
    if (!clean.endsWith('.apps.googleusercontent.com')) {
      setSetupError(
        'Enter a valid Google OAuth 2.0 Web Client ID ending in .apps.googleusercontent.com',
      );
      return;
    }
    setSavingSetup(true);
    setSetupError(null);
    try {
      const res = await fetch(`${env.VITE_API_BASE_URL}/auth/google/config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId: clean }),
      });
      const body = (await res.json()) as { clientId?: string; message?: string };
      if (!res.ok) {
        setSetupError(body.message ?? 'Failed to save Google Client ID');
        return;
      }
      const saved = (body.clientId ?? clean).trim();
      setClientId(saved);
      setHadAuthFailure(false);
      setSetupModalOpen(false);
      launchGooglePopup(saved);
    } catch {
      setSetupError('Unable to save Google OAuth settings. Make sure the backend is running.');
    } finally {
      setSavingSetup(false);
    }
  };

  const originUrl =
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';
  const isLocalhost = originUrl.includes('localhost') || originUrl.includes('127.0.0.1');

  return (
    <>
      <button
        type="button"
        disabled={loading}
        onClick={handleButtonClick}
        className="flex h-11 w-full items-center justify-center gap-2.5 rounded-full border border-neutral-200 bg-white px-4 text-sm font-bold text-[#11183C] shadow-2xs transition hover:border-black hover:bg-[#F6FDE8] disabled:opacity-60"
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin text-black" /> : <GoogleMarkSvg />}
        <span>
          {loading
            ? 'Connecting to Google...'
            : mode === 'register'
              ? 'Sign up with Google'
              : 'Sign in with Google'}
        </span>
      </button>

      {hadAuthFailure && (
        <div className="mt-2 flex justify-center">
          <button
            type="button"
            onClick={openSetupModal}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-neutral-500 underline hover:text-black"
          >
            <Settings2 className="h-3 w-3" />
            <span>Update Google OAuth Client ID</span>
          </button>
        </div>
      )}

      {setupModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-md rounded-3xl border border-neutral-200 bg-white p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setSetupModalOpen(false)}
              aria-label="Close Google OAuth setup"
              className="absolute top-4 right-4 rounded-full p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-black"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-black text-[#ADFF2F]">
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-black">Connect Google Sign-In</h3>
                <p className="text-xs text-neutral-500">
                  One-time Google Cloud OAuth 2.0 Web Client ID setup
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2 rounded-2xl bg-[#F6FDE8] p-3.5 text-xs text-neutral-700">
              <p className="font-bold text-black">Quick Setup Steps:</p>
              <ol className="list-decimal space-y-1.5 pl-4 text-[11px]">
                <li>
                  Open <strong>Google Cloud Console → APIs &amp; Services → Credentials</strong>.
                </li>
                <li>
                  Create an <strong>OAuth 2.0 Client ID (Web application)</strong> and add{' '}
                  <code className="rounded bg-white px-1.5 py-0.5 font-mono font-bold text-black">
                    {originUrl}
                  </code>
                  {isLocalhost && originUrl !== 'http://localhost' && (
                    <>
                      {' '}
                      and{' '}
                      <code className="rounded bg-white px-1.5 py-0.5 font-mono font-bold text-black">
                        http://localhost
                      </code>
                    </>
                  )}{' '}
                  under <strong>Authorized JavaScript origins</strong>.
                </li>
                <li>
                  Paste the Client ID below (or set <code className="font-mono">GOOGLE_CLIENT_ID</code>{' '}
                  in <code className="font-mono">.env</code>).
                </li>
              </ol>
            </div>

            <form onSubmit={(e) => void handleSaveClientId(e)} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-extrabold text-black">
                  Google OAuth Web Client ID
                </label>
                <input
                  type="text"
                  required
                  value={draftClientId}
                  onChange={(e) => setDraftClientId(e.target.value)}
                  placeholder="1234567890-abcdef.apps.googleusercontent.com"
                  className="h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 font-mono text-xs text-black focus:border-black focus:bg-white focus:outline-none"
                />
              </div>

              {setupError && (
                <p className="text-xs font-semibold text-rose-600">{setupError}</p>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSetupModalOpen(false)}
                  className="rounded-full border border-neutral-200 px-4 py-2 text-xs font-bold text-neutral-600 hover:bg-neutral-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingSetup}
                  className="rounded-full bg-black px-5 py-2 text-xs font-extrabold text-[#ADFF2F] hover:bg-neutral-900 disabled:opacity-50"
                >
                  {savingSetup ? 'Saving...' : 'Save & Continue with Google'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
