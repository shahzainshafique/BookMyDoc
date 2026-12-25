// @ts-check
const { test, expect } = require("@playwright/test");

const signInAsDemoDoctor = async (page) => {
  await page.goto("/logindoc");
  await page.getByTestId("demo-doctor").click();
  await page.waitForURL("**/docdash");
};

const openFromSidebar = async (page, name, path) => {
  await page.getByRole("navigation", { name: "Doctor" }).getByRole("link", { name }).click();
  await page.waitForURL(`**${path}`);
};

test("the dashboard lists today's patients", async ({ page }) => {
  await signInAsDemoDoctor(page);
  await expect(page.getByTestId("stat-today")).toHaveText("4");
  await expect(page.getByTestId("today-list").locator("li")).toHaveCount(4);
});

test("a doctor cancels a visit from the week calendar", async ({ page }) => {
  await signInAsDemoDoctor(page);
  await openFromSidebar(page, "Calendar", "/doctor/calendar");

  const booked = page.locator('[data-testid="calendar-event"][data-kind="booked"]');
  await expect(booked.first()).toBeVisible();
  const before = await booked.count();
  const name = (await booked.first().locator("span span").first().textContent()).trim();

  await booked.first().click();
  const details = page.getByRole("dialog", { name });
  await details.getByRole("button", { name: "Cancel appointment" }).click();
  await page.getByRole("dialog", { name: "Cancel this appointment?" }).getByRole("button", { name: "Yes, cancel it" }).click();
  await expect(page.getByText("Appointment cancelled.")).toBeVisible();

  await expect(booked).toHaveCount(before - 1);
  await expect(page.locator('[data-testid="calendar-event"][data-kind="cancelled"]').filter({ hasText: name })).toHaveCount(1);
  // The status is in the event's name, not only its colour.
  await expect(page.getByRole("button", { name: new RegExp(`^${name}, \\d{2}:\\d{2}, Cancelled$`) })).toHaveCount(1);
});

test("the calendar moves between weeks", async ({ page }) => {
  await signInAsDemoDoctor(page);
  await openFromSidebar(page, "Calendar", "/doctor/calendar");
  const label = page.getByTestId("week-label");
  const thisWeek = await label.textContent();
  await page.getByRole("button", { name: "Next week" }).click();
  await expect(label).not.toHaveText(thisWeek || "");
  await page.getByRole("button", { name: "This week" }).click();
  await expect(label).toHaveText(thisWeek || "");
});

test("statistics show the doctor's totals and charts", async ({ page }) => {
  await signInAsDemoDoctor(page);
  await openFromSidebar(page, "Statistics", "/doctor/statistics");
  await expect(page.getByTestId("total-patients")).not.toHaveText("…");
  await expect(page.getByRole("list", { name: "Visits per week, last 8 weeks" }).getByRole("listitem")).toHaveCount(8);
  await expect(page.getByRole("list", { name: "Visits by weekday" }).getByRole("listitem")).toHaveCount(7);
});
