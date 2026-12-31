// Public form and Worker share the same single-mailbox rules.
export function validEmail(value) {
  if (typeof value !== 'string') return false;
  const email = value.trim();
  if (email.length > 254) return false;
  const [local, domain, extra] = email.split('@');
  if (!local || !domain || extra !== undefined || local.length > 64) return false;
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..') ||
      /[^a-z0-9.!#$%&'*+/=?^_`{|}~-]/i.test(local)) return false;
  const labels = domain.split('.');
  return labels.length > 1 && labels.every(label =>
    /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label));
}

export function authLanguage(value) {
  if (value === 'zh-CN') return 'zh';
  return ['en','zh','zh-Hant','ja','fr'].includes(value) ? value : null;
}
