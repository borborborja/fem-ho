/** PostgreSQL fa servir INTEGER. Evitem que un dels motors accepti límits que l'altre no pot desar. */
export const MAX_SHARE_VIEWS = 2_147_483_647;
export const MIN_SHARE_PASSWORD_LENGTH = 6;

export function isShareViewLimit(value: unknown): value is number {
  return (
    typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= MAX_SHARE_VIEWS
  );
}
