require('dotenv').config();
const express = require('express');
const cheerio = require('cheerio');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Limite básico en memoria para proteger tu cuota gratuita (10 auditorías por hora por IP)
const rateLimitMap = new Map();
function checkRateLimit(ip) {
  const now = Date.now();
  const windowMs = 60 * 60 * 1000;
  const record = rateLimitMap.get(ip) || { count: 0, start: now };
  if (now - record.start > windowMs) {
    record.count = 1;
    record.start = now;
  } else {
    record.count += 1;
  }
  rateLimitMap.set(ip, record);
  return record.count <= 10;
}

// Normaliza y valida URL pública
function normalizeUrl(inputUrl) {
  let urlStr = inputUrl.trim();
  if (!/^https?:\/\//i.test(urlStr)) {
    urlStr = 'https://' + urlStr;
  }
  const parsed = new URL(urlStr);
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('Protocolo no permitido');
  }
  return parsed.toString();
}

// Extrae señales HTML de la página
async function scrapePageSignals(targetUrl) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch(targetUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; GlobalWebAuditProBot/1.2)'
      }
    });
    clearTimeout(timeout);

    const html = await res.text();
    const $ = cheerio.load(html);

    $('script, style, noscript, svg').remove();

    const title = $('title').text().trim();
    const metaDescription = $('meta[name="description"]').attr('content') || '';
    const canonical = $('link[rel="canonical"]').attr('href') || '';
    const lang = $('html').attr('lang') || '';
    const viewport = $('meta[name="viewport"]').attr('content') || '';

    const h1 = $('h1').map((_, el) => $(el).text().trim()).get().slice(0, 5);
    const h2 = $('h2').map((_, el) => $(el).text().trim()).get().slice(0, 10);
    const ctas = $('a, button')
      .map((_, el) => $(el).text().trim().replace(/\s+/g, ' '))
      .get()
      .filter(t => t.length > 2 && t.length < 60)
      .slice(0, 25);

    const imagesTotal = $('img').length;
    const imagesWithoutAlt = $('img').filter((_, el) => !$(el).attr('alt')).length;
    const formsCount = $('form').length;
    const hasSchema = $('script[type="application/ld+json"]').length > 0;

    const bodyText = $('body').text().replace(/\s+/g, ' ').trim().slice(0, 6500);

    return {
      statusCode: res.status,
      https: targetUrl.startsWith('https://'),
      lang,
      title,
      metaDescription,
      canonical,
      viewport,
      h1,
      h2,
      ctas,
      imagesTotal,
      imagesWithoutAlt,
      formsCount,
      hasSchema,
      bodyTextSample: bodyText
    };
  } catch (err) {
    clearTimeout(timeout);
    throw new Error(`No se pudo acceder a la URL: ${err.message}`);
  }
}

app.post('/api/audit', async (req, res) => {
  try {
    if (!GEMINI_API_KEY) {
      return res.status(500).json({ error: 'Falta configurar GEMINI_API_KEY en el servidor.' });
    }

    const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(clientIp)) {
      return res.status(429).json({ error: 'Límite gratuito alcanzado (máx. 10 auditorías por hora). Intenta más tarde.' });
    }

    const { url, sector = 'General / No especificado' } = req.body;
    if (!url) {
      return res.status(400).json({ error: 'Por favor ingresa una URL válida.' });
    }

    const normalizedUrl = normalizeUrl(url);
    const signals = await scrapePageSignals(normalizedUrl);

    const systemInstruction = `
Eres GLOBAL WEB AUDIT PRO (v1.2.0), consultor internacional experto en auditoría web.
Analiza las señales públicas extraídas de una página web y evalúa las 11 dimensiones oficiales con rigor técnico, sin inventar métricas privadas ni prometer resultados.

Pesos oficiales exactos (suman 100):
1. Estrategia, propuesta de valor y posicionamiento (peso: 8)
2. Diseño e identidad visual (peso: 8)
3. UX, arquitectura y navegación (peso: 10)
4. Rendimiento y calidad técnica (peso: 10)
5. SEO tradicional y visibilidad orgánica (peso: 10)
6. Conversión y eficacia comercial (peso: 14)
7. Contenido y comunicación (peso: 6)
8. Confianza, reputación y transparencia (peso: 6)
9. Móvil y accesibilidad (peso: 10)
10. Analítica, privacidad e internacionalización (peso: 6)
11. Visibilidad en búsquedas y respuestas de IA - AI Search / AEO / GEO (peso: 12)

Reglas:
- Puntúa cada dimensión de 0 a 10 según evidencia real observada en los datos extraídos.
- Calcula points = (score / 10) * weight.
- Devuelve ÚNICAMENTE un JSON válido con la estructura solicitada.
`;

    const responseSchema = {
      type: "OBJECT",
      properties: {
        siteName: { type: "STRING" },
        businessModel: { type: "STRING" },
        executiveSummary: { type: "STRING" },
        totalScore: { type: "NUMBER" },
        level: { type: "STRING" },
        dimensions: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: {
              id: { type: "INTEGER" },
              name: { type: "STRING" },
              weight: { type: "NUMBER" },
              score: { type: "NUMBER" },
              points: { type: "NUMBER" },
              evidenceType: { type: "STRING" },
              finding: { type: "STRING" },
              recommendation: { type: "STRING" }
            },
            required: ["id", "name", "weight", "score", "points", "evidenceType", "finding", "recommendation"]
          }
        },
        topPriorities: {
          type: "ARRAY",
          items: { type: "STRING" }
        },
        actionPlan30_60_90: {
          type: "OBJECT",
          properties: {
            days30: { type: "STRING" },
            days60: { type: "STRING" },
            days90: { type: "STRING" }
          },
          required: ["days30", "days60", "days90"]
        }
      },
      required: ["siteName", "businessModel", "executiveSummary", "totalScore", "level", "dimensions", "topPriorities", "actionPlan30_60_90"]
    };

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `Audita esta URL: ${normalizedUrl}\nSector indicado: ${sector}\nSeñales HTML extraídas:\n${JSON.stringify(signals, null, 2)}`
                }
              ]
            }
          ],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json",
            responseSchema
          }
        })
      }
    );

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      console.error('Error Gemini API:', geminiRes.status, errText);
      return res.status(502).json({
        error: `Google respondió (${geminiRes.status}): ${errText}`
      });
    }

    const geminiData = await geminiRes.json();
    const rawJson = geminiData.candidates?.[0]?.content?.parts?.[0]?.text;
    const auditReport = JSON.parse(rawJson);

    // Recalcular suma exacta por seguridad matemática
    let sum = 0;
    auditReport.dimensions.forEach(d => {
      d.points = Number(((d.score / 10) * d.weight).toFixed(2));
      sum += d.points;
    });
    auditReport.totalScore = Number(sum.toFixed(1));

    res.json({
      url: normalizedUrl,
      auditedAt: new Date().toISOString(),
      signalsSummary: {
        title: signals.title,
        h1Count: signals.h1.length,
        imagesTotal: signals.imagesTotal,
        imagesWithoutAlt: signals.imagesWithoutAlt,
        hasSchema: signals.hasSchema
      },
      report: auditReport
    });
  } catch (error) {
    res.status(500).json({ error: error.message || 'Error interno en la auditoría.' });
  }
});

app.listen(PORT, () => {
  console.log(`GLOBAL WEB AUDIT PRO ejecutándose en http://localhost:${PORT}`);
});
