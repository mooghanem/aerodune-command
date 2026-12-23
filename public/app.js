let briefItems = [];

// 1. Staggered Hero Letter Reveal (0.05s per letter)
(function staggerHero() {
  const el = document.getElementById('heroTitle');
  const text = el.textContent.trim();
  el.textContent = '';
  [...text].forEach((ch, idx) => {
    const span = document.createElement('span');
    span.textContent = ch;
    span.className = 'hero-letter';
    span.style.animationDelay = `${idx * 0.05}s`;
    el.appendChild(span);
  });
})();

// 2. Scroll Reveal Observer
const observer = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) entry.target.classList.add('visible');
  });
}, { threshold: 0.15 });
document.querySelectorAll('.reveal').forEach(el => observer.observe(el));

// 3. Parallax Scroll Listener (speed factor 0.05)
window.addEventListener('scroll', () => {
  const scrollY = window.scrollY;
  document.querySelectorAll('.parallax').forEach(el => {
    const speed = parseFloat(el.dataset.speed || 0.05);
    el.style.marginTop = `${scrollY * speed}px`;
  });
});

// 4. Quick Add Corridor to Brief
function addCorridor(name, wind) {
  briefItems.push({ name, wind });
  document.getElementById('cartCount').textContent = briefItems.length;
  document.getElementById('wind').value = wind;
  syncLabels();
  runSim();
  document.getElementById('simulator').scrollIntoView({ behavior: 'smooth' });
}

function openBrief() {
  const summary = briefItems.length
    ? briefItems.map((i, idx) => `${idx + 1}. ${i.name} (${i.wind} m/s)`).join('\n')
    : 'No corridors added yet. Hover any Zone card and click Quick Add.';
  alert(`AERODUNE FIELD BRIEF\n\n${summary}`);
}

function syncLabels() {
  document.getElementById('windVal').textContent = `${document.getElementById('wind').value} m/s`;
  document.getElementById('daysVal').textContent = `${document.getElementById('days').value} DAYS`;
  document.getElementById('wbVal').textContent = `${Math.round(document.getElementById('wb').value * 100)}%`;
}

async function runSim() {
  const res = await fetch('/api/simulate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      wind_speed_10m: parseFloat(document.getElementById('wind').value),
      days: parseInt(document.getElementById('days').value),
      windbreak_reduction: parseFloat(document.getElementById('wb').value),
      scenario: document.getElementById('scenario').value
    })
  });
  const d = await res.json();
  document.getElementById('kpiFlux').textContent = d.flux_m3_day;
  document.getElementById('kpiVol').textContent = d.total_vol;
  document.getElementById('kpiRed').textContent = `${d.reduction_pct}%`;
  document.getElementById('kpiVal').textContent = `$${d.net_value_b}B`;

  Plotly.newPlot('chart', [
    { x: d.x, y: d.initial_elev, name: 'Initial', line: { color: '#a3b18a', dash: 'dash', width: 2 } },
    { x: d.x, y: d.final_elev, name: 'Migrated', fill: 'tozeroy', fillcolor: 'rgba(1,71,46,0.14)', line: { color: '#01472e', width: 3 } }
  ], {
    paper_bgcolor: 'transparent',
    plot_bgcolor: 'transparent',
    font: { color: '#01472e', family: 'Inter, sans-serif' },
    margin: { t: 10, r: 10, b: 35, l: 40 },
    xaxis: { title: 'Distance (m)', gridcolor: 'rgba(1,71,46,0.1)' },
    yaxis: { title: 'Elevation (m)', gridcolor: 'rgba(1,71,46,0.1)' }
  }, { responsive: true });
}

syncLabels();
runSim();
