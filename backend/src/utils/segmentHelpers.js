import crypto from 'crypto';

export const CLASS_ORDER = ['SL', 'CC', '3A', '2A', '1A'];

export const CLASS_LABELS = {
  '1A': 'First AC (1A)',
  '2A': 'AC 2-Tier (2A)',
  '3A': 'AC 3-Tier (3A)',
  CC: 'AC Chair Car (CC)',
  SL: 'Sleeper (SL)',
};

export const CLASS_MULTIPLIERS = {
  SL: 1.0,
  CC: 1.6,
  '3A': 2.3,
  '2A': 3.4,
  '1A': 5.6,
};

/**
 * Checks whether two half-open journey intervals [aFrom, aTo) and [bFrom, bTo) overlap.
 * Non-overlapping consecutive legs like [0, 1) and [1, 2) return false.
 */
export function segmentsOverlap(aFrom, aTo, bFrom, bTo) {
  return aFrom < bTo && aTo > bFrom;
}

/**
 * Builds discrete leg lock keys for every segment in [fromIndex, toIndex).
 */
export function buildActiveSegmentKeys(seatId, journeyDate, fromIndex, toIndex) {
  const keys = [];
  for (let idx = fromIndex; idx < toIndex; idx += 1) {
    keys.push(`${String(seatId)}_${journeyDate}_${idx}`);
  }
  return keys;
}

/**
 * Computes journey duration in minutes and readable "Xh Ym" string.
 */
export function computeDuration(depTime, arrTime, depDayOffset = 0, arrDayOffset = 0) {
  if (!depTime || !arrTime) return { minutes: 0, label: 'N/A' };
  const [dh, dm] = depTime.split(':').map(Number);
  const [ah, am] = arrTime.split(':').map(Number);
  const depMins = depDayOffset * 1440 + dh * 60 + dm;
  const arrMins = arrDayOffset * 1440 + ah * 60 + am;
  const diff = Math.max(0, arrMins - depMins);
  const hours = Math.floor(diff / 60);
  const mins = diff % 60;
  return {
    minutes: diff,
    label: `${hours}h ${mins.toString().padStart(2, '0')}m`,
  };
}

export function generatePNR() {
  const digits = crypto.randomInt(10000000, 99999999);
  return `TO${digits}`;
}

export function generateTransactionRef() {
  const rand = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `TXN-${Date.now()}-${rand}`;
}

export function getDayCode(journeyDateStr) {
  const days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  const date = new Date(`${journeyDateStr}T00:00:00Z`);
  return days[date.getUTCDay()];
}

export function getHigherClasses(currentClass) {
  const idx = CLASS_ORDER.indexOf(currentClass);
  if (idx === -1) return [];
  return CLASS_ORDER.slice(idx + 1);
}
