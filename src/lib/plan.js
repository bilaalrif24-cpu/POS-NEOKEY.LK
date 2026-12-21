export const DAY = 864e5;
// Collections of business data. FREE plan (after the trial) may only use the basic ones.
export const FREE_COLS = ['set', 'p', 'c', 's', 'e', 'm', 'cat'];
export const PRO_COLS = ['sup', 'pur', 'sp', 'pr', 'sr', 'cp', 'br', 'cd', 'dc', 'tg', 'wl', 'lt'];
export const ALL_COLS = [...FREE_COLS, ...PRO_COLS];
export function planState(b, now, env) {
  if (!b || b.status === 'suspended') return 'suspended';
  if (b.plan === 'pro' && (!b.pro_until || b.pro_until > now)) return 'pro';
  if (b.trial_end > now) return 'trial';
  return env.TRIAL_EXPIRY_BEHAVIOR === 'block' ? 'expired' : 'free';
}
export function entitlements(state) {
  const full = state === 'pro' || state === 'trial';
  const writable = full || state === 'free';
  return {
    state, writable, full,
    cols: full ? ALL_COLS : state === 'free' ? FREE_COLS : [],
    maxSessions: full ? 25 : 1,
    features: {
      multiDevice: full, cloudBackup: full, whatsappTools: full, whiteLabel: full, advancedReports: full,
      advancedInventory: full, employees: full, branches: full, loyalty: full, coupons: full,
      multiBusiness: full, invoiceTemplates: full, premiumThemes: full, exportAll: full, auditLogs: full,
    },
  };
}
