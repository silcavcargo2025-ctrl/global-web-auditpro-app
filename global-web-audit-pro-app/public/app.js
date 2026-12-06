const STORAGE_KEY = 'gwap_agency_records_v23';

const SIGNALS_BY_SECTOR = {
  'General / Automático': [
    'Expansión a nuevo mercado o ciudad',
    'Contratación de perfil de Marketing / Growth',
    'Busca proveedores o socios comerciales',
    'Pide recomendaciones activas de clientes/aliados'
  ],
  'Pastelería / Cafetería / Local': [
    'Pide recomendaciones en el barrio o sector local',
    'Abre nuevo local, sucursal o punto de retiro',
    'Lanza menú de temporada, eventos o pedidos especiales',
    'Busca alianzas con cafeterías, oficinas o eventos locales'
  ],
  'Restaurante / Gastronomía': [
    'Abre nuevo local o amplía zona de entrega',
    'Busca importar equipamiento (hornos, luces exteriores, maquinaria)',
    'Lanza carta nueva, delivery propio o promociones por horario',
    'Pide recomendaciones de proveedores o marketing gastronómico'
  ],
  'Agroexportación / Frutas / Alimentos': [
    'Busca proveedor de frutas, café, cacao o materias primas',
    'Está buscando CBD o ingredientes especializados',
    'Abre exportación o nuevo canal mayorista internacional',
    'Amplía capacidad de empaque, cadena de frío o distribución'
  ],
  'E-commerce / Retail': [
    'Cambia de agencia o busca mejorar conversión y ROAS',
    'Lanza nueva línea de productos o campaña estacional',
    'Busca proveedores o distribuidores regionales',
    'Expande envíos a nuevas ciudades o países'
  ],
  'Servicios B2B / Consultoría / SaaS': [
    'Acaba de cerrar ronda de inversión o expansión comercial',
    'Está contratando Director/Gerente de Marketing o Ventas',
    'Despidió a su agencia anterior o busca reestructurar captación',
    'Entra a un nuevo país o segmento empresarial'
  ],
  'Logística / Importación / Exportación': [
    'Busca operador logístico, agente o socio de suministro',
    'Abre rutas o mercados nuevos (ej. EE. UU. / Latinoamérica)',
    'Necesita reducir costos o tiempos en cadena de suministro',
    'Busca compradores o vendedores internacionales'
  ]
};

const form = document.getElementById('auditForm');
const urlInput = document.getElementById('urlInput');
const clientTierSelect = document.getElementById('clientTierSelect');
const sectorInput = document.getElementById('sectorInput');
const roleLineSelect = document.getElementById('roleLineSelect');
const impoExpoSelect = document.getElementById('impoExpoSelect');
const radarToggle = document.getElementById('radarToggle');
const suggestedSignalsSelect = document.getElementById('suggestedSignalsSelect');
const customSignalInput = document.getElementById('customSignalInput');
const langSelect = document.getElementById('langSelect');

const comp1Input = document.getElementById('comp1Input');
const comp2Input = document.getElementById('comp2Input');
const igInput = document.getElementById('igInput');
const fbInput = document.getElementById('fbInput');
const ttInput = document.getElementById('ttInput');
const liInput = document.getElementById('liInput');
const geoCurrentInput = document.getElementById('geoCurrentInput');
const geoTargetInput = document.getElementById('geoTargetInput');
const offerMarginInput = document.getElementById('offerMarginInput');
const goalInput = document.getElementById('goalInput');
const visualFileInput = document.getElementById('visualFileInput');
const visualPreview = document.getElementById('visualPreview');

const submitBtn = document.getElementById('submitBtn');
const progressBox = document.getElementById('progressBox');
const errorBox = document.getElementById('errorBox');
const resultsSection = document.getElementById('resultsSection');

const viewClient = document.getElementById('viewClient');
const viewAgency = document.getElementById('viewAgency');
const tabClientBtn = document.getElementById('tabClientBtn');
const tabAgencyBtn = document.getElementById('tabAgencyBtn');

let latestPayload = null;
let uploadedImageDataUrl = '';

function bindEvent(id, eventName, handler) {
  const el = document.getElementById(id);
  if (el) el.addEventListener(eventName, handler);
}

function setText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

function setHtml(id, html) {
  const el = document.getElementById(id);
  if (el) el.innerHTML = html;
}

function setProgress(msg) {
  if (!progressBox) return;
  progressBox.textContent = msg;
  progressBox.classList.remove('hidden');
}

function hideProgress() {
  if (progressBox) progressBox.classList.add('hidden');
}

function showError(msg) {
  if (!errorBox) return;
  errorBox.textContent = msg;
  errorBox.classList.remove('hidden');
}

function hideError() {
  if (errorBox) errorBox.classList.add('hidden');
}

function getScoreColor(val) {
  const n = Number(val);
  if (Number.isNaN(n)) return '#6366f1';
  if (n >= 80) return '#22c55e';
  if (n >= 60) return '#f59e0b';
  return '#ef4444';
}

function cleanTextOrFallback(val, fallback) {
  if (!val) return fallback;
  const trimmed = String(val).trim();
  if (!trimmed || trimmed.toUpperCase() === 'N/A' || trimmed.toUpperCase() === 'NA') {
    return fallback;
  }
  return trimmed;
}

function detectSuggestedLanguage() {
  const navLang = (navigator.language || 'es').toLowerCase();
  return navLang.startsWith('en') ? 'en' : 'es';
}

