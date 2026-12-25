import { useEffect, useId } from "react";
import PropTypes from "prop-types";

// A centred dialog. Escape, the Close button or a click on the dimmed
// backdrop closes it.
const Modal = ({ isOpen, onClose, title, children }) => {
  const titleId = useId();

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-forest/40 backdrop-blur-[2px] flex justify-center items-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        className="bg-white p-6 sm:p-7 rounded-[28px] w-full max-w-md max-h-[90vh] overflow-y-auto flex justify-center flex-col shadow-[0_24px_60px_-20px_rgba(16,36,29,0.35)]"
      >
        {title && (
          <h2 id={titleId} className="text-xl font-semibold tracking-tight mb-3">
            {title}
          </h2>
        )}
        {children}
        <button
          type="button"
          className="mt-3 h-11 px-5 rounded-full bg-sage-100 hover:bg-sage text-forest text-sm font-semibold"
          onClick={onClose}
        >
          Close
        </button>
      </div>
    </div>
  );
};

Modal.propTypes = {
  isOpen: PropTypes.bool,
  onClose: PropTypes.func.isRequired,
  title: PropTypes.node,
  children: PropTypes.node,
};

export default Modal;
