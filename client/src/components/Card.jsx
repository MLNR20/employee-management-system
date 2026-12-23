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
 * stackActions moves the actions to the bottom of the card on small screens, and adds p-4 inside the card.
 * className is appended to the outer element, e.g. for spacing from the parent.
 */
export default function Card({ title, actions, compact = false, padding, stackActions = false, className = "", children, ...rest }) {
  const hasHeader = Boolean(title || actions);

  return (
    <div
      className={`${padding ?? (compact ? "p-2" : "py-6 px-8")} border-2 bg-white border-gray-200 border-solid rounded-lg ${className}`.trim()}
      {...rest}
    >
      <div className={stackActions ? "card-stack p-4" : undefined}>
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
        <div className={`overflow-auto ${hasHeader ? "mt-6" : ""}`.trim()}>
          <div className="relative p-1 overflow-x-auto">{children}</div>
        </div>
      </div>
    </div>
  );
}