function populateSuggestedSignals() {
  if (!suggestedSignalsSelect) return;
  const sec = sectorInput ? sectorInput.value : 'General / Automático';
  const list = SIGNALS_BY_SECTOR[sec] || SIGNALS_BY_SECTOR['General / Automático'];
  suggestedSignalsSelect.innerHTML =
    '<option value="">-- Seleccionar señal sugerida para este giro --</option>' +
    list.map((s) => '<option value="' + s.replace(/"/g, '&quot;') + '">' + s + '</option>').join('');
}

function isRadarEnabledEffective() {
  const mode = radarToggle ? radarToggle.value : 'auto';
  if (mode === 'on') return true;
  if (mode === 'off') return false;
  const sec = sectorInput ? sectorInput.value : '';
  const role = roleLineSelect ? roleLineSelect.value : '';
  const tier = clientTierSelect ? clientTierSelect.value : 'PyME';
  if (role.indexOf('Brokerage') !== -1 || role.indexOf('EE. UU.') !== -1) return true;
  if (tier === 'Gran Empresa') return true;
  if (
    sec.indexOf('Agroexportación') !== -1 ||
    sec.indexOf('Servicios B2B') !== -1 ||
    sec.indexOf('Logística') !== -1
  ) {
    return true;
  }
  return false;
}

function switchFront(frontName) {
  if (frontName === 'agency') {
    if (viewClient) viewClient.classList.add('hidden');
    if (viewAgency) viewAgency.classList.remove('hidden');
    if (tabClientBtn) tabClientBtn.classList.remove('active');
    if (tabAgencyBtn) tabAgencyBtn.classList.add('active');
    renderAgencyFront();
  } else {
    if (viewAgency) viewAgency.classList.add('hidden');
    if (viewClient) viewClient.classList.remove('hidden');
    if (tabAgencyBtn) tabAgencyBtn.classList.remove('active');
    if (tabClientBtn) tabClientBtn.classList.add('active');
  }
}

function loadRecords() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch (e) {
    return [];
  }
}

function saveRecords(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch (e) {
    console.warn('No se pudo guardar en localStorage:', e);
  }
  setText('opsCountBadge', String(loadRecords().length));
}

function upsertRecord(payload) {
  const list = loadRecords();
  const audit = payload.audit || {};
  const sectorLabel =
    payload.sector === 'General / Automático'
      ? cleanTextOrFallback(
          payload.detectedSector || (audit.perfilDetectado && audit.perfilDetectado.nicho),
          'Sector identificado'
        )
      : payload.sector;

  const score = Math.max(0, Math.min(100, Number(audit.globalWebScore) || 0));
  const risk = cleanTextOrFallback(
    audit.kpisDecision && audit.kpisDecision.riesgoComercialPrincipal,
    'Optimizar conversión, visibilidad y oferta'
  );

  const idx = list.findIndex((r) => r.url === payload.url);
  const existing = idx !== -1 ? list[idx] : null;

  const record = {
    id: existing ? existing.id : 'cli_' + Date.now(),
    url: payload.url,
    clientTier: payload.clientTier || 'PyME',
    sector: sectorLabel,
    roleLine: payload.roleLine || 'Agencia & Estrategia',
    score: score,
    gapTo85: Math.max(0, 85 - score),
    risk: risk,
    status: existing ? existing.status : 'Nuevo diagnóstico',
    note: existing ? existing.note : '',
    updatedAt: payload.generatedAt || new Date().toISOString(),
    payload: payload
  };

  if (idx !== -1) list[idx] = record;
  else list.unshift(record);

  saveRecords(list);
}

function renderBarRow(label, sublabel, score, max) {
  const top = max || 100;
  const num = Math.max(0, Math.min(top, Number(score) || 0));
  const pct = Math.round((num / top) * 100);
  const color = getScoreColor(pct);
  return (
    '<div class="chart-row">' +
      '<div class="chart-meta">' +
        '<span><strong>' + label + '</strong> <span style="color:var(--muted);font-size:12px;">' + (sublabel || '') + '</span></span>' +
        '<strong>' + num + '/' + top + '</strong>' +
      '</div>' +
      '<div class="bar-track">' +
        '<div class="bar-fill" style="width:' + pct + '%;background:' + color + ';"></div>' +
      '</div>' +
    '</div>'
  );
}

function buildAllCompetitorsList(audit, mainUrl, mainScore) {
  const comp = audit && audit.competenciaCercana ? audit.competenciaCercana : {};
  const fromTable = Array.isArray(comp.comparativaDirecta) ? comp.comparativaDirecta : [];
  const baseScore = Number(mainScore) || 75;

  const microItems = (Array.isArray(comp.micro) ? comp.micro : []).map((it, idx) => ({
    sitio: cleanTextOrFallback(it.nombre, it.url || 'Competidor Micro ' + (idx + 1)),
    nivel: 'Micro',
    scoreEstimado: Math.min(98, Math.max(40, baseScore + (idx === 0 ? 4 : -2))),
    fortalezaClave: cleanTextOrFallback(it.fortalezaObservada, 'Cercanía directa al nicho y mercado.'),
    brechaFrenteAPrincipal: cleanTextOrFallback(it.motivoCercania, 'Competidor cercano en el nivel micro.')
  }));

  const mesoItems = (Array.isArray(comp.meso) ? comp.meso : []).map((it, idx) => ({
    sitio: cleanTextOrFallback(it.nombre, it.url || 'Competidor Meso ' + (idx + 1)),
    nivel: 'Meso',
    scoreEstimado: Math.min(98, Math.max(45, baseScore + 8 + idx * 2)),
    fortalezaClave: cleanTextOrFallback(it.fortalezaObservada, 'Alcance regional y estructura consolidada.'),
    brechaFrenteAPrincipal: cleanTextOrFallback(it.motivoCercania, 'Alternativa regional con mayor escala.')
  }));

  const macroItems = (Array.isArray(comp.macro) ? comp.macro : []).map((it, idx) => ({
    sitio: cleanTextOrFallback(it.nombre, it.url || 'Referente Macro ' + (idx + 1)),
    nivel: 'Macro',
    scoreEstimado: Math.min(99, Math.max(55, baseScore + 14 + idx * 2)),
    fortalezaClave: cleanTextOrFallback(it.benchmarkAImitar, 'Estándar alto de autoridad, UX y visibilidad.'),
    brechaFrenteAPrincipal: cleanTextOrFallback(it.motivoCercania, 'Referente macro del sector.')
  }));

  const merged = [].concat(fromTable, microItems, mesoItems, macroItems);
  const seen = new Set();
  const unique = [];

  for (const item of merged) {
    const key = String(item.sitio || '').trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }

  const hasPrincipal = unique.some((r) => String(r.nivel || '').toLowerCase().indexOf('principal') !== -1);
  if (!hasPrincipal) {
    unique.unshift({
      sitio: mainUrl,
      nivel: 'Principal',
      scoreEstimado: baseScore,
      fortalezaClave: cleanTextOrFallback(
        audit && audit.kpisDecision && audit.kpisDecision.ventajaCompetitivaPrincipal,
        'Propuesta evaluada.'
      ),
      brechaFrenteAPrincipal: 'Sitio base evaluado (punto de partida de la auditoría)'
    });
  }

  return unique;
}

function renderLevelCard(items, tag, extraKey, mejoraNivel) {
  const list = Array.isArray(items) ? items : [];
  const bodyHtml = list.length
    ? list
        .map((it) => {
          const urlLine = it.url ? '<div style="font-size:12px;color:#93c5fd;">' + it.url + '</div>' : '';
          const extraLine = it[extraKey]
            ? '<div style="font-size:12px;margin-top:4px;"><em>' + it[extraKey] + '</em></div>'
            : '';
          return (
            '<div style="margin-bottom:12px;">' +
              '<strong>' + cleanTextOrFallback(it.nombre, it.url || 'Competidor') + '</strong>' +
              urlLine +
              '<div style="font-size:13px;color:var(--muted);margin-top:4px;">' +
                cleanTextOrFallback(it.motivoCercania, 'Competidor relevante del sector.') +
              '</div>' +
              extraLine +
            '</div>'
          );
        })
        .join('')
    : '<p style="color:var(--muted);font-size:13px;">Sin candidatos adicionales en este nivel.</p>';

  return (
    '<div class="card-box">' +
      '<span class="level-tag">' + tag + '</span>' +
      bodyHtml +
      '<div class="point-improvement"><strong>Mejora clave:</strong> ' + mejoraNivel + '</div>' +
    '</div>'
  );
}

function renderClientAudit(payload, skipPersist) {
  latestPayload = payload;
  if (!skipPersist) upsertRecord(payload);

  const audit = payload.audit || {};
  const url = payload.url || '';
  const sector = payload.sector || 'General / Automático';
  const tier = payload.clientTier || 'PyME';
  const detectedSector = payload.detectedSector || '';
  const generatedAt = payload.generatedAt || new Date().toISOString();
  const showImpoExpo = payload.impoExpoType && payload.impoExpoType !== 'No aplica / Solo local';

  const sectorLabel =
    sector === 'General / Automático'
      ? cleanTextOrFallback(
          detectedSector || (audit.perfilDetectado && audit.perfilDetectado.nicho),
          'Sector identificado'
        ) + ' (Auto-detectado)'
      : sector;

  const scoreNum = Math.max(0, Math.min(100, Number(audit.globalWebScore) || 65));
  const tierDefault =
    scoreNum >= 85 ? 'Excelente' : scoreNum >= 70 ? 'Bueno' : scoreNum >= 50 ? 'Intermedio' : 'Básico';

  setText('auditedUrlTitle', url);
  setText(
    'auditedMeta',
    'Perfil: ' +
      tier +
      ' · Sector: ' +
      sectorLabel +
      ' · Rol: ' +
      cleanTextOrFallback(payload.roleLine, 'Agencia & Estrategia') +
      ' · ' +
      new Date(generatedAt).toLocaleString()
  );
  setText('executiveSummary', cleanTextOrFallback(audit.resumenEjecutivo, 'Diagnóstico estratégico completado.'));
  setText('globalScore', scoreNum + '/100');
  setText('scoreTierLabel', cleanTextOrFallback(audit.nivelActualEtiqueta, tierDefault));
  setText(
    'scoreGoalText',
    cleanTextOrFallback(audit.mensajeMeta, 'Meta recomendada: alcanzar 85+/100 frente a la competencia')
  );

  const marker = document.getElementById('scoreMarker');
  if (marker) marker.style.left = scoreNum + '%';

  const geo = audit.georradarExpansion || {};
  const socialVis = audit.analisisRedesVisual || {};
  const impoExpo = audit.asesoriaImpoExpo || {};

  let geoSocialHtml =
    '<div class="card-box">' +
      '<span class="level-tag">GEORRADAR &amp; EXPANSIÓN</span>' +
      '<strong>Alcance actual:</strong> ' + cleanTextOrFallback(geo.alcanceActual, 'Definido en el diagnóstico') +
      '<div class="kpi-desc"><strong>Consejo de expansión:</strong> ' +
        cleanTextOrFallback(geo.recomendacionExpansion, 'Crecer por etapas según demanda y capacidad.') +
      '</div>' +
      '<div class="kpi-desc"><strong>Hasta dónde llegar:</strong> ' +
        cleanTextOrFallback(geo.hastaDondeLlegar, 'Ajustado al radio operativo y rentabilidad.') +
      '</div>' +
      '<div class="kpi-fix"><strong>Criterio operativo/logístico:</strong> ' +
        cleanTextOrFallback(geo.criterioOperativoLogistico, 'Alinear cobertura y entrega antes de escalar.') +
      '</div>' +
    '</div>' +
    '<div class="card-box">' +
      '<span class="level-tag">REDES SOCIALES &amp; EVIDENCIA VISUAL</span>' +
      '<div class="kpi-desc">' +
        cleanTextOrFallback(socialVis.resumenCanales, 'Evaluación de presencia y coherencia en redes sociales.') +
      '</div>' +
      '<div class="point-improvement"><strong>Lectura visual:</strong> ' +
        cleanTextOrFallback(socialVis.hallazgoVisual, 'Captura o referencia visual evaluada en el diagnóstico.') +
      '</div>' +
    '</div>';

  if (showImpoExpo) {
    geoSocialHtml +=
      '<div class="card-box">' +
        '<span class="level-tag">IMPO / EXPO (' + payload.impoExpoType + ')</span>' +
        '<strong>Perfil:</strong> ' + cleanTextOrFallback(impoExpo.perfilCliente, payload.impoExpoType) +
        '<div class="kpi-desc">' + cleanTextOrFallback(impoExpo.viabilidadYEnfoque, '') + '</div>' +
        '<div class="point-improvement"><strong>Pasos clave:</strong> ' + cleanTextOrFallback(impoExpo.pasosClave, '') + '</div>' +
      '</div>';
  }

  setHtml('geoSocialGrid', geoSocialHtml);

  const pilares = audit.pilaresComerciales || {};
  const pGoogle = pilares.googleBusqueda || {};
  const pWeb = pilares.sitioConversion || {};
  const pIa = pilares.visibilidadIA || {};

  const pillarsList = [
    {
      titulo: 'Te encuentran en Google',
      sub: cleanTextOrFallback(pGoogle.subtitulo, 'Búsqueda orgánica y presencia local'),
      val: Number(pGoogle.puntaje) || 28,
      max: Number(pGoogle.maximo) || 40,
      diag: cleanTextOrFallback(pGoogle.diagnostico, 'Evalúa señales de indexación y relevancia en búsquedas.'),
      mejora: cleanTextOrFallback(pGoogle.mejora, 'Optimiza títulos, descripciones, palabras clave locales y contenidos.')
    },
    {
      titulo: 'Tu web convierte / agenda',
      sub: cleanTextOrFallback(pWeb.subtitulo, '¿Convierte visitas en clientes o reservas?'),
      val: Number(pWeb.puntaje) || 18,
      max: Number(pWeb.maximo) || 25,
      diag: cleanTextOrFallback(pWeb.diagnostico, 'Evalúa claridad de propuesta de valor, llamados a la acción y confianza.'),
      mejora: cleanTextOrFallback(pWeb.mejora, 'Haz visibles los botones de contacto/reserva y muestra pruebas reales.')
    },
    {
      titulo: 'La IA te recomienda',
      sub: cleanTextOrFallback(pIa.subtitulo, 'Visibilidad en motores de respuesta e IA (AEO / GEO)'),
      val: Number(pIa.puntaje) || 20,
      max: Number(pIa.maximo) || 35,
      diag: cleanTextOrFallback(pIa.diagnostico, 'Evalúa qué tan fácil es para una IA entender tu oferta y citarte.'),
      mejora: cleanTextOrFallback(pIa.mejora, 'Agrega respuestas claras a preguntas frecuentes, datos estructurados y autoridad.')
    }
  ];

  setHtml(
    'pillarsGrid',
    pillarsList
      .map((p) => {
        const pct = Math.max(0, Math.min(100, Math.round((p.val / (p.max || 1)) * 100)));
        const color = getScoreColor(pct);
        return (
          '<div class="card-box">' +
            '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;">' +
              '<strong>' + p.titulo + '</strong>' +
              '<span style="font-size:20px;font-weight:800;color:' + color + ';">' + p.val + ' / ' + p.max + '</span>' +
            '</div>' +
            '<div style="font-size:12px;color:var(--muted);">' + p.sub + '</div>' +
            '<div class="bar-track"><div class="bar-fill" style="width:' + pct + '%;background:' + color + ';"></div></div>' +
            '<div class="kpi-desc">' + p.diag + '</div>' +
            '<div class="kpi-fix"><strong>Mejora clave:</strong> ' + p.mejora + '</div>' +
          '</div>'
        );
      })
      .join('')
  );

  const queries = Array.isArray(audit.consultasClienteEscenario) ? audit.consultasClienteEscenario : [];
  setHtml(
    'queriesBody',
    queries.length
      ? queries
          .map(
            (q) =>
              '<tr>' +
                '<td><strong>' + cleanTextOrFallback(q.consulta, 'Consulta del sector') + '</strong></td>' +
                '<td>' + cleanTextOrFallback(q.estadoPreparacion, 'Requiere refuerzo') + '</td>' +
                '<td>' + cleanTextOrFallback(q.queFaltaParaSerRecomendado, 'Reforzar autoridad temática y respuestas directas.') + '</td>' +
              '</tr>'
          )
          .join('')
      : '<tr><td>Mejor opción en ' + sectorLabel + '</td><td>Requiere refuerzo</td><td>Reforzar claridad de oferta, reseñas y estructura semántica.</td></tr>'
  );

  const kpis = audit.kpisDecision || {};
  const croScore = Number(kpis.croReadinessScore) || 70;
  const aiScore = Number(kpis.aiVisibilityScore) || 65;
  const techScore = Number(kpis.higieneTecnicaScore) || 75;
  const brechaText = cleanTextOrFallback(kpis.brechaVsCompetencia, 'Comparativa activa frente a referentes del sector.');

  const kpiCards = [
    {
      label: 'Brecha vs. Competencia',
      val: brechaText,
      isText: true,
      desc: 'Indica qué tan adelante o atrás está tu web frente a competidores directos y referentes del mercado.',
      fix: 'Mejora sugerida: prioriza el atributo diferenciador que tus competidores aún no cubren.'
    },
    {
      label: 'CRO Readiness (Conversión)',
      val: croScore + '/100',
      score: croScore,
      desc: 'Mide qué tan claro es el camino para que una visita contacte, reserve o compre sin fricción.',
      fix: 'Mejora sugerida: haz visibles los botones clave de acción y simplifica el contacto o compra.'
    },
    {
      label: 'AI Visibility — AEO / GEO',
      val: aiScore + '/100',
      score: aiScore,
      desc: 'Mide qué tan fácil es que buscadores e inteligencias artificiales entiendan y recomienden tu negocio.',
      fix: 'Mejora sugerida: incorpora respuestas directas, FAQs estructuradas y datos claros de tu oferta.'
    },
    {
      label: 'Higiene Técnica',
      val: techScore + '/100',
      score: techScore,
      desc: 'Evalúa seguridad HTTPS, estructura de títulos, textos en imágenes y adaptación móvil.',
      fix: 'Mejora sugerida: corrige etiquetas faltantes y mantén monitoreo técnico continuo.'
    }
  ];

  setHtml(
    'kpiGrid',
    kpiCards
      .map((c) => {
        const valStyle = c.isText ? 'font-size:15px;font-weight:700;' : 'color:' + getScoreColor(c.score) + ';';
        const barHtml = c.isText
          ? ''
          : '<div class="bar-track"><div class="bar-fill" style="width:' + c.score + '%;background:' + getScoreColor(c.score) + ';"></div></div>';
        return (
          '<div class="card-box">' +
            '<div class="kpi-label">' + c.label + '</div>' +
            '<div class="kpi-val" style="' + valStyle + '">' + c.val + '</div>' +
            barHtml +
            '<div class="kpi-desc">' + c.desc + '</div>' +
            '<div class="kpi-fix">' + c.fix + '</div>' +
          '</div>'
        );
      })
      .join('')
  );

  setHtml(
    'decisionNotes',
    '<strong>Ventaja competitiva principal:</strong> ' +
      cleanTextOrFallback(kpis.ventajaCompetitivaPrincipal, 'Identificada en la propuesta del sitio.') +
      '<br/><strong>Riesgo comercial principal:</strong> ' +
      cleanTextOrFallback(kpis.riesgoComercialPrincipal, 'Oportunidad de fortalecer captación y visibilidad.')
  );

  const allCompetitors = buildAllCompetitorsList(audit, url, scoreNum);

  setHtml(
    'compChart',
    allCompetitors
      .map((r) =>
        renderBarRow(
          cleanTextOrFallback(r.sitio, 'Sitio'),
          '(' + cleanTextOrFallback(r.nivel, 'Comparado') + ')',
          r.scoreEstimado != null ? r.scoreEstimado : 0,
          100
        )
      )
      .join('')
  );

  const comp = audit.competenciaCercana || {};
  setHtml(
    'levelsGrid',
    renderLevelCard(comp.micro, 'MICRO · Competencia Directa', 'fortalezaObservada', 'Refuerza tu propuesta única frente a rivales directos.') +
      renderLevelCard(comp.meso, 'MESO · Alternativa Regional', 'fortalezaObservada', 'Fortalece confianza local/regional y velocidad de respuesta.') +
      renderLevelCard(comp.macro, 'MACRO · Referente de Mercado', 'benchmarkAImitar', 'Adopta estándares de claridad y experiencia de líderes.')
  );

  setHtml(
    'compTableBody',
    allCompetitors
      .map((row) => {
        const esPrincipal = String(row.nivel || '').toLowerCase().indexOf('principal') !== -1;
        const brecha = esPrincipal
          ? cleanTextOrFallback(row.brechaFrenteAPrincipal, 'Sitio base evaluado (punto de partida de la auditoría)')
          : cleanTextOrFallback(row.brechaFrenteAPrincipal, 'Diferencia frente al sitio base');
        return (
          '<tr>' +
            '<td><strong>' + cleanTextOrFallback(row.sitio, 'Sitio') + '</strong></td>' +
            '<td>' + cleanTextOrFallback(row.nivel, 'Comparado') + '</td>' +
            '<td><strong>' + (row.scoreEstimado != null ? row.scoreEstimado : '--') + '</strong></td>' +
            '<td>' + cleanTextOrFallback(row.fortalezaClave, 'Enfoque visible.') + '</td>' +
            '<td>' + brecha + '</td>' +
          '</tr>'
        );
      })
      .join('')
  );

  setHtml(
    'dimensionsGrid',
    (Array.isArray(audit.dimensiones) ? audit.dimensiones : [])
      .map((d) => {
        const p = Number(d.puntaje) || 0;
        const color = getScoreColor(p);
        return (
          '<div class="card-box">' +
            '<div style="display:flex;justify-content:space-between;gap:8px;font-weight:700;">' +
              '<span>' + cleanTextOrFallback(d.nombre, 'Dimensión') + '</span>' +
              '<span style="color:' + color + ';">' + p + '/100</span>' +
            '</div>' +
            '<div class="bar-track"><div class="bar-fill" style="width:' + Math.max(0, Math.min(100, p)) + '%;background:' + color + ';"></div></div>' +
            '<div style="font-size:12px;color:var(--muted);">Peso: ' + cleanTextOrFallback(d.peso, 'N/D') + ' · vs. Competencia: ' + cleanTextOrFallback(d.vsCompetencia, 'En evaluación') + '</div>' +
            '<p style="margin:0;font-size:13px;">' + cleanTextOrFallback(d.hallazgo, '') + '</p>' +
            '<div class="point-improvement"><strong>Mejora recomendada:</strong> ' + cleanTextOrFallback(d.accionRecomendada, 'Optimizar este punto.') + '</div>' +
          '</div>'
        );
      })
      .join('')
  );

  setHtml(
    'matrixBody',
    (Array.isArray(audit.matrizPrioridad) ? audit.matrizPrioridad : [])
      .map(
        (m) =>
          '<tr>' +
            '<td>' + cleanTextOrFallback(m.mejora, '') + '</td>' +
            '<td><strong>' + cleanTextOrFallback(m.cuadrante, 'Acción') + '</strong></td>' +
            '<td>' + cleanTextOrFallback(m.impacto, 'Medio') + '</td>' +
            '<td>' + cleanTextOrFallback(m.esfuerzo, 'Medio') + '</td>' +
            '<td>' + cleanTextOrFallback(m.horizonte, '30 días') + '</td>' +
          '</tr>'
      )
      .join('')
  );

  if (resultsSection) resultsSection.classList.remove('hidden');
}

function renderAgencyFront() {
  const list = loadRecords();
  const filterEl = document.getElementById('opsFilterStatus');
  const filterVal = filterEl ? filterEl.value : 'ALL';

  const total = list.length;
  const avgScore = total ? Math.round(list.reduce((a, r) => a + (Number(r.score) || 0), 0) / total) : 0;
  const avgGap = total ? Math.round(list.reduce((a, r) => a + (Number(r.gapTo85) || 0), 0) / total) : 0;
  const activePipeline = list.filter(
    (r) => r.status === 'Propuesta enviada' || r.status === 'En cierre' || r.status === 'Cliente cerrado'
  ).length;

  setHtml(
    'opsSummaryGrid',
    '<div class="card-box"><div class="kpi-label">Clientes en Cartera</div><div class="kpi-val">' + total + '</div><div class="kpi-desc">Auditorías guardadas en este navegador.</div></div>' +
      '<div class="card-box"><div class="kpi-label">Score Promedio</div><div class="kpi-val" style="color:' + getScoreColor(avgScore) + ';">' + avgScore + '/100</div><div class="kpi-desc">Promedio de salud digital de la cartera.</div></div>' +
      '<div class="card-box"><div class="kpi-label">Brecha Media a 85+</div><div class="kpi-val" style="color:#a5b4fc;">' + avgGap + ' pts</div><div class="kpi-desc">Margen de mejora accionable por cuenta.</div></div>' +
      '<div class="card-box"><div class="kpi-label">Pipeline Activo</div><div class="kpi-val" style="color:#22c55e;">' + activePipeline + '</div><div class="kpi-desc">Cuentas con propuesta, en cierre o cerradas.</div></div>'
  );

  const filtered = filterVal === 'ALL' ? list : list.filter((r) => r.status === filterVal);
  const statuses = ['Nuevo diagnóstico', 'Reporte enviado', 'Propuesta enviada', 'En cierre', 'Cliente cerrado'];

  setHtml(
    'opsTableBody',
    filtered.length
      ? filtered
          .map((r) => {
            const opts = statuses
              .map((st) => '<option value="' + st + '"' + (r.status === st ? ' selected' : '') + '>' + st + '</option>')
              .join('');
            return (
              '<tr>' +
                '<td><strong>' + r.url + '</strong><div style="font-size:11px;color:var(--muted);">' + new Date(r.updatedAt).toLocaleString() + '</div></td>' +
                '<td><strong>' + cleanTextOrFallback(r.clientTier, 'PyME') + '</strong> · ' + r.sector + '<div style="font-size:11px;color:#93c5fd;">' + cleanTextOrFallback(r.roleLine, 'Agencia & Estrategia') + '</div></td>' +
                '<td><strong style="color:' + getScoreColor(r.score) + ';">' + r.score + '/100</strong><div style="font-size:11px;color:var(--muted);">Faltan ' + r.gapTo85 + ' pts</div></td>' +
                '<td style="max-width:230px;">' + r.risk + '</td>' +
                '<td><select class="ops-status-sel" data-id="' + r.id + '">' + opts + '</select></td>' +
                '<td><input class="ops-note-inp" data-id="' + r.id + '" type="text" value="' + String(r.note || '').replace(/"/g, '&quot;') + '" placeholder="Nota comercial..." /></td>' +
                '<td style="white-space:nowrap;"><button type="button" class="small secondary ops-open-btn" data-id="' + r.id + '">Ver reporte</button> <button type="button" class="small danger ops-del-btn" data-id="' + r.id + '">Quitar</button></td>' +
              '</tr>'
            );
          })
          .join('')
      : '<tr><td colspan="7" style="color:var(--muted);">Sin registros en este filtro. Analiza un sitio en el Front Cliente para comenzar.</td></tr>'
  );

  document.querySelectorAll('.ops-status-sel').forEach((sel) => {
    sel.addEventListener('change', (e) => {
      const id = e.target.getAttribute('data-id');
      const records = loadRecords();
      const rec = records.find((x) => x.id === id);
      if (rec) {
        rec.status = e.target.value;
        saveRecords(records);
        renderAgencyFront();
      }
    });
  });

  document.querySelectorAll('.ops-note-inp').forEach((inp) => {
    inp.addEventListener('change', (e) => {
      const id = e.target.getAttribute('data-id');
      const records = loadRecords();
      const rec = records.find((x) => x.id === id);
      if (rec) {
        rec.note = e.target.value;
        saveRecords(records);
      }
    });
  });

  document.querySelectorAll('.ops-open-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      const id = e.target.getAttribute('data-id');
      const records = loadRecords();
      const rec = records.find((x) => x.id === id);
      if (rec && rec.payload) {
        switchFront('client');
        renderClientAudit(rec.payload, true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  });

  document.querySelectorAll('.ops-del-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      const id = e.target.getAttribute('data-id');
      saveRecords(loadRecords().filter((x) => x.id !== id));
      renderAgencyFront();
    });
  });

  const activePayload = latestPayload || (list[0] && list[0].payload) || {};
  const activeAudit = activePayload.audit || {};

  const ads = Array.isArray(activeAudit.anunciosCompetencia) ? activeAudit.anunciosCompetencia : [];
  setHtml(
    'adsIntelGrid',
    ads.length
      ? ads
          .map(
            (ad) =>
              '<div class="card-box">' +
                '<span class="level-tag">' + cleanTextOrFallback(ad.plataforma, 'Canal Pagado') + ' · ' + cleanTextOrFallback(ad.mesesActivoEstimado, 'Persistencia activa') + '</span>' +
                '<strong>' + cleanTextOrFallback(ad.competidor, 'Competidor') + '</strong>' +
                '<div style="font-size:12px;color:#93c5fd;">' + cleanTextOrFallback(ad.linkReferencia, 'Biblioteca de anuncios / búsqueda') + '</div>' +
                '<div class="kpi-desc"><strong>Palabra clave / ángulo:</strong> ' + cleanTextOrFallback(ad.palabraClaveOAngulo, '') + '</div>' +
                '<div class="kpi-desc"><strong>CPC estimado:</strong> ' + cleanTextOrFallback(ad.cpcEstimado, 'Estimación de mercado') + '</div>' +
                '<div class="kpi-desc"><strong>Ángulo y guion persistente:</strong> ' + cleanTextOrFallback(ad.anguloYGuion, '') + '</div>' +
                '<div class="point-improvement"><strong>Por qué funciona:</strong> ' + cleanTextOrFallback(ad.porQueFunciona, '') + '</div>' +
              '</div>'
          )
          .join('')
      : '<div class="card-box"><div class="kpi-desc">Ejecuta una auditoría para ver el análisis de anuncios en Meta, Google, TikTok y LinkedIn.</div></div>'
  );

  const promos = Array.isArray(activeAudit.productosPromocionesCompetencia)
    ? activeAudit.productosPromocionesCompetencia
    : [];
  setHtml(
    'promoIntelBody',
    promos.length
      ? promos
          .map(
            (pr) =>
              '<tr>' +
                '<td><strong>' + cleanTextOrFallback(pr.competidor, 'Competidor') + '</strong></td>' +
                '<td>' + cleanTextOrFallback(pr.productoOGancho, '') + '</td>' +
                '<td>' + cleanTextOrFallback(pr.promocionDetectada, '') + '</td>' +
                '<td>' + cleanTextOrFallback(pr.enfoqueMargenYOperacion, '') + '</td>' +
              '</tr>'
          )
          .join('')
      : '<tr><td colspan="4" style="color:var(--muted);">Sin datos de productos/promociones aún.</td></tr>'
  );

  const radarActive = activePayload.enableRadar != null ? Boolean(activePayload.enableRadar) : isRadarEnabledEffective();
  const signals = Array.isArray(activeAudit.senalesOutbound) ? activeAudit.senalesOutbound : [];
  setHtml(
    'outboundSignalsList',
    !radarActive
      ? '<div class="helper-box" style="margin-top:0;">El radar está en modo oculto/no activo para este giro o selección. Puedes activarlo en el Front Cliente si lo deseas.</div>'
      : signals.length
      ? signals
          .map(
            (sg) =>
              '<div class="card-box" style="margin-bottom:12px;">' +
                '<div style="display:flex;justify-content:space-between;gap:8px;">' +
                  '<strong>' + cleanTextOrFallback(sg.cuentaObjetivo, 'Cuenta objetivo') + '</strong>' +
                  '<span class="badge">Puntaje: ' + (sg.puntajeOportunidad != null ? sg.puntajeOportunidad : 80) + '/100</span>' +
                '</div>' +
                '<div class="kpi-desc"><strong>Señal:</strong> ' + cleanTextOrFallback(sg.senalDetectada, '') + '</div>' +
                '<div class="kpi-desc"><strong>Canal:</strong> ' + cleanTextOrFallback(sg.canalContacto, '') + '</div>' +
                '<div class="kpi-desc"><strong>Mensaje / guion:</strong> ' + cleanTextOrFallback(sg.mensajePropuesto, '') + '</div>' +
                '<div class="point-improvement"><strong>Agenda:</strong> ' + cleanTextOrFallback(sg.siguientePasoAgenda, '') + '</div>' +
              '</div>'
          )
          .join('')
      : '<div class="card-box"><div class="kpi-desc">Sin señales outbound cargadas todavía.</div></div>'
  );

  const impoExpo = activeAudit.asesoriaImpoExpo || {};
  const impoTypeLabel = activePayload.impoExpoType || 'No aplica / Solo local';
  setHtml(
    'impoExpoBox',
    '<span class="level-tag">' + impoTypeLabel + '</span>' +
      '<strong>Perfil:</strong> ' + cleanTextOrFallback(impoExpo.perfilCliente, impoTypeLabel) +
      '<div class="kpi-desc"><strong>Diagnóstico:</strong> ' + cleanTextOrFallback(impoExpo.viabilidadYEnfoque, 'Ajustado al tipo de operación del cliente.') + '</div>' +
      '<div class="kpi-fix"><strong>Ruta recomendada:</strong> ' + cleanTextOrFallback(impoExpo.pasosClave, 'Definir si aplica importación/exportación o enfoque operativo local.') + '</div>'
  );
}

