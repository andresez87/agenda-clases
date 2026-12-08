/**
 * Agenda de Clases y Deberes
 *
 * Web app ligada a esta hoja. En Propiedades del script define AGENDA_KEY
 * con la misma clave que pones en Ajustes de la app.
 *
 * POST JSON: { key, action: "push"|"pull", data? }
 * El navegador envía Content-Type text/plain para evitar el preflight.
 */

var HEADERS = {
  Materias: ["id", "nombre", "color", "ejemplo", "actualizado"],
  Clases: ["id", "materiaId", "dia", "inicio", "fin", "aula", "modalidad", "ejemplo", "actualizado"],
  Pendientes: [
    "id", "titulo", "materiaId", "tipo", "fecha", "hora", "pesoModo", "pesoPorcentaje",
    "pesoNivel", "esfuerzoModo", "esfuerzoBloque", "conQuien", "portafolio", "hecho",
    "notas", "ejemplo", "actualizado"
  ],
  Eventos: ["id", "tipo", "titulo", "inicio", "fin", "ejemplo", "actualizado"]
};

function doGet() {
  return respond_({ ok: true, service: "Agenda de Clases y Deberes" });
}

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents);
    var expected = PropertiesService.getScriptProperties().getProperty("AGENDA_KEY");
    if (!expected || body.key !== expected) {
      return respond_({ ok: false, error: "Clave incorrecta" });
    }
    if (body.action === "pull") return respond_({ ok: true, data: readSnapshot_() });
    if (body.action === "push") {
      if (!body.data) return respond_({ ok: false, error: "Faltan los datos" });
      writeSnapshot_(body.data);
      return respond_({ ok: true, revision: body.data.revision || new Date().toISOString() });
    }
    return respond_({ ok: false, error: "Acción no reconocida" });
  } catch (error) {
    return respond_({ ok: false, error: String(error && error.message ? error.message : error) });
  }
}

function respond_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function sheet_(name) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  return sh;
}

function writeTable_(name, rows) {
  var headers = HEADERS[name];
  var sh = sheet_(name);
  sh.clear();
  sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight("bold").setBackground("#2944C7").setFontColor("#ffffff");
  sh.setFrozenRows(1);
  if (rows.length) sh.getRange(2, 1, rows.length, headers.length).setValues(rows);
}

function readTable_(name) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sh || sh.getLastRow() < 2) return [];
  var values = sh.getDataRange().getValues();
  var headers = values[0].map(String);
  var rows = [];
  for (var i = 1; i < values.length; i++) {
    if (!values[i][0]) continue;
    var obj = {};
    for (var c = 0; c < headers.length; c++) obj[headers[c]] = values[i][c];
    rows.push(obj);
  }
  return rows;
}

function yes_(value) {
  return value === true || value === "sí" || value === "si" || value === "true" || value === "TRUE";
}

function flag_(value) {
  return value ? "sí" : "no";
}

function text_(value) {
  return value == null ? "" : String(value);
}

function readPairs_(name) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  var out = {};
  if (!sh || sh.getLastRow() < 1) return out;
  var values = sh.getDataRange().getValues();
  for (var i = 0; i < values.length; i++) {
    if (values[i][0]) out[String(values[i][0])] = values[i][1];
  }
  return out;
}

function writePairs_(name, pairs) {
  var sh = sheet_(name);
  sh.clear();
  var rows = Object.keys(pairs).map(function (key) { return [key, pairs[key]]; });
  if (rows.length) sh.getRange(1, 1, rows.length, 2).setValues(rows);
}

