const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 10000;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Caché en memoria (24 horas) para ahorrar cuota de API gratuita
const auditCache = new Map();
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

function normalizeUrl(input) {
  let raw = (input || '').trim();
  if (!raw) return '';
  if (!/^https?:\/\//i.test(raw)) {
    raw = `https://${raw}`;
  }
  const parsed = new URL(raw);
  return parsed.toString();
}

function extractSignalsFromHtml(html, url) {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : '';

  const descMatch =
    html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([\s\S]*?)["'][^>]*>/i) ||
    html.match(/<meta[^>]*content=["']([\s\S]*?)["'][^>]*name=["']description["'][^>]*>/i);
  const metaDescription = descMatch ? descMatch[1].replace(/\s+/g, ' ').trim() : '';

  const langMatch = html.match(/<html[^>]*lang=["']([^"']+)["'][^>]*>/i);
  const lang = langMatch ? langMatch[1].trim() : '';

  const hasViewport = /<meta[^>]*name=["']viewport["']/i.test(html);
  const hasCanonical = /<link[^>]*rel=["']canonical["']/i.test(html);
  const hasJsonLd = /<script[^>]*type=["']application\/ld\+json["']/i.test(html);

  const h1Matches = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) =>
    m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
  );
  const h2Matches = [...html.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/gi)].map((m) =>
    m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
  );

  const imgTags = [...html.matchAll(/<img\b[^>]*>/gi)];
  const totalImages = imgTags.length;
  const imagesWithAlt = imgTags.filter((m) => /\balt=["'][^"']*["']/i.test(m[0])).length;

  const ctaMatches = [...html.matchAll(/<(?:a|button)[^>]*>([\s\S]*?)<\/(?:a|button)>/gi)]
    .map((m) => m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())
    .filter((txt) =>
      /(cotiz|compra|reser|agend|contact|prueba|empiez|solic|descarg|suscr|ver más|mas info|más info|whatsapp|comprar|get started|book|quote|sign up)/i.test(
        txt
      )
    )
    .slice(0, 8);

  const bodyText = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const wordCount = bodyText ? bodyText.split(' ').length : 0;

  return {
    url,
    https: url.startsWith('https://'),
    title,
    metaDescription,
    lang,
    hasViewport,
    hasCanonical,
    hasJsonLd,
    h1Count: h1Matches.length,
    h1Samples: h1Matches.slice(0, 4),
    h2Count: h2Matches.length,
    h2Samples: h2Matches.slice(0, 6),
    totalImages,
    imagesWithAlt,
    ctaSamples: ctaMatches,
    wordCount,
    textExcerpt: bodyText.slice(0, 1800),
  };
}

async function fetchPageSignals(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; GlobalWebAuditProBot/1.2)',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    if (!res.ok) {
      return {
        url,
        reachable: false,
        httpStatus: res.status,
        error: `HTTP ${res.status}`,
      };
    }
    const html = await res.text();
    return {
      reachable: true,
      httpStatus: res.status,
      ...extractSignalsFromHtml(html, url),
    };
  } catch (err) {
    return {
      url,
      reachable: false,
      error: err.name === 'AbortError' ? 'Tiempo de espera agotado' : err.message,
    };
  } finally {
    clearTimeout(timeout);
  }
}

