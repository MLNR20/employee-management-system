import {
  useHolidays,
  useHolidaysPage,
  useHoliday,
  useCreateHoliday,
  useUpdateHoliday,
  useRemoveHoliday,
} from "../hooks/useEntities";

// The days that count as holidays in the hours report. The server guards them with the attendance
// permissions.
export const holidayResource = {
  key: "holidays",
  title: "Holidays",
  singular: "Holiday",
  basePath: "/holidays",
  access: {
    view: ["attendance:view", "shift-assignments:view"],
    create: "attendance:create",
    edit: "attendance:edit",
    remove: "attendance:delete",
  },
  hooks: {
    useList: useHolidays,
    usePage: useHolidaysPage,
    useOne: useHoliday,
    useCreate: useCreateHoliday,
    useUpdate: useUpdateHoliday,
    useRemove: useRemoveHoliday,
  },
  columns: () => [
    { key: "date", header: "Date", sortKey: "date", accessor: (h) => h.date },
    { key: "name", header: "Holiday", sortKey: "name" },
  ],
  fields: [
    { name: "date", label: "Date", type: "date", required: true, hint: "One holiday per date." },
    { name: "name", label: "Holiday name", type: "text", required: true },
  ],
};
