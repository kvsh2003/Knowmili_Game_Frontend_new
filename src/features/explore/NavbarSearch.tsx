import { FormEvent, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';

export function NavbarSearch({ className = '' }: { className?: string }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [query, setQuery] = useState(params.get('q') ?? '');

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const next = query.trim();
    if (!next) return;
    void navigate(`/search?q=${encodeURIComponent(next)}`);
  };

  return (
    <form onSubmit={onSubmit} className={`relative min-w-0 flex-1 ${className}`}>
      <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6a6f73]" />
      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search for anything"
        aria-label="Search for anything"
        className="h-11 w-full rounded-full border border-[#9194ac] bg-white py-2 pl-11 pr-4 text-sm text-[#1c1d1f] outline-none transition placeholder:text-[#6a6f73] hover:border-[#6a6f73] focus:border-[#6d28d2] focus:ring-1 focus:ring-[#6d28d2]"
      />
    </form>
  );
}
