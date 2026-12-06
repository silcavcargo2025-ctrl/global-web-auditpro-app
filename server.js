require('dotenv').config();
const express = require('express');
const cors = require('cors');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '6mb' }));
app.use(express.static('public'));

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const AUDIT_CACHE = new Map();
const CACHE_TTL_MS = 1000 * 60 * 60 * 24;

function normalizeUrl(input) {
  let u = String(input || '').trim();
  if (!u) return '';
  if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
  return u;
}

function getCacheKey(payload) {
  return crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        url: payload.url,
        sector: payload.sector,
        clientTier: payload.clientTier,
        lang: payload.lang,
        roleLine: payload.roleLine,
        impoExpoType: payload.impoExpoType,
        enableRadar: payload.enableRadar,
        customSignals: payload.customSignals,
        competitors: payload.competitors,
        socials: payload.socials,
        context: payload.context
      })
    )
    .digest('hex');
}

async function fetchPageSignals(targetUrl) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(targetUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; GlobalWebAuditBot/2.3; +https://globalwebaudit.local)'
      }
    });
    const html = await res.text();
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const metaDescMatch = html.match(
      /<meta[^>]*name=["']description["'][^>]*content=["']([^"']*)["']/i
    );
    const h1Matches = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) =>
      m[1].replace(/<[^>]+>/g, '').trim()
    );
    const textSnippet = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 2600);

    return {
      reachable: true,
      statusCode: res.status,
      isHttps: targetUrl.startsWith('https://'),
      title: titleMatch ? titleMatch[1].trim() : '',
      metaDescription: metaDescMatch ? metaDescMatch[1].trim() : '',
      h1Count: h1Matches.length,
      h1Sample: h1Matches.slice(0, 3),
      textSnippet
    };
  } catch (err) {
    return {
      reachable: false,
      statusCode: null,
      isHttps: targetUrl.startsWith('https://'),
      title: '',
      metaDescription: '',
      h1Count: 0,
      h1Sample: [],
      textSnippet: '',
      fetchError: err.message
    };
  } finally {
    clearTimeout(timer);
  }
}

async function callGeminiWithRetry(promptText, imageDataUrl, retries = 2) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;
  const parts = [{ text: promptText }];

  if (imageDataUrl && /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(imageDataUrl)) {
    const match = imageDataUrl.match(/^data:(image\/[a-zA-Z]+);base64,(.+)$/);
    if (match) {
      parts.push({
        inlineData: {
          mimeType: match[1],
          data: match[2]
        }
      });
    }
  }

  for (let attempt = 0; attempt <= retries; attempt++) {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: {
          temperature: 0.35,
          responseMimeType: 'application/json'
        }
      })
    });

    if (response.ok) {
      const data = await response.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      return JSON.parse(rawText);
    }

    if ((response.status === 429 || response.status >= 500) && attempt < retries) {
      await new Promise((r) => setTimeout(r, 1200 * (attempt + 1)));
      continue;
    }

    const errBody = await response.text();
    throw new Error(`Gemini API error (${response.status}): ${errBody}`);
  }
}

