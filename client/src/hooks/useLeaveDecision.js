import Swal from "sweetalert2";
import { useDecideLeaveRequest } from "./useEntities";

/**
 * Approving, rejecting or cancelling a leave request after asking first. Returns run(id, action, title,
 * withRemarks); a refusal from the server is shown to the administrator.
 */
export default function useLeaveDecision() {
  const decide = useDecideLeaveRequest();

  return (id, action, title, withRemarks) =>
    Swal.fire({
      title,
      ...(withRemarks ? { input: "text", inputLabel: "Remarks (optional)" } : { text: "This cannot be undone." }),
      showCancelButton: true,
      confirmButtonText: "Yes",
    }).then((result) => {
      if (!result.isConfirmed) return;
      decide.mutate(
        { id, action, remarks: result.value },
        {
          onError: (error) =>
            Swal.fire("Could not " + action, error.response?.data?.message ?? "Something went wrong.", "error"),
        }
      );
    });
}
