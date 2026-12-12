// Only the first of their given names, as in the portal's top bar.
const firstNameOf = (person) => person?.first_name?.trim().split(/\s+/)[0] || "?";
// Smaller type for longer names, so the name stays inside the round picture.
const nameSize = (name) => `${Math.max(0.75, Math.min(1.75, 7 / name.length))}rem`;

/**
 * A person's profile in one card: their picture, name and email, then their details as labels over values.
 * The employee's own profile and the administrator's view of an employee share it.
 *
 * `actions` sits beside the name, `children` between that header and the details, and `rows` are the
 * details as [{ label, value }]; `footer` follows them. Without a person it says it is loading, or `errorMessage`.
 */
export default function ProfileCard({ person, isLoading, title, rows, actions, errorMessage, children, footer }) {
  return (
    <section className="profile-card" aria-label="Profile">
      <div className="profile-banner" />
      <div className="profile-head">
        <div className="profile-avatar overflow-hidden" style={{ fontSize: nameSize(firstNameOf(person)) }} aria-hidden="true">
          {firstNameOf(person)}
        </div>
        <div className="profile-identity">
          <h2 className="profile-name">{person ? `${person.first_name} ${person.last_name}` : isLoading ? "Loading…" : "—"}</h2>
          <p className="profile-sub">{person?.email || "—"}</p>
        </div>
        {actions && <div className="profile-actions">{actions}</div>}
      </div>

      {children}

      <section className="profile-section" aria-labelledby="profile-details-heading">
        <h2 id="profile-details-heading" className="portal-panel-title">
          {title}
        </h2>
        {person ? (
          <dl className="portal-details">
            {rows.map(({ label, value }) => (
              <div key={label} className="portal-detail-row">
                <dt>{label}</dt>
                <dd>{value || "—"}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="portal-empty">{isLoading ? "Loading…" : errorMessage}</p>
        )}
      </section>

      {footer}
    </section>
  );
}
