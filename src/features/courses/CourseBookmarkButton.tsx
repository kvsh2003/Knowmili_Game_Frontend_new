import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { env } from '@/config/env';
import { useAuthStore } from '@/stores/auth.store';

export interface CourseBookmark {
  id: string;
  courseId: string;
  kind: 'category' | 'subcategory' | 'course' | 'alphabet' | 'theory';
  title: string;
  description: string;
  path: string;
  createdAt: string;
}

export function useCourseBookmarks(userId: string) {
  return useQuery<CourseBookmark[]>({
    queryKey: ['course-bookmarks', userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const res = await fetch(
        `${env.VITE_API_BASE_URL}/catalog/course-bookmarks?userId=${encodeURIComponent(userId)}`,
        { cache: 'no-store' },
      );
      if (!res.ok) return [];
      return (await res.json()) as CourseBookmark[];
    },
  });
}

export function CourseBookmarkButton({
  courseId,
  kind,
  title,
  description,
  path,
}: {
  courseId: string;
  kind: CourseBookmark['kind'];
  title: string;
  description?: string;
  path: string;
}) {
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: bookmarks = [] } = useCourseBookmarks(user?.id ?? '');
  const saved = bookmarks.some((item) => item.courseId === courseId && item.kind === kind);

  const toggle = useMutation({
    mutationFn: async () => {
      if (!user?.id) {
        navigate(`/login?redirect=${encodeURIComponent(window.location.pathname)}`);
        return;
      }
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/course-bookmarks`, {
        method: saved ? 'DELETE' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          courseId,
          kind,
          title,
          description: description ?? '',
          path,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { message?: string | string[] } | null;
        const message = Array.isArray(body?.message) ? body.message[0] : body?.message;
        throw new Error(message || 'Could not update this bookmark.');
      }
      return (await res.json()) as CourseBookmark[];
    },
    onSuccess: (next) => {
      if (!user?.id || !next) return;
      queryClient.setQueryData(['course-bookmarks', user.id], next);
    },
  });

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={() => toggle.mutate()}
        disabled={toggle.isPending}
        aria-pressed={saved}
        title={saved ? 'Remove bookmark' : 'Bookmark this course'}
        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold ${
          saved ? 'bg-[#11183C] text-[#ADFF2F]' : 'bg-[#F6FDE8] text-black'
        }`}
      >
        <Bookmark className={`h-3.5 w-3.5 ${saved ? 'fill-[#ADFF2F]' : ''}`} />
        {saved ? 'Saved' : 'Bookmark'}
      </button>
      {toggle.isError && (
        <span className="max-w-36 text-right text-[10px] font-bold text-red-600">
          {toggle.error instanceof Error ? toggle.error.message : 'Could not update this bookmark.'}
        </span>
      )}
    </span>
  );
}
