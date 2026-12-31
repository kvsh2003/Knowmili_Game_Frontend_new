import { useEffect, useId, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, ArrowUp, Lock, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { env } from '@/config/env';
import { useAuthStore } from '@/stores/auth.store';
import './geminiChatbot.css';

interface ChatMessage {
  id: string;
  role: 'bot' | 'user';
  text: string;
  actionLabel?: string;
  actionTo?: string;
}

export interface ChatbotContext {
  prompt?: string;
  japaneseText?: string;
  theoryTitle?: string;
  theoryContent?: string;
  explanation?: string;
}

interface AiChatApiResponse {
  reply?: string;
  actionLabel?: string;
  actionTo?: string;
  suggestions?: string[];
  mode?: 'GUEST' | 'AUTHENTICATED';
  provider?: 'gemini' | 'fallback';
  model?: string;
}

function GeminiStarMark({
  className = 'h-5 w-5',
  thinking = false,
}: {
  className?: string;
  thinking?: boolean;
}) {
  const gradId = useId();
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={`${className} ${thinking ? 'gemini-star-thinking' : ''}`}
    >
      <defs>
        <linearGradient id={gradId} x1="2" y1="2" x2="26" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1BA1E3" />
          <stop offset="42%" stopColor="#4285F4" />
          <stop offset="74%" stopColor="#9B72CB" />
          <stop offset="100%" stopColor="#D96570" />
        </linearGradient>
      </defs>
      <path
        d="M14 1.5C14.7 8.4 19.6 13.3 26.5 14C19.6 14.7 14.7 19.6 14 26.5C13.3 19.6 8.4 14.7 1.5 14C8.4 13.3 13.3 8.4 14 1.5Z"
        fill={`url(#${gradId})`}
      />
    </svg>
  );
}

function createInitialMessage(isAuthenticated: boolean): ChatMessage {
  return {
    id: 'welcome',
    role: 'bot',
    text: isAuthenticated
      ? 'Hi! I am your Knowmili AI tutor powered by Gemini. Ask me in Sinhala, English, or Japanese about your courses, progress, grammar, exam questions, or navigating Knowmili!'
      : 'Hi! I am Knowmili AI. Ask me about courses, pricing, Japanese/English/Sinhala grammar, or finding teachers. (Guest mode — sign in anytime for personalized progress help!)',
  };
}

function defaultQuickChips(isAuthenticated: boolean, hasQuestionContext: boolean): string[] {
  if (hasQuestionContext) {
    return ['Explain this question in Sinhala', 'Give me a grammar hint', 'Show Theory tip'];
  }
  if (isAuthenticated) {
    return ['Show my streak & progress', 'Explain Japanese は vs が', 'Which course should I study?'];
  }
  return ['What courses are on Knowmili?', 'Explain Japanese は vs が', 'How do pricing plans work?'];
}

