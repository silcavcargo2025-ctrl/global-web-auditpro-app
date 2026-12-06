const STORAGE_KEY = 'gwap_ops_records_v1';

const form = document.getElementById('auditForm');
const urlInput = document.getElementById('urlInput');
const sectorInput = document.getElementById('sectorInput');
const comp1Input = document.getElementById('comp1Input');
const comp2Input = document.getElementById('comp2Input');
const submitBtn = document.getElementById('submitBtn');
const progressBox = document.getElementById('progressBox');
const errorBox = document.getElementById('errorBox');
const resultsSection = document.getElementById('resultsSection');

const viewAudit = document.getElementById('viewAudit');
const viewOps = document.getElementById('viewOps');
const tabAuditBtn = document.getElementById('tabAuditBtn');
const tabOpsBtn = document.getElementById('tabOpsBtn');

let latestPayload = null;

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

function switchTab(tab) {
  if (tab === 'ops') {
    if (viewAudit) viewAudit.classList.add('hidden');
    if (viewOps) viewOps.classList.remove('hidden');
    if (tabAuditBtn) tabAuditBtn.classList.remove('active');
    if (tabOpsBtn) tabOpsBtn.classList.add('active');
    renderOpsDashboard();
  } else {
    if (viewOps) viewOps.classList.add('hidden');
    if (viewAudit) viewAudit.classList.remove('hidden');
    if (tabOpsBtn) tabOpsBtn.classList.remove('active');
    if (tabAuditBtn) tabAuditBtn.classList.add('active');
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
  updateOpsBadge();
}

function updateOpsBadge() {
  const list = loadRecords();
  setText('opsCountBadge', String(list.length));
}

function upsertAuditRecord(payload) {
  const list = loadRecords();
  const audit = payload.audit || {};
  const nichoFallback = audit.perfilDetectado ? audit.perfilDetectado.nicho : '';
  const sectorLabel =
    payload.sector === 'General / Automático'
      ? cleanTextOrFallback(payload.detectedSector || nichoFallback, 'Sector identificado')
      : payload.sector;

  const score = Math.max(0, Math.min(100, Number(audit.globalWebScore) || 0));
  const risk = cleanTextOrFallback(
    audit.kpisDecision ? audit.kpisDecision.riesgoComercialPrincipal : '',
    'Optimizar conversión y visibilidad orgánica'
  );

  const idx = list.findIndex((r) => r.url === payload.url);
  const existing = idx !== -1 ? list[idx] : null;

  const record = {
    id: existing ? existing.id : 'rec_' + Date.now(),
    url: payload.url,
    sector: sectorLabel,
    score: score,
    gapTo85: Math.max(0, 85 - score),
    risk: risk,
    status: existing ? existing.status : 'Nuevo diagnóstico',
    note: existing ? existing.note : '',
    updatedAt: payload.generatedAt || new Date().toISOString(),
    payload: payload
  };

  if (idx !== -1) {
    list[idx] = record;
  } else {
    list.unshift(record);
  }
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
        audit && audit.kpisDecision ? audit.kpisDecision.ventajaCompetitivaPrincipal : '',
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
          const urlLine = it.url
            ? '<div style="font-size:12px;color:#93c5fd;">' + it.url + '</div>'
            : '';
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
    '<div class="level-card">' +
      '<span class="level-tag">' + tag + '</span>' +
      bodyHtml +
      '<div class="point-improvement"><strong>Mejora clave en este nivel:</strong> ' + mejoraNivel + '</div>' +
    '</div>'
  );
}

