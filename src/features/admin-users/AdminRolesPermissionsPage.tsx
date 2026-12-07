import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Save, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';

interface RolePolicyRecord {
  id: string;
  role: string;
  label: string;
  description?: string;
  permissions: string[];
}

const ALL_PERMISSIONS = [
  { key: 'courses.view', label: 'View Courses' },
  { key: 'courses.manage', label: 'Manage Categories & Levels' },
  { key: 'exams.play', label: 'Play Exams' },
  { key: 'exams.manage', label: 'Create & Edit Exams' },
  { key: 'exams.review', label: 'Review Exams' },
  { key: 'theory.view', label: 'View Theory' },
  { key: 'theory.manage', label: 'Manage Theory Docs' },
  { key: 'learning_paths.play', label: 'Play Learning Paths' },
  { key: 'learning_paths.manage', label: 'Build Learning Paths' },
  { key: 'students.view', label: 'View Student Progress' },
  { key: 'users.manage', label: 'Manage Users & Staff' },
  { key: 'roles.manage', label: 'Configure RBAC Policies' },
] as const;

export function AdminRolesPermissionsPage() {
  const queryClient = useQueryClient();
  const [savedRole, setSavedRole] = useState<string | null>(null);
  const [draftPerms, setDraftPerms] = useState<Record<string, string[]>>({});

  const { data: policies = [], isLoading } = useQuery<RolePolicyRecord[]>({
    queryKey: ['admin-role-policies'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/role-policies`);
      if (!res.ok) throw new Error('Failed to load role policies');
      return (await res.json()) as RolePolicyRecord[];
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (policy: RolePolicyRecord) => {
      const perms = draftPerms[policy.role] ?? policy.permissions;
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/role-policies`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: policy.role,
          label: policy.label,
          description: policy.description ?? '',
          permissions: perms,
        }),
      });
      if (!res.ok) throw new Error('Failed to save role policy');
      return (await res.json()) as RolePolicyRecord;
    },
    onSuccess: (saved) => {
      setSavedRole(saved.role);
      void queryClient.invalidateQueries({ queryKey: ['admin-role-policies'] });
    },
  });

  const togglePermission = (role: string, currentPerms: string[], permKey: string) => {
    setSavedRole(null);
    const active = draftPerms[role] ?? currentPerms;
    const next = active.includes(permKey)
      ? active.filter((p) => p !== permKey)
      : [...active, permKey];
    setDraftPerms((prev) => ({ ...prev, [role]: next }));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Roles &amp; Access Policies</h1>
        <p className="text-sm text-slate-500">
          Configure granular RBAC permissions for Students, Teachers, Content Creators, Reviewers,
          and Administrators.
        </p>
      </div>

      {savedRole && (
        <div className="flex items-center gap-2 rounded-2xl  -emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-[#2E7D1B]">
          <CheckCircle2 className="h-4 w-4" />
          <span>Saved permissions for {savedRole}!</span>
        </div>
      )}

      {isLoading ? (
        <div className="rounded-2xl  -slate-200 bg-white p-10 text-center text-xs text-slate-500">
          Loading role policies...
        </div>
      ) : (
        <div className="space-y-4">
          {policies.map((policy) => {
            const activePerms = draftPerms[policy.role] ?? policy.permissions ?? [];
            return (
              <div
                key={policy.role}
                className="rounded-2xl  -slate-200 bg-white p-5 shadow-md shadow-black/5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 -b -slate-100 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-[#000000]" />
                      <h2 className="text-base font-extrabold text-[#11183C]">{policy.label}</h2>
                      <span className="rounded-full bg-[#ADFF2F] px-2.5 py-0.5 text-[11px] font-bold text-[#000000]">
                        {policy.role}
                      </span>
                    </div>
                    {policy.description && (
                      <p className="mt-1 text-xs text-slate-500">{policy.description}</p>
                    )}
                  </div>

                  <Button
                    type="button"
                    onClick={() => saveMutation.mutate(policy)}
                    disabled={saveMutation.isPending}
                    className="h-9 rounded-xl bg-[#000000] text-xs font-bold text-white hover:bg-[#6844BF]"
                  >
                    <Save className="mr-1.5 h-3.5 w-3.5" />
                    Save {policy.role}
                  </Button>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                  {ALL_PERMISSIONS.map((perm) => {
                    const checked = activePerms.includes(perm.key);
                    return (
                      <label
                        key={perm.key}
                        className={`flex cursor-pointer items-center gap-2 rounded-xl  px-3 py-2 text-xs font-semibold transition ${
                          checked
                            ? ' bg-[#F6FDE8] text-[#11183C]'
                            : '-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            togglePermission(policy.role, policy.permissions ?? [], perm.key)
                          }
                          className="h-4 w-4 accent-[#000000]"
                        />
                        <span>{perm.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
