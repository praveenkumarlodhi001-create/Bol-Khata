// Validation of the editable voice confirmation form (pure, so it can be unit-tested).
export const MAX_AMOUNT = 10000000

// Returns an i18n key describing what is wrong with the draft, or null when it can be saved.
export function draftProblem(draft) {
  const name = String(draft.name || '').trim()
  if (!name || name.length > 60) return 'voiceNameInvalid'
  const amount = Number.parseFloat(String(draft.amount || '').replace(/,/g, ''))
  if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) return 'voiceAmountInvalid'
  if (draft.type !== 'udhar' && draft.type !== 'payment') return 'voiceTypeRequired'
  if ((draft.reason || '').trim().length > 60) return 'invalidReason'
  if (draft.type === 'payment' && !draft.paymentConfirmed) return 'voiceConfirmPayment'
  return null
}
