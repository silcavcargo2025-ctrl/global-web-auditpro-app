require("dotenv").config();
const path = require("path");
const express = require("express");
const cors = require("cors");
const cheerio = require("cheerio");
const { GoogleGenAI } = require("@google/genai");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: "20mb" }));
app.use(express.urlencoded({ extended: true, limit: "20mb" }));

const publicDir = path.join(__dirname, "public");
app.use(express.static(publicDir));

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
  : null;

function normalizarUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return "";
  const limpia = rawUrl.trim();
  if (!limpia) return "";
  if (/^https?:\/\//i.test(limpia)) return limpia;
  return `https://${limpia}`;
}

async function auditarSitioWeb(rawUrl) {
  const urlObjetivo = normalizarUrl(rawUrl);
  if (!urlObjetivo) {
    return { urlConsultada: "", accesible: false, motivo: "Sin URL ingresada." };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  const inicio = Date.now();

  try {
    const resp = await fetch(urlObjetivo, {
      signal: controller.signal,
      headers: { "User-Agent": "Mozilla/5.0 (compatible; GlobalWebAuditPro/3.0)" }
    });
    const elapsedMs = Date.now() - inicio;
    const html = await resp.text();
    const $ = cheerio.load(html);

    const title = ($("title").first().text() || "").trim();
    const metaDescription = ($('meta[name="description"]').attr("content") || "").trim();
    const h1 = $("h1").map((_, el) => $(el).text().trim()).get().filter(Boolean).slice(0, 3);
    const h2Count = $("h2").length;
    const formCount = $("form").length;
    const imgTotal = $("img").length;
    const imgSinAlt = $("img").filter((_, el) => !($(el).attr("alt") || "").trim()).length;

    const hrefs = $("a[href]")
      .map((_, el) => ($(el).attr("href") || "").trim())
      .get()
      .filter(Boolean);

    const buscarRed = (dominio) => hrefs.find((h) => h.toLowerCase().includes(dominio)) || "";

    const lower = html.toLowerCase();
    const tracking = [];
    if (lower.includes("googletagmanager.com") || lower.includes("gtag(")) tracking.push("Google Analytics / GTM");
    if (lower.includes("connect.facebook.net") || lower.includes("fbq(")) tracking.push("Meta Pixel");
    if (lower.includes("analytics.tiktok.com") || lower.includes("ttq.")) tracking.push("TikTok Pixel");

    return {
      urlConsultada: resp.url || urlObjetivo,
      accesible: resp.ok,
      httpStatus: resp.status,
      tiempoRespuestaMs: elapsedMs,
      title,
      metaDescription,
      h1Count: $("h1").length,
      h1Sample: h1,
      h2Count,
      formCount,
      linksCount: hrefs.length,
      imgTotal,
      imgSinAlt,
      tracking,
      redesDetectadas: {
        instagramUrl: buscarRed("instagram.com"),
        facebookUrl: buscarRed("facebook.com"),
        tiktokUrl: buscarRed("tiktok.com"),
        linkedinUrl: buscarRed("linkedin.com")
      }
    };
  } catch (err) {
    return {
      urlConsultada: urlObjetivo,
      accesible: false,
      tiempoRespuestaMs: Date.now() - inicio,
      motivo: err && err.message ? err.message : "No se pudo consultar el sitio."
    };
  } finally {
    clearTimeout(timer);
  }
}

function inferirTipoNegocio(texto, url) {
  const blob = `${texto} ${url}`.toLowerCase();
  if (blob.includes("spa") || blob.includes("estetica") || blob.includes("clinica") || blob.includes("bienestar")) {
    return "Spa / Bienestar / Clínica";
  }
  if (blob.includes("cafe") || blob.includes("restaurante") || blob.includes("menu") || blob.includes("alimento")) {
    return "Restaurante / Cafetería / Alimentos";
  }
  if (blob.includes("cargo") || blob.includes("courier") || blob.includes("logistica") || blob.includes("envio")) {
    return "Logística / Carga / Courier";
  }
  if (blob.includes("agro") || blob.includes("finca") || blob.includes("productor") || blob.includes("export")) {
    return "Productor / Agro / Manufactura";
  }
  if (blob.includes("consultor") || blob.includes("agencia") || blob.includes("servicio") || blob.includes("b2b")) {
    return "Servicios Profesionales / B2B";
  }
  return "Tienda / Retail";
}

function construirAutollenadoBase(audit) {
  const urlObj = (() => {
    try {
      return new URL(audit.urlConsultada || "https://ejemplo.com");
    } catch (_e) {
      return { hostname: "" };
    }
  })();
  const hostBase = (urlObj.hostname || "").replace(/^www\./i, "").split(".")[0] || "Negocio";
  const nombreInferido = audit.title
    ? audit.title.split(/[|\-–—]/)[0].trim().slice(0, 60)
    : hostBase.charAt(0).toUpperCase() + hostBase.slice(1);

  const tipoNegocio = inferirTipoNegocio(`${audit.title || ""} ${audit.metaDescription || ""} ${(audit.h1Sample || []).join(" ")}`, audit.urlConsultada || "");

  return {
    nombreNegocio: nombreInferido,
    tipoNegocio,
    ubicacionActual: "Quito, Pichincha, Ecuador",
    productoEstrella: (audit.h1Sample && audit.h1Sample[0]) || audit.metaDescription || `Oferta principal de ${nombreInferido}`,
    objetivoPrioritario: "Mejorar conversión digital, visibilidad y ventas en los próximos 90 días",
    alcanceMercado: "Nacional / Ciudades principales",
    instagramUrl: (audit.redesDetectadas && audit.redesDetectadas.instagramUrl) || "",
    facebookUrl: (audit.redesDetectadas && audit.redesDetectadas.facebookUrl) || "",
    tiktokUrl: (audit.redesDetectadas && audit.redesDetectadas.tiktokUrl) || "",
    linkedinUrl: (audit.redesDetectadas && audit.redesDetectadas.linkedinUrl) || ""
  };
}

function construirReporteCompleto(payload, audit) {
  const nombre = payload.nombreNegocio || audit.urlConsultada || "El negocio";
  const tipo = payload.tipoNegocio || "Tienda / Retail";
  const zona = payload.ubicacionActual || "su mercado actual";

  const dimensiones11 = [
    {
      nombre: "Propuesta de Valor y Claridad",
      puntaje: audit.h1Count > 0 ? "7.5/10" : "5.5/10",
      hallazgo: audit.h1Count > 0
        ? `Se detecta encabezado principal (${audit.h1Sample[0] || "H1 activo"}); conviene validar que exprese beneficio y diferencial en segundos.`
        : "No se detectó un encabezado H1 claro en la portada para comunicar la oferta principal."
    },
    {
      nombre: "SEO Técnico e Indexación",
      puntaje: audit.title && audit.metaDescription ? "7.8/10" : "5.0/10",
      hallazgo: `Título: "${audit.title || "Ausente"}". Meta description: ${audit.metaDescription ? "Presente" : "Ausente"}.`
    },
    {
      nombre: "Rendimiento y Velocidad",
      puntaje: audit.accesible && audit.tiempoRespuestaMs < 2000 ? "8.0/10" : "6.0/10",
      hallazgo: audit.accesible
        ? `Respuesta inicial en ${audit.tiempoRespuestaMs} ms (HTTP ${audit.httpStatus}).`
        : `No se obtuvo respuesta directa del HTML (${audit.motivo || "revisar disponibilidad"}).`
    },
    {
      nombre: "UX, Navegación y Accesibilidad",
      puntaje: audit.imgTotal > 0 && audit.imgSinAlt === 0 ? "8.0/10" : "6.2/10",
      hallazgo: `Imágenes: ${audit.imgTotal} (${audit.imgSinAlt} sin texto ALT). Enlaces detectados: ${audit.linksCount || 0}.`
    },
    {
      nombre: "Captación y Conversión (CRO)",
      puntaje: audit.formCount > 0 ? "7.4/10" : "5.5/10",
      hallazgo: `Formularios detectados: ${audit.formCount}. Evaluar llamados a la acción visibles según ${tipo}.`
    },
    {
      nombre: "Analítica, Píxeles y Medición",
      puntaje: audit.tracking && audit.tracking.length > 0 ? "8.2/10" : "4.8/10",
      hallazgo: audit.tracking && audit.tracking.length > 0
        ? `Etiquetas detectadas: ${audit.tracking.join(", ")}.`
        : "No se detectan píxeles ni etiquetas de medición en el HTML inicial."
    },
    {
      nombre: "Alineación con el Tipo de Negocio",
      puntaje: "7.5/10",
      hallazgo: `Enfoque calibrado para ${tipo} y oferta "${payload.productoEstrella || "principal"}".`
    },
    {
      nombre: "Presencia en Canales Sociales",
      puntaje: "7.0/10",
      hallazgo: `Canales indicados: ${[payload.instagramUrl, payload.facebookUrl, payload.tiktokUrl, payload.linkedinUrl].filter(Boolean).length || 0} redes vinculadas.`
    },
    {
      nombre: "Relevancia Geográfica y Alcance",
      puntaje: "7.2/10",
      hallazgo: `Operación en ${zona} con alcance ${payload.alcanceMercado || "definido por el negocio"}.`
    },
    {
      nombre: "Oferta, Ticket y Margen",
      puntaje: "7.3/10",
      hallazgo: `Producto/servicio foco: ${payload.productoEstrella || "por especificar"} con meta a 90 días: ${payload.objetivoPrioritario || "crecimiento"}.`
    },
    {
      nombre: "Preparación para Escalar",
      puntaje: "7.1/10",
      hallazgo: "Requiere estandarizar medición de conversiones, seguimiento comercial y repetición de compra/contacto."
    }
  ];

  return {
    fuenteAnalisis: "AUDITORÍA WEB + 11 DIMENSIONES",
    resumenEjecutivo: `${nombre} (${tipo}) en ${zona} presenta oportunidades claras en su presencia digital, medición y conversión enfocadas en ${payload.objetivoPrioritario || "crecer de forma sostenible"}.`,
    enfoqueNegocio: [
      `Prioridad para ${tipo}: alinear la experiencia digital con "${payload.productoEstrella || "el producto o servicio principal"}" y reducir pasos hasta el contacto o compra.`,
      `Geografía y alcance: adaptar mensajes y disponibilidad a ${zona} (${payload.alcanceMercado || "alcance principal"}).`
    ],
    dimensiones11,
    plan306090: {
      dias30: [
        "Corregir etiquetas SEO (title/meta description), encabezados y textos ALT críticos.",
        "Instalar o verificar medición (GA4/GTM y píxeles) y formularios o botones de acción claros."
      ],
      dias60: [
        "Optimizar páginas clave de producto/servicio y coherencia con redes oficiales.",
        "Lanzar pruebas de mensajes, ofertas y seguimiento de prospectos/clientes."
      ],
      dias90: [
        "Escalar los canales y ofertas con mejor retorno y margen comprobado.",
        "Ajustar o detener acciones con bajo rendimiento según KPIs de decisión."
      ]
    },
    kpisDecision: {
      kpi30: "Avanzar si medición activa al 100% y tiempo/errores críticos resueltos; ajustar si la tasa de contacto inicial es baja.",
      kpi60: "Avanzar si costo por oportunidad/venta está dentro de meta; ajustar creativos/landing si se desvía.",
      kpi90: "Escalar si margen y conversión sostienen retorno positivo; frenar o reasignar presupuesto si no alcanzan el umbral."
    },
    agencia: {
      competidoresEscalonados: {
        micro: [
          `Actores locales directos en ${zona} compitiendo por cercanía, horario y atención inmediata.`
        ],
        meso: [
          `Jugadores regionales o de categoría similar en ${tipo} con mayor catálogo o pauta activa.`
        ],
        macro: [
          `Líderes o referentes nacionales/internacionales de ${tipo} que marcan estándares de experiencia y marca.`
        ]
      },
      inteligenciaComercial: [
        payload.senalesAgencia || `Monitorear señales de demanda, estacionalidad y expansión en ${tipo} (${zona}).`,
        "Detectar cambios de oferta, promociones o nuevas líneas en el sector."
      ],
      anuncios: [
        payload.enfoqueAnunciosAgencia || `Probar ángulos de anuncios centrados en "${payload.productoEstrella || "oferta principal"}" y prueba social.`,
        "Separar campañas de captación directa frente a remarketing de visitantes."
      ],
      outbound: [
        payload.enfoqueOutboundAgencia || `Definir prospección directa y alianzas alineadas con ${tipo}.`,
        "Estructurar guiones de contacto, seguimiento y agenda comercial."
      ]
    }
  };
}

async function generarReporteConGemini(payload, audit) {
  const base = construirReporteCompleto(payload, audit);
  if (!ai) return base;

  const prompt = `
Eres un director de agencia de marketing digital y estrategia de negocios.
Genera un diagnóstico completo en JSON válido (sin markdown ni \`\`\`) con esta estructura exacta:
{
  "resumenEjecutivo": "string",
  "enfoqueNegocio": ["string", "string"],
  "dimensiones11": [
    {"nombre": "string", "puntaje": "X.X/10", "hallazgo": "string"}
  ],
  "plan306090": {
    "dias30": ["string", "string"],
    "dias60": ["string", "string"],
    "dias90": ["string", "string"]
  },
  "kpisDecision": {
    "kpi30": "string (cuándo avanzar, ajustar o frenar)",
    "kpi60": "string (cuándo avanzar, ajustar o frenar)",
    "kpi90": "string (cuándo avanzar, ajustar o frenar)"
  },
  "agencia": {
    "competidoresEscalonados": {
      "micro": ["string"],
      "meso": ["string"],
      "macro": ["string"]
    },
    "inteligenciaComercial": ["string", "string"],
    "anuncios": ["string", "string"],
    "outbound": ["string", "string"]
  }
}

Reglas:
- "dimensiones11" DEBE contener exactamente 11 elementos bien diferenciados del sitio y del negocio.
- Si el perfil es "cliente", el reporte de negocio no debe hacer comparativas "vs" agresivas contra terceros.

Datos del formulario:
${JSON.stringify({ ...payload, captura: payload.captura ? { name: payload.captura.name, type: payload.captura.type } : null })}

Auditoría web:
${JSON.stringify(audit)}
`.trim();

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-lite",
      contents: prompt,
      config: { responseMimeType: "application/json" }
    });
    const parsed = JSON.parse((response.text || "").trim());
    return {
      fuenteAnalisis: "GEMINI AI · 11 DIMENSIONES + 30/60/90",
      resumenEjecutivo: parsed.resumenEjecutivo || base.resumenEjecutivo,
      enfoqueNegocio: Array.isArray(parsed.enfoqueNegocio) && parsed.enfoqueNegocio.length ? parsed.enfoqueNegocio : base.enfoqueNegocio,
      dimensiones11: Array.isArray(parsed.dimensiones11) && parsed.dimensiones11.length === 11
        ? parsed.dimensiones11
        : base.dimensiones11,
      plan306090: {
        dias30: (parsed.plan306090 && Array.isArray(parsed.plan306090.dias30) && parsed.plan306090.dias30.length) ? parsed.plan306090.dias30 : base.plan306090.dias30,
        dias60: (parsed.plan306090 && Array.isArray(parsed.plan306090.dias60) && parsed.plan306090.dias60.length) ? parsed.plan306090.dias60 : base.plan306090.dias60,
        dias90: (parsed.plan306090 && Array.isArray(parsed.plan306090.dias90) && parsed.plan306090.dias90.length) ? parsed.plan306090.dias90 : base.plan306090.dias90
      },
      kpisDecision: {
        kpi30: (parsed.kpisDecision && parsed.kpisDecision.kpi30) || base.kpisDecision.kpi30,
        kpi60: (parsed.kpisDecision && parsed.kpisDecision.kpi60) || base.kpisDecision.kpi60,
        kpi90: (parsed.kpisDecision && parsed.kpisDecision.kpi90) || base.kpisDecision.kpi90
      },
      agencia: {
        competidoresEscalonados: {
          micro: (parsed.agencia && parsed.agencia.competidoresEscalonados && parsed.agencia.competidoresEscalonados.micro) || base.agencia.competidoresEscalonados.micro,
          meso: (parsed.agencia && parsed.agencia.competidoresEscalonados && parsed.agencia.competidoresEscalonados.meso) || base.agencia.competidoresEscalonados.meso,
          macro: (parsed.agencia && parsed.agencia.competidoresEscalonados && parsed.agencia.competidoresEscalonados.macro) || base.agencia.competidoresEscalonados.macro
        },
        inteligenciaComercial: (parsed.agencia && parsed.agencia.inteligenciaComercial) || base.agencia.inteligenciaComercial,
        anuncios: (parsed.agencia && parsed.agencia.anuncios) || base.agencia.anuncios,
        outbound: (parsed.agencia && parsed.agencia.outbound) || base.agencia.outbound
      }
    };
  } catch (_err) {
    return base;
  }
}

