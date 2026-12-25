import PropTypes from "prop-types";

const Field = ({
  label,
  name,
  type,
  placeholder,
  register,
  regVal,
  errors = {},
  disabled,
  options, // New prop for select options
  ...props
}) => {
  return (
    <div className="w-full">
      <label
        htmlFor={name}
        className="block mb-1.5 text-sm font-semibold text-forest"
      >
        {label}
      </label>
      
      {type === 'select' ? (
        <select
          name={name}
          disabled={disabled}
          {...(register ? register(regVal) : {})}
          id={name}
          className="block w-full h-12 px-4 rounded-2xl bg-sage-50 ring-1 ring-inset ring-sage-300 text-forest text-[15px] placeholder:text-forest-300 focus:outline-none focus:ring-2 focus:ring-forest disabled:opacity-60"
          {...props}
        >
          <option value="">Select {label}</option>
          {options && options.map((option) => (
            <option 
              key={option.value} 
              value={option.value}
            >
              {option.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          type={type}
          name={name}
          disabled={disabled}
          {...(register ? register(regVal) : {})}
          id={name}
          className="block w-full h-12 px-4 rounded-2xl bg-sage-50 ring-1 ring-inset ring-sage-300 text-forest text-[15px] placeholder:text-forest-300 focus:outline-none focus:ring-2 focus:ring-forest disabled:opacity-60"
          placeholder={placeholder}
          {...props}
        />
      )}
      
      {regVal && errors[regVal] && (
        <p className="mt-1 text-xs text-coral-600">{errors[regVal].message}</p>
      )}
    </div>
  );
};

Field.propTypes = {
  label: PropTypes.node,
  name: PropTypes.string,
  type: PropTypes.string,
  placeholder: PropTypes.string,
  register: PropTypes.func,
  regVal: PropTypes.string,
  errors: PropTypes.objectOf(PropTypes.shape({ message: PropTypes.string })),
  disabled: PropTypes.bool,
  options: PropTypes.arrayOf(
    PropTypes.shape({
      value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
      label: PropTypes.node,
    })
  ),
};

export default Field;