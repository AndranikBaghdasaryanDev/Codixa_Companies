'use client';

import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/AppShell';
import { Button, IconButton } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ConfirmDialog, Modal } from '@/components/ui/Modal';
import { Badge, Card, EmptyState, ListSkeleton } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/Toast';
import { cvService } from '@/services/platformService';
import { getAccessToken, refreshSession } from '@/lib/apiClient';
import { useT } from '@/i18n/I18nProvider';

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const DOCUMENT_ICON = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="size-5">
    <path d="M6 3h8l4 4v14H6z" />
    <path d="M14 3v4h4M9 13h6M9 17h4" />
  </svg>
);

export default function CvsPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const t = useT();
  const fileInput = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState('');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{ id: string; title: string } | null>(null);

  const { data: cvs, isPending } = useQuery({
    queryKey: ['cvs'],
    queryFn: () => cvService.list().then((response) => response.data),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['cvs'] });

  const upload = useMutation({
    mutationFn: async () => {
      const file = fileInput.current?.files?.[0];
      if (!file) throw new Error('Choose a file first');

      const body = new FormData();
      body.append('file', file);
      body.append('title', title || file.name);

      // Multipart cannot go through the JSON api client, so the token is
      // attached explicitly here — still the same in-memory token, never a
      // cookie-authenticated cross-site POST.
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/cvs`, {
        method: 'POST',
        credentials: 'include',
        headers: { Authorization: `Bearer ${getAccessToken() ?? ''}` },
        body,
      });

      const json = await response.json();
      if (!response.ok || json.success === false) throw new Error(json.error?.message ?? 'Upload failed');
      return json.data;
    },
    onSuccess: () => {
      setTitle('');
      setUploadError(null);
      setUploadOpen(false);
      if (fileInput.current) fileInput.current.value = '';
      toast.success(t('cvs.uploadSuccess'));
      void invalidate();
    },
    onError: (error: Error) => setUploadError(error.message),
  });

  const setDefault = useMutation({
    mutationFn: (id: string) => cvService.setDefault(id),
    onSuccess: () => {
      toast.success(t('cvs.defaultSet'));
      return invalidate();
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => cvService.remove(id),
    onSuccess: () => {
      setPendingDelete(null);
      toast.success(t('cvs.deleted'));
      return invalidate();
    },
  });

  /**
   * CV files are private (§92), so they are fetched with the access token and
   * shown from a blob URL. There is no public link to leak.
   */
  async function preview(id: string) {
    let response = await fetch(cvService.fileUrl(id), {
      credentials: 'include',
      headers: { Authorization: `Bearer ${getAccessToken() ?? ''}` },
    });
    if (response.status === 401 && (await refreshSession())) {
      response = await fetch(cvService.fileUrl(id), {
        credentials: 'include',
        headers: { Authorization: `Bearer ${getAccessToken() ?? ''}` },
      });
    }
    if (!response.ok) {
      toast.error(t('common.somethingWentWrong'));
      return;
    }
    const blob = await response.blob();
    setPreviewUrl(URL.createObjectURL(blob));
  }

  function closePreview() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
  }

  return (
    <>
      <PageHeader
        title={t('cvs.title')}
        description={t('cvs.subtitle')}
        action={
          <Button
            onClick={() => setUploadOpen(true)}
            leadingIcon={
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 5v14M5 12h14" strokeLinecap="round" />
              </svg>
            }
          >
            {t('cvs.uploadButton')}
          </Button>
        }
      />

      {/* §38 — a document list, not a form followed by a list: uploading is an
          action, so it lives behind the primary button in a dialog. */}
      <Card>
        {isPending ? (
          <ListSkeleton rows={3} />
        ) : (cvs ?? []).length === 0 ? (
          <EmptyState
            title={t('cvs.emptyTitle')}
            description={t('cvs.emptyDescription')}
            icon={DOCUMENT_ICON}
            action={<Button onClick={() => setUploadOpen(true)}>{t('cvs.uploadButton')}</Button>}
          />
        ) : (
          <ul className="divide-y divide-border">
            {cvs!.map((cv) => (
              <li
                key={cv._id}
                className="flex flex-wrap items-center gap-3 px-5 py-4 transition-colors hover:bg-surface-muted"
              >
                <span
                  aria-hidden
                  className="flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-secondary-50 text-secondary-700"
                >
                  {DOCUMENT_ICON}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-medium text-text">{cv.title}</p>
                    {cv.isDefault && <Badge tone="success" dot>{t('cvs.default')}</Badge>}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-text-faint">
                    {cv.originalName} · {formatSize(cv.fileSize)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => void preview(cv._id)}>
                    {t('common.preview')}
                  </Button>
                  {!cv.isDefault && (
                    <Button
                      size="sm"
                      variant="ghost"
                      loading={setDefault.isPending && setDefault.variables === cv._id}
                      onClick={() => setDefault.mutate(cv._id)}
                    >
                      {t('cvs.setDefault')}
                    </Button>
                  )}
                  <IconButton
                    label={t('common.delete')}
                    size="icon-sm"
                    onClick={() => setPendingDelete({ id: cv._id, title: cv.title })}
                    className="text-text-faint hover:bg-error-surface hover:text-error"
                    icon={
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                        <path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    }
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Modal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title={t('cvs.upload')}
        description={t('cvs.fileHint')}
        footer={
          <>
            <Button variant="ghost" onClick={() => setUploadOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" form="cv-upload-form" loading={upload.isPending}>
              {t('cvs.uploadButton')}
            </Button>
          </>
        }
      >
        <form
          id="cv-upload-form"
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            upload.mutate();
          }}
        >
          <Input
            label={t('cvs.titleField')}
            placeholder={t('cvs.titlePlaceholder')}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            hint={t('cvs.titleHint')}
          />

          <div>
            <label className="mb-1.5 block text-sm font-medium text-text" htmlFor="cv-file">
              {t('cvs.file')}
            </label>
            <input
              id="cv-file"
              ref={fileInput}
              type="file"
              accept=".pdf,.doc,.docx,application/pdf"
              required
              className="w-full cursor-pointer rounded-[var(--radius-control)] border border-dashed border-border-strong bg-surface-muted px-3 py-3 text-sm text-text-muted transition-colors hover:border-secondary hover:bg-secondary-50/40 file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-surface file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-text file:shadow-[var(--shadow-xs)]"
            />
          </div>

          {uploadError && (
            <p role="alert" className="rounded-[var(--radius-md)] border border-error-border bg-error-surface px-3 py-2 text-sm text-error">
              {uploadError}
            </p>
          )}
        </form>
      </Modal>

      <ConfirmDialog
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => pendingDelete && remove.mutate(pendingDelete.id)}
        loading={remove.isPending}
        title={t('common.delete')}
        description={t('cvs.confirmDelete', { title: pendingDelete?.title ?? '' })}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
      />

      {previewUrl && (
        <Modal open onClose={closePreview} title={t('common.preview')} size="lg">
          <iframe
            src={previewUrl}
            title="CV preview"
            className="h-[70vh] w-full rounded-[var(--radius-md)] border border-border bg-surface"
          />
        </Modal>
      )}
    </>
  );
}
