"use strict";

/* ============================================================
1. CONFIGURACIÓN EDITABLE
   ============================================================ */
const CONFIG = {
  keys: {
    records: "dep_ia_registros_v1",
    visits:  "dep_ia_visitas_v1",
    session: "dep_ia_sesion_v1"
  },
  /* 5 administradores: cambia nombres y contraseñas */
  admins: [
    { user: "Administrador 1", pass: "Danalesbiana" },
    { user: "Administrador 2", pass: "CAMBIAR-2" },
    { user: "Administrador 3", pass: "CAMBIAR-3" },
    { user: "Administrador 4", pass: "CAMBIAR-4" },
    { user: "Administrador 5", pass: "CAMBIAR-5" }
  ],
  likert: ["Totalmente en desacuerdo", "En desacuerdo", "Neutral", "De acuerdo", "Totalmente de acuerdo"]
};

/* Configuración de Firebase para el proyecto encuesta-5cfb1 */
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyAkLelGU08QeIGtjHXnNudDb958uqxYDvI",
  authDomain: "encuesta-5cfb1.firebaseapp.com",
  projectId: "encuesta-5cfb1",
  storageBucket: "encuesta-5cfb1.firebasestorage.app",
  messagingSenderId: "1095386083580",
  appId: "1:1095386083580:web:2dc09b73489c024acfe779"
};

/* Dimensiones e ítems (r:true = ítem inverso) */
const DIMS = [
  { n: "Dependencia cognitiva", items: [
    { t: "Antes de pensar por mi cuenta, consulto primero a una IA." },
    { t: "Me cuesta resolver problemas sin ayuda de una IA." },
    { t: "Uso la IA incluso para decisiones simples de mi día a día." },
    { t: "Siento que mi capacidad de razonar ha disminuido por usar IA." },
    { t: "Puedo resolver mis tareas sin recurrir a la IA.", r: true }]},
  { n: "Dependencia emocional", items: [
    { t: "Me siento ansioso/a cuando no puedo acceder a una IA." },
    { t: "Recurro a la IA para desahogarme o sentirme acompañado/a." },
    { t: "Prefiero conversar con una IA que con otras personas." },
    { t: "Me siento inseguro/a si no valido mis ideas con una IA." },
    { t: "Me siento tranquilo/a aunque pase días sin usar IA.", r: true }]},
  { n: "Uso compulsivo y falta de control", items: [
    { t: "Paso más tiempo usando IA del que había planeado." },
    { t: "He intentado reducir mi uso de IA sin lograrlo." },
    { t: "Reviso o abro herramientas de IA de forma automática." },
    { t: "Mi uso de IA ha afectado mis horas de estudio, sueño o descanso." },
    { t: "Controlo con facilidad el tiempo que dedico a la IA.", r: true }]},
  { n: "Delegación y confianza académica", items: [
    { t: "Dejo que la IA realice mis trabajos académicos casi por completo." },
    { t: "Acepto las respuestas de la IA sin verificarlas." },
    { t: "Me siento incapaz de redactar sin apoyo de la IA." },
    { t: "Confío más en la IA que en mis propios conocimientos." },
    { t: "Contrasto con otras fuentes lo que me responde la IA.", r: true }]}
];

/* Baremos: dimensión (5–25) y total (20–100) */
const BAREMO_DIM = [{ min: 5, max: 11, nv: "Bajo" }, { min: 12, max: 18, nv: "Medio" }, { min: 19, max: 25, nv: "Alto" }];
const BAREMO_TOT = [{ min: 20, max: 46, nv: "Bajo" }, { min: 47, max: 73, nv: "Medio" }, { min: 74, max: 100, nv: "Alto" }];

