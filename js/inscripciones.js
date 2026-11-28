/* ==========================================================
   UTP ACADEMIA - js/inscripciones.js (Proyecto final)
   Capa de datos de las inscripciones (responsabilidad única):
   1) Persistencia en localStorage (cargar / guardar)
   2) Exportación de las inscripciones a un archivo CSV
   3) Resumen con gráfico de barras                -> tabla.html
   Se carga ANTES de script.js en registro.html y tabla.html:
   script.js maneja la interfaz y este archivo maneja los datos.
   ========================================================== */
"use strict";

const Inscripciones = (function () {
  // ---------- CONSTANTES ----------
  const CLAVE_ALMACEN = "utpAcademia.inscripciones";

  // Debe coincidir con los textos de los checkbox "Cursos de Interés" de registro.html
  const CURSOS_INTERES = [
    "Python Básico",
    "Desarrollo Web",
    "Diseño Gráfico",
    "Marketing Digital",
    "Inglés Empresarial",
    "Transformación Digital",
  ];

  // Campos de texto que tiene cada inscripción guardada
  const CAMPOS_TEXTO = [
    "id",
    "nombre",
    "tipoDocumento",
    "numeroDocumento",
    "documento",
    "codigo",
    "celular",
    "email",
    "genero",
    "pais",
    "opinion",
    "hora",
  ];

  // ---------- 1. PERSISTENCIA (localStorage) ----------
  function generarId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  /* Lo guardado en localStorage puede haber sido modificado o ser de otra versión,
     por eso nunca se confía en su forma: cada entrada se reconstruye campo por campo. */
  function normalizar(dato) {
    if (
      dato === null ||
      typeof dato !== "object" ||
      typeof dato.nombre !== "string"
    ) {
      return null;
    }

    const registro = {};
    for (let i = 0; i < CAMPOS_TEXTO.length; i++) {
      const campo = CAMPOS_TEXTO[i];
      registro[campo] = typeof dato[campo] === "string" ? dato[campo] : "";
    }

    registro.cursos = [];
    if (Array.isArray(dato.cursos)) {
      for (let j = 0; j < dato.cursos.length; j++) {
        if (typeof dato.cursos[j] === "string") {
          registro.cursos.push(dato.cursos[j]);
        }
      }
    }

    if (registro.id === "") {
      registro.id = generarId();
    }
    return registro;
  }

  function cargar() {
    try {
      const crudo = localStorage.getItem(CLAVE_ALMACEN);
      if (crudo === null) return [];

      const datos = JSON.parse(crudo);
      if (!Array.isArray(datos)) return [];

      const lista = [];
      for (let i = 0; i < datos.length; i++) {
        const registro = normalizar(datos[i]);
        if (registro !== null) {
          lista.push(registro);
        }
      }
      return lista;
    } catch (error) {
      // JSON dañado o localStorage bloqueado: la página sigue funcionando con la lista vacía
      console.warn("No se pudieron leer las inscripciones guardadas:", error);
      return [];
    }
  }

  function guardar(lista) {
    try {
      localStorage.setItem(CLAVE_ALMACEN, JSON.stringify(lista));
      return true;
    } catch (error) {
      console.warn("No se pudieron guardar las inscripciones:", error);
      return false;
    }
  }

  // ---------- 2. EXPORTACIÓN A CSV ----------
  function escaparCelda(valor) {
    let texto = String(valor);
    // Si empieza con = + - @ Excel la interpretaría como fórmula (CSV injection)
    if (/^[=+\-@\t\r]/.test(texto)) {
      texto = "'" + texto;
    }
    // Estándar CSV: todo entre comillas y las comillas internas se duplican
    return '"' + texto.replace(/"/g, '""') + '"';
  }

  function fechaHoy() {
    const ahora = new Date();
    const mes = String(ahora.getMonth() + 1).padStart(2, "0");
    const dia = String(ahora.getDate()).padStart(2, "0");
    return ahora.getFullYear() + "-" + mes + "-" + dia;
  }

  function exportarCsv(lista) {
    if (lista.length === 0) return false;

    const filas = [
      [
        "N.º",
        "Nombre",
        "Documento",
        "Código UTP",
        "Celular",
        "Correo",
        "Género",
        "País",
        "Cursos de interés",
        "Opinión",
        "Hora de registro",
      ],
    ];
    for (let i = 0; i < lista.length; i++) {
      const r = lista[i];
      filas.push([
        i + 1,
        r.nombre,
        r.documento,
        r.codigo,
        r.celular,
        r.email,
        r.genero,
        r.pais,
        r.cursos.join(" | "),
        r.opinion,
        r.hora,
      ]);
    }

    const contenido = filas
      .map(function (fila) {
        return fila.map(escaparCelda).join(",");
      })
      .join("\r\n");

    // El BOM (\uFEFF) hace que Excel abra el archivo en UTF-8 y respete tildes y la ñ
    const archivo = new Blob(["\uFEFF" + contenido], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(archivo);

    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = "inscripciones_utp_academia_" + fechaHoy() + ".csv";
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(function () {
      URL.revokeObjectURL(url); // libera la memoria del archivo temporal
    }, 1000);
    return true;
  }

  // ---------- 3. RESUMEN Y GRÁFICO DE BARRAS ----------
  // Devuelve [{ curso, total }] ordenado de mayor a menor número de inscripciones
  function contarPorCurso(lista) {
    // Map y no un objeto: una etiqueta como "__proto__" no puede alterar el prototipo
    const conteo = new Map();
    CURSOS_INTERES.forEach(function (curso) {
      conteo.set(curso, 0);
    });

    for (let i = 0; i < lista.length; i++) {
      for (let j = 0; j < lista[i].cursos.length; j++) {
        const curso = lista[i].cursos[j];
        conteo.set(curso, (conteo.get(curso) || 0) + 1);
      }
    }

    return Array.from(conteo, function (par) {
      return { curso: par[0], total: par[1] };
    }).sort(function (a, b) {
      return b.total - a.total;
    });
  }

  function crearFilaBarra(curso, total) {
    const fila = document.createElement("li");
    fila.className = "barra-fila";

    const etiqueta = document.createElement("span");
    etiqueta.className = "barra-etiqueta";
    etiqueta.textContent = curso;

    const pista = document.createElement("div");
    pista.className = "barra-pista";
    pista.setAttribute("aria-hidden", "true");
    const relleno = document.createElement("div");
    relleno.className = "barra-relleno";
    pista.appendChild(relleno);

    const valor = document.createElement("span");
    valor.className = "barra-valor";
    valor.textContent = total;

    fila.append(etiqueta, pista, valor);
    return { fila: fila, relleno: relleno };
  }

  function mostrarResumen() {
    const grafico = document.getElementById("graficoCursos");
    if (!grafico) return; // este bloque solo aplica a tabla.html

    const lista = cargar();
    const conteos = contarPorCurso(lista);
    const maximo = conteos[0].total; // la lista viene ordenada de mayor a menor

    document.getElementById("kpiTotal").textContent = lista.length;
    document.getElementById("kpiTop").textContent =
      maximo > 0 ? conteos[0].curso : "—";
    document.getElementById("resumenVacio").style.display =
      lista.length === 0 ? "block" : "none";

    grafico.innerHTML = "";
    const rellenos = [];
    for (let i = 0; i < conteos.length; i++) {
      const barra = crearFilaBarra(conteos[i].curso, conteos[i].total);
      grafico.appendChild(barra.fila);
      // El ancho es relativo al curso con más inscripciones
      const porcentaje =
        maximo === 0 ? 0 : Math.round((conteos[i].total / maximo) * 100);
      rellenos.push({ elemento: barra.relleno, porcentaje: porcentaje });
    }

    // Se fuerza un reflow para que la transición CSS parta de 0 % y las barras se animen
    void grafico.offsetWidth;
    rellenos.forEach(function (item) {
      item.elemento.style.width = item.porcentaje + "%";
    });
  }

  if (document.getElementById("graficoCursos")) {
    mostrarResumen();
    // "storage" se dispara cuando OTRA pestaña modifica las inscripciones
    window.addEventListener("storage", mostrarResumen);
    // Al volver con el botón "Atrás" el navegador puede restaurar la página sin recargarla
    window.addEventListener("pageshow", function (evento) {
      if (evento.persisted) mostrarResumen();
    });
  }

  // ---------- API PÚBLICA ----------
  return {
    generarId: generarId,
    cargar: cargar,
    guardar: guardar,
    exportarCsv: exportarCsv,
    contarPorCurso: contarPorCurso,
    mostrarResumen: mostrarResumen,
  };
})();
