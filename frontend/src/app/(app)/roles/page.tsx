'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge, Card, CardHeader, ErrorState, ListSkeleton } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/Toast';
import { roleService } from '@/services/platformService';
import { useAuth } from '@/features/auth/AuthProvider';
import { ApiError } from '@/lib/apiClient';
import { cn } from '@/lib/cn';
import type { Role } from '@/types';

const ACTIONS = ['read', 'create', 'update', 'delete'] as const;

export default function RolesPage() {
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const [editing, setEditing] = useState<Role | null>(null);

  const { data: roles, isPending, isError, error, refetch } = useQuery({
    queryKey: ['roles'],
    queryFn: () => roleService.list().then((response) => response.data),
  });

  const { data: catalog } = useQuery({
    queryKey: ['permission-catalog'],
    queryFn: () => roleService.permissions().then((response) => response.data),
    staleTime: 60 * 60_000,
  });

  if (isPending) {
    return (
      <>
        <PageHeader title="Roles" description="Who can do what, and where those limits apply." />
        <Card>
          <ListSkeleton rows={5} />
        </Card>
      </>
    );
  }

  if (isError) {
    return (
      <Card>
        <ErrorState
          message={error instanceof ApiError ? error.message : 'Roles could not be loaded.'}
          onRetry={() => void refetch()}
        />
      </Card>
    );
  }

  return (
    <>
      <PageHeader
        title="Roles"
        description="Permissions are data, not code — a new role needs no deployment."
      />

      <div className="space-y-4">
        {roles!.map((role) => {
          const isEditing = editing?._id === role._id;
          return (
            <Card key={role._id}>
              <CardHeader
                title={
                  <span className="flex items-center gap-2">
                    {role.name}
                    {role.isSystem && <Badge tone="outline">System</Badge>}
                  </span>
                }
                description={role.description ?? undefined}
                action={
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="secondary">{role.userCount} users</Badge>
                    <Badge tone="neutral">{role.effectivePermissions.length} permissions</Badge>
                    {can('roles.update') && role.name !== 'SuperAdmin' && (
                      <Button
                        size="sm"
                        variant={isEditing ? 'ghost' : 'outline'}
                        onClick={() => setEditing(isEditing ? null : role)}
                      >
                        {isEditing ? 'Close' : 'Edit'}
                      </Button>
                    )}
                  </div>
                }
              />

              {isEditing && catalog ? (
                <PermissionMatrix
                  role={role}
                  catalog={catalog}
                  onSaved={() => {
                    setEditing(null);
                    void queryClient.invalidateQueries({ queryKey: ['roles'] });
                  }}
                />
              ) : (
                <div className="flex flex-wrap gap-1.5 px-5 py-4">
                  {role.permissions.map((permission) => (
                    // A wildcard is materially more powerful than a single
                    // grant, so it does not look like one.
                    <Badge key={permission} tone={permission.includes('*') ? 'accent' : 'outline'}>
                      {permission}
                    </Badge>
                  ))}
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </>
  );
}

/**
 * §43 — rows are resources, columns are actions. The grid shape is the whole
 * point: a gap in a column is visible without reading a single permission
 * string, and per-row select-all removes the tedium that causes mistakes.
 */
function PermissionMatrix({
  role,
  catalog,
  onSaved,
}: {
  role: Role;
  catalog: { resources: Array<{ resource: string; permissions: string[] }>; all: string[] };
  onSaved: () => void;
}) {
  const toast = useToast();
  const [selected, setSelected] = useState<Set<string>>(new Set(role.effectivePermissions));
  const [name, setName] = useState(role.name);

  const save = useMutation({
    mutationFn: () => roleService.update(role._id, { name, permissions: [...selected] }),
    onSuccess: () => {
      toast.success('Role updated');
      onSaved();
    },
  });

  function toggle(permission: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(permission)) next.delete(permission);
      else next.add(permission);
      return next;
    });
  }

  function setMany(permissions: string[], on: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      permissions.forEach((permission) => (on ? next.add(permission) : next.delete(permission)));
      return next;
    });
  }

  return (
    <div>
      {!role.isSystem && (
        <div className="max-w-xs px-5 py-4">
          <Input label="Role name" value={name} onChange={(event) => setName(event.target.value)} />
        </div>
      )}

      <div className="scroll-slim overflow-x-auto border-y border-border">
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th scope="col" className="bg-surface-muted px-5 py-2.5 text-left text-label font-semibold uppercase text-text-faint">
                Resource
              </th>
              {ACTIONS.map((action) => (
                <th
                  key={action}
                  scope="col"
                  className="bg-surface-muted px-3 py-2.5 text-center text-label font-semibold uppercase text-text-faint"
                >
                  {action}
                </th>
              ))}
              <th scope="col" className="bg-surface-muted px-3 py-2.5 text-left text-label font-semibold uppercase text-text-faint">
                Other
              </th>
              <th scope="col" className="bg-surface-muted px-3 py-2.5 text-right text-label font-semibold uppercase text-text-faint">
                All
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {catalog.resources.map(({ resource, permissions }) => {
              const others = permissions.filter(
                (permission) => !ACTIONS.some((action) => permission === `${resource}.${action}`),
              );
              const allSelected = permissions.every((permission) => selected.has(permission));

              return (
                <tr key={resource} className="transition-colors hover:bg-surface-muted">
                  <td className="px-5 py-2.5 font-medium capitalize text-text">{resource}</td>

                  {ACTIONS.map((action) => {
                    const permission = `${resource}.${action}`;
                    const exists = permissions.includes(permission);
                    return (
                      <td key={action} className="px-3 py-2.5 text-center">
                        {exists ? (
                          <input
                            type="checkbox"
                            aria-label={permission}
                            checked={selected.has(permission)}
                            onChange={() => toggle(permission)}
                            className="size-4 cursor-pointer accent-[var(--color-primary-600)]"
                          />
                        ) : (
                          // The permission does not exist for this resource —
                          // visibly different from "exists but is off".
                          <span aria-hidden className="text-ink-300">
                            ·
                          </span>
                        )}
                      </td>
                    );
                  })}

                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap gap-x-3 gap-y-1">
                      {others.map((permission) => (
                        <label
                          key={permission}
                          className="flex cursor-pointer items-center gap-1.5 text-xs text-text-muted"
                        >
                          <input
                            type="checkbox"
                            checked={selected.has(permission)}
                            onChange={() => toggle(permission)}
                            className="size-3.5 cursor-pointer accent-[var(--color-primary-600)]"
                          />
                          {permission.split('.')[1]}
                        </label>
                      ))}
                    </div>
                  </td>

                  <td className="px-3 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => setMany(permissions, !allSelected)}
                      className={cn(
                        'rounded-md px-2 py-1 text-xs font-medium transition-colors',
                        allSelected
                          ? 'text-text-muted hover:bg-ink-100'
                          : 'text-secondary-600 hover:bg-secondary-50',
                      )}
                    >
                      {allSelected ? 'Clear' : 'Select all'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 bg-surface-muted px-5 py-3.5">
        <p className="text-sm text-text-muted">
          <span className="font-medium tnum text-text">{selected.size}</span> of {catalog.all.length}{' '}
          permissions selected
        </p>
        <Button loading={save.isPending} onClick={() => save.mutate()}>
          Save permissions
        </Button>
      </div>

      {save.isError && (
        <p role="alert" className="px-5 py-3 text-sm text-error">
          {(save.error as ApiError).message}
        </p>
      )}
    </div>
  );
}
