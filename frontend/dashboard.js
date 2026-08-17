document.addEventListener('DOMContentLoaded', () => {

  // ==========================================
  // 1. CURSOR-TRACKING GLASS GLOW
  // ==========================================
  document.querySelectorAll('.glass-panel').forEach(panel => {
    panel.addEventListener('mousemove', e => {
      const rect = panel.getBoundingClientRect();
      panel.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
      panel.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
    });
  });

  // ==========================================
  // 2. CIPHER TEXT SCRAMBLE FUNCTION
  // ==========================================
  function scrambleText(element) {
    const original = element.getAttribute('data-original') || element.innerText;
    element.setAttribute('data-original', original);
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
    let iter = 0;
    
    clearInterval(element.scrambleInterval);
    element.scrambleInterval = setInterval(() => {
      element.innerText = original.split('').map((char, idx) => {
        if(char === ' ') return ' ';
        if(idx < iter) return char;
        return chars[Math.floor(Math.random() * chars.length)];
      }).join('');
      
      if(iter >= original.length) clearInterval(element.scrambleInterval);
      iter += 1/3;
    }, 30);
  }

  // ==========================================
  // 3. ANIMATED DATA COUNTERS
  // ==========================================
  function runCounters() {
    document.querySelectorAll('.count-up').forEach(el => {
      const target = parseFloat(el.getAttribute('data-target'));
      const isFloat = target % 1 !== 0;
      let current = 0;
      const increment = target / 50; // Smooth 50-frame completion
      
      const updateCounter = () => {
        current += increment;
        if(current < target) {
          el.innerText = isFloat ? current.toFixed(1) : Math.floor(current).toLocaleString();
          requestAnimationFrame(updateCounter);
        } else {
          el.innerText = isFloat ? target.toFixed(1) : target.toLocaleString();
        }
      };
      updateCounter();
    });
  }

  // Trigger initial effects on load
  document.querySelectorAll('.scramble-text').forEach(scrambleText);
  runCounters();

  // ==========================================
  // 4. SIDEBAR NAVIGATION & TAB SWITCHING
  // ==========================================
  const navButtons = document.querySelectorAll('.nav-btn');
  const contentSections = document.querySelectorAll('.content-section');
  const pageTitle = document.getElementById('current-page-title');

  navButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      navButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      const cleanTitle = btn.innerText.replace('LIVE', '').trim();
      pageTitle.setAttribute('data-original', cleanTitle);
      scrambleText(pageTitle);

      contentSections.forEach(sec => sec.classList.remove('active'));
      
      const targetId = btn.getAttribute('data-target');
      const targetSection = document.getElementById(targetId);
      targetSection.classList.add('active');

      // Trigger section-specific entrance animations
      targetSection.querySelectorAll('.scramble-text').forEach(scrambleText);
      if(targetId === 'dashboard-section') {
        runCounters();
      }
    });
  });

  // ==========================================
  // 5. INTERACTIVE LAMP THEME SWITCHER
  // ==========================================
  const pullChainWrapper = document.getElementById('pull-chain-wrapper');
  const chainWire = document.getElementById('chain-wire');
  const bodyElement = document.body;

  pullChainWrapper.addEventListener('click', () => {
    chainWire.classList.add('pull-anim');
    setTimeout(() => {
        chainWire.classList.remove('pull-anim');
    }, 300);

    if (bodyElement.classList.contains('dark-theme')) {
        bodyElement.classList.remove('dark-theme');
        bodyElement.classList.add('light-theme');
    } else {
        bodyElement.classList.remove('light-theme');
        bodyElement.classList.add('dark-theme');
    }
    
    updateChartsTheme();
  });

  // ==========================================
  // 6. MOCK LIVE INCIDENT FEED GENERATOR
  // ==========================================
  const incidentList = document.getElementById('incident-list');
  const damageTypes = [
    { title: 'Deep Pothole Found', class: 'critical', color: 'var(--red)' },
    { title: 'Deep Road Tracks', class: 'critical', color: 'var(--red)' },
    { title: 'Side Road Cracks', class: 'moderate', color: 'var(--amber)' },
    { title: 'Minor Surface Wear', class: 'moderate', color: 'var(--amber)' }
  ];

  function createIncidentItem() {
    if(!incidentList) return;
    
    const type = damageTypes[Math.floor(Math.random() * damageTypes.length)];
    const lat = (19.89 + Math.random() * 0.1).toFixed(4);
    const lng = (85.82 + Math.random() * 0.1).toFixed(4);
    const now = new Date();
    const timeString = `${now.getHours()}:${now.getMinutes()}:${now.getSeconds() < 10 ? '0' : ''}${now.getSeconds()}`;

    const li = document.createElement('li');
    li.className = `incident-item ${type.class}`;
    li.innerHTML = `
      <div class="incident-meta">
        <span><i class="fa-solid fa-location-crosshairs"></i> ${lat}, ${lng}</span>
        <span>${timeString}</span>
      </div>
      <div class="incident-title" style="color: ${type.color};">${type.title}</div>
      <div style="font-size: 0.75rem; color: var(--text-muted);">Confidence: ${(85 + Math.random()*14).toFixed(1)}% | Depth: ${(Math.random()*15).toFixed(1)}cm</div>
    `;

    incidentList.prepend(li);

    if (incidentList.children.length > 5) {
      incidentList.removeChild(incidentList.lastChild);
    }
  }

  for(let i=0; i<3; i++) { setTimeout(createIncidentItem, i * 500); }
  setInterval(createIncidentItem, 4500);

  // ==========================================
  // 7. INTERACTIVE CHARTS (Bar + Progress)
  // ==========================================
  let severityChart, progressChart;
  
  function initCharts() {
    const ctxBar = document.getElementById('severityChart');
    const ctxDoughnut = document.getElementById('progressChart');
    
    if(!ctxBar || !ctxDoughnut) return;

    const isDark = bodyElement.classList.contains('dark-theme');
    const gridColor = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
    const textColor = isDark ? '#94A3B8' : '#475569';

    severityChart = new Chart(ctxBar, {
      type: 'bar',
      data: {
        labels: ['Zone A', 'Zone B', 'Zone C', 'Zone D', 'Zone E', 'Zone F'],
        datasets: [{
          label: 'High Damage',
          data: [12, 19, 3, 5, 2, 3],
          backgroundColor: '#EF4444',
          borderRadius: 4
        }, {
          label: 'Medium Damage',
          data: [22, 29, 13, 15, 12, 13],
          backgroundColor: '#F59E0B',
          borderRadius: 4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: textColor, font: { family: "'Plus Jakarta Sans', sans-serif" } } } },
        scales: {
          y: { stacked: true, grid: { color: gridColor }, ticks: { color: textColor, font: { family: "'IBM Plex Mono', monospace" } } },
          x: { stacked: true, grid: { display: false }, ticks: { color: textColor, font: { family: "'Plus Jakarta Sans', sans-serif" } } }
        }
      }
    });

    progressChart = new Chart(ctxDoughnut, {
      type: 'doughnut',
      data: {
        labels: ['Repairs Completed', 'In-Progress', 'Pending Action'],
        datasets: [{
          data: [65, 20, 15],
          backgroundColor: ['#10B981', '#2563EB', '#EF4444'],
          borderWidth: 0,
          hoverOffset: 4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom', labels: { color: textColor, font: { family: "'Plus Jakarta Sans', sans-serif", size: 12 } } } },
        cutout: '70%'
      }
    });
  }
  
  initCharts();

  function updateChartsTheme() {
    const isDark = bodyElement.classList.contains('dark-theme');
    const gridColor = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
    const textColor = isDark ? '#94A3B8' : '#475569';
    
    if(severityChart) {
      severityChart.options.scales.y.grid.color = gridColor;
      severityChart.options.scales.y.ticks.color = textColor;
      severityChart.options.scales.x.ticks.color = textColor;
      severityChart.options.plugins.legend.labels.color = textColor;
      severityChart.update();
    }

    if(progressChart) {
      progressChart.options.plugins.legend.labels.color = textColor;
      progressChart.update();
    }
  }

  // ==========================================
  // 8. 3D MAP PHYSICS PARALLAX
  // ==========================================
  const mapContainer = document.getElementById('holo-map-container');
  const mapPlane = document.getElementById('map-plane');

  if(mapContainer && mapPlane) {
    let currentTiltX = 60, currentTiltZ = -30, currentPanY = 0;
    let targetTiltX = 60, targetTiltZ = -30, targetPanY = 0;

    mapContainer.addEventListener('mousemove', (e) => {
      const rect = mapContainer.getBoundingClientRect();
      const x = e.clientX - rect.left - rect.width / 2;
      const y = e.clientY - rect.top - rect.height / 2;
      
      targetTiltX = 60 - (y / 25);
      targetTiltZ = -30 + (x / 25);
      targetPanY = y / 15;
    });

    mapContainer.addEventListener('mouseleave', () => {
      targetTiltX = 60;
      targetTiltZ = -30;
      targetPanY = 0;
    });

    // Lerp smoothing loop for physical weight effect
    function animateParallax() {
      currentTiltX += (targetTiltX - currentTiltX) * 0.1;
      currentTiltZ += (targetTiltZ - currentTiltZ) * 0.1;
      currentPanY += (targetPanY - currentPanY) * 0.1;
      
      mapPlane.style.transform = `rotateX(${currentTiltX}deg) rotateZ(${currentTiltZ}deg) translateY(${currentPanY}px)`;
      requestAnimationFrame(animateParallax);
    }
    animateParallax();
  }

  // ==========================================
  // 9. UPLOAD & INGESTION HUB HANDLERS
  // ==========================================
  const videoFileInput = document.getElementById('video-file-input');
  const coordFileInput = document.getElementById('coord-file-input');
  const videoFileName = document.getElementById('video-file-name');
  const coordFileName = document.getElementById('coord-file-name');
  const processUploadBtn = document.getElementById('process-upload-btn');
  const statusLog = document.getElementById('ingestion-status-log');

  if(videoFileInput && videoFileName) {
    videoFileInput.addEventListener('change', (e) => {
      if(e.target.files.length > 0) videoFileName.textContent = `Selected: ${e.target.files[0].name}`;
    });
  }

  if(coordFileInput && coordFileName) {
    coordFileInput.addEventListener('change', (e) => {
      if(e.target.files.length > 0) coordFileName.textContent = `Selected: ${e.target.files[0].name}`;
    });
  }

  if(processUploadBtn) {
    processUploadBtn.addEventListener('click', () => {
      const hasVideo = videoFileInput && videoFileInput.files.length > 0;
      const hasCoords = coordFileInput && coordFileInput.files.length > 0;

      if(!hasVideo && !hasCoords) {
        if(statusLog) {
          statusLog.textContent = "⚠️ Error: Please upload a video or coordinate file first.";
          scrambleText(statusLog);
        }
        return;
      }

      if(statusLog) {
        statusLog.textContent = "⚙️ Initializing neural vision pipeline & parsing telemetry logs...";
        scrambleText(statusLog);
      }
      
      setTimeout(() => {
        if(statusLog) {
          statusLog.textContent = "✅ Success: Payload ingested. Mapping geospatial nodes to 3D grid...";
          scrambleText(statusLog);
        }
      }, 2000);
    });
  }

});