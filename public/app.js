(function () {
  const STORAGE_KEY = "global_web_audit_pro_negocios_v2";

  const perfilSelect = document.getElementById("selectorPerfilAcceso");
  const subtituloPlataforma = document.getElementById("subtituloPlataforma");
  const badgeModoActual = document.getElementById("badgeModoActual");
  const bloqueSoloAgencia = document.getElementById("bloqueSoloAgencia");

  const tabDatos = document.getElementById("tabDatosNegocio");
  const tabCanales = document.getElementById("tabCanalesOperacion");
  const tabReporte = document.getElementById("tabReporte");
  const tabAgencia = document.getElementById("tabAgencia");

  const seccionDatos = document.getElementById("seccionDatosNegocio");
  const seccionCanales = document.getElementById("seccionCanalesOperacion");
  const seccionReporte = document.getElementById("seccionReporte");
  const seccionAgencia = document.getElementById("seccionAgencia");

  const btnIrCanales = document.getElementById("btnIrCanales");
  const btnVolverDatos = document.getElementById("btnVolverDatos");
  const form = document.getElementById("diagnosticoForm");
  const btnGenerar = document.getElementById("btnGenerarDiagnostico");
  const btnGenerarCanales = document.getElementById("btnGenerarDesdeCanales");
  const estadoEl = document.getElementById("estadoDiagnostico");

  const reporteSubtituloEl = document.getElementById("reporteSubtitulo");
  const reporteFuenteBadgeEl = document.getElementById("reporteFuenteBadge");
  const resumenEjecutivoEl = document.getElementById("resumenEjecutivoTexto");
  const listaAuditoriaWebEl = document.getElementById("listaAuditoriaWeb");
  const listaEnfoqueNegocioEl = document.getElementById("listaEnfoqueNegocio");
  const listaPlan90El = document.getElementById("listaPlan90Dias");

  const filtroTipoEl = document.getElementById("filtroTipoNegocio");
  const filtroBusquedaEl = document.getElementById("filtroBusqueda");
  const listaAgenciaEl = document.getElementById("listaRegistrosAgencia");

  let registros = cargarRegistros();

  function cargarRegistros() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_err) {
      return [];
    }
  }

  function guardarRegistros() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(registros));
    } catch (_err) {
      // Ignorar errores de almacenamiento
    }
  }

  function esAgencia() {
    return perfilSelect && perfilSelect.value === "agencia";
  }

  function aplicarPerfilAcceso() {
    const modoAgencia = esAgencia();
    if (subtituloPlataforma) {
      subtituloPlataforma.textContent = modoAgencia
        ? "Modo Agencia: gestión de clientes y herramientas de prospección"
        : "Modo Cliente: diagnóstico enfocado exclusivamente en tu propio negocio";
    }
    if (badgeModoActual) {
      badgeModoActual.textContent = modoAgencia ? "MODO AGENCIA" : "CUENTA CLIENTE";
    }
    if (bloqueSoloAgencia) {
      bloqueSoloAgencia.style.display = modoAgencia ? "block" : "none";
    }
    if (tabAgencia) {
      tabAgencia.style.display = modoAgencia ? "inline-block" : "none";
    }
    if (!modoAgencia && seccionAgencia && seccionAgencia.style.display !== "none") {
      activarPestana("datos");
    }
  }

  function activarPestana(nombre) {
    const mostrarDatos = nombre === "datos";
    const mostrarCanales = nombre === "canales";
    const mostrarReporte = nombre === "reporte";
    const mostrarAgencia = nombre === "agencia" && esAgencia();

    if (seccionDatos) seccionDatos.style.display = mostrarDatos ? "block" : "none";
    if (seccionCanales) seccionCanales.style.display = mostrarCanales ? "block" : "none";
    if (seccionReporte) seccionReporte.style.display = mostrarReporte ? "block" : "none";
    if (seccionAgencia) seccionAgencia.style.display = mostrarAgencia ? "block" : "none";

    if (tabDatos) tabDatos.classList.toggle("active", mostrarDatos);
    if (tabCanales) tabCanales.classList.toggle("active", mostrarCanales);
    if (tabReporte) tabReporte.classList.toggle("active", mostrarReporte);
    if (tabAgencia) tabAgencia.classList.toggle("active", mostrarAgencia);

    if (mostrarAgencia) {
      renderizarAgencia();
    }
  }

  if (perfilSelect) perfilSelect.addEventListener("change", aplicarPerfilAcceso);
  if (tabDatos) tabDatos.addEventListener("click", () => activarPestana("datos"));
  if (tabCanales) tabCanales.addEventListener("click", () => activarPestana("canales"));
  if (tabReporte) tabReporte.addEventListener("click", () => activarPestana("reporte"));
  if (tabAgencia) tabAgencia.addEventListener("click", () => activarPestana("agencia"));
  if (btnIrCanales) btnIrCanales.addEventListener("click", () => activarPestana("canales"));
  if (btnVolverDatos) btnVolverDatos.addEventListener("click", () => activarPestana("datos"));

  function getVal(id) {
    const el = document.getElementById(id);
    return el && typeof el.value === "string" ? el.value.trim() : "";
  }

  function setVal(id, val) {
    const el = document.getElementById(id);
    if (el && typeof val === "string") {
      el.value = val;
    }
  }

  function leerArchivo(file) {
    return new Promise((resolve) => {
      if (!file) {
        resolve(null);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        resolve({
          name: file.name,
          type: file.type,
          size: file.size,
          dataUrl: typeof reader.result === "string" ? reader.result : null
        });
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
  }

  function renderLista(ulEl, items) {
    if (!ulEl) return;
    const list = Array.isArray(items) && items.length > 0
      ? items
      : ["Sin puntos registrados para este apartado."];
    ulEl.innerHTML = list.map((txt) => `<li>${txt}</li>`).join("");
  }

  function renderizarReporte(registro) {
    const p = registro.payload || {};
    const r = registro.reporte || {};

    if (reporteSubtituloEl) {
      reporteSubtituloEl.textContent = `${p.nombreNegocio || p.urlSitioWeb || "Tu negocio"} · ${p.tipoNegocio || "Negocio"}`;
    }
    if (reporteFuenteBadgeEl) {
      reporteFuenteBadgeEl.textContent = r.fuenteAnalisis || "DIAGNÓSTICO PROPIO";
    }
    if (resumenEjecutivoEl) {
      resumenEjecutivoEl.textContent = r.resumenEjecutivo || "Diagnóstico completado.";
    }

    renderLista(listaAuditoriaWebEl, r.auditoriaWeb);
    renderLista(listaEnfoqueNegocioEl, r.enfoqueNegocio);
    renderLista(listaPlan90El, r.plan90Dias);

    activarPestana("reporte");
  }

  function cargarEnFormulario(registro) {
    const p = registro.payload || {};
    setVal("nombreNegocio", p.nombreNegocio || "");
    setVal("tipoNegocio", p.tipoNegocio || "Tienda / Retail");
    setVal("urlSitioWeb", p.urlSitioWeb || "");
    setVal("ubicacionActual", p.ubicacionActual || "");
    setVal("productoEstrella", p.productoEstrella || "");
    setVal("objetivoPrioritario", p.objetivoPrioritario || "");
    setVal("instagramUrl", p.instagramUrl || "");
    setVal("facebookUrl", p.facebookUrl || "");
    setVal("tiktokUrl", p.tiktokUrl || "");
    setVal("linkedinUrl", p.linkedinUrl || "");
    setVal("alcanceMercado", p.alcanceMercado || "");
    setVal("senalesAgencia", p.senalesAgencia || "");
    setVal("referenteAgencia", p.referenteAgencia || "");

    renderizarReporte(registro);
  }

  function renderizarAgencia() {
    if (!listaAgenciaEl || !esAgencia()) return;

    const tipoFiltro = filtroTipoEl ? filtroTipoEl.value : "";
    const textoFiltro = (filtroBusquedaEl && filtroBusquedaEl.value ? filtroBusquedaEl.value : "")
      .trim()
      .toLowerCase();

    const filtrados = registros.filter((item) => {
      const p = item.payload || {};
      const okTipo = !tipoFiltro || p.tipoNegocio === tipoFiltro;
      const texto = [p.nombreNegocio, p.urlSitioWeb, p.tipoNegocio, p.ubicacionActual]
        .join(" ")
        .toLowerCase();
      const okTexto = !textoFiltro || texto.includes(textoFiltro);
      return okTipo && okTexto;
    });

    if (filtrados.length === 0) {
      listaAgenciaEl.innerHTML =
        '<div class="client-item"><div><strong>No hay registros que coincidan</strong><span>Genera un diagnóstico para verlo aquí.</span></div></div>';
      return;
    }

    listaAgenciaEl.innerHTML = filtrados
      .map((item) => {
        const p = item.payload || {};
        return `
          <div class="client-item">
            <div>
              <strong>${p.nombreNegocio || p.urlSitioWeb || "Negocio sin nombre"} — ${p.tipoNegocio || ""}</strong>
              <span>${p.urlSitioWeb || "Sin URL"} · ${p.ubicacionActual || "Sin ubicación"}</span>
            </div>
            <div class="client-actions">
              <button type="button" class="btn-secondary" data-action="ver" data-id="${item.id}">Ver Diagnóstico</button>
              <button type="button" class="btn-secondary" data-action="borrar" data-id="${item.id}">Eliminar</button>
            </div>
          </div>
        `;
      })
      .join("");
  }

  if (listaAgenciaEl) {
    listaAgenciaEl.addEventListener("click", (event) => {
      const btn = event.target.closest("button[data-action]");
      if (!btn) return;
      const action = btn.getAttribute("data-action");
      const id = btn.getAttribute("data-id");
      const item = registros.find((r) => r.id === id);
      if (!item) return;

      if (action === "ver") {
        cargarEnFormulario(item);
      } else if (action === "borrar") {
        registros = registros.filter((r) => r.id !== id);
        guardarRegistros();
        renderizarAgencia();
      }
    });
  }

  if (filtroTipoEl) filtroTipoEl.addEventListener("change", renderizarAgencia);
  if (filtroBusquedaEl) filtroBusquedaEl.addEventListener("input", renderizarAgencia);

  function setCargando(cargando) {
    if (btnGenerar) btnGenerar.disabled = cargando;
    if (btnGenerarCanales) btnGenerarCanales.disabled = cargando;
  }

  if (form) {
    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      setCargando(true);

      if (estadoEl) {
        estadoEl.className = "status-msg";
        estadoEl.textContent = "Analizando tu negocio y sitio web...";
      }

      try {
        const fileInput = document.getElementById("capturaVisual");
        const archivo = fileInput && fileInput.files && fileInput.files[0] ? fileInput.files[0] : null;
        const captura = await leerArchivo(archivo);

        const modoAgencia = esAgencia();
        const payload = {
          perfilAcceso: modoAgencia ? "agencia" : "cliente",
          nombreNegocio: getVal("nombreNegocio"),
          tipoNegocio: getVal("tipoNegocio"),
          urlSitioWeb: getVal("urlSitioWeb"),
          ubicacionActual: getVal("ubicacionActual"),
          productoEstrella: getVal("productoEstrella"),
          objetivoPrioritario: getVal("objetivoPrioritario"),
          instagramUrl: getVal("instagramUrl"),
          facebookUrl: getVal("facebookUrl"),
          tiktokUrl: getVal("tiktokUrl"),
          linkedinUrl: getVal("linkedinUrl"),
          alcanceMercado: getVal("alcanceMercado"),
          captura,
          senalesAgencia: modoAgencia ? getVal("senalesAgencia") : "",
          referenteAgencia: modoAgencia ? getVal("referenteAgencia") : ""
        };

        const resp = await fetch("/api/diagnostico-negocio", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });

        const data = await resp.json();
        if (!resp.ok || !data.ok) {
          throw new Error(data.error || "No se pudo generar el diagnóstico.");
        }

        const nuevo = {
          id: `neg_${Date.now()}`,
          creadoEn: new Date().toISOString(),
          payload: {
            ...payload,
            captura: payload.captura
              ? { name: payload.captura.name, type: payload.captura.type, size: payload.captura.size }
              : null
          },
          reporte: data.reporte || {}
        };

        registros.unshift(nuevo);
        guardarRegistros();

        if (estadoEl) {
          estadoEl.className = "status-msg ok";
          estadoEl.textContent = "Diagnóstico listo.";
        }

        renderizarReporte(nuevo);
      } catch (err) {
        if (estadoEl) {
          estadoEl.className = "status-msg error";
          estadoEl.textContent = `Error: ${err && err.message ? err.message : "No se pudo completar."}`;
        }
      } finally {
        setCargando(false);
      }
    });
  }

  aplicarPerfilAcceso();
})();