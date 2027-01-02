/**
 * Reusable content card: a bordered white surface with an optional
 * header (title on the left, actions on the right) above a scrollable body.
 *
 *   <Card title="Employees Management" actions={<AddButton />}>
 *     <DataTable ... />
 *   </Card>
 *
 * Its padding is 1.5rem top and bottom (py-6) and 2rem at the sides (px-8).
 * compact trims the padding for small cards such as stat tiles; padding replaces it outright.
 * bare drops the border and padding, for a card that holds a data table.
 * stackActions moves the actions to the bottom of the card on small screens, and adds p-4 inside the card.
 * className is appended to the outer element, e.g. for spacing from the parent.
 */
export default function Card({ title, actions, compact = false, padding, stackActions = false, bare = false, className = "", children, ...rest }) {
  const hasHeader = Boolean(title || actions);

  return (
    <div
      className={`${bare ? "" : `${padding ?? (compact ? "p-2" : "py-6 px-8")} border-2 border-gray-200 border-solid rounded-lg`} bg-white ${className}`.trim()}
      {...rest}
    >
      <div className={stackActions ? `card-stack ${bare ? "" : "p-4"}`.trim() : undefined}>
        {hasHeader && (
          <div className={stackActions ? "card-stack-header" : "flex flex-row items-center justify-between"}>
            {title && <h1 className="font-bold text-2xl">{title}</h1>}
            {stackActions && actions ? (
              <div className="card-stack-actions">{actions}</div>
            ) : (
              actions
            )}
          </div>
        )}
        <div className={`overflow-auto ${bare ? "card-bare-body" : ""} ${hasHeader ? "mt-6" : ""}`}>
          <div className="relative p-1 overflow-x-auto">{children}</div>
        </div>
      </div>
    </div>
  );
}