const INTERP = {
  Bajo:  "Uso de la IA predominantemente autónomo y equilibrado.",
  Medio: "Uso frecuente de la IA con signos moderados de apoyo excesivo en algunas áreas.",
  Alto:  "Patrón marcado de dependencia de la IA; conviene revisar hábitos de uso."
};
const ORIENT = {
  Bajo:  "Mantén el uso de la IA como herramienta complementaria, contrasta la información y sigue practicando tus propias habilidades de análisis y redacción.",
  Medio: "Procura intentar primero las tareas por tu cuenta y usar la IA después como apoyo; define horarios de uso y verifica siempre sus respuestas. Conversa con compañeros o docentes sobre tus hábitos.",
  Alto:  "Se recomienda reducir gradualmente el uso automático de la IA, fijar límites de tiempo, retomar actividades sin pantallas y fortalecer el contacto con personas de confianza. Si sientes malestar o interferencia en tu vida diaria, consulta con un profesional de la salud mental."
};

const TOTAL = DIMS.reduce((a, d) => a + d.items.length, 0);

/* ============================================================
2. UTILIDADES
   ============================================================ */
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&", "<": "<", ">": ">", '"': """ }[c]));
const byId = (a, b) => Number(String(a.id).split("-")[0]) - Number(String(b.id).split("-")[0]);
const newId = () => Date.now() + "-" + Math.random().toString(36).slice(2, 6);
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
const r1 = x => Math.round(x * 10) / 10;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function mergeById(...lists) {
  const m = new Map();
  lists.forEach(l => (l || []).forEach(x => m.set(String(x.id), x)));
  return [...m.values()];
}
function download(name, text, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ============================================================
3. ALMACENAMIENTO
   ============================================================ */
/* 3.1 Local (navegador) */
const Store = {
  read(key) { try { return JSON.parse(localStorage.getItem(key)) || []; } catch (e) { return []; } },
  write(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch (e) { return false; } },
  records() { return this.read(CONFIG.keys.records); },
  visits()  { return this.read(CONFIG.keys.visits); },
  setRecords(a) { return this.write(CONFIG.keys.records, a); },
  addRecord(r) { const a = this.records(); a.push(r); return this.setRecords(a); },

  /* Cuenta 1 ingreso por sesión del navegador */
  registerVisit() {
    try {
      if (sessionStorage.getItem(CONFIG.keys.session)) return;
      sessionStorage.setItem(CONFIG.keys.session, "1");
    } catch (e) {}
    const v = { id: newId(), fecha: new Date().toLocaleString("es-BO") };
    const a = this.visits(); a.push(v);
    this.write(CONFIG.keys.visits, a);
    Remote.push("v", v);
  }
};

/* 3.2 Remoto compartido (Firebase Firestore) */
const Remote = {
  db: null, uid: null, ready: Promise.resolve(),
  init() {
    try {
      if (!window.firebase || !FIREBASE_CONFIG.apiKey || FIREBASE_CONFIG.apiKey === "TU_API_KEY") return;
      if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
      this.db = firebase.firestore();
      this.uid = this._getSessionUid();
    } catch (e) {
      this.db = null;
    }
  },
  _getSessionUid() {
    const k = CONFIG.keys.session + "_uid";
    try {
      let id = localStorage.getItem(k);
      if (!id) {
        id = "u_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8);
        localStorage.setItem(k, id);
      }
      return id;
    } catch (e) {
      return "u_anon_" + Math.random().toString(36).slice(2, 8);
    }
  },
  _parse(doc) {
    const d = (doc && doc.data && doc.data()) || {};
    const p = s => { try { return JSON.parse(s) || []; } catch (e) { return []; } };
    return { r: p(d.l), v: p(d.v) };
  },
  async push(kind, item) {
    try {
      await this.ready; if (!this.db || !this.uid) return false;
      const ref = this.db.collection("registros").doc(String(this.uid));
      const cur = this._parse(await ref.get());
      (kind === "r" ? cur.r : cur.v).push(item);
      await ref.set({ l: JSON.stringify(cur.r), v: JSON.stringify(cur.v) }, { merge: true });
      return true;
    } catch (e) { return false; }
  },
  async all() {
    try {
      await this.ready; if (!this.db) return null;
      const s = await this.db.collection("registros").get();
      const out = { r: [], v: [] };
      s.docs.forEach(d => {
        const p = this._parse(d);
        p.r.forEach(x => { x._u = d.id; out.r.push(x); });
        p.v.forEach(x => out.v.push(x));
      });
      return out;
    } catch (e) { return null; }
  },
  async remove(list) {
    try {
      await this.ready; if (!this.db) return;
      const us = [...new Set(list.map(r => r._u).filter(Boolean))];
      for (const u of us) {
        const ref = this.db.collection("registros").doc(u);
        const ids = new Set(list.filter(r => r._u === u).map(r => String(r.id)));
        const cur = this._parse(await ref.get());
        await ref.set({
          l: JSON.stringify(cur.r.filter(r => !ids.has(String(r.id)))),
          v: JSON.stringify(cur.v)
        }, { merge: true });
      }
    } catch (e) {}
  }
};

/* ============================================================
4. PUNTUACIÓN
   ============================================================ */
const Scoring = {
  nivel(baremo, v) { return (baremo.find(x => v >= x.min && v <= x.max) || baremo[baremo.length - 1]).nv; },
  cdf(z) {
    const t = 1 / (1 + .2316419 * Math.abs(z)), d = .3989423 * Math.exp(-z * z / 2);
    const p = d * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    return z > 0 ? 1 - p : p;
  },
  pct(v, min, max) {
    const m = (min + max) / 2, sd = (max - min) / 6;
    return clamp(Math.round(this.cdf((v - m) / sd) * 100), 1, 99);
  },
  calcular(nombre, edad, resp) {
    const dims = DIMS.map((d, i) => {
      let s = 0;
      d.items.forEach((it, j) => { const v = resp[i][j]; s += it.r ? 6 - v : v; });
      const min = d.items.length, max = min * 5;
      return { n: d.n, p: s, min, max, nv: this.nivel(BAREMO_DIM, s), pc: this.pct(s, min, max) };
    });
    const total = dims.reduce((a, d) => a + d.p, 0);
    return {
      id: newId(), fecha: new Date().toLocaleString("es-BO"), nombre, edad, resp, dims, total,
      nivel: this.nivel(BAREMO_TOT, total), pc: this.pct(total, TOTAL, TOTAL * 5)
    };
  }
};

/* ============================================================
5. FORMULARIO (4 dimensiones con casillas)
   ============================================================ */
const Form = {
  build() {
    let k = 0;
    $("form").innerHTML = DIMS.map((d, i) =>
      `<section class="card"><div class="dim-h"><h2><span class="num">${i + 1}</span>${d.n}</h2><span class="dim-cnt" id="dc${i}">0/${d.items.length}</span></div>` +
      d.items.map((it, j) => {
        k++;
        return `<div class="it" id="q${i}_${j}"><p><b>${k}.</b> ${it.t}</p><div class="lk">` +
          CONFIG.likert.map((l, v) =>
            `<label><input type="radio" name="r${i}_${j}" value="${v + 1}"><span>${v + 1}</span><span>${l}</span></label>`
          ).join("") + `</div></div>`;
      }).join("") + `</section>`
    ).join("");

    $("form").addEventListener("change", e => {
      const it = e.target.closest(".it"); if (it) it.classList.remove("err");
      this.progress();
    });
    this.progress();
  },

  progress() {
    let n = 0;
    DIMS.forEach((d, i) => {
      const c = d.items.filter((_, j) => document.querySelector(`input[name="r${i}_${j}"]:checked`)).length;
      n += c;
      const el = $("dc" + i);
      el.textContent = c + "/" + d.items.length;
      el.classList.toggle("done", c === d.items.length);
    });
    $("pt").textContent = n + " de " + TOTAL + " respondidas";
    $("pb").style.width = (n / TOTAL * 100) + "%";
  },

  read() {
    return DIMS.map((d, i) => d.items.map((_, j) => {
      const c = document.querySelector(`input[name="r${i}_${j}"]:checked`);
      return c ? +c.value : 0;
    }));
  },

  reset() {
    document.querySelectorAll("#form input").forEach(i => i.checked = false);
    $("nom").value = ""; $("edad").value = ""; $("err").textContent = "";
    document.querySelectorAll(".err").forEach(x => x.classList.remove("err"));
    this.progress();
    window.scrollTo({ top: 0, behavior: "smooth" });
  },

  async submit() {
    const nombre = $("nom").value.trim(), edad = +$("edad").value, resp = this.read();
    let e = "";
    document.querySelectorAll(".it").forEach(x => x.classList.remove("err"));
    if (nombre.length < 3) e = "Ingresa tu nombre completo.";
    else if (!edad || edad < 10 || edad > 99) e = "Ingresa una edad válida.";
    else {
      let first = null;
      resp.forEach((r, i) => r.forEach((v, j) => {
        if (!v) { const el = $(`q${i}_${j}`); el.classList.add("err"); first = first || el; }
      }));
      if (first) { e = "Faltan ítems por responder (marcados en rojo)."; first.scrollIntoView({ behavior: "smooth", block: "center" }); }
    }
    $("err").textContent = e; if (e) return;

    const btn = $("bRes");
    btn.disabled = true;
    btn.textContent = "Guardando resultados...";

    const r = Scoring.calcular(nombre, edad, resp);
    if (!Store.addRecord(r)) $("err").textContent = "Aviso: no se pudo guardar en este navegador, pero verás tu resultado.";
    await Remote.push("r", r);

    btn.disabled = false;
    btn.textContent = "Ver resultados";
    Results.show(r, false);
  }
};

/* ============================================================
6. RESULTADOS Y PDF
   ============================================================ */
const Results = {
  show(r, admin) {
    const R = $("res"); R.classList.remove("hid");
    R.innerHTML = `<h2>Resultados</h2><p class="mu">${esc(r.nombre)} · ${r.edad} años · ${esc(r.fecha)}</p>
    <div class="big">${r.total} <span class="mu" style="font-size:1rem">/ ${TOTAL * 5}</span></div>
    <p><span class="nv ${r.nivel}">Nivel ${r.nivel}</span> · Percentil provisional ${r.pc}</p>
    <p><b>Interpretación:</b> ${INTERP[r.nivel]}</p>
    <p><b>Orientación psicoeducativa:</b> ${ORIENT[r.nivel]}</p>
    <div class="tw"><table><tr><th>Dimensión</th><th>Puntaje</th><th>Nivel</th><th>Percentil</th></tr>
      ${r.dims.map(d => `<tr><td>${d.n}</td><td>${d.p} / ${d.max}</td><td><span class="nv ${d.nv}">${d.nv}</span></td><td>${d.pc}</td></tr>`).join("")}
    </table></div>
    <h2 style="margin-top:16px">Puntaje por dimensión</h2>
    ${r.dims.map(d => `<div class="bw"><b>${d.n}</b><div class="t"><i style="width:${(d.p - d.min) / (d.max - d.min) * 100}%"></i></div><span>${d.p}</span></div>`).join("")}
    <div class="aviso">Resultado orientativo y preliminar; no es un diagnóstico.</div>
    <div class="row"><button id="bPdf">Descargar reporte PDF</button><button class="s" id="bReiniciar">${admin ? "Cerrar resultado" : "Reiniciar"}</button></div>`;

    $("bPdf").onclick = () => Pdf.make(r);
    $("bReiniciar").onclick = () => {
      R.classList.add("hid"); R.innerHTML = "";
      if (!admin) Form.reset(); else window.scrollTo({ top: 0, behavior: "smooth" });
    };
    R.scrollIntoView({ behavior: "smooth" });
  }
};

const Pdf = {
  make(r) {
    const J = window.jspdf && window.jspdf.jsPDF;
    if (!J) {
      alert("No se pudo cargar jsPDF (sin conexión). Se abrirá la impresión: elige “Guardar como PDF”.");
      if ($("res").classList.contains("hid")) Results.show(r, true);
      window.print(); return;
    }
    const d = new J({ unit: "mm", format: "a4" }); let y = 18; const L = 15, W = 180;
    const ln = (t, sz = 10, b = false, gap = 5) => {
      d.setFont("helvetica", b ? "bold" : "normal"); d.setFontSize(sz);
      d.splitTextToSize(String(t), W).forEach(s => { if (y > 280) { d.addPage(); y = 18; } d.text(s, L, y); y += gap; });
    };
    ln("Escala de Dependencia de la IA - Reporte", 16, true, 8);
    ln("Nombre: " + r.nombre + "    Edad: " + r.edad + "    Fecha: " + r.fecha, 10); y += 2;
    ln("Puntaje total: " + r.total + " / " + TOTAL * 5 + "    Nivel: " + r.nivel + "    Percentil provisional: " + r.pc, 12, true, 7);
    ln("Interpretacion: " + INTERP[r.nivel]); y += 1;
    ln("Orientacion psicoeducativa: " + ORIENT[r.nivel]); y += 3;
    ln("Puntajes por dimension", 12, true, 7);
    r.dims.forEach(x => ln("- " + x.n + ": " + x.p + "/" + x.max + " | Nivel " + x.nv + " | Percentil " + x.pc)); y += 3;
    ln("Detalle de respuestas (1-5; * = item inverso)", 12, true, 7);
    let n = 0;
    DIMS.forEach((dm, i) => {
      ln(dm.n, 10, true);
      dm.items.forEach((it, j) => { n++; ln(n + ". " + it.t + (it.r ? " *" : "") + "  ->  " + r.resp[i][j], 9, false, 4.5); });
      y += 2;
    });
    y += 2; ln("Uso orientativo y preliminar; no constituye un diagnostico.", 8);
    d.save("reporte_dependencia_ia_" + r.nombre.replace(/\s+/g, "_") + ".pdf");
  }
};

/* ============================================================
7. ESTADÍSTICAS (para administradores)
   ============================================================ */
const Stats = {
  compute(records, visits) {
    const n = records.length;
    const questions = []; let k = 0;
    DIMS.forEach((d, i) => d.items.forEach((it, j) => {
      k++;
      const counts = [0, 0, 0, 0, 0]; let sum = 0, c = 0;
      records.forEach(r => {
        const v = r.resp && r.resp[i] && r.resp[i][j];
        if (v >= 1 && v <= 5) { counts[v - 1]++; c++; sum += it.r ? 6 - v : v; }
      });
      questions.push({
        num: k, dim: d.n, t: it.t, r: !!it.r, n: c,
        mean: c ? sum / c : 0, counts, top: counts.indexOf(Math.max(...counts)) + 1
      });
    }));

    const optTotals = [0, 0, 0, 0, 0];
    questions.forEach(q => q.counts.forEach((c, x) => { optTotals[x] += c; }));

    const lv = { Bajo: 0, Medio: 0, Alto: 0 };
    records.forEach(r => { if (lv[r.nivel] !== undefined) lv[r.nivel]++; });

    const dims = DIMS.map((d, i) => ({
      n: d.n, min: d.items.length, max: d.items.length * 5,
      mean: avg(records.map(r => r.dims && r.dims[i] ? r.dims[i].p : null).filter(x => x !== null))
    }));

    const valid = questions.filter(q => q.n > 0);
    const byMean = valid.slice().sort((a, b) => b.mean - a.mean);
    const byN = questions.slice().sort((a, b) => b.n - a.n);

    return {
      n, visits: visits.length,
      rate: visits.length ? Math.min(100, Math.round(n / visits.length * 100)) : (n ? 100 : 0),
      avgAge: r1(avg(records.map(r => +r.edad || 0).filter(Boolean))),
      avgTotal: r1(avg(records.map(r => r.total))),
      questions, optTotals, lv, dims,
      maxQ: byMean[0] || null, minQ: byMean[byMean.length - 1] || null,
      mostN: byN[0], leastN: byN[byN.length - 1],
      allEqualN: byN.length > 0 && byN[0].n === byN[byN.length - 1].n
    };
  }
};

/* ============================================================
8. PANEL DE ADMINISTRADORES
   ============================================================ */
const Admin = {
  user: null, tab: "resumen", q: "",
  data: { records: [], visits: [], remote: false },

  init() {
    $("adm").innerHTML = CONFIG.admins.map(a => `<option>${esc(a.user)}</option>`).join("");
  },

  open() {
    $("mod").style.display = "flex";
    $("pin").value = ""; $("pinErr").textContent = "";
    if (!this.user) { $("login").classList.remove("hid"); $("panel").classList.add("hid"); $("pin").focus(); }
    else { this.refresh(); }
  },
  close() { $("mod").style.display = "none"; },
  logout() {
    this.user = null; $("adminBody").innerHTML = "";
    $("panel").classList.add("hid"); $("login").classList.remove("hid");
    $("pin").value = ""; this.close();
  },

  login() {
    const u = $("adm").value, p = $("pin").value;
    const a = CONFIG.admins.find(x => x.user === u && x.pass === p);
    if (!a) { $("pinErr").textContent = "Usuario o contraseña incorrectos."; return; }
    this.user = a.user; $("pin").value = ""; $("pinErr").textContent = "";
    $("login").classList.add("hid"); $("panel").classList.remove("hid");
    $("who").textContent = "Sesión: " + a.user;
    this.refresh();
  },

  async refresh() {
    $("adminBody").innerHTML = "<p class='mu'>Cargando historial desde Firebase…</p>";
    const rem = await Remote.all();
    this.data = {
      records: mergeById(Store.records(), rem ? rem.r : []).sort(byId),
      visits:  mergeById(Store.visits(),  rem ? rem.v : []),
      remote: rem !== null
    };
    this.render();
  },

  render() {
    const s = Stats.compute(this.data.records, this.data.visits);
    const note = this.data.remote
      ? "<div class='aviso'>Conectado a Firebase: viendo historial global de todos los participantes.</div>"
      : "<div class='aviso'>Firebase no conectado: revisa FIREBASE_CONFIG o las reglas de Firestore. Mostrando solo datos locales.</div>";
    let h;
    if (this.tab === "resumen") h = this.vResumen(s);
    else if (this.tab === "preguntas") h = this.vPreguntas(s);
    else h = this.vHistorial();
    $("adminBody").innerHTML = note + h;
  },

  /* ---- Vista: Resumen ---- */
  vResumen(s) {
    const kpi = (l, v) => `<div class="kpi"><b>${v}</b><span>${l}</span></div>`;
    const bar = (label, val, pctW, txt) =>
      `<div class="bw"><b>${label}</b><div class="t"><i style="width:${pctW}%"></i></div><span>${txt}</span></div>`;
    return `<div class="kpis">
      ${kpi("Ingresos a la página", s.visits)}
      ${kpi("Encuestas completadas", s.n)}
      ${kpi("Tasa de finalización", s.rate + "%")}
      ${kpi("Edad promedio", s.avgAge || "–")}
      ${kpi("Puntaje promedio", (s.n ? s.avgTotal : "–") + " / " + TOTAL * 5)}
    </div>
    <h3>Niveles de dependencia (total)</h3>
    ${["Bajo", "Medio", "Alto"].map(k =>
      bar(`<span class="nv ${k}">${k}</span>`, s.lv[k], s.n ? s.lv[k] / s.n * 100 : 0, s.lv[k] + (s.n ? " (" + Math.round(s.lv[k] / s.n * 100) + "%)" : ""))
    ).join("")}
    <h3>Puntaje promedio por dimensión</h3>
    ${s.dims.map(d => bar(d.n, d.mean, s.n ? clamp((d.mean - d.min) / (d.max - d.min) * 100, 0, 100) : 0, s.n ? r1(d.mean) + " / " + d.max : "–")).join("")}
    <h3>Opción de respuesta más usada (todas las preguntas)</h3>
    ${CONFIG.likert.map((l, x) => {
      const tot = s.optTotals.reduce((a, b) => a + b, 0);
      return bar((x + 1) + ". " + l, s.optTotals[x], tot ? s.optTotals[x] / tot * 100 : 0, s.optTotals[x]);
    }).join("")}`;
  },

  /* ---- Vista: Preguntas ---- */
  vPreguntas(s) {
    if (!s.n) return "<p>Aún no hay encuestas completadas.</p>";
    const hl = (t, q, x) => q ? `<div class="hl"><span class="mu">${t}</span><b>#${q.num} ${esc(q.t)}</b><em>${x}</em></div>` : "";
    const maxN = s.allEqualN ? null : s.mostN, minN = s.allEqualN ? null : s.leastN;
    const rows = s.questions.map(q => {
      const cls = s.maxQ && q.num === s.maxQ.num ? "max" : (s.minQ && q.num === s.minQ.num ? "min" : "");
      return `<tr class="${cls}"><td>${q.num}</td><td>${esc(q.dim)}</td><td>${esc(q.t)}${q.r ? " <span class='mu'>(inverso)</span>" : ""}</td><td>${q.n}</td><td>${q.n ? r1(q.mean) : "–"}</td><td>${q.n ? q.top + " · " + CONFIG.likert[q.top - 1] : "–"}</td></tr>`;
    }).join("");
    return `<div class="hls">
      ${hl("Mayor dependencia (promedio más alto)", s.maxQ, "Promedio " + (s.maxQ ? r1(s.maxQ.mean) : "") + " / 5")}
      ${hl("Menor dependencia (promedio más bajo)", s.minQ, "Promedio " + (s.minQ ? r1(s.minQ.mean) : "") + " / 5")}
      ${s.allEqualN
        ? `<div class="hl"><span class="mu">Pregunta más / menos respondida</span><b>Todas tienen las mismas respuestas</b><em>${s.mostN.n} respuestas c/u (ítems obligatorios)</em></div>`
        : hl("Pregunta más respondida", maxN, maxN ? maxN.n + " respuestas" : "") + hl("Pregunta menos respondida", minN, minN ? minN.n + " respuestas" : "")}
    </div>
    <div class="tw"><table><tr><th>#</th><th>Dimensión</th><th>Pregunta</th><th>Resp.</th><th>Prom. (1-5)</th><th>Más elegida</th></tr>${rows}</table></div>
    <p class="mu">El promedio ya invierte los ítems inversos: 5 = máxima dependencia. Rojo = promedio más alto, verde = más bajo.</p>`;
  },

  /* ---- Vista: Historial ---- */
  vHistorial() {
    return `<input type="text" id="q" placeholder="Buscar por nombre…" value="${esc(this.q)}" style="margin-bottom:10px">
      <div id="histTable">${this.tableHtml()}</div>`;
  },
  tableHtml() {
    const q = this.q.trim().toLowerCase();
    const a = this.data.records.filter(r => !q || String(r.nombre).toLowerCase().includes(q)).slice().reverse();
    if (!a.length) return "<p>No hay evaluaciones guardadas.</p>";
    return `<p class="mu">${a.length} evaluación(es).</p><div class="tw"><table>
      <tr><th>Fecha</th><th>Nombre</th><th>Edad</th><th>Total</th><th>Nivel</th><th></th></tr>
      ${a.map(r => `<tr><td>${esc(r.fecha)}</td><td>${esc(r.nombre)}</td><td>${r.edad}</td><td>${r.total}</td><td><span class="nv ${r.nivel}">${r.nivel}</span></td>
        <td style="white-space:nowrap"><button class="s" data-a="v" data-id="${r.id}">Ver</button> <button class="s" data-a="p" data-id="${r.id}">PDF</button> <button class="d" data-a="x" data-id="${r.id}">✕</button></td></tr>`).join("")}
    </table></div><div class="row"><button class="d" data-a="all">Eliminar todas las evaluaciones</button></div>`;
  },

  /* ---- Exportar / Importar ---- */
  toCSV() {
    const h = ["Fecha", "Nombre", "Edad", "Total", "Nivel"].concat(DIMS.map(d => d.n), Array.from({ length: TOTAL }, (_, i) => "P" + (i + 1)));
    const rows = this.data.records.map(r =>
      [r.fecha, r.nombre, r.edad, r.total, r.nivel].concat((r.dims || []).map(d => d.p), [].concat(...(r.resp || [])))
    );
    return "\uFEFF" + [h].concat(rows).map(row => row.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(",")).join("\r\n");
  },
  exportJson() {
    download("encuesta_ia_" + new Date().toISOString().slice(0, 10) + ".json",
      JSON.stringify({ records: this.data.records, visits: this.data.visits }, null, 1), "application/json");
  },
  exportCsv() {
    download("encuesta_ia_" + new Date().toISOString().slice(0, 10) + ".csv", this.toCSV(), "text/csv;charset=utf-8");
  },
  importJson(file) {
    const fr = new FileReader();
    fr.onload = () => {
      try {
        const j = JSON.parse(fr.result);
        Store.setRecords(mergeById(Store.records(), j.records).sort(byId));
        Store.write(CONFIG.keys.visits, mergeById(Store.visits(), j.visits));
        this.refresh();
      } catch (e) { alert("El archivo no es un JSON válido de esta encuesta."); }
    };
    fr.readAsText(file);
  },

  /* ---- Acciones de la tabla ---- */
  onAction(b) {
    const r = this.data.records.find(x => String(x.id) === String(b.dataset.id));
    const a = b.dataset.a;
    if (a === "v" && r) { this.close(); Results.show(r, true); }
    else if (a === "p" && r) Pdf.make(r);
    else if (a === "x" && r && confirm("¿Eliminar el registro de " + r.nombre + "?")) {
      Store.setRecords(Store.records().filter(x => String(x.id) !== String(r.id)));
      Remote.remove([r]).then(() => this.refresh());
    }
    else if (a === "all" && confirm("¿Eliminar TODAS las evaluaciones del historial?")) {
      const all = this.data.records.slice();
      Store.setRecords([]);
      Remote.remove(all).then(() => this.refresh());
    }
  }
};

/* ============================================================
9. ARRANQUE Y EVENTOS
   ============================================================ */
Remote.init();
Form.build();
Admin.init();
Store.registerVisit();

$("bRes").onclick = () => Form.submit();

$("bAut").onclick = () => Admin.open();
$("bCerrar").onclick = () => Admin.close();
$("bEntrar").onclick = () => Admin.login();
$("pin").onkeydown = e => { if (e.key === "Enter") Admin.login(); };
$("bSalir").onclick = () => Admin.logout();
$("bRefrescar").onclick = () => Admin.refresh();
$("bExpJson").onclick = () => Admin.exportJson();
$("bExpCsv").onclick = () => Admin.exportCsv();
$("bImp").onclick = () => $("fileImp").click();
$("fileImp").onchange = e => { if (e.target.files[0]) Admin.importJson(e.target.files[0]); e.target.value = ""; };

document.querySelector(".tabs").onclick = e => {
  const b = e.target.closest("button[data-tab]"); if (!b) return;
  document.querySelectorAll(".tabs button").forEach(x => x.classList.toggle("on", x === b));
  Admin.tab = b.dataset.tab; Admin.render();
};
$("adminBody").onclick = e => { const b = e.target.closest("button[data-a]"); if (b) Admin.onAction(b); };
$("adminBody").oninput = e => {
  if (e.target.id === "q") { Admin.q = e.target.value; $("histTable").innerHTML = Admin.tableHtml(); }
};