function buildMarkdownReport(payload) {
  const audit = payload.audit || {};
  const url = payload.url || '';
  const sector = payload.sector || 'General / Automático';
  const tier = payload.clientTier || 'PyME';
  const detectedSector = payload.detectedSector || '';
  const generatedAt = payload.generatedAt || new Date().toISOString();
  const sectorLabel = sector === 'General / Automático' ? detectedSector || sector : sector;
  const geo = audit.georradarExpansion || {};

  return [
    '# GLOBAL WEB AUDIT PRO - Reporte Ejecutivo',
    '- **URL:** ' + url,
    '- **Tipo de Cliente:** ' + tier,
    '- **Sector:** ' + sectorLabel,
    '- **Rol:** ' + cleanTextOrFallback(payload.roleLine, 'Agencia & Estrategia'),
    '- **Fecha:** ' + new Date(generatedAt).toLocaleString(),
    '- **GLOBAL WEB SCORE:** ' + (audit.globalWebScore != null ? audit.globalWebScore : '--') + '/100',
    '',
    '## Resumen Ejecutivo',
    audit.resumenEjecutivo || '',
    '',
    '## Georradar y Expansión',
    '- **Alcance actual:** ' + cleanTextOrFallback(geo.alcanceActual, ''),
    '- **Consejo de expansión:** ' + cleanTextOrFallback(geo.recomendacionExpansion, ''),
    '- **Hasta dónde llegar:** ' + cleanTextOrFallback(geo.hastaDondeLlegar, '')
  ].join('\n');
}

