import assert from "node:assert/strict";
import test from "node:test";
import { addCalendarDays, daysBetweenKeys, formatDayShort, formatLongDate } from "../js/dates.js";

test("formato corto y largo en Guayaquil", () => {
  const thursday = new Date("2024-12-12T17:00:00.000Z");
  assert.equal(formatDayShort(thursday), "jue 12 dic");
  const tuesday = new Date("2026-12-08T15:00:00.000Z");
  assert.equal(formatLongDate(tuesday), "martes 8 de diciembre");
});

test("sumar días de calendario cruza el año", () => {
  assert.equal(addCalendarDays("2026-12-30", 3), "2027-01-02");
  assert.equal(daysBetweenKeys("2026-12-08", "2026-12-18"), 10);
  assert.equal(daysBetweenKeys("2026-12-08", "2026-12-06"), -2);
});
