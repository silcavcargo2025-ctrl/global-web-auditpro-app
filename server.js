require("dotenv").config();
const path = require("path");
const express = require("express");
const cors = require("cors");
const cheerio = require("cheerio");
const { GoogleGenAI } = require("@google/genai");

const app = express();
const PORT = process.env.PORT || 3000;
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash-lite";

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
      headers: { "User-Agent": "Mozilla/5.0 (compatible; GlobalWebAuditPro/4.0)" }
    });
    const elapsedMs = Date.now() - inicio;
    const html = await resp.text();
    const \$ = cheerio.load(html);

    const title = (\$("title").first().text() || "").trim();
    const metaDescription = (\$('meta[name="description"]').attr("content") || "").trim();
    const h1 = $("h1").map((_, el) => $(el).text().trim()).get().filter(Boolean).slice(0, 3);
    const h2Count = \$("h2").length;
    const formCount = \$("form").length;
    const imgTotal = \$("img").length;
    const imgSinAlt = $("img").filter((_, el) => !($(el).attr("alt") || "").trim()).length;

    const hrefs = \$("a[href]")
      .map((_, el) => (\$(el).attr("href") || "").trim())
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
      h1Count: \$("h1").length,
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
  if (
    blob.includes("cargo") ||
    blob.includes("courier") ||
    blob.includes("logistica") ||
    blob.includes("envio") ||
    blob.includes("flete") ||
    blob.includes("aduana")
  ) {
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

  const tipoNegocio = inferirTipoNegocio(
    `${audit.title || ""} ${audit.metaDescription || ""} ${(audit.h1Sample || []).join(" ")}`,
    audit.urlConsultada || ""
  );

  return {
    nombreNegocio: nombreInferido,
    tipoNegocio,
    ubicacionActual: "",
    productoEstrella:
      (audit.h1Sample && audit.h1Sample[0]) || audit.metaDescription || `Oferta principal de ${nombreInferido}`,
    objetivoPrioritario: "",
    alcanceMercado: "",
    instagramUrl: (audit.redesDetectadas && audit.redesDetectadas.instagramUrl) || "",
    facebookUrl: (audit.redesDetectadas && audit.redesDetectadas.facebookUrl) || "",
    tiktokUrl: (audit.redesDetectadas && audit.redesDetectadas.tiktokUrl) || "",
    linkedinUrl: (audit.redesDetectadas && audit.redesDetect