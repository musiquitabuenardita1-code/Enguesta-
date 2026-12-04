// --- CONFIGURACIÓN Y BANCO DE PREGUNTAS (4 dimensiones x 5 ítems = 20) ---
const ADMINS = [
  { user: "Danner (Admin)", pin: "1234" },
  { user: "Evaluador", pin: "2026" }
];

const STORAGE_KEY = "escala_dependencia_ia_v1";

const DIMENSIONES = [
  {
    id: "d1",
    nombre: "1. Dependencia Cognitiva y Resolución de Problemas",
    items: [
      "Recurro inmediatamente a la IA antes de intentar resolver un problema por mí mismo.",
      "Siento inseguridad al entregar un trabajo o tarea si no lo he revisado previamente con IA.",
      "Me cuesta redactar textos o correos desde cero sin pedirle un borrador a la IA.",
      "Considero que mi capacidad para analizar información ha disminuido desde que uso IA.",
      "Cuando la IA no está disponible, me bloquea continuar con mis actividades habituales."
    ]
  },
  {
    id: "d2",
    nombre: "2. Frecuencia y Compulsión de Uso",
    items: [
      "Utilizo herramientas de IA varias veces al día incluso para consultas triviales.",
      "Paso más tiempo interactuando con la IA del que había planeado inicialmente.",
      "Mantengo una pestaña o aplicación de IA abierta de forma permanente mientras estudio o trabajo.",
      "He intentado reducir el tiempo que dedico a usar IA sin lograrlo por mucho tiempo.",
      "Siento la necesidad de consultar la opinión de la IA antes de tomar decisiones cotidianas."
    ]
  },
  {
    id: "d3",
    nombre: "3. Malestar por Abstinencia o Falta de Acceso",
    items: [
      "Siento frustración o ansiedad si pierdo conexión a internet y no puedo acceder a la IA.",
      "Me irrito cuando una plataforma de IA está caída o alcanza su límite de mensajes.",
      "Siento que pierdo productividad drásticamente si debo trabajar un día sin asistencia de IA.",
      "Me preocupa quedarme atrás frente a otros si dejo de usar herramientas de IA.",
      "Experimento una sensación de vacío o desorientación al enfrentar tareas complejas sin IA."
    ]
  },
  {
    id: "d4",
    nombre: "4. Impacto Académico, Laboral y Social",
    items: [
      "He entregado trabajos generados casi en su totalidad por IA sin comprenderlos a fondo.",
      "Prefiero pedirle explicaciones o consejos a la IA antes que preguntar a un compañero o docente.",
      "He descuidado el desarrollo de habilidades propias por delegarlas sistemáticamente en la IA.",
      "Algunas personas cercanas me han comentado que dependo demasiado de la IA.",
      "Siento que mis logros recientes se deben más a la IA que a mi propio esfuerzo."
    ]
  }
];

// --- ESTADO ---
let currentAdmin = null;
let currentTab = "resumen";
let ultimoResultado = null;

// --- INICIALIZACIÓN ---
document.addEventListener("DOMContentLoaded", () => {
  renderFormulario();
  initAdminSelect();
  bindEvents();
  actualizarProgreso();
});

function renderFormulario() {
  const formEl = document.getElementById("form");
  let qNum = 1;
  formEl.innerHTML = DIMENSIONES.map(dim => `
    <section class="card dim-card">
      <h3>${dim.nombre}</h3>
      ${dim.items.map((texto, idx) => {
        const qId = `${dim.id}_${idx}`;
        const num = qNum++;
        return `
          <div class="q-item" id="wrap_${qId}">
            <div class="q-text"><b>${num}.</b> ${texto}</div>
            <div class="likert">
              ${[1, 2, 3, 4, 5].map(val => `
                <label>
                  <input type="radio" name="${qId}" value="${val}">
                  <span>${val}</span>
                </label>
              `).join("")}
            </div>
          </div>
        `;
      }).join("")}
    </section>
  `).join("");
}

