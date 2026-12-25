// @ts-check
const { test, expect } = require("@playwright/test");

// The next Monday-to-Friday day after today, as YYYY-MM-DD in local time.
// Dr. Okafor works weekdays in the demo data, so this never lands on a day off.
const nextWeekday = () => {
  const d = new Date();
  do d.setDate(d.getDate() + 1);
  while (d.getDay() === 0 || d.getDay() === 6);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const freeSlots = (page) => page.locator('button[data-testid^="slot-"]:not([disabled])');

const signInAsDemoPatient = async (page) => {
  await page.goto("/patient/login");
  await page.getByTestId("demo-patient").click();
  await page.waitForURL("**/patientdash");
};

// Through the sidebar, the way a visitor gets there.
const openMyAppointments = async (page) => {
  await page.getByRole("link", { name: "My Appointments" }).click();
  await page.waitForURL("**/patient/appointments");
};

const doctorCard = (page, lastname) =>
  page
    .locator("div")
    .filter({ hasText: lastname })
    .filter({ has: page.getByRole("button", { name: "Book Appointment" }) })
    .last();

test("a patient books, reschedules and cancels an appointment", async ({ page }) => {
  const day = nextWeekday();
  await signInAsDemoPatient(page);

  // Book the first free time with Dr. Okafor.
  await doctorCard(page, "Okafor").getByRole("button", { name: "Book Appointment" }).click();
  await page.getByTestId("slot-date").fill(day);
  await expect(freeSlots(page).first()).toBeVisible();
  const time = (await freeSlots(page).first().textContent()).trim();
  await freeSlots(page).first().click();
  await page.getByRole("button", { name: "Confirm Booking" }).click();
  await expect(page.getByText("Appointment booked!")).toBeVisible();

  // That time is now taken for anyone booking the same day.
  await doctorCard(page, "Okafor").getByRole("button", { name: "Book Appointment" }).click();
  await page.getByTestId("slot-date").fill(day);
  await expect(page.getByTestId(`slot-${time}`)).toBeDisabled();
  await page.keyboard.press("Escape");

  // It shows under Upcoming.
  await openMyAppointments(page);
  const upcoming = page.getByTestId("upcoming");
  const booked = upcoming.getByTestId("appointment").filter({ hasText: "Okafor" }).filter({ hasText: time });
  await expect(booked).toHaveCount(1);

  // Reschedule it: its own time stays pickable, then move it to another free time.
  await booked.getByRole("button", { name: "Reschedule" }).click();
  await expect(page.getByTestId(`slot-${time}`)).toBeEnabled();
  const other = freeSlots(page).filter({ hasNotText: time }).last();
  const newTime = (await other.textContent()).trim();
  await other.click();
  await page.getByRole("button", { name: "Confirm Reschedule" }).click();
  await expect(page.getByText("Appointment rescheduled!")).toBeVisible();
  const moved = upcoming.getByTestId("appointment").filter({ hasText: "Okafor" }).filter({ hasText: newTime });
  await expect(moved).toContainText("rescheduled");

  // Cancel it, after confirming, and it moves to Past with no buttons.
  await moved.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByText(/Cancel your appointment with Dr\. James Okafor/)).toBeVisible();
  await page.getByRole("button", { name: "Yes, cancel it" }).click();
  await expect(page.getByText("Appointment cancelled.")).toBeVisible();
  const cancelled = page.getByTestId("past").getByTestId("appointment").filter({ hasText: newTime }).filter({ hasText: "cancelled" });
  await expect(cancelled).toHaveCount(1);
  await expect(cancelled.getByRole("button")).toHaveCount(0);
  await expect(page.getByText(/fee/i)).toHaveCount(0);
});

test("past appointments show under Past with no buttons", async ({ page }) => {
  await signInAsDemoPatient(page);
  await openMyAppointments(page);
  const past = page.getByTestId("past").getByTestId("appointment");
  await expect(past.filter({ hasText: "completed" }).first()).toBeVisible();
  await expect(page.getByTestId("past").getByRole("button")).toHaveCount(0);
  for (const card of await page.getByTestId("upcoming").getByTestId("appointment").all()) {
    await expect(card.getByRole("button", { name: "Cancel" })).toBeVisible();
  }
});

test("booking a time someone else just took explains why", async ({ page, request }) => {
  const day = nextWeekday();
  await signInAsDemoPatient(page);
  await doctorCard(page, "Raman").getByRole("button", { name: "Book Appointment" }).click();
  await page.getByTestId("slot-date").fill(day);
  await expect(freeSlots(page).first()).toBeVisible();
  const time = (await freeSlots(page).first().textContent()).trim();
  await freeSlots(page).first().click();

  // Another patient takes that time while this one is still deciding.
  const API = "http://localhost:5055/api/patient";
  const rival = { firstname: "Rival", lastname: "Patient", phonenumber: "03001234567", email: `rival${Date.now()}@example.com`, password: "Secret123!" };
  expect((await request.post(`${API}/signup`, { data: rival })).ok()).toBeTruthy();
  const { token } = await (await request.post(`${API}/login`, { data: { email: rival.email, password: rival.password } })).json();
  const doctors = await (await request.get(`${API}/doctors?search=Raman`, { headers: { Authorization: token } })).json();
  const raman = doctors.find((d) => d.lastname === "Raman");
  const taken = await request.post(`${API}/book-appointment`, {
    headers: { Authorization: token },
    data: { doctorId: raman._id, appointmentDate: day, appointmentTime: time, appointmentLocation: "Clinic" },
  });
  expect(taken.status()).toBe(201);

  await page.getByRole("button", { name: "Confirm Booking" }).click();
  await expect(page.getByText("That time is already booked")).toBeVisible();
  await expect(page.getByTestId(`slot-${time}`)).toBeDisabled();
});

test("specialty chips narrow the list of doctors", async ({ page }) => {
  await signInAsDemoPatient(page);
  const doctors = page.getByRole("region", { name: "Doctors" }).getByRole("listitem");
  await expect(doctors.first()).toBeVisible();
  const all = await doctors.count();

  const chips = page.getByRole("group", { name: "Specialties" }).getByRole("button", { pressed: false });
  const specialty = (await chips.first().textContent()).trim();
  await chips.first().click();
  await expect(page.getByRole("button", { name: specialty, pressed: true })).toBeVisible();
  const narrowed = await doctors.count();
  expect(narrowed).toBeLessThan(all);
  for (const card of await doctors.all()) await expect(card).toContainText(specialty);

  await page.getByRole("button", { name: "All", exact: true }).click();
  await expect(doctors).toHaveCount(all);
});

test("the next visit shows at the top of Find a doctor", async ({ page }) => {
  await signInAsDemoPatient(page);
  const next = page.getByTestId("next-visit");
  await expect(next).toContainText(/Dr\. \w+ \w+/);
  await expect(next).toContainText(/at \d{2}:\d{2}/);
  await next.getByRole("link", { name: "See all visits" }).click();
  await page.waitForURL("**/patient/appointments");
});
