import { describe, expect, test } from "vitest";
import {
  doctorSignupSchema,
  DOCTOR_STEPS,
  loginSchema,
  maskEmail,
  newAppointmentSchema,
  patientSignupSchema,
  profileSchema,
  walkInSchema,
} from "../forms";

const errorsOf = async (schema, values) => {
  try {
    await schema.validate(values, { abortEarly: false });
    return {};
  } catch (err) {
    // The first message per field, which is the one the form shows.
    const first = {};
    for (const e of err.inner) if (!(e.path in first)) first[e.path] = e.message;
    return first;
  }
};

describe("loginSchema", () => {
  test("asks for a real email and a password", async () => {
    expect(await errorsOf(loginSchema, { email: "nope", password: "" })).toEqual({
      email: "Enter a valid email address",
      password: "Enter your password",
    });
  });

  test("accepts a filled-in form", async () => {
    expect(await errorsOf(loginSchema, { email: "a@b.co", password: "x" })).toEqual({});
  });
});

describe("patientSignupSchema", () => {
  const good = { firstname: "Alex", lastname: "Morgan", phonenumber: "0300 1234567", email: "a@b.co", password: "longenough" };

  test("accepts a complete patient", async () => {
    expect(await errorsOf(patientSignupSchema, good)).toEqual({});
  });

  test("names each missing or weak field", async () => {
    const errors = await errorsOf(patientSignupSchema, { ...good, firstname: " ", phonenumber: "12", password: "short" });
    expect(errors).toEqual({
      firstname: "Enter your first name",
      phonenumber: "Enter a phone number with at least 7 digits",
      password: "Use at least 8 characters",
    });
  });
});

describe("doctorSignupSchema", () => {
  const good = {
    firstname: "Sarah",
    lastname: "Mitchell",
    specialization: "Cardiology",
    email: "s@clinic.co",
    password: "longenough",
    confirmPassword: "longenough",
  };

  test("accepts a complete doctor", async () => {
    expect(await errorsOf(doctorSignupSchema, good)).toEqual({});
  });

  test("catches passwords that don't match", async () => {
    expect(await errorsOf(doctorSignupSchema, { ...good, confirmPassword: "different1" })).toEqual({
      confirmPassword: "Passwords don't match",
    });
  });

  test("every field belongs to exactly one step", () => {
    const stepped = DOCTOR_STEPS.flatMap((s) => s.fields);
    expect(new Set(stepped).size).toBe(stepped.length);
    expect([...stepped].sort()).toEqual(Object.keys(good).sort());
  });
});

describe("maskEmail", () => {
  test("hides most of the address", () => {
    expect(maskEmail("sarah@clinic.com")).toBe("s***h@c*****.com");
  });

  test("gives an empty string for something that isn't an email", () => {
    expect(maskEmail("")).toBe("");
    expect(maskEmail(undefined)).toBe("");
  });
});

describe("profileSchema", () => {
  test("needs a name and a specialty", async () => {
    expect(await errorsOf(profileSchema, { firstname: "", lastname: "Mitchell", specialization: " " })).toEqual({
      firstname: "Enter your first name",
      specialization: "Enter your specialty",
    });
  });
});

describe("walkInSchema", () => {
  test("takes a walk-in with no email", async () => {
    expect(await errorsOf(walkInSchema, { firstname: "Sam", lastname: "Lee", phonenumber: "03001234567", email: "" })).toEqual({});
  });

  test("checks the email only when one is given", async () => {
    expect(await errorsOf(walkInSchema, { firstname: "Sam", lastname: "Lee", phonenumber: "03001234567", email: "x" })).toEqual({
      email: "Enter a valid email address",
    });
  });
});

describe("newAppointmentSchema", () => {
  test("asks for a patient and a place", async () => {
    expect(await errorsOf(newAppointmentSchema, { patientId: "", appointmentLocation: "" })).toEqual({
      patientId: "Choose a patient, or add a walk-in",
      appointmentLocation: "Enter where the visit happens",
    });
  });
});

test("an empty password asks for one before asking for length", async () => {
  const errors = await errorsOf(patientSignupSchema, { firstname: "A", lastname: "B", phonenumber: "0300123456", email: "a@b.co", password: "" });
  expect(errors).toEqual({ password: "Choose a password" });
});

describe("symptomSchema", () => {
  test("needs a real description and a sensible age", async () => {
    const { symptomSchema } = await import("../forms");
    expect(await errorsOf(symptomSchema, { description: "ow", age: "200", duration: "" })).toEqual({
      description: "Describe your symptoms in a sentence or two",
      age: "Enter an age from 0 to 120",
    });
    expect(await errorsOf(symptomSchema, { description: "x".repeat(1501), age: "", duration: "" })).toEqual({
      description: "Keep it under 1500 characters",
    });
    expect(await errorsOf(symptomSchema, { description: "A dry cough for a week", age: "", duration: "week-plus" })).toEqual({});
    expect(await errorsOf(symptomSchema, { description: "A dry cough for a week", age: "4.5", duration: "" })).toEqual({
      age: "Enter an age from 0 to 120",
    });
  });
});
