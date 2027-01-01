import {
  useTaxBrackets,
  useTaxBracketsPage,
  useTaxBracket,
  useCreateTaxBracket,
  useUpdateTaxBracket,
  useRemoveTaxBracket,
} from "../hooks/useEntities";
import { statusColumn } from "./shared";

const money = (value) =>
  value === undefined || value === null ? "" : Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 });

// The income tax payroll takes: progressive, by annual earnings. HR only, like salary rates.
export const taxTableResource = {
  key: "tax-table",
  title: "Tax Table",
  singular: "Tax Bracket",
  basePath: "/tax-table",
  permission: "salary-rates:view",
  access: { create: "salary-rates:assign", edit: "salary-rates:assign", remove: "salary-rates:assign" },
  deleteNote: "The earnings in this bracket are then taxed at the rate of the bracket below it.",
  modal: true,
  hooks: {
    useList: useTaxBrackets,
    usePage: useTaxBracketsPage,
    useOne: useTaxBracket,
    useCreate: useCreateTaxBracket,
    useUpdate: useUpdateTaxBracket,
    useRemove: useRemoveTaxBracket,
  },
  columns: () => [
    { key: "annualFrom", header: "Annual earnings above", sortKey: "annualFrom", render: (row) => money(row.annualFrom) },
    { key: "percent", header: "Percent deducted", sortKey: "percent", render: (row) => `${row.percent}%` },
    statusColumn(),
  ],
  fields: [
    {
      name: "annualFrom",
      label: "Annual earnings above",
      type: "number",
      required: true,
      min: 0,
      hint: "Earnings a year. This rate applies from here up to where the next bracket starts.",
    },
    {
      name: "percent",
      label: "Percent deducted",
      type: "number",
      required: true,
      min: 0,
      max: 100,
      hint: "Taken only from the earnings within this bracket. Payroll shares the annual tax over 24 cut-offs, after contributions.",
    },
    { name: "isActive", label: "Active", type: "checkbox", default: true },
  ],
};
