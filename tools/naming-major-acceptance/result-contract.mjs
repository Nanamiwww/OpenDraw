// Execution completeness is shared by the old and major naming assessors.
// A normal chemical refusal requires a complete {ok:false, reason} result.
export function executionState(result) {
  if (!result || typeof result !== 'object' || Array.isArray(result)) return 'missing-result';
  if (result.error || ['error', 'program-error', 'exception'].includes(result.status)) return 'program-error';
  if (result.stopped || result.cancelled || result.canceled || result.aborted || result.timeout || result.timedOut ||
      ['timeout', 'cancelled', 'canceled', 'stopped', 'aborted', 'interrupted'].includes(result.status)) return 'interrupted';
  if (typeof result.ok !== 'boolean' ||
      result.ok && (typeof result.name !== 'string' || !result.name.trim()) ||
      !result.ok && (typeof result.reason !== 'string' || !result.reason.trim())) return 'missing-result';
  return 'complete';
}
