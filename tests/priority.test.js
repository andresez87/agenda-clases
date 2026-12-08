import assert from "node:assert/strict";
import test from "node:test";
import { formatDayShort } from "../js/dates.js";
import { prioritize, taskWeight, TYPE_EFFORT_HOURS } from "../js/priority.js";

/** 10:00 en America/Guayaquil. */
const NOW = new Date("2026-12-08T15:00:00.000Z");

function close(actual, expected) {
  assert.ok(
    Math.abs(actual - expected) < 1e-6,
    `se esperaba ${expected}, llegó ${actual}`,
  );
}

test("vence hoy: suma 10, queda urgente y el motivo pide estudiar ahora", () => {
  const result = prioritize(
    {
      type: "deber",
      dueDate: "2026-12-08",
      dueTime: "23:59",
      weightMode: "level",
      weightLevel: "medio",
      effortMode: "default",
    },
    { now: NOW, hoursPerDay: 2 },
  );

  assert.equal(result.level, "urgente");
  assert.equal(result.levelLabel, "Empieza hoy");
  assert.equal(result.overdue, false);
  assert.equal(result.dueSoon, true);
  assert.equal(result.effortHours, 1.5);
  assert.equal(result.reason, "Vence hoy y necesitas 1,5 h: estudia ahora");
  close(result.score, 14.509394572);
  assert.ok(result.holgura < 1);
});

test("atrasado: puntaje 100 + peso y motivo de los días que pasaron", () => {
  const result = prioritize(
    {
      type: "deber",
      dueDate: "2026-12-06",
      dueTime: "09:00",
      weightMode: "level",
      weightLevel: "alto",
      effortMode: "default",
    },
    { now: NOW, hoursPerDay: 2 },
  );

  assert.equal(result.level, "atrasado");
  assert.equal(result.levelLabel, "Atrasado");
  assert.equal(result.overdue, true);
  assert.equal(result.dueSoon, false);
  assert.equal(result.reason, "Se pasó hace 2 días");
  assert.equal(result.score, 100 + 2.2);
});

test("se pasó el mismo día", () => {
  const result = prioritize(
    {
      type: "prueba",
      dueDate: "2026-12-08",
      dueTime: "08:00",
      weightMode: "level",
      weightLevel: "bajo",
    },
    { now: NOW, hoursPerDay: 2 },
  );
  assert.equal(result.level, "atrasado");
  assert.equal(result.reason, "Se pasó hoy");
  assert.equal(result.score, 101);
});

test("examen en 10 días: peso por porcentaje, nivel con margen y fecha cómoda", () => {
  const result = prioritize(
    {
      type: "examen",
      dueDate: "2026-12-18",
      dueTime: "23:59",
      weightMode: "percent",
      weightPercent: 30,
      effortMode: "default",
    },
    { now: NOW, hoursPerDay: 2 },
  );

  assert.equal(result.weight, 2.2);
  assert.equal(result.effortHours, 4);
  assert.equal(result.level, "tranquilo");
  assert.equal(result.levelLabel, "Con margen");
  assert.equal(result.calendarDays, 10);
  assert.equal(result.reason, "Vence en 10 días · empieza a más tardar el mar 15 dic");
  close(result.score, 0.2422203532);
  assert.equal(formatDayShort(result.comfortableStart), "mar 15 dic");
});

test("deber sin fecha: prioridad mínima y motivo explícito", () => {
  const result = prioritize(
    {
      type: "deber",
      dueDate: "",
      weightMode: "level",
      weightLevel: "alto",
      effortMode: "default",
    },
    { now: NOW, hoursPerDay: 2 },
  );

  assert.equal(result.score, 0);
  assert.equal(result.level, "tranquilo");
  assert.equal(result.levelLabel, "Con margen");
  assert.equal(result.reason, "Sin fecha de entrega");
  assert.equal(result.holgura, null);
  assert.equal(result.dueAt, null);
  assert.equal(result.comfortableStart, null);
  assert.equal(result.overdue, false);
  assert.equal(result.effortHours, 1.5);
});

