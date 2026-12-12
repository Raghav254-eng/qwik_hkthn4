export type QueueOrderTicket = {
  number: number;
  is_priority: boolean;
};

/**
 * Returns true if `candidate` is ahead of `target` in the waiting queue:
 * a waiting ticket is ahead if it is priority and target is not, or if both
 * have the same priority flag and candidate has a lower number.
 */
export function isTicketAhead(
  candidate: QueueOrderTicket,
  target: QueueOrderTicket
): boolean {
  if (candidate.is_priority !== target.is_priority) {
    return candidate.is_priority && !target.is_priority;
  }
  return candidate.number < target.number;
}
