import { object, ref, string } from "yup";

// Validation for the app's forms, shared with react-hook-form
// through yupResolver.

const email = string().trim().email("Enter a valid email address").required("Enter your email");
const newPassword = string().required("Choose a password").min(8, "Use at least 8 characters");
const name = (label) => string().trim().max(40, "Keep it under 40 characters").required(`Enter your ${label}`);

export const loginSchema = object({
  email,
  password: string().required("Enter your password"),
});

export const patientSignupSchema = object({
  firstname: name("first name"),
  lastname: name("last name"),
  phonenumber: string()
    .trim()
    .required("Enter your phone number")
    .test("digits", "Enter a phone number with at least 7 digits", (v) => (v || "").replace(/\D/g, "").length >= 7),
  email,
  password: newPassword,
});

export const doctorSignupSchema = object({
  firstname: name("first name"),
  lastname: name("last name"),
  specialization: string().trim().max(60, "Keep it under 60 characters").required("Enter your specialty"),
  email,
  password: newPassword,
  confirmPassword: string()
    .required("Type the password again")
    .oneOf([ref("password")], "Passwords don't match"),
});

// The doctor sign-up steps, in order, and the fields each one checks before
// moving on. Working hours have no form fields; they are checked separately.
export const DOCTOR_STEPS = [
  { title: "About you", fields: ["firstname", "lastname", "specialization"] },
  { title: "Working hours", fields: [] },
  { title: "Your account", fields: ["email", "password", "confirmPassword"] },
];

// "s***h@c*****.com": enough to recognise the address, not to read it.
export const maskEmail = (address) => {
  if (!address || !address.includes("@")) return "";
  const [local, domain] = address.split("@");
  const maskedLocal =
    local.length <= 2 ? `${local[0]}*` : `${local[0]}${"*".repeat(local.length - 2)}${local.slice(-1)}`;
  const domainName = domain.split(".")[0];
  const rest = domain.slice(domainName.length);
  return `${maskedLocal}@${domainName[0] || ""}${"*".repeat(Math.max(domainName.length - 1, 0))}${rest}`;
};

export const profileSchema = object({
  firstname: name("first name"),
  lastname: name("last name"),
  specialization: string().trim().max(60, "Keep it under 60 characters").required("Enter your specialty"),
});

// A patient the doctor adds by hand: no account, so email is optional.
export const walkInSchema = object({
  firstname: string().trim().max(40, "Keep it under 40 characters").required("Enter the patient's first name"),
  lastname: string().trim().max(40, "Keep it under 40 characters").required("Enter the patient's last name"),
  phonenumber: string()
    .trim()
    .required("Enter a phone number")
    .test("digits", "Enter a phone number with at least 7 digits", (v) => (v || "").replace(/\D/g, "").length >= 7),
  email: string().trim().email("Enter a valid email address"),
});

export const newAppointmentSchema = object({
  patientId: string().required("Choose a patient, or add a walk-in"),
  appointmentLocation: string().trim().required("Enter where the visit happens"),
});

// The symptom checker. Age is optional; when given it is a whole number.
export const symptomSchema = object({
  description: string()
    .trim()
    .min(10, "Describe your symptoms in a sentence or two")
    .max(1500, "Keep it under 1500 characters")
    .required("Describe your symptoms in a sentence or two"),
  age: string()
    .trim()
    .test("age", "Enter an age from 0 to 120", (v) => !v || (/^\d{1,3}$/.test(v) && Number(v) <= 120)),
  duration: string(),
});
