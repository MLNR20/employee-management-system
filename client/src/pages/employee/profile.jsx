import { useState } from "react";
import PortalLayout from "../../components/employee/PortalLayout";
import ChangePasswordForm from "../../components/ChangePasswordForm";
import { employeePortal } from "../../container";
import { useEmployeeAuth } from "../../context/EmployeeAuthContext";

// Only the first of their given names, as in the portal's top bar.
const firstNameOf = (me) => me?.first_name?.trim().split(/\s+/)[0] || "?";
// Smaller type for longer names, so the name stays inside the round picture.
const nameSize = (name) => `${Math.max(0.75, Math.min(1.75, 7 / name.length))}rem`;

/** The rows of the "My details" section. */
const details = (me) => [
  { label: "First name", value: me.first_name },
  { label: "Last name", value: me.last_name },
  { label: "Email", value: me.email },
  { label: "Position", value: me.position },
  { label: "Department", value: me.department },
];

/**
 * The employee's own profile in one card: their name and email, their details, and changing their
 * password, which opens from the "Edit password" button in the header.
 */
export default function EmployeeProfile() {
  const { employee: me, isLoading } = useEmployeeAuth();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [changed, setChanged] = useState(false);

  const toggleEditing = () => {
    setChanged(false);
    setEditing((open) => !open);
  };

  const changePassword = async (passwords) => {
    setSaving(true);
    try {
      await employeePortal.changePassword(passwords);
      setEditing(false);
      setChanged(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <PortalLayout>
      <section className="profile-card" aria-label="Profile">
        <div className="profile-banner" />
        <div className="profile-head">
          <div className="profile-avatar overflow-hidden" style={{ fontSize: nameSize(firstNameOf(me)) }} aria-hidden="true">
            {firstNameOf(me)}
          </div>
          <div className="profile-identity">
            <h2 className="profile-name">{me ? `${me.first_name} ${me.last_name}` : isLoading ? "Loading…" : "—"}</h2>
            <p className="profile-sub">{me?.email || "—"}</p>
          </div>
          {me && (
            <div className="profile-actions">
              <span className="profile-badge">Active</span>
              <button
                type="button"
                className="leave-cancel"
                onClick={toggleEditing}
                disabled={saving}
                aria-expanded={editing}
                aria-controls="profile-password"
              >
                {editing ? "Cancel" : "Edit password"}
              </button>
            </div>
          )}
        </div>

        {changed && (
          <p className="profile-section text-sm text-green-700" role="status">
            Password changed. Use it next time you sign in.
          </p>
        )}

        <div id="profile-password" hidden={!editing}>
          {editing && (
            <section className="profile-section" aria-labelledby="profile-password-heading">
              <h2 id="profile-password-heading" className="portal-panel-title">
                Change password
              </h2>
              <ChangePasswordForm onSubmit={changePassword} />
            </section>
          )}
        </div>

        <section className="profile-section" aria-labelledby="profile-details-heading">
          <h2 id="profile-details-heading" className="portal-panel-title">
            My details
          </h2>
          {me ? (
            <dl className="portal-details">
              {details(me).map(({ label, value }) => (
                <div key={label} className="portal-detail-row">
                  <dt>{label}</dt>
                  <dd>{value || "—"}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="portal-empty">{isLoading ? "Loading…" : "Your details could not be loaded."}</p>
          )}
        </section>
      </section>
    </PortalLayout>
  );
}
