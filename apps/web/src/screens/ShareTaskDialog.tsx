/**
 * Crear un enllaç per a una tasca o una sola llista. docs/10 §6.
 *
 * Uneix `ShareDialog` —que no sap res de xarxa ni de català— amb `POST /shares`. L'URL
 * complet **només arriba en aquesta resposta**: del `token_hmac` no se'n pot treure, i
 * per això el diàleg canvia de mode en comptes de tancar-se.
 */

import { useState } from 'react';
import {
  isShareViewLimit,
  lastInstantOfDay,
  localDateOf,
  MIN_SHARE_PASSWORD_LENGTH,
  t,
} from '@fem-ho/contracts';
import { ShareDialog, type SharePermission } from '@fem-ho/design-system/femho';
import { useSessionData } from '../app/session.js';
import { api, failureText } from '../app/api.js';
import { useMutation } from '../app/useApi.js';

export type ShareTaskDialogProps = { onClose: () => void } & (
  | { taskId: string; checklist?: never }
  | { taskId?: never; checklist: { id: string; name: string } }
);

export function ShareTaskDialog({ taskId, checklist, onClose }: ShareTaskDialogProps) {
  const { profile } = useSessionData();
  const [copied, setCopied] = useState<boolean | undefined>(undefined);
  const [permission, setPermission] = useState<SharePermission>('view');
  const [requireName, setRequireName] = useState(false);
  const [password, setPassword] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [maxViews, setMaxViews] = useState('');
  const [url, setUrl] = useState<string | undefined>(undefined);
  const [submitted, setSubmitted] = useState(false);
  const today = localDateOf(profile.timezone, new Date());
  const invalid =
    password && password.length < MIN_SHARE_PASSWORD_LENGTH
      ? t('error.weak-share-password', { min: MIN_SHARE_PASSWORD_LENGTH })
      : expiresAt && expiresAt < today
        ? t('share.pastDate')
        : maxViews && (!/^\d+$/.test(maxViews) || !isShareViewLimit(Number(maxViews)))
          ? t('error.invalid-share-views')
          : undefined;

  const create = useMutation(async () => {
    const result = await api.post<{ url: string }>('/api/v1/shares', {
      ...(checklist ? { checklist_id: checklist.id } : { task_id: taskId }),
      permission,
      require_name: requireName,
      password: password === '' ? undefined : password,
      // Una data sense hora és tot el dia: es tanca al final, no al principi.
      expires_at: expiresAt === '' ? null : lastInstantOfDay(profile.timezone, expiresAt),
      max_views: maxViews === '' ? null : Number(maxViews),
    });
    // Si la instància no té URL base configurada l'API retorna /s/…, inútil fora d'aquesta pestanya.
    setUrl(new URL(result.url, window.location.origin).href);
    setPassword('');
  });

  const copy = async () => {
    if (url === undefined) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <ShareDialog
      open
      allowComments={!checklist}
      labels={{
        title: checklist ? `${t('share.shareList')} · ${checklist.name}` : t('share.title'),
        permission: t('share.permission'),
        permissionView: t('share.permission.view'),
        permissionCheck: t('share.permission.check'),
        permissionComment: t('share.permission.comment'),
        password: t('share.password'),
        passwordPlaceholder: t('share.passwordPlaceholder'),
        expiresAt: t('share.expiresAt'),
        maxViews: t('share.maxViews'),
        url: t('share.url'),
        requireName: t('share.requireName'),
        onceWarning: t('share.onceWarning'),
        create: t('nav.create'),
        copy: t(copied ? 'tokens.copied' : 'tokens.copy'),
        close: t('nav.close'),
      }}
      permission={permission}
      onPermissionChange={setPermission}
      requireName={requireName}
      onRequireNameChange={setRequireName}
      password={password}
      onPasswordChange={setPassword}
      expiresAt={expiresAt}
      today={today}
      onExpiresAtChange={setExpiresAt}
      maxViews={maxViews}
      onMaxViewsChange={setMaxViews}
      createdUrl={url}
      busy={create.busy}
      error={
        submitted && invalid
          ? invalid
          : create.error
            ? failureText(create.error)
            : copied === false
              ? t('share.copyFailed')
              : undefined
      }
      onCreate={() => {
        setSubmitted(true);
        if (!invalid && !create.busy) void create.run();
      }}
      onCopy={() => void copy()}
      onClose={onClose}
    />
  );
}
