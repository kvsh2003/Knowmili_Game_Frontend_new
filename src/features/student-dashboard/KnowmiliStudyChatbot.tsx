import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Bot, Send, Sparkles, X } from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';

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

function generateBotReply(
  input: string,
  userId: string,
  ctx?: ChatbotContext,
): Omit<ChatMessage, 'id' | 'role'> {
  const q = input.trim().toLowerCase();

  if (q.includes('hint') || q.includes('question') || q.includes('explain') || q.includes('ප්‍රශ්න')) {
    if (ctx?.prompt) {
      const parts: string[] = [`Current Question: ${ctx.prompt}`];
      if (ctx.japaneseText) parts.push(`Japanese: ${ctx.japaneseText}`);
      if (ctx.explanation) parts.push(`Explanation: ${ctx.explanation}`);
      else if (ctx.theoryContent) parts.push(`Theory Tip: ${ctx.theoryContent.slice(0, 260)}...`);
      else parts.push('Read the options carefully and look at the particles/verb endings!');
      return {
        text: parts.join('\n\n'),
        actionLabel: 'Open Theory Library',
        actionTo: `/${userId}/dashboard/theory`,
      };
    }
    return {
      text: 'Open any exam question and ask me — I can explain the question, Japanese text, and grammar tips!',
    };
  }

  if (q.includes('theory') || q.includes('grammar') || q.includes('තියරි')) {
    if (ctx?.theoryTitle || ctx?.theoryContent) {
      return {
        text: `${ctx.theoryTitle || 'Theory Guide'}\n\n${ctx.theoryContent || 'Open the Theory Library in your dashboard to read the full lesson.'}`,
        actionLabel: 'Open Theory Library',
        actionTo: `/${userId}/dashboard/theory`,
      };
    }
    return {
      text: 'You can read full grammar and kanji theory lessons in Theory Library!',
      actionLabel: 'Open Theory Library',
      actionTo: `/${userId}/dashboard/theory`,
    };
  }

  if (q.includes('heart') || q.includes('gem') || q.includes('diamond') || q.includes('xp')) {
    return {
      text: '• Hearts: Used when you make a mistake in a new level. Refill them in Practice or with Gems.\n• Gems & Diamonds: Earned from daily study rewards and used to unlock questions or refill hearts.\n• XP: Earned by completing levels, games, and practice sessions!',
      actionLabel: 'Open Shop',
      actionTo: `/${userId}/dashboard/shop`,
    };
  }

  if (q.includes('game') || q.includes('store')) {
    return {
      text: 'Play Hiragana/Katakana Sakura Match, Kanji Falling Match, Galaxy Space Shooter, Turbo Traffic Racer, and Ninja Jungle Quest!',
      actionLabel: 'Open Games Store',
      actionTo: `/${userId}/dashboard/games-store`,
    };
  }

  if (q.includes('vocab') || q.includes('kanji')) {
    return {
      text: 'Open Vocabulary or Kanji Bank in your dashboard to study all words and kanji with pronunciation!',
      actionLabel: 'Open Vocabulary',
      actionTo: `/${userId}/dashboard/vocabulary`,
    };
  }

  if (q.includes('teacher') || q.includes('class') || q.includes('book')) {
    return {
      text: 'Browse certified Japanese teachers, check their available dates, and book 1-on-1 or group sessions!',
      actionLabel: 'Find a Teacher',
      actionTo: `/${userId}/dashboard/find-teacher`,
    };
  }

  return {
    text: 'I am Knowmili Study Assistant! Ask me about:\n• Explaining the current question or theory\n• Vocabulary & Kanji help\n• Hearts, Gems, Diamonds & XP\n• Games Store & Teachers',
  };
}

export function KnowmiliStudyChatbot({ context }: { context?: ChatbotContext }) {
  const navigate = useNavigate();
  const userId = useAuthStore((s) => s.user?.id) || 'guest';
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'bot',
      text: 'Hi! I am your Knowmili Study Assistant. Need help with a question, theory, vocabulary, or navigating Knowmili?',
    },
  ]);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open]);

  const sendMessage = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text: trimmed };
    const reply = generateBotReply(trimmed, userId, context);
    const botMsg: ChatMessage = {
      id: `b-${Date.now() + 1}`,
      role: 'bot',
      ...reply,
    };
    setMessages((prev) => [...prev, userMsg, botMsg]);
    setInput('');
  };

  const quickChips = context?.prompt
    ? ['Explain this question', 'Show Theory tip', 'How do Hearts & Gems work?']
    : ['How do Hearts & Gems work?', 'Where is Vocabulary & Kanji?', 'How to use Games Store?'];

  return (
    <div className="fixed right-5 bottom-5 z-50">
      {open ? (
        <div className="flex h-[450px] w-[350px] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
          <div className="flex items-center justify-between bg-black px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#ADFF2F] text-black">
                <Bot className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-black">Knowmili AI Assistant</p>
                <p className="text-[10px] font-semibold text-[#ADFF2F]">
                  Online · Study &amp; Theory Helper
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-full p-1 text-slate-300 hover:bg-white/10 hover:text-white"
              aria-label="Close chatbot"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto bg-slate-50 p-3 text-xs">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 py-2 leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-black font-semibold text-white'
                      : 'bg-white font-medium text-slate-800 shadow-2xs ring-1 ring-slate-200'
                  }`}
                >
                  <p>{m.text}</p>
                  {m.actionLabel && m.actionTo && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        void navigate(m.actionTo!);
                      }}
                      className="mt-2 inline-flex items-center gap-1 rounded-full bg-black px-3 py-1 text-[11px] font-extrabold text-[#ADFF2F] transition hover:opacity-90"
                    >
                      <span>{m.actionLabel}</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          <div className="flex flex-wrap gap-1.5 border-t border-slate-100 bg-white px-3 py-2">
            {quickChips.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => sendMessage(chip)}
                className="rounded-full bg-[#F6FDE8] px-2.5 py-1 text-[10px] font-extrabold text-slate-800 ring-1 ring-[#58CC02]/30 hover:bg-[#ADFF2F]/40"
              >
                {chip}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex items-center gap-2 border-t border-slate-100 bg-white p-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask anything..."
              className="h-9 flex-1 rounded-full border border-slate-200 bg-slate-50 px-3.5 text-xs font-semibold outline-none focus:border-black"
            />
            <button
              type="submit"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-black text-[#ADFF2F] hover:opacity-90"
              aria-label="Send"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 rounded-full bg-black px-4 py-3 text-xs font-extrabold text-[#ADFF2F] shadow-xl ring-2 ring-[#ADFF2F]/40 transition hover:scale-105"
        >
          <Sparkles className="h-4 w-4" />
          Ask Knowmili AI
        </button>
      )}
    </div>
  );
}
