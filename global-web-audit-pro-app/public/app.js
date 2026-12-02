const form = document.getElementById('auditForm');
const urlInput = document.getElementById('urlInput');
const sectorInput = document.getElementById('sectorInput');
const comp1Input = document.getElementById('comp1Input');
const comp2Input = document.getElementById('comp2Input');
const submitBtn = document.getElementById('submitBtn');
const progressBox = document.getElementById('progressBox');
const errorBox = document.getElementById('errorBox');
const resultsSection = document.getElementById('resultsSection');

let latestPayload = null;

function setProgress(msg) {
  progressBox.textContent = msg;
  progressBox.classList.remove('hidden');
}

function hideProgress() {
  progressBox.classList.add('hidden');
}

function showError(msg) {
  errorBox.textContent = msg;
  errorBox.classList.remove('hidden');
}

function hideError() {
  errorBox.classList.add('hidden');
}

function renderAudit(payload) {
  latestPayload = payload;
  const { audit, url, sector, generatedAt, fromCache } = payload;

  document.getElementById('auditedUrlTitle').textContent = url;
  document.getElementById('auditedMeta').textContent =
    `Sector: ${sector} · Generado: ${new Date(generatedAt).toLocaleString()}${fromCache ? ' · (Caché activa)' : ''}`;
  document.getElementById('executiveSummary').textContent = audit.resumenEjecutivo || '';
  document.getElementById('globalScore').textContent = `${audit.globalWebScore ?? '--'}/100`;

  const kpis = audit.kpisDecision || {};
  document.getElementById('kpiGrid').innerHTML = `
    <div class="kpi-card">
      <div class="kpi-label">Brecha vs. Competencia</div>
      <div class="kpi-val" style="font-size:18px;">${kpis.brechaVsCompetencia || 'N/D'}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">CRO Readiness (Conversión)</div>
      <div class="kpi-val">${kpis.croReadinessScore ?? '--'}/100</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">AI Visibility (AEO / GEO)</div>
      <div class="kpi-val">${kpis.aiVisibilityScore ?? '--'}/100</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Higiene Técnica</div>
      <div class="kpi-val">${kpis.higieneTecnicaScore ?? '--'}/100</div>
    </div>
  `;

  document.getElementById('decisionNotes').innerHTML = `
    <strong>Ventaja competitiva principal:</strong> ${kpis.ventajaCompetitivaPrincipal || 'N/D'}<br/>
    <strong>Riesgo comercial principal:</strong> ${kpis.riesgoComercialPrincipal || 'N/D'}
  `;

  const comp = audit.competenciaCercana || {};
  const renderLevelList = (items = [], tag, extraKey) => `
    <div class="level-card">
      <span class="level-tag">${tag}</span>
      ${
        items.length
          ? items
              .map(
                (it) => `
              <div style="margin-bottom:12px;">
                <strong>${it.nombre || it.url}</strong>
                ${it.url ? `<div style="font-size:12px;color:#93c5fd;">${it.url}</div>` : ''}
                <div style="font-size:13px;color:var(--muted);margin-top:4px;">${it.motivoCercania || ''}</div>
                ${it[extraKey] ? `<div style="font-size:12px;margin-top:4px;"><em>${it[extraKey]}</em></div>` : ''}
              </div>`
              )
              .join('')
          : '<p style="color:var(--muted);font-size:13px;">Sin candidatos adicionales en este nivel.</p>'
      }
    </div>
  `;

  document.getElementById('levelsGrid').innerHTML =
    renderLevelList(comp.micro, 'MICRO · Competencia Directa', 'fortalezaObservada') +
    renderLevelList(comp.meso, 'MESO · Alternativa Regional', 'fortalezaObservada') +
    renderLevelList(comp.macro, 'MACRO · Referente de Mercado', 'benchmarkAImitar');

  document.getElementById('compTableBody').innerHTML = (comp.comparativaDirecta || [])
    .map(
      (row) => `
      <tr>
        <td><strong>${row.sitio || ''}</strong></td>
        <td>${row.nivel || ''}</td>
        <td><strong>${row.scoreEstimado ?? '--'}</strong></td>
        <td>${row.fortalezaClave || ''}</td>
        <td>${row.brechaFrenteAPrincipal || ''}</td>
      </tr>`
    )
    .join('');

  document.getElementById('dimensionsGrid').innerHTML = (audit.dimensiones || [])
    .map(
      (d) => `
      <div class="dim-card">
        <div class="dim-top">
          <span>${d.nombre}</span>
          <span>${d.puntaje ?? '--'}/100</span>
        </div>
        <div style="font-size:12px;color:var(--muted);margin:4px 0 8px;">
          Peso: ${d.peso || 'N/D'} · vs. Competencia: ${d.vsCompetencia || 'N/D'}
        </div>
        <p style="margin:0 0 8px;font-size:13px;">${d.hallazgo || ''}</p>
        <div style="font-size:13px;color:#a5b4fc;"><strong>Acción:</strong> ${d.accionRecomendada || ''}</div>
      </div>`
    )
    .join('');

  document.getElementById('matrixBody').innerHTML = (audit.matrizPrioridad || [])
    .map(
      (m) => `
      <tr>
        <td>${m.mejora || ''}</td>
        <td><strong>${m.cuadrante || ''}</strong></td>
        <td>${m.impacto || ''}</td>
        <td>${m.esfuerzo || ''}</td>
        <td>${m.horizonte || ''}</td>
      </tr>`
    )
    .join('');

  resultsSection.classList.remove('hidden');
}

