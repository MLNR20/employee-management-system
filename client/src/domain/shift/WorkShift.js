import { Entity, baseProps } from "../Entity";

export const WEEKDAYS = [
  { value: 0, label: "Sun" },
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
];

/** "Mon–Fri", "Every day", or the days listed: how a shift's weekdays read in a table. */
export function describeDays(days = []) {
  const sorted = [...days].sort((a, b) => a - b);
  if (sorted.join() === "1,2,3,4,5") return "Mon–Fri";
  if (sorted.join() === "0,1,2,3,4,5,6") return "Every day";
  return sorted.map((day) => WEEKDAYS[day]?.label).join(", ");
}

// Non-breaking spaces: a narrow table wraps between the parts of a split shift, not inside one.
const describePart = (start, end) => `${start} – ${end}${end < start ? " (+1 day)" : ""}`;

/** "08:00 – 17:00", "22:00 – 06:00 (+1 day)" overnight, or both parts of a split shift. */
export const describeHours = ({ startTime, endTime, isSplitShift, splitStartTime, splitEndTime }) =>
  isSplitShift
    ? `${describePart(startTime, endTime)}, ${describePart(splitStartTime, splitEndTime)}`
    : describePart(startTime, endTime);

export class WorkShift extends Entity {
  constructor({
    shiftId = null,
    name,
    startTime,
    endTime,
    isSplitShift = false,
    splitStartTime = null,
    splitEndTime = null,
    scheduledWorkHours = null,
    lunchMinutes,
    graceMinutes,
    workDays = [],
    deletedAt = null,
    ...base
  } = {}) {
    super(base);
    this.shiftId = shiftId;
    this.name = name;
    this.startTime = startTime;
    this.endTime = endTime;
    this.isSplitShift = isSplitShift;
    this.splitStartTime = splitStartTime;
    this.splitEndTime = splitEndTime;
    this.scheduledWorkHours = scheduledWorkHours; // worked out by the server
    this.lunchMinutes = lunchMinutes;
    this.graceMinutes = graceMinutes;
    this.workDays = workDays;
    this.deletedAt = deletedAt;
  }

  static fromApi(raw = {}) {
    return new WorkShift({
      ...baseProps(raw),
      name: raw.name,
      startTime: raw.startTime,
      endTime: raw.endTime,
      shiftId: raw.shiftId ?? null,
      isSplitShift: raw.isSplitShift ?? false,
      splitStartTime: raw.splitStartTime ?? null,
      splitEndTime: raw.splitEndTime ?? null,
      scheduledWorkHours: raw.scheduledWorkHours ?? null,
      lunchMinutes: raw.lunchMinutes,
      graceMinutes: raw.graceMinutes,
      workDays: raw.workDays ?? [],
      deletedAt: raw.deletedAt ? new Date(raw.deletedAt) : null,
    });
  }
}

/** Puts one employee on one shift from a day on ("YYYY-MM-DD"). */
export class ShiftAssignment extends Entity {
  constructor({
    employeeId,
    shiftId,
    effectiveFrom,
    assignedBy,
    hoursWorked = null,
    overtimeHours = null,
    days = null,
    ...base
  } = {}) {
    super(base);
    this.employeeId = employeeId;
    this.shiftId = shiftId;
    this.effectiveFrom = effectiveFrom;
    this.assignedBy = assignedBy;
    // Filled in only by the hours report.
    this.hoursWorked = hoursWorked;
    this.overtimeHours = overtimeHours;
    this.days = days;
  }

  static fromApi(raw = {}) {
    return new ShiftAssignment({
      ...baseProps(raw),
      employeeId: raw.employeeId,
      shiftId: raw.shiftId,
      effectiveFrom: raw.effectiveFrom,
      assignedBy: raw.assignedBy,
      hoursWorked: raw.hoursWorked ?? null,
      overtimeHours: raw.overtimeHours ?? null,
      days: raw.days ?? null,
    });
  }
}
