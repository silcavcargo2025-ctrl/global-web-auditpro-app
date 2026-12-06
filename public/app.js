(function () {
  const form = document.getElementById("diagnosticoIntegralForm");
  const btnGenerar = document.getElementById("btnGenerarDiagnostico");
  const estadoEl = document.getElementById("estadoDiagnostico");
  const resultadoSection = document.getElementById("resultadoDiagnosticoIntegral");
  const resumenCabeceraEl = document.getElementById("resumenCabeceraDiagnostico");
  const listaPerfilEl = document.getElementById("listaPerfilGeorradar");
  const listaSenalesEl = document.getElementById("listaSenalesCanales");
  const salidaDetalladaEl = document.getElementById("salidaDiagnosticoDetallado");

  if (!form) return;

  function getVal(id) {
    const el = document.getElementById(id);
    return el && typeof el.value === "string" ? el.value.trim() : "";
  }

  function normalizarUrl(url) {
    if (!url) return "";
    if (/^https?:\/\//i.test(url)) return url;
    if (url.startsWith("@")) return url;
    return `https://${url}`;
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

  function construirDiagnosticoLocal(payload) {
    const aplicaImpoExpo = !payload.moduloImpoExpo
      .toLowerCase()
      .includes("no aplica");

    const canales = [
      payload.instagramUrl && `Instagram: ${normalizarUrl(payload.instagramUrl)}`,
      payload.facebookUrl && `Facebook: ${normalizarUrl(payload.facebookUrl)}`,
      payload.tiktokUrl && `TikTok: ${normalizarUrl(payload.tiktokUrl)}`,
      payload.linkedinUrl && `LinkedIn: ${normalizarUrl(payload.linkedinUrl)}`
    ].filter(Boolean);

    const competidores = [
      payload.competidorUno || "Sugerencia automática pendiente por giro",
      payload.competidorDos || "Sugerencia automática pendiente por mercado"
    ];

    const senalesCombinadas = [
      payload.senalesSugeridas,
      ...payload.senalesPersonalizadas
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    ];

    return {
      resumenCabecera: `${payload.urlSitioWeb || "Sitio sin URL"} · ${payload.tipoCliente} · ${payload.giroSector}`,
      perfilGeorradar: [
        `URL auditada: ${normalizarUrl(payload.urlSitioWeb) || "No especificada"}`,
        `Tipo de cliente / Giro: ${payload.tipoCliente} / ${payload.giroSector}`,
        `Línea / Rol: ${payload.lineaRolInteraccion}`,
        `Ubicación actual: ${payload.ubicacionActual || "No especificada"}`,
        `Alcance deseado: ${payload.alcanceMercado || "No especificado"}`,
        aplicaImpoExpo
          ? `Módulo Impo/Expo: ${payload.moduloImpoExpo}`
          : "Módulo Impo/Expo: Oculto / No aplica para este perfil",
        `Radar de Compradores / Vendedores: ${payload.radarCompradores}`,
        `Producto estrella / Precio / Margen: ${payload.productoEstrella || "Por definir"}`,
        `Objetivo prioritario (90 días): ${payload.objetivoPrioritario || "Por definir"}`,
        `Captura adjunta: ${payload.captura ? payload.captura.name : "Ninguna"}`
      ],
      senalesCanales: [
        `Señales activas: ${senalesCombinadas.join(" | ")}`,
        `Competidores / Referentes: ${competidores.join(" vs. ")}`,
        `Redes sociales: ${canales.length ? canales.join(" · ") : "Sin enlaces registrados"}`
      ],
      planDetallado: {
        estado: "generado",
        timestamp: new Date().toISOString(),
        configuracion: {
          ...payload,
          captura: payload.captura
            ? { name: payload.captura.name, type: payload.captura.type, size: payload.captura.size }
            : null
        },
        acciones90Dias: [
          "1. Validar estructura SEO técnico, velocidad y conversión del sitio y perfiles sociales.",
          "2. Activar prospección según el Radar y las señales comerciales seleccionadas.",
          "3. Priorizar ofertas sobre el producto estrella y medir avance cada 30 días."
        ]
      }
    };
  }

  function renderizarResultado(data) {
    if (!resultadoSection) return;

    resultadoSection.style.display = "block";
    if (resumenCabeceraEl) {
      resumenCabeceraEl.textContent = data.resumenCabecera || "Diagnóstico completado.";
    }

    if (listaPerfilEl) {
      listaPerfilEl.innerHTML = (data.perfilGeorradar || [])
        .map((item) => `<li>${item}</li>`)
        .join("");
    }

    if (listaSenalesEl) {
      listaSenalesEl.innerHTML = (data.senalesCanales || [])
        .map((item) => `<li>${item}</li>`)
        .join("");
    }

    if (salidaDetalladaEl) {
      salidaDetalladaEl.textContent = JSON.stringify(data.planDetallado || data, null, 2);
    }

    resultadoSection.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  form.addEventListener("submit", async function (event) {
    event.preventDefault();

    if (btnGenerar) btnGenerar.disabled = true;
    if (estadoEl) {
      estadoEl.className = "status-msg";
      estadoEl.textContent = "Procesando Diagnóstico Integral del Cliente...";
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

      let resultadoFinal = construirDiagnosticoLocal(payload);

      try {
        const resp = await fetch("/api/diagnostico-integral", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });

        if (resp.ok) {
          const serverJson = await resp.json();
          resultadoFinal = {
            ...resultadoFinal,
            planDetallado: {
              ...resultadoFinal.planDetallado,
              backendResponse: serverJson
            }
          };
        }
      } catch (_networkErr) {
        // Si el backend aún no expone /api/diagnostico-integral, se usa el diagnóstico local completo
      }

      renderizarResultado(resultadoFinal);

      if (estadoEl) {
        estadoEl.className = "status-msg ok";
        estadoEl.textContent = "Diagnóstico Integral generado correctamente.";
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
})();