if (visualFileInput) {
  visualFileInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) {
      uploadedImageDataUrl = '';
      if (visualPreview) visualPreview.classList.add('hidden');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      uploadedImageDataUrl = String(reader.result || '');
      if (visualPreview) {
        visualPreview.src = uploadedImageDataUrl;
        visualPreview.classList.remove('hidden');
      }
    };
    reader.readAsDataURL(file);
  });
}

if (sectorInput) {
  sectorInput.addEventListener('change', () => {
    populateSuggestedSignals();
    if (radarToggle && radarToggle.value === 'auto') {
      const sec = sectorInput.value;
      const isLocal = sec.indexOf('Pastelería') !== -1 || sec.indexOf('Restaurante') !== -1;
      if (isLocal && impoExpoSelect && impoExpoSelect.value === 'No aplica / Solo local') {
        setText('clientSubtitle', 'Modo local activo: enfocado en visibilidad cercana, conversión, margen y operación.');
      }
    }
  });
}

if (langSelect) {
  langSelect.addEventListener('change', () => {
    const isEn = langSelect.value === 'en';
    setText('clientTitle', isEn ? 'Client Diagnostic & Growth Front' : 'Diagnóstico Integral del Cliente');
    setText(
      'clientSubtitle',
      isEn
        ? 'Tailored to your client profile, sector, interaction role, georadar/expansion and real operational scope.'
        : 'Configuración adaptada a tu tipo de cliente, giro, rol de interacción, georradar/expansión y necesidades reales.'
    );
  });
}