function renderAudit(payload, skipPersist) {
  latestPayload = payload;
  if (!skipPersist) {
    upsertAuditRecord(payload);
  }

  const audit = payload.audit || {};
  const url = payload.url || '';
  const sector = payload.sector || 'General / Automático';
  const detectedSector = payload.detectedSector || '';
  const generatedAt = payload.generatedAt || new Date().toISOString();
  const fromCache = Boolean(payload.fromCache);

  const nichoFallback = audit.perfilDetectado ? audit.perfilDetectado.nicho : '';
  const sectorLabel =
    sector === 'General / Automático'
      ? cleanTextOrFallback(detectedSector || nichoFallback, 'Sector identificado') + ' (Auto-detectado)'
      : sector;

  const scoreNum = Math.max(0, Math.min(100, Number(audit.globalWebScore) || 65));
  const tierDefault =
    scoreNum >= 85 ? 'Excelente' : scoreNum >= 70 ? 'Bueno' : scoreNum >= 50 ? 'Intermedio' : 'Básico';

  setText('auditedUrlTitle', url);
  setText(
    'auditedMeta',
    'Sector: ' +
      sectorLabel +
      ' · Generado: ' +
      new Date(generatedAt).toLocaleString() +
      (fromCache ? ' · (Caché activa)' : '')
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
      diag: cleanTextOrFallback(pGoogle.diagnostico, 'Evalúa señales de indexación, estructura y relevancia en búsquedas.'),
      mejora: cleanTextOrFallback(pGoogle.mejora, 'Optimiza títulos, descripciones, palabras clave locales y estructura de contenidos.')
    },
    {
      titulo: 'Tu web convierte / agenda',
      sub: cleanTextOrFallback(pWeb.subtitulo, '¿Convierte visitas en clientes o reservas?'),
      val: Number(pWeb.puntaje) || 18,
      max: Number(pWeb.maximo) || 25,
      diag: cleanTextOrFallback(pWeb.diagnostico, 'Evalúa claridad de propuesta de valor, llamados a la acción y confianza.'),
      mejora: cleanTextOrFallback(pWeb.mejora, 'Haz visibles los botones de contacto/reserva y muestra pruebas reales de clientes.')
    },
    {
      titulo: 'La IA te recomienda',
      sub: cleanTextOrFallback(pIa.subtitulo, 'Visibilidad en motores de respuesta e IA (AEO / GEO)'),
      val: Number(pIa.puntaje) || 20,
      max: Number(pIa.maximo) || 35,
      diag: cleanTextOrFallback(pIa.diagnostico, 'Evalúa qué tan fácil es para una IA entender tu oferta y citarte.'),
      mejora: cleanTextOrFallback(pIa.mejora, 'Agrega respuestas claras a preguntas frecuentes, datos estructurados y autoridad temática.')
    }
  ];

  setHtml(
    'pillarsGrid',
    pillarsList
      .map((p) => {
        const pct = Math.max(0, Math.min(100, Math.round((p.val / (p.max || 1)) * 100)));
        const color = getScoreColor(pct);
        return (
          '<div class="pillar-card">' +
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
  const brechaText = cleanTextOrFallback(
    kpis.brechaVsCompetencia,
    'Comparativa activa frente a referentes del sector.'
  );

  const kpiCards = [
    {
      label: 'Brecha vs. Competencia',
      val: brechaText,
      isText: true,
      desc: 'Indica qué tan adelante o atrás está tu web frente a competidores directos y referentes del mercado.',
      fix: 'Mejora sugerida: prioriza el atributo diferenciador que tus competidores aún no cubren y refuerza pruebas de confianza.'
    },
    {
      label: 'CRO Readiness (Facilidad para Convertir)',
      val: croScore + '/100',
      score: croScore,
      desc: 'Mide qué tan claro es el camino para que una visita contacte, reserve o compre sin fricción.',
      fix:
        'Mejora sugerida: ' +
        (croScore < 80
          ? 'haz más visibles los botones de acción (reservar/cotizar) y reduce pasos en formularios o contacto.'
          : 'mantén tus llamados a la acción visibles y haz pruebas A/B en titulares.')
    },
    {
      label: 'AI Visibility — AEO / GEO (Visibilidad en IA)',
      val: aiScore + '/100',
      score: aiScore,
      desc: 'Mide qué tan fácil es que buscadores e inteligencias artificiales entiendan y recomienden tu negocio.',
      fix:
        'Mejora sugerida: ' +
        (aiScore < 80
          ? 'incorpora respuestas directas a preguntas frecuentes, encabezados claros y datos estructurados (Schema/JSON-LD).'
          : 'amplía guías especializadas con datos verificables de tu sector.')
    },
    {
      label: 'Higiene Técnica',
      val: techScore + '/100',
      score: techScore,
      desc: 'Evalúa la base técnica de la web: seguridad HTTPS, estructura de títulos, textos en imágenes y adaptación móvil.',
      fix:
        'Mejora sugerida: ' +
        (techScore < 85
          ? 'corrige etiquetas faltantes (títulos, descripciones, textos alt y estructura H1/H2) para evitar fugas de SEO.'
          : 'conserva el monitoreo técnico continuo en cada actualización de contenido.')
    }
  ];

  setHtml(
    'kpiGrid',
    kpiCards
      .map((c) => {
        const valStyle = c.isText
          ? 'font-size:16px;font-weight:700;'
          : 'color:' + getScoreColor(c.score) + ';';
        const barHtml = c.isText
          ? ''
          : '<div class="bar-track"><div class="bar-fill" style="width:' + c.score + '%;background:' + getScoreColor(c.score) + ';"></div></div>';
        return (
          '<div class="kpi-card">' +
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
      '<br/>' +
      '<strong>Riesgo comercial principal:</strong> ' +
      cleanTextOrFallback(kpis.riesgoComercialPrincipal, 'Oportunidad de fortalecer captación y visibilidad orgánica.')
  );

  const allCompetitors = buildAllCompetitorsList(audit, url, scoreNum);

  setHtml(
    'compChart',
    allCompetitors.length
      ? allCompetitors
          .map((r) =>
            renderBarRow(
              cleanTextOrFallback(r.sitio, 'Sitio'),
              '(' + cleanTextOrFallback(r.nivel, 'Comparado') + ')',
              r.scoreEstimado != null ? r.scoreEstimado : 0,
              100
            )
          )
          .join('')
      : '<p style="color:var(--muted);">No hay datos de gráfico comparativo disponibles.</p>'
  );

  const comp = audit.competenciaCercana || {};
  setHtml(
    'levelsGrid',
    renderLevelCard(
      comp.micro,
      'MICRO · Competencia Directa',
      'fortalezaObservada',
      'Destaca tu propuesta única frente a rivales directos para ganar al cliente que compara opciones similares.'
    ) +
      renderLevelCard(
        comp.meso,
        'MESO · Alternativa Regional',
        'fortalezaObservada',
        'Refuerza autoridad local/regional, testimonios reales y rapidez de respuesta para competir en tu mercado.'
      ) +
      renderLevelCard(
        comp.macro,
        'MACRO · Referente de Mercado',
        'benchmarkAImitar',
        'Adopta estándares de claridad, estructura de contenidos y experiencia de usuario de los líderes del sector.'
      )
  );

  setHtml(
    'compTableBody',
    allCompetitors
      .map((row) => {
        const esPrincipal = String(row.nivel || '').toLowerCase().indexOf('principal') !== -1;
        const brecha = esPrincipal
          ? cleanTextOrFallback(row.brechaFrenteAPrincipal, 'Sitio base evaluado (punto de partida de la auditoría)')
          : cleanTextOrFallback(
              row.brechaFrenteAPrincipal,
              'Diferencia de autoridad, contenido o conversión frente al sitio base'
            );

        return (
          '<tr>' +
            '<td><strong>' + cleanTextOrFallback(row.sitio, 'Sitio') + '</strong></td>' +
            '<td>' + cleanTextOrFallback(row.nivel, 'Comparado') + '</td>' +
            '<td><strong>' + (row.scoreEstimado != null ? row.scoreEstimado : '--') + '</strong></td>' +
            '<td>' + cleanTextOrFallback(row.fortalezaClave, 'Enfoque visible en el sitio.') + '</td>' +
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
        const pct = Math.max(0, Math.min(100, p));
        const color = getScoreColor(p);
        return (
          '<div class="dim-card">' +
            '<div style="display:flex;justify-content:space-between;gap:8px;font-weight:700;">' +
              '<span>' + cleanTextOrFallback(d.nombre, 'Dimensión') + '</span>' +
              '<span style="color:' + color + ';">' + p + '/100</span>' +
            '</div>' +
            '<div class="bar-track" style="margin:8px 0;">' +
              '<div class="bar-fill" style="width:' + pct + '%;background:' + color + ';"></div>' +
            '</div>' +
            '<div style="font-size:12px;color:var(--muted);margin-bottom:8px;">' +
              'Peso: ' + cleanTextOrFallback(d.peso, 'N/D') + ' · vs. Competencia: ' + cleanTextOrFallback(d.vsCompetencia, 'En evaluación') +
            '</div>' +
            '<p style="margin:0 0 8px;font-size:13px;">' + cleanTextOrFallback(d.hallazgo, '') + '</p>' +
            '<div class="point-improvement"><strong>Mejora recomendada:</strong> ' +
              cleanTextOrFallback(d.accionRecomendada, 'Optimizar este aspecto según el diagnóstico.') +
            '</div>' +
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

function renderOpsDashboard() {
  const list = loadRecords();
  const filterEl = document.getElementById('opsFilterStatus');
  const filterVal = filterEl ? filterEl.value : 'ALL';

  const total = list.length;
  const avgScore = total
    ? Math.round(list.reduce((acc, r) => acc + (Number(r.score) || 0), 0) / total)
    : 0;
  const avgGap = total
    ? Math.round(list.reduce((acc, r) => acc + (Number(r.gapTo85) || 0), 0) / total)
    : 0;
  const activePipeline = list.filter(
    (r) => r.status === 'Propuesta enviada' || r.status === 'En cierre' || r.status === 'Cliente cerrado'
  ).length;

  setHtml(
    'opsSummaryGrid',
    '<div class="ops-card">' +
      '<div class="kpi-label">Sitios Auditados en Cartera</div>' +
      '<div class="kpi-val">' + total + '</div>' +
      '<div class="kpi-desc">Historial guardado localmente en este navegador para seguimiento continuo.</div>' +
    '</div>' +
    '<div class="ops-card">' +
      '<div class="kpi-label">Score Promedio de Cartera</div>' +
      '<div class="kpi-val" style="color:' + getScoreColor(avgScore) + ';">' + avgScore + '/100</div>' +
      '<div class="kpi-desc">Nivel medio de salud digital y competitiva de los sitios analizados.</div>' +
    '</div>' +
    '<div class="ops-card">' +
      '<div class="kpi-label">Brecha Promedio vs. Meta 85</div>' +
      '<div class="kpi-val" style="color:#a5b4fc;">' + avgGap + ' pts</div>' +
      '<div class="kpi-desc">Oportunidad media de mejora para llevar cada cuenta al nivel excelente.</div>' +
    '</div>' +
    '<div class="ops-card">' +
      '<div class="kpi-label">Cuentas en Gestión Comercial</div>' +
      '<div class="kpi-val" style="color:#22c55e;">' + activePipeline + '</div>' +
      '<div class="kpi-desc">Prospectos con propuesta enviada, en negociación de cierre o cerrados.</div>' +
    '</div>'
  );

  const filtered = filterVal === 'ALL' ? list : list.filter((r) => r.status === filterVal);
  const statuses = [
    'Nuevo diagnóstico',
    'Reporte enviado',
    'Propuesta enviada',
    'En cierre',
    'Cliente cerrado'
  ];

  setHtml(
    'opsTableBody',
    filtered.length
      ? filtered
          .map((r) => {
            const optionsHtml = statuses
              .map(
                (st) =>
                  '<option value="' + st + '"' + (r.status === st ? ' selected' : '') + '>' + st + '</option>'
              )
              .join('');

            return (
              '<tr>' +
                '<td><strong>' + r.url + '</strong><div style="font-size:11px;color:var(--muted);">' +
                  new Date(r.updatedAt).toLocaleString() +
                '</div></td>' +
                '<td>' + r.sector + '</td>' +
                '<td><strong style="color:' + getScoreColor(r.score) + ';">' + r.score + '/100</strong>' +
                  '<div style="font-size:11px;color:var(--muted);">Faltan ' + r.gapTo85 + ' pts para 85</div></td>' +
                '<td style="max-width:260px;font-size:13px;">' + r.risk + '</td>' +
                '<td><select class="ops-status-sel" data-id="' + r.id + '">' + optionsHtml + '</select></td>' +
                '<td><input class="ops-note-inp" data-id="' + r.id + '" type="text" value="' +
                  String(r.note || '').replace(/"/g, '&quot;') +
                  '" placeholder="Agregar nota..." /></td>' +
                '<td style="white-space:nowrap;">' +
                  '<button type="button" class="small secondary ops-open-btn" data-id="' + r.id + '">Ver reporte</button> ' +
                  '<button type="button" class="small danger ops-del-btn" data-id="' + r.id + '">Quitar</button>' +
                '</td>' +
              '</tr>'
            );
          })
          .join('')
      : '<tr><td colspan="7" style="color:var(--muted);">No hay auditorías registradas en este filtro. Ejecuta una auditoría en la primera pestaña para poblar tu tablero.</td></tr>'
  );

  document.querySelectorAll('.ops-status-sel').forEach((sel) => {
    sel.addEventListener('change', (e) => {
      const id = e.target.getAttribute('data-id');
      const records = loadRecords();
      const target = records.find((item) => item.id === id);
      if (target) {
        target.status = e.target.value;
        saveRecords(records);
        renderOpsDashboard();
      }
    });
  });

  document.querySelectorAll('.ops-note-inp').forEach((inp) => {
    inp.addEventListener('change', (e) => {
      const id = e.target.getAttribute('data-id');
      const records = loadRecords();
      const target = records.find((item) => item.id === id);
      if (target) {
        target.note = e.target.value;
        saveRecords(records);
      }
    });
  });

  document.querySelectorAll('.ops-open-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      const id = e.target.getAttribute('data-id');
      const records = loadRecords();
      const target = records.find((item) => item.id === id);
      if (target && target.payload) {
        switchTab('audit');
        renderAudit(target.payload, true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  });

  document.querySelectorAll('.ops-del-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      const id = e.target.getAttribute('data-id');
      const remaining = loadRecords().filter((item) => item.id !== id);
      saveRecords(remaining);
      renderOpsDashboard();
    });
  });
}

function buildMarkdownReport(payload) {
  const audit = payload.audit || {};
  const url = payload.url || '';
  const sector = payload.sector || 'General / Automático';
  const detectedSector = payload.detectedSector || '';
  const generatedAt = payload.generatedAt || new Date().toISOString();
  const kpis = audit.kpisDecision || {};
  const pilares = audit.pilaresComerciales || {};
  const sectorLabel = sector === 'General / Automático' ? detectedSector || sector : sector;

  const dimLines = (Array.isArray(audit.dimensiones) ? audit.dimensiones : []).map(
    (d) =>
      '- **' +
      (d.nombre || 'Dimensión') +
      '** (' +
      (d.puntaje != null ? d.puntaje : '--') +
      '/100): ' +
      (d.hallazgo || '') +
      ' -> *Mejora:* ' +
      (d.accionRecomendada || '')
  );

  return [
    '# GLOBAL WEB AUDIT PRO - Reporte Ejecutivo',
    '- **URL auditada:** ' + url,
    '- **Sector:** ' + sectorLabel,
    '- **Fecha:** ' + new Date(generatedAt).toLocaleString(),
    '- **GLOBAL WEB SCORE:** ' + (audit.globalWebScore != null ? audit.globalWebScore : '--') + '/100',
    '',
    '## Resumen Ejecutivo',
    audit.resumenEjecutivo || '',
    '',
    '## 3 Pilares Comerciales',
    '- **Te encuentran en Google:** ' +
      (pilares.googleBusqueda && pilares.googleBusqueda.puntaje != null ? pilares.googleBusqueda.puntaje : '--') +
      '/' +
      (pilares.googleBusqueda && pilares.googleBusqueda.maximo != null ? pilares.googleBusqueda.maximo : 40) +
      ' - ' +
      ((pilares.googleBusqueda && pilares.googleBusqueda.mejora) || ''),
    '- **Tu web convierte / agenda:** ' +
      (pilares.sitioConversion && pilares.sitioConversion.puntaje != null ? pilares.sitioConversion.puntaje : '--') +
      '/' +
      (pilares.sitioConversion && pilares.sitioConversion.maximo != null ? pilares.sitioConversion.maximo : 25) +
      ' - ' +
      ((pilares.sitioConversion && pilares.sitioConversion.mejora) || ''),
    '- **La IA te recomienda:** ' +
      (pilares.visibilidadIA && pilares.visibilidadIA.puntaje != null ? pilares.visibilidadIA.puntaje : '--') +
      '/' +
      (pilares.visibilidadIA && pilares.visibilidadIA.maximo != null ? pilares.visibilidadIA.maximo : 35) +
      ' - ' +
      ((pilares.visibilidadIA && pilares.visibilidadIA.mejora) || ''),
    '',
    '## KPIs de Decisión',
    '- **Brecha vs. Competencia:** ' + cleanTextOrFallback(kpis.brechaVsCompetencia, 'Evaluada'),
    '- **CRO Readiness:** ' + (kpis.croReadinessScore != null ? kpis.croReadinessScore : '--') + '/100',
    '- **AI Visibility (AEO/GEO):** ' + (kpis.aiVisibilityScore != null ? kpis.aiVisibilityScore : '--') + '/100',
    '- **Higiene Técnica:** ' + (kpis.higieneTecnicaScore != null ? kpis.higieneTecnicaScore : '--') + '/100',
    '',
    '## Dimensiones y Mejoras',
    ...dimLines
  ].join('\n');
}

bindEvent('tabAuditBtn', 'click', () => switchTab('audit'));
bindEvent('tabOpsBtn', 'click', () => switchTab('ops'));
bindEvent('goToOpsBtn', 'click', () => switchTab('ops'));
bindEvent('newAuditFromOpsBtn', 'click', () => {
  switchTab('audit');
  if (urlInput) urlInput.focus();
});
bindEvent('opsFilterStatus', 'change', () => renderOpsDashboard());

bindEvent('exportCsvBtn', 'click', () => {
  const list = loadRecords();
  if (!list.length) {
    alert('Aún no hay auditorías guardadas para exportar.');
    return;
  }
  const rows = [
    ['URL', 'Sector', 'Score', 'Brecha_Meta_85', 'Estado', 'Nota', 'Fecha'],
    ...list.map((r) => [
      r.url,
      r.sector,
      r.score,
      r.gapTo85,
      r.status,
      r.note || '',
      r.updatedAt
    ])
  ];
  const csv = rows
    .map((cols) => cols.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(','))
    .join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'cartera-auditorias-' + Date.now() + '.csv';
  a.click();
});

bindEvent('downloadMdBtn', 'click', () => {
  if (!latestPayload) return;
  const md = buildMarkdownReport(latestPayload);
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'auditoria-' + Date.now() + '.md';
  a.click();
});

bindEvent('printPdfBtn', 'click', () => window.print());

bindEvent('copySummaryBtn', 'click', async () => {
  if (!latestPayload) return;
  const audit = latestPayload.audit || {};
  const txt =
    'Auditoría Web (' +
    (latestPayload.url || '') +
    ') - Score: ' +
    (audit.globalWebScore != null ? audit.globalWebScore : '--') +
    '/100\n' +
    (audit.resumenEjecutivo || '');
  try {
    await navigator.clipboard.writeText(txt);
    alert('Resumen ejecutivo copiado al portapapeles.');
  } catch (e) {
    alert(txt);
  }
});

if (form) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideError();
    if (resultsSection) resultsSection.classList.add('hidden');
    if (submitBtn) submitBtn.disabled = true;

    try {
      setProgress('Paso 1/3: Extrayendo señales técnicas, sector y contenido...');
      const competitors = [
        comp1Input ? comp1Input.value.trim() : '',
        comp2Input ? comp2Input.value.trim() : ''
      ].filter(Boolean);

      setTimeout(() => {
        if (!submitBtn || !submitBtn.disabled) return;
        setProgress('Paso 2/3: Evaluando pilares (Google, Conversión, IA) y competencia micro -> macro...');
      }, 1800);

      setTimeout(() => {
        if (!submitBtn || !submitBtn.disabled) return;
        setProgress('Paso 3/3: Calculando KPIs, gráficos comparativos y guardando en el Centro Operativo...');
      }, 4200);

      const res = await fetch('/api/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: urlInput ? urlInput.value.trim() : '',
          sector: sectorInput ? sectorInput.value : 'General / Automático',
          competitors
        })
      });

      const data = await res.json();
      if (!res.ok) {
        showError(data.error || 'Ocurrió un error al generar la auditoría.');
        return;
      }

      renderAudit(data, false);
    } catch (err) {
      showError('No se pudo conectar con el servidor de auditoría.');
    } finally {
      hideProgress();
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}

updateOpsBadge();