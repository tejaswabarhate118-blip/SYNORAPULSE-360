function getTodayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

export function getEffectiveSuspensionStatus(user) {
  if (!user || user.accountStatus !== 'suspended') {
    return 'active';
  }
  const today = getTodayIsoDate();
  const start = user.suspensionStartDate || '';
  const end = user.suspensionEndDate || '';

  if (end && today > end) {
    return 'expired';
  }
  if (start && today < start) {
    return 'scheduled';
  }
  return 'suspended';
}

export function isCurrentlySuspended(user) {
  return getEffectiveSuspensionStatus(user) === 'suspended';
}

export function getSuspensionBadgeInfo(status) {
  if (status === 'suspended') {
    return {
      label: 'Suspended',
      className: 'border-red-200 bg-red-50 text-red-700',
    };
  }
  if (status === 'scheduled') {
    return {
      label: 'Scheduled',
      className: 'border-amber-200 bg-amber-50 text-amber-800',
    };
  }
  if (status === 'expired') {
    return {
      label: 'Suspension Expired',
      className: 'border-slate-300 bg-slate-100 text-slate-700',
    };
  }
  return {
    label: 'Active',
    className: 'border-tealaccent-600/20 bg-tealaccent-50 text-tealaccent-800',
  };
}
