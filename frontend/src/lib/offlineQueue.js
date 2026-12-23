export function getOfflineBills(partnerId) {
  try {
    const raw = localStorage.getItem(`inmy_offline_bills_${partnerId}`);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function queueOfflineBill(partnerId, payload) {
  const existing = getOfflineBills(partnerId);
  const entry = {
    ...payload,
    queuedAt: new Date().toISOString(),
  };
  const next = [entry, ...existing];
  localStorage.setItem(`inmy_offline_bills_${partnerId}`, JSON.stringify(next));
  return next;
}

export function setOfflineBills(partnerId, list) {
  localStorage.setItem(`inmy_offline_bills_${partnerId}`, JSON.stringify(list));
}
