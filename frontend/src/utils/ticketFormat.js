/**
 * Returns a clean, human-readable enterprise ticket key (e.g. "SX-1001" or "SX-47291")
 * instead of raw hex ObjectId fragments like "#26F0C9".
 */
export const formatTicketKey = (ticketOrId) => {
  if (ticketOrId && typeof ticketOrId === 'object') {
    if (ticketOrId.ticketKey) return ticketOrId.ticketKey;
    if (ticketOrId.shortId && /^SX-/i.test(ticketOrId.shortId)) return ticketOrId.shortId;
  }

  const rawId = typeof ticketOrId === 'string' ? ticketOrId : ticketOrId?._id;
  if (!rawId) return 'SX-10000';

  const hexTail = String(rawId).slice(-6);
  const parsed = parseInt(hexTail, 16);
  if (Number.isNaN(parsed)) return 'SX-10000';

  const num = (parsed % 89999) + 10000;
  return `SX-${num}`;
};