bindEvent('tabClientBtn', 'click', () => switchFront('client'));
bindEvent('tabAgencyBtn', 'click', () => switchFront('agency'));
bindEvent('openAgencyTabBtn', 'click', () => switchFront('agency'));
bindEvent('backToClientBtn', 'click', () => {
  switchFront('client');
  if (urlInput) urlInput.focus();
});
bindEvent('opsFilterStatus', 'change', () => renderAgencyFront());

bindEvent('exportCsvBtn', 'click', () => {
  const list = loadRecords();
  if (!list.length) {
    alert('No hay clientes en cartera para exportar.');
    return;
  }
  const rows = [
    ['URL', 'Tipo_Cliente', 'Sector', 'Rol', 'Score', 'Brecha_Meta_85', 'Estado', 'Nota', 'Fecha'],
    ...list.map((r) => [
      r.url,
      r.clientTier || 'PyME',
      r.sector,
      r.roleLine || 'Agencia & Estrategia',
      r.score,
      r.gapTo85,
      r.status,
      r.note || '',
      r.updatedAt
    ])
  ];
  const csv = rows.map((cols) => cols.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'cartera-agencia-' + Date.now() + '.csv';
  a.click();
});

bindEvent('downloadMdBtn', 'click', () => {
  if (!latestPayload) return;
  const md = buildMarkdownReport(latestPayload);
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'diagnostico-cliente-' + Date.now() + '.md';
  a.click();
});

bindEvent('printPdfBtn', 'click', () => window.print());

if (form) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideError();
    if (resultsSection) resultsSection.classList.add('hidden');
    if (submitBtn) submitBtn.disabled = true;

    try {
      setProgress('Paso 1/3: Analizando web, redes, captura visual, perfil, rol y georradar...');
      const competitors = [comp1Input ? comp1Input.value.trim() : '', comp2Input ? comp2Input.value.trim() : ''].filter(Boolean);

      const socials = {
        instagram: igInput ? igInput.value.trim() : '',
        facebook: fbInput ? fbInput.value.trim() : '',
        tiktok: ttInput ? ttInput.value.trim() : '',
        linkedin: liInput ? liInput.value.trim() : ''
      };

      const context = {
        ubicacionActual: geoCurrentInput ? geoCurrentInput.value.trim() : '',
        mercadoDeseado: geoTargetInput ? geoTargetInput.value.trim() : '',
        ofertaPromocionMargen: offerMarginInput ? offerMarginInput.value.trim() : '',
        objetivo90Dias: goalInput ? goalInput.value.trim() : ''
      };

      const selectedSignal = suggestedSignalsSelect ? suggestedSignalsSelect.value.trim() : '';
      const rawCustom = customSignalInput ? customSignalInput.value.trim() : '';
      const customSignals = []
        .concat(selectedSignal ? [selectedSignal] : [])
        .concat(rawCustom ? rawCustom.split(',').map((x) => x.trim()).filter(Boolean) : []);

      setTimeout(() => {
        if (!submitBtn || !submitBtn.disabled) return;
        setProgress('Paso 2/3: Evaluando pilares, competencia micro -> macro, anuncios y ofertas...');
      }, 1800);

      setTimeout(() => {
        if (!submitBtn || !submitBtn.disabled) return;
        setProgress('Paso 3/3: Calculando señales, módulo impo/expo y guardando en Front Global...');
      }, 4200);

      const res = await fetch('/api/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: urlInput ? urlInput.value.trim() : '',
          clientTier: clientTierSelect ? clientTierSelect.value : 'PyME',
          sector: sectorInput ? sectorInput.value : 'General / Automático',
          lang: langSelect ? langSelect.value : 'es',
          roleLine: roleLineSelect ? roleLineSelect.value : 'Agencia & Estrategia',
          impoExpoType: impoExpoSelect ? impoExpoSelect.value : 'No aplica / Solo local',
          enableRadar: isRadarEnabledEffective(),
          customSignals,
          competitors,
          socials,
          context,
          visualEvidence: uploadedImageDataUrl
        })
      });

      const data = await res.json();
      if (!res.ok) {
        showError(data.error || 'Ocurrió un error al generar el diagnóstico.');
        return;
      }

      renderClientAudit(data, false);
    } catch (err) {
      showError('No se pudo conectar con el servidor de auditoría.');
    } finally {
      hideProgress();
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}

if (langSelect) {
  langSelect.value = detectSuggestedLanguage();
}
populateSuggestedSignals();
setText('opsCountBadge', String(loadRecords().length));