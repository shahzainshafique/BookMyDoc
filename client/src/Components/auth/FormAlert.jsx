import PropTypes from "prop-types";

// A form-level message, read out by screen readers when it appears.
const FormAlert = ({ message }) =>
  message ? (
    <p role="alert" className="rounded-2xl bg-coral-100 text-forest px-4 py-3 text-[14.5px]">
      {message}
    </p>
  ) : null;

FormAlert.propTypes = { message: PropTypes.string };

export default FormAlert;
