(function () {
  const STORAGE_KEY = "global_web_audit_pro_consolidation_v5";

  const perfilSelect = document.getElementById("selectorPerfilAcceso");
  const subtituloPlataforma = document.getElementById("subtituloPlataforma");
  const badgeModoActual = document.getElementById("badgeModoActual");
  const bloqueSoloAgencia = document.getElementById("bloqueSoloAgencia");

  const tabDatos = document.getElementById("tabDatosNegocio");
  const tabCanales = document.getElementById("tabCanalesOperacion");
  const tabReporte = document.getElementById("tabReporte");
  const tabGoogleIA = document.getElementById("tabGoogleIA");
  const tabAgencia = document.getElementById("tabAgencia");

  const seccionDatos = document.getElementById("seccionDatosNegocio");
  const seccionCanales = document.getElementById("seccionCanalesOperacion");
  const seccionReporte = document.getElementById("seccionReporte");
  const seccionGoogleIA = document.getElementById("seccionGoogleIA");
  const seccionAgencia = document.getElementById("seccionAgencia");

  const btnAnalizarWeb = document.getElementById("btnAnalizarWeb");
  const btnIrCanales = document.getElementById("btnIrCanales");
  const btnVolverDatos = document.getElementById("btnVolverDatos");
  const form = document.getElementById("diagnosticoForm");
  const btnGenerar = document.getElementById("btnGenerarDiagnostico");
  const btnGenerarCanales = document.getElementById("btnGenerarDesdeCanales");
  const estadoEl = document.getElementById("estadoDiagnostico");

  const reporteSubtituloEl = document.getElementById("reporteSubtitulo");
  const reporteFuenteBadgeEl = document.getElementById("reporteFuenteBadge");
  const resumenEjecutivoEl = document.getElementById("resumenEjecutivoTexto");
  const listaEnfoqueNegocioEl = document.getElementById("listaEnfoqueNegocio");
  const gridOnceDimEl = document.getElementById("gridOnceDimensiones");

  const listaPlan30El = document.getElementById("listaPlan30");
  const listaPlan60El = document.getElementById("listaPlan60");
  const listaPlan90El = document.getElementById("listaPlan90");
  const kpiDia30El = document.getElementById("kpiDia30");
  const kpiDia60El = document.getElementById("kpiDia60");
  const kpiDia90El = document.getElementById("kpiDia90");

  const badgeGoogleIAEstadoEl = document.getElementById("badgeGoogleIAEstado");
  const iaEstadoTextoEl = document.getElementById("iaEstadoTexto");
  const iaModeloTextoEl = document.getElementById("iaModeloTexto");
  const iaSintesisTextoEl = document.getElementById("iaSintesisTexto");
  const listaSenalesIAEl = document.getElementById("listaSenalesIA");

  const listaCompMicroEl = document.getElementById("listaCompMicro");
  const listaCompMesoEl = document.getElementById("listaCompMeso");
  const listaCompMacroEl = document.getElementById("listaCompMacro");
  const listaInteligenciaEl = document.getElementById("listaInteligenciaComercial");
  const listaAnunciosEl = document.getElementById("listaAnunciosAgencia");
  const listaOutboundEl = document.getElementById("listaOutboundAgencia");

  const filtroTipoEl = document.getElementById("filtroTipoNegocio");
  const filtroBusquedaEl = document.getElementById("filtroBusqueda");
  const listaAgenciaEl = document.getElementById("listaRegistrosAgencia");

  let registros = cargarRegistros();
  let ultimoRegistro = registros[0] || null;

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
        ? "Modo Agencia: 11 dimensiones, Google IA, competidores micro-macro, ads y outbound"
        : "Modo Cliente: diagnóstico propio de tu negocio, 11 dimensiones y plan 30/60/90 días";
    }
    if (badgeModoActual) {
      badgeModoActual.textContent = modoAgencia ? "MODO AGENCIA" : "CUENTA CLIENTE";
    }
    if (bloqueSoloAgencia) {
      bloqueSoloAgencia.style.display = modoAgencia ? "block" : "none";
    }
    if (tabGoogleIA) {
      tabGoogleIA.style.display = modoAgencia ? "inline-block" : "none";
    }
    if (tabAgencia) {
      tabAgencia.style.display = modoAgencia ? "inline-block" : "none";
    }
    if (!modoAgencia) {
      const enVistaInterna =
        (seccionGoogleIA && seccionGoogleIA.style.display !== "none") ||
        (seccionAgencia && seccionAgencia.style.display !== "none");
      if (enVistaInterna) {
        activarPestana(ultimoRegistro ? "reporte" : "datos");
      }
    } else if (ultimoRegistro) {
      renderizarVistaGoogleIA(ultimoRegistro);
      renderizarModuloAgencia(ultimoRegistro);
    }
  }

  function activarPestana(nombre) {
    const mostrarDatos = nombre === "datos";
    const mostrarCanales = nombre === "canales";
    const mostrarReporte = nombre === "reporte";
    const mostrarGoogleIA = nombre === "google-ia" && esAgencia();
    const mostrarAgencia = nombre === "agencia" && esAgencia();

    if (seccionDatos) seccionDatos.style.display = mostrarDatos ? "block" : "none";
    if (seccionCanales) seccionCanales.style.display = mostrarCanales ? "block" : "none";
    if (seccionReporte) seccionReporte.style.display = mostrarReporte ? "block" : "none";
    if (seccionGoogleIA) seccionGoogleIA.style.display = mostrarGoogleIA ? "block" : "none";
    if (seccionAgencia) seccionAgencia.style.display = mostrarAgencia ? "block" : "none";

    if (tabDatos) tabDatos.classList.toggle("active", mostrarDatos);
    if (tabCanales) tabCanales.classList.toggle("active", mostrarCanales);
    if (tabReporte) tabReporte.classList.toggle("active", mostrarReporte);
    if (tabGoogleIA) tabGoogleIA.classList.toggle("active", mostrarGoogleIA);
    if (tabAgencia) tabAgencia.classList.toggle("active", mostrarAgencia);

    if (mostrarGoogleIA && ultimoRegistro) {
      renderizarVistaGoogleIA(ultimoRegistro);
    }
    if (mostrarAgencia && ultimoRegistro) {
      renderizarModuloAgencia(ultimoRegistro);
    }
    if (mostrarAgencia) {
      renderizarListaClientesAgencia();
    }
  }

  if (perfilSelect) perfilSelect.addEventListener("change", aplicarPerfilAcceso);
  if (tabDatos) tabDatos.addEventListener("click", () => activarPestana("datos"));
  if (tabCanales) tabCanales.addEventListener("click", () => activarPestana("canales"));
  if (tabReporte) tabReporte.addEventListener("click", () => activarPestana("reporte"));
  if (tabGoogleIA) tabGoogleIA.addEventListener("click", () => activarPestana("google-ia"));
  if (tabAgencia) tabAgencia.addEventListener("click", () => activarPestana("agencia"));
  if (btnIrCanales) btnIrCanales.addEventListener("click", () => activarPestana("canales"));
  if (btnVolverDatos) btnVolverDatos.addEventListener("click", () => activarPestana("datos"));

  function getVal(id) {
    const el = document.getElementById(id);
    return el && typeof el.value === "string" ? el.value.trim() : "";
  }

  function setValSiVacioOForzado(id, val, forzar = false) {
    const el = document.getElementById(id);
    if (!el || typeof val !== "string" || !val.trim()) return;
    if (forzar || !el.value.trim()) {
      el.value = val.trim();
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
      : ["Sin elementos registrados en este bloque."];
    ulEl.innerHTML = list.map((txt) => `<li>${txt}</li>`).join("");
  }

  function renderizarOnceDimensiones(dimensiones) {
    if (!gridOnceDimEl) return;
    const lista = Array.isArray(dimensiones) ? dimensiones : [];
    gridOnceDimEl.innerHTML = lista
      .map((d, idx) => {
        const nombre = d.nombre || `Dimensión ${idx + 1}`;
        const puntaje = d.puntaje || "N/A";
        const hallazgo = d.hallazgo || "";
        return `
          <div class="dim-card">
            <div class="dim-top">
              <span class="dim-title">${idx + 1}. ${nombre}</span>
              <span class="dim-score">${puntaje}</span>
            </div>
            <p>${hallazgo}</p>
          </div>
        `;
      })
      .join("");
  }

  function renderizarVistaGoogleIA(registro) {
    if (!esAgencia()) return;
    const ia = (registro && registro.reporte && registro.reporte.googleIA) || {};
    if (badgeGoogleIAEstadoEl) badgeGoogleIAEstadoEl.textContent = ia.estado || "GOOGLE AI";
    if (iaEstadoTextoEl) iaEstadoTextoEl.textContent = ia.estado || "Pendiente";
    if (iaModeloTextoEl) iaModeloTextoEl.textContent = ia.modelo || "gemini-2.5-flash-lite";
    if (iaSintesisTextoEl) iaSintesisTextoEl.textContent = ia.resumenPensamientoIA || "Sin síntesis disponible.";
    renderLista(listaSenalesIAEl, ia.senalesClaveIA);
  }

  function renderizarReporte(registro) {
    ultimoRegistro = registro;
    const p = registro.payload || {};
    const r = registro.reporte || {};

    if (reporteSubtituloEl) {
      reporteSubtituloEl.textContent = [p.nombreNegocio || p.urlSitioWeb || "Negocio", p.tipoNegocio, p.ubicacionActual]
        .filter(Boolean)
        .join(" · ");
    }
    if (reporteFuenteBadgeEl) {
      reporteFuenteBadgeEl.textContent = esAgencia()
        ? r.fuenteAnalisis || "GOOGLE IA + WEB AUDIT"
        : "DIAGNÓSTICO PROPIO";
    }
    if (resumenEjecutivoEl) {
      resumenEjecutivoEl.textContent = r.resumenEjecutivo || "Diagnóstico generado.";
    }

    renderLista(listaEnfoqueNegocioEl, r.enfoqueNegocio);
    renderizarOnceDimensiones(r.dimensiones11);

    const plan = r.plan306090 || {};
    renderLista(listaPlan30El, plan.dias30);
    renderLista(listaPlan60El, plan.dias60);
    renderLista(listaPlan90El, plan.dias90);

    const kpis = r.kpisDecision || {};
    if (kpiDia30El) kpiDia30El.textContent = kpis.kpi30 || "Validar indexación, velocidad y tasa de contacto base.";
    if (kpiDia60El) kpiDia60El.textContent = kpis.kpi60 || "Medir costo por lead/venta y conversión de oferta principal.";
    if (kpiDia90El) kpiDia90El.textContent = kpis.kpi90 || "Evaluar ROAS/margen neto para escalar, ajustar o pausar líneas.";

    if (esAgencia()) {
      renderizarVistaGoogleIA(registro);
      renderizarModuloAgencia(registro);
    }

    activarPestana("reporte");
  }

  function renderizarModuloAgencia(registro) {
    if (!registro || !esAgencia()) return;
    const ag = (registro.reporte && registro.reporte.agencia) || {};
    const comp = ag.competidoresEscalonados || {};

    renderLista(listaCompMicroEl, comp.micro);
    renderLista(listaCompMesoEl, comp.meso);
    renderLista(listaCompMacroEl, comp.macro);
    renderLista(listaInteligenciaEl, ag.inteligenciaComercial);
    renderLista(listaAnunciosEl, ag.anuncios);
    renderLista(listaOutboundEl, ag.outbound);
  }

  function cargarEnFormulario(registro) {
    const p = registro.payload || {};
    setValSiVacioOForzado("urlSitioWeb", p.urlSitioWeb || "", true);
    setValSiVacioOForzado("nombreNegocio", p.nombreNegocio || "", true);
    setValSiVacioOForzado("tipoNegocio", p.tipoNegocio || "Tienda / Retail", true);
    setValSiVacioOForzado("ubicacionActual", p.ubicacionActual || "", true);
    setValSiVacioOForzado("productoEstrella", p.productoEstrella || "", true);
    setValSiVacioOForzado("objetivoPrioritario", p.objetivoPrioritario || "", true);
    setValSiVacioOForzado("instagramUrl", p.instagramUrl || "", true);
    setValSiVacioOForzado("facebookUrl", p.facebookUrl || "", true);
    setValSiVacioOForzado("tiktokUrl", p.tiktokUrl || "", true);
    setValSiVacioOForzado("linkedinUrl", p.linkedinUrl || "", true);
    setValSiVacioOForzado("alcanceMercado", p.alcanceMercado || "", true);
    setValSiVacioOForzado("senalesAgencia", p.senalesAgencia || "", true);
    setValSiVacioOForzado("enfoqueAnunciosAgencia", p.enfoqueAnunciosAgencia || "", true);
    setValSiVacioOForzado("enfoqueOutboundAgencia", p.enfoqueOutboundAgencia || "", true);

    renderizarReporte(registro);
  }

  function renderizarListaClientesAgencia() {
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
        '<div class="client-item"><div><strong>No hay diagnósticos guardados con este filtro</strong><span>Genera un diagnóstico para poblar el historial de agencia.</span></div></div>';
      return;
    }

    listaAgenciaEl.innerHTML = filtrados
      .map((item) => {
        const p = item.payload || {};
        return `
          <div class="client-item">
            <div>
              <strong>${p.nombreNegocio || p.urlSitioWeb || "Negocio"} — ${p.tipoNegocio || ""}</strong>
              <span>${p.urlSitioWeb || "Sin URL"} · ${p.ubicacionActual || "Sin ubicación"}</span>
            </div>
            <div class="client-actions">
              <button type="button" class="btn-secondary" data-action="ver" data-id="${item.id}">Abrir Diagnóstico</button>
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
        renderizarListaClientesAgencia();
      }
    });
  }

  if (filtroTipoEl) filtroTipoEl.addEventListener("change", renderizarListaClientesAgencia);
  if (filtroBusquedaEl) filtroBusquedaEl.addEventListener("input", renderizarListaClientesAgencia);

  if (btnAnalizarWeb) {
    btnAnalizarWeb.addEventListener("click", async function () {
      const urlSitioWeb = getVal("urlSitioWeb");
      if (!urlSitioWeb) {
        if (estadoEl) {
          estadoEl.className = "status-msg error";
          estadoEl.textContent = "Primero ingresa una URL de sitio web para analizar y autollenar.";
        }
        return;
      }

      btnAnalizarWeb.disabled = true;
      if (estadoEl) {
        estadoEl.className = "status-msg";
        estadoEl.textContent = "Analizando sitio web y completando campos automáticamente...";
      }

      try {
        const resp = await fetch("/api/autollenar-web", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ urlSitioWeb })
        });
        const data = await resp.json();
        if (!resp.ok || !data.ok || !data.autollenado) {
          throw new Error(data.error || "No se pudo analizar la web.");
        }

        const auto = data.autollenado;
        setValSiVacioOForzado("nombreNegocio", auto.nombreNegocio || "", false);
        setValSiVacioOForzado("tipoNegocio", auto.tipoNegocio || "", true);
        setValSiVacioOForzado("ubicacionActual", auto.ubicacionActual || "", false);
        setValSiVacioOForzado("productoEstrella", auto.productoEstrella || "", false);
        setValSiVacioOForzado("objetivoPrioritario", auto.objetivoPrioritario || "", false);
        setValSiVacioOForzado("alcanceMercado", auto.alcanceMercado || "", false);
        setValSiVacioOForzado("instagramUrl", auto.instagramUrl || "", false);
        setValSiVacioOForzado("facebookUrl", auto.facebookUrl || "", false);
        setValSiVacioOForzado("tiktokUrl", auto.tiktokUrl || "", false);
        setValSiVacioOForzado("linkedinUrl", auto.linkedinUrl || "", false);

        if (estadoEl) {
          estadoEl.className = "status-msg ok";
          estadoEl.textContent = "Sitio analizado. Los campos detectados se completaron automáticamente.";
        }
      } catch (err) {
        if (estadoEl) {
          estadoEl.className = "status-msg error";
          estadoEl.textContent = `No se pudo autollenar: ${err && err.message ? err.message : "Error de red"}`;
        }
      } finally {
        btnAnalizarWeb.disabled = false;
      }
    });
  }

  function setCargando(cargando) {
    if (btnGenerar) btnGenerar.disabled = cargando;
    if (btnGenerarCanales) btnGenerarCanales.disabled = cargando;
    if (btnAnalizarWeb) btnAnalizarWeb.disabled = cargando;
  }

  if (form) {
    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      setCargando(true);

      if (estadoEl) {
        estadoEl.className = "status-msg";
        estadoEl.textContent = "Ejecutando auditoría de 11 dimensiones, plan 30/60/90 y análisis...";
      }

      try {
        const fileInput = document.getElementById("capturaVisual");
        const archivo = fileInput && fileInput.files && fileInput.files[0] ? fileInput.files[0] : null;
        const captura = await leerArchivo(archivo);

        const modoAgencia = esAgencia();
        const payload = {
          perfilAcceso: modoAgencia ? "agencia" : "cliente",
          urlSitioWeb: getVal("urlSitioWeb"),
          nombreNegocio: getVal("nombreNegocio"),
          tipoNegocio: getVal("tipoNegocio"),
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
          enfoqueAnunciosAgencia: modoAgencia ? getVal("enfoqueAnunciosAgencia") : "",
          enfoqueOutboundAgencia: modoAgencia ? getVal("enfoqueOutboundAgencia") : ""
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

        if (data.autollenado) {
          const auto = data.autollenado;
          setValSiVacioOForzado("nombreNegocio", auto.nombreNegocio || "", false);
          setValSiVacioOForzado("ubicacionActual", auto.ubicacionActual || "", false);
          setValSiVacioOForzado("productoEstrella", auto.productoEstrella || "", false);
          setValSiVacioOForzado("objetivoPrioritario", auto.objetivoPrioritario || "", false);
          setValSiVacioOForzado("alcanceMercado", auto.alcanceMercado || "", false);
          setValSiVacioOForzado("instagramUrl", auto.instagramUrl || "", false);
          setValSiVacioOForzado("facebookUrl", auto.facebookUrl || "", false);
          setValSiVacioOForzado("tiktokUrl", auto.tiktokUrl || "", false);
          setValSiVacioOForzado("linkedinUrl", auto.linkedinUrl || "", false);
          payload.nombreNegocio = getVal("nombreNegocio") || payload.nombreNegocio;
          payload.ubicacionActual = getVal("ubicacionActual") || payload.ubicacionActual;
          payload.productoEstrella = getVal("productoEstrella") || payload.productoEstrella;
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
          estadoEl.textContent = "Diagnóstico completo generado (11 dimensiones + plan 30/60/90 + KPIs).";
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