function bindEvents() {
  document.getElementById("form").addEventListener("change", actualizarProgreso);
  document.getElementById("bRes").addEventListener("click", procesarResultados);

  // Admin modal
  document.getElementById("bAut").addEventListener("click", () => {
    document.getElementById("mod").classList.add("open");
  });
  document.getElementById("bCerrar").addEventListener("click", () => {
    document.getElementById("mod").classList.remove("open");
  });
  document.getElementById("bEntrar").addEventListener("click", loginAdmin);
  document.getElementById("bSalir").addEventListener("click", logoutAdmin);
  document.getElementById("bRefrescar").addEventListener("click", renderAdminTab);
  document.getElementById("bExpJson").addEventListener("click", exportarJSON);
  document.getElementById("bExpCsv").addEventListener("click", exportarCSV);
  document.getElementById("bImp").addEventListener("click", () => document.getElementById("fileImp").click());
  document.getElementById("fileImp").addEventListener("change", importarJSON);

  document.querySelectorAll(".tabs button").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tabs button").forEach(b => b.classList.remove("on"));
      btn.classList.add("on");
      currentTab = btn.dataset.tab;
      renderAdminTab();
    });
  });
}

function actualizarProgreso() {
  const total = 20;
  const respondidas = document.querySelectorAll("#form input[type='radio']:checked").length;
  document.getElementById("pt").textContent = `${respondidas} de ${total} respondidas`;
  document.getElementById("pb").style.width = `${(respondidas / total) * 100}%`;
}

// --- CÁLCULO Y RESULTADOS ---
function procesarResultados() {
  const errEl = document.getElementById("err");
  errEl.textContent = "";

  const nombre = document.getElementById("nom").value.trim();
  const edad = parseInt(document.getElementById("edad").value, 10);

  if (!nombre) {
    errEl.textContent = "Por favor, ingresa tu nombre completo.";
    document.getElementById("nom").focus();
    return;
  }
  if (isNaN(edad) || edad < 10 || edad > 99) {
    errEl.textContent = "Por favor, ingresa una edad válida (entre 10 y 99 años).";
    document.getElementById("edad").focus();
    return;
  }

  let faltantes = 0;
  let totalPuntaje = 0;
  const respuestasDetalle = {};
  const puntajesDim = [];

  DIMENSIONES.forEach(dim => {
    let sumaDim = 0;
    dim.items.forEach((_, idx) => {
      const qId = `${dim.id}_${idx}`;
      const wrap = document.getElementById(`wrap_${qId}`);
      const checked = document.querySelector(`input[name="${qId}"]:checked`);
      if (!checked) {
        wrap.classList.add("missing");
        faltantes++;
      } else {
        wrap.classList.remove("missing");
        const val = parseInt(checked.value, 10);
        sumaDim += val;
        totalPuntaje += val;
        respuestasDetalle[qId] = val;
      }
    });
    puntajesDim.push({ id: dim.id, nombre: dim.nombre, puntaje: sumaDim, max: 25 });
  });

  if (faltantes > 0) {
    errEl.textContent = `Faltan ${faltantes} pregunta(s) por responder (marcadas en rojo).`;
    document.querySelector(".missing").scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }

  // Interpretación (Rango: 20 a 100)
  let nivel = "", claseBadge = "", descripcion = "";
  if (totalPuntaje <= 45) {
    nivel = "Dependencia Baja (Uso Instrumental Saludable)";
    claseBadge = "b-low";
    descripcion = "Utilizas la inteligencia artificial como una herramienta de apoyo puntual manteniendo tu autonomía cognitiva y criterio propio.";
  } else if (totalPuntaje <= 72) {
    nivel = "Dependencia Moderada (Riesgo de Habitualidad)";
    claseBadge = "b-mod";
    descripcion = "Presentas un uso frecuente que en ocasiones sustituye el esfuerzo propio. Conviene establecer límites y alternar con resolución autónoma.";
  } else {
    nivel = "Dependencia Alta (Uso Intenso / Sobredependencia)";
    claseBadge = "b-high";
    descripcion = "Muestras una alta necesidad de asistencia por IA para tareas cotidianas y malestar ante su ausencia. Se sugiere reducir gradualmente su uso.";
  }

  ultimoResultado = {
    id: Date.now(),
    fecha: new Date().toLocaleString("es-BO"),
    nombre,
    edad,
    total: totalPuntaje,
    nivel,
    dimensiones: puntajesDim,
    respuestas: respuestasDetalle
  };

  guardarRegistro(ultimoResultado);
  mostrarTarjetaResultados(ultimoResultado, claseBadge, descripcion);
}