export function KnowmiliStudyChatbot({ context }: { context?: ChatbotContext }) {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const isAuthenticated = Boolean(user?.id && accessToken);
  const sessionKey = isAuthenticated ? user!.id : 'guest';
  const firstName = isAuthenticated
    ? (user?.displayName || 'Learner').split(' ')[0] || 'Learner'
    : 'there';

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    createInitialMessage(isAuthenticated),
  ]);
  const [dynamicChips, setDynamicChips] = useState<string[] | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Strict privacy reset whenever auth session changes (login / logout / switch user)
  useEffect(() => {
    abortRef.current?.abort();
    setIsThinking(false);
    setDynamicChips(null);
    setMessages([createInitialMessage(isAuthenticated)]);
  }, [sessionKey, isAuthenticated]);

  useEffect(() => {
    if (open) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isThinking, open]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isThinking) return;

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text: trimmed };
    const nextHistory = messages
      .filter((m) => m.id !== 'welcome')
      .slice(-10)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsThinking(true);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      // Only attach Authorization header when the user is signed in
      if (isAuthenticated && accessToken) {
        headers.Authorization = `Bearer ${accessToken}`;
      }

      const res = await fetch(`${env.VITE_API_BASE_URL}/ai-assistant/chat`, {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          message: trimmed,
          history: nextHistory,
          currentPath: location.pathname,
          ...(context ? { context } : {}),
        }),
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const data = (await res.json()) as AiChatApiResponse;
      const botMsg: ChatMessage = {
        id: `b-${Date.now() + 1}`,
        role: 'bot',
        text:
          data.reply?.trim() ||
          'I could not generate a response right now. Please try asking again.',
        actionLabel: data.actionLabel,
        actionTo: data.actionTo,
      };
      setMessages((prev) => [...prev, botMsg]);
      if (Array.isArray(data.suggestions) && data.suggestions.length > 0) {
        setDynamicChips(data.suggestions.slice(0, 3));
      }
    } catch (error) {
      if ((error as Error)?.name === 'AbortError') return;
      setMessages((prev) => [
        ...prev,
        {
          id: `b-err-${Date.now()}`,
          role: 'bot',
          text: 'Sorry, I could not reach Knowmili AI right now. Please check your connection and try again.',
        },
      ]);
    } finally {
      setIsThinking(false);
    }
  };

  const resetChat = () => {
    abortRef.current?.abort();
    setIsThinking(false);
    setDynamicChips(null);
    setMessages([createInitialMessage(isAuthenticated)]);
  };

  const quickChips =
    dynamicChips ?? defaultQuickChips(isAuthenticated, Boolean(context?.prompt));

  const isFreshChat = messages.length === 1 && !isThinking;

  return (
    <div className="fixed right-4 bottom-4 z-50 sm:right-6 sm:bottom-6">
      {open ? (
        <div className="gemini-window-enter flex h-[min(82vh,560px)] w-[min(92vw,404px)] flex-col overflow-hidden rounded-[28px] border border-[#DDE3EA] bg-white shadow-[0_24px_64px_rgba(31,41,55,0.18)]">
          {/* Clean Google Gemini Header */}
          <div className="flex items-center justify-between border-b border-[#EEF2F6] bg-white/95 px-5 py-3.5 backdrop-blur-md">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#F0F4F9]">
                <GeminiStarMark className="h-5 w-5" thinking={isThinking} />
              </span>
              <div>
                <div className="flex items-center gap-1.5">
                  <p className="text-[14px] font-bold tracking-tight text-[#1F1F1F]">
                    Knowmili AI
                  </p>
                  {isAuthenticated ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F0FE] px-2 py-0.5 text-[10px] font-bold text-[#1967D2]">
                      <ShieldCheck className="h-2.5 w-2.5" />
                      Personal AI
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F1F3F4] px-2 py-0.5 text-[10px] font-bold text-[#5F6368]">
                      <Lock className="h-2.5 w-2.5" />
                      Guest Mode
                    </span>
                  )}
                </div>
                <p className="flex items-center gap-1.5 text-[11px] font-medium text-[#5F6368]">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Gemini · Sinhala, English &amp; Japanese
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {messages.length > 1 && (
                <button
                  type="button"
                  onClick={resetChat}
                  title="New chat"
                  aria-label="New chat"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#5F6368] transition hover:bg-[#F0F4F9] hover:text-[#1F1F1F]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#5F6368] transition hover:bg-[#F0F4F9] hover:text-[#1F1F1F]"
                aria-label="Close chatbot"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages Stream */}
          <div className="gemini-scroll flex-1 space-y-4 overflow-y-auto bg-white px-5 py-4 text-[13px]">
            {/* Signature Gemini Gradient Hero Greeting on fresh chat */}
            {isFreshChat && (
              <div className="pb-1 pt-2">
                <h2 className="gemini-gradient-text text-2xl font-extrabold tracking-tight">
                  Hello, {firstName}
                </h2>
                <p className="mt-0.5 text-[15px] font-medium text-[#9AA0A6]">
                  How can I help you learn today?
                </p>
              </div>
            )}

            {messages.map((m) =>
              m.role === 'user' ? (
                <div key={m.id} className="gemini-msg-enter flex justify-end">
                  <div className="max-w-[82%] whitespace-pre-line rounded-[22px] rounded-tr-md bg-[#F0F4F9] px-4 py-2.5 font-medium leading-relaxed text-[#1F1F1F]">
                    {m.text}
                  </div>
                </div>
              ) : (
                <div key={m.id} className="gemini-msg-enter flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F0F4F9]">
                    <GeminiStarMark className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1 whitespace-pre-line leading-relaxed text-[#1F1F1F]">
                    <p>{m.text}</p>
                    {m.actionLabel && m.actionTo && (
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          void navigate(m.actionTo!);
                        }}
                        className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-[#D2E3FC] bg-[#E8F0FE] px-3.5 py-1.5 text-[11.5px] font-bold text-[#1967D2] transition hover:bg-[#D2E3FC]"
                      >
                        <span>{m.actionLabel}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ),
            )}

            {/* Smooth 3-Dots Gemini Typing Indicator */}
            {isThinking && (
              <div className="gemini-msg-enter flex items-center gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F0F4F9]">
                  <GeminiStarMark className="h-3.5 w-3.5" thinking />
                </span>
                <div
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#F0F4F9] px-4 py-2.5"
                  aria-label="Knowmili AI is typing"
                >
                  <span className="gemini-typing-dot" />
                  <span className="gemini-typing-dot" />
                  <span className="gemini-typing-dot" />
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Material-3 Suggestion Chips */}
          <div className="flex flex-wrap gap-1.5 bg-white px-4 pt-1 pb-2.5">
            {quickChips.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={isThinking}
                onClick={() => void sendMessage(chip)}
                className="rounded-full bg-[#F0F4F9] px-3 py-1.5 text-[11px] font-semibold text-[#1F1F1F] transition hover:-translate-y-0.5 hover:bg-[#E4ECF7] hover:text-[#1967D2] disabled:opacity-50"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Floating Gemini Pill Prompt Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="bg-white px-4 pt-1 pb-4"
          >
            <div className="flex items-center gap-2 rounded-full border border-transparent bg-[#F0F4F9] py-1.5 pr-1.5 pl-4 transition-all focus-within:border-[#4285F4]/45 focus-within:bg-white focus-within:shadow-[0_0_0_3px_rgba(66,133,244,0.12)]">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  isAuthenticated
                    ? 'Ask about your courses, grammar, or streak...'
                    : 'Ask about courses, grammar, or pricing...'
                }
                className="h-9 flex-1 bg-transparent text-[13px] font-medium text-[#1F1F1F] placeholder:text-[#5F6368] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!input.trim() || isThinking}
                className="gemini-send-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white transition disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Send"
              >
                <ArrowUp className="h-4 w-4 stroke-[2.5]" />
              </button>
            </div>
          </form>
        </div>
      ) : (
        /* Floating Gemini Launcher Pill with Seamless Running Border & Glow Drop Shadow */
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="gemini-fab-shell group inline-flex transition-transform duration-200 hover:scale-105 active:scale-95"
        >
          <span className="relative inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-xs font-extrabold text-[#1F1F1F]">
            <GeminiStarMark className="h-4 w-4 transition-transform duration-500 group-hover:rotate-90" />
            <span>Ask Knowmili AI</span>
          </span>
        </button>
      )}
    </div>
  );
}
