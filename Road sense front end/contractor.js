// contractor.js — Field Operative Command Center Logic

// Global helper functions exposed immediately
window.openScanner = function(orderId) {
  const label = document.getElementById('modal-order-label');
  if (label) label.innerText = orderId || 'ORD-2026-892';

  const modal = document.getElementById('scanner-modal');
  const modalBody = document.getElementById('scanner-modal-body');
  if (modal && modalBody) {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    requestAnimationFrame(() => {
      modal.classList.remove('opacity-0');
      modalBody.classList.remove('translate-y-full');
    });
  }
};

window.closeScanner = function() {
  const modal = document.getElementById('scanner-modal');
  const modalBody = document.getElementById('scanner-modal-body');
  if (modal && modalBody) {
    modal.classList.add('opacity-0');
    modalBody.classList.add('translate-y-full');
    setTimeout(() => {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
      const previewImg = document.getElementById('preview-img');
      const fileInput = document.getElementById('camera-input');
      const submitBtn = document.getElementById('btn-submit-audit');
      const geoData = document.getElementById('geo-data');
      const timeData = document.getElementById('time-data');
      const hashData = document.getElementById('hash-data');

      if (previewImg) previewImg.classList.add('hidden');
      if (fileInput) fileInput.value = '';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.className = "w-full bg-slate-800 text-slate-500 font-bold py-4 rounded-xl transition-all disabled:opacity-50 text-sm";
        submitBtn.innerText = "Run Model 5 Siamese Neural Verification";
      }
      if (geoData) geoData.innerText = "Awaiting Capture...";
      if (timeData) timeData.innerText = "--";
      if (hashData) hashData.innerText = "Awaiting Signature...";
    }, 300);
  }
};

window.simulateCaptureDemo = function() {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 400;
  const c = canvas.getContext('2d');
  c.fillStyle = '#0f172a';
  c.fillRect(0, 0, 640, 400);

  // Tarmac grain
  for (let i = 0; i < 4000; i++) {
    c.fillStyle = Math.random() > 0.5 ? '#1e293b' : '#334155';
    c.fillRect(Math.random() * 640, Math.random() * 400, 2, 2);
  }
  // Seam perimeter
  c.strokeStyle = '#06b6d4';
  c.lineWidth = 3;
  c.beginPath();
  c.arc(320, 200, 110, 0, Math.PI * 2);
  c.stroke();
  // Compacted asphalt fill
  c.fillStyle = 'rgba(2, 6, 23, 0.9)';
  c.beginPath();
  c.arc(320, 200, 108, 0, Math.PI * 2);
  c.fill();
  // Stamp text
  c.fillStyle = '#34d399';
  c.font = 'bold 15px monospace';
  c.fillText('COMPACTED & SEALED - TR-04', 190, 205);

  const imgSrc = canvas.toDataURL();
  const previewImg = document.getElementById('preview-img');
  if (previewImg) {
    previewImg.src = imgSrc;
    previewImg.classList.remove('hidden');
  }

  const timeData = document.getElementById('time-data');
  const geoData = document.getElementById('geo-data');
  const hashData = document.getElementById('hash-data');
  const submitBtn = document.getElementById('btn-submit-audit');

  if (timeData) timeData.innerText = new Date().toISOString();
  if (geoData) geoData.innerText = "22.57602° N, 88.36704° E";
  if (hashData) hashData.innerText = "SHA-256: 0x8f4c9a" + Math.random().toString(16).substring(2, 8);

  if (submitBtn) {
    submitBtn.disabled = false;
    submitBtn.className = "w-full bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-black py-4 rounded-xl shadow-[0_0_25px_rgba(52,211,153,0.4)] hover:scale-[1.02] transition-all text-sm cursor-pointer";
    submitBtn.innerHTML = '<i class="fa-solid fa-microchip mr-2"></i> Verify Surface Depth & Micro-Texture';
  }

  window.showCyberToast('Loaded sample post-compaction repair image for verification.');
};

window.requestMaterialRefill = function() {
  window.showCyberToast('Resupply Tanker #T-02 Dispatched from Central Plant #2 (ETA: 22 mins).');
};

window.navToMap = function() {
  const mapNav = document.querySelector('.nav-btn[data-target="map-section"]');
  if (mapNav) mapNav.click();
};

window.showCyberToast = function(message) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = 'cyber-toast';
  toast.innerHTML = `
    <i class="fa-solid fa-circle-check text-emerald-400 text-base"></i>
    <span>${message}</span>
  `;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
};

