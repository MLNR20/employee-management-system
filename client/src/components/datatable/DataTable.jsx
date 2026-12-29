import { useEffect, useId, useMemo, useState } from "react";
import { SkeletonBar, SkeletonRows } from "../Skeleton";
import SidebarIcon from "../SidebarIcon";

// Every cell, heading and placeholder included, is ruled off from the one below.
const cellBorder = "border-b border-gray-200";
// The small bold caption to the left of a control, shared by the search box and the filter controls.
const captionClass = "text-xs font-semibold text-gray-600 whitespace-nowrap";

/**
 * Reusable table with search, sorting and pagination.
 *
 * Client mode (default): pass every row in `data`; search, sort and paging happen in the browser.
 * Server mode: pass `server` (from useServerTable) and `total`. `data` is then just the current
 * page, and search, sort and paging are asked of the server through server.params.
 *
 * While loading, placeholders stand in for the content: `isLoading` for the whole table (nothing to show
 * yet) and `isRendering` for just the rows (the rows on hand belong to the previous page, sort, search
 * or period). `isFetching` alone, a background refresh of what is shown, only dims the table.
 *
 * columns: [{
 *   key:        property name on the row (also the column id)
 *   header:     heading text, or (rows) => node, given every row matching the search (client mode)
 *   accessor?:  (row) => value used for sorting and searching in client mode (default row[key])
 *   searchValue?: (row) => text the search box matches in client mode, when that is not the accessor's value
 *   render?:    (row, index) => node to show instead of the raw value;
 *               index is the row's position in the whole (filtered, sorted) list
 *   sortKey?:   server mode: the field the server sorts on. A column without one is not sortable.
 *   sortable?:  client mode: default true when the column has a value to sort on
 *   searchable?: client mode: default true when the column has a value to search
 * }]
 *
 * pageResetKey: client mode: a change to it goes back to the first page (e.g. a filter the caller applies).
 *
 * toolbar: extra controls shown in the top row beside the search box (e.g. department and position filters).
 */
