import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { t } from '@fem-ho/contracts';
import { api, failureText } from '../app/api.js';
import { useMutation } from '../app/useApi.js';

export function DeleteTaskDialog({
  task,
  onClose,
  onChanged,
}: {
  task: { id: string; title: string };
  onClose: () => void;
  onChanged: () => void;
}) {
  return (
    <ConfirmDeleteDialog
      prompt={t('task.deleteConfirm', { title: task.title })}
      onClose={onClose}
      onDelete={async () => {
        await api.delete(`/api/v1/tasks/${task.id}`);
        onChanged();
      }}
    />
  );
}

export function ConfirmDeleteDialog({
  prompt,
  onClose,
  onDelete,
}: {
  prompt: string;
  onClose: () => void;
  onDelete: () => Promise<void>;
}) {
  return (
    <ConfirmationDialog
      prompt={prompt}
      onClose={onClose}
      onConfirm={onDelete}
      title={t('nav.delete')}
      confirmLabel={t('nav.delete')}
    />
  );
}

/** Es dona el focus a Cancel·la perquè un segon Enter mai no descarti canvis. */
export function ConfirmationDialog({
  prompt,
  title,
  confirmLabel,
  onClose,
  onConfirm,
  testId = 'card-confirm-delete',
  cancelTestId = 'card-delete-cancel',
  confirmTestId = 'card-delete-confirm',
}: {
  prompt: string;
  title: string;
  confirmLabel: string;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
  testId?: string;
  cancelTestId?: string;
  confirmTestId?: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const remove = useMutation(async () => {
    await onConfirm();
    onClose();
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    cancelRef.current?.focus();
    return () => dialog?.close();
  }, []);

  return createPortal(
    <dialog
      ref={dialogRef}
      className="femho-delete-dialog"
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      data-testid={testId}
      onCancel={(event) => {
        event.stopPropagation();
        event.preventDefault();
        if (!remove.busy) onClose();
      }}
      onKeyDown={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
    >
      <h2 id={titleId}>{title}</h2>
      <p id={descriptionId}>{prompt}</p>
      {remove.error !== undefined && <p role="alert">{failureText(remove.error)}</p>}
      <div className="femho-delete-dialog-actions">
        <button
          ref={cancelRef}
          type="button"
          data-testid={cancelTestId}
          disabled={remove.busy}
          onClick={onClose}
        >
          {t('nav.cancel')}
        </button>
        <button
          type="button"
          data-testid={confirmTestId}
          disabled={remove.busy}
          onClick={() => void remove.run()}
        >
          {confirmLabel}
        </button>
      </div>
    </dialog>,
    document.body,
  );
}
