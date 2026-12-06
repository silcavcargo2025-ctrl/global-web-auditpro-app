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

async function auditarWebPropia(rawUrl) {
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
      headers: { "User-Agent": "Mozilla/5.0 (compatible; GlobalWebAuditPro/2.1)" }
    });
    const elapsedMs = Date.now() - inicio;
    const html = await resp.text();
    const $ = cheerio.load(html);

    const title = ($("title").first().text() || "").trim();
    const metaDescription = ($('meta[name="description"]').attr("content") || "").trim();
    const h1Count = $("h1").length;
    const h2Count = $("h2").length;
    const formCount = $("form").length;
    const imgTotal = $("img").length;
    const imgSinAlt = $("img").filter((_, el) => !($(el).attr("alt") || "").trim()).length;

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
      h1Count,
      h2Count,
      formCount,
      imgTotal,
      imgSinAlt,
      tracking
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

function construirReporteBase(payload, audit) {
  const nombre = payload.nombreNegocio || audit.urlConsultada || "Tu negocio";
  const tipo = payload.tipoNegocio || "Tienda / Retail";

  const hallazgosWeb = audit.accesible
    ? [
        `Sitio accesible (${audit.httpStatus}) con respuesta en ${audit.tiempoRespuestaMs} ms.`,
        `Título actual: "${audit.title || "Sin título"}" · Meta description: ${audit.metaDescription ? "Configurada" : "Faltante"}.`,
        `Estructura de encabezados: ${audit.h1Count} H1 y ${audit.h2Count} H2 · Formularios/CTAs: ${audit.formCount}.`,
        `Imágenes: ${audit.imgTotal} detectadas (${audit.imgSinAlt} sin texto alternativo ALT).`,
        `Medición: ${audit.tracking.length ? audit.tracking.join(", ") : "Sin píxeles o etiquetas detectadas en el HTML"}.`
      ]
    : [
        `No se pudo leer el HTML directamente (${audit.motivo || "sin acceso"}).`,
        "Verifica disponibilidad HTTPS, velocidad de carga y etiquetas SEO básicas en el sitio."
      ];

  const enfoquePorTipo = {
    "Tienda / Retail": [
      "Claridad de catálogo, disponibilidad, promociones y fricción mínima hasta el checkout o contacto.",
      "Optimización de fichas de producto, confianza de compra y recompra de clientes actuales."
    ],
    "Spa / Bienestar / Clínica": [
      "Facilidad para agendar citas, confianza profesional, claridad de servicios/tratamientos y prueba social.",
      "Seguimiento post-visita para fidelización y paquetes recurrentes."
    ],
    "Productor / Agro / Manufactura": [
      "Presentación clara de ficha técnica, capacidad productiva, estándares de calidad y canales de cotización directa.",
      "Estandarización de información de producto y trazabilidad para compradores o distribuidores."
    ],
    "Restaurante / Cafetería / Alimentos": [
      "Carta/menú claro, pedidos directos o reservas rápidas y consistencia visual en redes locales.",
      "Ofertas de recurrencia y fidelización en zona de cobertura."
    ],
    "Logística / Carga / Courier": [
      "Claridad de rutas, tipos de envío, tiempos estimados y cotización rápida sin fricción.",
      "Seguimiento de solicitudes y comunicación clara de requisitos operativos."
    ],
    "Servicios Profesionales / B2B": [
      "Propuesta de valor clara, casos o respaldo profesional y llamado a la acción directo para diagnóstico o cotización.",
      "Alineación entre sitio web, LinkedIn y canales de contacto comercial."
    ]
  };

  const enfoqueNegocio = enfoquePorTipo[tipo] || [
    `Diagnóstico adaptado a ${tipo} para "${payload.productoEstrella || "tu oferta principal"}".`,
    `Alineación del mensaje con tu ubicación (${payload.ubicacionActual || "actual"}) y meta a 90 días (${payload.objetivoPrioritario || "crecimiento"}).`
  ];

  return {
    fuenteAnalisis: "AUDITORÍA WEB DEL NEGOCIO",
    resumenEjecutivo: `${nombre} (${tipo}) tiene un diagnóstico enfocado en su propia operación y presencia digital${payload.objetivoPrioritario ? `, priorizando: ${payload.objetivoPrioritario}` : ""}.`,
    auditoriaWeb: hallazgosWeb,
    enfoqueNegocio,
    plan90Dias: [
      "Días 1–30: Corregir SEO básico, claridad de propuesta en portada y medición de conversiones propias.",
      "Días 31–60: Mejorar recorridos de contacto/compra/reserva y coherencia en los canales oficiales del negocio.",
      "Días 61–90: Revisar métricas de conversión, ajustar ofertas principales y sostener los procesos que mejor respondan."
    ]
  };
}

async function generarConGemini(payload, audit) {
  const base = construirReporteBase(payload, audit);
  if (!ai) return base;

  const prompt = `
Eres un consultor de negocio y auditoría digital. Analiza ÚNICAMENTE el negocio del usuario según su tipo de negocio (NO hagas comparativas "vs" con terceros en el reporte del cliente).
Responde SOLO en JSON válido con este formato exacto:
{
  "resumenEjecutivo": "string",
  "auditoriaWeb": ["string", "string", "string"],
  "enfoqueNegocio": ["string", "string", "string"],
  "plan90Dias": ["string días 1-30", "string días 31-60", "string días 61-90"]
}

Datos del negocio:
${JSON.stringify({
    nombreNegocio: payload.nombreNegocio,
    tipoNegocio: payload.tipoNegocio,
    urlSitioWeb: payload.urlSitioWeb,
    ubicacionActual: payload.ubicacionActual,
    productoEstrella: payload.productoEstrella,
    objetivoPrioritario: payload.objetivoPrioritario,
    alcanceMercado: payload.alcanceMercado,
    canales: {
      instagram: payload.instagramUrl,
      facebook: payload.facebookUrl,
      tiktok: payload.tiktokUrl,
      linkedin: payload.linkedinUrl
    }
  })}

Auditoría web técnica:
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
      fuenteAnalisis: "GEMINI AI · NEGOCIO PROPIO",
      resumenEjecutivo: parsed.resumenEjecutivo || base.resumenEjecutivo,
      auditoriaWeb: Array.isArray(parsed.auditoriaWeb) && parsed.auditoriaWeb.length ? parsed.auditoriaWeb : base.auditoriaWeb,
      enfoqueNegocio: Array.isArray(parsed.enfoqueNegocio) && parsed.enfoqueNegocio.length ? parsed.enfoqueNegocio : base.enfoqueNegocio,
      plan90Dias: Array.isArray(parsed.plan90Dias) && parsed.plan90Dias.length ? parsed.plan90Dias : base.plan90Dias
    };
  } catch (_err) {
    return base;
  }
}

app.get("/health", (_req, res) => {
  res.status(200).json({ ok: true, service: "global-web-audit-pro" });
});

app.post("/api/diagnostico-negocio", async (req, res) => {
  try {
    const payload = req.body || {};
    const audit = await auditarWebPropia(payload.urlSitioWeb);
    const reporte = await generarConGemini(payload, audit);
    res.status(200).json({ ok: true, reporte });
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