import Swal from "sweetalert2";
import FormBuilder from "../form/FormBuilder";

const noHook = () => null;

/**
 * The add/edit form of any resource config (see src/resources), used by its own page and by the modal
 * on the list. With an `id` it loads and updates that record, otherwise it creates one. `onDone` runs
 * once the save has been confirmed.
 */
export default function ResourceForm({ resource, id, onDone, onCancel }) {
  const { singular, fields, hooks } = resource;
  const isEdit = Boolean(id);

  const { data: entity } = hooks.useOne(id);
  const create = hooks.useCreate();
  const update = (hooks.useUpdate ?? noHook)();

  const save = (payload) => {
    const request = isEdit ? update.mutateAsync({ id, data: payload }) : create.mutateAsync(payload);

    return request
      .then(() =>
        Swal.fire({
          title: "Success!",
          text: `${singular} successfully ${isEdit ? "updated" : "added"}.`,
          icon: "success",
          confirmButtonColor: "#3F7D58",
        }).then(onDone)
      )
      .catch((error) => {
        // An expired session is already redirected to /login by the API client.
        Swal.fire("Could not save", error.response?.data?.message ?? "Something went wrong.", "error");
      });
  };

  return (
    <FormBuilder
      fields={fields}
      initialValues={entity}
      onSubmit={save}
      isEditing={isEdit}
      isSubmitting={create.isPending || Boolean(update?.isPending)}
      onCancel={onCancel}
    />
  );
}
