import { calendarKey } from "./dates.js";

const DAY_NAMES = {
  lunes: 1,
  martes: 2,
  miercoles: 3,
  miércoles: 3,
  jueves: 4,
  viernes: 5,
  sabado: 6,
  sábado: 6,
  domingo: 7,
  lun: 1,
  mar: 2,
  mie: 3,
  mié: 3,
  jue: 4,
  vie: 5,
  sab: 6,
  sáb: 6,
  dom: 7,
};

const TASK_TYPES = {
  deber: "deber",
  tarea: "deber",
  prueba: "prueba",
  quiz: "prueba",
  examen: "examen",
  proyecto: "proyecto",
  exposicion: "exposicion",
  exposición: "exposicion",
  lectura: "lectura",
};

const EVENT_TYPES = ["inicio", "fin", "parciales", "finales", "feriado", "matricula", "matrícula", "otro"];

function prompt() {
  const today = calendarKey(new Date());
  return [
    "Lee esta imagen de un horario universitario o de un sílabo.",
    "Devuelve solo JSON con clases, pendientes y eventos que sí aparezcan.",
    "No inventes datos que no estén escritos.",
    `Hoy es ${today} en America/Guayaquil. Si falta el año, usa ${today.slice(0, 4)}.`,
    "Forma:",
    JSON.stringify({
      clases: [{ materia: "", dia: "lunes", inicio: "07:00", fin: "08:30", aula: "", modalidad: "presencial" }],
      pendientes: [{
        titulo: "",
        materia: "",
        tipo: "deber",
        fecha: "YYYY-MM-DD",
        hora: "",
        pesoPorcentaje: null,
        peso: "medio",
        esfuerzo: "",
        conQuien: "",
        portafolio: false,
        notas: "",
      }],
      eventos: [{ titulo: "", tipo: "parciales", inicio: "YYYY-MM-DD", fin: "YYYY-MM-DD" }],
    }),
    "tipo de pendiente: deber, prueba, examen, proyecto, exposicion, lectura.",
    "tipo de evento: inicio, fin, parciales, finales, feriado, matricula, otro.",
    "dia: lunes a domingo. modalidad: presencial o virtual.",
  ].join("\n");
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("No pude leer la imagen."));
    reader.onload = () => {
      const value = String(reader.result || "");
      const comma = value.indexOf(",");
      resolve(comma >= 0 ? value.slice(comma + 1) : value);
    };
    reader.readAsDataURL(file);
  });
}