test("proyecto de 6 h en 2 días: holgura negativa, empieza hoy", () => {
  const result = prioritize(
    {
      type: "proyecto",
      dueDate: "2026-12-10",
      dueTime: "23:59",
      weightMode: "level",
      weightLevel: "medio",
      effortMode: "default",
    },
    { now: NOW, hoursPerDay: 2 },
  );

  assert.equal(result.effortHours, 6);
  assert.equal(result.workDays, 3);
  assert.equal(result.level, "urgente");
  assert.equal(result.levelLabel, "Empieza hoy");
  assert.equal(result.calendarDays, 2);
  assert.equal(result.dueSoon, false);
  assert.equal(result.reason, "Vence en 2 días y necesitas 6 h: estudia hoy");
  assert.equal(result.score, 7.5);
  assert.ok(result.holgura < 1);
});

test('motivo "Vence mañana y necesitas 3 a 5 h: estudia hoy"', () => {
  const result = prioritize(
    {
      type: "deber",
      dueDate: "2026-12-09",
      dueTime: "18:00",
      weightMode: "level",
      weightLevel: "medio",
      effortMode: "bucket",
      effortBucket: "h3_5",
    },
    { now: NOW, hoursPerDay: 2 },
  );

  assert.equal(result.level, "urgente");
  assert.equal(result.effortPhrase, "3 a 5 h");
  assert.equal(result.reason, "Vence mañana y necesitas 3 a 5 h: estudia hoy");
});

test('motivo "Vence en 6 días · empieza a más tardar el jue 12 dic"', () => {
  const now = new Date("2024-12-08T15:00:00.000Z");
  const result = prioritize(
    {
      type: "prueba",
      dueDate: "2024-12-14",
      dueTime: "23:59",
      weightMode: "level",
      weightLevel: "medio",
      effortMode: "default",
    },
    { now, hoursPerDay: 2 },
  );

  assert.equal(result.level, "tranquilo");
  assert.equal(result.calendarDays, 6);
  assert.equal(formatDayShort(result.comfortableStart), "jue 12 dic");
  assert.equal(result.reason, "Vence en 6 días · empieza a más tardar el jue 12 dic");
});

test("el porcentaje de la nota tiene techo 2,6 y gana al nivel", () => {
  assert.equal(taskWeight({ weightMode: "percent", weightPercent: 0, weightLevel: "alto" }), 1);
  assert.equal(taskWeight({ weightMode: "percent", weightPercent: 25 }), 2);
  assert.equal(taskWeight({ weightMode: "percent", weightPercent: 40 }), 2.6);
  assert.equal(taskWeight({ weightMode: "percent", weightPercent: 100 }), 2.6);
  assert.equal(taskWeight({ weightMode: "level", weightLevel: "bajo" }), 1);
  assert.equal(taskWeight({ weightMode: "level", weightLevel: "medio" }), 1.5);
  assert.equal(taskWeight({ weightMode: "level", weightLevel: "alto" }), 2.2);
  assert.equal(taskWeight({}), 1.5);
});

test("esfuerzo por defecto según el tipo", () => {
  assert.deepEqual(TYPE_EFFORT_HOURS, {
    deber: 1.5,
    prueba: 2,
    examen: 4,
    proyecto: 6,
    exposicion: 3,
    lectura: 1,
  });
  for (const [type, hours] of Object.entries(TYPE_EFFORT_HOURS)) {
    const result = prioritize({ type, dueDate: "2026-12-20", effortMode: "default" }, { now: NOW, hoursPerDay: 2 });
    assert.equal(result.effortHours, hours, type);
  }
});

test("lo vencido no suma el extra de 10: el puntaje es solo 100 + peso", () => {
  const result = prioritize(
    {
      type: "examen",
      dueDate: "2026-12-07",
      dueTime: "23:59",
      weightMode: "percent",
      weightPercent: 50,
    },
    { now: NOW, hoursPerDay: 2 },
  );
  assert.equal(result.overdue, true);
  assert.equal(result.weight, 2.6);
  assert.equal(result.score, 102.6);
  assert.equal(result.reason, "Se pasó hace 1 día");
});
