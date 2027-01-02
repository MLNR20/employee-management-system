/**
 * Reusable content card: a bordered white surface with an optional title above a scrollable body.
 * A page's own title and buttons belong in PageHeader, over the card.
 *
 *   <Card title="By department">
 *     <PieChart ... />
 *   </Card>
 *
 * Its padding is 1.5rem top and bottom (py-6) and 2rem at the sides (px-8).
 * compact trims the padding for small cards such as stat tiles; padding replaces it outright.
 * bare drops the border and padding, for a card that holds a data table.
 * className is appended to the outer element, e.g. for spacing from the parent.
 */
export default function Card({ title, compact = false, padding, bare = false, className = "", children, ...rest }) {
  return (
    <div
      className={`${bare ? "" : `${padding ?? (compact ? "p-2" : "py-6 px-8")} border-2 border-gray-200 border-solid rounded-lg`} bg-white ${className}`.trim()}
      {...rest}
    >
      {title && <h1 className="font-bold text-2xl">{title}</h1>}
      <div className={`overflow-auto ${bare ? "card-bare-body" : ""} ${title ? "mt-6" : ""}`}>
        <div className="relative p-1 overflow-x-auto">{children}</div>
      </div>
    </div>
  );
}
