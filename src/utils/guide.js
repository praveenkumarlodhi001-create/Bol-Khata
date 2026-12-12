// Guide preferences live only under vk_guide. Invalid/old values must never crash onboarding.
export function normalizeGuideState(raw) {
  try {
    const value = typeof raw === 'string' ? JSON.parse(raw || '{}') : raw
    if (!value || typeof value !== 'object' || Array.isArray(value)) return { checklistHidden: false, coachDone: false, congratsShown: false }
    return { ...value, checklistHidden: value.checklistHidden === true, coachDone: value.coachDone === true, congratsShown: value.congratsShown === true }
  } catch (_) {
    return { checklistHidden: false, coachDone: false, congratsShown: false }
  }
}

export function getGuideChecklistStatus({ customers = [], summary = {}, reminded = false, upiId = '', backupDone = false } = {}) {
  return {
    customer: Array.isArray(customers) && customers.length > 0,
    entry: Number(summary?.given || 0) + Number(summary?.paid || 0) > 0,
    reminder: Boolean(reminded),
    upi: Boolean(String(upiId || '').trim()),
    backup: Boolean(backupDone)
  }
}
