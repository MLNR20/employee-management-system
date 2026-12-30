import {
  useHrTasks,
  useHrTasksPage,
  useHrTask,
  useCreateHrTask,
  useUpdateHrTask,
  useRemoveHrTask,
} from "../hooks/useEntities";
import { MAX_TITLE_LENGTH } from "../domain/hrTask/HrTask";
import { formatDay } from "../domain/dashboard/overview";

// HR's own to-do list, which also shows under "Coming up" on the dashboard. The server guards it the same way:
// whoever sees the dashboard may read it, and changing it takes the right to edit employees.
export const hrTaskResource = {
  key: "hr-tasks",
  title: "HR Tasks",
  singular: "HR Task",
  basePath: "/hr-tasks",
  modal: true,
  access: {
    view: "dashboard:view",
    create: "employees:edit",
    edit: "employees:edit",
    remove: "employees:edit",
  },
  hooks: {
    useList: useHrTasks,
    usePage: useHrTasksPage,
    useOne: useHrTask,
    useCreate: useCreateHrTask,
    useUpdate: useUpdateHrTask,
    useRemove: useRemoveHrTask,
  },
  columns: () => [
    { key: "title", header: "Task", sortKey: "title" },
    {
      key: "dueDate",
      header: "Due date",
      sortKey: "dueDate",
      accessor: (task) => task.dueDate,
      render: (task) => formatDay(task.dueDate, { month: "short", day: "numeric", year: "numeric" }),
    },
    { key: "isRecurring", header: "Repeats", accessor: (task) => (task.isRecurring ? "Monthly" : "One time") },
  ],
  fields: [
    { name: "title", label: "Title", type: "text", required: true, maxLength: MAX_TITLE_LENGTH },
    { name: "dueDate", label: "Due date", type: "date", required: true },
    { name: "isRecurring", label: "Repeats every month", type: "checkbox" },
  ],
};
