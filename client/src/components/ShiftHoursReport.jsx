import { useState } from "react";
import { useShiftHours } from "../hooks/useEntities";
import { newestFirst } from "../domain/shift/schedule";

const cell = "px-4 py-2 text-left";

/**
 * One employee's hours worked, overtime and holiday work, for one of their shift assignments.
 *
 * @param {Object} props
 * @param {string} props.name the employee's name
 * @param {Array} props.assignments their assignment history (at least one)
 * @param {(shiftId: string) => string} props.shiftName
 * @param {() => void} props.onClose
 */
export default function ShiftHoursReport({ name, assignments, shiftName, onClose }) {
  const history = newestFirst(assignments);
  const [chosen, setChosen] = useState(history[0].id);
  const { data: report, isLoading, isError, error } = useShiftHours(chosen);
  const holidayDays = report?.days?.filter((day) => day.isHoliday).length ?? 0;

  return (
    <section aria-label={`Hours of ${name}`} className="mb-6 p-4 border border-gray-200 rounded-lg bg-gray-50">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h2 className="text-lg font-semibold text-gray-900">Hours of {name}</h2>
        <button type="button" onClick={onClose} className="text-sm text-gray-500 hover:text-gray-900">
          Close
        </button>
      </div>

      <label htmlFor="report-assignment" className="block mb-2 text-sm font-medium text-gray-900">
        Schedule
      </label>
      <select
        id="report-assignment"
        value={chosen}
        style={{ paddingRight: "2.5rem" }}
        onChange={(e) => setChosen(e.target.value)}
        className="mb-4 bg-white border border-gray-300 text-gray-900 text-sm rounded-lg block p-2.5"
      >
        {history.map((assignment) => (
          <option key={assignment.id} value={assignment.id}>
            {shiftName(assignment.shiftId)} from {assignment.effectiveFrom}
          </option>
        ))}
      </select>

      {isLoading && <p className="text-sm text-gray-500">Loading hours...</p>}
      {isError && <p className="text-sm text-red-500">{error.response?.data?.message ?? error.message}</p>}

      {report && (
        <>
          <dl className="flex flex-wrap gap-6 mb-4">
            {[
              ["Hours worked", `${report.hoursWorked} h`],
              ["Overtime", `${report.overtimeHours} h`],
              ["Holidays worked", holidayDays],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-gray-500">{label}</dt>
                <dd className="text-2xl font-semibold text-gray-900">{value}</dd>
              </div>
            ))}
          </dl>

          {report.days.length === 0 ? (
            <p className="text-sm text-gray-500">No finished working days on this schedule yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-gray-700 bg-white">
                <thead className="text-xs uppercase text-gray-500">
                  <tr>
                    <th className={cell}>Date</th>
                    <th className={cell}>Worked</th>
                    <th className={cell}>Overtime</th>
                    <th className={cell}>Holiday</th>
                  </tr>
                </thead>
                <tbody>
                  {report.days.map((day) => (
                    <tr key={day.date} className="border-t border-gray-200">
                      <td className={cell}>{day.date}</td>
                      <td className={cell}>{day.hoursWorked} h</td>
                      <td className={cell}>{day.overtimeHours} h</td>
                      <td className={cell}>{day.isHoliday ? "Yes" : "No"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
