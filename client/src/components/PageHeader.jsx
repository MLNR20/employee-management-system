/**
 * The top of a page: its title, with the page's buttons across from it. They drop under the title
 * when there is no room beside it.
 *
 *   <PageHeader title="Employees" actions={<ExportButtons />} />
 *
 * `className` spaces it under the breadcrumbs; the Dashboard, which has none, passes "".
 */
export default function PageHeader({ title, actions, className = "page-header" }) {
  return (
    <header className={`dash-header ${className}`.trim()}>
      <h1 className="dash-heading">{title}</h1>
      {actions && <div>{actions}</div>}
    </header>
  );
}
