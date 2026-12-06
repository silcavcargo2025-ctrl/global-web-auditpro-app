(function () {
  const STORAGE_KEY = "global_web_audit_pro_clientes_v1";

  const tabCliente = document.getElementById("tabCliente");
  const tabAgencia = document.getElementById("tabAgencia");
  const vistaCliente = document.getElementById("vistaCliente");
  const vistaAgencia = document.getElementById("vistaAgencia");

  const form = document.getElementById("diagnosticoIntegralForm");
  const btnGenerar = document.getElementById("btnGenerarDiagnostico");
  const estadoEl = document.getElementById("estadoDiagnostico");

  const reporteSection = document.getElementById("reporteClienteSection");
  const reporteSubtituloEl = document.getElementById("reporteSubtitulo");
  const reporteFuenteBadgeEl = document.getElementById("reporteFuenteBadge");
  const resumenEjecutivoEl = document.getElementById("resumenEjecutivoTexto");
  const listaAuditoriaWebEl = document.getElementById("listaAuditoriaWeb");
  const listaRadarEl = document.getElementById("listaRadarOportunidades");
  const cajaComercioEl = document.getElementById("cajaComercioExterior");
  const listaComercioEl = document.getElementById("listaComercioExterior");
  const listaPlan90El = document.getElementById("listaPlan90Dias");

  const filtroTextoEl = document.getElementById("filtroAgenciaTexto");
  const filtroGiroEl = document.getElementById("filtroAgenciaGiro");
  const listaClientesAgenciaEl = document.getElementById("listaClientesAgencia");
  const detalleTecnicoCard = document.getElementById("detalleTecnicoAgenciaCard");
  const detalleTecnicoSubtituloEl = document.getElementById("detalleTecnicoSubtitulo");
  const salidaTecnicaAgenciaEl = document.getElementById("salidaTecnicaAgencia");
  const btnCerrarDetalleTecnico = document.getElementById("btnCerrarDetalleTecnico");

  let registrosClientes = cargarRegistros();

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
      localStorage.setItem(STORAGE_KEY, JSON.stringify(registrosClientes));
    } catch (_err) {
      // Ignorar errores de cuota de almacenamiento
    }
  }

  function cambiarVista(vista) {
    const esAgencia = vista === "agencia";
    if (vistaCliente) vistaCliente.style.display = esAgencia ? "none" : "block";
    if (vistaAgencia) vistaAgencia.style.display = esAgencia ? "block" : "none";
    if (tabCliente) tabCliente.classList.toggle("active", !esAgencia);
    if (tabAgencia) tabAgencia.classList.toggle("active", esAgencia);
    if (esAgencia) {
      renderizarListaAgencia();
    }
  }

  if (tabCliente) {
    tabCliente.addEventListener("click", () => cambiarVista("cliente"));
  }
  if (tabAgencia) {
    tabAgencia.addEventListener("click", () => cambiarVista("agencia"));
  }
  if (btnCerrarDetalleTecnico && detalleTecnicoCard) {
    btnCerrarDetalleTecnico.addEventListener("click", () => {
      detalleTecnicoCard.style.display = "none";
    });
  }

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

  function leerArchivoComoBase64(file) {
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
    const safeItems = Array.isArray(items) && items.length > 0
      ? items
      : ["Sin hallazgos adicionales registrados para este apartado."];
    ulEl.innerHTML = safeItems.map((item) => `<li>${item}</li>`).join("");
  }

  function renderizarReporteCliente(registro) {
    if (!reporteSection) return;
    const reporte = registro.reporte || {};
    const payload = registro.payload || {};

    reporteSection.style.display = "block";
    if (reporteSubtituloEl) {
      reporteSubtituloEl.textContent = `${payload.urlSitioWeb || "Sitio sin URL"} · ${payload.tipoCliente || "PyME"} · ${payload.giroSector || "General / Automático"}`;
    }
    if (reporteFuenteBadgeEl) {
      reporteFuenteBadgeEl.textContent = reporte.fuenteAnalisis || "GEMINI + WEB AUDIT";
    }
    if (resumenEjecutivoEl) {
      resumenEjecutivoEl.textContent = reporte.resumenEjecutivo || "Diagnóstico completado.";
    }

    renderLista(listaAuditoriaWebEl, reporte.auditoriaWeb);
    renderLista(listaRadarEl, reporte.radarOportunidades);

    const noAplicaImpoExpo = String(payload.moduloImpoExpo || "")
      .toLowerCase()
      .includes("no aplica");

    if (cajaComercioEl) {
      cajaComercioEl.style.display = noAplicaImpoExpo ? "none" : "block";
    }
    if (!noAplicaImpoExpo) {
      renderLista(listaComercioEl, reporte.comercioExterior);
    }

    renderLista(listaPlan90El, reporte.plan90Dias);

    reporteSection.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function cargarClienteEnFormulario(registro) {
    const p = registro.payload || {};
    setVal("urlSitioWeb", p.urlSitioWeb || "");
    setVal("tipoCliente", p.tipoCliente || "PyME");
    setVal("giroSector", p.giroSector || "General / Automático");
    setVal("lineaRolInteraccion", p.lineaRolInteraccion || "Agencia & Estrategia (crecimiento, web, ads, IA)");
    setVal("moduloImpoExpo", p.moduloImpoExpo || "No aplica / Solo local (no quiero Impo/Expo)");
    setVal("radarCompradores", p.radarCompradores || "Automático según el giro");
    setVal("senalesSugeridas", p.senalesSugeridas || "Expansión a nuevo mercado o ciudad");
    setVal("senalesPersonalizadas", p.senalesPersonalizadas || "");
    setVal("competidorUno", p.competidorUno || "");
    setVal("competidorDos", p.competidorDos || "");
    setVal("instagramUrl", p.instagramUrl || "");
    setVal("facebookUrl", p.facebookUrl || "");
    setVal("tiktokUrl", p.tiktokUrl || "");
    setVal("linkedinUrl", p.linkedinUrl || "");
    setVal("ubicacionActual", p.ubicacionActual || "");
    setVal("alcanceMercado", p.alcanceMercado || "");
    setVal("productoEstrella", p.productoEstrella || "");
    setVal("objetivoPrioritario", p.objetivoPrioritario || "");

    cambiarVista("cliente");
    renderizarReporteCliente(registro);
  }

  function renderizarListaAgencia() {
    if (!listaClientesAgenciaEl) return;

    const textoFiltro = (filtroTextoEl && filtroTextoEl.value ? filtroTextoEl.value : "").trim().toLowerCase();
    const giroFiltro = filtroGiroEl && filtroGiroEl.value ? filtroGiroEl.value : "";

    const filtrados = registrosClientes.filter((item) => {
      const p = item.payload || {};
      const coincideGiro = !giroFiltro || p.giroSector === giroFiltro;
      const blob = [
        p.urlSitioWeb,
        p.tipoCliente,
        p.giroSector,
        p.ubicacionActual,
        p.alcanceMercado,
        p.objetivoPrioritario
      ]
        .join(" ")
        .toLowerCase();
      const coincideTexto = !textoFiltro || blob.includes(textoFiltro);
      return coincideGiro && coincideTexto;
    });

    if (filtrados.length === 0) {
      listaClientesAgenciaEl.innerHTML =
        '<div class="client-item"><div><strong>No hay diagnósticos registrados con este filtro</strong><span>Genera un diagnóstico desde el Front Cliente para verlo aquí.</span></div></div>';
      return;
    }

    listaClientesAgenciaEl.innerHTML = filtrados
      .map((item) => {
        const p = item.payload || {};
        const fecha = item.creadoEn ? new Date(item.creadoEn).toLocaleString("es-EC") : "Reciente";
        return `
          <div class="client-item">
            <div>
              <strong>${p.urlSitioWeb || "Cliente sin URL"} — ${p.tipoCliente || "PyME"}</strong>
              <span>${p.giroSector || "General / Automático"} · ${p.ubicacionActual || "Sin ubicación"} · ${fecha}</span>
            </div>
            <div class="client-actions">
              <button type="button" class="btn-secondary" data-action="abrir" data-id="${item.id}">Ver en Cliente</button>
              <button type="button" class="btn-secondary" data-action="tecnico" data-id="${item.id}">Detalle Técnico</button>
              <button type="button" class="btn-secondary" data-action="borrar" data-id="${item.id}">Eliminar</button>
            </div>
          </div>
        `;
      })
      .join("");
  }

  if (listaClientesAgenciaEl) {
    listaClientesAgenciaEl.addEventListener("click", (event) => {
      const target = event.target.closest("button[data-action]");
      if (!target) return;
      const action = target.getAttribute("data-action");
      const id = target.getAttribute("data-id");
      const registro = registrosClientes.find((r) => r.id === id);
      if (!registro) return;

      if (action === "abrir") {
        cargarClienteEnFormulario(registro);
      } else if (action === "tecnico") {
        if (detalleTecnicoCard && salidaTecnicaAgenciaEl) {
          detalleTecnicoCard.style.display = "block";
          if (detalleTecnicoSubtituloEl) {
            detalleTecnicoSubtituloEl.textContent = `${registro.payload.urlSitioWeb || "Sitio"} · ${registro.id}`;
          }
          salidaTecnicaAgenciaEl.textContent = JSON.stringify(
            {
              auditoriaWebTecnica: registro.auditoriaWebTecnica || {},
              reporte: registro.reporte || {}
            },
            null,
            2
          );
          detalleTecnicoCard.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      } else if (action === "borrar") {
        registrosClientes = registrosClientes.filter((r) => r.id !== id);
        guardarRegistros();
        renderizarListaAgencia();
      }
    });
  }

  if (filtroTextoEl) filtroTextoEl.addEventListener("input", renderizarListaAgencia);
  if (filtroGiroEl) filtroGiroEl.addEventListener("change", renderizarListaAgencia);

  if (form) {
    form.addEventListener("submit", async function (event) {
      event.preventDefault();

      if (btnGenerar) btnGenerar.disabled = true;
      if (estadoEl) {
        estadoEl.className = "status-msg";
        estadoEl.textContent = "Auditando el sitio web y generando el diagnóstico con Gemini...";
      }

      try {
        const fileInput = document.getElementById("capturaVisual");
        const archivo = fileInput && fileInput.files && fileInput.files[0] ? fileInput.files[0] : null;
        const capturaData = await leerArchivoComoBase64(archivo);

        const payload = {
          urlSitioWeb: getVal("urlSitioWeb"),
          tipoCliente: getVal("tipoCliente"),
          giroSector: getVal("giroSector"),
          lineaRolInteraccion: getVal("lineaRolInteraccion"),
          moduloImpoExpo: getVal("moduloImpoExpo"),
          radarCompradores: getVal("radarCompradores"),
          senalesSugeridas: getVal("senalesSugeridas"),
          senalesPersonalizadas: getVal("senalesPersonalizadas"),
          competidorUno: getVal("competidorUno"),
          competidorDos: getVal("competidorDos"),
          instagramUrl: getVal("instagramUrl"),
          facebookUrl: getVal("facebookUrl"),
          tiktokUrl: getVal("tiktokUrl"),
          linkedinUrl: getVal("linkedinUrl"),
          ubicacionActual: getVal("ubicacionActual"),
          alcanceMercado: getVal("alcanceMercado"),
          productoEstrella: getVal("productoEstrella"),
          objetivoPrioritario: getVal("objetivoPrioritario"),
          captura: capturaData
        };

        const resp = await fetch("/api/diagnostico-integral", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });

        const data = await resp.json();
        if (!resp.ok || !data.ok) {
          throw new Error(data.error || "No se pudo completar el diagnóstico en el servidor.");
        }

        const nuevoRegistro = {
          id: `diag_${Date.now()}`,
          creadoEn: new Date().toISOString(),
          payload: {
            ...payload,
            captura: payload.captura
              ? { name: payload.captura.name, type: payload.captura.type, size: payload.captura.size }
              : null
          },
          auditoriaWebTecnica: data.auditoriaWebTecnica || {},
          reporte: data.reporte || {}
        };

        registrosClientes.unshift(nuevoRegistro);
        guardarRegistros();
        renderizarReporteCliente(nuevoRegistro);

        if (estadoEl) {
          estadoEl.className = "status-msg ok";
          estadoEl.textContent = "Diagnóstico Integral generado y guardado en el Centro Operativo / Agencia.";
        }
      } catch (err) {
        if (estadoEl) {
          estadoEl.className = "status-msg error";
          estadoEl.textContent = `Error al generar el diagnóstico: ${err && err.message ? err.message : "Error desconocido"}`;
        }
      } finally {
        if (btnGenerar) btnGenerar.disabled = false;
      }
    });
  }

  renderizarListaAgencia();
})();