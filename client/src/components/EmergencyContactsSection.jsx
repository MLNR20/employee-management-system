import { useState } from "react";
import Modal from "./Modal";
import { ContactInputs } from "./EmergencyContactFields";
import {
  useCreateEmergencyContact,
  useEmployeeEmergencyContacts,
  useUpdateEmergencyContact,
} from "../hooks/useEntities";
import {
  contactRowFromEntity,
  hasContactInput,
  newContactRow,
  toContactPayload,
  validateContact,
} from "../domain/employee/emergencyContactRules";

const details = (contact) => [
  { label: "Name", value: contact.fullName },
  { label: "Relationship", value: contact.relationship },
  { label: "Phone number", value: contact.phoneNumber },
  { label: "Email", value: contact.email },
  { label: "Address", value: contact.address },
];

const outlineButton = "px-4 py-2 text-sm font-medium text-blue-700 border border-blue-700 rounded-lg hover:bg-blue-50 disabled:opacity-50";

/** The modal that adds a contact (a row without an id) or changes a saved one. */
function ContactForm({ employeeId, initial, onDone }) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState("");
  const create = useCreateEmergencyContact();
  const update = useUpdateEmergencyContact();
  const saving = create.isPending || update.isPending;

  const setField = (name, value) => {
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  };

  const submit = async (event) => {
    event.preventDefault();
    // validateContact lets a blank contact through, as the employee forms skip those; here it is the whole form.
    const found = hasContactInput(values) ? validateContact(values) : { firstName: "Fill in the contact." };
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setFailure("");
    const data = toContactPayload(employeeId, values);
    try {
      await (values.id ? update.mutateAsync({ id: values.id, data }) : create.mutateAsync(data));
      onDone();
    } catch (error) {
      setFailure(error.response?.data?.message ?? "The contact could not be saved. Try again.");
    }
  };

  return (
    // Escape closes it like Cancel does, though not while the contact is being saved.
    <Modal title={values.id ? "Edit emergency contact" : "Add emergency contact"} onClose={() => !saving && onDone()}>
      <form noValidate onSubmit={submit}>
        <ContactInputs row={values} errors={errors} onChange={setField} />
        {failure && (
          <p className="mt-4 text-sm text-red-500" role="alert">
            {failure}
          </p>
        )}
        <div className="flex justify-end gap-2 mt-6">
          <button type="button" className="leave-cancel" onClick={onDone} disabled={saving}>
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="text-white bg-blue-700 hover:bg-blue-800 font-medium rounded-lg text-sm px-4 py-2.5 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save contact"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/**
 * The emergency contacts of one employee, as a section of their profile card. With `canEdit`, a button
 * beside the heading adds a contact and each contact has its own Edit button; both open a modal.
 */
export default function EmergencyContactsSection({ employeeId, canEdit = false }) {
  const { data: contacts = [], isLoading, isError } = useEmployeeEmergencyContacts(employeeId);
  // The row being typed into: a new one, or a saved contact's. Null while the modal is closed.
  const [editing, setEditing] = useState(null);

  return (
    <section className="profile-section" aria-labelledby="profile-contacts-heading">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
        <h2 id="profile-contacts-heading" className="portal-panel-title">
          Emergency contacts
        </h2>
        {canEdit && (
          <button type="button" className={outlineButton} onClick={() => setEditing(newContactRow())}>
            + Add emergency contact
          </button>
        )}
      </div>

      {isLoading ? (
        <p className="portal-empty">Loading…</p>
      ) : isError ? (
        <p className="portal-empty">The emergency contacts could not be loaded.</p>
      ) : contacts.length === 0 ? (
        <p className="portal-empty">No emergency contacts yet.</p>
      ) : (
        contacts.map((contact) => (
          <div key={contact.id} className="p-4 mb-4 border border-gray-200 rounded-lg" data-testid="contact">
            <dl className="portal-details">
              {details(contact)
                .filter(({ value }) => value)
                .map(({ label, value }) => (
                  <div key={label} className="portal-detail-row">
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
            </dl>
            {canEdit && (
              <button
                type="button"
                className={`mt-4 ${outlineButton}`}
                aria-label={`Edit ${contact.fullName}`}
                onClick={() => setEditing(contactRowFromEntity(contact))}
              >
                Edit
              </button>
            )}
          </div>
        ))
      )}

      {editing && <ContactForm key={editing.key} employeeId={employeeId} initial={editing} onDone={() => setEditing(null)} />}
    </section>
  );
}
