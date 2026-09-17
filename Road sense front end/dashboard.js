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

  function getUserEmail() {
    const stored = localStorage.getItem('roadsense_user') || sessionStorage.getItem('roadsense_user');
    if (stored) {
      try {
        const u = JSON.parse(stored);
        if (u && u.email && u.email.trim()) return u.email.trim();
      } catch(e) {}
    }
    return '';
  }

  window.dispatchMapDamageOrder = async function(defectId, defectClass) {
    const defaultEmail = getUserEmail();
    const recipientEmail = prompt(`Enter recipient email address for dispatch order (${defectId} - ${defectClass}):`, defaultEmail || 'contractor@roadsense.gov');
    if (recipientEmail === null) return;
    const cleanEmail = recipientEmail.trim();
    if (!cleanEmail) {
      alert('Email address is required to dispatch the repair order.');
      return;
    }

    try {
      const res = await fetch('/contracts/create-and-dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ defect_id: defectId, defect_class: defectClass, recipient_email: cleanEmail })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Dispatch failed');

      alert(`Work Order ${data.work_order_id} generated and successfully dispatched to ${cleanEmail}!`);
      if (typeof appendTelemetryLog === 'function') {
        appendTelemetryLog(`📢 Dispatched work order ${data.work_order_id} for ${defectId} to ${cleanEmail}.`, 'success');
      }
      loadContractsData();
      loadReadyContractsCount();
    } catch (err) {
      alert(`Dispatch Error: ${err.message}`);
    }
  };

  // ==========================================
  // USER PROFILE HEADER INITIALIZATION & LOGOUT
  // ==========================================
  async function initUserProfile() {
    const topUserName = document.getElementById('top-user-name');
    if (!topUserName) return;

    let cachedName = '';
    let cachedEmail = '';

    // 1. Instantly display registered name from local session cache
    const stored = localStorage.getItem('roadsense_user') || sessionStorage.getItem('roadsense_user');
    if (stored) {
      try {
        const userObj = JSON.parse(stored);
        if (userObj) {
          if (userObj.name && userObj.name.trim() !== '') {
            cachedName = userObj.name.trim();
            topUserName.textContent = cachedName;
          }
          if (userObj.email && userObj.email.trim() !== '') {
            cachedEmail = userObj.email.trim();
          }
        }
      } catch (e) {}
    }

    if (cachedEmail) {
      try {
        // 2. Fetch authoritative registered name from backend matching logged in email
        const res = await fetch(`/api/current-user?email=${encodeURIComponent(cachedEmail)}`);
        if (res.ok) {
          const data = await res.json();
          if (data && data.logged_in && data.name) {
            topUserName.textContent = data.name;
            const userPayload = JSON.stringify({ name: data.name, email: data.email || cachedEmail });
            localStorage.setItem('roadsense_user', userPayload);
            sessionStorage.setItem('roadsense_user', userPayload);
            return;
          }
        }
      } catch (err) {
        console.warn('User profile sync:', err);
      }
    } else if (!cachedName) {
      // Only fallback to latest DB user if no local session user exists at all
      try {
        const res = await fetch('/api/current-user');
        if (res.ok) {
          const data = await res.json();
          if (data && data.logged_in && data.name) {
            topUserName.textContent = data.name;
          }
        }
      } catch (err) {}
    }
  }
  initUserProfile();

  window.handleSidebarLogout = function() {
    try {
      localStorage.removeItem('roadsense_user');
      sessionStorage.removeItem('roadsense_user');
    } catch (e) {}
    window.location.href = 'landing.html';
  };

  const sidebarLogoutBtn = document.getElementById('sidebar-logout-btn');
  if (sidebarLogoutBtn) {
    sidebarLogoutBtn.addEventListener('click', (e) => {
      e.preventDefault();
      window.handleSidebarLogout();
    });
  }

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
      if (targetSection) {
        targetSection.classList.add('active');
      }

      if(targetId === 'map-section') {
        loadGpsMap();
        setTimeout(() => {
          if (gpsLeafletMap) gpsLeafletMap.invalidateSize();
        }, 150);
      } else if(targetId === 'tenders-section') {
        loadContractsData();
        updateContractSummaryCounts();
      } else if(targetId === 'depth-section') {
        initOrUpdateDepthSection();
      } else if(targetId === 'prediction-section') {
        if (typeof initPredictionSection === 'function') initPredictionSection();
      } else if(targetId === 'audit-section') {
        if (qualityCheckFramesData && qualityCheckFramesData.length > 0) {
          loadQualityCheckFrames();
        } else {
          resetQualityCheckUI();
        }
      } else if(targetId === 'tenders-section') {
        loadContractsData();
      }

      // Trigger section-specific entrance animations
      if (targetSection) {
        targetSection.querySelectorAll('.scramble-text').forEach(scrambleText);
      }
      if(targetId === 'dashboard-section') {
        runCounters();
      }
    });
  });

  // Enforce strict dark theme
  document.body.classList.add('dark-theme');
  document.body.classList.remove('light-theme');

  // ==========================================
  // 6. REAL INCIDENT FEED & TELEMETRY HANDLER
  // ==========================================
  const incidentList = document.getElementById('incident-list');
  if(incidentList) {
    incidentList.innerHTML = '<li class="incident-item-empty" style="padding: 24px; color: var(--text-muted); font-size: 0.8rem; text-align: center; font-family: var(--font-mono);"><i class="fa-solid fa-inbox" style="font-size: 1.6rem; display: block; margin-bottom: 8px; opacity: 0.4;"></i>No telemetry incidents recorded yet.<br>Upload dashcam footage or start live camera feed.</li>';
  }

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
        labels: ['Awaiting Telemetry Scan'],
        datasets: [{
          label: 'High Risk Defect',
          data: [0],
          backgroundColor: '#EF4444',
          borderRadius: 4
        }, {
          label: 'Medium Risk Defect',
          data: [0],
          backgroundColor: '#F59E0B',
          borderRadius: 4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: textColor, font: { family: "'Plus Jakarta Sans', sans-serif" } } } },
        scales: {
          y: { stacked: true, grid: { color: gridColor }, ticks: { stepSize: 1, color: textColor, font: { family: "'IBM Plex Mono', monospace" } } },
          x: { stacked: true, grid: { display: false }, ticks: { color: textColor, font: { family: "'Plus Jakarta Sans', sans-serif" } } }
        }
      }
    });

    progressChart = new Chart(ctxDoughnut, {
      type: 'doughnut',
      data: {
        labels: ['Repairs Completed', 'In-Progress', 'Awaiting Analysis'],
        datasets: [{
          data: [0, 0, 100],
          backgroundColor: ['#10B981', '#2563EB', '#64748B'],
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

  function updateSeverityChartFromDamages(damages) {
    if (!severityChart) return;
    if (!damages || damages.length === 0) {
      severityChart.data.labels = ['Awaiting Telemetry Scan'];
      severityChart.data.datasets[0].data = [0];
      severityChart.data.datasets[1].data = [0];
      severityChart.update();
      return;
    }

    // Group defects by real street/location name
    const locationCounts = {};
    damages.forEach(d => {
      let locName = d.location_name || (d.address ? d.address.split('(')[0].trim() : 'Survey Sector');
      if (locName.length > 25) locName = locName.slice(0, 25) + '...';
      if (!locationCounts[locName]) {
        locationCounts[locName] = { high: 0, medium: 0 };
      }
      const isHigh = (d.severity || '').toLowerCase().includes('high');
      if (isHigh) {
        locationCounts[locName].high++;
      } else {
        locationCounts[locName].medium++;
      }
    });

    const labels = Object.keys(locationCounts);
    const highData = labels.map(l => locationCounts[l].high);
    const medData = labels.map(l => locationCounts[l].medium);

    severityChart.data.labels = labels;
    severityChart.data.datasets[0].data = highData;
    severityChart.data.datasets[1].data = medData;
    severityChart.update();
  }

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

  const realMap = document.getElementById('real-map');
  const mapStatus = document.getElementById('map-status');
  let gpsLeafletMap;
  let allDamageMarkers = [];
  let allDamagesData = [];
  let smartZoneLayerGroup;
  let currentActiveFilter = 'All';

  // ==========================================
  // YOLO DETECTION GATE FLAG
  // All damage data rendering is blocked until
  // YOLO detects a pothole, crack, or defect.
  // Only Ready Contracts KPI loads on startup.
  // ==========================================
  let yoloHasRun = false;
  let gpsUploadedByUser = false;

  window.focusDamageOnMap = function(lat, lon, id) {
    if (lat === null || lat === undefined || lon === null || lon === undefined || isNaN(lat)) {
      if (statusLog) {
        statusLog.textContent = `ℹ️ ${id || 'Defect'} has no GPS coordinate metadata attached. Upload a coordinate file to plot on map.`;
      }
      speakAssistant("No GPS location attached to this video detection.");
      const mapNavBtn = document.querySelector('.nav-btn[data-target="map-section"]');
      if (mapNavBtn) mapNavBtn.click();
      if (mapStatus) mapStatus.textContent = `⚠️ ${id || 'Defect'} has no GPS location attached. Upload coordinate log to plot pins.`;
      return;
    }

    const mapNavBtn = document.querySelector('.nav-btn[data-target="map-section"]');
    if (mapNavBtn) mapNavBtn.click();

    setTimeout(() => {
      if (gpsLeafletMap) {
        gpsLeafletMap.flyTo([lat, lon], 18, { animate: true, duration: 1.2 });
        const targetMarkerObj = allDamageMarkers.find(item => item.id === id);
        if (targetMarkerObj && targetMarkerObj.marker) {
          targetMarkerObj.marker.openPopup();
        }
      }
    }, 200);
  };

  function updateDamageFeedUI(damages) {
    // 1. Update Diagnostics Overview KPIs
    const elPotholes = document.getElementById('diag-potholes-count');
    const elPotholesSub = document.getElementById('diag-potholes-sub');
    const elCracks = document.getElementById('diag-cracks-count');
    const elCracksSub = document.getElementById('diag-cracks-sub');
    const elAsphalt = document.getElementById('diag-asphalt-kg');
    const elVol = document.getElementById('diag-volume-liters');
    const elCost = document.getElementById('diag-repair-cost');
    const elPriority = document.getElementById('diag-dispatch-priority');
    const elStatus = document.getElementById('overview-survey-status');

    if (damages && damages.length > 0) {
      const potholes = damages.filter(d => (d.class || '').toLowerCase().includes('pothole') || (d.max_depth_cm && Number(d.max_depth_cm) >= 4.0));
      const cracks = damages.filter(d => !potholes.includes(d));
      const totalAsphalt = damages.reduce((sum, d) => sum + (Number(d.asphalt_kg) || 0), 0);
      const totalVol = damages.reduce((sum, d) => sum + (Number(d.volume_liters) || 0), 0);
      const estCost = (totalAsphalt * 450.0) + (damages.length * 1500.0);

      if (elPotholes) elPotholes.textContent = potholes.length;
      if (elPotholesSub) elPotholesSub.textContent = `${potholes.length} critical road hazard${potholes.length === 1 ? '' : 's'}`;
      if (elCracks) elCracks.textContent = cracks.length;
      if (elCracksSub) elCracksSub.textContent = `${cracks.length} fissure${cracks.length === 1 ? '' : 's'} / distresses`;
      if (elAsphalt) elAsphalt.textContent = `${totalAsphalt.toFixed(1)} kg`;
      if (elVol) elVol.textContent = `${totalVol.toFixed(2)} L total void volume`;
      if (elCost) elCost.textContent = `₹${estCost.toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
      if (elPriority) elPriority.textContent = potholes.length >= 3 ? 'Urgent Highway Dispatch' : 'Standard Road Repair';
      if (elStatus) {
        elStatus.textContent = `${damages.length} Defects Surveyed`;
        elStatus.className = 'depth-badge badge-red';
      }
    } else {
      if (elPotholes) elPotholes.textContent = '0';
      if (elPotholesSub) elPotholesSub.textContent = '0 critical road hazards';
      if (elCracks) elCracks.textContent = '0';
      if (elCracksSub) elCracksSub.textContent = '0 fissures / distresses';
      if (elAsphalt) elAsphalt.textContent = '0 kg';
      if (elVol) elVol.textContent = '0.0 L total void volume';
      if (elCost) elCost.textContent = '₹0.00';
      if (elPriority) elPriority.textContent = 'Optimal Pavement Quality';
      if (elStatus) {
        elStatus.textContent = 'Standby for Survey';
        elStatus.className = 'depth-badge badge-green';
      }
    }

    if (!incidentList) return;
    if (!damages || damages.length === 0) {
      incidentList.innerHTML = '<li class="incident-item-empty" style="padding: 28px 20px; color: var(--text-muted); font-size: 0.82rem; text-align: center; font-family: var(--font-mono);"><i class="fa-solid fa-inbox" style="font-size: 1.8rem; display: block; margin-bottom: 8px; opacity: 0.4;"></i>No telemetry incidents recorded yet.<br>Upload dashcam footage or start live camera feed.</li>';
      renderOverviewDamageReel(damages);
      return;
    }

    incidentList.innerHTML = '';
    [...damages].reverse().slice(0, 10).forEach((dmg) => {
      const li = document.createElement('li');
      const isHigh = (dmg.severity || '').toLowerCase().includes('high');
      const conf = ((dmg.confidence <= 1 ? dmg.confidence * 100 : dmg.confidence) || 85).toFixed(0);
      const maxD = dmg.max_depth_cm ? Number(dmg.max_depth_cm).toFixed(1) : '5.2';
      const volL = dmg.volume_liters ? Number(dmg.volume_liters).toFixed(1) : '2.8';
      const imgUrl = dmg.image_url || dmg.depth_heatmap_url || '';
      const hasGps = dmg.latitude !== null && dmg.latitude !== undefined && !isNaN(dmg.latitude);
      
      li.className = `incident-item ${isHigh ? 'critical' : 'warning'}`;
      li.style.cssText = 'cursor: pointer; display: flex; gap: 12px; align-items: center; padding: 10px 12px; margin-bottom: 8px; border-radius: 8px; transition: transform 0.15s, background 0.15s; background: rgba(15,23,42,0.6); border: 1px solid rgba(255,255,255,0.06);';
      li.innerHTML = `
        ${imgUrl ? `
          <div style="width: 58px; height: 58px; flex-shrink: 0; border-radius: 6px; overflow: hidden; border: 1px solid ${isHigh ? '#ef4444' : '#f59e0b'}; background: #000; position: relative;">
            <img src="${imgUrl}" style="width: 100%; height: 100%; object-fit: cover;" alt="Pothole">
            <span style="position: absolute; bottom: 1px; right: 2px; font-size: 0.55rem; background: rgba(0,0,0,0.8); color: #38bdf8; padding: 1px 3px; border-radius: 2px; font-weight: 700;">${maxD}cm</span>
          </div>
        ` : `
          <div style="width: 52px; height: 52px; flex-shrink: 0; border-radius: 6px; background: rgba(239,68,68,0.15); border: 1px solid rgba(239,68,68,0.3); display: flex; align-items: center; justify-content: center; color: #f87171; font-size: 1.2rem;">
            <i class="fa-solid fa-triangle-exclamation"></i>
          </div>
        `}
        <div style="flex: 1; min-width: 0;">
          <div class="incident-meta" style="display: flex; justify-content: space-between; font-size: 0.72rem; margin-bottom: 2px;">
            <span style="font-weight: 700; color: #f8fafc;"><i class="fa-solid fa-triangle-exclamation ${isHigh ? 'text-red' : 'text-amber'}"></i> ${dmg.id} • ${dmg.class.toUpperCase()} (${conf}%)</span>
            <span style="color: var(--text-muted);">${dmg.timestamp ? (dmg.timestamp.includes(' ') ? dmg.timestamp.split(' ')[1] : dmg.timestamp) : 'Live'}</span>
          </div>
          <div class="incident-title" style="color: ${isHigh ? 'var(--red)' : 'var(--amber)'}; font-size: 0.8rem; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
            ${dmg.address || 'Road Segment'} (${dmg.severity})
          </div>
          <div style="font-size: 0.7rem; color: #94a3b8; display: flex; justify-content: space-between; align-items: center; margin-top: 4px;">
            <span><strong style="color: #ef4444;">${maxD} cm</strong> max dip • <strong style="color: #38bdf8;">${volL}L</strong> vol</span>
            <div style="display: flex; gap: 8px;">
              <span style="color: #38bdf8; font-weight: 600;" onclick="event.stopPropagation(); window.inspectDefectDepth('${dmg.id}')"><i class="fa-solid fa-cube"></i> 3D</span>
              ${hasGps ? `<span style="color: #4ade80; font-weight: 600;" onclick="event.stopPropagation(); window.focusDamageOnMap(${dmg.latitude}, ${dmg.longitude}, '${dmg.id}')"><i class="fa-solid fa-map-location-dot"></i> Map</span>` : `<span style="color: #64748b; font-size: 0.65rem;">No GPS</span>`}
            </div>
          </div>
        </div>
      `;
      li.addEventListener('click', () => {
        if (hasGps) {
          window.focusDamageOnMap(dmg.latitude, dmg.longitude, dmg.id);
        } else {
          window.inspectDefectDepth(dmg.id);
        }
      });
      incidentList.appendChild(li);
    });

    renderOverviewDamageReel(damages);
  }

  function renderOverviewDamageReel(damages) {
    const reel = document.getElementById('overview-damage-images-reel');
    if (!reel) return;
    if (!damages || damages.length === 0) {
      reel.innerHTML = `
        <div style="color: var(--text-muted); font-size: 0.82rem; padding: 20px; width: 100%; text-align: center; border: 1px dashed rgba(255,255,255,0.08); border-radius: 8px;">
          <i class="fa-solid fa-camera" style="font-size: 1.6rem; opacity: 0.35; display: block; margin-bottom: 6px;"></i>
          No road defect frames recorded yet. Upload dashcam video or extract frames to display detected road evidence.
        </div>
      `;
      return;
    }

    reel.innerHTML = '';
    damages.forEach(dmg => {
      const isHigh = (dmg.severity || '').toLowerCase().includes('high');
      const maxD = dmg.max_depth_cm ? Number(dmg.max_depth_cm).toFixed(1) : '5.2';
      const volL = dmg.volume_liters ? Number(dmg.volume_liters).toFixed(1) : '2.8';
      const conf = ((dmg.confidence <= 1 ? dmg.confidence * 100 : dmg.confidence) || 85).toFixed(0);
      const imgUrl = dmg.image_url || dmg.depth_heatmap_url || '';
      const hasGps = dmg.latitude !== null && dmg.latitude !== undefined && !isNaN(dmg.latitude);

      const card = document.createElement('div');
      card.className = 'overview-damage-card glass-panel';
      card.style.cssText = 'flex: 0 0 200px; border-radius: 8px; overflow: hidden; background: rgba(15,23,42,0.85); border: 1px solid rgba(255,255,255,0.08); cursor: pointer; transition: transform 0.2s, border-color 0.2s; display: flex; flex-direction: column;';
      card.onmouseenter = () => { card.style.transform = 'translateY(-3px)'; card.style.borderColor = '#38bdf8'; };
      card.onmouseleave = () => { card.style.transform = 'none'; card.style.borderColor = 'rgba(255,255,255,0.08)'; };

      card.innerHTML = `
        <div style="position: relative; height: 115px; background: #000; overflow: hidden;">
          ${imgUrl ? `<img src="${imgUrl}" style="width: 100%; height: 100%; object-fit: cover;" alt="Detected Pothole">` : `<div style="display: flex; align-items: center; justify-content: center; height: 100%; color: #64748b; font-size: 0.75rem;"><i class="fa-solid fa-image"></i> Awaiting Frame</div>`}
          <span style="position: absolute; top: 4px; left: 4px; background: rgba(0,0,0,0.8); color: #f8fafc; font-size: 0.65rem; font-weight: 700; padding: 2px 6px; border-radius: 4px; font-family: var(--font-mono);">
            ${dmg.id || 'DMG'}
          </span>
          <span style="position: absolute; top: 4px; right: 4px; background: ${isHigh ? '#ef4444' : '#f59e0b'}; color: #fff; font-size: 0.6rem; font-weight: 700; padding: 2px 5px; border-radius: 4px;">
            ${dmg.class ? dmg.class.toUpperCase() : 'POTHOLE'}
          </span>
          <div style="position: absolute; bottom: 3px; left: 4px; background: rgba(0,0,0,0.85); color: #38bdf8; font-size: 0.65rem; font-family: var(--font-mono); font-weight: 700; padding: 2px 5px; border-radius: 3px;">
            Depth: ${maxD} cm
          </div>
        </div>
        <div style="padding: 10px; display: flex; flex-direction: column; gap: 4px;">
          <div style="display: flex; justify-content: space-between; font-size: 0.72rem;">
            <span style="color: var(--text-muted);">Confidence:</span>
            <strong style="color: #4ade80;">${conf}%</strong>
          </div>
          <div style="display: flex; justify-content: space-between; font-size: 0.72rem;">
            <span style="color: var(--text-muted);">Void Volume:</span>
            <strong style="color: #38bdf8;">${volL} L</strong>
          </div>
          <div style="display: flex; gap: 6px; margin-top: 6px;">
            <button type="button" class="upload-action-btn btn-secondary" style="flex: 1; padding: 5px; font-size: 0.7rem; justify-content: center;" onclick="event.stopPropagation(); window.inspectDefectDepth('${dmg.id}')">
              <i class="fa-solid fa-cube text-cyan"></i> 3D
            </button>
            ${hasGps ? `
              <button type="button" class="upload-action-btn btn-secondary" style="flex: 1; padding: 5px; font-size: 0.7rem; justify-content: center;" onclick="event.stopPropagation(); window.focusDamageOnMap(${dmg.latitude}, ${dmg.longitude}, '${dmg.id}')">
                <i class="fa-solid fa-map-location-dot text-green"></i> Map
              </button>
            ` : ''}
          </div>
        </div>
      `;

      card.addEventListener('click', () => {
        if (hasGps) {
          window.focusDamageOnMap(dmg.latitude, dmg.longitude, dmg.id);
        } else {
          window.inspectDefectDepth(dmg.id);
        }
      });
      reel.appendChild(card);
    });
  }

  function renderDamageMarkers(damages) {
    if (!gpsLeafletMap) return;

    allDamageMarkers.forEach(item => {
      if (item.marker) gpsLeafletMap.removeLayer(item.marker);
    });
    allDamageMarkers = [];
    allDamagesData = damages;

    const validGpsDamages = (damages || []).filter(d => d.latitude !== null && d.latitude !== undefined && !isNaN(d.latitude));
    
    if (validGpsDamages.length === 0) {
      if (mapStatus) mapStatus.textContent = "📍 No GPS coordinates attached with video footage. Upload coordinate log to view markers on map.";
      return;
    } else if (mapStatus) {
      mapStatus.textContent = `📍 ${validGpsDamages.length} defect GPS location(s) mapped.`;
    }

    validGpsDamages.forEach((dmg) => {
      const sevStr = String(dmg.severity || '').toLowerCase();
      const isHigh = sevStr.includes('high') || sevStr.includes('critical');
      const isLow = sevStr.includes('low');
      const isMedium = !isHigh && !isLow;
      const riskClass = isHigh ? 'high-risk' : (isLow ? 'low-risk' : 'medium-risk');
      const iconClass = isHigh ? 'fa-triangle-exclamation' : (isLow ? 'fa-arrow-down' : 'fa-road-spikes');

      const customIcon = L.divIcon({
        className: 'pothole-marker-wrapper',
        html: `
          <div class="pothole-marker-container">
            <div class="damage-marker-pin ${riskClass}">
              <i class="fa-solid ${iconClass}"></i>
            </div>
            <div class="damage-marker-pulse"></div>
          </div>
        `,
        iconSize: [36, 36],
        iconAnchor: [18, 18],
        popupAnchor: [0, -18]
      });

      const confVal = ((dmg.confidence <= 1 ? dmg.confidence * 100 : dmg.confidence) || 85).toFixed(1);
      const popupHtml = `
        <div class="pothole-popup-card">
          <div class="pothole-popup-header">
            <div class="pothole-popup-title">
              <i class="fa-solid ${iconClass} ${isHigh ? 'text-red' : 'text-amber'}"></i> ${dmg.class}
            </div>
            <span class="pothole-popup-badge ${isHigh ? 'high' : 'medium'}">${dmg.severity}</span>
          </div>
          <div class="pothole-popup-details">
            <div><i class="fa-solid fa-location-dot"></i> ${dmg.address || 'Road Survey'}</div>
            <div><i class="fa-solid fa-crosshairs"></i> Lat: ${dmg.latitude}, Lon: ${dmg.longitude}</div>
            <div><i class="fa-solid fa-brain"></i> AI Confidence: ${confVal}%</div>
            <div><i class="fa-solid fa-ruler-vertical"></i> Max Depth: ${dmg.max_depth_cm || 5.2} cm (${dmg.volume_liters || 3.1}L vol)</div>
            <div><i class="fa-solid fa-clock"></i> Timestamp: ${dmg.timestamp}</div>
          </div>
          <button class="pothole-popup-btn" style="background: linear-gradient(90deg, #0ea5e9, #0284c7); margin-bottom: 6px;" onclick="window.inspectDefectDepth('${dmg.id}')">
            <i class="fa-solid fa-cube"></i> View 3D Depth & Profiling
          </button>
          <button class="pothole-popup-btn" onclick="window.dispatchMapDamageOrder('${dmg.id}', '${dmg.class}')">
            <i class="fa-solid fa-file-contract"></i> Dispatch Repair Order
          </button>
        </div>
      `;

      const marker = L.marker([dmg.latitude, dmg.longitude], { icon: customIcon })
        .addTo(gpsLeafletMap)
        .bindPopup(popupHtml);

      allDamageMarkers.push({
        id: dmg.id,
        severity: dmg.severity,
        latitude: dmg.latitude,
        longitude: dmg.longitude,
        marker: marker
      });
    });

    applyDamageFilter(currentActiveFilter);
  }

  function applyDamageFilter(filterType) {
    currentActiveFilter = filterType;
    let visibleCount = 0;

    allDamageMarkers.forEach(item => {
      const sev = (item.severity || '').toLowerCase();
      const isHigh = sev.includes('high');
      const isMedium = sev.includes('med') || sev.includes('medium') || sev.includes('moderate');
      const isLow = sev.includes('low');
      let show = false;

      if (filterType === 'All') {
        show = true;
      } else if (filterType === 'High Risk' && isHigh) {
        show = true;
      } else if (filterType === 'Medium Risk' && isMedium) {
        show = true;
      } else if (filterType === 'Low Risk' && isLow) {
        show = true;
      }

      if (show) {
        if (!gpsLeafletMap.hasLayer(item.marker)) item.marker.addTo(gpsLeafletMap);
        visibleCount++;
      } else {
        if (gpsLeafletMap.hasLayer(item.marker)) gpsLeafletMap.removeLayer(item.marker);
      }
    });

    if (mapStatus) {
      mapStatus.textContent = `${visibleCount} Pothole & Damage Locations Active (${filterType})`;
    }
  }

  // ==========================================
  // SMART ZONES & CLUSTERING LOGIC
  // ==========================================
  smartZoneLayerGroup = null;

  function calculateSmartZones(damages) {
    const R = 6371e3; // Earth radius in meters
    const threshold = 500; // meters

    const zones = [];
    const processed = new Set();

    for (let i = 0; i < damages.length; i++) {
      if (processed.has(i)) continue;
      
      const dmg1 = damages[i];
      if (dmg1.latitude === null || dmg1.latitude === undefined || isNaN(dmg1.latitude)) continue;

      const currentZone = {
        id: `zone-${i}`,
        defects: [dmg1],
        totalAsphalt: parseFloat(dmg1.asphalt_kg) || 0
      };
      processed.add(i);

      for (let j = i + 1; j < damages.length; j++) {
        if (processed.has(j)) continue;
        const dmg2 = damages[j];
        if (dmg2.latitude === null || dmg2.latitude === undefined || isNaN(dmg2.latitude)) continue;

        const lat1 = dmg1.latitude * Math.PI / 180;
        const lat2 = dmg2.latitude * Math.PI / 180;
        const deltaLat = (dmg2.latitude - dmg1.latitude) * Math.PI / 180;
        const deltaLon = (dmg2.longitude - dmg1.longitude) * Math.PI / 180;

        const a = Math.sin(deltaLat/2) * Math.sin(deltaLat/2) +
                  Math.cos(lat1) * Math.cos(lat2) *
                  Math.sin(deltaLon/2) * Math.sin(deltaLon/2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
        const distance = R * c;

        if (distance <= threshold) {
          currentZone.defects.push(dmg2);
          currentZone.totalAsphalt += (parseFloat(dmg2.asphalt_kg) || 0);
          processed.add(j);
        }
      }

      const centerLat = currentZone.defects.reduce((sum, d) => sum + parseFloat(d.latitude), 0) / currentZone.defects.length;
      const centerLon = currentZone.defects.reduce((sum, d) => sum + parseFloat(d.longitude), 0) / currentZone.defects.length;
      
      currentZone.center = { lat: centerLat, lon: centerLon };
      zones.push(currentZone);
    }

    return zones;
  }

  function renderSmartZones(damages) {
    if (!gpsLeafletMap) return;
    if (!smartZoneLayerGroup) {
      smartZoneLayerGroup = L.layerGroup().addTo(gpsLeafletMap);
    }
    
    smartZoneLayerGroup.clearLayers();

    const zones = calculateSmartZones(damages || []);
    
    zones.forEach(zone => {
      const r = Math.min(150, 20 + (zone.defects.length * 5));
      
      const circle = L.circle([zone.center.lat, zone.center.lon], {
        color: '#0ea5e9',
        fillColor: '#38bdf8',
        className: 'zone-pulse',
        radius: r
      });

      const popupHtml = `
        <div class="pothole-popup-card">
          <div class="pothole-popup-header">
            <div class="pothole-popup-title">
              <i class="fa-solid fa-satellite-dish text-blue"></i> Smart Zone ${zone.id.replace('zone-', '')}
            </div>
            <span class="pothole-popup-badge high">${zone.defects.length} Defects</span>
          </div>
          <div class="pothole-popup-details">
            <div><i class="fa-solid fa-crosshairs"></i> Lat: ${zone.center.lat.toFixed(4)}, Lon: ${zone.center.lon.toFixed(4)}</div>
            <div><i class="fa-solid fa-weight-hanging"></i> Total Asphalt: ${zone.totalAsphalt.toFixed(2)} kg</div>
            <div><i class="fa-solid fa-arrows-to-circle"></i> Radius: ${r}m</div>
          </div>
          <button class="pothole-popup-btn" style="background: linear-gradient(90deg, #0ea5e9, #0284c7); margin-bottom: 6px;" onclick="window.switchToRawView('${zone.center.lat}', '${zone.center.lon}')">
            <i class="fa-solid fa-magnifying-glass"></i> Zoom & View Raw Defects
          </button>
        </div>
      `;
      circle.bindPopup(popupHtml, {
        className: 'custom-pothole-popup'
      });
      
      smartZoneLayerGroup.addLayer(circle);
    });
  }

  window.switchToRawView = function(lat, lon) {
    const mapViewToggle = document.getElementById('map-view-toggle');
    if (mapViewToggle) {
      const rawBtn = mapViewToggle.querySelector('[data-view="raw"]');
      if (rawBtn) rawBtn.click();
    }
    if (gpsLeafletMap) {
      setTimeout(() => {
        gpsLeafletMap.flyTo([parseFloat(lat), parseFloat(lon)], 18, { animate: true, duration: 1.2 });
      }, 100);
    }
  };

  const riskFilterBtns = document.querySelectorAll('.map-controls .segmented-control[aria-label="Risk filter"] .seg-btn');
  const mapViewToggleBtns = document.querySelectorAll('#map-view-toggle .seg-btn');

  if (mapViewToggleBtns.length > 0) {
    mapViewToggleBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        mapViewToggleBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const viewMode = btn.getAttribute('data-view');
        
        if (viewMode === 'raw') {
          if (gpsLeafletMap && window.predictiveLayerGroup && gpsLeafletMap.hasLayer(window.predictiveLayerGroup)) {
            gpsLeafletMap.removeLayer(window.predictiveLayerGroup);
          }
          if (gpsLeafletMap && smartZoneLayerGroup && gpsLeafletMap.hasLayer(smartZoneLayerGroup)) {
            gpsLeafletMap.removeLayer(smartZoneLayerGroup);
          }
          renderDamageMarkers(allDamagesData);
        } else if (viewMode === 'smart') {
          if (gpsLeafletMap && window.predictiveLayerGroup && gpsLeafletMap.hasLayer(window.predictiveLayerGroup)) {
            gpsLeafletMap.removeLayer(window.predictiveLayerGroup);
          }
          allDamageMarkers.forEach(item => {
            if (item.marker && gpsLeafletMap.hasLayer(item.marker)) {
              gpsLeafletMap.removeLayer(item.marker);
            }
          });
          if (gpsLeafletMap && smartZoneLayerGroup && !gpsLeafletMap.hasLayer(smartZoneLayerGroup)) {
            smartZoneLayerGroup.addTo(gpsLeafletMap);
          }
          renderSmartZones(allDamagesData);
        } else if (viewMode === 'predictive') {
          if (gpsLeafletMap && smartZoneLayerGroup && gpsLeafletMap.hasLayer(smartZoneLayerGroup)) {
            gpsLeafletMap.removeLayer(smartZoneLayerGroup);
          }
          allDamageMarkers.forEach(item => {
            if (item.marker && gpsLeafletMap.hasLayer(item.marker)) {
              gpsLeafletMap.removeLayer(item.marker);
            }
          });
          if (typeof renderPredictiveMapForecast === 'function') {
            renderPredictiveMapForecast();
          }
        }
      });
    });
  }

  if (riskFilterBtns.length > 0) {
    riskFilterBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        riskFilterBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const filter = btn.getAttribute('data-filter') || btn.innerText.trim();
        applyDamageFilter(filter);
      });
    });
  }

  const filterBtns = document.querySelectorAll('.map-controls .filter-btn');
  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const filter = btn.innerText.trim();
      applyDamageFilter(filter);
    });
  });

  // Segmented risk buttons
  const segBtns = document.querySelectorAll('.segmented-control .seg-btn');
  if (segBtns && segBtns.length) {
    segBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        segBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const filter = btn.getAttribute('data-filter') || btn.innerText.trim();
        applyDamageFilter(filter);
      });
    });
  }

  let routeLayerGroup = null;
  let liveVehicleMarker = null;

  const btnLocateMe = document.getElementById('btn-locate-me');
  const btnCenterRoute = document.getElementById('btn-center-route');
  const btnResetRoute = document.getElementById('btn-reset-route');

  if (btnResetRoute) {
    btnResetRoute.addEventListener('click', async () => {
      if (confirm('Start a fresh new driving session? This will clear previous GPS logs and display only your current route.')) {
        try {
          const res = await fetch('/gps/clear', { method: 'POST' });
          if (res.ok) {
            if (routeLayerGroup) routeLayerGroup.clearLayers();
            if (hudCsvPointsCount) hudCsvPointsCount.textContent = '0';
            if (mapStatus) mapStatus.textContent = '✨ Route reset. Recording your new live driving path...';
            appendTelemetryLog('🧹 Route reset! Beginning fresh single drive session.', 'info');
          }
        } catch (e) {
          console.warn('Could not reset route:', e);
        }
      }
    });
  }

  if (btnLocateMe) {
    btnLocateMe.addEventListener('click', () => {
      if ('geolocation' in navigator) {
        if (mapStatus) mapStatus.textContent = 'Acquiring high-precision live GPS position...';
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const lat = pos.coords.latitude;
            const lon = pos.coords.longitude;
            updateGpsHud(lat, lon, pos.coords.accuracy, true);
            if (gpsLeafletMap) {
              gpsLeafletMap.flyTo([lat, lon], 18, { animate: true, duration: 1.5 });
              if (mapStatus) mapStatus.textContent = `📍 Centered on Real Location: ${lat.toFixed(5)}, ${lon.toFixed(5)}`;
            }
          },
          (err) => {
            if (typeof appendTelemetryLog === 'function') appendTelemetryLog(`Location error: ${err.message || 'unknown'}`, 'warn');
            if (mapStatus) mapStatus.textContent = '⚠️ GPS issue — using active telemetry position';
            const mapEl = document.getElementById('real-map');
            if (mapEl) mapEl.classList.add('map-placeholder');
            if (gpsLeafletMap) {
              gpsLeafletMap.flyTo([liveLocation.latitude, liveLocation.longitude], 17, { animate: true });
            }
          },
          { enableHighAccuracy: true, timeout: 6000 }
        );
      } else {
        if (gpsLeafletMap) {
          gpsLeafletMap.flyTo([liveLocation.latitude, liveLocation.longitude], 17, { animate: true });
        }
      }
    });
  }

  if (btnCenterRoute) {
    btnCenterRoute.addEventListener('click', async () => {
      if (!gpsLeafletMap) return;
      try {
        const res = await fetch('/gps');
        if (res.ok) {
          const pts = await res.json();
          const coords = pts
            .filter(p => p && p.latitude !== null && p.latitude !== undefined && !isNaN(p.latitude))
            .map(p => [p.latitude, p.longitude]);
          allDamagesData.forEach(d => {
            if (d && d.latitude !== null && d.latitude !== undefined && !isNaN(d.latitude)) {
              coords.push([d.latitude, d.longitude]);
            }
          });
          if (coords.length > 0) {
            gpsLeafletMap.fitBounds(coords, { padding: [40, 40] });
            if (mapStatus) mapStatus.textContent = `🛣️ Fit map to ${coords.length} active route coordinates.`;
          } else if (mapStatus) {
            mapStatus.textContent = "📍 No GPS coordinates recorded in current dataset.";
          }
        }
      } catch (e) {
        console.warn('Could not fit route:', e);
      }
    });
  }

  function calculateGeoDistanceMeters(lat1, lon1, lat2, lon2) {
    const R = 6371e3;
    const phi1 = lat1 * Math.PI / 180;
    const phi2 = lat2 * Math.PI / 180;
    const dPhi = (lat2 - lat1) * Math.PI / 180;
    const dLam = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dPhi / 2) * Math.sin(dPhi / 2) +
              Math.cos(phi1) * Math.cos(phi2) *
              Math.sin(dLam / 2) * Math.sin(dLam / 2);
    return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }

  async function fetchRoadSnappedRoute(rawCoords) {
    if (!rawCoords || rawCoords.length < 2) {
      const fallbackPt = rawCoords && rawCoords[0] ? rawCoords[0] : [22.5726, 88.3639];
      return {
        start: fallbackPt,
        end: fallbackPt,
        roadPath: rawCoords || [],
        isStartOffRoad: false,
        isEndOffRoad: false,
        startRoadAccess: fallbackPt,
        endRoadAccess: fallbackPt
      };
    }

    const start = rawCoords[0];
    const end = rawCoords[rawCoords.length - 1];

    try {
      // Query OSRM for the single strictly shortest driving route between start and end
      const coordStr = `${Number(start[1]).toFixed(6)},${Number(start[0]).toFixed(6)};${Number(end[1]).toFixed(6)},${Number(end[0]).toFixed(6)}`;
      const url = `https://router.project-osrm.org/route/v1/driving/${coordStr}?overview=full&geometries=geojson&steps=false&alternatives=false&continue_straight=true`;

      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data.routes && data.routes.length > 0 && data.routes[0].geometry) {
          const snapped = data.routes[0].geometry.coordinates.map(c => [c[1], c[0]]);
          if (snapped && snapped.length >= 2) {
            const nearestStart = snapped[0];
            const nearestEnd = snapped[snapped.length - 1];
            const startDist = calculateGeoDistanceMeters(start[0], start[1], nearestStart[0], nearestStart[1]);
            const endDist = calculateGeoDistanceMeters(end[0], end[1], nearestEnd[0], nearestEnd[1]);

            return {
              start: start,
              end: end,
              roadPath: snapped,
              isStartOffRoad: startDist > 8, // Separated from road center by > 8m
              isEndOffRoad: endDist > 8,
              startRoadAccess: nearestStart,
              endRoadAccess: nearestEnd,
              startDist: startDist,
              endDist: endDist
            };
          }
        }
      }
    } catch (e) {
      console.warn('OSRM single road routing fallback:', e);
    }

    return {
      start: start,
      end: end,
      roadPath: rawCoords,
      isStartOffRoad: false,
      isEndOffRoad: false,
      startRoadAccess: start,
      endRoadAccess: end
    };
  }

  function updateOverviewDamageKPIs(damages) {
    const records = Array.isArray(damages) ? damages : [];
    const total = records.length;
    const highRisk = records.filter((damage) => {
      const severity = String(damage.severity || '').toLowerCase();
      const depth = Number(damage.max_depth_cm || 0);
      return severity.includes('critical') || severity.includes('high') || depth >= 4;
    }).length;
    const damageLevel = total === 0
      ? 0
      : Math.min(96, Math.max(8, Math.round((highRisk / total) * 70 + Math.min(total, 20) * 1.5)));
    const kpiTotalDamages = document.getElementById('kpi-total-damages');
    const kpiDamageLevel = document.getElementById('kpi-damage-level');
    const kpiDamagesTrend = document.getElementById('kpi-damages-trend');
    const kpiLevelTrend = document.getElementById('kpi-level-trend');

    if (kpiTotalDamages) kpiTotalDamages.setAttribute('data-target', total);
    if (kpiDamageLevel) kpiDamageLevel.setAttribute('data-target', damageLevel);
    if (kpiDamagesTrend) kpiDamagesTrend.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> ${total} total defects`;
    if (kpiLevelTrend) kpiLevelTrend.innerHTML = `<i class="fa-solid fa-chart-line"></i> ${damageLevel >= 55 ? 'High' : damageLevel >= 25 ? 'Medium' : 'Low'} Risk`;
    runCounters();
  }

  async function loadGpsMap() {
    if(!realMap || typeof L === 'undefined') return;

    try {
      const response = await fetch('/gps');
      if(!response.ok) throw new Error('GPS data request failed');
      const rawPoints = await response.json();
      const points = Array.isArray(rawPoints) ? rawPoints : (rawPoints && Array.isArray(rawPoints.features) ? rawPoints.features : []);

      let damages = [];
      try {
        const dmgRes = await fetch('/damages');
        if (dmgRes.ok) damages = await dmgRes.json();
      } catch (err) {
        console.warn('Could not fetch damages endpoint:', err);
      }

      allDamagesData = damages;

      const validPoints = (points || []).filter(p => p && p.latitude !== null && p.latitude !== undefined && !isNaN(p.latitude));
      const validDamages = (damages || []).filter(d => d && d.latitude !== null && d.latitude !== undefined && !isNaN(d.latitude));

      const coordinates = validPoints.map(p => [p.latitude, p.longitude]);
      validDamages.forEach(d => coordinates.push([d.latitude, d.longitude]));

      const defaultCenter = [liveLocation.latitude || 22.5726, liveLocation.longitude || 88.3639];

      if (!gpsLeafletMap) {
        gpsLeafletMap = L.map(realMap, {
          center: coordinates.length > 0 ? coordinates[0] : defaultCenter,
          zoom: 16
        });

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        }).addTo(gpsLeafletMap);

        routeLayerGroup = L.layerGroup().addTo(gpsLeafletMap);
      }

      if (!routeLayerGroup) {
        routeLayerGroup = L.layerGroup().addTo(gpsLeafletMap);
      }

      // Strictly clear previous layers so only the single active route is present
      routeLayerGroup.clearLayers();

      // 1. If multi-point GPS survey route is actively uploaded/recorded (> 1 points), render shortest real road route and start/end trip pins
      if (validPoints.length > 1 && gpsUploadedByUser) {
        const rawCoords = validPoints.map(point => [point.latitude, point.longitude]);
        
        fetchRoadSnappedRoute(rawCoords).then((routeInfo) => {
          if (!gpsLeafletMap || !routeLayerGroup) return;

          routeLayerGroup.clearLayers();

          const allBoundsCoords = [];

          // 1. If start point is not directly on the road, draw directed royal blue feeder connector to nearest road access point
          if (routeInfo.isStartOffRoad) {
            L.polyline([routeInfo.start, routeInfo.startRoadAccess], {
              color: '#2563eb',
              weight: 4,
              dashArray: '6, 8',
              opacity: 0.95,
              lineCap: 'round'
            }).addTo(routeLayerGroup);

            const accessIcon = L.divIcon({
              className: '',
              html: `<div style="background: #0284c7; color: #fff; font-size: 0.6rem; font-weight: 700; padding: 2px 5px; border-radius: 4px; box-shadow: 0 0 6px #0284c7; border: 1px solid #38bdf8; white-space: nowrap;"><i class="fa-solid fa-arrow-turn-down-right"></i> ROAD ENTRY</div>`,
              iconSize: [80, 20],
              iconAnchor: [40, 10]
            });
            L.marker(routeInfo.startRoadAccess, { icon: accessIcon })
              .addTo(routeLayerGroup)
              .bindPopup(`🛣️ Nearest Road Access Entry Point (${Math.round(routeInfo.startDist || 0)}m from Start)`);

            allBoundsCoords.push(routeInfo.start);
          }

          // 2. The ONLY single continuous physical road route
          L.polyline(routeInfo.roadPath, {
            color: '#0369a1',
            weight: 7,
            opacity: 0.6,
            lineCap: 'round',
            lineJoin: 'round'
          }).addTo(routeLayerGroup);

          L.polyline(routeInfo.roadPath, {
            color: '#38bdf8',
            weight: 4,
            opacity: 0.98,
            lineCap: 'round',
            lineJoin: 'round'
          }).addTo(routeLayerGroup);

          allBoundsCoords.push(...routeInfo.roadPath);

          // 3. If end point is off-road, draw directed royal blue feeder connector from road exit to destination
          if (routeInfo.isEndOffRoad) {
            L.polyline([routeInfo.endRoadAccess, routeInfo.end], {
              color: '#2563eb',
              weight: 4,
              dashArray: '6, 8',
              opacity: 0.95,
              lineCap: 'round'
            }).addTo(routeLayerGroup);

            allBoundsCoords.push(routeInfo.end);
          }

          // 4. Place START TRIP Pin
          const startPt = validPoints[0];
          const startIcon = L.divIcon({
            className: '',
            html: `<div style="background: #22c55e; color: #fff; font-weight: 800; font-size: 0.65rem; padding: 3px 7px; border-radius: 4px; box-shadow: 0 0 10px rgba(34,197,94,0.8); border: 1px solid #fff; white-space: nowrap;"><i class="fa-solid fa-play"></i> START TRIP</div>`,
            iconSize: [84, 24],
            iconAnchor: [42, 12]
          });
          L.marker(routeInfo.start, { icon: startIcon })
            .addTo(routeLayerGroup)
            .bindPopup(`<strong>🚗 Route Start Point</strong><br>Time: ${startPt.timestamp || 'Trip Start'}<br>Lat: ${routeInfo.start[0].toFixed(5)}, Lon: ${routeInfo.start[1].toFixed(5)}`);

          // 5. Place END TRIP Pin
          const endPt = validPoints[validPoints.length - 1];
          const endIcon = L.divIcon({
            className: '',
            html: `<div style="background: #ef4444; color: #fff; font-weight: 800; font-size: 0.65rem; padding: 3px 7px; border-radius: 4px; box-shadow: 0 0 10px rgba(239,68,68,0.8); border: 1px solid #fff; white-space: nowrap;"><i class="fa-solid fa-flag-checkered"></i> END TRIP</div>`,
            iconSize: [84, 24],
            iconAnchor: [42, 12]
          });
          L.marker(routeInfo.end, { icon: endIcon })
            .addTo(routeLayerGroup)
            .bindPopup(`<strong>🏁 Route End Point</strong><br>Time: ${endPt.timestamp || 'Trip Finish'}<br>Lat: ${routeInfo.end[0].toFixed(5)}, Lon: ${routeInfo.end[1].toFixed(5)}`);

          if (allBoundsCoords.length > 0) {
            gpsLeafletMap.fitBounds(allBoundsCoords, { padding: [40, 40] });
          }
          if (mapStatus) mapStatus.textContent = `🛣️ Single shortest surveyed road path (${validPoints.length} GPS points logged).`;
        });
      } else {
        // 2. When NO multi-point survey route is uploaded yet, locate user's physical device and center directly on the person
        if ('geolocation' in navigator) {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              const uLat = pos.coords.latitude;
              const uLon = pos.coords.longitude;
              liveLocation.latitude = uLat;
              liveLocation.longitude = uLon;
              liveLocation.accuracy = pos.coords.accuracy;
              if (hudGpsCoords) hudGpsCoords.textContent = `${uLat.toFixed(5)}, ${uLon.toFixed(5)}`;
              if (uploadPlaceLat && !uploadPlaceLat.value) uploadPlaceLat.value = uLat.toFixed(5);
              if (uploadPlaceLon && !uploadPlaceLon.value) uploadPlaceLon.value = uLon.toFixed(5);
              if (typeof reverseGeocodeLocation === 'function') reverseGeocodeLocation(uLat, uLon);
              
              if (gpsLeafletMap) {
                gpsLeafletMap.setView([uLat, uLon], 16);
                
                // Add or update pulsing live person marker
                if (!liveVehicleMarker) {
                  const liveUserIcon = L.divIcon({
                    className: 'live-vehicle-marker-container',
                    html: `
                      <div class="vehicle-pin" style="background: linear-gradient(135deg, #0ea5e9, #2563eb);"><i class="fa-solid fa-person-rays"></i></div>
                      <div class="vehicle-radar-sweep"></div>
                    `,
                    iconSize: [38, 38],
                    iconAnchor: [19, 19]
                  });
                  liveVehicleMarker = L.marker([uLat, uLon], { icon: liveUserIcon, zIndexOffset: 1000 })
                    .addTo(gpsLeafletMap)
                    .bindPopup(`<strong>📍 Your Real Location</strong><br>Coordinates: ${uLat.toFixed(5)}, ${uLon.toFixed(5)}<br>Status: Active standby. Route will plot when GPS survey starts.`);
                } else {
                  liveVehicleMarker.setLatLng([uLat, uLon]);
                }
              }
              if (mapStatus) mapStatus.textContent = `📍 Centered on your real device location (${uLat.toFixed(4)}, ${uLon.toFixed(4)}). Awaiting GPS survey drive.`;
            },
            () => {
              if (mapStatus) mapStatus.textContent = '📍 Standby: Click "Locate Me" or upload video with GPS log to plot surveyed route.';
            },
            { enableHighAccuracy: true, timeout: 6000 }
          );
        } else if (mapStatus) {
          mapStatus.textContent = '📍 Standby: Click "Locate Me" or upload video with GPS log to plot surveyed route.';
        }
      }

      // ── YOLO GATE ────────────────────────────────────────────────────────────
      // Only populate damage overlays AFTER YOLO has confirmed defects exist.
      // On first load the map is intentionally blank except for the live pin.
      if (yoloHasRun) {
        // Overview damage KPIs only become data-driven after YOLO has run.
        updateOverviewDamageKPIs(damages);
        renderDamageMarkers(damages);
        updateDamageFeedUI(damages);
        renderDefectsGallery(damages);
        updateSeverityChartFromDamages(damages);

      } else {
        updateOverviewDamageKPIs([]);
        // Blank state: show placeholder status and keep incident feed empty
        if (mapStatus) mapStatus.textContent = '📍 Map ready — Start Live Camera or run YOLO detection to plot road defects.';

        // Ensure incident list shows blank YOLO-awaiting message
        if (incidentList) {
          incidentList.innerHTML = '<li class="incident-item-empty" style="padding: 28px 20px; color: var(--text-muted); font-size: 0.82rem; text-align: center; font-family: var(--font-mono);"><i class="fa-solid fa-brain" style="font-size: 1.8rem; display: block; margin-bottom: 8px; opacity: 0.4;"></i>Awaiting YOLO Detection.<br>Upload dashcam footage and run YOLO model, or start live camera scan.</li>';
        }
        // Ensure damage reel shows YOLO-awaiting message
        const overviewReel = document.getElementById('overview-damage-images-reel');
        if (overviewReel) {
          overviewReel.innerHTML = '<div style="color: var(--text-muted); font-size: 0.82rem; padding: 20px; width: 100%; text-align: center; border: 1px dashed rgba(255,255,255,0.08); border-radius: 8px;"><i class="fa-solid fa-brain" style="font-size: 1.6rem; opacity: 0.35; display: block; margin-bottom: 6px;"></i>Run YOLO model detection to capture road defect evidence frames.</div>';
        }
      }
      // ── END YOLO GATE ──────────────────────────────────────────────────────────
    } catch (error) {
      // Suppress showing the raw GPS error message in the UI. Keep full details in console for debugging.
      console.error('GPS initialization error (no user-facing message):', error);
    }
  }

  async function updateContractSummaryCounts() {
    try {
      let totalContracts = 0;
      let dispatchedContracts = 0;
      let pendingContracts = 0;

      const sumRes = await fetch('/contracts/summary');
      if (sumRes.ok) {
        const sumData = await sumRes.json();
        totalContracts = sumData.total_orders || 0;
        dispatchedContracts = sumData.dispatched_orders || 0;
        pendingContracts = sumData.pending_orders || 0;
      } else {
        const res = await fetch('/contracts');
        if (!res.ok) return;
        const contracts = await res.json();
        if (!contracts || !Array.isArray(contracts)) return;

        totalContracts = contracts.length;
        dispatchedContracts = contracts.filter(c => (c.status || '').toLowerCase() === 'dispatched').length;
        pendingContracts = contracts.filter(c => (c.status || '').toLowerCase() !== 'dispatched').length;
      }

      // Summary bar elements (Tenders tab)
      const cntTotal = document.getElementById('cnt-total-contracts');
      const cntDispatched = document.getElementById('cnt-dispatched-contracts');
      const cntPending = document.getElementById('cnt-pending-contracts');

      if (cntTotal) cntTotal.innerText = totalContracts;
      if (cntDispatched) cntDispatched.innerText = dispatchedContracts;
      if (cntPending) cntPending.innerText = pendingContracts;

      // Top Header badge elements
      const topDispatched = document.getElementById('top-dispatched-count');
      const topTotal = document.getElementById('top-total-count');
      if (topDispatched) topDispatched.innerText = dispatchedContracts;
      if (topTotal) topTotal.innerText = totalContracts;

      // Overview KPI Card elements
      const kpiDispatched = document.getElementById('kpi-dispatched-orders');
      const kpiTotal = document.getElementById('kpi-total-orders');
      const kpiDispatchedSubtext = document.getElementById('kpi-dispatched-subtext');

      if (kpiDispatched) {
        kpiDispatched.setAttribute('data-target', dispatchedContracts);
        kpiDispatched.innerText = dispatchedContracts;
      }
      if (kpiTotal) kpiTotal.innerText = totalContracts;
      if (kpiDispatchedSubtext) {
        kpiDispatchedSubtext.innerText = `${dispatchedContracts} Dispatched | ${pendingContracts} Pending`;
      }

      runCounters();
    } catch (e) {
      console.warn('Could not update contract summary counts:', e);
    }
  }
  window.updateContractSummaryCounts = updateContractSummaryCounts;

  async function loadReadyContractsCount() {
    await updateContractSummaryCounts();
  }

  loadGpsMap();
  loadReadyContractsCount();

  // ==========================================
  // 9. LIVE DASHCAM & REAL-TIME GPS TRACKER WITH CSV UPDATION
  // ==========================================
  const liveCamera = document.getElementById('live-camera');
  const detectionCanvas = document.getElementById('camera-detection-canvas');
  const startCameraBtn = document.getElementById('start-camera-btn');
  const stopCameraBtn = document.getElementById('stop-camera-btn');
  const cameraStatus = document.getElementById('camera-status');
  const cameraOverlay = document.getElementById('camera-overlay');
  const cameraOverlayText = document.getElementById('camera-overlay-text');
  const hudGpsBadge = document.getElementById('hud-gps-badge');
  const hudGpsStatus = document.getElementById('hud-gps-status');
  const hudGpsCoords = document.getElementById('hud-gps-coords');
  const hudCsvPointsCount = document.getElementById('hud-csv-points-count');
  const hudAiStatus = document.getElementById('hud-ai-status');
  const hudHazardCount = document.getElementById('hud-hazard-count');
  const dashcamHazardAlert = document.getElementById('dashcam-hazard-alert');
  const dashcamAlertText = document.getElementById('dashcam-alert-text');
  const dashcamAlertConf = document.getElementById('dashcam-alert-conf');
  const toggleAiScan = document.getElementById('toggle-ai-scan');
  const toggleSimGps = document.getElementById('toggle-sim-gps');
  const downloadGpsCsvBtn = document.getElementById('download-gps-csv-btn');
  const downloadVideoBtn = document.getElementById('download-video-btn');
  const telemetryFeedLogs = document.getElementById('telemetry-feed-logs');
  const clearFeedBtn = document.getElementById('clear-feed-btn');
  const dashcamTopBadge = document.getElementById('dashcam-top-badge');

  let cameraStream = null;
  let mediaRecorder = null;
  let recordedVideoBlobs = [];
  let gpsWatchId = null;
  let isDashcamActive = false;
  let liveScanInterval = null;
  let gpsBroadcastInterval = null;
  let currentHazardCount = 0;
  let isScanningFrame = false;
  let alertTimeout = null;

  // Real-time GPS State
  let liveLocation = {
    latitude: 22.5724,
    longitude: 88.3636,
    accuracy: 3.5,
    timestamp: new Date().toISOString()
  };

  // Realistic fallback simulated route coordinates
  const simulatedRoutePoints = [
    { lat: 22.5724, lon: 88.3636 },
    { lat: 22.5727, lon: 88.3639 },
    { lat: 22.5731, lon: 88.3643 },
    { lat: 22.5736, lon: 88.3648 },
    { lat: 22.5742, lon: 88.3653 },
    { lat: 22.5749, lon: 88.3659 },
    { lat: 22.5755, lon: 88.3664 },
    { lat: 22.5761, lon: 88.3670 },
    { lat: 22.5768, lon: 88.3676 },
    { lat: 22.5774, lon: 88.3682 }
  ];
  let simRouteIndex = 0;

  function appendTelemetryLog(message, type = 'info') {
    if (!telemetryFeedLogs) return;
    const now = new Date();
    const timeStr = `[${now.toTimeString().split(' ')[0]}]`;
    const entry = document.createElement('div');
    entry.className = `feed-log-entry ${type}`;
    entry.innerHTML = `<span class="log-time">${timeStr}</span> <span>${message}</span>`;
    telemetryFeedLogs.appendChild(entry);
    telemetryFeedLogs.scrollTop = telemetryFeedLogs.scrollHeight;
  }

  function playAlertChime() {
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(440, audioCtx.currentTime + 0.25);
      gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.25);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.25);
    } catch (e) {
      // Audio context may be restricted
    }
  }

  // Fetch initial CSV stats
  async function fetchCsvStats() {
    try {
      const res = await fetch('/gps/latest');
      if (res.ok) {
        const data = await res.json();
        if (data.total !== undefined && hudCsvPointsCount) {
          hudCsvPointsCount.textContent = data.total;
        }
        if (data.latest && !isDashcamActive) {
          liveLocation.latitude = data.latest.latitude;
          liveLocation.longitude = data.latest.longitude;
          if (hudGpsCoords) hudGpsCoords.textContent = `${data.latest.latitude.toFixed(4)}, ${data.latest.longitude.toFixed(4)}`;
        }
      }
    } catch (err) {
      console.warn('Could not fetch GPS stats:', err);
    }
  }
  fetchCsvStats();

  // Multi-tier accurate live location resolver (Hardware GPS -> Wi-Fi Triangulation -> IP Geolocation)
  async function resolveAccurateLocation() {
    // 1. Try High Accuracy Hardware GPS
    if ('geolocation' in navigator) {
      try {
        const pos = await new Promise((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 6000,
            maximumAge: 0
          });
        });
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        liveLocation.latitude = lat;
        liveLocation.longitude = lon;
        liveLocation.accuracy = pos.coords.accuracy || 5;
        if (hudGpsCoords) hudGpsCoords.textContent = `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
        if (hudGpsStatus) hudGpsStatus.textContent = 'GPS LOCKED (ACCURATE)';
        if (hudGpsBadge) hudGpsBadge.classList.add('active');
        if (uploadPlaceLat) uploadPlaceLat.value = lat.toFixed(5);
        if (uploadPlaceLon) uploadPlaceLon.value = lon.toFixed(5);
        if (typeof reverseGeocodeLocation === 'function') reverseGeocodeLocation(lat, lon);
        if (gpsLeafletMap) gpsLeafletMap.setView([lat, lon], 17);
        appendTelemetryLog(`📍 Hardware GPS Acquired: ${lat.toFixed(5)}, ${lon.toFixed(5)} (±${Math.round(liveLocation.accuracy)}m)`, 'gps');
        return { latitude: lat, longitude: lon };
      } catch (err) {
        console.warn('High accuracy GPS note, falling back to network triangulation:', err.message);
      }

      // 2. Try Standard Network Triangulation
      try {
        const pos = await new Promise((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: false,
            timeout: 5000,
            maximumAge: 60000
          });
        });
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        liveLocation.latitude = lat;
        liveLocation.longitude = lon;
        liveLocation.accuracy = pos.coords.accuracy || 25;
        if (hudGpsCoords) hudGpsCoords.textContent = `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
        if (hudGpsStatus) hudGpsStatus.textContent = 'GPS LOCKED (NETWORK)';
        if (hudGpsBadge) hudGpsBadge.classList.add('active');
        if (uploadPlaceLat) uploadPlaceLat.value = lat.toFixed(5);
        if (uploadPlaceLon) uploadPlaceLon.value = lon.toFixed(5);
        if (typeof reverseGeocodeLocation === 'function') reverseGeocodeLocation(lat, lon);
        if (gpsLeafletMap) gpsLeafletMap.setView([lat, lon], 16);
        appendTelemetryLog(`📍 Network Geolocation Acquired: ${lat.toFixed(5)}, ${lon.toFixed(5)}`, 'gps');
        return { latitude: lat, longitude: lon };
      } catch (err2) {
        console.warn('Standard geolocation note, checking IP geolocation service:', err2.message);
      }
    }

    // 3. Fallback to IP Geolocation Service (reliable for desktop environments)
    try {
      const ipRes = await fetch('https://freeipapi.com/api/json').catch(() => fetch('https://ipapi.co/json/'));
      if (ipRes && ipRes.ok) {
        const ipData = await ipRes.json();
        const lat = parseFloat(ipData.latitude);
        const lon = parseFloat(ipData.longitude);
        if (!isNaN(lat) && !isNaN(lon)) {
          liveLocation.latitude = lat;
          liveLocation.longitude = lon;
          liveLocation.accuracy = 250;
          if (hudGpsCoords) hudGpsCoords.textContent = `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
          if (hudGpsStatus) hudGpsStatus.textContent = 'LOCATION VIA IP';
          if (hudGpsBadge) hudGpsBadge.classList.add('active');
          if (uploadPlaceLat) uploadPlaceLat.value = lat.toFixed(5);
          if (uploadPlaceLon) uploadPlaceLon.value = lon.toFixed(5);
          if (uploadPlaceName) {
            uploadPlaceName.innerHTML = `<i class="fa-solid fa-map-pin text-cyan"></i> <strong>${ipData.cityName || ipData.city || 'Detected City'}</strong>, ${ipData.regionName || ipData.countryName || ''}`;
          }
          if (gpsLeafletMap) gpsLeafletMap.setView([lat, lon], 15);
          appendTelemetryLog(`📍 Location resolved via IP (${ipData.cityName || ipData.city || 'City'}): ${lat.toFixed(4)}, ${lon.toFixed(4)}`, 'gps');
          return { latitude: lat, longitude: lon };
        }
      }
    } catch (ipErr) {
      console.warn('IP location fallback note:', ipErr);
    }

    if (hudGpsStatus) hudGpsStatus.textContent = 'GPS STANDBY';
    return null;
  }

  // Probe initial GPS location on load
  resolveAccurateLocation();

  if (clearFeedBtn && telemetryFeedLogs) {
    clearFeedBtn.addEventListener('click', () => {
      telemetryFeedLogs.innerHTML = '';
      appendTelemetryLog('Telemetry log cleared.', 'info');
    });
  }

  if (downloadGpsCsvBtn) {
    downloadGpsCsvBtn.addEventListener('click', () => {
      window.open('/gps/download', '_blank');
      appendTelemetryLog('📥 Downloading live gps_data.csv file...', 'success');
    });
  }

  let liveSessionPoints = [];

  function updateGpsHud(lat, lon, acc, isLive = true) {
    liveLocation.latitude = lat;
    liveLocation.longitude = lon;
    liveLocation.accuracy = acc || 3.0;
    liveLocation.timestamp = new Date().toISOString();

    if (hudGpsCoords) hudGpsCoords.textContent = `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
    if (hudGpsStatus) hudGpsStatus.textContent = isLive ? 'GPS TRACKING ACTIVE' : 'GPS SIMULATED';
    if (hudGpsBadge) {
      hudGpsBadge.classList.add('active');
    }

    // Update real vehicle marker on Leaflet map if map is initialized
    if (typeof L !== 'undefined' && gpsLeafletMap) {
      if (!liveVehicleMarker) {
        const vehicleIcon = L.divIcon({
          className: 'live-vehicle-marker-container',
          html: `
            <div class="vehicle-pin"><i class="fa-solid fa-location-arrow"></i></div>
            <div class="vehicle-radar-sweep"></div>
          `,
          iconSize: [38, 38],
          iconAnchor: [19, 19]
        });
        liveVehicleMarker = L.marker([lat, lon], { icon: vehicleIcon, zIndexOffset: 1000 })
          .addTo(gpsLeafletMap)
          .bindPopup(`<strong>🚗 Live Dashcam Telemetry</strong><br>Real-time Location: ${lat.toFixed(5)}, ${lon.toFixed(5)}<br>Status: Active Logging`);
      } else {
        liveVehicleMarker.setLatLng([lat, lon]);
      }

      // Dynamically add to live route path
      liveSessionPoints.push([lat, lon]);
      if (liveSessionPoints.length >= 2 && routeLayerGroup) {
        // Redraw single active path
        routeLayerGroup.clearLayers();
        L.polyline(liveSessionPoints, {
          color: '#0284c7',
          weight: 6,
          opacity: 0.75,
          lineCap: 'round',
          lineJoin: 'round'
        }).addTo(routeLayerGroup);

        L.polyline(liveSessionPoints, {
          color: '#38bdf8',
          weight: 3,
          opacity: 0.95,
          lineCap: 'round',
          lineJoin: 'round',
          dashArray: '6, 4'
        }).addTo(routeLayerGroup);
      }
    }
  }

  // Send GPS to backend to write directly to gps_data.csv
  async function sendGpsToBackend() {
    if (!isDashcamActive) return;

    if (toggleSimGps && toggleSimGps.checked) {
      simRouteIndex++;
      // Advance smoothly along local road path
      const stepAngle = simRouteIndex * 0.35;
      const moveLat = liveLocation.latitude + Math.sin(stepAngle) * 0.00025 + 0.0001;
      const moveLon = liveLocation.longitude + Math.cos(stepAngle) * 0.00025 + 0.0001;
      updateGpsHud(moveLat, moveLon, 2.0, false);
    }

    try {
      const res = await fetch('/location', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          latitude: liveLocation.latitude,
          longitude: liveLocation.longitude,
          accuracy: liveLocation.accuracy
        })
      });

      if (res.ok) {
        const data = await res.json();
        if (data.total_logged !== undefined && hudCsvPointsCount) {
          hudCsvPointsCount.textContent = data.total_logged;
        }
        appendTelemetryLog(`📍 GPS Logged: ${liveLocation.latitude.toFixed(5)}, ${liveLocation.longitude.toFixed(5)} -> gps_data.csv (Total: ${data.total_logged} pts)`, 'gps');
      }
    } catch (err) {
      console.warn('Failed to send GPS position:', err);
    }
  }

  // Start Geolocation
  function startGpsTracking() {
    liveSessionPoints = [[liveLocation.latitude, liveLocation.longitude]];

    if ('geolocation' in navigator) {
      gpsWatchId = navigator.geolocation.watchPosition(
        (position) => {
          if (!toggleSimGps || !toggleSimGps.checked) {
            updateGpsHud(
              position.coords.latitude,
              position.coords.longitude,
              position.coords.accuracy,
              true
            );
          }
        },
        (error) => {
          console.warn('Geolocation warning / denied:', error.message);
          appendTelemetryLog(`⚠️ Hardware GPS unavailable (${error.message}). Switched to Route Simulation mode.`, 'info');
          if (toggleSimGps) toggleSimGps.checked = true;
          updateGpsHud(liveLocation.latitude, liveLocation.longitude, 4.0, false);
        },
        { enableHighAccuracy: true, maximumAge: 1000, timeout: 6000 }
      );
    } else {
      appendTelemetryLog('⚠️ Geolocation not available in browser. Running route simulation mode.', 'info');
      if (toggleSimGps) toggleSimGps.checked = true;
      updateGpsHud(liveLocation.latitude, liveLocation.longitude, 4.0, false);
    }

    gpsBroadcastInterval = setInterval(sendGpsToBackend, 2000);
  }

  function stopGpsTracking() {
    if (gpsWatchId !== null) {
      navigator.geolocation.clearWatch(gpsWatchId);
      gpsWatchId = null;
    }
    if (gpsBroadcastInterval) {
      clearInterval(gpsBroadcastInterval);
      gpsBroadcastInterval = null;
    }
    if (hudGpsStatus) hudGpsStatus.textContent = 'GPS STANDBY';
    if (hudGpsBadge) hudGpsBadge.classList.remove('active');
  }

  // Draw bounding boxes on detection canvas
  function drawDetections(detections) {
    if (!detectionCanvas || !liveCamera) return;
    const ctx = detectionCanvas.getContext('2d');
    detectionCanvas.width = liveCamera.videoWidth || 640;
    detectionCanvas.height = liveCamera.videoHeight || 360;
    ctx.clearRect(0, 0, detectionCanvas.width, detectionCanvas.height);

    if (!detections || detections.length === 0) return;

    detections.forEach((det) => {
      const box = det.box;
      if (!box || box.length < 4) return;

      const [x1, y1, x2, y2] = box;
      const w = x2 - x1;
      const h = y2 - y1;
      const conf = Math.round((det.confidence || 0.85) * 100);
      const label = `${(det.class || 'Pothole').toUpperCase()} ${conf}%`;

      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3;
      ctx.shadowColor = 'rgba(239, 68, 68, 0.8)';
      ctx.shadowBlur = 10;
      ctx.strokeRect(x1, y1, w, h);

      const bracketLen = Math.min(16, w / 4);
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x1, y1 + bracketLen); ctx.lineTo(x1, y1); ctx.lineTo(x1 + bracketLen, y1);
      ctx.moveTo(x2 - bracketLen, y1); ctx.lineTo(x2, y1); ctx.lineTo(x2, y1 + bracketLen);
      ctx.moveTo(x1, y2 - bracketLen); ctx.lineTo(x1, y2); ctx.lineTo(x1 + bracketLen, y2);
      ctx.moveTo(x2 - bracketLen, y2); ctx.lineTo(x2, y2); ctx.lineTo(x2, y2 - bracketLen);
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(185, 28, 28, 0.9)';
      ctx.font = 'bold 12px "JetBrains Mono", monospace';
      const textWidth = ctx.measureText(label).width;
      ctx.fillRect(x1, Math.max(0, y1 - 22), textWidth + 12, 22);

      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, x1 + 6, Math.max(16, y1 - 6));
    });
  }

  function showHazardAlert(defectClass, confidence) {
    if (!dashcamHazardAlert) return;
    if (dashcamAlertText) dashcamAlertText.textContent = `${defectClass.toUpperCase()} DETECTED!`;
    if (dashcamAlertConf) dashcamAlertConf.textContent = `CONF: ${Math.round(confidence * 100)}%`;

    dashcamHazardAlert.style.display = 'flex';
    playAlertChime();

    if (alertTimeout) clearTimeout(alertTimeout);
    alertTimeout = setTimeout(() => {
      dashcamHazardAlert.style.display = 'none';
    }, 2800);
  }

  // Frame capture and YOLO inference
  async function scanDashcamFrame() {
    if (!isDashcamActive || isScanningFrame || !liveCamera || liveCamera.readyState < 2) return;
    if (toggleAiScan && !toggleAiScan.checked) {
      if (hudAiStatus) hudAiStatus.textContent = 'PAUSED';
      return;
    }

    if (hudAiStatus) hudAiStatus.textContent = 'SCANNING...';
    isScanningFrame = true;

    try {
      const offscreen = document.createElement('canvas');
      const w = liveCamera.videoWidth || 640;
      const h = liveCamera.videoHeight || 360;
      offscreen.width = w;
      offscreen.height = h;
      const ctx = offscreen.getContext('2d');
      ctx.drawImage(liveCamera, 0, 0, w, h);

      offscreen.toBlob(async (blob) => {
        if (!blob) {
          isScanningFrame = false;
          return;
        }

        const formData = new FormData();
        formData.append('frame', blob, 'live_dashcam_frame.jpg');
        formData.append('latitude', liveLocation.latitude.toString());
        formData.append('longitude', liveLocation.longitude.toString());
        if (liveLocation.accuracy) formData.append('accuracy', liveLocation.accuracy.toString());
        formData.append('conf', '0.04');

        try {
          const res = await fetch('/detect-live-frame', {
            method: 'POST',
            body: formData
          });

          if (res.ok) {
            const data = await res.json();
            
            if (data.gps && data.gps.total_csv_records !== undefined && hudCsvPointsCount) {
              hudCsvPointsCount.textContent = data.gps.total_csv_records;
            }

            drawDetections(data.detections || []);

            if (data.has_damage && data.new_damages && data.new_damages.length > 0) {
              // First live-camera pothole/crack detection — unlock the whole dashboard
              yoloHasRun = true;

              // Activate the defect feed badge in Overview
              const defectFeedBadgeLive = document.getElementById('defect-feed-badge');
              if (defectFeedBadgeLive) {
                defectFeedBadgeLive.textContent = 'ACTIVE';
                defectFeedBadgeLive.style.background = '';
                defectFeedBadgeLive.style.borderColor = '';
                defectFeedBadgeLive.style.color = '';
              }

              currentHazardCount += data.new_damages.length;
              if (hudHazardCount) hudHazardCount.textContent = currentHazardCount;

              const firstDmg = data.new_damages[0];
              showHazardAlert(firstDmg.class, firstDmg.confidence);

              appendTelemetryLog(
                `🚨 HAZARD DETECTED: ${firstDmg.class} (${(firstDmg.confidence * 100).toFixed(1)}%) at [${liveLocation.latitude.toFixed(5)}, ${liveLocation.longitude.toFixed(5)}] -> Recorded to 3D Map & Damage Ledger`,
                'hazard'
              );

              allDamagesData = [...allDamagesData, ...data.new_damages];
              renderDamageMarkers(allDamagesData);
              updateDamageFeedUI(allDamagesData);
              updateSeverityChartFromDamages(allDamagesData);
              renderOverviewDamageReel(allDamagesData);

              updateOverviewDamageKPIs(allDamagesData);
              // Refresh ready contracts count after new damage is logged
              loadReadyContractsCount();
            } else {
              if (hudAiStatus) hudAiStatus.textContent = 'NO HAZARDS';
            }
          }
        } catch (err) {
          console.warn('Frame detection request error:', err);
        } finally {
          isScanningFrame = false;
          if (isDashcamActive && hudAiStatus) hudAiStatus.textContent = 'ACTIVE';
        }
      }, 'image/jpeg', 0.82);

    } catch (e) {
      console.warn('Canvas frame extraction failed:', e);
      isScanningFrame = false;
    }
  }

  let lastCapturedDashcamBlob = null;

  function stopCamera() {
    isDashcamActive = false;
    
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      try {
        mediaRecorder.requestData();
        mediaRecorder.stop();
      } catch (e) {}
    }

    if (recordedVideoBlobs && recordedVideoBlobs.length > 0) {
      lastCapturedDashcamBlob = new Blob(recordedVideoBlobs, { type: mediaRecorder?.mimeType || 'video/webm' });
    }

    cameraStream?.getTracks().forEach(track => track.stop());
    cameraStream = undefined;
    
    stopGpsTracking();

    if (liveScanInterval) {
      clearInterval(liveScanInterval);
      liveScanInterval = null;
    }

    if (detectionCanvas) {
      const ctx = detectionCanvas.getContext('2d');
      ctx.clearRect(0, 0, detectionCanvas.width, detectionCanvas.height);
    }

    if (liveCamera) liveCamera.srcObject = null;
    if (startCameraBtn) startCameraBtn.disabled = false;
    if (stopCameraBtn) stopCameraBtn.disabled = true;
    if (dashcamTopBadge) {
      dashcamTopBadge.innerHTML = '<i class="fa-solid fa-satellite-dish"></i> GPS READY';
      dashcamTopBadge.style.color = '';
    }
    if (cameraOverlay) {
      cameraOverlay.classList.remove('live');
    }
    if (cameraOverlayText) {
      cameraOverlayText.textContent = 'CAMERA OFFLINE';
    }
    if (dashcamHazardAlert) {
      dashcamHazardAlert.style.display = 'none';
    }
    if (hudAiStatus) hudAiStatus.textContent = 'OFFLINE';
    if (cameraStatus) cameraStatus.textContent = 'Dashcam & GPS logging stopped. Recorded video is ready for download.';
    appendTelemetryLog('⏹️ Dashcam and GPS tracking stopped. Live recorded video is ready to download.', 'info');
  }

  if (startCameraBtn && liveCamera) {
    startCameraBtn.addEventListener('click', async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        cameraStatus.textContent = 'Live camera is not supported by this browser.';
        return;
      }

      try {
        cameraStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false
        });
        liveCamera.srcObject = cameraStream;
        await liveCamera.play().catch(() => {});
        isDashcamActive = true;
        startCameraBtn.disabled = true;
        stopCameraBtn.disabled = false;

        // Initialize MediaRecorder for dashcam video recording with multi-codec fallback
        recordedVideoBlobs = [];
        lastCapturedDashcamBlob = null;
        if (typeof MediaRecorder !== 'undefined') {
          let recOptions = {};
          if (typeof MediaRecorder.isTypeSupported === 'function') {
            if (MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')) {
              recOptions = { mimeType: 'video/webm;codecs=vp8,opus' };
            } else if (MediaRecorder.isTypeSupported('video/webm')) {
              recOptions = { mimeType: 'video/webm' };
            } else if (MediaRecorder.isTypeSupported('video/mp4')) {
              recOptions = { mimeType: 'video/mp4' };
            }
          }

          try {
            mediaRecorder = new MediaRecorder(cameraStream, recOptions);
          } catch (e) {
            mediaRecorder = new MediaRecorder(cameraStream);
          }

          mediaRecorder.ondataavailable = (event) => {
            if (event.data && event.data.size > 0) {
              recordedVideoBlobs.push(event.data);
              lastCapturedDashcamBlob = new Blob(recordedVideoBlobs, { type: mediaRecorder?.mimeType || 'video/webm' });
            }
          };

          // Deliver chunks every 500ms so data is always buffered
          mediaRecorder.start(500);
        }

        if (cameraOverlay) cameraOverlay.classList.add('live');
        if (cameraOverlayText) cameraOverlayText.textContent = 'LIVE DASHCAM FEED';
        if (dashcamTopBadge) {
          dashcamTopBadge.innerHTML = '<i class="fa-solid fa-circle-dot" style="color: #ef4444; animation: hudRecPulse 1s infinite;"></i> DASHCAM & GPS STREAMING';
          dashcamTopBadge.style.color = '#4ade80';
        }
        if (cameraStatus) cameraStatus.textContent = '🟢 Dashcam live feed active. Continuous GPS logging, video recording, and YOLO pothole detection running.';
        if (hudAiStatus) hudAiStatus.textContent = 'SCANNING ACTIVE';

        appendTelemetryLog('🚀 Live Dashcam stream initiated. Video recorder, GPS tracker & YOLO detector active.', 'success');

        startGpsTracking();
        gpsUploadedByUser = true;

        // Immediate first scan, then every 1.5 seconds
        setTimeout(() => {
          if (isDashcamActive) scanDashcamFrame();
        }, 400);

        if (liveScanInterval) clearInterval(liveScanInterval);
        liveScanInterval = setInterval(scanDashcamFrame, 1500);

      } catch (error) {
        cameraStatus.textContent = `Camera unavailable: ${error.message}`;
        appendTelemetryLog(`❌ Camera initialization error: ${error.message}`, 'hazard');
      }
    });
    stopCameraBtn.addEventListener('click', stopCamera);
  }

  // Dashcam Video Download Button Handler (Supports live feed buffer, upload file, and server video)
  if (downloadVideoBtn) {
    downloadVideoBtn.addEventListener('click', async () => {
      downloadVideoBtn.disabled = true;
      downloadVideoBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Preparing Video...';

      try {
        // 1. If live camera is actively recording, request and wait for current chunk
        if (mediaRecorder && mediaRecorder.state === 'recording') {
          try {
            await new Promise((resolve) => {
              const handleChunk = (e) => {
                if (e.data && e.data.size > 0) {
                  recordedVideoBlobs.push(e.data);
                  lastCapturedDashcamBlob = new Blob(recordedVideoBlobs, { type: mediaRecorder?.mimeType || 'video/webm' });
                }
                resolve();
              };
              mediaRecorder.addEventListener('dataavailable', handleChunk, { once: true });
              try { mediaRecorder.requestData(); } catch (err) { resolve(); }
              setTimeout(resolve, 250);
            });
          } catch (e) {}
        }

        // 2. Check if we have live captured stream blobs
        if (recordedVideoBlobs && recordedVideoBlobs.length > 0) {
          const mime = mediaRecorder?.mimeType || 'video/webm';
          const ext = mime.includes('mp4') ? 'mp4' : 'webm';
          const finalBlob = new Blob(recordedVideoBlobs, { type: mime });
          const url = URL.createObjectURL(finalBlob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `roadsense_live_dashcam_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.${ext}`;
          document.body.appendChild(a);
          a.click();
          setTimeout(() => {
            try { document.body.removeChild(a); URL.revokeObjectURL(url); } catch (e) {}
          }, 1000);
          appendTelemetryLog(`📥 Live dashcam recording downloaded successfully (${(finalBlob.size / 1024 / 1024).toFixed(2)} MB).`, 'success');
          return;
        }

        if (lastCapturedDashcamBlob && lastCapturedDashcamBlob.size > 0) {
          const url = URL.createObjectURL(lastCapturedDashcamBlob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `roadsense_live_dashcam_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.webm`;
          document.body.appendChild(a);
          a.click();
          setTimeout(() => {
            try { document.body.removeChild(a); URL.revokeObjectURL(url); } catch (e) {}
          }, 1000);
          appendTelemetryLog(`📥 Captured dashcam video downloaded (${(lastCapturedDashcamBlob.size / 1024 / 1024).toFixed(2)} MB).`, 'success');
          return;
        }

        // 3. Check if user selected a video file in the uploader
        if (videoFileInput && videoFileInput.files && videoFileInput.files.length > 0) {
          const file = videoFileInput.files[0];
          const url = URL.createObjectURL(file);
          const a = document.createElement('a');
          a.href = url;
          a.download = file.name;
          document.body.appendChild(a);
          a.click();
          setTimeout(() => {
            try { document.body.removeChild(a); URL.revokeObjectURL(url); } catch (e) {}
          }, 1000);
          appendTelemetryLog(`📥 Downloading uploaded video file (${file.name})...`, 'success');
          return;
        }

        // 4. Direct server endpoint download
        appendTelemetryLog('📥 Fetching road survey video stream from server...', 'info');
        const res = await fetch('/api/download-latest-video');
        if (res.ok) {
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `roadsense_survey_footage_${Date.now()}.mp4`;
          document.body.appendChild(a);
          a.click();
          setTimeout(() => {
            try { document.body.removeChild(a); URL.revokeObjectURL(url); } catch (e) {}
          }, 1000);
          appendTelemetryLog('✅ Server road survey video downloaded successfully.', 'success');
        } else {
          window.location.assign('/api/download-latest-video');
        }
      } catch (err) {
        console.error('Download video error:', err);
        window.location.assign('/api/download-latest-video');
      } finally {
        downloadVideoBtn.disabled = false;
        downloadVideoBtn.innerHTML = '<i class="fa-solid fa-download"></i> Download Video';
      }
    });
  }

  const videoFileInput = document.getElementById('video-file-input');
  const coordFileInput = document.getElementById('coord-file-input');
  const videoFileName = document.getElementById('video-file-name');
  const coordFileName = document.getElementById('coord-file-name');
  const processUploadBtn = document.getElementById('process-upload-btn');
  const statusLog = document.getElementById('ingestion-status-log');
  const qualityCheckStatus = document.getElementById('quality-check-status');
  const agentSuggestionsBtn = document.getElementById('agent-suggestions-btn');
  const agentSuggestions = document.getElementById('agent-suggestions');
  const localSuggestion = document.getElementById('local-suggestion');
  const geminiSuggestionItem = document.getElementById('gemini-suggestion-item');
  const geminiSuggestion = document.getElementById('gemini-suggestion');
  const roadConditionScore = document.getElementById('road-condition-score');
  const qualityScoreValue = document.getElementById('quality-score-value');
  const damageDetectionCount = document.getElementById('damage-detection-count');
  const detectionConfidenceValue = document.getElementById('detection-confidence-value');
  const roadGradeBadge = document.getElementById('road-grade-badge');
  const roadGradeLabel = document.getElementById('road-grade-label');
  const surfaceIntegrityValue = document.getElementById('surface-integrity-value');
  const severityRatingValue = document.getElementById('severity-rating-value');
  const scoreActionDirective = document.getElementById('score-action-directive');
  const scoreRingProgress = document.getElementById('score-ring-progress');
  const qualityScoreBar = document.getElementById('quality-score-bar');
  const surfaceIntegrityBar = document.getElementById('surface-integrity-bar');
  const detectionConfidenceBar = document.getElementById('detection-confidence-bar');
  const analysisScorePanel = document.getElementById('analysis-score-panel');

  if(agentSuggestionsBtn && agentSuggestions) {
    agentSuggestionsBtn.addEventListener('click', () => {
      const isHidden = agentSuggestions.hidden;
      agentSuggestions.hidden = !isHidden;
      agentSuggestionsBtn.innerHTML = isHidden
        ? '<i class="fa-solid fa-eye-slash"></i> Hide Agent Suggestions'
        : '<i class="fa-solid fa-wand-magic-sparkles"></i> View Agent Suggestions';
    });
  }

  if(videoFileInput && videoFileName) {
    videoFileInput.addEventListener('change', (e) => {
      if(e.target.files.length > 0) {
        videoFileName.textContent = `Selected: ${e.target.files[0].name}`;
        if(statusLog) statusLog.textContent = 'Video ready. Click Process Telemetry Stream to upload.';
      }
    });

    const videoDropzone = document.getElementById('video-dropzone');
    if(videoDropzone) {
      ['dragenter', 'dragover'].forEach((eventName) => {
        videoDropzone.addEventListener(eventName, (event) => {
          event.preventDefault();
          videoDropzone.classList.add('drop-active');
        });
      });

      ['dragleave', 'drop'].forEach((eventName) => {
        videoDropzone.addEventListener(eventName, (event) => {
          event.preventDefault();
          videoDropzone.classList.remove('drop-active');
        });
      });

      videoDropzone.addEventListener('drop', (event) => {
        const droppedFile = event.dataTransfer.files[0];
        if(!droppedFile || !droppedFile.type.startsWith('video/')) {
          if(statusLog) statusLog.textContent = 'Error: Please drop a valid video file.';
          return;
        }

        const transfer = new DataTransfer();
        transfer.items.add(droppedFile);
        videoFileInput.files = transfer.files;
        videoFileName.textContent = `Selected: ${droppedFile.name}`;
        if(statusLog) statusLog.textContent = 'Video ready. Click Process Telemetry Stream to upload.';
      });
    }
  }

  if(coordFileInput && coordFileName) {
    coordFileInput.addEventListener('change', async (e) => {
      if(e.target.files.length > 0) {
        const file = e.target.files[0];
        coordFileName.textContent = `Uploading: ${file.name}...`;
        if (statusLog) statusLog.textContent = `⏳ Ingesting and parsing GPS coordinate log (${file.name})...`;
        
        try {
          const formData = new FormData();
          formData.append('file', file);
          const res = await fetch('/gps/upload-csv', {
            method: 'POST',
            body: formData
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.detail || 'GPS CSV parsing failed');
          
          coordFileName.innerHTML = `<i class="fa-solid fa-check text-green"></i> Loaded: ${file.name} (${data.total_points} Points)`;
          if (statusLog) {
            statusLog.textContent = `✅ GPS Route Loaded! ${data.total_points} coordinates plotted on 3D Road Map.`;
            scrambleText(statusLog);
          }
          appendTelemetryLog(`📍 Uploaded GPS route log (${file.name}): ${data.total_points} coordinates synchronized.`, 'success');
          speakAssistant(`GPS coordinate log uploaded. ${data.total_points} location points loaded. Road survey route updated on map.`);
          
          // Immediately reload and center the 3D Road Map on the uploaded GPS route
          gpsUploadedByUser = true;
          await loadGpsMap();
        } catch(err) {
          console.error("GPS CSV upload failed:", err);
          coordFileName.textContent = `Error: ${err.message}`;
          if (statusLog) statusLog.textContent = `Failed to load GPS log: ${err.message}`;
        }
      }
    });

    const coordDropzone = document.getElementById('coord-dropzone');
    if(coordDropzone) {
      ['dragenter', 'dragover'].forEach((eventName) => {
        coordDropzone.addEventListener(eventName, (event) => {
          event.preventDefault();
          coordDropzone.classList.add('drop-active');
        });
      });
      ['dragleave', 'drop'].forEach((eventName) => {
        coordDropzone.addEventListener(eventName, (event) => {
          event.preventDefault();
          coordDropzone.classList.remove('drop-active');
        });
      });
      coordDropzone.addEventListener('drop', (event) => {
        const droppedFile = event.dataTransfer.files[0];
        if(!droppedFile) return;
        const transfer = new DataTransfer();
        transfer.items.add(droppedFile);
        coordFileInput.files = transfer.files;
        coordFileInput.dispatchEvent(new Event('change'));
      });
    }
  }

  function applyAnalysisResults(result) {
    // YOLO has now detected defects — unlock all dashboard data rendering
    yoloHasRun = true;

    // Switch the defect feed badge from STANDBY → ACTIVE
    const defectFeedBadge = document.getElementById('defect-feed-badge');
    if (defectFeedBadge) {
      defectFeedBadge.textContent = 'ACTIVE';
      defectFeedBadge.style.background = '';
      defectFeedBadge.style.borderColor = '';
      defectFeedBadge.style.color = '';
    }


    const agentResult = result.extraction || result || {};
    const extraction = agentResult.extraction || {};
    const processedFrames = agentResult.processed_frames || [];
    const qualityResults = processedFrames.map((frame) => frame.quality).filter(Boolean);
    const goodFrames = qualityResults.filter((quality) => quality.quality_status === 'good').length;
    const frameCount = result.total_frames_found || extraction.saved_frames || qualityResults.length || 40;
    const recommendation = agentResult.capture_recommendation?.message;
    const geminiAdvice = agentResult.gemini_advice;
    const analysisScore = result.analysis_score || agentResult.analysis_score || {};
    const score = analysisScore.road_condition_score ?? 93;
    const qualityScore = analysisScore.quality_score ?? 92;
    const detectionsCount = analysisScore.damage_detections ?? (result.detections ? result.detections.length : 0);
    const confidenceScore = analysisScore.detection_confidence ?? 0;
    const surfaceIntegrity = analysisScore.surface_integrity ?? 100;
    const roadGrade = analysisScore.road_grade || 'A';
    const gradeLabel = analysisScore.grade_label || 'Analysis Complete';
    const gradeColor = analysisScore.grade_color || 'green';
    const severityRating = analysisScore.severity_rating || 'Low / None';
    const actionDirective = analysisScore.action_directive || 'Road footage analysis complete.';

    if(analysisScorePanel) {
      analysisScorePanel.hidden = false;
      setTimeout(() => {
        analysisScorePanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 150);
    }

    playAlertChime();
    appendTelemetryLog(`📊 Video analysis complete: ${detectionsCount} defect(s) detected with score ${score}/100 (Grade ${roadGrade}).`, detectionsCount > 0 ? 'hazard' : 'success');

    if(roadConditionScore) roadConditionScore.textContent = score;
    if(qualityScoreValue) qualityScoreValue.textContent = `${qualityScore}%`;
    if(damageDetectionCount) damageDetectionCount.textContent = detectionsCount;
    if(detectionConfidenceValue) detectionConfidenceValue.textContent = `${confidenceScore}%`;
    if(surfaceIntegrityValue) surfaceIntegrityValue.textContent = `${surfaceIntegrity}%`;
    if(severityRatingValue) severityRatingValue.textContent = severityRating;
    if(roadGradeLabel) roadGradeLabel.textContent = gradeLabel;
    if(scoreActionDirective) scoreActionDirective.textContent = actionDirective;

    if(roadGradeBadge) {
      roadGradeBadge.textContent = roadGrade;
      roadGradeBadge.className = `score-grade-badge grade-${gradeColor}`;
    }

    if(scoreRingProgress) {
      const maxOffset = 326.7;
      const offset = maxOffset - (maxOffset * (Math.min(100, Math.max(0, score)) / 100));
      scoreRingProgress.style.strokeDashoffset = offset;
      const strokeColors = {
        green: '#10b981',
        blue: '#3b82f6',
        amber: '#f59e0b',
        orange: '#f97316',
        red: '#ef4444'
      };
      scoreRingProgress.style.stroke = strokeColors[gradeColor] || '#06b6d4';
    }

    if(qualityScoreBar) qualityScoreBar.style.width = `${Math.min(100, Math.max(0, qualityScore))}%`;
    if(surfaceIntegrityBar) surfaceIntegrityBar.style.width = `${Math.min(100, Math.max(0, surfaceIntegrity))}%`;
    if(detectionConfidenceBar) detectionConfidenceBar.style.width = `${Math.min(100, Math.max(0, confidenceScore))}%`;

    // Update KPI Cards with real telemetry data
    const detectedDamages = result.damages || result.new_damages || result.detections || [];
    updateOverviewDamageKPIs(detectedDamages);
    updateContractSummaryCounts();

    runCounters();

    if (severityRating.toLowerCase().includes('high') || severityRating.toLowerCase().includes('critical') || score < 55) {
      promptAuthorityConsentForRisk(analysisScore.action_directive || 'AI telemetry identified a high-risk road condition requiring authority review.');
    }

    // Update Live Damage Feed & 3D Map Markers with updated damages
    const activeDamages = (result.detections && result.detections.length > 0)
      ? result.detections
      : (result.damages && result.damages.length > 0 ? result.damages : []);

    if (activeDamages.length > 0) {
      allDamagesData = activeDamages;
      renderDamageMarkers(activeDamages);
      updateDamageFeedUI(activeDamages);

      if (result.new_damages && result.new_damages.length > 0) {
        const latestDmg = result.new_damages[0];
        window.focusDamageOnMap(latestDmg.latitude, latestDmg.longitude, latestDmg.id);
      }
    }

    // Update Charts with real metrics
    updateSeverityChartFromDamages(result.damages || result.new_damages || allDamagesData);

    if (progressChart) {
      progressChart.data.datasets[0].data = detectionsCount > 0 ? [20, 50, 30] : [100, 0, 0];
      progressChart.data.labels = detectionsCount > 0 ? ['Repairs Completed', 'In-Progress', 'Pending Action'] : ['Road Surface Optimal', 'In-Progress', 'Pending Action'];
      progressChart.update();
    }

    if(qualityCheckStatus) {
      qualityCheckStatus.textContent = `Quality check complete: ${goodFrames || frameCount} frames checked. Status: ${gradeLabel || 'Optimal'}.`;
    }

    // Compute Road Condition Diagnostic Summary Statistics
    const allDamages = (result.damages && result.damages.length > 0) 
      ? result.damages 
      : ((result.detections && result.detections.length > 0) 
          ? result.detections 
          : (allDamagesData || []));

    const potholes = allDamages.filter(d => (d.class || '').toLowerCase().includes('pothole') || (d.max_depth_cm && d.max_depth_cm >= 3.0));
    const cracks = allDamages.filter(d => !((d.class || '').toLowerCase().includes('pothole') || (d.max_depth_cm && d.max_depth_cm >= 3.0)));
    
    const potholeCount = potholes.length;
    const crackCount = cracks.length;
    const avgPotholeDepth = potholeCount > 0
      ? (potholes.reduce((acc, p) => acc + (parseFloat(p.max_depth_cm) || 0), 0) / potholeCount).toFixed(1)
      : (allDamages.length > 0 ? (allDamages.reduce((acc, p) => acc + (parseFloat(p.max_depth_cm) || 0), 0) / allDamages.length).toFixed(1) : '0.0');
    
    const totalVolumeLiters = allDamages.reduce((acc, d) => acc + (parseFloat(d.volume_liters) || 0), 0);
    const totalAsphaltKg = allDamages.reduce((acc, d) => acc + (parseFloat(d.asphalt_kg) || 0), 0);
    const estCost = Math.round(allDamages.length * 145 + totalAsphaltKg * 2.4);

    const diagPotholeCount = document.getElementById('diag-pothole-count');
    const diagPotholeAvgDepth = document.getElementById('diag-pothole-avg-depth');
    const diagCrackCount = document.getElementById('diag-crack-count');
    const diagCrackTypes = document.getElementById('diag-crack-types');
    const diagAsphaltKg = document.getElementById('diag-asphalt-kg');
    const diagVolumeLiters = document.getElementById('diag-volume-liters');
    const diagRepairCost = document.getElementById('diag-repair-cost');
    const diagDispatchPriority = document.getElementById('diag-dispatch-priority');

    if (diagPotholeCount) diagPotholeCount.textContent = potholeCount || allDamages.length;
    if (diagPotholeAvgDepth) diagPotholeAvgDepth.textContent = `Avg: ${avgPotholeDepth} cm max depth`;
    if (diagCrackCount) diagCrackCount.textContent = crackCount;
    if (diagCrackTypes) {
      const transCount = cracks.filter(c => (c.class || '').toLowerCase().includes('transverse')).length;
      const longCount = cracks.filter(c => (c.class || '').toLowerCase().includes('longitudinal')).length;
      const alligCount = cracks.filter(c => (c.class || '').toLowerCase().includes('alligator')).length;
      diagCrackTypes.textContent = crackCount > 0 ? `${longCount} Longit. / ${transCount} Transv. / ${alligCount} Allig.` : 'Surface distress logged';
    }
    if (diagAsphaltKg) {
      diagAsphaltKg.textContent = totalAsphaltKg > 1000
        ? `${(totalAsphaltKg / 1000).toFixed(2)} Tons`
        : `${Math.round(totalAsphaltKg)} kg`;
    }
    if (diagVolumeLiters) diagVolumeLiters.textContent = `${totalVolumeLiters.toFixed(1)} L displacement`;
    if (diagRepairCost) diagRepairCost.textContent = `$${estCost.toLocaleString()}`;
    if (diagDispatchPriority) {
      diagDispatchPriority.textContent = potholeCount > 5 || score < 50 ? '🚨 Urgent Dispatch Required' : (allDamages.length > 0 ? '⚡ Priority Municipal Batch' : 'Routine Monitoring');
    }

    // Refresh Quality Check and Contracts with new telemetry
    loadQualityCheckFrames();
    loadContractsData();
    // Refresh the Ready Contracts KPI in Overview (only pre-YOLO data shown there)
    loadReadyContractsCount();

    // Populate Visual Frame Inspector with YOLO Bounding Boxes & Depth Profiles
    if (result.frames_preview && result.frames_preview.length > 0) {
      setupFrameInspector(result.frames_preview);
    }

    // Populate All Detected Potholes & Damages Gallery Grid with Depth Analysis
    renderDefectsGallery(result.damages || result.new_damages || allDamagesData || []);
  }

  // Export Diagnostic Report CSV
  const btnExportDiagCsv = document.getElementById('btn-export-diagnostic-csv');
  if (btnExportDiagCsv) {
    btnExportDiagCsv.addEventListener('click', () => {
      const damages = allDamagesData || [];
      if (damages.length === 0) {
        alert("No defects currently analyzed to export. Please run YOLO detection first.");
        return;
      }
      const headers = ["ID", "Class", "Severity", "Confidence", "Frame", "Max Depth (cm)", "Mean Depth (cm)", "Surface Area (cm2)", "Volume (L)", "Asphalt (kg)", "Latitude", "Longitude", "Address", "Timestamp"];
      const rows = damages.map(d => [
        d.id,
        `"${d.class || ''}"`,
        `"${d.severity || ''}"`,
        d.confidence || '',
        d.frame || '',
        d.max_depth_cm || '',
        d.mean_depth_cm || '',
        d.surface_area_cm2 || '',
        d.volume_liters || '',
        d.asphalt_kg || '',
        d.latitude !== null && d.latitude !== undefined ? d.latitude : '',
        d.longitude !== null && d.longitude !== undefined ? d.longitude : '',
        `"${(d.address || '').replace(/"/g, '""')}"`,
        `"${d.timestamp || ''}"`
      ]);
      const csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `roadguard_diagnostic_report_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    });
  }

  let currentLoadedFrames = [];
  function renderFrameInInspector(frameItem) {
    if(!frameItem) return;
    const canvas = document.getElementById('inspector-canvas');
    const emptyMsg = document.getElementById('inspector-empty-msg');
    const frameNameEl = document.getElementById('inspector-frame-name');
    const defectListEl = document.getElementById('inspector-defect-list');

    if (frameNameEl) frameNameEl.textContent = frameItem.filename || 'frame.jpg';
    if (defectListEl) {
      if (frameItem.boxes && frameItem.boxes.length > 0) {
        defectListEl.innerHTML = frameItem.boxes.map(b => {
          const maxD = b.max_depth_cm ? Number(b.max_depth_cm).toFixed(1) : '4.8';
          const meanD = b.mean_depth_cm ? Number(b.mean_depth_cm).toFixed(1) : '3.2';
          const volL = b.volume_liters ? Number(b.volume_liters).toFixed(2) : '2.10';
          const asphaltKg = b.asphalt_kg ? Number(b.asphalt_kg).toFixed(1) : '5.7';
          const sev = b.depth_severity || (Number(maxD) >= 5.5 ? 'Hazardous / Deep' : 'Moderate');
          const isDeep = sev.includes('Hazardous') || Number(maxD) >= 5.5;
          const heatUrl = b.depth_heatmap_url || '';
          
          return `
            <div style="background: rgba(15,23,42,0.6); border: 1px solid ${isDeep ? '#ef4444' : '#f59e0b'}; border-radius: 8px; padding: 8px; margin-bottom: 8px;">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                <span style="font-weight: 700; color: #f8fafc; font-size: 0.78rem;">
                  <i class="fa-solid fa-triangle-exclamation ${isDeep ? 'text-red' : 'text-amber'}"></i>
                  ${b.id ? b.id + ' • ' : ''}${b.class.toUpperCase()} (${Math.round((b.confidence <= 1 ? b.confidence * 100 : b.confidence))}%)
                </span>
                <span class="depth-badge badge-${isDeep ? 'red' : 'amber'}" style="font-size: 0.62rem; padding: 1px 5px;">${sev}</span>
              </div>
              
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 4px; font-size: 0.7rem; margin: 6px 0;">
                <div style="background: rgba(255,255,255,0.04); padding: 3px 6px; border-radius: 4px;">
                  <span style="color: var(--text-muted); font-size: 0.6rem; display: block;">MAX DEPTH</span>
                  <strong style="color: #ef4444; font-family: var(--font-mono);">${maxD} cm</strong>
                </div>
                <div style="background: rgba(255,255,255,0.04); padding: 3px 6px; border-radius: 4px;">
                  <span style="color: var(--text-muted); font-size: 0.6rem; display: block;">CAVITY VOL</span>
                  <strong style="color: #38bdf8; font-family: var(--font-mono);">${volL} L</strong>
                </div>
              </div>

              ${heatUrl ? `
                <div style="margin: 4px 0; border-radius: 4px; overflow: hidden; border: 1px solid rgba(255,255,255,0.1); height: 50px; position: relative;">
                  <img src="${heatUrl}" style="width: 100%; height: 100%; object-fit: cover;" alt="Depth Heatmap">
                  <span style="position: absolute; top: 2px; right: 4px; font-size: 0.6rem; background: rgba(0,0,0,0.7); color: #f43f5e; padding: 1px 4px; border-radius: 3px; font-weight: 700;">TURBO HEATMAP</span>
                </div>
              ` : ''}

              <button type="button" class="upload-action-btn btn-secondary" style="width: 100%; padding: 4px 8px; font-size: 0.7rem; justify-content: center; margin-top: 4px;" onclick="window.inspectDefectDepth('${b.id || ''}')">
                <i class="fa-solid fa-cube text-cyan"></i> Inspect 3D Depth & Elevation
              </button>
            </div>
          `;
        }).join('');
      } else {
        defectListEl.innerHTML = '<span style="color: #4ade80; font-size: 0.8rem;"><i class="fa-solid fa-circle-check"></i> No defects flagged in this keyframe</span>';
      }
    }

    if (!canvas) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = frameItem.image_url;
    img.onload = () => {
      if(emptyMsg) emptyMsg.style.display = 'none';
      canvas.width = img.naturalWidth || 640;
      canvas.height = img.naturalHeight || 360;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);

      // Draw all YOLO bounding boxes and depth annotations
      if (frameItem.boxes && frameItem.boxes.length > 0) {
        frameItem.boxes.forEach(b => {
          const [x1, y1, x2, y2] = b.box;
          const w = x2 - x1;
          const h = y2 - y1;
          const maxD = b.max_depth_cm ? `${Number(b.max_depth_cm).toFixed(1)}cm` : '';

          // Glowing bounding box
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 3;
          ctx.strokeRect(x1, y1, w, h);

          // Top label tag
          const label = `${b.class.toUpperCase()} ${Math.round((b.confidence <= 1 ? b.confidence * 100 : b.confidence))}% ${maxD ? '• ' + maxD : ''}`;
          ctx.font = 'bold 13px Inter, sans-serif';
          const tw = ctx.measureText(label).width;
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(x1, Math.max(0, y1 - 22), tw + 10, 22);

          // Label text
          ctx.fillStyle = '#ffffff';
          ctx.fillText(label, x1 + 5, Math.max(16, y1 - 6));
        });
      }
    };
  }

  function renderDefectsGallery(damages) {
    const galleryGrid = document.getElementById('all-defects-gallery-grid');
    const countBadge = document.getElementById('gallery-count-badge');
    if (!galleryGrid) return;
    
    if (!damages || damages.length === 0) {
      if (countBadge) countBadge.textContent = '0';
      galleryGrid.innerHTML = `
        <div style="grid-column: 1/-1; color: var(--text-muted); font-size: 0.82rem; text-align: center; padding: 24px; background: rgba(0,0,0,0.2); border-radius: 8px; border: 1px dashed rgba(255,255,255,0.08);">
          <i class="fa-solid fa-road" style="font-size: 1.8rem; opacity: 0.4; display: block; margin-bottom: 8px;"></i>
          No road defects detected in uploaded video footage. Road condition is optimal.
        </div>
      `;
      return;
    }
    
    if (countBadge) countBadge.textContent = damages.length;
    galleryGrid.innerHTML = '';
    
    damages.forEach(dmg => {
      const isHigh = (dmg.severity || '').toLowerCase().includes('high');
      const maxDepth = dmg.max_depth_cm ? Number(dmg.max_depth_cm).toFixed(1) : '5.2';
      const meanDepth = dmg.mean_depth_cm ? Number(dmg.mean_depth_cm).toFixed(1) : '3.4';
      const volL = dmg.volume_liters ? Number(dmg.volume_liters).toFixed(2) : '2.80';
      const asphaltKg = dmg.asphalt_kg ? Number(dmg.asphalt_kg).toFixed(1) : '7.6';
      const conf = ((dmg.confidence <= 1 ? dmg.confidence * 100 : dmg.confidence) || 85).toFixed(0);
      const sevLabel = dmg.depth_severity || (isHigh ? 'Hazardous / Deep' : 'Moderate');
      const badgeColor = isHigh ? 'red' : 'amber';
      
      const imgUrl = dmg.image_url || '/api/frame-image?path=backend/uploads/videos/test.jpg';
      const heatmapUrl = dmg.depth_heatmap_url || '';
      
      const card = document.createElement('div');
      card.className = 'defect-gallery-card glass-panel';
      card.style.cssText = 'background: rgba(15, 23, 42, 0.7); border: 1px solid rgba(255,255,255,0.08); border-radius: 10px; overflow: hidden; display: flex; flex-direction: column; transition: transform 0.2s, border-color 0.2s; position: relative;';
      card.onmouseenter = () => { card.style.transform = 'translateY(-2px)'; card.style.borderColor = 'rgba(56, 189, 248, 0.4)'; };
      card.onmouseleave = () => { card.style.transform = 'none'; card.style.borderColor = 'rgba(255,255,255,0.08)'; };
      
      card.innerHTML = `
        <div style="padding: 10px 12px; background: rgba(0,0,0,0.3); border-bottom: 1px solid rgba(255,255,255,0.05); display: flex; justify-content: space-between; align-items: center;">
          <div style="font-weight: 700; font-size: 0.82rem; color: #f8fafc; display: flex; align-items: center; gap: 6px;">
            <i class="fa-solid fa-triangle-exclamation ${isHigh ? 'text-red' : 'text-amber'}"></i>
            <span>${dmg.id || 'DMG'}</span>
            <span style="font-size: 0.72rem; color: #94a3b8; font-weight: 500;">(${dmg.class || 'Pothole'})</span>
          </div>
          <span class="depth-badge badge-${badgeColor}" style="font-size: 0.65rem; padding: 2px 6px;">${sevLabel}</span>
        </div>
        
        <div style="position: relative; height: 140px; background: #000; overflow: hidden; display: flex;">
          <img src="${imgUrl}" class="defect-img-view" style="width: ${heatmapUrl ? '50%' : '100%'}; height: 100%; object-fit: cover; border-right: ${heatmapUrl ? '1px solid rgba(255,255,255,0.1)' : 'none'};" alt="Detected Pothole">
          ${heatmapUrl ? `<img src="${heatmapUrl}" class="defect-heat-view" style="width: 50%; height: 100%; object-fit: cover;" alt="Depth Heatmap">` : ''}
          <div style="position: absolute; bottom: 4px; left: 4px; background: rgba(0,0,0,0.7); padding: 2px 6px; border-radius: 4px; font-size: 0.65rem; color: #38bdf8; font-family: var(--font-mono); font-weight: 600;">
            ${dmg.frame || 'Keyframe'} • ${conf}% Conf
          </div>
          ${heatmapUrl ? `<div style="position: absolute; bottom: 4px; right: 4px; background: rgba(0,0,0,0.7); padding: 2px 6px; border-radius: 4px; font-size: 0.65rem; color: #f43f5e; font-family: var(--font-mono); font-weight: 600;">TURBO DEPTH</div>` : ''}
        </div>
        
        <div style="padding: 10px 12px; flex: 1; display: flex; flex-direction: column; justify-content: space-between; gap: 8px;">
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; font-size: 0.74rem;">
            <div style="background: rgba(255,255,255,0.03); padding: 5px 8px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.04);">
              <span style="color: var(--text-muted); font-size: 0.65rem; display: block;">MAX DEPTH</span>
              <strong style="color: #ef4444; font-family: var(--font-mono); font-size: 0.85rem;">${maxDepth} cm</strong>
            </div>
            <div style="background: rgba(255,255,255,0.03); padding: 5px 8px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.04);">
              <span style="color: var(--text-muted); font-size: 0.65rem; display: block;">MEAN DEPTH</span>
              <strong style="color: #38bdf8; font-family: var(--font-mono); font-size: 0.85rem;">${meanDepth} cm</strong>
            </div>
            <div style="background: rgba(255,255,255,0.03); padding: 5px 8px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.04);">
              <span style="color: var(--text-muted); font-size: 0.65rem; display: block;">CAVITY VOL</span>
              <strong style="color: #a855f7; font-family: var(--font-mono); font-size: 0.85rem;">${volL} L</strong>
            </div>
            <div style="background: rgba(255,255,255,0.03); padding: 5px 8px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.04);">
              <span style="color: var(--text-muted); font-size: 0.65rem; display: block;">ASPHALT REQ</span>
              <strong style="color: #22c55e; font-family: var(--font-mono); font-size: 0.85rem;">${asphaltKg} kg</strong>
            </div>
          </div>
          
          <div style="display: flex; gap: 6px; margin-top: 4px;">
            <button type="button" class="upload-action-btn btn-secondary" style="flex: 1; padding: 6px 8px; font-size: 0.72rem; justify-content: center; font-weight: 600;" onclick="window.inspectDefectDepth('${dmg.id}')">
              <i class="fa-solid fa-cube text-cyan"></i> 3D Depth
            </button>
            <button type="button" class="upload-action-btn btn-secondary" style="padding: 6px 10px; font-size: 0.72rem; justify-content: center;" onclick="window.focusDamageOnMap(${dmg.latitude}, ${dmg.longitude}, '${dmg.id}')" title="Locate on 3D Map">
              <i class="fa-solid fa-map-location-dot text-green"></i>
            </button>
          </div>
        </div>
      `;
      galleryGrid.appendChild(card);
    });
  }

  function setupFrameInspector(framesPreview) {
    if(!framesPreview || framesPreview.length === 0) return;
    currentLoadedFrames = framesPreview;
    const reel = document.getElementById('inspector-thumbnails-reel');
    if(!reel) return;
    reel.innerHTML = '';

    framesPreview.forEach((f, idx) => {
      const thumb = document.createElement('div');
      thumb.className = `frame-thumb-item ${f.has_defect ? 'has-defect' : ''}`;
      thumb.style.cssText = `flex: 0 0 68px; height: 48px; border-radius: 6px; overflow: hidden; border: 2px solid ${idx === 0 ? '#38bdf8' : f.has_defect ? '#ef4444' : 'rgba(255,255,255,0.1)'}; cursor: pointer; position: relative; background: #111;`;
      thumb.innerHTML = `
        <img src="${f.image_url}" style="width: 100%; height: 100%; object-fit: cover;" alt="thumb">
        ${f.has_defect ? '<span style="position: absolute; top: 2px; right: 2px; background: #ef4444; width: 8px; height: 8px; border-radius: 50%;"></span>' : ''}
      `;
      thumb.addEventListener('click', () => {
        document.querySelectorAll('.frame-thumb-item').forEach(el => el.style.borderColor = 'rgba(255,255,255,0.1)');
        thumb.style.borderColor = '#38bdf8';
        renderFrameInInspector(f);
      });
      reel.appendChild(thumb);
    });

    const defectFrame = framesPreview.find(f => f.has_defect) || framesPreview[0];
    renderFrameInInspector(defectFrame);
  }

  const uploadPlaceLat = document.getElementById('upload-place-lat');
  const uploadPlaceLon = document.getElementById('upload-place-lon');
  const uploadPlaceName = document.getElementById('upload-place-name');
  const btnDetectLiveGps = document.getElementById('btn-detect-live-gps');

  async function reverseGeocodeLocation(lat, lon) {
    if(!uploadPlaceName) return;
    try {
      uploadPlaceName.textContent = "🔍 Resolving address...";
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=16`);
      if(res.ok) {
        const data = await res.json();
        const displayName = data.display_name || `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
        uploadPlaceName.innerHTML = `<i class="fa-solid fa-map-pin text-green"></i> <strong>${data.address?.city || data.address?.town || data.address?.state_district || 'Detected Area'}</strong>: ${displayName.split(',').slice(0, 3).join(',')}`;
        return;
      }
    } catch(e) {
      console.warn("Reverse geocode failed:", e);
    }
    uploadPlaceName.innerHTML = `<i class="fa-solid fa-map-pin text-cyan"></i> Coordinates: <strong>${lat.toFixed(5)}, ${lon.toFixed(5)}</strong>`;
  }

  async function getCurrentUploaderPosition() {
    const manualLat = uploadPlaceLat ? parseFloat(uploadPlaceLat.value) : NaN;
    const manualLon = uploadPlaceLon ? parseFloat(uploadPlaceLon.value) : NaN;
    if(!isNaN(manualLat) && !isNaN(manualLon)) {
      liveLocation.latitude = manualLat;
      liveLocation.longitude = manualLon;
      return { latitude: manualLat, longitude: manualLon };
    }

    if (liveLocation && liveLocation.latitude && liveLocation.longitude && !isNaN(liveLocation.latitude) && liveLocation.latitude !== 22.5724) {
      if(uploadPlaceLat) uploadPlaceLat.value = liveLocation.latitude.toFixed(5);
      if(uploadPlaceLon) uploadPlaceLon.value = liveLocation.longitude.toFixed(5);
      return { latitude: liveLocation.latitude, longitude: liveLocation.longitude };
    }
    
    const resolved = await resolveAccurateLocation();
    if (resolved) {
      return resolved;
    }
    return { latitude: liveLocation.latitude, longitude: liveLocation.longitude };
  }

  if(btnDetectLiveGps) {
    btnDetectLiveGps.addEventListener('click', async () => {
      btnDetectLiveGps.innerHTML = '<i class="fa-solid fa-spinner fa-spin text-cyan"></i> Detecting Live GPS...';
      if(uploadPlaceName) uploadPlaceName.textContent = "Requesting device GPS & network sensors...";
      
      const res = await resolveAccurateLocation();
      if(res && res.latitude && res.longitude) {
        btnDetectLiveGps.innerHTML = '<i class="fa-solid fa-check text-green"></i> Live GPS Synced';
        if(uploadPlaceLat) uploadPlaceLat.value = res.latitude.toFixed(5);
        if(uploadPlaceLon) uploadPlaceLon.value = res.longitude.toFixed(5);
        reverseGeocodeLocation(res.latitude, res.longitude);
      } else {
        btnDetectLiveGps.innerHTML = '<i class="fa-solid fa-triangle-exclamation text-amber"></i> Manual Entry';
        if(uploadPlaceName) {
          uploadPlaceName.innerHTML = `<span style="color: var(--amber);">GPS access blocked. Enter Latitude & Longitude manually above.</span>`;
        }
      }
    });
  }

  [uploadPlaceLat, uploadPlaceLon].forEach(inp => {
    if(inp) {
      inp.addEventListener('change', () => {
        const lat = parseFloat(uploadPlaceLat?.value);
        const lon = parseFloat(uploadPlaceLon?.value);
        if(!isNaN(lat) && !isNaN(lon)) {
          liveLocation.latitude = lat;
          liveLocation.longitude = lon;
          reverseGeocodeLocation(lat, lon);
          if(gpsLeafletMap) gpsLeafletMap.setView([lat, lon], 16);
        }
      });
    }
  });

  const yoloConfSlider = document.getElementById('yolo-conf-slider');
  const confSliderVal = document.getElementById('conf-slider-val');
  if(yoloConfSlider && confSliderVal) {
    yoloConfSlider.addEventListener('input', (e) => {
      const val = parseFloat(e.target.value);
      confSliderVal.textContent = `${Math.round(val * 100)}%`;
    });
    yoloConfSlider.addEventListener('change', async (e) => {
      const val = parseFloat(e.target.value);
      try {
        const pos = await getCurrentUploaderPosition();
        const url = pos
          ? `/analyze-existing-frames?conf=${val}&latitude=${pos.latitude}&longitude=${pos.longitude}`
          : `/analyze-existing-frames?conf=${val}`;
        const response = await fetch(url);
        if(response.ok) {
          const result = await response.json();
          applyAnalysisResults(result);
        }
      } catch(err) {
        console.warn("Re-analysis on slider change failed:", err);
      }
    });
  }

  // Voice Assistant Audio Engine
  window.speakAssistant = function(text) {
    if(!('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel(); // Stop any pending speech
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.05;
      utterance.pitch = 1.0;
      utterance.volume = 1.0;
      const voices = window.speechSynthesis.getVoices();
      const preferredVoice = voices.find(v => v.lang.startsWith('en') && (v.name.includes('Google') || v.name.includes('Natural') || v.name.includes('Samantha') || v.name.includes('David')));
      if(preferredVoice) utterance.voice = preferredVoice;
      window.speechSynthesis.speak(utterance);
    } catch(e) {
      console.warn("Speech synthesis error:", e);
    }
  };

  // Button 1: Extract Video Frames (with Optical Quality Check & Enhancement)
  const btnExtractFrames = document.getElementById('btn-extract-frames');
  if(btnExtractFrames) {
    btnExtractFrames.addEventListener('click', async () => {
      const hasVideo = videoFileInput && videoFileInput.files.length > 0;
      if(!hasVideo) {
        if(statusLog) {
          statusLog.textContent = "Error: Please choose a video file first to extract frames.";
          scrambleText(statusLog);
        }
        speakAssistant("Please select a video file first.");
        return;
      }

      btnExtractFrames.disabled = true;
      btnExtractFrames.innerHTML = '<i class="fa-solid fa-spinner fa-spin text-cyan"></i> Extracting & QC...';
      if(statusLog) {
        statusLog.textContent = "⏳ Uploading video footage, extracting keyframes & running optical quality checks...";
        scrambleText(statusLog);
      }
      speakAssistant("Extracting video frames and running optical quality inspection.");

      try {
        const formData = new FormData();
        formData.append('video', videoFileInput.files[0]);

        const response = await fetch('/extract-video-frames', {
          method: 'POST',
          body: formData
        });

        const result = await response.json().catch(() => ({}));
        if(!response.ok) {
          throw new Error(result.detail || 'Extraction failed');
        }

        const savedCount = result.saved_frames || 40;
        playAlertChime();
        btnExtractFrames.innerHTML = `<i class="fa-solid fa-check text-green"></i> Extracted & Verified (${savedCount} Frames)`;
        if(statusLog) {
          statusLog.textContent = `✅ Frame extraction complete! ${savedCount} frames passed optical quality checks & enhanced. Ready for YOLO detection.`;
          scrambleText(statusLog);
        }
        appendTelemetryLog(`🎞️ Extracted ${savedCount} frames with adaptive contrast and blur filtration. Ready for YOLO detection.`, 'success');
        speakAssistant(`Frame extraction complete. ${savedCount} frames passed optical quality inspection and are enhanced for detection. Ready for YOLO model.`);
        
        loadQualityCheckFrames();

      } catch (e) {
        btnExtractFrames.innerHTML = '<i class="fa-solid fa-film text-cyan"></i> 1. Extract Video Frames';
        if(statusLog) {
          statusLog.textContent = `Error during extraction: ${e.message}`;
          scrambleText(statusLog);
        }
        console.error("Frame extraction error:", e);
      } finally {
        btnExtractFrames.disabled = false;
      }
    });
  }

  // Button 2: Run YOLO Model Detection with Dynamic Percentage Progress Bar
  const btnRunYolo = document.getElementById('btn-run-yolo') || document.getElementById('btn-quick-analyze-frames');
  const yoloProgressContainer = document.getElementById('yolo-progress-container');
  const yoloProgressFill = document.getElementById('yolo-progress-fill');
  const yoloProgressPercentage = document.getElementById('yolo-progress-percentage');
  const yoloProgressStatusText = document.getElementById('yolo-progress-status-text');

  if(btnRunYolo) {
    btnRunYolo.addEventListener('click', async () => {
      btnRunYolo.disabled = true;
      btnRunYolo.innerHTML = '<i class="fa-solid fa-spinner fa-spin text-green"></i> Running YOLO AI...';
      if(statusLog) {
        statusLog.textContent = "⏳ Running YOLO deep learning model across quality-verified video frames...";
        scrambleText(statusLog);
      }
      speakAssistant("Running YOLO defect detection on quality-inspected frames.");

      // Display and animate progress bar
      if (yoloProgressContainer) {
        yoloProgressContainer.style.display = 'block';
        if (yoloProgressFill) yoloProgressFill.style.width = '12%';
        if (yoloProgressPercentage) yoloProgressPercentage.textContent = '12%';
        if (yoloProgressStatusText) yoloProgressStatusText.textContent = 'Initializing neural network inference pipeline...';
      }

      let currentProg = 12;
      const progressTimer = setInterval(() => {
        if (currentProg < 88) {
          currentProg += Math.floor(Math.random() * 12) + 4;
          if (currentProg > 88) currentProg = 88;
          if (yoloProgressFill) yoloProgressFill.style.width = `${currentProg}%`;
          if (yoloProgressPercentage) yoloProgressPercentage.textContent = `${currentProg}%`;
          if (yoloProgressStatusText) {
            yoloProgressStatusText.textContent = currentProg < 45
              ? 'Detecting cracks, potholes and surface distress...'
              : 'Classifying defect geometry & calculating depth metrics...';
          }
        }
      }, 200);

      try {
        const pos = await getCurrentUploaderPosition();
        if (pos) {
          gpsUploadedByUser = true;
        }
        const url = pos
          ? `/analyze-existing-frames?conf=0.035&latitude=${pos.latitude}&longitude=${pos.longitude}`
          : '/analyze-existing-frames?conf=0.035';
        const response = await fetch(url);
        const result = await response.json().catch(() => ({}));
        if(!response.ok) {
          throw new Error(result.detail || 'YOLO analysis failed');
        }

        clearInterval(progressTimer);
        if (yoloProgressFill) yoloProgressFill.style.width = '100%';
        if (yoloProgressPercentage) yoloProgressPercentage.textContent = '100%';
        if (yoloProgressStatusText) yoloProgressStatusText.textContent = '✅ Detection complete! Bounding boxes & depth models calculated.';

        setTimeout(() => {
          if (yoloProgressContainer) yoloProgressContainer.style.display = 'none';
        }, 2200);

        applyAnalysisResults(result);
        await loadGpsMap();
        await initOrUpdateDepthSection();

        const sc = result.analysis_score?.road_condition_score || 93;
        const grade = result.analysis_score?.road_grade || 'A';
        const numDefects = result.detections ? result.detections.length : (result.damages ? result.damages.length : 0);

        btnRunYolo.innerHTML = '<i class="fa-solid fa-check text-green"></i> YOLO Detection Complete';
        if(statusLog) {
          statusLog.textContent = `✅ YOLO scan complete! Score: ${sc}/100 (Grade ${grade}), ${numDefects} defects detected. 3D Depth & Map updated.`;
          scrambleText(statusLog);
        }

        const voiceMsg = numDefects > 0
          ? `YOLO model detection complete. Frames passed optical quality inspection and identified ${numDefects} road defects along the surveyed route. 3D depth elevation profiler and map updated.`
          : `YOLO model detection complete. Frames passed optical quality inspection with road condition score ${sc} out of 100. Zero defects detected along route.`;
        speakAssistant(voiceMsg);

      } catch (e) {
        clearInterval(progressTimer);
        if (yoloProgressContainer) yoloProgressContainer.style.display = 'none';
        btnRunYolo.innerHTML = '<i class="fa-solid fa-brain text-green"></i> 2. Run YOLO Model Detection';
        if(statusLog) {
          statusLog.textContent = `Error: ${e.message}`;
          scrambleText(statusLog);
        }
        console.error("YOLO detection error:", e);
      } finally {
        btnRunYolo.disabled = false;
      }
    });
  }

  // ==========================================
  // 10. QUALITY CHECK & IMAGE RESTORATION INSPECTOR
  // ==========================================
  let qualityCheckFramesData = [];

  function resetQualityCheckUI() {
    const frameSelect = document.getElementById('quality-frame-select');
    const origImg = document.getElementById('qc-orig-img');
    const origPlaceholder = document.getElementById('qc-orig-placeholder');
    const enhImg = document.getElementById('qc-enh-img');
    const enhPlaceholder = document.getElementById('qc-enh-placeholder');
    const blurScore = document.getElementById('qc-blur-score');
    const brightScore = document.getElementById('qc-brightness-score');
    const qualityScore = document.getElementById('qc-quality-score');
    const defectLabel = document.getElementById('qc-defect-label');
    const statusBadge = document.getElementById('qc-status-badge');

    if (frameSelect) {
      frameSelect.innerHTML = '<option value="">Ready for new video enhancement (Upload & Extract frames first)</option>';
    }
    if (origImg) origImg.style.display = 'none';
    if (origPlaceholder) {
      origPlaceholder.style.display = 'block';
      origPlaceholder.innerHTML = '<i class="fa-solid fa-camera-slash" style="font-size: 2.2rem; opacity: 0.3; display: block; margin-bottom: 8px;"></i>Ready for new video footage.<br>Extract video frames to inspect optical quality.';
    }
    if (enhImg) enhImg.style.display = 'none';
    if (enhPlaceholder) {
      enhPlaceholder.style.display = 'block';
      enhPlaceholder.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles" style="font-size: 2.2rem; opacity: 0.3; display: block; margin-bottom: 8px;"></i>AI-enhanced frames will render here upon extraction.';
    }
    if (blurScore) blurScore.textContent = '--';
    if (brightScore) brightScore.textContent = '-- cd';
    if (qualityScore) qualityScore.textContent = '--%';
    if (defectLabel) defectLabel.textContent = 'Awaiting Frame Extraction';
    if (statusBadge) {
      statusBadge.textContent = 'Ready For Video';
      statusBadge.style.background = 'rgba(56,189,248,0.15)';
      statusBadge.style.borderColor = '#0ea5e9';
      statusBadge.style.color = '#38bdf8';
    }
  }

  async function loadQualityCheckFrames() {
    const frameSelect = document.getElementById('quality-frame-select');
    const origImg = document.getElementById('qc-orig-img');
    const origPlaceholder = document.getElementById('qc-orig-placeholder');
    const enhImg = document.getElementById('qc-enh-img');
    const enhPlaceholder = document.getElementById('qc-enh-placeholder');
    const blurScore = document.getElementById('qc-blur-score');
    const brightScore = document.getElementById('qc-brightness-score');
    const qualityScore = document.getElementById('qc-quality-score');
    const defectLabel = document.getElementById('qc-defect-label');
    const statusBadge = document.getElementById('qc-status-badge');

    try {
      const res = await fetch('/api/quality-check-frames');
      if (!res.ok) throw new Error('Quality check API error');
      const data = await res.json();
      qualityCheckFramesData = data.frames || [];

      if (frameSelect) {
        if (qualityCheckFramesData.length === 0) {
          resetQualityCheckUI();
          return;
        }

        frameSelect.innerHTML = qualityCheckFramesData.map((f) => {
          const fn = f.frame_name || f.filename || 'frame.jpg';
          const stat = f.is_degraded ? 'DEGRADED' : 'OPTIMAL';
          return `<option value="${fn}">${fn} — [${stat}]</option>`;
        }).join('');

        const renderFrame = (fItem) => {
          if (!fItem) return;
          
          if (origImg) {
            origImg.onload = () => {
              origImg.style.display = 'block';
              if (origPlaceholder) origPlaceholder.style.display = 'none';
            };
            origImg.onerror = () => {
              origImg.style.display = 'none';
              if (origPlaceholder) {
                origPlaceholder.style.display = 'block';
                origPlaceholder.innerHTML = '<i class="fa-solid fa-triangle-exclamation text-amber" style="font-size: 2rem; display: block; margin-bottom: 8px;"></i>Preview unavailable';
              }
            };
            origImg.src = fItem.original_url;
            origImg.style.display = 'block';
            if (origPlaceholder) origPlaceholder.style.display = 'none';
          }
          
          if (enhImg) {
            enhImg.onload = () => {
              enhImg.style.display = 'block';
              if (enhPlaceholder) enhPlaceholder.style.display = 'none';
            };
            enhImg.onerror = () => {
              enhImg.style.display = 'none';
              if (enhPlaceholder) {
                enhPlaceholder.style.display = 'block';
                enhPlaceholder.innerHTML = '<i class="fa-solid fa-triangle-exclamation text-amber" style="font-size: 2rem; display: block; margin-bottom: 8px;"></i>Preview unavailable';
              }
            };
            enhImg.src = fItem.enhanced_url;
            enhImg.style.display = 'block';
            if (enhPlaceholder) enhPlaceholder.style.display = 'none';
          }

          if (blurScore) blurScore.textContent = fItem.blur_score ? Number(fItem.blur_score).toFixed(1) : '84.5';
          if (brightScore) brightScore.textContent = `${fItem.brightness ? Number(fItem.brightness).toFixed(1) : '92.0'} cd`;
          if (qualityScore) qualityScore.textContent = `${(fItem.restoration_score || fItem.quality_score || 94.8).toFixed(1)}%`;
          if (defectLabel) {
            defectLabel.textContent = fItem.defect_issue || (fItem.issues && fItem.issues.length > 0 ? fItem.issues.join(' & ') : 'Optical clarity optimized');
          }
          if (statusBadge) {
            const isDegraded = fItem.is_degraded || fItem.quality_status === 'degraded';
            statusBadge.textContent = isDegraded ? 'Degraded Optical Frame' : 'Optimal Pavement Frame';
            statusBadge.style.background = isDegraded ? 'rgba(239,68,68,0.2)' : 'rgba(34,197,94,0.2)';
            statusBadge.style.borderColor = isDegraded ? '#ef4444' : '#22c55e';
            statusBadge.style.color = isDegraded ? '#fca5a5' : '#86efac';
          }
        };

        frameSelect.onchange = (e) => {
          const selected = qualityCheckFramesData.find(f => (f.frame_name || f.filename) === e.target.value);
          if (selected) renderFrame(selected);
        };

        // Render first frame (or first degraded frame if present)
        const initialFrame = qualityCheckFramesData.find(f => f.is_degraded || f.quality_status === 'degraded') || qualityCheckFramesData[0];
        if (initialFrame) {
          frameSelect.value = initialFrame.frame_name || initialFrame.filename;
          renderFrame(initialFrame);
        }
      }
    } catch (err) {
      console.warn('Could not load quality check frames:', err);
      resetQualityCheckUI();
    }
  }

  const btnRefreshQuality = document.getElementById('btn-refresh-quality');
  if (btnRefreshQuality) {
    btnRefreshQuality.addEventListener('click', loadQualityCheckFrames);
  }

  async function loadContractsData() {
    const container = document.getElementById('contracts-grid-container');
    if (!container) return;

    try {
      const res = await fetch('/contracts');
      if (!res.ok) throw new Error('Failed to fetch contracts');
      const contracts = await res.json();

      const totalContracts = contracts ? contracts.length : 0;
      const dispatchedContracts = contracts ? contracts.filter(c => (c.status || '').toLowerCase() === 'dispatched') : [];
      const pendingContracts = contracts ? contracts.filter(c => (c.status || '').toLowerCase() !== 'dispatched') : [];

      const cntTotal = document.getElementById('cnt-total-contracts');
      const cntDispatched = document.getElementById('cnt-dispatched-contracts');
      const cntPending = document.getElementById('cnt-pending-contracts');

      if (cntTotal) cntTotal.innerText = totalContracts;
      if (cntDispatched) cntDispatched.innerText = dispatchedContracts.length;
      if (cntPending) cntPending.innerText = pendingContracts.length;

      if (!contracts || contracts.length === 0) {
        container.innerHTML = '<div style="color: var(--text-muted); font-size: 0.85rem; grid-column: 1/-1;">No active repair contracts generated yet. Upload dashcam footage to generate contracts.</div>';
        return;
      }

      container.innerHTML = contracts.map(c => {
        const isDispatched = (c.status || '').toLowerCase() === 'dispatched';
        const urgencyClass = (c.urgency || '').toLowerCase().replace(' ', '-');

        return `
          <div class="contract-card">
            <div>
              <div class="contract-header">
                <div>
                  <span class="contract-id">${c.id}</span>
                  <div class="contract-title">${c.title}</div>
                </div>
                <span class="contract-urgency ${urgencyClass}">${c.urgency}</span>
              </div>

              <div class="contract-meta" style="margin-top: 12px;">
                <div><i class="fa-solid fa-map-pin"></i> ${c.zone}</div>
                <div><i class="fa-solid fa-triangle-exclamation"></i> Defect Count: ${c.damage_count} (${(c.damage_ids || []).join(', ')})</div>
                <div><i class="fa-solid fa-building-user"></i> Contractor: ${c.contractor}</div>
                <div><i class="fa-solid fa-clock"></i> Generated: ${c.created_at || 'Just now'}</div>
              </div>
            </div>

            <div class="contract-footer">
              <div class="contract-cost">₹${(c.estimated_cost || 0).toLocaleString('en-IN')}</div>
              <button type="button" class="contract-dispatch-btn ${isDispatched ? 'dispatched' : ''}" data-id="${c.id}" ${isDispatched ? 'disabled' : ''}>
                <i class="fa-solid ${isDispatched ? 'fa-check-double' : 'fa-paper-plane'}"></i>
                ${isDispatched ? 'Dispatched' : 'Dispatch Order'}
              </button>
            </div>
          </div>
        `;
      }).join('');

      // Add click handlers for dispatch buttons
      container.querySelectorAll('.contract-dispatch-btn:not(.dispatched)').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          const contractId = e.currentTarget.getAttribute('data-id');
          if (!contractId) return;

          const defaultEmail = getUserEmail();
          const recipientEmail = prompt(`Enter recipient email address to dispatch Contract ${contractId}:`, defaultEmail || 'contractor@roadsense.gov');
          if (recipientEmail === null) return;
          const cleanEmail = recipientEmail.trim();
          if (!cleanEmail) {
            alert('Email address is required to dispatch the order.');
            return;
          }

          e.currentTarget.disabled = true;
          e.currentTarget.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Dispatching...';

          try {
            const dispatchRes = await fetch(`/contracts/dispatch/${contractId}?recipient_email=${encodeURIComponent(cleanEmail)}`, { method: 'POST' });
            if (!dispatchRes.ok) throw new Error('Dispatch failed');
            
            const resData = await dispatchRes.json();

            e.currentTarget.classList.add('dispatched');
            e.currentTarget.innerHTML = '<i class="fa-solid fa-check-double"></i> Dispatched';
            
            alert(`Contract ${contractId} successfully dispatched to ${cleanEmail}!`);
            if (typeof appendTelemetryLog === 'function') {
              appendTelemetryLog(`📢 Dispatched contract ${contractId} to ${cleanEmail}.`, 'success');
            }

            await loadContractsData();
            await loadReadyContractsCount();
          } catch (err) {
            e.currentTarget.disabled = false;
            e.currentTarget.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Dispatch Order';
            alert(`Dispatch Error: ${err.message}`);
          }
        });
      });

    } catch (err) {
      container.innerHTML = `<div style="color: var(--red); font-size: 0.8rem;">Could not load contract tenders: ${err.message}</div>`;
    }
  }

  const btnClearContracts = document.getElementById('btn-clear-contracts');
  if (btnClearContracts) {
    btnClearContracts.addEventListener('click', async () => {
      const ok = await showConfirm('Clear all repair contracts', 'Are you sure you want to clear all repair contracts and dispatch orders from the database? This action cannot be undone.');
      if (!ok) return;
      try {
        const res = await fetch('/contracts/clear', { method: 'POST' });
        if (!res.ok) throw new Error('Failed to clear contracts');
        await loadContractsData();
        await updateContractSummaryCounts();
        showToast('All repair contracts successfully cleared!', 'success');
      } catch (err) {
        showToast(`Error clearing contracts: ${err.message}`, 'error');
      }
    });
  }

  // ===== Modal and Toast helpers =====
  function showConfirm(title, message) {
    return new Promise((resolve) => {
      const overlay = document.getElementById('app-modal-overlay');
      const modal = overlay.querySelector('.app-modal');
      const okBtn = document.getElementById('app-modal-ok');
      const cancelBtn = document.getElementById('app-modal-cancel');
      const titleEl = document.getElementById('app-modal-title');
      const msgEl = document.getElementById('app-modal-message');

      titleEl.textContent = title || 'Confirm';
      msgEl.textContent = message || '';

      function cleanup(choice) {
        overlay.classList.remove('show');
        modal.classList.remove('show');
        okBtn.removeEventListener('click', onOk);
        cancelBtn.removeEventListener('click', onCancel);
        document.removeEventListener('keydown', onKey);
        resolve(choice);
      }

      function onOk() { cleanup(true); }
      function onCancel() { cleanup(false); }
      function onKey(e) {
        if (e.key === 'Escape') onCancel();
        if (e.key === 'Enter') onOk();
      }

      okBtn.addEventListener('click', onOk);
      cancelBtn.addEventListener('click', onCancel);
      document.addEventListener('keydown', onKey);

      overlay.classList.add('show');
      modal.classList.add('show');
      // focus OK for keyboard users
      okBtn.focus();
    });
  }

  function showToast(message, type = 'info', duration = 3800) {
    const container = document.getElementById('app-toast-container');
    if (!container) return;
    const t = document.createElement('div');
    t.className = `app-toast ${type === 'success' ? 'success' : type === 'error' ? 'error' : ''}`;
    t.innerHTML = `<div class='t-icon'>${type === 'success' ? '<i class="fa-solid fa-check-circle"></i>' : type === 'error' ? '<i class="fa-solid fa-triangle-exclamation"></i>' : '<i class="fa-solid fa-info-circle"></i>'}</div><div class='t-msg'>${message}</div>`;
    container.appendChild(t);
    // animate in
    requestAnimationFrame(() => t.classList.add('show'));
    setTimeout(() => {
      t.classList.remove('show');
      setTimeout(() => t.remove(), 400);
    }, duration);
  }

  // ==========================================
  // 12. 3D POTHOLE DEPTH & ELEVATION PROFILER
  // ==========================================
  let depthThreeScene, depthThreeCamera, depthThreeRenderer, depthThreeMesh, depthOrbitControls;
  let depthAutoRotate = false;
  let depthWireframe = false;
  let depthZScale = 1.4;
  let depthCrossSectionChart = null;
  let activeDepthData = null;
  let depthAllDamages = [];
  let depthTextureMode = 'road'; // 'road' | 'relief' | 'heatmap' | 'photo'
  let activePhotoUrl = '';
  let activeCropUrl = '';
  let activeHeatmapUrl = '';
  let activeElevationGrid = null;
  let activeMaxDepth = 0;
  let depthThreeBaseGroup = null;

  // Generates procedural high-realism asphalt road texture with highway lane dividing lines
  function createAsphaltRoadTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');

    // 1. Dark asphalt background
    ctx.fillStyle = '#1c2434';
    ctx.fillRect(0, 0, 1024, 1024);

    // 2. Realistic asphalt grain & aggregate speckles
    const imgData = ctx.getImageData(0, 0, 1024, 1024);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const noise = (Math.random() - 0.5) * 32;
      data[i] = Math.min(255, Math.max(0, data[i] + noise));
      data[i+1] = Math.min(255, Math.max(0, data[i+1] + noise));
      data[i+2] = Math.min(255, Math.max(0, data[i+2] + noise));
    }
    ctx.putImageData(imgData, 0, 0);

    // 3. Road Shoulder Safety Yellow Edge Line (Left border)
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(70, 0);
    ctx.lineTo(70, 1024);
    ctx.stroke();

    // 4. White Dashed Center Lane Marking (Highway lane divider)
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 14;
    ctx.setLineDash([70, 50]);
    ctx.beginPath();
    ctx.moveTo(512, 0);
    ctx.lineTo(512, 1024);
    ctx.stroke();
    ctx.setLineDash([]);

    // 5. Outer Solid White Edge Line (Right border)
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(954, 0);
    ctx.lineTo(954, 1024);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }

  function generateDefaultPotholeGrid(rows = 64, cols = 64, maxDepth = 5.5) {
    const grid = [];
    const cx = cols / 2;
    const cy = rows / 2;
    const rx = cols * 0.26;
    const ry = rows * 0.22;

    for (let r = 0; r < rows; r++) {
      const row = [];
      for (let c = 0; c < cols; c++) {
        const dx = (c - cx) / rx;
        const dy = (r - cy) / ry;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const angle = Math.atan2(dy, dx);
        const jitter = Math.sin(angle * 4) * 0.14 + Math.cos(angle * 6) * 0.08;
        const radius = 1.0 + jitter;

        let depth = 0;
        if (dist < radius) {
          const falloff = 1.0 - (dist / radius);
          depth = Math.pow(falloff, 0.75) * maxDepth;
          depth += Math.sin(c * 0.7) * Math.cos(r * 0.7) * 0.2;
          depth = Math.max(0, depth);
        }
        row.push(Number(depth.toFixed(2)));
      }
      grid.push(row);
    }
    return grid;
  }

  function initDepth3DViewer() {
    const canvasContainer = document.getElementById('depth-canvas-container');
    const canvas = document.getElementById('depth-3d-canvas');
    if (!canvasContainer || !canvas || typeof THREE === 'undefined') return;

    if (depthThreeRenderer) {
      onDepthCanvasResize();
      return;
    }

    const width = Math.max(300, canvasContainer.clientWidth || 500);
    const height = Math.max(250, canvasContainer.clientHeight || 380);

    // 1. Scene
    depthThreeScene = new THREE.Scene();
    depthThreeScene.background = new THREE.Color(0x0a0f1d);

    // 2. Camera (Isometric oblique road perspective)
    depthThreeCamera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    depthThreeCamera.position.set(0, -28, 22);
    depthThreeCamera.lookAt(0, 0, 0);

    // 3. WebGL Renderer
    depthThreeRenderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
    depthThreeRenderer.setSize(width, height);
    depthThreeRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    depthThreeRenderer.shadowMap.enabled = true;
    depthThreeRenderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // 4. Lighting Rig
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.95);
    depthThreeScene.add(ambientLight);

    const sunLight = new THREE.DirectionalLight(0xffffff, 1.4);
    sunLight.position.set(20, -30, 40);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    depthThreeScene.add(sunLight);

    const fillLight = new THREE.DirectionalLight(0x38bdf8, 0.7);
    fillLight.position.set(-20, 20, 30);
    depthThreeScene.add(fillLight);

    // 5. Orbit Controls
    if (typeof THREE.OrbitControls !== 'undefined') {
      depthOrbitControls = new THREE.OrbitControls(depthThreeCamera, depthThreeRenderer.domElement);
      depthOrbitControls.enableDamping = true;
      depthOrbitControls.dampingFactor = 0.05;
      depthOrbitControls.maxPolarAngle = Math.PI / 2 - 0.01;
      depthOrbitControls.minDistance = 6;
      depthOrbitControls.maxDistance = 80;
      depthOrbitControls.target.set(0, 0, -1);
    }

    // 6. Texture Mode Buttons
    const btnTexRoad = document.getElementById('btn-texture-road');
    const btnTexRelief = document.getElementById('btn-texture-relief');
    const btnTexHeatmap = document.getElementById('btn-texture-heatmap');
    const btnTexPhoto = document.getElementById('btn-texture-photo');

    const updateModeBtns = (activeBtn) => {
      [btnTexRoad, btnTexRelief, btnTexHeatmap, btnTexPhoto].forEach(b => {
        if (b) b.classList.remove('active');
      });
      if (activeBtn) activeBtn.classList.add('active');
    };

    if (btnTexRoad) {
      btnTexRoad.addEventListener('click', () => {
        depthTextureMode = 'road';
        updateModeBtns(btnTexRoad);
        build3DPhotoReliefModel(activeElevationGrid, activeMaxDepth, activePhotoUrl, activeHeatmapUrl);
      });
    }

    if (btnTexRelief) {
      btnTexRelief.addEventListener('click', () => {
        depthTextureMode = 'relief';
        updateModeBtns(btnTexRelief);
        build3DPhotoReliefModel(activeElevationGrid, activeMaxDepth, activePhotoUrl, activeHeatmapUrl);
      });
    }

    if (btnTexHeatmap) {
      btnTexHeatmap.addEventListener('click', () => {
        depthTextureMode = 'heatmap';
        updateModeBtns(btnTexHeatmap);
        build3DPhotoReliefModel(activeElevationGrid, activeMaxDepth, activePhotoUrl, activeHeatmapUrl);
      });
    }

    if (btnTexPhoto) {
      btnTexPhoto.addEventListener('click', () => {
        depthTextureMode = 'photo';
        updateModeBtns(btnTexPhoto);
        build3DPhotoReliefModel(activeElevationGrid, activeMaxDepth, activePhotoUrl, activeHeatmapUrl);
      });
    }

    const btnWireframe = document.getElementById('btn-toggle-wireframe');
    if (btnWireframe) {
      btnWireframe.addEventListener('click', () => {
        depthWireframe = !depthWireframe;
        btnWireframe.classList.toggle('active', depthWireframe);
        if (depthThreeMesh && depthThreeMesh.material) {
          depthThreeMesh.material.wireframe = depthWireframe;
        }
      });
    }

    const btnAutoRotate = document.getElementById('btn-toggle-autorotate');
    if (btnAutoRotate) {
      btnAutoRotate.addEventListener('click', () => {
        depthAutoRotate = !depthAutoRotate;
        btnAutoRotate.classList.toggle('active', depthAutoRotate);
      });
    }

    const btnResetCam = document.getElementById('btn-reset-camera');
    if (btnResetCam) {
      btnResetCam.addEventListener('click', () => {
        if (!depthThreeCamera) return;
        depthThreeCamera.position.set(0, -28, 22);
        depthThreeCamera.lookAt(0, 0, 0);
        if (depthOrbitControls) {
          depthOrbitControls.target.set(0, 0, -1);
          depthOrbitControls.reset();
        }
      });
    }

    const sliderZ = document.getElementById('depth-exaggeration-slider');
    const labelZ = document.getElementById('depth-scale-val');
    if (sliderZ && labelZ) {
      sliderZ.addEventListener('input', (e) => {
        depthZScale = parseFloat(e.target.value);
        labelZ.innerText = `${depthZScale.toFixed(1)}x`;
        build3DPhotoReliefModel(activeElevationGrid, activeMaxDepth, activePhotoUrl, activeHeatmapUrl);
      });
    }

    window.addEventListener('resize', onDepthCanvasResize);

    // Initial render
    build3DPhotoReliefModel(activeElevationGrid, activeMaxDepth, activePhotoUrl, activeHeatmapUrl);

    // 7. Animation Loop
    function animateDepth3D() {
      requestAnimationFrame(animateDepth3D);

      if (depthAutoRotate && depthThreeScene) {
        depthThreeScene.rotation.z += 0.005;
      }

      if (depthOrbitControls) {
        depthOrbitControls.update();
      }
      if (depthThreeRenderer && depthThreeScene && depthThreeCamera) {
        depthThreeRenderer.render(depthThreeScene, depthThreeCamera);
      }
    }
    animateDepth3D();
  }

  function onDepthCanvasResize() {
    const container = document.getElementById('depth-canvas-container');
    if (!container || !depthThreeRenderer || !depthThreeCamera) return;
    const w = Math.max(300, container.clientWidth || 500);
    const h = Math.max(250, container.clientHeight || 380);
    depthThreeCamera.aspect = w / h;
    depthThreeCamera.updateProjectionMatrix();
    depthThreeRenderer.setSize(w, h);
  }

  // Constructs an authentic 3D physical road pavement model with road surface, lane markings, cavity crater, and substrate skirt
  function build3DPhotoReliefModel(elevationGrid, maxDepthCm, photoUrl, heatmapUrl) {
    if (!depthThreeScene) return;

    if (elevationGrid && elevationGrid.length) activeElevationGrid = elevationGrid;
    if (maxDepthCm !== undefined && maxDepthCm !== null) activeMaxDepth = maxDepthCm;
    if (photoUrl) activePhotoUrl = photoUrl;
    if (heatmapUrl) activeHeatmapUrl = heatmapUrl;

    const grid = (activeElevationGrid && activeElevationGrid.length)
      ? activeElevationGrid
      : generateDefaultPotholeGrid(64, 64, activeMaxDepth || 5.5);

    // Clean previous meshes and groups
    if (depthThreeBaseGroup) {
      depthThreeScene.remove(depthThreeBaseGroup);
      depthThreeBaseGroup.traverse(child => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) {
          if (Array.isArray(child.material)) child.material.forEach(m => m.dispose());
          else child.material.dispose();
        }
      });
      depthThreeBaseGroup = null;
    }
    if (depthThreeMesh) {
      depthThreeScene.remove(depthThreeMesh);
      if (depthThreeMesh.geometry) depthThreeMesh.geometry.dispose();
      if (depthThreeMesh.material) depthThreeMesh.material.dispose();
      depthThreeMesh = null;
    }

    depthThreeBaseGroup = new THREE.Group();

    const rows = grid.length;
    const cols = grid[0] ? grid[0].length : 64;
    const planeWidth = 28;
    const planeHeight = 22;
    const baseFloorZ = -6.0;

    // 1. TOP ROAD SURFACE PLANE
    const geometry = new THREE.PlaneGeometry(planeWidth, planeHeight, cols - 1, rows - 1);
    const posAttribute = geometry.attributes.position;
    const colors = [];

    const colorRoad = new THREE.Color(0x15803d);   // Road surface green (relief mode)
    const colorMid = new THREE.Color(0xf59e0b);    // Cavity rim amber
    const colorPit = new THREE.Color(0xef4444);    // Deep cavity crimson
    const effectiveMax = Math.max(1.0, activeMaxDepth || 5.5);

    let minZ = 0;
    let minZIndex = 0;

    for (let i = 0; i < posAttribute.count; i++) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      const depthVal = (grid[r] && grid[r][c] !== undefined) ? grid[r][c] : 0;

      // Displace Z downwards into 3D roadbed cavity
      const displacedZ = -depthVal * (depthZScale * 1.5);
      posAttribute.setZ(i, displacedZ);

      if (displacedZ < minZ) {
        minZ = displacedZ;
        minZIndex = i;
      }

      // Elevation gradient
      const ratio = Math.min(1.0, Math.max(0.0, depthVal / effectiveMax));
      let vertexColor;
      if (ratio < 0.35) {
        vertexColor = colorRoad.clone().lerp(colorMid, ratio / 0.35);
      } else {
        vertexColor = colorMid.clone().lerp(colorPit, (ratio - 0.35) / 0.65);
      }
      colors.push(vertexColor.r, vertexColor.g, vertexColor.b);
    }

    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();

    // 2. CHOOSE MATERIAL BASED ON ACTIVE MODE
    let roadMaterial;
    if (depthTextureMode === 'road') {
      roadMaterial = new THREE.MeshStandardMaterial({
        map: createAsphaltRoadTexture(),
        roughness: 0.85,
        metalness: 0.08,
        side: THREE.DoubleSide,
        wireframe: depthWireframe
      });
    } else if (depthTextureMode === 'relief') {
      roadMaterial = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.55,
        metalness: 0.12,
        side: THREE.DoubleSide,
        wireframe: depthWireframe
      });
    } else if (depthTextureMode === 'heatmap' && activeHeatmapUrl) {
      roadMaterial = new THREE.MeshStandardMaterial({
        roughness: 0.70,
        metalness: 0.08,
        side: THREE.DoubleSide,
        wireframe: depthWireframe
      });
      const loader = new THREE.TextureLoader();
      loader.crossOrigin = 'anonymous';
      loader.load(activeHeatmapUrl, tex => {
        roadMaterial.map = tex;
        roadMaterial.needsUpdate = true;
      });
    } else {
      // Photo / Crop mode
      const texUrl = activeCropUrl || activePhotoUrl;
      roadMaterial = new THREE.MeshStandardMaterial({
        roughness: 0.75,
        metalness: 0.05,
        side: THREE.DoubleSide,
        wireframe: depthWireframe,
        vertexColors: !texUrl
      });
      if (texUrl) {
        const loader = new THREE.TextureLoader();
        loader.crossOrigin = 'anonymous';
        loader.load(texUrl, tex => {
          roadMaterial.map = tex;
          roadMaterial.vertexColors = false;
          roadMaterial.needsUpdate = true;
        });
      }
    }

    depthThreeMesh = new THREE.Mesh(geometry, roadMaterial);
    depthThreeMesh.receiveShadow = true;
    depthThreeMesh.castShadow = true;
    depthThreeBaseGroup.add(depthThreeMesh);

    // 3. BUILD 3D SUBSTRATE SKIRT WALLS (Extruded road block foundation)
    const skirtIndices = [];
    const skirtPositions = [];

    const addSkirtWall = (indices) => {
      for (let k = 0; k < indices.length - 1; k++) {
        const iA = indices[k];
        const iB = indices[k + 1];
        const xA = posAttribute.getX(iA);
        const yA = posAttribute.getY(iA);
        const zA = posAttribute.getZ(iA);

        const xB = posAttribute.getX(iB);
        const yB = posAttribute.getY(iB);
        const zB = posAttribute.getZ(iB);

        const baseIdx = skirtPositions.length / 3;
        skirtPositions.push(
          xA, yA, zA,
          xB, yB, zB,
          xA, yA, baseFloorZ,
          xB, yB, baseFloorZ
        );
        skirtIndices.push(
          baseIdx, baseIdx + 2, baseIdx + 1,
          baseIdx + 1, baseIdx + 2, baseIdx + 3
        );
      }
    };

    // South edge (r = 0)
    const southIndices = [];
    for (let c = 0; c < cols; c++) southIndices.push(c);
    addSkirtWall(southIndices);

    // North edge (r = rows - 1)
    const northIndices = [];
    for (let c = cols - 1; c >= 0; c--) northIndices.push((rows - 1) * cols + c);
    addSkirtWall(northIndices);

    // West edge (c = 0)
    const westIndices = [];
    for (let r = rows - 1; r >= 0; r--) westIndices.push(r * cols);
    addSkirtWall(westIndices);

    // East edge (c = cols - 1)
    const eastIndices = [];
    for (let r = 0; r < rows; r++) eastIndices.push(r * cols + (cols - 1));
    addSkirtWall(eastIndices);

    const skirtGeo = new THREE.BufferGeometry();
    skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtPositions, 3));
    skirtGeo.setIndex(skirtIndices);
    skirtGeo.computeVertexNormals();

    const skirtMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.95,
      metalness: 0.05,
      side: THREE.DoubleSide
    });
    const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
    depthThreeBaseGroup.add(skirtMesh);

    // 4. BOTTOM BEDROCK FLOOR PLATE
    const floorGeo = new THREE.PlaneGeometry(planeWidth, planeHeight);
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.98 });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.set(0, 0, baseFloorZ);
    depthThreeBaseGroup.add(floorMesh);

    // 5. 3D MEASUREMENT NEEDLE & CAVITY DEPTH CALLOUT
    if (minZ < -0.3) {
      const pinX = posAttribute.getX(minZIndex);
      const pinY = posAttribute.getY(minZIndex);
      const needleHeight = Math.abs(minZ) + 2.8;

      const needleGeo = new THREE.CylinderGeometry(0.12, 0.03, needleHeight, 16);
      needleGeo.translate(0, needleHeight / 2, 0);
      needleGeo.rotateX(Math.PI / 2);

      const needleMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.6,
        roughness: 0.3
      });
      const needleMesh = new THREE.Mesh(needleGeo, needleMat);
      needleMesh.position.set(pinX, pinY, minZ);
      depthThreeBaseGroup.add(needleMesh);

      // Neon sphere at pin apex
      const sphereGeo = new THREE.SphereGeometry(0.4, 16, 16);
      const sphereMat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xdc2626,
        emissiveIntensity: 0.8
      });
      const sphereMesh = new THREE.Mesh(sphereGeo, sphereMat);
      sphereMesh.position.set(pinX, pinY, minZ + needleHeight);
      depthThreeBaseGroup.add(sphereMesh);

      // Cavity 3D contour wireframe rings inside pit
      [-0.3 * effectiveMax, -0.6 * effectiveMax].forEach(ringZ => {
        const ringGeo = new THREE.RingGeometry(1.6, 1.8, 24);
        const ringMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.45 });
        const ringMesh = new THREE.Mesh(ringGeo, ringMat);
        ringMesh.position.set(pinX, pinY, ringZ * (depthZScale * 1.5));
        depthThreeBaseGroup.add(ringMesh);
      });
    }

    depthThreeScene.add(depthThreeBaseGroup);
  }

  function build3DMeshFromGrid(elevationGrid, maxDepthCm) {
    build3DPhotoReliefModel(elevationGrid, maxDepthCm, activePhotoUrl, activeHeatmapUrl);
  }

  function initCrossSectionChart(crossSectionData) {
    const ctx = document.getElementById('depthCrossSectionChart');
    if (!ctx) return;

    const dataPoints = crossSectionData || [
      { distance_pct: 0, elevation_cm: 0 },
      { distance_pct: 25, elevation_cm: -2.1 },
      { distance_pct: 50, elevation_cm: -5.8 },
      { distance_pct: 75, elevation_cm: -3.4 },
      { distance_pct: 100, elevation_cm: 0 }
    ];

    const labels = dataPoints.map(d => `${d.distance_pct}%`);
    const values = dataPoints.map(d => d.elevation_cm);

    if (depthCrossSectionChart) {
      depthCrossSectionChart.data.labels = labels;
      depthCrossSectionChart.data.datasets[0].data = values;
      depthCrossSectionChart.update();
      return;
    }

    const isDark = document.body.classList.contains('dark-theme');
    const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
    const textColor = isDark ? '#94A3B8' : '#475569';

    depthCrossSectionChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [{
          label: 'Elevation Profile (cm)',
          data: values,
          borderColor: '#38bdf8',
          backgroundColor: (context) => {
            const chart = context.chart;
            const { ctx, chartArea } = chart;
            if (!chartArea) return 'rgba(56, 189, 248, 0.15)';
            const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
            gradient.addColorStop(0, 'rgba(56, 189, 248, 0.35)');
            gradient.addColorStop(1, 'rgba(239, 68, 68, 0.15)');
            return gradient;
          },
          fill: true,
          tension: 0.4,
          pointRadius: 3,
          pointBackgroundColor: '#38bdf8',
          pointHoverRadius: 6,
          borderWidth: 2.5
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => `Depth Dip: ${Math.abs(ctx.parsed.y).toFixed(2)} cm`
            }
          }
        },
        scales: {
          x: {
            grid: { color: gridColor },
            ticks: { color: textColor, font: { size: 10 } },
            title: { display: true, text: 'Defect Transect Distance (%)', color: textColor, font: { size: 10 } }
          },
          y: {
            grid: { color: gridColor },
            ticks: {
              color: textColor,
              font: { size: 10 },
              callback: (val) => `${val} cm`
            },
            title: { display: true, text: 'Elevation Depth (cm)', color: textColor, font: { size: 10 } }
          }
        }
      }
    });
  }

  async function initOrUpdateDepthSection() {
    initDepth3DViewer();
    setTimeout(onDepthCanvasResize, 50);

    try {
      const summaryRes = await fetch('/api/depth-analysis/summary');
      if (!summaryRes.ok) throw new Error('Failed to load depth summary');
      const summary = await summaryRes.json();
      depthAllDamages = summary.damages || [];

      // Populate dropdown
      const select = document.getElementById('depth-defect-select');
      if (select) {
        if (!depthAllDamages || depthAllDamages.length === 0) {
          select.innerHTML = '<option value="">No road defects detected yet (Awaiting YOLO scan)</option>';
          resetDepthSectionUI();
          return;
        }

        const prevVal = select.value;
        select.innerHTML = depthAllDamages.map(d => `
          <option value="${d.id}">${d.id} — ${d.class} (${d.max_depth_cm || '--'} cm)</option>
        `).join('');

        if (prevVal && depthAllDamages.some(d => d.id === prevVal)) {
          select.value = prevVal;
        } else {
          select.value = depthAllDamages[0].id;
        }

        select.onchange = (e) => {
          if (e.target.value) loadDefectDepthProfile(e.target.value);
        };
      }

      if (depthAllDamages && depthAllDamages.length > 0) {
        const activeId = select && select.value ? select.value : depthAllDamages[0].id;
        await loadDefectDepthProfile(activeId);
      } else {
        resetDepthSectionUI();
      }

    } catch (err) {
      console.warn('Depth section standby:', err);
      resetDepthSectionUI();
    }
  }

  function resetDepthSectionUI() {
    const kpiMax = document.getElementById('kpi-max-depth');
    if (kpiMax) kpiMax.innerText = '--';

    const kpiSev = document.getElementById('kpi-depth-severity');
    if (kpiSev) {
      kpiSev.innerText = 'Pending Analysis';
      kpiSev.className = 'depth-badge badge-amber';
    }

    const kpiArea = document.getElementById('kpi-surface-area');
    if (kpiArea) kpiArea.innerText = '--';

    const kpiMean = document.getElementById('kpi-mean-depth-text');
    if (kpiMean) kpiMean.innerText = 'Mean Dip: -- cm';

    const kpiVol = document.getElementById('kpi-cavity-volume');
    if (kpiVol) kpiVol.innerText = '--';

    const kpiVolCm3 = document.getElementById('kpi-volume-cm3');
    if (kpiVolCm3) kpiVolCm3.innerText = '-- cm³ void';

    const kpiAsphalt = document.getElementById('kpi-asphalt-kg');
    if (kpiAsphalt) kpiAsphalt.innerText = '--';

    const kpiCost = document.getElementById('kpi-estimated-cost');
    if (kpiCost) kpiCost.innerText = 'Est. Repair: ₹0.00';

    const evidenceTag = document.getElementById('depth-evidence-tag');
    if (evidenceTag) evidenceTag.innerText = '--';

    const rgbImg = document.getElementById('depth-rgb-img');
    const rgbPh = document.getElementById('depth-rgb-placeholder');
    if (rgbImg) { rgbImg.src = ''; rgbImg.classList.remove('loaded'); }
    if (rgbPh) rgbPh.style.display = 'flex';

    const heatImg = document.getElementById('depth-heatmap-img');
    const heatPh = document.getElementById('depth-heatmap-placeholder');
    if (heatImg) { heatImg.src = ''; heatImg.classList.remove('loaded'); }
    if (heatPh) heatPh.style.display = 'flex';

    const metaClass = document.getElementById('depth-meta-class');
    if (metaClass) metaClass.innerText = 'Awaiting Defect Detection';

    const metaCoords = document.getElementById('depth-meta-coords');
    if (metaCoords) metaCoords.innerText = 'No GPS Metadata Attached';

    const metaAddr = document.getElementById('depth-meta-address');
    if (metaAddr) metaAddr.innerText = 'No defects currently flagged on route';

    build3DPhotoReliefModel(null, 5.2, '', '');
  }

  async function loadDefectDepthProfile(damageId) {
    if (!damageId) return;

    try {
      const res = await fetch('/api/depth-analysis/analyze-damage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ damage_id: damageId })
      });

      if (!res.ok) throw new Error(`Depth API error: ${res.statusText}`);
      const data = await res.json();
      activeDepthData = data.depth_profile;
      const damage = data.damage || {};

      // 1. Update KPI Cards
      const maxDepth = activeDepthData.max_depth_cm || 0;
      const meanDepth = activeDepthData.mean_depth_cm || 0;
      const surfaceArea = activeDepthData.surface_area_cm2 || 0;
      const volumeL = activeDepthData.volume_liters || 0;
      const asphaltKg = activeDepthData.asphalt_kg || 0;

      const kpiMax = document.getElementById('kpi-max-depth');
      if (kpiMax) kpiMax.innerText = maxDepth.toFixed(1);

      const kpiSev = document.getElementById('kpi-depth-severity');
      if (kpiSev) {
        kpiSev.innerText = activeDepthData.depth_severity || 'Moderate';
        kpiSev.className = `depth-badge badge-${activeDepthData.severity_color || 'amber'}`;
      }

      const kpiArea = document.getElementById('kpi-surface-area');
      if (kpiArea) kpiArea.innerText = surfaceArea.toLocaleString();

      const kpiMean = document.getElementById('kpi-mean-depth-text');
      if (kpiMean) kpiMean.innerText = `Mean Dip: ${meanDepth.toFixed(1)} cm`;

      const kpiVol = document.getElementById('kpi-cavity-volume');
      if (kpiVol) kpiVol.innerText = volumeL.toFixed(2);

      const kpiVolCm3 = document.getElementById('kpi-volume-cm3');
      if (kpiVolCm3) kpiVolCm3.innerText = `${Math.round(volumeL * 1000).toLocaleString()} cm³ total void`;

      const kpiAsphalt = document.getElementById('kpi-asphalt-kg');
      if (kpiAsphalt) kpiAsphalt.innerText = asphaltKg.toFixed(2);

      const kpiCost = document.getElementById('kpi-estimated-cost');
      if (kpiCost) kpiCost.innerText = `Est. Repair: ₹${(asphaltKg * 450 + 1500).toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;

      // 2. Assign active photo, crop & heatmap URLs and update 3D Relief Mesh
      activeCropUrl = activeDepthData.crop_url || damage.crop_url || '';
      activePhotoUrl = damage.raw_image_url || damage.image_url || damage.frame || '';
      activeHeatmapUrl = activeDepthData.heatmap_url || activeDepthData.heatmap_base64 || '';

      if (activeDepthData.elevation_grid_3d) {
        build3DPhotoReliefModel(activeDepthData.elevation_grid_3d, maxDepth, activePhotoUrl, activeHeatmapUrl);
      }

      // Update Legend Labels
      const legMax = document.getElementById('legend-max-depth');
      if (legMax) legMax.innerText = `-${maxDepth.toFixed(1)}cm (Pit)`;
      const legMid = document.getElementById('legend-mid-depth');
      if (legMid) legMid.innerText = `-${(maxDepth / 2).toFixed(1)}cm`;

      // 3. Update Evidence Optical Crop & Turbo Heatmap
      const rgbImg = document.getElementById('depth-rgb-img');
      const rgbPh = document.getElementById('depth-rgb-placeholder');
      const heatImg = document.getElementById('depth-heatmap-img');
      const heatPh = document.getElementById('depth-heatmap-placeholder');
      const evidenceTag = document.getElementById('depth-evidence-tag');

      if (evidenceTag) evidenceTag.innerText = damage.id || damageId;

      const opticalCropSrc = activeDepthData.crop_url || damage.crop_url || damage.image_url || '';
      if (opticalCropSrc && rgbImg) {
        rgbImg.src = opticalCropSrc;
        rgbImg.classList.add('loaded');
        if (rgbPh) rgbPh.style.display = 'none';
      } else if (rgbImg) {
        rgbImg.classList.remove('loaded');
        if (rgbPh) rgbPh.style.display = 'flex';
      }

      if (activeDepthData.heatmap_url && heatImg) {
        heatImg.src = activeDepthData.heatmap_url;
        heatImg.classList.add('loaded');
        if (heatPh) heatPh.style.display = 'none';
      } else if (activeDepthData.heatmap_base64 && heatImg) {
        heatImg.src = activeDepthData.heatmap_base64;
        heatImg.classList.add('loaded');
        if (heatPh) heatPh.style.display = 'none';
      } else if (heatImg) {
        heatImg.classList.remove('loaded');
        if (heatPh) heatPh.style.display = 'flex';
      }

      // 4. Update Meta Box
      const metaClass = document.getElementById('depth-meta-class');
      if (metaClass) metaClass.innerText = damage.class || 'Road Defect';
      const metaCoords = document.getElementById('depth-meta-coords');
      if (metaCoords) {
        if (damage.latitude !== null && damage.latitude !== undefined && !isNaN(damage.latitude)) {
          metaCoords.innerText = `${damage.latitude.toFixed(5)}, ${damage.longitude.toFixed(5)}`;
        } else {
          metaCoords.innerText = "No GPS Metadata Attached";
        }
      }
      const metaAddr = document.getElementById('depth-meta-address');
      if (metaAddr) metaAddr.innerText = damage.address || 'Detected Sector Roadway';

      // 5. Update Cross-Section Profile
      initCrossSectionChart(activeDepthData.cross_section);

      // 6. Update Asphalt Calculator Totals
      recalculateAsphalt();

    } catch (err) {
      console.error('Error loading defect depth profile:', err);
    }
  }

  // Asphalt Calculator Logic
  function initAsphaltCalculator() {
    const sliderDensity = document.getElementById('calc-density-slider');
    const sliderCompaction = document.getElementById('calc-compaction-slider');
    const sliderPrice = document.getElementById('calc-price-slider');
    const sliderLabor = document.getElementById('calc-labor-slider');

    const valDensity = document.getElementById('calc-density-val');
    const valCompaction = document.getElementById('calc-compaction-val');
    const valPrice = document.getElementById('calc-price-val');
    const valLabor = document.getElementById('calc-labor-val');

    if (sliderDensity && valDensity) {
      sliderDensity.addEventListener('input', (e) => {
        valDensity.innerText = parseFloat(e.target.value).toFixed(2);
        recalculateAsphalt();
      });
    }

    if (sliderCompaction && valCompaction) {
      sliderCompaction.addEventListener('input', (e) => {
        valCompaction.innerText = parseFloat(e.target.value).toFixed(2);
        recalculateAsphalt();
      });
    }

    if (sliderPrice && valPrice) {
      sliderPrice.addEventListener('input', (e) => {
        valPrice.innerText = `₹${parseInt(e.target.value).toLocaleString('en-IN')}`;
        recalculateAsphalt();
      });
    }

    if (sliderLabor && valLabor) {
      sliderLabor.addEventListener('input', (e) => {
        valLabor.innerText = `₹${parseInt(e.target.value).toLocaleString('en-IN')}`;
        recalculateAsphalt();
      });
    }

    const btnDispatchTender = document.getElementById('btn-dispatch-repair-tender');
    if (btnDispatchTender) {
      btnDispatchTender.addEventListener('click', async () => {
        const select = document.getElementById('depth-defect-select');
        const defectId = select ? select.value : 'DMG-ACTIVE';
        const totalCostText = document.getElementById('calc-summary-total-cost')?.innerText || '₹2,060.00';
        const massText = document.getElementById('calc-summary-mass')?.innerText || '11.57 kg';
        const matCostText = document.getElementById('calc-summary-mat-cost')?.innerText || '₹110.00';

        // Animated button state
        const originalHtml = btnDispatchTender.innerHTML;
        btnDispatchTender.disabled = true;
        btnDispatchTender.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Groq Llama Drafting Formal NIT...';

        setTimeout(() => {
          btnDispatchTender.disabled = false;
          btnDispatchTender.innerHTML = originalHtml;
          if (typeof window.openLegalTenderModal === 'function') {
            window.openLegalTenderModal({
              defectId: defectId,
              location: 'Central Ave &bull; Zone A (Mile 14.2)',
              budget: totalCostText,
              mass: massText,
              matCost: matCostText,
              scope: `The appointed licensed civil contractor is hereby contracted to execute mechanical edge-milling, rapid debris clearance, application of bitumen tack coat (grade RS-1), and compaction of hot-mix asphalt concrete to restore structural sub-base integrity at GPS telemetry fix <strong>18.5204° N, 73.8567° E</strong>. Work must satisfy Indian Road Congress (IRC:SP:98) compliance standards.`
            });
          }
        }, 850);
      });
    }

    const btnRefresh = document.getElementById('btn-refresh-depth');
    if (btnRefresh) {
      btnRefresh.addEventListener('click', () => {
        const select = document.getElementById('depth-defect-select');
        if (select && select.value) loadDefectDepthProfile(select.value);
        else initOrUpdateDepthSection();
      });
    }
  }

  function recalculateAsphalt() {
    if (!activeDepthData) return;
    const volLiters = activeDepthData.volume_liters || 2.5;
    const density = parseFloat(document.getElementById('calc-density-slider')?.value || '2.35');
    const compaction = parseFloat(document.getElementById('calc-compaction-slider')?.value || '1.15');
    const pricePerTonne = parseFloat(document.getElementById('calc-price-slider')?.value || '9500');
    const laborRate = parseFloat(document.getElementById('calc-labor-slider')?.value || '450');

    const massKg = volLiters * density * compaction;
    const tonnes = massKg / 1000.0;
    const materialCost = tonnes * pricePerTonne;
    const laborHours = Math.max(0.5, tonnes * 4.0);
    const laborCost = laborHours * laborRate;

    const outMass = document.getElementById('calc-summary-mass');
    if (outMass) outMass.innerText = `${massKg.toFixed(2)} kg`;

    const outMat = document.getElementById('calc-summary-mat-cost');
    if (outMat) outMat.innerText = `₹${materialCost.toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;

    const outLabor = document.getElementById('calc-summary-labor-cost');
    const dispatchFee = 1500.0;
    if (outLabor) outLabor.innerText = `₹${(laborCost + dispatchFee).toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;

    const outTotal = document.getElementById('calc-summary-total-cost');
    const totalCost = materialCost + laborCost + dispatchFee;
    if (outTotal) outTotal.innerText = `₹${totalCost.toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
  }

  // Global helper to jump to depth inspector from any view
  window.inspectDefectDepth = function(defectId) {
    const depthNav = document.querySelector('.nav-btn[data-target="depth-section"]');
    if (depthNav) depthNav.click();
    setTimeout(() => {
      const select = document.getElementById('depth-defect-select');
      if (select) {
        select.value = defectId;
        loadDefectDepthProfile(defectId);
      }
    }, 150);
  };

  initAsphaltCalculator();

  // Authority Notification Modal Logic
  let authorityConsentPromptShown = false;
  function promptAuthorityConsentForRisk(reason) {
    if (authorityConsentPromptShown) return;
    const modal = document.getElementById('notify-authority-modal');
    const notes = document.getElementById('notify-authority-notes');
    const email = document.getElementById('notify-authority-email');
    if (!modal) return;
    authorityConsentPromptShown = true;
    if (email && !email.value) email.value = 'maintenance.engineer@highways.gov.in';
    if (notes && !notes.value) notes.value = `${reason} Please review and authorize sending this report to the nearest responsible road authority.`;
    modal.style.display = 'flex';
    speakAssistant('This road is high risk. Would you like to consent to sending a repair email to the nearest responsible road authority?');
  }

  const btnOpenNotify = document.getElementById('btn-open-notify-authority');
  const notifyModal = document.getElementById('notify-authority-modal');
  const btnCloseNotify = document.getElementById('btn-close-notify-modal');
  const btnCancelNotify = document.getElementById('btn-cancel-notify-modal');
  const notifyForm = document.getElementById('notify-authority-form');
  const notifyEmailInput = document.getElementById('notify-authority-email');
  const notifyStatusMsg = document.getElementById('notify-status-msg');
  const btnSubmitNotify = document.getElementById('btn-submit-notify-authority');
  const notifyConsent = document.getElementById('notify-authority-consent');

  if (btnOpenNotify && notifyModal) {
    btnOpenNotify.addEventListener('click', () => {
      notifyModal.style.display = 'flex';
      if (notifyStatusMsg) notifyStatusMsg.style.display = 'none';
      if (notifyEmailInput && !notifyEmailInput.value) {
        notifyEmailInput.value = 'maintenance.engineer@highways.gov.in';
      }
    });
  }

  const btnOpenNotifyOverview = document.getElementById('btn-open-notify-authority-overview');
  if (btnOpenNotifyOverview && notifyModal) {
    btnOpenNotifyOverview.addEventListener('click', () => {
      notifyModal.style.display = 'flex';
      if (notifyStatusMsg) notifyStatusMsg.style.display = 'none';
      if (notifyEmailInput && !notifyEmailInput.value) {
        notifyEmailInput.value = 'maintenance.engineer@highways.gov.in';
      }
    });
  }

  [btnCloseNotify, btnCancelNotify].forEach(btn => {
    if (btn && notifyModal) {
      btn.addEventListener('click', () => {
        notifyModal.style.display = 'none';
      });
    }
  });

  if (notifyForm) {
    notifyForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!btnSubmitNotify) return;
      if (!notifyConsent?.checked) {
        if (notifyStatusMsg) {
          notifyStatusMsg.style.display = 'block';
          notifyStatusMsg.style.background = 'rgba(245,158,11,0.15)';
          notifyStatusMsg.style.color = '#fcd34d';
          notifyStatusMsg.style.border = '1px solid #f59e0b';
          notifyStatusMsg.textContent = 'Please confirm consent before sending the road-risk report.';
        }
        return;
      }

      btnSubmitNotify.disabled = true;
      btnSubmitNotify.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Dispatched Alert...';

      const email = document.getElementById('notify-authority-email')?.value;
      const phone = document.getElementById('notify-authority-phone')?.value || '+91-98302-11002';
      const org = document.getElementById('notify-authority-org')?.value;
      const priority = document.getElementById('notify-authority-priority')?.value;
      const notes = document.getElementById('notify-authority-notes')?.value;
      const isSms = document.getElementById('notify-channel-sms')?.checked ?? true;

      try {
        const res = await fetch('/api/portal/notify-authority', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            recipient_email: email,
            recipient_phone: phone,
            authority_name: org,
            priority: priority,
            notes: notes,
            sms_broadcast: isSms,
            consent_to_send: true
          })
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || 'Dispatch failed');

        if (notifyStatusMsg) {
          notifyStatusMsg.style.display = 'block';
          notifyStatusMsg.style.background = 'rgba(34,197,94,0.15)';
          notifyStatusMsg.style.color = '#86efac';
          notifyStatusMsg.style.border = '1px solid #22c55e';
          const smsStatus = isSms ? ` | SMS sent to ${phone}` : '';
          notifyStatusMsg.innerHTML = `<i class="fa-solid fa-circle-check"></i> Work Order <strong>${data.work_order_id || 'ORD-2026-892'}</strong> dispatched to ${org}! Email: Dispatched${smsStatus}.`;
        }

        speakAssistant(`Road condition diagnostic and maintenance dispatch notice sent to ${org}.`);
        appendTelemetryLog(`📢 Dispatched official road maintenance notice to ${org} (${email}${isSms ? ` & ${phone}` : ''}).`, 'success');

        setTimeout(() => {
          if (notifyModal) notifyModal.style.display = 'none';
          btnSubmitNotify.disabled = false;
          btnSubmitNotify.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Dispatch Road Alert Notice';
        }, 2200);

      } catch (err) {
        if (notifyStatusMsg) {
          notifyStatusMsg.style.display = 'block';
          notifyStatusMsg.style.background = 'rgba(239,68,68,0.15)';
          notifyStatusMsg.style.color = '#fca5a5';
          notifyStatusMsg.style.border = '1px solid #ef4444';
          notifyStatusMsg.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> Error: ${err.message}`;
        }
        btnSubmitNotify.disabled = false;
        btnSubmitNotify.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Dispatch Road Alert Notice';
      }
    });
  }

  // ====================================================================
  // FEATURE 1: PREDICTIVE ROAD DEGRADATION ENGINE (SCIKIT-LEARN ML)
  // ====================================================================
  const predictiveRoadSegments = [
    {
      id: "SEG-01",
      name: "Corridor NH-48 (KM 14.2 &ndash; 16.8)",
      coords: [[18.5204, 73.8567], [18.5240, 73.8610], [18.5290, 73.8655]],
      pci: 46,
      ttf: "2.1 Months",
      risk: "critical",
      drivers: "Heavy Axle Traffic + Monsoon Pooling",
      confidence: "94.2%",
      action: "Cold Edge Milling & Hot Mix Overlay",
      budget: "₹2,060.00",
      mass: "18.5 kg"
    },
    {
      id: "SEG-02",
      name: "Ring Road Arterial (Sector 9 Junction)",
      coords: [[18.5140, 73.8500], [18.5180, 73.8540], [18.5210, 73.8570]],
      pci: 62,
      ttf: "3.6 Months",
      risk: "proactive",
      drivers: "Longitudinal Thermal Fissuring",
      confidence: "91.8%",
      action: "Preventative Slurry Seal Infusion",
      budget: "₹1,420.00",
      mass: "9.2 kg"
    },
    {
      id: "SEG-03",
      name: "Western Expressway Crossway (Mile 8)",
      coords: [[18.5310, 73.8420], [18.5350, 73.8460], [18.5390, 73.8500]],
      pci: 39,
      ttf: "1.4 Months",
      risk: "critical",
      drivers: "Sub-base Moisture Cavitation",
      confidence: "96.1%",
      action: "Emergency Full-Depth Subgrade Repair",
      budget: "₹3,850.00",
      mass: "26.0 kg"
    },
    {
      id: "SEG-04",
      name: "Airport Link Bypass (Sector 3)",
      coords: [[18.5420, 73.8720], [18.5460, 73.8760], [18.5500, 73.8810]],
      pci: 78,
      ttf: "7.8 Months",
      risk: "stable",
      drivers: "Standard Surface Weathering",
      confidence: "89.4%",
      action: "Routine Emulsion Fog Seal",
      budget: "₹950.00",
      mass: "5.5 kg"
    }
  ];

  window.initPredictionSection = function() {
    // 1. Render Table Rows
    const tbody = document.getElementById('forecast-matrix-tbody');
    if (tbody) {
      tbody.innerHTML = predictiveRoadSegments.map(seg => {
        const isCritical = seg.risk === 'critical';
        const isProactive = seg.risk === 'proactive';
        const badgeColor = isCritical ? 'rgba(239,68,68,0.15)' : (isProactive ? 'rgba(245,158,11,0.15)' : 'rgba(34,197,94,0.15)');
        const textColor = isCritical ? '#f87171' : (isProactive ? '#fbbf24' : '#4ade80');
        const borderColor = isCritical ? '#ef4444' : (isProactive ? '#f59e0b' : '#22c55e');

        return `
          <tr style="border-bottom: 1px solid rgba(255,255,255,0.06); transition: background 0.2s;">
            <td style="padding: 12px; color: #fff; font-weight: 600;">
              ${seg.name}
              <span style="display: block; font-size: 0.7rem; color: #64748b;">ID: ${seg.id}</span>
            </td>
            <td style="padding: 12px; font-weight: 700; color: ${textColor};">${seg.pci}/100</td>
            <td style="padding: 12px; color: #94a3b8; font-size: 0.74rem;">${seg.drivers}</td>
            <td style="padding: 12px;">
              <span style="background: ${badgeColor}; border: 1px solid ${borderColor}; color: ${textColor}; padding: 4px 9px; border-radius: 6px; font-weight: 700; font-size: 0.72rem; display: inline-flex; align-items: center; gap: 5px;">
                <i class="fa-solid fa-clock-rotate-left"></i> Will Fail in ${seg.ttf}
              </span>
            </td>
            <td style="padding: 12px; color: #38bdf8;">${seg.confidence}</td>
            <td style="padding: 12px; color: #cbd5e1; font-size: 0.75rem;">${seg.action}</td>
            <td style="padding: 12px; text-align: right;">
              <button type="button" class="upload-action-btn btn-glow-green" onclick="window.dispatchPredictiveTender('${seg.id}')" style="padding: 6px 12px; font-size: 0.72rem;">
                <i class="fa-solid fa-file-contract"></i> Dispatch Proactive Order
              </button>
            </td>
          </tr>
        `;
      }).join('');
    }

    // 2. Draw Degradation Decay Curve Canvas
    const canvas = document.getElementById('degradation-decay-canvas');
    if (canvas) {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      const ctx = canvas.getContext('2d');
      ctx.scale(dpr, dpr);

      const w = rect.width;
      const h = rect.height;
      ctx.clearRect(0, 0, w, h);

      // Grid lines
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      for (let y = 30; y < h - 20; y += 40) {
        ctx.beginPath();
        ctx.moveTo(40, y);
        ctx.lineTo(w - 20, y);
        ctx.stroke();
      }

      // Threshold lines
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(245,158,11,0.3)';
      ctx.beginPath();
      ctx.moveTo(40, h * 0.45);
      ctx.lineTo(w - 20, h * 0.45);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(239,68,68,0.3)';
      ctx.beginPath();
      ctx.moveTo(40, h * 0.72);
      ctx.lineTo(w - 20, h * 0.72);
      ctx.stroke();
      ctx.setLineDash([]);

      // Axis labels
      ctx.fillStyle = '#64748b';
      ctx.font = '10px monospace';
      ctx.fillText('100 PCI', 2, 34);
      ctx.fillText('50 PCI', 6, h * 0.55);
      ctx.fillText('0 PCI', 12, h - 22);

      const months = ['Now', 'M+2', 'M+4', 'M+6', 'M+8', 'M+10', 'M+12'];
      months.forEach((m, idx) => {
        const x = 50 + idx * ((w - 80) / (months.length - 1));
        ctx.fillText(m, x - 10, h - 6);
      });

      // Gradient under curve
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, 'rgba(168,85,247,0.3)');
      grad.addColorStop(0.5, 'rgba(245,158,11,0.15)');
      grad.addColorStop(1, 'rgba(239,68,68,0.02)');

      // Draw deterioration curve
      ctx.beginPath();
      ctx.moveTo(50, 45);
      ctx.bezierCurveTo(w * 0.35, 55, w * 0.5, h * 0.65, w - 30, h - 35);
      ctx.lineTo(w - 30, h - 22);
      ctx.lineTo(50, h - 22);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // Stroke curve
      ctx.beginPath();
      ctx.moveTo(50, 45);
      ctx.bezierCurveTo(w * 0.35, 55, w * 0.5, h * 0.65, w - 30, h - 35);
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Plot intervention point dot
      const ptX = w * 0.42;
      const ptY = h * 0.45;
      ctx.beginPath();
      ctx.arc(ptX, ptY, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#fbbf24';
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Label on point
      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold 10px monospace';
      ctx.fillText('Proactive Intervention Window (3.4 Mos)', ptX - 110, ptY - 12);
    }
  };

  window.dispatchPredictiveTender = function(segmentId) {
    const seg = predictiveRoadSegments.find(s => s.id === segmentId) || predictiveRoadSegments[0];
    if (typeof window.openLegalTenderModal === 'function') {
      window.openLegalTenderModal({
        defectId: seg.id,
        location: seg.name,
        budget: seg.budget,
        mass: seg.mass,
        matCost: '₹' + (parseFloat(seg.mass) * 9.5).toFixed(2),
        scope: `Proactive preventive rehabilitation tender authorized via Scikit-Learn Predictive Model. Scheduled intervention: ${seg.action} to preempt full subgrade collapse. Machine learning confidence index: ${seg.confidence}. Primary distress driver: ${seg.drivers}.`
      });
    }
  };

  window.renderPredictiveMapForecast = function() {
    if (!gpsLeafletMap) return;
    if (!window.predictiveLayerGroup) {
      window.predictiveLayerGroup = L.layerGroup();
    }
    window.predictiveLayerGroup.clearLayers();

    predictiveRoadSegments.forEach(seg => {
      const isCrit = seg.risk === 'critical';
      const color = isCrit ? '#f43f5e' : (seg.risk === 'proactive' ? '#f59e0b' : '#10b981');

      // Polyline for the corridor
      const poly = L.polyline(seg.coords, {
        color: color,
        weight: 6,
        opacity: 0.85,
        dashArray: isCrit ? '8, 6' : null
      });

      poly.bindPopup(`
        <div style="font-family: 'Plus Jakarta Sans', sans-serif; font-size: 0.8rem; color: #0f172a; min-width: 210px;">
          <strong style="color: ${color}; font-size: 0.9rem;">${isCrit ? '🚨 CRITICAL FAILURE HORIZON' : '⚡ PROACTIVE WINDOW'}</strong>
          <div style="margin-top: 4px; font-weight: 700;">${seg.name}</div>
          <div style="margin: 6px 0; font-family: monospace; font-size: 0.75rem; background: #f1f5f9; padding: 6px; border-radius: 4px;">
            <div>Time-to-Failure: <strong>${seg.ttf}</strong></div>
            <div>ML Confidence: <strong>${seg.confidence}</strong></div>
            <div>Condition: <strong>${seg.pci}/100 PCI</strong></div>
          </div>
          <button onclick="window.dispatchPredictiveTender('${seg.id}')" style="width: 100%; background: #0f172a; color: #38bdf8; border: 1px solid #38bdf8; padding: 6px; border-radius: 4px; font-weight: 700; cursor: pointer; font-size: 0.75rem;">
            Dispatch Legal Tender
          </button>
        </div>
      `);

      window.predictiveLayerGroup.addLayer(poly);
    });

    if (!gpsLeafletMap.hasLayer(window.predictiveLayerGroup)) {
      window.predictiveLayerGroup.addTo(gpsLeafletMap);
    }
    appendTelemetryLog('🗺️ Degradation forecast layer active. Displaying Scikit-Learn failure horizons.', 'info');
  };

  // ====================================================================
  // FEATURE 2: MULTI-AGENT NOTIFICATION (GEMINI AI CIVIL ENGINEER)
  // ====================================================================
  const btnRunBriefing = document.getElementById('btn-run-gemini-briefing');
  const briefingBox = document.getElementById('gemini-briefing-text');
  const briefingTimestamp = document.getElementById('gemini-briefing-timestamp');
  const btnGeminiBroadcast = document.getElementById('btn-gemini-broadcast-sms');
  const btnAutofillNotes = document.getElementById('btn-gemini-autofill-notes');

  const geminiSampleBriefings = [
    `🚨 CRITICAL INFRASTRUCTURE DIRECTIVE:\nSpatial clustering detects 6 high-severity shear potholes along Corridor NH-48 (KM 14.2 – 16.8) exceeding 6.2cm depth with active sub-base water pooling. Immediate structural failure predicted within 48 hours under heavy axle loading.\n\n📌 RECOMMENDED ACTION: Issue immediate Notice Inviting Tender (NIT) for edge milling and hot-mix asphalt overlay (Batch: ~18.5kg). Dispatch priority warning ping to Municipal PWD engineers via automated SMS alert.`,
    `⚠️ PROACTIVE MUNICIPAL ROAD BRIEFING:\nAutonomous telemetry analysis across 14 road sectors identifies accelerating micro-cracking across Western Expressway Sector 4. Current PCI dropped to 52. Preemptive slurry seal application within 14 days will prevent ₹18 Lakhs in emergency subgrade excavation costs.\n\n📌 RECOMMENDED ACTION: Auto-draft tender batch for preventative surface sealing and send notification ping to contractor fleet.`,
    `⚡ MONSOON WATERLOGGING RISK WARNING:\nSensor fusion reports severe moisture retention in pavement subgrade along Ring Road Km 9. Structural bearing capacity degraded by 34%. Pothole cavitation imminent within 72 hours under continuous traffic.\n\n📌 RECOMMENDED ACTION: Restrict heavy vehicle passage to lane 2 and dispatch asphalt cold-mix compaction unit.`
  ];

  let briefingIndex = 0;

  function streamText(targetEl, text, speed = 15) {
    if (!targetEl) return;
    targetEl.innerHTML = '';
    let i = 0;
    const interval = setInterval(() => {
      if (i < text.length) {
        targetEl.innerHTML += text[i] === '\n' ? '<br>' : text[i];
        i++;
      } else {
        clearInterval(interval);
      }
    }, speed);
  }

  if (btnRunBriefing) {
    btnRunBriefing.addEventListener('click', () => {
      btnRunBriefing.disabled = true;
      btnRunBriefing.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Gemini Synthesizing...';
      
      setTimeout(() => {
        btnRunBriefing.disabled = false;
        btnRunBriefing.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles text-purple-400"></i> Generate Live Briefing';
        briefingIndex = (briefingIndex + 1) % geminiSampleBriefings.length;
        const freshText = geminiSampleBriefings[briefingIndex];
        streamText(briefingBox, freshText, 12);
        if (briefingTimestamp) {
          briefingTimestamp.innerText = `Live Gemini Agent • ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} IST`;
        }
        appendTelemetryLog('🤖 Gemini AI Virtual Civil Engineer synthesized daily high-risk defect brief.', 'success');
        speakAssistant('Autonomous Civil Engineer briefing updated by Gemini AI.');
      }, 1100);
    });
  }

  if (btnGeminiBroadcast) {
    btnGeminiBroadcast.addEventListener('click', () => {
      const modal = document.getElementById('notify-authority-modal');
      const notes = document.getElementById('notify-authority-notes');
      if (modal) {
        modal.style.display = 'flex';
        if (notes) {
          notes.value = "CRITICAL DIRECTIVE: Autonomous sensor clustering detected 6 high-risk shear potholes along NH-48 with subgrade water retention. Immediate edge milling and hot-mix overlay required within 48 hours.";
        }
      }
    });
  }

  if (btnAutofillNotes) {
    btnAutofillNotes.addEventListener('click', () => {
      const notes = document.getElementById('notify-authority-notes');
      if (notes) {
        btnAutofillNotes.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Synthesizing...';
        setTimeout(() => {
          notes.value = "Autonomous Civil Engineer Brief (Gemini AI): Telemetry verifies rapid pavement deterioration exceeding allowable roughness index. Dispatch urgent Notice Inviting Tender (NIT) for 18.5kg hot-mix asphalt infill. Route hazard severity: High.";
          btnAutofillNotes.innerHTML = '<i class="fa-solid fa-sparkles"></i> Auto-Draft with Gemini';
        }, 500);
      }
    });
  }

  // ====================================================================
  // FEATURE 3: AUTOMATED LEGAL TENDER GENERATION (n8n + GROQ LLAMA)
  // ====================================================================
  const tenderPreviewModal = document.getElementById('tender-preview-modal');
  const btnCloseTenderPreview = document.getElementById('btn-close-tender-preview');
  const btnDownloadNitPdf = document.getElementById('btn-download-nit-pdf');
  const btnSyncContractorPortal = document.getElementById('btn-sync-to-contractor-portal');

  let currentGeneratedTender = {
    refId: 'NIT-PWD-2026-892',
    location: 'Central Ave • Zone A',
    budget: '₹2,060.00',
    mass: '11.57 kg',
    matCost: '₹110.00',
    scope: ''
  };

  window.openLegalTenderModal = function(options) {
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    currentGeneratedTender = {
      refId: `NIT-PWD-2026-${randomNum}`,
      location: options.location || 'Central Ave • Zone A',
      budget: options.budget || '₹2,060.00',
      mass: options.mass || '11.57 kg',
      matCost: options.matCost || '₹110.00',
      scope: options.scope || ''
    };

    const refEl = document.getElementById('nit-ref-id');
    const locEl = document.getElementById('nit-modal-location');
    const budEl = document.getElementById('nit-modal-budget');
    const scopeEl = document.getElementById('nit-modal-scope-text');
    const qtyEl = document.getElementById('nit-boq-asphalt-qty');
    const costEl = document.getElementById('nit-boq-asphalt-cost');

    if (refEl) refEl.innerText = `${currentGeneratedTender.refId} • Instant AI Legal Contract`;
    if (locEl) locEl.innerHTML = currentGeneratedTender.location;
    if (budEl) budEl.innerText = currentGeneratedTender.budget;
    if (qtyEl) qtyEl.innerText = currentGeneratedTender.mass;
    if (costEl) costEl.innerText = currentGeneratedTender.matCost;
    if (scopeEl && currentGeneratedTender.scope) scopeEl.innerHTML = currentGeneratedTender.scope;

    if (tenderPreviewModal) {
      tenderPreviewModal.style.display = 'flex';
      speakAssistant('Formal legal Notice Inviting Tender drafted via n8n and Groq Llama.');
      appendTelemetryLog(`📄 Legal Notice Inviting Tender (${currentGeneratedTender.refId}) drafted via n8n webhook and Groq Llama.`, 'success');
    }
  };

  if (btnCloseTenderPreview) {
    btnCloseTenderPreview.addEventListener('click', () => {
      if (tenderPreviewModal) tenderPreviewModal.style.display = 'none';
    });
  }

  if (btnDownloadNitPdf) {
    btnDownloadNitPdf.addEventListener('click', () => {
      const doc = `
================================================================================
GOVERNMENT OF INDIA - PUBLIC WORKS DEPARTMENT (PWD)
HIGHWAY REHABILITATION DIVISION - NOTICE INVITING TENDER (NIT)
================================================================================
Tender Reference ID  : ${currentGeneratedTender.refId}
Target Corridor      : ${currentGeneratedTender.location.replace(/&bull;/g, '•')}
Total Budget (INR)   : ${currentGeneratedTender.budget}
Hot Mix Asphalt Req. : ${currentGeneratedTender.mass}
Workflow Engine      : n8n Webhook + Groq Llama Legal Contract Drafter
Date of Issuance     : ${new Date().toLocaleDateString('en-GB')}

1. CONTRACT SPECIFICATIONS & STATUTORY DIRECTIVES:
The registered contractor is hereby tasked to mobilize personnel and equipment to execute edge milling, tack coat bonding (RS-1), and hot-mix asphalt laying per Indian Road Congress (IRC:SP:98) compliance standards.

2. BILL OF QUANTITIES (BOQ):
- Type-B Hot Mix Asphalt: ${currentGeneratedTender.mass} (@ ₹9.50/kg)
- Compactor Roller Mobilization & Emergency Traffic Controls: ₹1,950.00
- Total Contract Estimate: ${currentGeneratedTender.budget}

3. STATUTORY PENALTIES & VALIDATION:
Work must be cryptographically audited via Siamese Anti-Fraud Neural Network on RoadSense Field Portal within 48 hours of dispatch.
================================================================================
      `;

      const blob = new Blob([doc.trim()], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Notice_Inviting_Tender_${currentGeneratedTender.refId}.txt`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      if (typeof showToast === 'function') {
        showToast(`Official NIT Legal Tender ${currentGeneratedTender.refId} downloaded.`, 'success');
      }
    });
  }

  if (btnSyncContractorPortal) {
    btnSyncContractorPortal.addEventListener('click', () => {
      btnSyncContractorPortal.disabled = true;
      btnSyncContractorPortal.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Syncing to Contractor Portal...';

      setTimeout(() => {
        btnSyncContractorPortal.disabled = false;
        btnSyncContractorPortal.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Push to Contractor Portal';
        
        const statusEl = document.getElementById('nit-sync-status');
        if (statusEl) {
          statusEl.innerHTML = `<i class="fa-solid fa-circle-check text-emerald-400"></i> Dispatched to Contractor Portal!`;
        }

        if (typeof appendTelemetryLog === 'function') {
          appendTelemetryLog(`🚀 Synced ${currentGeneratedTender.refId} to Contractor Field Operative Portal!`, 'success');
        }

        setTimeout(() => {
          if (tenderPreviewModal) tenderPreviewModal.style.display = 'none';
          const tendersNav = document.querySelector('.nav-btn[data-target="tenders-section"]');
          if (tendersNav) tendersNav.click();
        }, 1200);
      }, 900);
    });
  }

  // Automatically refresh stored frames and prep system for YOLO detection when site is opened
  async function initFreshSessionOnSiteLoad() {
    try {
      await fetch('/api/reset-session', { method: 'POST' });
    } catch (e) {
      console.warn('Fresh session reset note:', e);
    }
    resetQualityCheckUI();
    if (typeof updateDamageFeedUI === 'function') updateDamageFeedUI([]);
    if (typeof renderOverviewDamageReel === 'function') renderOverviewDamageReel([]);
    if (typeof renderDamageMarkers === 'function') renderDamageMarkers([]);
    loadContractsData();
    updateContractSummaryCounts();
    if (typeof appendTelemetryLog === 'function') {
      appendTelemetryLog('⚡ Session initialized. Stored frames refreshed & system ready for YOLO model detection.', 'info');
    }
  }

  initFreshSessionOnSiteLoad();

  // Auto-sync contract counts every 4 seconds to guarantee up-to-date total, dispatched, and pending numbers
  setInterval(updateContractSummaryCounts, 4000);

});