app.post('/api/audit', async (req, res) => {
  try {
    if (!GEMINI_API_KEY) {
      return res.status(500).json({
        error: 'Falta configurar GEMINI_API_KEY en las variables de entorno de Render.',
      });
    }

    const normalizedMainUrl = normalizeUrl(req.body.url);
    if (!normalizedMainUrl) {
      return res.status(400).json({ error: 'Ingresa una URL válida para analizar.' });
    }

    const sector = (req.body.sector || 'General / Automático').trim();
    const rawCompetitors = Array.isArray(req.body.competitors)
      ? req.body.competitors.map(normalizeUrl).filter(Boolean).slice(0, 2)
      : [];

    const cacheKey = `${normalizedMainUrl}|${sector}|${rawCompetitors.join(',')}`;
    const cached = auditCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return res.json({ ...cached.data, fromCache: true });
    }

    const [mainSignals, ...competitorSignals] = await Promise.all([
      fetchPageSignals(normalizedMainUrl),
      ...rawCompetitors.map((cUrl) => fetchPageSignals(cUrl)),
    ]);

    const prompt = `
Eres un consultor senior en estrategia digital, UX, CRO, SEO técnico, visibilidad en motores de IA (AEO/GEO) e inteligencia competitiva.
Evalúa el sitio web principal bajo la metodología GLOBAL WEB AUDIT PRO (11 dimensiones ponderadas de 0 a 100), incluyendo:
1) Detección precisa del sector y nicho del negocio.
2) Tres pilares ejecutivos de negocio: "Te encuentran en Google" (búsqueda y presencia local/orgánica), "Tu web convierte / agenda" (captación y conversión) y "La IA te recomienda" (visibilidad en respuestas de IA / AEO / GEO).
3) Búsqueda y análisis de competencia cercana escalada de lo MICRO a lo MACRO.
4) KPIs accionables para toma de decisiones frente a competencia y mercado.
5) Consultas reales de cliente para búsqueda/IA y plan priorizado de mejoras.

Reglas estrictas:
- Responde ÚNICAMENTE en español y en formato JSON válido (sin markdown ni bloques de código).
- Nunca escribas "N/A" ni dejes vacíos los campos de texto; usa siempre descripciones claras y útiles.
- Cuando "Sector indicado" sea "General / Automático", identifica con precisión el sector real del negocio en "perfilDetectado.nicho" analizando la URL, el título, encabezados, textos y competidores. Nunca uses "General / Automático" como nicho detectado.
- No inventes métricas privadas de tráfico o visitas reales ejecutadas; presenta las consultas de cliente como escenarios diagnósticos típicos del sector y mercado para evaluar preparación de visibilidad.
- Para la competencia cercana, clasifica en tres niveles:
  * "micro": competencia directa muy cercana (mismo nicho/oferta y ubicación/mercado o segmento similar).
  * "meso": competencia regional o alternativa de solución (mismo país/región o enfoque similar).
  * "macro": referentes líderes de la industria/mercado (benchmarks de alto estándar).
- En "comparativaDirecta" incluye SIEMPRE el sitio principal y a TODOS los competidores listados en "micro", "meso" y "macro" (sin omitir ninguno), asignando a cada uno un "scoreEstimado" coherente (0 a 100), su nivel ("Principal", "Micro", "Meso" o "Macro"), su fortaleza clave y su brecha frente al sitio principal.

Devuelve exactamente esta estructura JSON:
{
  "globalWebScore": 0,
  "nivelActualEtiqueta": "Básico | Intermedio | Bueno | Excelente",
  "mensajeMeta": "string",
  "resumenEjecutivo": "string",
  "perfilDetectado": {
    "nicho": "string",
    "mercadoGeografico": "string",
    "propuestaValorDetectada": "string"
  },
  "pilaresComerciales": {
    "googleBusqueda": {
      "puntaje": 0,
      "maximo": 40,
      "subtitulo": "Búsqueda orgánica y presencia local",
      "diagnostico": "string",
      "mejora": "string"
    },
    "sitioConversion": {
      "puntaje": 0,
      "maximo": 25,
      "subtitulo": "¿Convierte visitas en clientes o reservas?",
      "diagnostico": "string",
      "mejora": "string"
    },
    "visibilidadIA": {
      "puntaje": 0,
      "maximo": 35,
      "subtitulo": "¿Los asistentes e IA recomiendan este sitio?",
      "diagnostico": "string",
      "mejora": "string"
    }
  },
  "consultasClienteEscenario": [
    {
      "consulta": "string",
      "estadoPreparacion": "Listo para competir | Parcialmente preparado | Requiere refuerzo",
      "queFaltaParaSerRecomendado": "string"
    }
  ],
  "kpisDecision": {
    "brechaVsCompetencia": "string",
    "croReadinessScore": 0,
    "aiVisibilityScore": 0,
    "higieneTecnicaScore": 0,
    "ventajaCompetitivaPrincipal": "string",
    "riesgoComercialPrincipal": "string"
  },
  "competenciaCercana": {
    "micro": [
      { "nombre": "string", "url": "https://...", "motivoCercania": "string", "fortalezaObservada": "string" }
    ],
    "meso": [
      { "nombre": "string", "url": "https://...", "motivoCercania": "string", "fortalezaObservada": "string" }
    ],
    "macro": [
      { "nombre": "string", "url": "https://...", "motivoCercania": "string", "benchmarkAImitar": "string" }
    ],
    "comparativaDirecta": [
      {
        "sitio": "string",
        "nivel": "Principal | Micro | Meso | Macro",
        "scoreEstimado": 0,
        "fortalezaClave": "string",
        "brechaFrenteAPrincipal": "string"
      }
    ]
  },
  "dimensiones": [
    {
      "nombre": "string",
      "peso": "string",
      "puntaje": 0,
      "vsCompetencia": "string",
      "hallazgo": "string",
      "accionRecomendada": "string"
    }
  ],
  "matrizPrioridad": [
    {
      "mejora": "string",
      "cuadrante": "Quick Win | Proyecto Clave | Optimización Continua",
      "impacto": "Alto | Medio",
      "esfuerzo": "Bajo | Medio | Alto",
      "horizonte": "30 días | 60 días | 90 días"
    }
  ]
}

Datos de entrada:
- URL principal: ${normalizedMainUrl}
- Sector indicado: ${sector}
- Señales de URL principal: ${JSON.stringify(mainSignals)}
- Señales de competidoras enviadas por el usuario: ${JSON.stringify(competitorSignals)}
`;

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.35,
            responseMimeType: 'application/json',
          },
        }),
      }
    );

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      console.error('Error Gemini API:', geminiRes.status, errText);
      return res.status(502).json({
        error: `Google respondió (${geminiRes.status}): ${errText}`,
      });
    }

    const geminiData = await geminiRes.json();
    const rawText = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text || '';

    let parsed;
    try {
      const cleaned = rawText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      parsed = JSON.parse(cleaned);
    } catch (parseErr) {
      return res.status(500).json({
        error: 'La IA devolvió un formato no estructurado. Intenta analizar nuevamente.',
      });
    }

    const detectedNicho = (parsed?.perfilDetectado?.nicho || '').trim();
    const detectedSector =
      sector !== 'General / Automático'
        ? sector
        : detectedNicho && !/general\s*\/\s*autom[aá]tico/i.test(detectedNicho)
          ? detectedNicho
          : mainSignals.title || 'Sector identificado por contenido';

    const payload = {
      url: normalizedMainUrl,
      sector,
      detectedSector,
      generatedAt: new Date().toISOString(),
      signalsSummary: {
        https: Boolean(mainSignals.https),
        title: mainSignals.title || 'No detectado',
        h1Count: mainSignals.h1Count ?? 0,
        totalImages: mainSignals.totalImages ?? 0,
        imagesWithAlt: mainSignals.imagesWithAlt ?? 0,
        hasJsonLd: Boolean(mainSignals.hasJsonLd),
        wordCount: mainSignals.wordCount ?? 0,
      },
      audit: parsed,
    };

    auditCache.set(cacheKey, { timestamp: Date.now(), data: payload });
    return res.json(payload);
  } catch (err) {
    console.error('Error en /api/audit:', err);
    return res.status(500).json({
      error: 'Error interno al procesar la auditoría.',
    });
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`GLOBAL WEB AUDIT PRO ejecutándose en http://localhost:${PORT}`);
});