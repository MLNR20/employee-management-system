import { useId, useLayoutEffect, useRef } from "react";

/**
 * A pop-up over a dimmed page, with a heading. It is mounted while open:
 *   {open && <Modal title="Add emergency contact" onClose={close}>...</Modal>}
 * The native dialog keeps the keyboard inside it and gives focus back when it closes.
 * onClose is called when Escape is pressed.
 */
export default function Modal({ title, onClose, children }) {
  const ref = useRef(null);
  const headingId = useId();

  useLayoutEffect(() => {
    const dialog = ref.current;
    // Test environments have no showModal; an open dialog is enough there.
    if (dialog.showModal) dialog.showModal();
    else dialog.setAttribute("open", "");
    return () => dialog.close?.();
  }, []);

  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby={headingId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <h2 id={headingId} className="portal-panel-title">
        {title}
      </h2>
      {children}
    </dialog>
  );
}
