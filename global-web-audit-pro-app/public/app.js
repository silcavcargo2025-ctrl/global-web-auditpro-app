const form = document.getElementById('auditForm');
const urlInput = document.getElementById('urlInput');
const sectorInput = document.getElementById('sectorInput');
const submitBtn = document.getElementById('submitBtn');
const statusBox = document.getElementById('statusBox');
const resultsContainer = document.getElementById('resultsContainer');

function showStatus(msg, isError = false) {
  statusBox.classList.remove('hidden', 'bg-rose-950/60', 'text-rose-300', 'border-rose-800', 'bg-indigo-950/60', 'text-indigo-200', 'border-indigo-800');
  statusBox.classList.add('border');
  if (isError) {
    statusBox.classList.add('bg-rose-950/60', 'text-rose-300', 'border-rose-800');
  } else {
    statusBox.classList.add('bg-indigo-950/60', 'text-indigo-200', 'border-indigo-800');
  }
  statusBox.textContent = msg;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const url = urlInput.value.trim();
  const sector = sectorInput.value;

  if (!url) return;

  submitBtn.disabled = true;
  submitBtn.textContent = 'Auditando...';
  resultsContainer.classList.add('hidden');
  showStatus('Extrayendo estructura web y evaluando las 11 dimensiones con IA...');

  try {
    const response = await fetch('/api/audit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, sector })
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'No se pudo completar la auditoría.');
    }

    renderResults(data.report);
    statusBox.classList.add('hidden');
  } catch (err) {
    showStatus(err.message, true);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Analizar Web';
  }
});

function renderResults(report) {
  document.getElementById('totalScore').textContent = `${report.totalScore}/100`;
  document.getElementById('scoreLevel').textContent = report.level;
  document.getElementById('siteName').textContent = report.siteName;
  document.getElementById('businessModel').textContent = report.businessModel;
  document.getElementById('executiveSummary').textContent = report.executiveSummary;

  const grid = document.getElementById('dimensionsGrid');
  grid.innerHTML = '';

  report.dimensions.forEach((dim) => {
    const card = document.createElement('div');
    card.className = 'bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between';
    card.innerHTML = `
      <div>
        <div class="flex justify-between items-start gap-2 mb-2">
          <h4 class="font-semibold text-white text-sm">${dim.id}. ${dim.name}</h4>
          <span class="shrink-0 px-2.5 py-1 rounded-lg bg-indigo-500/20 text-indigo-300 font-bold text-xs">
            ${dim.score}/10 (${dim.points} pts)
          </span>
        </div>
        <span class="inline-block text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-400 mb-3">
          Evidencia: ${dim.evidenceType} · Peso: ${dim.weight}%
        </span>
        <p class="text-xs text-slate-300 mb-2"><strong class="text-slate-200">Hallazgo:</strong> ${dim.finding}</p>
      </div>
      <p class="text-xs text-emerald-300/90 border-t border-slate-800 pt-2 mt-2">
        <strong>Acción:</strong> ${dim.recommendation}
      </p>
    `;
    grid.appendChild(card);
  });

  document.getElementById('plan30').textContent = report.actionPlan30_60_90.days30;
  document.getElementById('plan60').textContent = report.actionPlan30_60_90.days60;
  document.getElementById('plan90').textContent = report.actionPlan30_60_90.days90;

  resultsContainer.classList.remove('hidden');
}