function parseJson(text) {
  const trimmed = String(text || "").trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/\s*```$/, "");
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(trimmed.slice(start, end + 1));
    throw new Error("Gemini no devolvió un JSON legible.");
  }
}

function cleanDay(value) {
  if (typeof value === "number" && value >= 1 && value <= 7) return value;
  const text = String(value || "").trim().toLowerCase();
  if (DAY_NAMES[text]) return DAY_NAMES[text];
  const number = Number(text);
  if (number >= 1 && number <= 7) return number;
  return null;
}

function cleanClock(value) {
  const match = /^(\d{1,2}):(\d{2})/.exec(String(value || "").trim());
  if (!match) return "";
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return "";
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function cleanDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || "").trim());
  if (!match) return "";
  return `${match[1]}-${match[2]}-${match[3]}`;
}

function cleanType(value) {
  const text = String(value || "").trim().toLowerCase();
  return TASK_TYPES[text] || "deber";
}

function cleanEventType(value) {
  const text = String(value || "").trim().toLowerCase();
  if (text === "matrícula") return "matricula";
  if (text === "examenes finales" || text === "exámenes finales") return "finales";
  return EVENT_TYPES.includes(text) ? (text === "matrícula" ? "matricula" : text) : "otro";
}

function cleanEffort(value) {
  const text = String(value || "").toLowerCase();
  if (!text) return { effortMode: "default", effortBucket: "" };
  if (text.includes("6")) return { effortMode: "bucket", effortBucket: "h6" };
  if (text.includes("3") || text.includes("4") || text.includes("5")) return { effortMode: "bucket", effortBucket: "h3_5" };
  if (text.includes("menos") || text.includes("<")) return { effortMode: "bucket", effortBucket: "lt1" };
  if (text.includes("1") || text.includes("2")) return { effortMode: "bucket", effortBucket: "h1_2" };
  return { effortMode: "default", effortBucket: "" };
}

function asList(value) {
  return Array.isArray(value) ? value : [];
}

export function normalizeGemini(raw) {
  const classes = asList(raw?.clases || raw?.classes).map((item) => {
    const day = cleanDay(item.dia ?? item.day);
    const start = cleanClock(item.inicio ?? item.start);
    const end = cleanClock(item.fin ?? item.end);
    return {
      kind: "clase",
      materia: String(item.materia || item.subject || "").trim(),
      day,
      inicio: start,
      fin: end,
      aula: String(item.aula || item.room || "").trim(),
      modalidad: String(item.modalidad || "").toLowerCase().includes("virt") ? "virtual" : "presencial",
    };
  }).filter((item) => item.materia && item.day && item.inicio && item.fin && item.fin > item.inicio);

  const tasks = asList(raw?.pendientes || raw?.tasks).map((item) => {
    const effort = cleanEffort(item.esfuerzo || item.effort);
    const percent = Number(item.pesoPorcentaje ?? item.peso_porcentaje);
    const hasPercent = Number.isFinite(percent);
    return {
      kind: "pendiente",
      titulo: String(item.titulo || item.title || "").trim(),
      materia: String(item.materia || "").trim(),
      type: cleanType(item.tipo || item.type),
      dueDate: cleanDate(item.fecha || item.dueDate),
      dueTime: cleanClock(item.hora || item.dueTime),
      weightMode: hasPercent ? "percent" : "level",
      weightPercent: hasPercent ? Math.min(100, Math.max(0, percent)) : "",
      weightLevel: ["bajo", "medio", "alto"].includes(String(item.peso || "").toLowerCase()) ? String(item.peso).toLowerCase() : "medio",
      ...effort,
      withWhom: String(item.conQuien || item.con_quien || "").trim(),
      portfolio: Boolean(item.portafolio || item.portfolio),
      notes: String(item.notas || item.notes || "").trim(),
    };
  }).filter((item) => item.titulo);

  const events = asList(raw?.eventos || raw?.events).map((item) => {
    const startDate = cleanDate(item.inicio || item.start || item.fecha);
    const endDate = cleanDate(item.fin || item.end) || startDate;
    return {
      kind: "evento",
      titulo: String(item.titulo || item.title || "").trim(),
      type: cleanEventType(item.tipo || item.type),
      startDate,
      endDate: endDate && endDate < startDate ? startDate : endDate,
    };
  }).filter((item) => item.startDate);

  return { classes, tasks, events };
}

export async function readSchedulePhoto(apiKey, file) {
  if (!apiKey?.trim()) throw new Error("Agrega tu clave de Gemini en Ajustes.");
  if (!file) throw new Error("Elige una foto.");
  if (file.size > 4 * 1024 * 1024) throw new Error("La foto pesa más de 4 MB. Prueba con una más liviana.");
  const data = await fileToBase64(file);
  let response;
  try {
    response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey.trim(),
        },
        body: JSON.stringify({
          contents: [{
            role: "user",
            parts: [
              { text: prompt() },
              { inlineData: { mimeType: file.type || "image/jpeg", data } },
            ],
          }],
          generationConfig: { temperature: 0.2, responseMimeType: "application/json" },
        }),
      },
    );
  } catch {
    throw new Error("No hubo conexión con Gemini.");
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(payload?.error?.message || "Gemini no pudo leer la foto.");
  }
  const text = payload?.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("\n") || "";
  return normalizeGemini(parseJson(text));
}
