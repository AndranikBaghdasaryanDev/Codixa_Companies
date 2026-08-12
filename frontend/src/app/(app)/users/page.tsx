'use client';

import { useMemo, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/Button';
import { FilterBar, Input, SearchInput, Select } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import {
  Badge,
  Card,
  EmptyState,
  ErrorState,
  StatusBadge,
  TableSkeleton,
  TableShell,
  Td,
  Th,
  Tr,
  UserAvatar,
  type Tone,
} from '@/components/ui/primitives';
import { useToast } from '@/components/ui/Toast';
import { useDebounced } from '@/hooks/useDebounced';
import { useAuth } from '@/features/auth/AuthProvider';
import { roleService, userService } from '@/services/platformService';
import { ApiError } from '@/lib/apiClient';

/**
 * §42 — roles are a small closed set, so each one gets a fixed tone. Colour is
 * a shortcut here, not the message: the role name is always spelled out.
 */
function roleTone(role?: string): Tone {
  if (role === 'SuperAdmin') return 'error';
  if (role === 'Admin') return 'accent';
  if (role === 'Moderator' || role === 'Recruiter') return 'secondary';
  return 'neutral';
}

export default function UsersPage() {
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);

  const debounced = useDebounced(search);
  const query = useMemo(
    () => ({ page, limit: 20, search: debounced || undefined, status: status || undefined }),
    [page, debounced, status],
  );

  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ['users', query],
    queryFn: () => userService.list(query),
    placeholderData: keepPreviousData,
  });

  const { data: roles } = useQuery({
    queryKey: ['roles'],
    queryFn: () => roleService.list().then((response) => response.data),
  });

  const toggleStatus = useMutation({
    mutationFn: ({ id, next }: { id: string; next: string }) => userService.update(id, { status: next }),
    onSuccess: (_result, variables) => {
      toast.success(variables.next === 'active' ? 'Account activated' : 'Account disabled');
      return queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (mutationError) => toast.error((mutationError as ApiError).message),
  });

  const users = data?.data ?? [];
  const meta = data?.meta;

  return (
    <>
      <PageHeader
        title="Users"
        description="Platform accounts, their role, and whether they can currently sign in."
        meta={meta ? <Badge tone="outline">{meta.total.toLocaleString()} accounts</Badge> : undefined}
        action={
          can('users.create') ? (
            <Button
              onClick={() => setShowCreate(true)}
              leadingIcon={
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 5v14M5 12h14" strokeLinecap="round" />
                </svg>
              }
            >
              Add user
            </Button>
          ) : undefined
        }
      />

      <Card>
        <FilterBar>
          <SearchInput
            value={search}
            onValueChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Name or email…"
            className="min-w-[220px] flex-1"
          />
          <Select
            aria-label="Status"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            className="w-full sm:w-44"
          >
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="disabled">Disabled</option>
            <option value="invited">Invited</option>
          </Select>
        </FilterBar>

        {isPending ? (
          <TableSkeleton columns={5} />
        ) : isError ? (
          <ErrorState
            message={error instanceof ApiError ? error.message : 'Users could not be loaded.'}
            onRetry={() => void refetch()}
          />
        ) : users.length === 0 ? (
          <EmptyState
            title="No users found"
            description="No account matches these filters. Try a different search term or clear the status filter."
          />
        ) : (
          <TableShell>
            <thead>
              <tr>
                <Th>User</Th>
                <Th>Role</Th>
                <Th>Status</Th>
                <Th>Profile</Th>
                <Th align="right">Actions</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {users.map((user: any) => (
                <Tr key={user._id}>
                  <Td>
                    <div className="flex items-center gap-3">
                      <UserAvatar name={`${user.name} ${user.surname ?? ''}`.trim() || user.email} size={34} />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-text">
                          {user.name} {user.surname ?? ''}
                        </p>
                        <p className="truncate text-xs text-text-faint">{user.email}</p>
                      </div>
                    </div>
                  </Td>
                  <Td>
                    <Badge tone={roleTone(user.role?.name)}>{user.role?.name ?? '—'}</Badge>
                  </Td>
                  <Td>
                    <StatusBadge status={user.status} />
                  </Td>
                  <Td className="text-text-muted">
                    {user.profileCompleted ? (
                      'Complete'
                    ) : (
                      <span className="text-warning">Incomplete</span>
                    )}
                  </Td>
                  <Td align="right">
                    {can('users.update') && (
                      <Button
                        size="sm"
                        variant={user.status === 'active' ? 'ghost' : 'outline'}
                        loading={toggleStatus.isPending && toggleStatus.variables?.id === user._id}
                        onClick={() =>
                          toggleStatus.mutate({
                            id: user._id,
                            next: user.status === 'active' ? 'disabled' : 'active',
                          })
                        }
                      >
                        {user.status === 'active' ? 'Disable' : 'Activate'}
                      </Button>
                    )}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </TableShell>
        )}

        {meta && (
          <Pagination
            page={meta.page}
            totalPages={meta.totalPages}
            total={meta.total}
            limit={meta.limit}
            onPageChange={setPage}
          />
        )}
      </Card>

      <CreateUserModal
        open={showCreate}
        roles={roles ?? []}
        onClose={() => setShowCreate(false)}
        onCreated={() => {
          setShowCreate(false);
          toast.success('User created');
          void queryClient.invalidateQueries({ queryKey: ['users'] });
        }}
      />
    </>
  );
}

function CreateUserModal({
  open,
  roles,
  onClose,
  onCreated,
}: {
  open: boolean;
  roles: any[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [form, setForm] = useState({ name: '', surname: '', email: '', password: '', role: 'User' });

  const create = useMutation({
    mutationFn: () => userService.create(form),
    onSuccess: () => {
      setForm({ name: '', surname: '', email: '', password: '', role: 'User' });
      onCreated();
    },
  });

  const details = (create.error as ApiError)?.details as Array<{ path: string; message: string }> | undefined;
  const fieldError = (field: string) => details?.find((issue) => issue.path === field)?.message ?? null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New user"
      description="The account is created immediately and can sign in with the temporary password."
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={create.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="create-user-form" loading={create.isPending}>
            Create user
          </Button>
        </>
      }
    >
      <form
        id="create-user-form"
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          create.mutate();
        }}
      >
        {/* §28 — fields grouped by what they are for, not by database column. */}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="First name"
            required
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            error={fieldError('name')}
          />
          <Input
            label="Last name"
            value={form.surname}
            onChange={(event) => setForm({ ...form, surname: event.target.value })}
          />
        </div>

        <Input
          label="Email"
          type="email"
          required
          value={form.email}
          onChange={(event) => setForm({ ...form, email: event.target.value })}
          error={fieldError('email')}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Temporary password"
            type="text"
            required
            value={form.password}
            onChange={(event) => setForm({ ...form, password: event.target.value })}
            error={fieldError('password')}
            hint="The user must change this at first sign-in."
          />
          <Select
            label="Role"
            value={form.role}
            onChange={(event) => setForm({ ...form, role: event.target.value })}
            hint="Determines what the account can see and do."
          >
            {roles.map((role) => (
              <option key={role._id} value={role.name}>
                {role.name}
              </option>
            ))}
          </Select>
        </div>

        {create.isError && !details && (
          <p
            role="alert"
            className="rounded-[var(--radius-md)] border border-error-border bg-error-surface px-3 py-2 text-sm text-error"
          >
            {(create.error as ApiError).message}
          </p>
        )}
      </form>
    </Modal>
  );
}
