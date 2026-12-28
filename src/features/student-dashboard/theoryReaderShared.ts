import { env } from '@/config/env';

export type TheoryHighlightColor = 'yellow' | 'green' | 'pink' | 'blue';

export interface TheoryReaderHighlight {
  id: string;
  quote: string;
  prefix: string;
  suffix: string;
  color: TheoryHighlightColor;
  comment: string;
  createdAt: string;
}

export interface TheoryReaderNote {
  id: string;
  text: string;
  quote: string;
  createdAt: string;
}

export interface TheoryReaderRemember {
  id: string;
  text: string;
  createdAt: string;
}

export interface TheoryReaderState {
  userId: string;
  theoryId: string;
  highlights: TheoryReaderHighlight[];
  notes: TheoryReaderNote[];
  rememberItems: TheoryReaderRemember[];
  bookmarked: boolean;
  markedRead: boolean;
  fontSize: number;
  scrollTop: number;
  updatedAt: string;
}

export const THEORY_HIGHLIGHT_COLORS: Array<{
  id: TheoryHighlightColor;
  label: string;
  swatch: string;
  background: string;
}> = [
  { id: 'yellow', label: 'Yellow', swatch: '#FDE047', background: '#FEF08A' },
  { id: 'green', label: 'Green', swatch: '#ADFF2F', background: '#D9F99D' },
  { id: 'pink', label: 'Pink', swatch: '#F9A8D4', background: '#FBCFE8' },
  { id: 'blue', label: 'Blue', swatch: '#93C5FD', background: '#BFDBFE' },
];

export function emptyTheoryReaderState(userId: string, theoryId: string): TheoryReaderState {
  return {
    userId,
    theoryId,
    highlights: [],
    notes: [],
    rememberItems: [],
    bookmarked: false,
    markedRead: false,
    fontSize: 16,
    scrollTop: 0,
    updatedAt: '',
  };
}

export function newTheoryReaderId() {
  return `tr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function fetchTheoryReaderStates(userId: string): Promise<TheoryReaderState[]> {
  if (!userId) return [];
  const res = await fetch(
    `${env.VITE_API_BASE_URL}/catalog/theory-reader?userId=${encodeURIComponent(userId)}`,
    { cache: 'no-store' },
  );
  if (!res.ok) return [];
  return (await res.json()) as TheoryReaderState[];
}

export async function saveTheoryReaderState(state: TheoryReaderState): Promise<TheoryReaderState> {
  const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/theory-reader`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      userId: state.userId,
      theoryId: state.theoryId,
      highlights: state.highlights,
      notes: state.notes,
      rememberItems: state.rememberItems,
      bookmarked: state.bookmarked,
      markedRead: state.markedRead,
      fontSize: state.fontSize,
      scrollTop: state.scrollTop,
    }),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: string | string[] } | null;
    const message = Array.isArray(body?.message) ? body.message[0] : body?.message;
    throw new Error(message || 'Could not save theory notes');
  }
  return (await res.json()) as TheoryReaderState;
}