export default function DataTable({
  columns,
  data = [],
  getRowId = (row) => row.id,
  isLoading = false,
  isFetching = false,
  isRendering = false,
  error = null,
  emptyMessage = "No records found.",
  searchable = true,
  pageSizeOptions = [5, 10, 25],
  initialPageSize = 10,
  server = null,
  total = 0,
  toolbar = null,
  pageResetKey,
}) {
  const isServer = Boolean(server);
  const id = useId(); // two tables may share a page, and each label must find its own control

  const [search, setSearch] = useState("");
  const [clientSort, setClientSort] = useState({ key: null, direction: "asc" });
  const [clientPage, setClientPage] = useState(0);
  const [clientPageSize, setClientPageSize] = useState(initialPageSize);

  useEffect(() => {
    setClientPage(0);
  }, [pageResetKey]);

  // Server mode: wait for a pause in typing before asking the server.
  const setServerSearch = server?.setSearch;
  useEffect(() => {
    if (!setServerSearch) return undefined;
    const timer = setTimeout(() => setServerSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search, setServerSearch]);

  const valueOf = (row, column) => (column.accessor ? column.accessor(row) : row[column.key]);
  const hasValue = (column) => Boolean(column.accessor) || data.some((row) => column.key in row);

  // Client mode only: filter and sort every row in the browser.
  const rows = useMemo(() => {
    if (isServer) return data;

    const needle = search.toLowerCase().replace(/\s+/g, " ").trim();

    let result = data;
    if (needle) {
      const searchColumns = columns.filter((c) => c.searchable !== false && hasValue(c));
      result = data.filter((row) =>
        searchColumns
          .map((column) => (column.searchValue ? column.searchValue(row) : valueOf(row, column)))
          .filter((value) => value !== undefined && value !== null)
          .map((value) => (value instanceof Date ? value.toLocaleDateString() : String(value)))
          .join(" ")
          .toLowerCase()
          .includes(needle)
      );
    }

    if (clientSort.key) {
      const column = columns.find((c) => c.key === clientSort.key);
      const factor = clientSort.direction === "asc" ? 1 : -1;
      result = [...result].sort((a, b) => factor * compare(valueOf(a, column), valueOf(b, column)));
    }

    return result;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isServer, data, columns, search, clientSort]);

  const pageSize = isServer ? server.pageSize : clientPageSize;
  const totalRows = isServer ? total : rows.length;
  const pageCount = Math.max(1, Math.ceil(totalRows / pageSize));
  const currentPage = Math.min(isServer ? server.page - 1 : clientPage, pageCount - 1); // zero-based
  const start = currentPage * pageSize;
  const visibleRows = isServer ? rows : rows.slice(start, start + pageSize);

  // Server mode: if the last page disappears (e.g. its only row was deleted), step back.
  const serverPage = server?.page;
  const setServerPage = server?.setPage;
  useEffect(() => {
    if (isServer && !isLoading && serverPage > pageCount) setServerPage(pageCount);
  }, [isServer, isLoading, serverPage, pageCount, setServerPage]);

  const sort = isServer ? server.sort : clientSort;
  const setSort = isServer ? server.setSort : setClientSort;
  const sortKeyOf = (column) => (isServer ? column.sortKey : column.key);
  const isSortable = (column) =>
    isServer ? Boolean(column.sortKey) && column.sortable !== false : column.sortable ?? hasValue(column);

  const goToPage = (zeroBased) => (isServer ? server.setPage(zeroBased + 1) : setClientPage(zeroBased));

  const changePageSize = (size) => {
    if (isServer) {
      server.setPageSize(size);
    } else {
      setClientPageSize(size);
      setClientPage(0);
    }
  };

  const toggleSort = (key) => {
    if (sort.key !== key) return setSort({ key, direction: "asc" });
    if (sort.direction === "asc") return setSort({ key, direction: "desc" });
    return setSort({ key: null, direction: "asc" });
  };

  if (error) return <p className="text-sm text-red-600 p-4">Something went wrong loading the data.</p>;

  const pending = isLoading || isRendering;

  return (
    <div>
      <div className="mb-6 flex flex-row flex-wrap items-center gap-6">
        {searchable && (
          <div className="datatable-search flex flex-row items-center gap-2">
            <label htmlFor={`${id}-search`} className={captionClass}>
              Search
            </label>
            <input
              type="text"
              id={`${id}-search`}
              className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-72 p-2.5 h-10"
              value={search}
              disabled={isLoading}
              onChange={(e) => {
                setSearch(e.target.value);
                setClientPage(0);
              }}
            />
          </div>
        )}
        {toolbar}
        {/* ml-auto keeps it at the far end of the row, level with the search bar. */}
        <div className="ml-auto flex flex-row items-center gap-2">
          <label htmlFor={`${id}-page-size`} className={captionClass}>
            Rows per page
          </label>
          <select
            id={`${id}-page-size`}
            className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg p-1.5 h-10"
            style={{ minWidth: "4.5rem" }}
            value={pageSize}
            disabled={isLoading}
            onChange={(e) => changePageSize(Number(e.target.value))}
          >
            {pageSizeOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
      </div>

      <table
        className="text-base w-full text-left text-gray-500"
        style={{ opacity: isFetching && !pending ? 0.6 : 1 }}
        aria-busy={isFetching || pending}
      >
        <thead className="bg-gray-100">
          <tr>
            {columns.map((column) => {
              const sortable = isSortable(column);
              const sortKey = sortKeyOf(column);
              const active = sortable && sort.key === sortKey;
              const header = typeof column.header === "function" ? column.header(rows) : column.header;
              return (
                <th
                  key={column.key}
                  className={`px-6 py-3 ${cellBorder}`}
                  aria-sort={
                    active ? (sort.direction === "asc" ? "ascending" : "descending") : undefined
                  }
                >
                  {isLoading ? (
                    <SkeletonBar width="4.5rem" />
                  ) : sortable ? (
                    <button
                      type="button"
                      className="font-bold flex items-center gap-1"
                      onClick={() => toggleSort(sortKey)}
                    >
                      {header}
                      <span aria-hidden="true" className="text-xs text-gray-400">
                        {active ? (sort.direction === "asc" ? "▲" : "▼") : "↕"}
                      </span>
                    </button>
                  ) : (
                    header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {pending ? (
            <SkeletonRows
              // As many rows as are on screen, so the table does not jump while the next ones load.
              rows={(!isLoading && visibleRows.length) || pageSize}
              columns={columns.length}
              rowClassName="odd:bg-white even:bg-gray-50"
              cellClassName={`px-6 py-4 ${cellBorder}`}
            />
          ) : visibleRows.length === 0 ? (
            <tr>
              <td className={`px-6 py-4 text-center ${cellBorder}`} colSpan={columns.length}>
                {emptyMessage}
              </td>
            </tr>
          ) : (
            visibleRows.map((row, i) => (
              <tr key={getRowId(row)} className="odd:bg-white even:bg-gray-50">
                {columns.map((column) => (
                  <td key={column.key} className={`px-6 py-4 ${cellBorder}`}>
                    {column.render ? column.render(row, start + i) : valueOf(row, column)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>

      <div className="flex flex-wrap items-center justify-between gap-4 mt-4 text-sm text-gray-500">
        {pending ? (
          <SkeletonBar width="10rem" />
        ) : (
          <span className="text-xs">
            Showing{" "}
            <strong className="font-bold text-gray-900">
              {totalRows === 0 ? 0 : start + 1}-{Math.min(start + pageSize, totalRows)}
            </strong>{" "}
            of <strong className="font-bold text-gray-900">{totalRows}</strong>
          </span>
        )}
        <nav className="pager" aria-label="Table pages">
          <button
            type="button"
            aria-label="Previous page"
            disabled={isLoading || currentPage === 0}
            onClick={() => goToPage(currentPage - 1)}
          >
            <SidebarIcon name="chevronLeft" />
          </button>
          {pageItems(currentPage, pageCount).map((item, i) =>
            item === "gap" ? (
              <span key={`gap-${i}`} aria-hidden="true">
                ...
              </span>
            ) : (
              <button
                key={item}
                type="button"
                aria-label={`Page ${item + 1}`}
                aria-current={item === currentPage ? "page" : undefined}
                onClick={() => goToPage(item)}
              >
                {item + 1}
              </button>
            )
          )}
          <button
            type="button"
            aria-label="Next page"
            disabled={isLoading || currentPage >= pageCount - 1}
            onClick={() => goToPage(currentPage + 1)}
          >
            <SidebarIcon name="chevronRight" />
          </button>
        </nav>
      </div>
    </div>
  );
}

/**
 * The page buttons between the two arrows: the first page, the last page and three pages around
 * the current one (zero-based), with "gap" where pages are skipped: 1 2 3 4 ... 100, 1 ... 4 5 6 ... 100.
 */
function pageItems(current, count) {
  if (count <= 3) return Array.from({ length: count }, (_, page) => page);
  const windowStart = Math.min(Math.max(current - 1, 0), count - 3);
  const pages = [...new Set([0, windowStart, windowStart + 1, windowStart + 2, count - 1])].sort((a, b) => a - b);
  return pages.flatMap((page, i) => {
    const hidden = i === 0 ? 0 : page - pages[i - 1] - 1;
    if (hidden === 1) return [page - 1, page]; // one skipped page is shown rather than "..."
    return hidden > 1 ? ["gap", page] : [page];
  });
}

// Missing values sort last; numbers and dates compare by value, everything else as text.
function compare(a, b) {
  const aMissing = a === undefined || a === null || a === "";
  const bMissing = b === undefined || b === null || b === "";
  if (aMissing || bMissing) return aMissing === bMissing ? 0 : aMissing ? 1 : -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (a instanceof Date && b instanceof Date) return a - b;
  if (typeof a === "boolean" && typeof b === "boolean") return Number(a) - Number(b);
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" });
}