app.post('/api/audit', async (req, res) => {
  try {
    if (!GEMINI_API_KEY) {
      return res.status(500).json({ error: 'Falta GEMINI_API_KEY en las variables de entorno.' });
    }

    const url = normalizeUrl(req.body?.url);
    if (!url) {
      return res.status(400).json({ error: 'Debes ingresar una URL válida para auditar.' });
    }

    const sector = String(req.body?.sector || 'General / Automático').trim();
    const clientTier = String(req.body?.clientTier || 'PyME').trim();
    const lang = req.body?.lang === 'en' ? 'en' : 'es';
    const roleLine = String(req.body?.roleLine || 'Agencia & Estrategia').trim();
    const impoExpoType = String(req.body?.impoExpoType || 'No aplica / Solo local').trim();
    const enableRadar = Boolean(req.body?.enableRadar);
    const customSignals = Array.isArray(req.body?.customSignals)
      ? req.body.customSignals.map((s) => String(s).trim()).filter(Boolean)
      : [];
    const competitors = Array.isArray(req.body?.competitors)
      ? req.body.competitors.map((c) => normalizeUrl(c)).filter(Boolean)
      : [];
    const socials = req.body?.socials || {};
    const context = req.body?.context || {};
    const visualEvidence = req.body?.visualEvidence || '';

    const cacheKey = getCacheKey({
      url,
      sector,
      clientTier,
      lang,
      roleLine,
      impoExpoType,
      enableRadar,
      customSignals,
      competitors,
      socials,
      context
    });

    const cached = AUDIT_CACHE.get(cacheKey);
    if (cached && Date.now() - cached.ts < CACHE_TTL_MS && !visualEvidence) {
      return res.json({ ...cached.payload, fromCache: true });
    }

    const pageSignals = await fetchPageSignals(url);

    const outputLangInstruction =
      lang === 'en'
        ? 'Write ALL text values inside the JSON in clear, executive English.'
        : 'Escribe TODOS los valores de texto dentro del JSON en español claro y ejecutivo.';

    const prompt = `
Eres el motor analítico de GLOBAL WEB AUDIT PRO para una plataforma dual: Front Cliente y Front Global de Agencia (con enfoque en marketing digital, analítica, IA empresarial, MBA, supply chain y comercio exterior).
${outputLangInstruction}
Responde EXCLUSIVAMENTE con un JSON válido (sin markdown ni texto extra).
No uses "N/A" en ningún campo. Adapta el tono, profundidad y recomendaciones al tipo de cliente (${clientTier}: Local / PyME / Gran Empresa), al rol/línea seleccionado y al tipo de operación Impo/Expo.

Configuración y datos:
- URL principal: ${url}
- Sector seleccionado: ${sector}
- Perfil / tamaño del cliente: ${clientTier}
- Rol / Línea de interacción: ${roleLine}
- Módulo Importación/Exportación: ${impoExpoType}
- Radar de Compradores/Vendedores y Señales activo: ${enableRadar ? 'Sí' : 'No'}
- Señales personalizadas ingresadas: ${customSignals.length ? customSignals.join(' | ') : 'Ninguna adicional'}
- Competidores indicados: ${competitors.length ? competitors.join(', ') : 'Sugerir automáticamente'}
- Redes sociales: ${JSON.stringify(socials)}
- Contexto del cliente: ${JSON.stringify(context)}
- Evidencia visual adjunta: ${visualEvidence ? 'Sí (analiza la imagen adjunta)' : 'No'}
- Señales técnicas web: ${JSON.stringify(pageSignals)}

Devuelve exactamente este JSON:
{
  "detectedSector": "Sector/nicho específico detectado",
  "audit": {
    "globalWebScore": 72,
    "nivelActualEtiqueta": "Bueno",
    "mensajeMeta": "Meta recomendada: alcanzar 85+/100 frente a la competencia",
    "resumenEjecutivo": "...",
    "perfilDetectado": {
      "nicho": "...",
      "tamanoEstimado": "${clientTier}",
      "modeloComercial": "..."
    },
    "pilaresComerciales": {
      "googleBusqueda": { "subtitulo": "...", "puntaje": 28, "maximo": 40, "diagnostico": "...", "mejora": "..." },
      "sitioConversion": { "subtitulo": "...", "puntaje": 18, "maximo": 25, "diagnostico": "...", "mejora": "..." },
      "visibilidadIA": { "subtitulo": "...", "puntaje": 20, "maximo": 35, "diagnostico": "...", "mejora": "..." }
    },
    "consultasClienteEscenario": [
      { "consulta": "...", "estadoPreparacion": "...", "queFaltaParaSerRecomendado": "..." }
    ],
    "kpisDecision": {
      "brechaVsCompetencia": "...",
      "croReadinessScore": 70,
      "aiVisibilityScore": 65,
      "higieneTecnicaScore": 75,
      "ventajaCompetitivaPrincipal": "...",
      "riesgoComercialPrincipal": "..."
    },
    "georradarExpansion": {
      "alcanceActual": "...",
      "recomendacionExpansion": "...",
      "hastaDondeLlegar": "...",
      "criterioOperativoLogistico": "..."
    },
    "analisisRedesVisual": {
      "resumenCanales": "...",
      "hallazgoVisual": "..."
    },
    "competenciaCercana": {
      "micro": [{ "nombre": "...", "url": "...", "motivoCercania": "...", "fortalezaObservada": "..." }],
      "meso": [{ "nombre": "...", "url": "...", "motivoCercania": "...", "fortalezaObservada": "..." }],
      "macro": [{ "nombre": "...", "url": "...", "motivoCercania": "...", "benchmarkAImitar": "..." }],
      "comparativaDirecta": [
        { "sitio": "URL o nombre", "nivel": "Principal", "scoreEstimado": 72, "fortalezaClave": "...", "brechaFrenteAPrincipal": "Sitio base evaluado" }
      ]
    },
    "anunciosCompetencia": [
      {
        "plataforma": "Meta / Google / TikTok / LinkedIn",
        "competidor": "...",
        "linkReferencia": "...",
        "palabraClaveOAngulo": "...",
        "mesesActivoEstimado": "...",
        "anguloYGuion": "...",
        "cpcEstimado": "...",
        "porQueFunciona": "..."
      }
    ],
    "productosPromocionesCompetencia": [
      {
        "competidor": "...",
        "productoOGancho": "...",
        "promocionDetectada": "...",
        "enfoqueMargenYOperacion": "..."
      }
    ],
    "senalesOutbound": [
      {
        "cuentaObjetivo": "...",
        "senalDetectada": "...",
        "puntajeOportunidad": 88,
        "canalContacto": "LinkedIn DM / Email en frío / Video Loom / Llamada asistida IA",
        "mensajePropuesto": "...",
        "siguientePasoAgenda": "..."
      }
    ],
    "asesoriaImpoExpo": {
      "aplica": true,
      "perfilCliente": "...",
      "viabilidadYEnfoque": "...",
      "pasosClave": "..."
    },
    "dimensiones": [
      { "nombre": "Dimensión", "peso": "10%", "puntaje": 70, "vsCompetencia": "...", "hallazgo": "...", "accionRecomendada": "..." }
    ],
    "matrizPrioridad": [
      { "mejora": "...", "cuadrante": "Quick Win / Proyecto Estratégico", "impacto": "Alto", "esfuerzo": "Bajo", "horizonte": "7-14 días" }
    ]
  }
}
`;

    const auditJson = await callGeminiWithRetry(prompt, visualEvidence);
    const payload = {
      url,
      sector,
      clientTier,
      lang,
      roleLine,
      impoExpoType,
      enableRadar,
      detectedSector: auditJson.detectedSector || auditJson?.audit?.perfilDetectado?.nicho || sector,
      generatedAt: new Date().toISOString(),
      fromCache: false,
      audit: auditJson.audit || auditJson
    };

    if (!visualEvidence) {
      AUDIT_CACHE.set(cacheKey, { ts: Date.now(), payload });
    }

    return res.json(payload);
  } catch (err) {
    console.error('Audit error:', err);
    return res.status(500).json({
      error: 'No se pudo completar el análisis en este momento.',
      details: err.message
    });
  }
});

app.listen(PORT, () => {
  console.log(`GLOBAL WEB AUDIT PRO running on port ${PORT}`);
});