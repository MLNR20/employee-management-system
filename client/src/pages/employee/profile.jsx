import { useState } from "react";
import PortalLayout from "../../components/employee/PortalLayout";
import ChangePasswordForm from "../../components/ChangePasswordForm";
import ProfileCard from "../../components/ProfileCard";
import { employeePortal } from "../../container";
import { useEmployeeAuth } from "../../context/EmployeeAuthContext";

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
    <PortalLayout crumbs={[{ label: "Profile" }]}>
      <ProfileCard
        person={me}
        isLoading={isLoading}
        title="My details"
        rows={me ? details(me) : []}
        errorMessage="Your details could not be loaded."
        actions={
          me && (
            <>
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
            </>
          )
        }
      >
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
      </ProfileCard>
    </PortalLayout>
  );
}
