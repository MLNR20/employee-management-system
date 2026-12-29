// The one place that says which time of an attendance record is paid, and how much of it is overtime.

const MS_PER_HOUR = 60 * 60 * 1000;

const round2 = (number) => Math.round(number * 100) / 100;
const time = (value) => new Date(value).getTime();

/** Overlapping or touching stretches joined, so no minute is counted twice. */
const merge = (stretches) =>
  [...stretches]
    .sort((a, b) => a[0] - b[0])
    .reduce((merged, [from, to]) => {
      const last = merged.at(-1);
      if (last && from <= last[1]) last[1] = Math.max(last[1], to);
      else merged.push([from, to]);
      return merged;
    }, []);

const hoursIn = (stretches) => stretches.reduce((sum, [from, to]) => sum + (to - from), 0) / MS_PER_HOUR;

/**
 * Hours to pay and overtime hours for a record that has timed out.
 *
 * Paid time is the clocked time, up to `payableUntil` when the record has one (the shift's end plus the
 * hour of grace), together with the approved overtime. Overtime is the approved overtime only: clocking
 * out late never creates any. A record HR has entered or corrected has no `payableUntil`, so all of its
 * clocked time is paid.
 *
 * @param {{timeIn: Date, lunchOut?: Date, lunchIn?: Date, timeOut?: Date, payableUntil?: Date}} record
 * @param {Array<{startOvertime: Date, endOvertime: Date}>} [approved] this employee's approved requests for the day
 */
export function payableTotals(record, approved = []) {
  if (!record.timeIn || !record.timeOut) return { hoursWorked: null, overtimeHours: 0 };

  const start = time(record.timeIn);
  const out = time(record.timeOut);
  const end = record.payableUntil ? Math.max(start, Math.min(out, time(record.payableUntil))) : out;
  const overtime = merge(approved.map((request) => [time(request.startOvertime), time(request.endOvertime)]));

  const lunch =
    record.lunchOut && record.lunchIn
      ? Math.max(0, Math.min(time(record.lunchIn), end) - time(record.lunchOut)) / MS_PER_HOUR
      : 0;

  return {
    hoursWorked: round2(hoursIn(merge([[start, end], ...overtime.map((stretch) => [...stretch])])) - lunch),
    overtimeHours: round2(hoursIn(overtime)),
  };
}