function buildMarkdownReport(payload) {
  const { audit, url, sector, generatedAt } = payload;
  const kpis = audit.kpisDecision || {};
  const lines = [
    `# GLOBAL WEB AUDIT PRO — Reporte Ejecutivo`,
    `- **URL auditada:** ${url}`,
    `- **Sector:** ${sector}`,
    `- **Fecha:** ${new Date(generatedAt).toLocaleString()}`,
    `- **GLOBAL WEB SCORE:** ${audit.globalWebScore}/100`,
    ``,
    `## Resumen Ejecutivo`,
    audit.resumenEjecutivo || '',
    ``,
    `## KPIs de Decisión`,
    `- **Brecha vs. Competencia:** ${kpis.brechaVsCompetencia || 'N/D'}`,
    `- **CRO Readiness:** ${kpis.croReadinessScore ?? '--'}/100`,
    `- **AI Visibility (AEO/GEO):** ${kpis.aiVisibilityScore ?? '--'}/100`,
    `- **Higiene Técnica:** ${kpis.higieneTecnicaScore ?? '--'}/100`,
    `- **Ventaja competitiva principal:** ${kpis.ventajaCompetitivaPrincipal || 'N/D'}`,
    `- **Riesgo comercial principal:** ${kpis.riesgoComercialPrincipal || 'N/D'}`,
    ``,
    `## Dimensiones`,
    ...(audit.dimensiones || []).map(
      (d) => `- **${d.nombre}** (${d.puntaje}/100 | Peso: ${d.peso || 'N/D'} | ${d.vsCompetencia || ''}): ${d.hallazgo || ''} → *Acción:* ${d.accionRecomendada || ''}`
    ),
  ];
  return lines.join('\n');
}

document.getElementById('downloadMdBtn').addEventListener('click', () => {
  if (!latestPayload) return;
  const md = buildMarkdownReport(latestPayload);
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `auditoria-${Date.now()}.md`;
  a.click();
});

document.getElementById('printPdfBtn').addEventListener('click', () => {
  window.print();
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  hideError();
  resultsSection.classList.add('hidden');
  submitBtn.disabled = true;

  try {
    setProgress('Paso 1/3: Extrayendo señales técnicas y de contenido...');
    const competitors = [comp1Input.value.trim(), comp2Input.value.trim()].filter(Boolean);

    setTimeout(() => {
      if (!submitBtn.disabled) return;
      setProgress('Paso 2/3: Identificando competencia micro → meso → macro y calculando KPIs...');
    }, 1800);

    setTimeout(() => {
      if (!submitBtn.disabled) return;
      setProgress('Paso 3/3: Evaluando dimensiones y priorizando mejoras...');
    }, 4200);

    const res = await fetch('/api/audit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: urlInput.value.trim(),
        sector: sectorInput.value,
        competitors,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      showError(data.error || 'Ocurrió un error al generar la auditoría.');
      return;
    }

    renderAudit(data);
  } catch (err) {
    showError('No se pudo conectar con el servidor de auditoría.');
  } finally {
    hideProgress();
    submitBtn.disabled = false;
  }
});