document.addEventListener('DOMContentLoaded', () => {

  // Enforce dark theme
  document.body.classList.remove('light-theme');

  // --- EXISTING LOGIN LOGIC ---
  const roleInput = document.getElementById('user-role');
  const officerIdInput = document.getElementById('officer-id');
  const passkeyInput = document.getElementById('passkey');
  const togglePwdBtn = document.getElementById('toggle-pwd-btn');
  const eyeIcon = document.getElementById('eye-icon');

  const sentinelHead = document.getElementById('sentinel-head');
  const visor = document.getElementById('visor');
  const eye = document.getElementById('eye');
  const registerBtn = document.getElementById('login-btn');
  const tiltCard = document.getElementById('tilt-card');
  const cardGlare = document.getElementById('card-glare');
  const sentinelGlow = document.getElementById('sentinel-glow');
  const pageBody = document.getElementById('page-body');
  
  // Modal & Reset Panel Elements
  const forgotBtn = document.getElementById('forgot-btn');
  const modalOverlay = document.getElementById('custom-modal');
  const modalTitle = document.getElementById('modal-title');
  const modalMessage = document.getElementById('modal-message');
  
  const loginPanel = document.getElementById('login-panel');
  const resetPanel = document.getElementById('reset-panel');
  const resetEmailInput = document.getElementById('reset-email');
  const backToLoginBtn = document.getElementById('back-to-login-btn');
  const resetBackPrompt = document.getElementById('reset-back-prompt');
  const resetOtpInputs = document.querySelectorAll('.reset-otp');
  const resetOtpValidation = document.getElementById('reset-otp-validation');
  const confirmResetBtn = document.getElementById('confirm-reset-btn');

  // Reset Panel Password Checker Elements
  const newPasskeyInput = document.getElementById('new-passkey');
  const toggleResetPwdBtn = document.getElementById('toggle-reset-pwd-btn');
  const resetEyeIcon = document.getElementById('reset-eye-icon');
  
  const resetStrengthBar = document.getElementById('reset-strength-bar');
  const resetLengthCheck = document.getElementById('reset-length-check');
  const resetUppercaseCheck = document.getElementById('reset-uppercase-check');
  const resetNumberCheck = document.getElementById('reset-number-check');
  const resetSpecialCheck = document.getElementById('reset-special-check');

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

  // --- Forgot Passkey Logic & Panel Swapping ---
  if (forgotBtn) {
    forgotBtn.addEventListener('click', (e) => {
      e.preventDefault(); 
      const emailVal = officerIdInput.value.trim();
      
      if (!emailVal) {
        sentinelHead.parentElement.classList.add('secure-mode');
        visor.classList.add('visor-error');
        triggerShake(sentinelHead);
        sentinelGlow.style.background = 'var(--error)';
        
        showCustomModal("Please enter your Target Authorization Email first to recover your key.", "Protocol Error");
        
        setTimeout(() => {
          visor.classList.remove('visor-error');
          sentinelHead.parentElement.classList.remove('secure-mode');
          sentinelGlow.style.background = 'var(--primary-light)';
        }, 1200);
      } else {
        loginPanel.style.display = 'none';
        resetPanel.style.display = 'block';
        resetEmailInput.value = emailVal;
        if (backToLoginBtn) backToLoginBtn.style.display = 'none';
        if (resetBackPrompt) resetBackPrompt.style.display = 'none';
        hideResetOtpValidation();
        
        sentinelHead.parentElement.classList.add('secure-mode');
        visor.classList.add('visor-reveal');
        sentinelGlow.style.background = 'var(--primary)'; 
        showCustomModal(`Secure key recovery protocol initiated. OTP sent to: ${emailVal}`, "Recovery Engaged");
        
        setTimeout(() => {
          visor.classList.remove('visor-reveal');
          sentinelHead.parentElement.classList.remove('secure-mode');
          sentinelGlow.style.background = 'var(--primary-light)';
          resetOtpInputs[0].focus(); 
        }, 2500);
      }
    });
  }

  function showResetOtpValidation(message = 'Numbers only are allowed.') {
    if (!resetOtpValidation) return;
    resetOtpValidation.textContent = message;
    resetOtpValidation.hidden = false;
  }

  function hideResetOtpValidation() {
    if (!resetOtpValidation) return;
    resetOtpValidation.hidden = true;
  }

  function returnToLoginFromReset() {
    resetPanel.style.display = 'none';
    loginPanel.style.display = 'block';
    resetOtpInputs.forEach(input => input.value = '');
    newPasskeyInput.value = '';
    hideResetOtpValidation();
    if (resetBackPrompt) resetBackPrompt.style.display = 'none';
    if (backToLoginBtn) backToLoginBtn.style.display = 'none';
    passkeyInput.focus();
  }

  // --- Reset Panel: Back Button ---
  if (backToLoginBtn) {
    backToLoginBtn.addEventListener('click', (e) => {
      e.preventDefault();
      returnToLoginFromReset();
    });
  }

  // --- Reset Panel: OTP Input Auto-Advance ---
  resetOtpInputs.forEach((input, index) => {
    input.addEventListener('input', (e) => {
      const sanitizedValue = e.target.value.replace(/[^0-9]/g, '');
      if (sanitizedValue !== e.target.value) {
        e.target.value = sanitizedValue;
        showResetOtpValidation();
        return;
      }

      hideResetOtpValidation();
      if (sanitizedValue && index < resetOtpInputs.length - 1) {
        resetOtpInputs[index + 1].focus();
      }
    });

    input.addEventListener('keydown', (e) => {
      const allowedKeys = ['Backspace', 'Tab', 'Delete', 'ArrowLeft', 'ArrowRight', 'Home', 'End'];
      if (!/^[0-9]$/.test(e.key) && !allowedKeys.includes(e.key)) {
        e.preventDefault();
        showResetOtpValidation();
      }

      if (e.key === 'Backspace' && !input.value && index > 0) {
        resetOtpInputs[index - 1].focus();
      }
    });

    input.addEventListener('paste', (e) => {
      const pastedText = (e.clipboardData || window.clipboardData).getData('text');
      if (!/^[0-9]*$/.test(pastedText)) {
        e.preventDefault();
        showResetOtpValidation();
      }
    });
  });

  // --- Reset Panel: Password Toggle ---
  if (toggleResetPwdBtn) {
    toggleResetPwdBtn.addEventListener('click', () => {
      const isPassword = newPasskeyInput.type === 'password';
      if (isPassword) {
        newPasskeyInput.type = 'text';
        resetEyeIcon.innerHTML = `
          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
          <line x1="1" y1="1" x2="23" y2="23"></line>
        `;
      } else {
        newPasskeyInput.type = 'password';
        resetEyeIcon.innerHTML = `
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
          <circle cx="12" cy="12" r="3"></circle>
        `;
      }
    });
  }

  // --- Reset Panel: Password Strength Logic ---
  if (newPasskeyInput) {
    newPasskeyInput.addEventListener('input', (e) => {
      const val = e.target.value;
      let score = 0;

      if (val.length >= 8) {
        resetLengthCheck.classList.replace('invalid', 'valid');
        score++;
      } else {
        resetLengthCheck.classList.replace('valid', 'invalid');
      }

      if (/[A-Z]/.test(val)) {
        resetUppercaseCheck.classList.replace('invalid', 'valid');
        score++;
      } else {
        resetUppercaseCheck.classList.replace('valid', 'invalid');
      }

      if (/[0-9]/.test(val)) {
        resetNumberCheck.classList.replace('invalid', 'valid');
        score++;
      } else {
        resetNumberCheck.classList.replace('valid', 'invalid');
      }

      if (/[^A-Za-z0-9]/.test(val)) {
        resetSpecialCheck.classList.replace('invalid', 'valid');
        score++;
      } else {
        resetSpecialCheck.classList.replace('valid', 'invalid');
      }

      const percentages = ['0%', '25%', '50%', '75%', '100%'];
      const colors = ['#e11d48', '#e11d48', '#d97706', '#3b82f6', '#10b981'];
      resetStrengthBar.style.width = percentages[score];
      resetStrengthBar.style.backgroundColor = colors[score];
    });
  }

  // --- Reset Panel: Submit ---
  if (confirmResetBtn) {
    confirmResetBtn.addEventListener('click', (e) => {
      e.preventDefault();
      
      let otpCode = '';
      resetOtpInputs.forEach(input => otpCode += input.value);
      const newPwd = newPasskeyInput.value;
      const isPassValid = newPwd.length >= 8 && /[A-Z]/.test(newPwd) && /[0-9]/.test(newPwd) && /[^A-Za-z0-9]/.test(newPwd);

      if (otpCode.length < 6 || !isPassValid) {
        triggerShake(sentinelHead);
        showCustomModal("Ensure OTP is complete and new passkey meets all security requirements.", "Validation Failed");
        return;
      }

      sentinelHead.parentElement.classList.add('secure-mode');
      visor.classList.add('visor-success');
      sentinelGlow.style.background = 'var(--success)';
      
      showCustomModal("New hardware passkey established. Returning to login terminal.", "Protocol Complete");
      
      setTimeout(() => {
        closeModal();
        visor.classList.remove('visor-success');
        sentinelHead.parentElement.classList.remove('secure-mode');
        sentinelGlow.style.background = 'var(--primary-light)';
        
        returnToLoginFromReset();
      }, 3000);
    });
  }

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

    try {
      const response = await fetch('/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailVal, password: passVal })
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.detail || 'Authentication failed. Please check your credentials.');
      }

      const resData = await response.json();
      if (resData.user && resData.user.name) {
        const userPayload = JSON.stringify({
          name: resData.user.name,
          email: resData.user.email
        });
        localStorage.setItem('roadsense_user', userPayload);
        sessionStorage.setItem('roadsense_user', userPayload);
      }
    } catch (error) {
      registerBtn.disabled = false;
      registerBtn.querySelector('.btn-text').textContent = 'Authenticate Profile';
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
          window.location.href = 'dashboard.html';
        }, 650);
      }, 600);
    }, 800);
  });
});