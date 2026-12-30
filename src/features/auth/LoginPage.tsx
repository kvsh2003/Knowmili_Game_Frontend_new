import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';
import { useAuthStore, type AuthUser } from '@/stores/auth.store';
import { AuthShell } from './AuthShell';
import { GoogleAuthButton } from './GoogleAuthButton';
import { postLoginPath } from './postLoginPath';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  rememberMe: z.boolean().optional(),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setSession = useAuthStore((state) => state.setSession);
  const redirectParam = searchParams.get('redirect') ?? '';
  const asParam = (searchParams.get('as') ?? '').toLowerCase();
  const urlIndicatesTeacher =
    asParam === 'teacher' ||
    redirectParam === '/teacher' ||
    redirectParam.startsWith('/teacher/');
  const urlIndicatesStudent = asParam === 'student';

  const [accountType, setAccountType] = useState<'STUDENT' | 'TEACHER'>(
    urlIndicatesTeacher ? 'TEACHER' : 'STUDENT',
  );
  const [explicitAccountType, setExplicitAccountType] = useState<boolean>(
    urlIndicatesTeacher || urlIndicatesStudent,
  );
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [unverifiedCreds, setUnverifiedCreds] = useState<{
    email: string;
    password: string;
  } | null>(null);
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpSubmitting, setOtpSubmitting] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotStep, setForgotStep] = useState<'email' | 'reset'>('email');
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotCode, setForgotCode] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [forgotError, setForgotError] = useState<string | null>(null);
  const [forgotSuccess, setForgotSuccess] = useState<string | null>(null);
  const [forgotLoading, setForgotLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { rememberMe: true },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const response = await fetch(`${env.VITE_API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: values.email,
          password: values.password,
        }),
      });

      const data = (await response.json()) as {
        accessToken?: string;
        refreshToken?: string;
        user?: AuthUser;
        message?: string | string[];
        code?: string;
        email?: string;
      };

      const msgText = Array.isArray(data.message) ? data.message[0] : data.message;
      if (
        response.status === 403 ||
        data.code === 'EMAIL_NOT_VERIFIED' ||
        msgText?.toLowerCase().includes('verify your email')
      ) {
        setUnverifiedCreds({ email: data.email ?? values.email, password: values.password });
        setOtpDigits(['', '', '', '', '', '']);
        setOtpError(null);
        setResendMessage('We sent a new 6-digit verification code to your email.');
        return;
      }

      if (!response.ok || !data.accessToken || !data.user) {
        const msg = Array.isArray(data.message) ? data.message[0] : data.message;
        setServerError(msg ?? 'Invalid email or password');
        return;
      }

      setSession(data.user, data.accessToken, data.refreshToken);
      void navigate(postLoginPath(data.user, searchParams.get('redirect')));
    } catch {
      setServerError('Unable to reach the server. Please make sure the backend is running.');
    }
  };

  const registerParams = new URLSearchParams(searchParams);
  if (accountType === 'TEACHER') {
    registerParams.set('as', 'teacher');
  } else if (registerParams.get('as') === 'teacher') {
    registerParams.delete('as');
  }
  const registerHref = registerParams.toString()
    ? `/register?${registerParams.toString()}`
    : '/register';

  return (
    <AuthShell mode="login" accountType={accountType}>
      <div>
        <h1 className="text-2xl font-black tracking-tight text-[#111111]">Welcome back</h1>
        <p className="mt-1 text-sm text-neutral-600">
          {accountType === 'TEACHER'
            ? 'Sign in to manage your classes, students, and courses in Knowmili Teacher Studio.'
            : 'Sign in to continue your JLPT, JFT-Basic, or SSW preparation.'}
        </p>

        {serverError && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
            {serverError}
          </div>
        )}

        <div className="mt-5">
          <label className="mb-1.5 block text-xs font-bold text-[#111111]">
            I am signing in as
          </label>
          <div className="grid grid-cols-2 gap-2">
            {(['STUDENT', 'TEACHER'] as const).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => {
                  setAccountType(type);
                  setExplicitAccountType(true);
                }}
                className={`rounded-full border px-3 py-2 text-xs font-extrabold transition ${
                  accountType === type
                    ? 'border-[#111111] bg-[#FDE047] text-[#111111]'
                    : 'border-black/15 bg-white text-neutral-600 hover:border-[#111111] hover:text-[#111111]'
                }`}
              >
                {type === 'STUDENT' ? 'Student (Learner)' : 'Teacher (Educator)'}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3.5">
          <GoogleAuthButton
            mode="login"
            accountType={accountType}
            explicitAccountType={explicitAccountType}
            onError={setServerError}
          />
        </div>

        <div className="relative my-5 flex items-center">
          <div className="flex-grow border-t border-neutral-200" />
          <span className="mx-3 shrink-0 text-[11px] font-bold uppercase tracking-wider text-neutral-400">
            or sign in with email
          </span>
          <div className="flex-grow border-t border-neutral-200" />
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#111111]" htmlFor="login-email">
              Email Address
            </label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                id="login-email"
                type="email"
                placeholder="john.doe@example.com"
                {...register('email')}
                className="h-11 w-full rounded-xl border border-black/15 bg-[#FAFAFA] pr-4 pl-10 text-sm text-[#111111] placeholder:text-neutral-400 focus:border-[#111111] focus:bg-white focus:outline-none"
              />
            </div>
            {errors.email && (
              <p className="mt-1 text-xs font-medium text-red-600">{errors.email.message}</p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-[#11183C]" htmlFor="login-password">
                Password
              </label>
              <button
                type="button"
                onClick={() => {
                  setForgotOpen(true);
                  setForgotStep('email');
                  setForgotError(null);
                  setForgotSuccess(null);
                }}
                className="text-xs font-semibold text-black hover:underline"
              >
                Forgot password?
              </button>
            </div>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter your password"
                {...register('password')}
                className="h-11 w-full rounded-xl border border-black/15 bg-[#FAFAFA] pr-10 pl-10 text-sm text-[#111111] placeholder:text-neutral-400 focus:border-[#111111] focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && (
              <p className="mt-1 text-xs font-medium text-red-600">{errors.password.message}</p>
            )}
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-[#475073]">
            <input
              type="checkbox"
              {...register('rememberMe')}
              className="h-4 w-4 rounded -slate-300 accent-black"
            />
            <span>Keep me signed in on this device</span>
          </label>

          <Button
            type="submit"
            disabled={isSubmitting}
            className="h-11 w-full rounded-full bg-[#111111] text-sm font-bold text-white shadow-md shadow-black/5 transition hover:bg-neutral-800"
          >
            {isSubmitting ? 'Signing In...' : 'Sign In'}
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </form>

        <p className="mt-6 text-center text-xs text-[#5A6282]">
          New to Knowmili?{' '}
          <Link to={registerHref} className="font-bold text-black hover:underline">
            Create a free account
          </Link>
        </p>
      </div>

      {/* Verification Code (OTP) Modal for Unverified Users */}
      {unverifiedCreds && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-md overflow-hidden rounded-[28px] -2 -[#ADFF2F] bg-white p-7 text-center shadow-2xl">
            <div className="mx-auto inline-flex items-center gap-1.5 rounded-full bg-[#ADFF2F] px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-black">
              Email Verification
            </div>

            <div className="mx-auto mt-4 flex h-24 w-24 items-center justify-center rounded-full -2 -[#ADFF2F] bg-[#F6FDE8]">
              <img
                src="/images_hero/Green Dog Waving Animation.gif"
                alt="Knowmili Mascot"
                className="h-20 w-auto object-contain"
              />
            </div>

            <h3 className="mt-4 text-2xl font-black tracking-tight text-black">
              Verify Your Email
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">
              Your email is not verified yet. Enter the 6-digit code sent to{' '}
              <strong className="text-black">{unverifiedCreds.email}</strong>
            </p>

            <div className="mt-6 flex justify-center gap-2">
              {otpDigits.map((digit, index) => (
                <input
                  key={index}
                  id={`login-otp-${index}`}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, '').slice(-1);
                    const next = [...otpDigits];
                    next[index] = val;
                    setOtpDigits(next);
                    setOtpError(null);
                    if (val && index < 5) {
                      document.getElementById(`login-otp-${index + 1}`)?.focus();
                    }
                  }}
                  onPaste={(e) => {
                    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
                    if (!pasted) return;
                    e.preventDefault();
                    const next = ['', '', '', '', '', ''];
                    for (let i = 0; i < pasted.length; i++) {
                      next[i] = pasted[i] ?? '';
                    }
                    setOtpDigits(next);
                    setOtpError(null);
                    const focusIdx = Math.min(pasted.length, 5);
                    document.getElementById(`login-otp-${focusIdx}`)?.focus();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
                      document.getElementById(`login-otp-${index - 1}`)?.focus();
                    }
                  }}
                  className="h-12 w-11 rounded-xl -2 -black/15 bg-[#F6FDE8] text-center text-lg font-extrabold text-black outline-none transition focus:-black focus:bg-white focus:ring-2 focus:ring-[#ADFF2F]"
                />
              ))}
            </div>

            {otpError && <p className="mt-3 text-xs font-semibold text-rose-600">{otpError}</p>}
            {resendMessage && (
              <p className="mt-3 text-xs font-semibold text-emerald-700">{resendMessage}</p>
            )}

            <Button
              type="button"
              disabled={otpSubmitting}
              onClick={async () => {
                const code = otpDigits.join('');
                if (code.length < 6) {
                  setOtpError('Please enter all 6 digits of your verification code.');
                  return;
                }
                setOtpSubmitting(true);
                setOtpError(null);
                try {
                  const verifyRes = await fetch(`${env.VITE_API_BASE_URL}/auth/verify-email`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email: unverifiedCreds.email, code }),
                  });
                  const verifyBody = (await verifyRes.json()) as { message?: string };
                  if (!verifyRes.ok) {
                    setOtpError(verifyBody.message ?? 'Invalid verification code.');
                    return;
                  }

                  // Now sign in automatically
                  const loginRes = await fetch(`${env.VITE_API_BASE_URL}/auth/login`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(unverifiedCreds),
                  });
                  const loginBody = (await loginRes.json()) as {
                    accessToken?: string;
                    refreshToken?: string;
                    user?: AuthUser;
                  };
                  if (loginRes.ok && loginBody.accessToken && loginBody.user) {
                    setSession(loginBody.user, loginBody.accessToken, loginBody.refreshToken);
                    void navigate(
                      postLoginPath(loginBody.user, searchParams.get('redirect')),
                      { replace: true },
                    );
                  }
                } catch {
                  setOtpError('Unable to verify email. Please try again.');
                } finally {
                  setOtpSubmitting(false);
                }
              }}
              className="mt-6 h-11 w-full rounded-full bg-black text-sm font-bold text-[#ADFF2F] hover:bg-neutral-900"
            >
              {otpSubmitting ? 'Verifying...' : 'Verify & Sign In'}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>

            <button
              type="button"
              onClick={async () => {
                setOtpDigits(['', '', '', '', '', '']);
                setOtpError(null);
                setResendMessage(null);
                try {
                  const res = await fetch(`${env.VITE_API_BASE_URL}/auth/resend-verification`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email: unverifiedCreds.email }),
                  });
                  if (res.ok) {
                    setResendMessage(
                      'A new 6-digit verification code has been sent to your email.',
                    );
                  } else {
                    setOtpError('Failed to resend verification code.');
                  }
                } catch {
                  setOtpError('Unable to resend verification code.');
                }
              }}
              className="mt-3 text-xs font-semibold text-slate-500 hover:text-black"
            >
              Didn&apos;t receive a code? Resend
            </button>
          </div>
        </div>
      )}
      {/* Forgot Password Modal */}
      {forgotOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-[28px] -2 -[#ADFF2F] bg-white p-7 shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-[#ADFF2F] px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-black">
                Reset Password
              </span>
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                className="text-xs font-bold text-neutral-500 hover:text-black"
              >
                Close
              </button>
            </div>

            <h3 className="mt-4 text-xl font-black text-black">
              {forgotStep === 'email' ? 'Forgot your password?' : 'Enter Reset Code'}
            </h3>
            <p className="mt-1 text-xs text-neutral-600">
              {forgotStep === 'email'
                ? 'Enter your email address and we will send you a 6-digit reset code.'
                : `Enter the 6-digit code sent to ${forgotEmail} and choose a new password.`}
            </p>

            {forgotError && (
              <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
                {forgotError}
              </p>
            )}
            {forgotSuccess && (
              <p className="mt-3 rounded-xl bg-[#F6FDE8] px-3 py-2 text-xs font-semibold text-emerald-700">
                {forgotSuccess}
              </p>
            )}

            {forgotStep === 'email' ? (
              <div className="mt-4 space-y-4">
                <input
                  type="email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="john.doe@example.com"
                  className="h-11 w-full rounded-xl  -neutral-200 bg-[#F6FDE8]/50 px-4 text-sm text-black focus:-black focus:bg-white focus:outline-none"
                />
                <Button
                  type="button"
                  disabled={forgotLoading}
                  onClick={async () => {
                    if (!forgotEmail.trim()) {
                      setForgotError('Please enter your email address.');
                      return;
                    }
                    setForgotLoading(true);
                    setForgotError(null);
                    try {
                      const res = await fetch(`${env.VITE_API_BASE_URL}/auth/forgot-password`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ email: forgotEmail.trim() }),
                      });
                      const body = (await res.json()) as { message?: string };
                      if (!res.ok) {
                        setForgotError(body.message ?? 'Could not send reset code.');
                        return;
                      }
                      setForgotStep('reset');
                    } catch {
                      setForgotError('Unable to reach server.');
                    } finally {
                      setForgotLoading(false);
                    }
                  }}
                  className="h-11 w-full rounded-full bg-black text-sm font-bold text-[#ADFF2F] hover:bg-neutral-900"
                >
                  {forgotLoading ? 'Sending...' : 'Send Reset Code'}
                </Button>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={forgotCode}
                  onChange={(e) => setForgotCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="6-digit code"
                  className="h-11 w-full rounded-xl  -neutral-200 bg-[#F6FDE8]/50 px-4 text-sm font-bold tracking-widest text-black focus:-black focus:bg-white focus:outline-none"
                />
                <input
                  type="password"
                  value={forgotNewPassword}
                  onChange={(e) => setForgotNewPassword(e.target.value)}
                  placeholder="New password (min. 8 chars)"
                  className="h-11 w-full rounded-xl  -neutral-200 bg-[#F6FDE8]/50 px-4 text-sm text-black focus:-black focus:bg-white focus:outline-none"
                />
                <Button
                  type="button"
                  disabled={forgotLoading}
                  onClick={async () => {
                    if (forgotCode.length < 6 || forgotNewPassword.length < 8) {
                      setForgotError(
                        'Enter the 6-digit code and a password of at least 8 characters.',
                      );
                      return;
                    }
                    setForgotLoading(true);
                    setForgotError(null);
                    try {
                      const res = await fetch(`${env.VITE_API_BASE_URL}/auth/reset-password`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          email: forgotEmail.trim(),
                          code: forgotCode,
                          newPassword: forgotNewPassword,
                        }),
                      });
                      const body = (await res.json()) as { message?: string };
                      if (!res.ok) {
                        setForgotError(body.message ?? 'Failed to reset password.');
                        return;
                      }
                      setForgotSuccess(
                        'Password reset! You can now sign in with your new password.',
                      );
                      setTimeout(() => setForgotOpen(false), 1500);
                    } catch {
                      setForgotError('Unable to reach server.');
                    } finally {
                      setForgotLoading(false);
                    }
                  }}
                  className="h-11 w-full rounded-full bg-black text-sm font-bold text-[#ADFF2F] hover:bg-neutral-900"
                >
                  {forgotLoading ? 'Resetting...' : 'Reset Password'}
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </AuthShell>
  );
}