function mostrarTarjetaResultados(r, claseBadge, descripcion) {
  const resEl = document.getElementById("res");
  resEl.classList.remove("hid");
  resEl.innerHTML = `
    <h2>Resultados de ${escapeHtml(r.nombre)}</h2>
    <p class="mu">Edad: ${r.edad} años · Fecha: ${r.fecha}</p>
    <div style="font-size:1.5rem; font-weight:800;">Puntaje Global: ${r.total} / 100</div>
    <span class="badge ${claseBadge}">${r.nivel}</span>
    <p style="margin-bottom:16px;">${descripcion}</p>
    <h3>Desglose por dimensiones</h3>
    ${r.dimensiones.map(d => `
      <div class="dim-res">
        <div class="dim-res-head"><span>${d.nombre}</span><span>${d.puntaje} / ${d.max}</span></div>
        <div class="dim-bar"><div style="width:${(d.puntaje / d.max) * 100}%"></div></div>
      </div>
    `).join("")}
    <div style="margin-top:18px; display:flex; gap:10px; flex-wrap:wrap;">
      <button onclick="descargarPDF()">Descargar Constancia PDF</button>
      <button class="s" onclick="reiniciarEncuesta()">Nueva encuesta</button>
    </div>
  `;
  resEl.scrollIntoView({ behavior: "smooth" });
}

function reiniciarEncuesta() {
  document.getElementById("nom").value = "";
  document.getElementById("edad").value = "";
  document.querySelectorAll("#form input[type='radio']").forEach(r => r.checked = false);
  document.getElementById("res").classList.add("hid");
  actualizarProgreso();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// --- GENERACIÓN DE PDF (jsPDF) ---
function descargarPDF() {
  if (!ultimoResultado || !window.jspdf) return;
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  const r = ultimoResultado;

  doc.setFontSize(16);
  doc.text("Escala de Dependencia de la IA - Reporte", 14, 20);
  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(`Fecha: ${r.fecha}`, 14, 27);

  doc.setTextColor(20);
  doc.setFontSize(12);
  doc.text(`Participante: ${r.nombre} (${r.edad} años)`, 14, 38);
  doc.text(`Puntaje Total: ${r.total} / 100`, 14, 46);
  doc.text(`Nivel: ${r.nivel}`, 14, 54);

  doc.setFontSize(11);
  doc.text("Puntajes por Dimensión:", 14, 68);
  let y = 76;
  r.dimensiones.forEach(d => {
    doc.text(`• ${d.nombre}: ${d.puntaje} / ${d.max}`, 16, y);
    y += 8;
  });

  doc.setFontSize(9);
  doc.setTextColor(110);
  doc.text("Nota: Instrumento de uso orientativo y preliminar. No constituye diagnóstico clínico.", 14, y + 12);

  doc.save(`Resultado_IA_${r.nombre.replace(/\s+/g, "_")}.pdf`);
}

// --- ALMACENAMIENTO Y PANEL ADMIN ---
function getRegistros() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function guardarRegistro(reg) {
  const lista = getRegistros();
  lista.unshift(reg);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(lista));
}

function initAdminSelect() {
  const sel = document.getElementById("adm");
  sel.innerHTML = ADMINS.map((a, i) => `<option value="${i}">${a.user}</option>`).join("");
}

function loginAdmin() {
  const idx = document.getElementById("adm").value;
  const pin = document.getElementById("pin").value;
  const err = document.getElementById("pinErr");
  const admin = ADMINS[idx];

  if (admin && admin.pin === pin) {
    currentAdmin = admin.user;
    err.textContent = "";
    document.getElementById("pin").value = "";
    document.getElementById("login").classList.add("hid");
    document.getElementById("panel").classList.remove("hid");
    document.getElementById("who").textContent = `Sesión: ${currentAdmin}`;
    renderAdminTab();
  } else {
    err.textContent = "Contraseña incorrecta.";
  }
}