document.addEventListener('DOMContentLoaded', () => {

  // Strict Dark Theme
  document.body.classList.add('dark-theme');
  document.body.classList.remove('light-theme');

  // Contractor Session Guard
  const contractorUser = { name: 'Alex Vance', email: 'contractor@roadsense.gov', role: 'contractor' };
  const saved = localStorage.getItem('roadsense_user') || sessionStorage.getItem('roadsense_user');
  if (!saved) {
    localStorage.setItem('roadsense_user', JSON.stringify(contractorUser));
    sessionStorage.setItem('roadsense_user', JSON.stringify(contractorUser));
  }

  // Logout Handler
  window.handleContractorLogout = function() {
    try {
      localStorage.removeItem('roadsense_user');
      sessionStorage.removeItem('roadsense_user');
    } catch (e) {}
    window.location.href = 'landing.html';
  };

  const contractorLogoutBtn = document.getElementById('contractor-logout-btn');
  if (contractorLogoutBtn) {
    contractorLogoutBtn.addEventListener('click', (e) => {
      e.preventDefault();
      window.handleContractorLogout();
    });
  }

  // Tab Navigation
  const navBtns = document.querySelectorAll('.nav-btn');
  const sections = document.querySelectorAll('.content-section');
  const pageTitle = document.getElementById('page-title');

  function triggerReflow(element) {
    void element.offsetWidth;
  }

  navBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-target');
      if (!target) return;

      navBtns.forEach(b => b.classList.remove('active'));
      document.querySelectorAll(`.nav-btn[data-target="${target}"]`).forEach(b => b.classList.add('active'));

      sections.forEach(s => {
        s.classList.remove('active');
        s.querySelectorAll('.stagger-1, .stagger-2, .stagger-3, .stagger-4').forEach(el => {
          el.style.animation = 'none';
          triggerReflow(el);
          el.style.animation = '';
        });
      });

      const activeSection = document.getElementById(target);
      if (activeSection) activeSection.classList.add('active');

      if (pageTitle) {
        if (target === 'summary-section') pageTitle.innerText = 'Summary Overview';
        else if (target === 'jobs-section') pageTitle.innerText = 'Field Work Orders';
        else if (target === 'map-section') pageTitle.innerText = 'Field Radar Navigation';
        else if (target === 'inventory-section') pageTitle.innerText = 'Material & Stock Logistics';
      }

      if (target === 'map-section' && window.fieldMap) {
        setTimeout(() => window.fieldMap.invalidateSize(), 150);
      }

      runNumberCounters();
    });
  });

  // Number Counter Animation
  function runNumberCounters() {
    document.querySelectorAll('.count-up').forEach(el => {
      const target = parseFloat(el.getAttribute('data-target'));
      if (isNaN(target)) return;
      const isFloat = target % 1 !== 0;
      let current = 0;
      const steps = 30;
      const increment = target / steps;

      const update = () => {
        current += increment;
        if (current < target) {
          el.innerText = isFloat ? current.toFixed(1) : Math.floor(current);
          requestAnimationFrame(update);
        } else {
          el.innerText = isFloat ? target.toFixed(1) : target;
        }
      };
      update();
    });
  }
  runNumberCounters();

  // Work Orders Category Filtering
  const filterBtns = document.querySelectorAll('.job-filter-btn');
  const jobCards = document.querySelectorAll('.work-order-card');

  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      const filter = btn.getAttribute('data-filter');
      jobCards.forEach(card => {
        const category = card.getAttribute('data-category');
        if (filter === 'all' || category === filter) {
          card.style.display = 'block';
          card.style.animation = 'slideUpFade 0.35s ease forwards';
        } else {
          card.style.display = 'none';
        }
      });
    });
  });

  // Weekly Output Chart
  const ctx = document.getElementById('outputChart');
  if (ctx && typeof Chart !== 'undefined') {
    const chartCtx = ctx.getContext('2d');
    const gradient = chartCtx.createLinearGradient(0, 0, 0, 240);
    gradient.addColorStop(0, 'rgba(6, 182, 212, 0.9)');
    gradient.addColorStop(1, 'rgba(16, 185, 129, 0.4)');

    const hoverGradient = chartCtx.createLinearGradient(0, 0, 0, 240);
    hoverGradient.addColorStop(0, 'rgba(245, 158, 11, 0.95)');
    hoverGradient.addColorStop(1, 'rgba(245, 158, 11, 0.5)');

    new Chart(ctx, {
      type: 'bar',
      data: {
        labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat (Live)'],
        datasets: [{
          label: 'Defects Patched',
          data: [12, 19, 14, 17, 11, 4],
          backgroundColor: gradient,
          hoverBackgroundColor: hoverGradient,
          borderRadius: 8,
          borderSkipped: false,
          barThickness: 28
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: 'rgba(15, 23, 42, 0.95)',
            titleFont: { family: 'Plus Jakarta Sans', size: 12, weight: 'bold' },
            bodyFont: { family: 'IBM Plex Mono', size: 12 },
            borderColor: 'rgba(245, 158, 11, 0.4)',
            borderWidth: 1,
            padding: 10,
            cornerRadius: 10,
            displayColors: false,
            callbacks: {
              label: (context) => ` ${context.parsed.y} Defects Repaired`
            }
          }
        },
        scales: {
          y: {
            grid: { color: 'rgba(255, 255, 255, 0.05)' },
            ticks: { color: '#64748b', font: { family: 'IBM Plex Mono', size: 11 } }
          },
          x: {
            grid: { display: false },
            ticks: { color: '#94a3b8', font: { family: 'Plus Jakarta Sans', size: 12, weight: '600' } }
          }
        }
      }
    });
  }

  // Field Radar Map (Leaflet)
  const mapElement = document.getElementById('field-map');
  if (mapElement && typeof L !== 'undefined') {
    const truckCoord = [22.5726, 88.3639];
    const urgentCoord = [22.5760, 88.3670];
    const standardCoord = [22.5690, 88.3590];

    window.fieldMap = L.map('field-map', {
      zoomControl: false,
      attributionControl: false
    }).setView(truckCoord, 15);

    // Standard OpenStreetMap Tiles (Zero watermark, 100% free)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19
    }).addTo(window.fieldMap);

    // Truck 04 Icon
    const truckIcon = L.divIcon({
      className: 'custom-leaflet-icon',
      html: `
        <div class="relative flex items-center justify-center">
          <span class="animate-ping absolute w-10 h-10 rounded-full bg-cyan-400 opacity-60"></span>
          <div class="w-9 h-9 rounded-xl bg-slate-900 border-2 border-cyan-400 flex items-center justify-center text-cyan-400 shadow-[0_0_20px_#22d3ee]">
            <i class="fa-solid fa-truck-moving text-sm"></i>
          </div>
        </div>
      `,
      iconSize: [36, 36],
      iconAnchor: [18, 18]
    });

    // Urgent Pothole Icon
    const urgentIcon = L.divIcon({
      className: 'custom-leaflet-icon',
      html: `
        <div class="relative flex items-center justify-center">
          <span class="animate-ping absolute w-10 h-10 rounded-full bg-amber-400 opacity-60"></span>
          <div class="w-9 h-9 rounded-full bg-amber-500 border-2 border-slate-950 flex items-center justify-center text-slate-950 shadow-[0_0_20px_#f59e0b]">
            <i class="fa-solid fa-triangle-exclamation text-xs"></i>
          </div>
        </div>
      `,
      iconSize: [36, 36],
      iconAnchor: [18, 18]
    });

    // Standard Repair Icon
    const standardIcon = L.divIcon({
      className: 'custom-leaflet-icon',
      html: `
        <div class="w-8 h-8 rounded-full bg-cyan-500 border-2 border-slate-950 flex items-center justify-center text-slate-950 shadow-[0_0_15px_#06b6d4]">
          <i class="fa-solid fa-wrench text-xs"></i>
        </div>
      `,
      iconSize: [32, 32],
      iconAnchor: [16, 16]
    });

    L.marker(truckCoord, { icon: truckIcon })
      .addTo(window.fieldMap)
      .bindPopup(`
        <div class="p-2 font-sans">
          <div class="flex items-center gap-1.5 text-xs font-mono text-cyan-400 font-bold mb-1">
            <span class="w-2 h-2 rounded-full bg-cyan-400 animate-pulse"></span> UNIT TR-04 (CURRENT)
          </div>
          <p class="text-sm font-bold text-white">Volvo FMX Field Crew</p>
          <p class="text-xs text-slate-300 font-mono mt-0.5">Speed: 24 km/h &bull; Heading East</p>
        </div>
      `);

    L.marker(urgentCoord, { icon: urgentIcon })
      .addTo(window.fieldMap)
      .bindPopup(`
        <div class="p-2 font-sans">
          <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold border border-rose-500/40">URGENT</span>
          <p class="text-sm font-bold text-white mt-1.5">Central Ave, Zone A</p>
          <p class="text-xs text-slate-300 font-mono mt-0.5">Order: ORD-2026-892 &bull; 6.2cm Depth</p>
          <button onclick="openScanner('ORD-2026-892')" class="mt-2.5 w-full py-1.5 bg-emerald-500 text-slate-950 font-bold text-xs rounded-lg">Execute Audit</button>
        </div>
      `);

    L.marker(standardCoord, { icon: standardIcon })
      .addTo(window.fieldMap)
      .bindPopup(`
        <div class="p-2 font-sans">
          <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">STANDARD</span>
          <p class="text-sm font-bold text-white mt-1.5">Park St. Intersection</p>
          <p class="text-xs text-slate-300 font-mono mt-0.5">Order: ORD-2026-895</p>
        </div>
      `);

    // Dynamic Route Line
    const routeCoords = [
      truckCoord,
      [22.5738, 88.3648],
      [22.5750, 88.3658],
      urgentCoord
    ];
    L.polyline(routeCoords, {
      color: '#f59e0b',
      weight: 4,
      opacity: 0.9,
      dashArray: '8, 8'
    }).addTo(window.fieldMap);

    window.centerMap = () => {
      window.fieldMap.setView(truckCoord, 15);
      window.showCyberToast('Centered map on Unit TR-04 telemetry coordinates.');
    };

    window.toggleTrafficLayer = () => {
      window.showCyberToast('Toggled Defect Density & Fleet Traffic Layer.');
    };
  }

  // Camera file upload listener
  const fileInput = document.getElementById('camera-input');
  if (fileInput) {
    fileInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) {
        const reader = new FileReader();
        reader.onload = (event) => {
          const previewImg = document.getElementById('preview-img');
          if (previewImg) {
            previewImg.src = event.target.result;
            previewImg.classList.remove('hidden');
          }
          const timeData = document.getElementById('time-data');
          const geoData = document.getElementById('geo-data');
          const hashData = document.getElementById('hash-data');
          const submitBtn = document.getElementById('btn-submit-audit');

          if (timeData) timeData.innerText = new Date().toISOString();
          if (geoData) geoData.innerText = "22.57602° N, 88.36704° E";
          if (hashData) hashData.innerText = "SHA-256: 0x8f4c9a" + Math.random().toString(16).substring(2, 8);

          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.className = "w-full bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-black py-4 rounded-xl shadow-[0_0_25px_rgba(52,211,153,0.4)] hover:scale-[1.02] transition-all text-sm cursor-pointer";
            submitBtn.innerHTML = '<i class="fa-solid fa-microchip mr-2"></i> Verify Surface Depth & Micro-Texture';
          }
        };
        reader.readAsDataURL(e.target.files[0]);
      }
    });
  }

  // Submit Audit button click
  const submitBtn = document.getElementById('btn-submit-audit');
  const scanFx = document.getElementById('scan-fx');
  if (submitBtn) {
    submitBtn.addEventListener('click', () => {
      submitBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin mr-2"></i> Analyzing Geometry & Siamese Embeddings...';
      if (scanFx) scanFx.classList.remove('hidden');

      setTimeout(() => {
        if (scanFx) scanFx.classList.add('hidden');
        submitBtn.className = "w-full bg-emerald-400 text-slate-950 font-black py-4 rounded-xl shadow-[0_0_35px_rgba(52,211,153,0.6)] transition-all text-sm";
        submitBtn.innerHTML = '<i class="fa-solid fa-check-double mr-2"></i> 99.4% Match &bull; Cryptographic Audit Passed';

        window.showCyberToast('Cryptographic Tender Verification Confirmed. Payment released to escrow.');

        setTimeout(() => {
          window.closeScanner();
        }, 1800);
      }, 2000);
    });
  }

  // Shift Timer
  const shiftDisplay = document.getElementById('shift-timer-display');
  if (shiftDisplay) {
    let seconds = 6 * 3600 + 42 * 60;
    setInterval(() => {
      seconds++;
      const hrs = Math.floor(seconds / 3600);
      const mins = Math.floor((seconds % 3600) / 60);
      const secs = seconds % 60;
      shiftDisplay.innerText = `${String(hrs).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
    }, 1000);
  }

  // ==============================================================
  // AUTOMATED LEGAL TENDER (NIT) VIEWER & ACTIONS (n8n + GROQ)
  // ==============================================================
  window.activeTenderOrderId = 'ORD-2026-892';

  window.viewTenderDoc = function(orderId) {
    window.activeTenderOrderId = orderId || 'ORD-2026-892';
    const modal = document.getElementById('contractor-tender-modal');
    if (!modal) return;

    // Populate data based on orderId
    const isStandard = orderId === 'ORD-2026-895';
    const ref = document.getElementById('contractor-nit-ref');
    const title = document.getElementById('contractor-nit-job-title');
    const val = document.getElementById('contractor-nit-val');
    const qty = document.getElementById('contractor-nit-qty');
    const tableQty = document.getElementById('contractor-nit-table-qty');
    const tableMat = document.getElementById('contractor-nit-table-mat');
    const scope = document.getElementById('contractor-nit-scope');

    if (ref) ref.innerText = `NIT/PWD/2026/${orderId ? orderId.replace('ORD-', '') : '892'} • Legally Executable Assignment`;
    if (title) title.innerText = isStandard ? 'Park St. Intersection • Standard Crack Resurfacing' : 'Central Ave • Zone A Urgent Rehabilitation';
    if (val) val.innerText = isStandard ? '₹1,420.00' : '₹2,060.00';
    if (qty) qty.innerText = isStandard ? '9.2 kg' : '18.5 kg';
    if (tableQty) tableQty.innerText = isStandard ? '9.2 kg' : '18.5 kg';
    if (tableMat) tableMat.innerText = isStandard ? '₹87.40' : '₹110.00';

    if (scope) {
      scope.innerHTML = isStandard
        ? `Contractor is commissioned to apply rapid asphalt slurry crack infill and thermal surface curing across crosswalk fissures at GPS fix <strong>22.5760° N, 88.3670° E</strong> under IRC:SP:98 government road restoration specifications.`
        : `Contractor is tasked with immediate deployment of pavement repair apparatus. Requirements: Mechanical cold-milling of pothole cavity perimeter to sound asphalt substrate, compressed-air debris removal, application of cationic rapid-setting bitumen emulsion tack coat, and hot-mix asphalt (140°C - 160°C) compaction to achieve &gt;96% target Marshall density at GPS telemetry fix <strong>18.5204° N, 73.8567° E</strong>.`;
    }

    modal.classList.remove('hidden');
    modal.classList.add('flex');
  };

  window.closeTenderModal = function() {
    const modal = document.getElementById('contractor-tender-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  };

  window.downloadTenderPDF = function() {
    const orderId = window.activeTenderOrderId || 'ORD-2026-892';
    const tenderContent = `
================================================================================
GOVERNMENT OF INDIA - PUBLIC WORKS DEPARTMENT (PWD)
HIGHWAY REHABILITATION DIVISION - ROAD MAINTENANCE NOTICE INVITING TENDER
================================================================================
Tender Reference ID : NIT/PWD/2026/${orderId.replace('ORD-', '')}
Order Identifier    : ${orderId}
Workflow Dispatcher : n8n Webhook Engine & Groq Llama Legal Model
Date of Issuance    : ${new Date().toLocaleDateString('en-GB')}
Status              : LEGALLY EXECUTABLE & ASSIGNED TO CONTRACTOR

1. CONTRACT SPECIFICATIONS & STATUTORY MANDATES:
The assigned licensed civil contracting firm is directed to mobilize emergency road repair crews to execute mechanical cold-milling, substrate cleaning, tack coat application (grade RS-1), and hot-mix asphalt compaction per IRC:SP:98 specifications.

2. BILL OF QUANTITIES (BOQ):
- Item 01: Type-B Bituminous Asphalt Hot Mix (18.5 kg required)
- Item 02: Compaction unit mobilization & emergency lane closure safety protocol
- Subtotal Estimated Budget: ₹2,060.00 INR

3. EXECUTION TIMELINE & PENALTIES:
The contractor is bound to complete execution within 48 hours of dispatch ping. Verification requires before/after Siamese neural network cryptographic audit via the RoadSense Field Portal.

Digital Cryptographic Verification Hash:
SHA-256: 0x9f8b7a4c12d5e3810022394c8e71b2a5
================================================================================
    `;

    const blob = new Blob([tenderContent.trim()], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Notice_Inviting_Tender_${orderId}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);

    if (window.showCyberToast) {
      window.showCyberToast(`Official NIT Legal Tender for ${orderId} downloaded.`);
    }
  };

  window.acceptTenderAssignment = function() {
    const orderId = window.activeTenderOrderId || 'ORD-2026-892';
    window.closeTenderModal();
    if (window.showCyberToast) {
      window.showCyberToast(`✅ Tender for ${orderId} accepted! Route locked into Live GPS navigation.`);
    }
  };

});