app.get("/health", (_req, res) => {
  res.status(200).json({ ok: true, service: "global-web-audit-pro" });
});

app.post("/api/autollenar-web", async (req, res) => {
  try {
    const { urlSitioWeb } = req.body || {};
    if (!urlSitioWeb) {
      return res.status(400).json({ ok: false, error: "Ingresa una URL de sitio web." });
    }
    const audit = await auditarSitioWeb(urlSitioWeb);
    const autollenado = construirAutollenadoBase(audit);
    res.status(200).json({ ok: true, autollenado });
  } catch (err) {
    res.status(500).json({ ok: false, error: err && err.message ? err.message : "Error al analizar la web." });
  }
});

app.post("/api/diagnostico-negocio", async (req, res) => {
  try {
    const payload = req.body || {};
    const audit = await auditarSitioWeb(payload.urlSitioWeb);
    const autollenado = construirAutollenadoBase(audit);
    const payloadEnriquecido = {
      ...payload,
      nombreNegocio: payload.nombreNegocio || autollenado.nombreNegocio,
      tipoNegocio: payload.tipoNegocio || autollenado.tipoNegocio,
      ubicacionActual: payload.ubicacionActual || autollenado.ubicacionActual,
      productoEstrella: payload.productoEstrella || autollenado.productoEstrella,
      objetivoPrioritario: payload.objetivoPrioritario || autollenado.objetivoPrioritario,
      alcanceMercado: payload.alcanceMercado || autollenado.alcanceMercado,
      instagramUrl: payload.instagramUrl || autollenado.instagramUrl,
      facebookUrl: payload.facebookUrl || autollenado.facebookUrl,
      tiktokUrl: payload.tiktokUrl || autollenado.tiktokUrl,
      linkedinUrl: payload.linkedinUrl || autollenado.linkedinUrl
    };
    const reporte = await generarReporteConGemini(payloadEnriquecido, audit);
    res.status(200).json({ ok: true, autollenado, reporte });
  } catch (err) {
    res.status(500).json({ ok: false, error: err && err.message ? err.message : "Error interno." });
  }
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(publicDir, "index.html"));
});

app.listen(PORT, () => {
  console.log(`GLOBAL WEB AUDIT PRO escuchando en puerto ${PORT}`);
});