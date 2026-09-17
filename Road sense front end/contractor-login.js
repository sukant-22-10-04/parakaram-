document.addEventListener('DOMContentLoaded', () => {

  // Enforce dark theme
  document.body.classList.remove('light-theme');

  // --- EXISTING LOGIN LOGIC ---
  const roleInput = document.getElementById('user-role');
  const officerIdInput = document.getElementById('officer-id');
  const passkeyInput = document.getElementById('passkey');
  const togglePwdBtn = document.getElementById('toggle-pwd-btn');
  const eyeIcon = document.getElementById('eye-icon');

  if (!officerIdInput || !passkeyInput) return;

  const sentinelHead = document.getElementById('sentinel-head');
  const visor = document.getElementById('visor');
  const eye = document.getElementById('eye');
  const registerBtn = document.getElementById('login-btn');
  const tiltCard = document.getElementById('tilt-card');
  const cardGlare = document.getElementById('card-glare');
  const sentinelGlow = document.getElementById('sentinel-glow');
  const pageBody = document.getElementById('page-body');
  
  // Modal Elements
  const modalOverlay = document.getElementById('custom-modal');
  const modalTitle = document.getElementById('modal-title');
  const modalMessage = document.getElementById('modal-message');

  const MAX_MARGIN = 38; 
  const MAX_CHARS_TRACKED = 28; 

  // --- Modal Functions ---
  window.showCustomModal = function(message, title = "Secure Clearance Recovery") {
    if (modalTitle) modalTitle.textContent = title;
    if (modalMessage) modalMessage.textContent = message;
    if (modalOverlay) modalOverlay.classList.remove('hidden');
  }

  window.closeModal = function() {
    if (modalOverlay) modalOverlay.classList.add('hidden');
  }

  // --- Sentinel Eye Tracking ---
  officerIdInput.addEventListener('input', (e) => {
    const length = e.target.value.length;
    const percentage = Math.min(length / MAX_CHARS_TRACKED, 1);
    eye.style.marginLeft = `${percentage * MAX_MARGIN}px`;
    eye.classList.remove('eye-error', 'eye-success', 'eye-revealed');
  });

  // --- Main Login Password Toggle ---
  togglePwdBtn.addEventListener('click', () => {
    const isPassword = passkeyInput.type === 'password';
    
    if (isPassword) {
      passkeyInput.type = 'text';
      eyeIcon.innerHTML = `
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
        <line x1="1" y1="1" x2="23" y2="23"></line>
      `;
      sentinelHead.parentElement.classList.add('secure-mode');
      visor.classList.add('visor-reveal');
      eye.classList.add('eye-revealed');
      sentinelGlow.style.background = 'var(--primary)';
    } else {
      passkeyInput.type = 'password';
      eyeIcon.innerHTML = `
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
        <circle cx="12" cy="12" r="3"></circle>
      `;
      sentinelHead.parentElement.classList.remove('secure-mode');
      visor.classList.remove('visor-reveal');
      eye.classList.remove('eye-revealed');
      sentinelGlow.style.background = 'var(--primary-light)';
    }
  });



  // --- 3D Hover Effect ---
  tiltCard.addEventListener('mousemove', (e) => {
    const rect = tiltCard.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    
    const rotateX = ((y - centerY) / centerY) * -5; 
    const rotateY = ((x - centerX) / centerX) * 5;
    tiltCard.style.transform = `perspective(1200px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
    
    cardGlare.style.opacity = '1';
    cardGlare.style.transform = `translate(${-(x - centerX)}px, ${-(y - centerY)}px)`;
  });

  tiltCard.addEventListener('mouseleave', () => {
    tiltCard.style.transform = `perspective(1200px) rotateX(0deg) rotateY(0deg)`;
    cardGlare.style.opacity = '0';


    tiltCard.style.transition = `transform 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275)`;
    setTimeout(() => tiltCard.style.transition = `transform 0.1s linear, box-shadow 0.3s ease`, 500);
  });

  function triggerShake(element) {
    element.classList.remove('shake');
    void element.offsetWidth; 
    element.classList.add('shake');
    setTimeout(() => element.classList.remove('shake'), 400);
  }

  // --- Main Login Submit ---
  registerBtn.addEventListener('click', async (e) => {
    e.preventDefault();
    const emailVal = officerIdInput.value.trim().toLowerCase();
    const passVal = passkeyInput.value.trim();

    if (!emailVal || !passVal) {
      sentinelHead.parentElement.classList.add('secure-mode');
      visor.classList.add('visor-error');
      triggerShake(sentinelHead);
      sentinelGlow.style.background = 'var(--error)';
      setTimeout(() => {
        visor.classList.remove('visor-error');
        sentinelHead.parentElement.classList.remove('secure-mode');
        sentinelGlow.style.background = 'var(--primary-light)';
      }, 1200);
      return;
    }

    registerBtn.disabled = true;
    registerBtn.querySelector('.btn-text').textContent = 'VALIDATING PROFILE...';

    const contractorAccount = {
      email: 'contractor@roadsense.gov',
      password: 'RoadSense123',
      name: 'Contractor Admin'
    };

    try {
      // Authentication check bypassed as requested by user
      // if (emailVal !== contractorAccount.email.toLowerCase() || passVal !== contractorAccount.password) {
      //   throw new Error('Authentication failed. Please check your contractor credentials.');
      // }

      const userPayload = JSON.stringify({
        name: contractorAccount.name,
        email: contractorAccount.email,
        role: 'contractor'
      });
      localStorage.setItem('roadsense_user', userPayload);
      sessionStorage.setItem('roadsense_user', userPayload);
    } catch (error) {
      registerBtn.disabled = false;
      registerBtn.querySelector('.btn-text').textContent = 'Login as Contractor';
      sentinelHead.parentElement.classList.add('secure-mode');
      visor.classList.add('visor-error');
      triggerShake(sentinelHead);
      sentinelGlow.style.background = 'var(--error)';
      showCustomModal(error.message, 'Authentication Notice');
      setTimeout(() => {
        visor.classList.remove('visor-error');
        sentinelHead.parentElement.classList.remove('secure-mode');
        sentinelGlow.style.background = 'var(--primary-light)';
      }, 1500);
      return;
    }

    sentinelHead.parentElement.classList.add('secure-mode');
    visor.classList.add('visor-success');
    sentinelHead.style.boxShadow = '0 0 80px var(--primary-light), inset 0 -5px 15px rgba(0,0,0,0.1)';
    sentinelGlow.style.background = 'var(--success)';
    
    setTimeout(() => {
      sentinelHead.parentElement.classList.remove('secure-mode');
      eye.classList.add('eye-success');
      
      setTimeout(() => {
        pageBody.classList.add('page-exit');
        
        setTimeout(() => {
          window.location.href = 'contractor.html';
        }, 650);
      }, 600);
    }, 800);
  });
});