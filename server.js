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

function normalizarSitioUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return "";
  const limpia = rawUrl.trim();
  if (!limpia) return "";
  if (/^https?:\/\//i.test(limpia)) return limpia;
  return `https://${limpia}`;
}

async function auditarSitioWebReal(rawUrl) {
  const urlObjetivo = normalizarSitioUrl(rawUrl);
  if (!urlObjetivo) {
    return {
      urlConsultada: "",
      accesible: false,
      motivo: "No se ingresó URL del sitio web."
    };
  }

  const inicio = Date.now();
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetch(urlObjetivo, {
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; GlobalWebAuditPro/1.3; +https://render.com)"
      }
    });
    const elapsedMs = Date.now() - inicio;
    const html = await response.text();
    const $ = cheerio.load(html);

    const title = ($("title").first().text() || "").trim();
    const metaDescription = ($('meta[name="description"]').attr("content") || "").trim();
    const canonical = ($('link[rel="canonical"]').attr("href") || "").trim();
    const h1List = $("h1")
      .map((_, el) => $(el).text().trim())
      .get()
      .filter(Boolean)
      .slice(0, 5);
    const h2List = $("h2")
      .map((_, el) => $(el).text().trim())
      .get()
      .filter(Boolean)
      .slice(0, 6);

    const ogTitle = ($('meta[property="og:title"]').attr("content") || "").trim();
    const ogDescription = ($('meta[property="og:description"]').attr("content") || "").trim();
    const formCount = $("form").length;
    const imgTotal = $("img").length;
    const imgSinAlt = $("img")
      .filter((_, el) => !($(el).attr("alt") || "").trim())
      .length;

    const hrefs = $("a[href]")
      .map((_, el) => ($(el).attr("href") || "").trim())
      .get()
      .filter(Boolean);

    const redesDetectadasEnHtml = [];
    const dominiosRedes = [
      ["Instagram", "instagram.com"],
      ["Facebook", "facebook.com"],
      ["TikTok", "tiktok.com"],
      ["LinkedIn", "linkedin.com"],
      ["YouTube", "youtube.com"],
      ["WhatsApp", "wa.me"]
    ];
    for (const [red, dominio] of dominiosRedes) {
      if (hrefs.some((h) => h.toLowerCase().includes(dominio))) {
        redesDetectadasEnHtml.push(red);
      }
    }

    const htmlLower = html.toLowerCase();
    const trackingDetectado = [];
    if (htmlLower.includes("googletagmanager.com") || htmlLower.includes("gtag(")) {
      trackingDetectado.push("Google Analytics / GTM");
    }
    if (htmlLower.includes("connect.facebook.net") || htmlLower.includes("fbq(")) {
      trackingDetectado.push("Meta Pixel");
    }
    if (htmlLower.includes("analytics.tiktok.com") || htmlLower.includes("ttq.")) {
      trackingDetectado.push("TikTok Pixel");
    }

    return {
      urlConsultada: response.url || urlObjetivo,
      accesible: response.ok,
      httpStatus: response.status,
      tiempoRespuestaMs: elapsedMs,
      title,
      metaDescription,
      canonical,
      h1Count: $("h1").length,
      h1Sample: h1List,
      h2Count: $("h2").length,
      h2Sample: h2List,
      openGraph: { ogTitle, ogDescription },
      formCount,
      linksCount: hrefs.length,
      imgTotal,
      imgSinAlt,
      redesDetectadasEnHtml,
      trackingDetectado
    };
  } catch (err) {
    return {
      urlConsultada: urlObjetivo,
      accesible: false,
      tiempoRespuestaMs: Date.now() - inicio,
      motivo: err && err.name === "AbortError"
        ? "Tiempo de espera agotado al consultar el sitio web."
        : `No se pudo descargar el HTML del sitio (${err && err.message ? err.message : "error de red"}).`
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

function construirReporteRespaldo(payload, audit) {
  const sitio = audit.urlConsultada || payload.urlSitioWeb || "el negocio";
  const hallazgosWeb = audit.accesible
    ? [
        `Sitio accesible (${audit.httpStatus}) en ${audit.tiempoRespuestaMs} ms.`,
        `Título actual: "${audit.title || "Sin etiqueta <title>"}" · Meta description: ${audit.metaDescription ? "Presente" : "Ausente"}.`,
        `Encabezados H1 detectados: ${audit.h1Count} (${audit.h1Sample.join(" | ") || "sin H1"}) y H2: ${audit.h2Count}.`,
        `Formularios: ${audit.formCount} · Enlaces: ${audit.linksCount} · Imágenes sin texto ALT: ${audit.imgSinAlt} de ${audit.imgTotal}.`,
        `Etiquetas de medición detectadas: ${audit.trackingDetectado.length ? audit.trackingDetectado.join(", ") : "Ninguna visible en HTML"}.`
      ]
    : [
        `No se pudo completar la lectura directa de ${sitio}: ${audit.motivo || "acceso restringido o sin URL"}.`,
        "Conviene verificar disponibilidad HTTPS, tiempos de carga y etiquetas SEO/Open Graph en el servidor."
      ];

  const canalesIngresados = [
    payload.instagramUrl && `Instagram (${payload.instagramUrl})`,
    payload.facebookUrl && `Facebook (${payload.facebookUrl})`,
    payload.tiktokUrl && `TikTok (${payload.tiktokUrl})`,
    payload.linkedinUrl && `LinkedIn (${payload.linkedinUrl})`
  ].filter(Boolean);

  return {
    fuenteAnalisis: "AUDITORÍA WEB REAL + DIAGNÓSTICO ESTRUCTURADO",
    resumenEjecutivo: `Diagnóstico para ${sitio} (${payload.tipoCliente} · ${payload.giroSector}) con enfoque en ${payload.ubicacionActual || "ubicación actual"} hacia ${payload.alcanceMercado || "el mercado objetivo"}. Objetivo a 90 días: ${payload.objetivoPrioritario || "crecimiento comercial y conversión"}.`,
    auditoriaWeb: hallazgosWeb,
    radarOportunidades: [
      `Modo Radar: ${payload.radarCompradores}.`,
      `Señales activas: ${[payload.senalesSugeridas, payload.senalesPersonalizadas].filter(Boolean).join(" · ")}.`,
      `Competidores / referentes: ${[payload.competidorUno, payload.competidorDos].filter(Boolean).join(" y ") || "Sugerencia automática según sector y zona"}.`,
      `Canales sociales ingresados: ${canalesIngresados.length ? canalesIngresados.join(", ") : "No especificados"}.`
    ],
    comercioExterior: [
      `Módulo seleccionado: ${payload.moduloImpoExpo}.`,
      `Producto estrella / margen: ${payload.productoEstrella || "Por precisar"}.`,
      "Revisar requisitos documentales, costos logísticos puerta a puerta y márgenes netos antes de escalar."
    ],
    plan90Dias: [
      "Días 1–30: Corregir puntos críticos de SEO técnico, etiquetas meta/H1, claridad de propuesta y medición (píxeles/analítica).",
      "Días 31–60: Activar campañas y prospección alineadas con las señales comerciales, competidores y redes prioritarias.",
      "Días 61–90: Optimizar oferta del producto estrella, seguimiento comercial y expansión según métricas de conversión."
    ]
  };
}

async function generarAnalisisConGemini(payload, audit) {
  if (!ai) {
    return construirReporteRespaldo(payload, audit);
  }

  const prompt = `
Eres un consultor senior de auditoría web, marketing digital, estrategia comercial y comercio exterior.
Analiza los datos reales de auditoría web y el perfil del cliente, y responde ÚNICAMENTE en JSON válido (sin markdown ni bloques \`\`\`) con esta estructura exacta:
{
  "resumenEjecutivo": "string claro y directo en español (3-4 oraciones)",
  "auditoriaWeb": ["string con hallazgo real 1", "string con hallazgo real 2", "string con hallazgo real 3", "string con hallazgo real 4"],
  "radarOportunidades": ["string oportunidad/señal 1", "string oportunidad/señal 2", "string canales y competencia"],
  "comercioExterior": ["string sobre impo/expo, producto estrella y márgenes"],
  "plan90Dias": ["string accion dias 1-30", "string accion dias 31-60", "string accion dias 61-90"]
}

Datos del cliente:
${JSON.stringify({ ...payload, captura: payload.captura ? { name: payload.captura.name, type: payload.captura.type } : null })}

Datos reales de auditoría web (HTTP + HTML):
${JSON.stringify(audit)}
`.trim();

  const parts = [{ text: prompt }];

  if (payload.captura && payload.captura.dataUrl && typeof payload.captura.dataUrl === "string") {
    const match = payload.captura.dataUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (match) {
      parts.push({
        inlineData: {
          mimeType: match[1],
          data: match[2]
        }
      });
    }
  }

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: parts,
      config: {
        responseMimeType: "application/json"
      }
    });

    const rawText = (response.text || "").trim();
    const parsed = JSON.parse(rawText);

    return {
      fuenteAnalisis: "GEMINI AI + AUDITORÍA WEB REAL",
      resumenEjecutivo: parsed.resumenEjecutivo || construirReporteRespaldo(payload, audit).resumenEjecutivo,
      auditoriaWeb: Array.isArray(parsed.auditoriaWeb) ? parsed.auditoriaWeb : construirReporteRespaldo(payload, audit).auditoriaWeb,
      radarOportunidades: Array.isArray(parsed.radarOportunidades) ? parsed.radarOportunidades : construirReporteRespaldo(payload, audit).radarOportunidades,
      comercioExterior: Array.isArray(parsed.comercioExterior) ? parsed.comercioExterior : construirReporteRespaldo(payload, audit).comercioExterior,
      plan90Dias: Array.isArray(parsed.plan90Dias) ? parsed.plan90Dias : construirReporteRespaldo(payload, audit).plan90Dias
    };
  } catch (err) {
    const fallback = construirReporteRespaldo(payload, audit);
    return {
      ...fallback,
      fuenteAnalisis: "AUDITORÍA WEB REAL (RESPALDO LOCAL)",
      resumenEjecutivo: `${fallback.resumenEjecutivo} (Nota: Gemini no respondió en esta llamada: ${err && err.message ? err.message : "error de API"}).`
    };
  }
}

app.get("/health", (_req, res) => {
  res.status(200).json({
    ok: true,
    service: "global-web-audit-pro",
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY)
  });
});

app.post("/api/diagnostico-integral", async (req, res) => {
  try {
    const payload = req.body || {};
    const auditoriaWebTecnica = await auditarSitioWebReal(payload.urlSitioWeb);
    const reporte = await generarAnalisisConGemini(payload, auditoriaWebTecnica);

    res.status(200).json({
      ok: true,
      auditoriaWebTecnica,
      reporte
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err && err.message ? err.message : "Error interno al generar el diagnóstico."
    });
  }
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(publicDir, "index.html"));
});

app.listen(PORT, () => {
  console.log(`GLOBAL WEB AUDIT PRO escuchando en el puerto ${PORT}`);
});