function writeSnapshot_(data) {
  writeTable_("Materias", (data.subjects || []).map(function (item) {
    return [text_(item.id), text_(item.name), text_(item.color), flag_(item.example), text_(item.updatedAt)];
  }));
  writeTable_("Clases", (data.classes || []).map(function (item) {
    return [text_(item.id), text_(item.subjectId), Number(item.day) || "", text_(item.start), text_(item.end), text_(item.room), text_(item.modality), flag_(item.example), text_(item.updatedAt)];
  }));
  writeTable_("Pendientes", (data.tasks || []).map(function (item) {
    return [
      text_(item.id), text_(item.title), text_(item.subjectId), text_(item.type), text_(item.dueDate), text_(item.dueTime),
      text_(item.weightMode), item.weightPercent === "" || item.weightPercent == null ? "" : Number(item.weightPercent),
      text_(item.weightLevel), text_(item.effortMode), text_(item.effortBucket), text_(item.withWhom),
      flag_(item.portfolio), flag_(item.done), text_(item.notes), flag_(item.example), text_(item.updatedAt)
    ];
  }));
  writeTable_("Eventos", (data.events || []).map(function (item) {
    return [text_(item.id), text_(item.type), text_(item.title), text_(item.startDate), text_(item.endDate), flag_(item.example), text_(item.updatedAt)];
  }));
  var settings = data.settings || {};
  writePairs_("Ajustes", {
    horasAlDia: settings.hoursPerDay == null ? 2 : settings.hoursPerDay,
    semestre: text_(settings.semesterName),
    inicio: text_(settings.semesterStart),
    fin: text_(settings.semesterEnd)
  });
  writePairs_("Meta", {
    revision: text_(data.revision || new Date().toISOString()),
    schemaVersion: data.schemaVersion || 1
  });
}

function readSnapshot_() {
  var subjects = readTable_("Materias");
  var classes = readTable_("Clases");
  var tasks = readTable_("Pendientes");
  var events = readTable_("Eventos");
  var settings = readPairs_("Ajustes");
  var meta = readPairs_("Meta");
  if (!subjects.length && !classes.length && !tasks.length && !events.length && !settings.semestre) {
    return { empty: true };
  }
  return {
    schemaVersion: Number(meta.schemaVersion) || 1,
    revision: text_(meta.revision),
    subjects: subjects.map(function (item) {
      return { id: text_(item.id), name: text_(item.nombre), color: text_(item.color), example: yes_(item.ejemplo), updatedAt: text_(item.actualizado) };
    }),
    classes: classes.map(function (item) {
      return {
        id: text_(item.id), subjectId: text_(item.materiaId), day: Number(item.dia), start: text_(item.inicio),
        end: text_(item.fin), room: text_(item.aula), modality: text_(item.modalidad) === "virtual" ? "virtual" : "presencial",
        example: yes_(item.ejemplo), updatedAt: text_(item.actualizado)
      };
    }),
    tasks: tasks.map(function (item) {
      return {
        id: text_(item.id), title: text_(item.titulo), subjectId: text_(item.materiaId), type: text_(item.tipo),
        dueDate: text_(item.fecha), dueTime: text_(item.hora), weightMode: text_(item.pesoModo) === "percent" ? "percent" : "level",
        weightPercent: item.pesoPorcentaje === "" ? "" : Number(item.pesoPorcentaje),
        weightLevel: text_(item.pesoNivel) || "medio", effortMode: text_(item.esfuerzoModo) === "bucket" ? "bucket" : "default",
        effortBucket: text_(item.esfuerzoBloque), withWhom: text_(item.conQuien), portfolio: yes_(item.portafolio),
        done: yes_(item.hecho), notes: text_(item.notas), example: yes_(item.ejemplo), updatedAt: text_(item.actualizado)
      };
    }),
    events: events.map(function (item) {
      return {
        id: text_(item.id), type: text_(item.tipo), title: text_(item.titulo), startDate: text_(item.inicio),
        endDate: text_(item.fin), example: yes_(item.ejemplo), updatedAt: text_(item.actualizado)
      };
    }),
    settings: {
      hoursPerDay: Number(settings.horasAlDia) || 2,
      semesterName: text_(settings.semestre),
      semesterStart: text_(settings.inicio),
      semesterEnd: text_(settings.fin)
    }
  };
}
