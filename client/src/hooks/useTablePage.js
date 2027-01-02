import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useServerTable } from "./useServerTable";

// The server searches dates and times as they read in this browser.
const viewer = () => {
  const { locale, timeZone } = Intl.DateTimeFormat().resolvedOptions();
  return { locale, timeZone };
};

const NOT_SORTABLE = ["actions", "operations"];

/** Columns for a server table: each sorts on its own key, unless it is marked sortable: false. */
export const serverColumns = (columns) =>
  columns.map((column) =>
    column.sortable === false || NOT_SORTABLE.includes(column.key) ? column : { ...column, sortKey: column.key }
  );

/**
 * A DataTable whose paging, search, sorting and filters are answered by the server through useQuery.
 * The previous page stays on screen while the next one loads.
 *
 * `queryKey` should start like the key of the data it pages, so that a change to that data refetches it.
 * `fetchPage(params)` resolves { items, total }. `filters` are added to the params; call table.setPage(1)
 * when one changes. Spread `tableProps` into <DataTable>; `page` is the whole answer.
 */
export function useTablePage(queryKey, fetchPage, { filters, enabled = true, initialPageSize } = {}) {
  const table = useServerTable({ initialPageSize });
  const params = { ...table.params, ...filters, ...viewer() };
  const query = useQuery({
    queryKey: [...queryKey, "page", params],
    queryFn: () => fetchPage(params),
    placeholderData: keepPreviousData,
    enabled,
  });
  const rows = query.data?.items ?? [];

  return {
    table,
    rows,
    page: query.data,
    tableProps: {
      server: table,
      total: query.data?.total ?? 0,
      data: rows,
      isLoading: query.isLoading,
      isFetching: query.isFetching,
      isRendering: query.isPlaceholderData,
      error: query.error,
    },
  };
}
