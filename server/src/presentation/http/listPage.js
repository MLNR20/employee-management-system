// Paging, search and sorting for lists the server builds whole (joined or computed rows). A route opts in
// with `pageable(columns)`; a request without ?page= still gets the whole list.
import { normalizePageQuery, toPage } from "../../domain/pagination.js";

/** Formats dates and times as the viewer's browser does, so the search matches what is on their screen. */
export const formatsFor = ({ locale, timeZone } = {}) => {
  const formatter = (options) => {
    try {
      return new Intl.DateTimeFormat(locale || "en-US", { timeZone: timeZone || "UTC", ...options });
    } catch {
      return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...options }); // an unknown locale or zone
    }
  };
  const date = formatter({});
  const time = formatter({ hour: "2-digit", minute: "2-digit" });
  const clock = formatter({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  // A "YYYY-MM-DD" day is the same day in every time zone.
  const day = formatter({ weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
  const format = (formatting, value) => (value ? formatting.format(new Date(value)) : "");

  return {
    date: (value) => format(date, value),
    time: (value) => format(time, value),
    day: (value) => format(day, value && `${String(value).slice(0, 10)}T00:00:00Z`),
    minutesIntoDay: (value) => {
      if (!value) return undefined;
      const [hours, minutes] = clock.format(new Date(value)).split(":").map(Number);
      return hours * 60 + minutes;
    },
  };
};

const isMissing = (value) => value === undefined || value === null || value === "";

// Missing values sort last; numbers by value, everything else as text (ISO dates sort correctly so).
const compare = (a, b) => {
  if (isMissing(a) || isMissing(b)) return isMissing(a) === isMissing(b) ? 0 : isMissing(a) ? 1 : -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" });
};

const squash = (text) => text.toLowerCase().replace(/\s+/g, " ").trim();

/**
 * One page of `rows`. `columns` is { [key]: column }, where a column may have
 * `value(row, formats)` (what it sorts on; default row[key]), `text(row, formats)` (what the search box
 * matches; default the value) and `searchable: false`. Only listed columns can be searched or sorted.
 * `order` is the order before the viewer picks one.
 */
export const pageRows = (rows, query, columns, { order } = {}) => {
  const request = normalizePageQuery(query);
  const formats = formatsFor(query);
  const valueOf = (row, key) => (columns[key].value ? columns[key].value(row, formats) : row[key]);
  const textOf = (row, key) => (columns[key].text ? columns[key].text(row, formats) : valueOf(row, key));

  let matched = order ? [...rows].sort(order) : rows;
  const needle = squash(request.search);
  if (needle) {
    const keys = Object.keys(columns).filter((key) => columns[key].searchable !== false);
    matched = matched.filter((row) =>
      squash(keys.map((key) => textOf(row, key)).filter((text) => !isMissing(text)).join(" ")).includes(needle)
    );
  }
  if (request.sortBy && Object.hasOwn(columns, request.sortBy)) {
    matched = [...matched].sort(
      (a, b) => request.sortDir * compare(valueOf(a, request.sortBy), valueOf(b, request.sortBy))
    );
  }

  const total = matched.length;
  // A page past the end (its last row was deleted) is answered with the last one.
  const page = Math.min(request.page, Math.max(1, Math.ceil(total / request.pageSize)));
  const start = (page - 1) * request.pageSize;
  return {
    ...toPage({ items: matched.slice(start, start + request.pageSize), total }, { ...request, page }),
    matched,
  };
};

/**
 * Middleware: when the request has ?page=, cuts the list in the response (`listKey`) down to that page
 * and adds { count, page, pageSize, totalPages }. `extra(matched)` adds more about every matching row.
 */
export const pageable =
  (columns, { listKey = "data", order, extra } = {}) =>
  (req, res, next) => {
    if (req.query.page === undefined) return next();
    const send = res.json.bind(res);
    res.json = (body) => {
      if (res.statusCode >= 400 || !Array.isArray(body?.[listKey])) return send(body);
      const rows = JSON.parse(JSON.stringify(body[listKey])); // as the browser will read them
      const { items, total, page, pageSize, totalPages, matched } = pageRows(rows, req.query, columns, { order });
      return send({ ...body, ...extra?.(matched), [listKey]: items, count: total, page, pageSize, totalPages });
    };
    next();
  };