function logoutAdmin() {
  currentAdmin = null;
  document.getElementById("panel").classList.add("hid");
  document.getElementById("login").classList.remove("hid");
}

function renderAdminTab() {
  const body = document.getElementById("adminBody");
  const data = getRegistros();

  if (currentTab === "resumen") {
    if (!data.length) {
      body.innerHTML = `<p class="mu">Aún no hay respuestas registradas en este navegador.</p>`;
      return;
    }
    const prom = (data.reduce((acc, x) => acc + x.total, 0) / data.length).toFixed(1);
    const altas = data.filter(x => x.total > 72).length;
    body.innerHTML = `
      <div class="g2" style="margin-bottom:14px;">
        <div class="card"><b>Total evaluados:</b><div style="font-size:1.5rem;">${data.length}</div></div>
        <div class="card"><b>Promedio global:</b><div style="font-size:1.5rem;">${prom} / 100</div></div>
      </div>
      <p class="mu">Casos con dependencia alta (>72 pts): <b>${altas}</b></p>
    `;
  } else if (currentTab === "preguntas") {
    let n = 1;
    body.innerHTML = DIMENSIONES.map(d => `
      <div style="margin-bottom:14px;">
        <b>${d.nombre}</b>
        <ul style="padding-left:20px; margin-top:6px; font-size:0.88rem;">
          ${d.items.map(it => `<li><b>${n++}.</b> ${it}</li>`).join("")}
        </ul>
      </div>
    `).join("");
  } else if (currentTab === "historial") {
    if (!data.length) {
      body.innerHTML = `<p class="mu">No hay registros en el historial.</p>`;
      return;
    }
    body.innerHTML = `
      <div style="overflow-x:auto;">
        <table>
          <thead><tr><th>Fecha</th><th>Nombre</th><th>Edad</th><th>Total</th><th>Nivel</th><th>Acción</th></tr></thead>
          <tbody>
            ${data.map((r, i) => `
              <tr>
                <td>${r.fecha}</td>
                <td>${escapeHtml(r.nombre)}</td>
                <td>${r.edad}</td>
                <td><b>${r.total}</b></td>
                <td>${r.nivel.split(" (")[0]}</td>
                <td><button class="d" onclick="eliminarRegistro(${i})">Borrar</button></td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
  }
}

function eliminarRegistro(index) {
  const data = getRegistros();
  data.splice(index, 1);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  renderAdminTab();
}

function exportarJSON() {
  const blob = new Blob([JSON.stringify(getRegistros(), null, 2)], { type: "application/json" });
  descargarBlob(blob, "encuestas_dependencia_ia.json");
}

function exportarCSV() {
  const data = getRegistros();
  if (!data.length) return alert("No hay datos para exportar.");
  const headers = ["Fecha", "Nombre", "Edad", "Total", "Nivel", "D1", "D2", "D3", "D4"];
  const rows = data.map(r => [
    `"${r.fecha}"`,
    `"${r.nombre.replace(/"/g, '""')}"`,
    r.edad,
    r.total,
    `"${r.nivel}"`,
    ...r.dimensiones.map(d => d.puntaje)
  ]);
  const csv = [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
  descargarBlob(new Blob([csv], { type: "text/csv;charset=utf-8;" }), "encuestas_dependencia_ia.csv");
}

function importarJSON(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    try {
      const imported = JSON.parse(ev.target.result);
      if (Array.isArray(imported)) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(imported));
        renderAdminTab();
        alert("Historial importado correctamente.");
      }
    } catch {
      alert("Archivo JSON inválido.");
    }
  };
  reader.readAsText(file);
  e.target.value = "";
}

function descargarBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, m => ({ "&": "&", "<": "<", ">": ">", '"': """, "'": "'" }[m]));
}
