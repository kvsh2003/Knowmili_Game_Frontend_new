import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';
import { useAuthStore, type AuthUser } from '@/stores/auth.store';
import { AuthShell } from './AuthShell';

const registerSchema = z
  .object({
    displayName: z.string().min(2, 'Please enter your full name'),
    email: z.string().email('Please enter a valid email address'),
    targetTrack: z.enum(['JLPT_N5', 'JLPT_N4', 'JFT_BASIC', 'SSW_SKILL_TEST']),
    locale: z.enum(['en', 'si', 'ta', 'vi', 'id', 'ne']),
    accountType: z.enum(['STUDENT', 'TEACHER']),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string().min(8, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setSession = useAuthStore((state) => state.setSession);
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pendingAuth, setPendingAuth] = useState<{
    user: AuthUser;
    accessToken: string;
  } | null>(null);
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpSubmitting, setOtpSubmitting] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      targetTrack: 'JLPT_N5',
      locale: 'en',
      accountType: 'STUDENT',
    },
  });
  const accountType = watch('accountType');

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      const response = await fetch(`${env.VITE_API_BASE_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: values.displayName,
          email: values.email,
          password: values.password,
          targetTrack: values.targetTrack,
          locale: values.locale,
          accountType: values.accountType,
        }),
      });

      const data = (await response.json()) as {
        accessToken?: string;
        user?: AuthUser;
        message?: string | string[];
      };

      if (!response.ok || !data.accessToken || !data.user) {
        const msg = Array.isArray(data.message) ? data.message[0] : data.message;
        setServerError(msg ?? 'Could not complete registration');
        return;
      }

      setPendingAuth({ user: data.user, accessToken: data.accessToken });
    } catch {
      setServerError('Unable to reach the server. Please make sure the backend is running.');
    }
  };

  return (
    <AuthShell mode="register">
      <div>
        <h1 className="text-2xl font-extrabold text-[#11183C]">Create your free account</h1>
        <p className="mt-1 text-sm text-[#5A6282]">
          Choose your exam track and preferred language to get started.
        </p>

        {serverError && (
          <div className="mt-4 rounded-xl  -red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-3.5">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#11183C]">
              I am registering as
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(['STUDENT', 'TEACHER'] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setValue('accountType', type)}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    accountType === type
                      ? 'border-neutral-300 bg-[#ADFF2F] text-black'
                      : 'border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50'
                  }`}
                >
                  {type === 'STUDENT' ? 'Student (Learner)' : 'Teacher (Educator)'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#11183C]" htmlFor="reg-name">
              Full Name
            </label>
            <div className="relative mt-1">
              <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="reg-name"
                type="text"
                placeholder="John Doe"
                {...register('displayName')}
                className="h-10 w-full rounded-xl  -slate-200 bg-[#F6FDE8] pr-4 pl-10 text-sm text-[#11183C] placeholder:text-slate-400 focus: focus:bg-white focus:outline-none"
              />
            </div>
            {errors.displayName && (
              <p className="mt-1 text-xs font-medium text-red-600">{errors.displayName.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-[#11183C]" htmlFor="reg-email">
              Email Address
            </label>
            <div className="relative mt-1">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="reg-email"
                type="email"
                placeholder="john.doe@example.com"
                {...register('email')}
                className="h-10 w-full rounded-xl  -slate-200 bg-[#F6FDE8] pr-4 pl-10 text-sm text-[#11183C] placeholder:text-slate-400 focus: focus:bg-white focus:outline-none"
              />
            </div>
            {errors.email && (
              <p className="mt-1 text-xs font-medium text-red-600">{errors.email.message}</p>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-[#11183C]" htmlFor="reg-track">
                Target Exam Track
              </label>
              <select
                id="reg-track"
                {...register('targetTrack')}
                className="mt-1 h-10 w-full rounded-xl  -slate-200 bg-[#F6FDE8] px-3 text-sm text-[#11183C] focus: focus:bg-white focus:outline-none"
              >
                <option value="JLPT_N5">JLPT N5</option>
                <option value="JLPT_N4">JLPT N4</option>
                <option value="JFT_BASIC">JFT-Basic</option>
                <option value="SSW_SKILL_TEST">SSW Skill Test</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#11183C]" htmlFor="reg-locale">
                Preferred Language
              </label>
              <select
                id="reg-locale"
                {...register('locale')}
                className="mt-1 h-10 w-full rounded-xl  -slate-200 bg-[#F6FDE8] px-3 text-sm text-[#11183C] focus: focus:bg-white focus:outline-none"
              >
                <option value="en">English</option>
                <option value="si">Sinhala (සිංහල)</option>
                <option value="ta">Tamil (தமிழ்)</option>
                <option value="vi">Vietnamese</option>
                <option value="id">Indonesian</option>
                <option value="ne">Nepali</option>
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-[#11183C]" htmlFor="reg-password">
                Password
              </label>
              <div className="relative mt-1">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Min. 8 chars"
                  {...register('password')}
                  className="h-10 w-full rounded-xl  -slate-200 bg-[#F6FDE8] pr-9 pl-10 text-sm text-[#11183C] placeholder:text-slate-400 focus: focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && (
                <p className="mt-1 text-xs font-medium text-red-600">{errors.password.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-[#11183C]" htmlFor="reg-confirm">
                Confirm Password
              </label>
              <div className="relative mt-1">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="reg-confirm"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Repeat password"
                  {...register('confirmPassword')}
                  className="h-10 w-full rounded-xl  -slate-200 bg-[#F6FDE8] pr-3 pl-10 text-sm text-[#11183C] placeholder:text-slate-400 focus: focus:bg-white focus:outline-none"
                />
              </div>
              {errors.confirmPassword && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {errors.confirmPassword.message}
                </p>
              )}
            </div>
          </div>

          <Button
            type="submit"
            disabled={isSubmitting}
            className="mt-1 h-11 w-full rounded-full bg-black text-sm font-bold text-[#ADFF2F] shadow-md shadow-black/5 transition hover:bg-neutral-900"
          >
            {isSubmitting ? 'Creating Account...' : 'Create Free Account'}
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </form>

        <p className="mt-5 text-center text-xs text-[#5A6282]">
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-bold text-black underline decoration-[#ADFF2F] decoration-2 underline-offset-4 hover:text-neutral-700"
          >
            Sign in instead
          </Link>
        </p>
      </div>

      {/* Verification Code (OTP) Modal */}
      {pendingAuth && (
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
              We sent a 6-digit verification code to{' '}
              <strong className="text-black">{pendingAuth.user.email}</strong>
            </p>

            <div className="mt-6 flex justify-center gap-2">
              {otpDigits.map((digit, index) => (
                <input
                  key={index}
                  id={`otp-${index}`}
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
                      document.getElementById(`otp-${index + 1}`)?.focus();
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
                    document.getElementById(`otp-${focusIdx}`)?.focus();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
                      document.getElementById(`otp-${index - 1}`)?.focus();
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
                  const res = await fetch(`${env.VITE_API_BASE_URL}/auth/verify-email`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email: pendingAuth.user.email, code }),
                  });
                  const body = (await res.json()) as { message?: string };
                  if (!res.ok) {
                    setOtpError(body.message ?? 'Invalid verification code.');
                    return;
                  }
                  setSession(pendingAuth.user, pendingAuth.accessToken);
                  const redirect = searchParams.get('redirect');
                  if (redirect && redirect.startsWith('/')) {
                    const finalPath = redirect.startsWith(`/${pendingAuth.user.id}/`)
                      ? redirect
                      : `/${pendingAuth.user.id}${redirect}`;
                    void navigate(finalPath);
                  } else if (pendingAuth.user.role === 'TEACHER') {
                    void navigate('/teacher/dashboard');
                  } else {
                    void navigate(`/${pendingAuth.user.id}/dashboard`);
                  }
                } catch {
                  setOtpError('Unable to verify email. Please try again.');
                } finally {
                  setOtpSubmitting(false);
                }
              }}
              className="mt-6 h-11 w-full rounded-full bg-black text-sm font-bold text-[#ADFF2F] hover:bg-neutral-900"
            >
              {otpSubmitting ? 'Verifying...' : 'Verify & Continue'}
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
                    body: JSON.stringify({ email: pendingAuth.user.email }),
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
    </AuthShell>
  );
}
