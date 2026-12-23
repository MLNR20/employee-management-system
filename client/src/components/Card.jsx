/**
 * Reusable content card: a bordered white surface with an optional
 * header (title on the left, actions on the right) above a scrollable body.
 *
 *   <Card title="Employees Management" actions={<AddButton />}>
 *     <DataTable ... />
 *   </Card>
 *
 * Its padding is 1.75rem (p-7) all round.
 * compact trims the padding for small cards such as stat tiles.
 * stackActions moves the actions to the bottom of the card on small screens.
 * className is appended to the outer element, e.g. for spacing from the parent.
 */
export default function Card({ title, actions, compact = false, stackActions = false, className = "", children, ...rest }) {
  const hasHeader = Boolean(title || actions);

  return (
    <div
      className={`${compact ? "p-2" : "p-7"} border-2 bg-white border-gray-200 border-solid rounded-lg ${className}`.trim()}
      {...rest}
    >
      <div className={stackActions ? "card-stack" : undefined}>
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
