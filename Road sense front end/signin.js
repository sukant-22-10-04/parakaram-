document.addEventListener('DOMContentLoaded', () => {

  // Enforce dark theme
  document.body.classList.remove('light-theme');


  // --- EXISTING SIGNUP LOGIC ---
  const fullNameInput = document.getElementById('fullname');
  const emailInput = document.getElementById('email');
  const passwordInput = document.getElementById('password');
  const togglePwdBtn = document.getElementById('toggle-pwd-btn');
  const eyeIcon = document.getElementById('eye-icon');

  const sendOtpBtn = document.getElementById('send-otp-btn');
  const otpSection = document.getElementById('otp-section');
  const verifyOtpBtn = document.getElementById('verify-otp-btn');
  const otpInputs = document.querySelectorAll('.otp-input');
  const otpTimer = document.getElementById('otp-timer');
  const signupOtpValidation = document.getElementById('signup-otp-validation');

  const strengthBar = document.getElementById('strength-bar');
  const lengthCheck = document.getElementById('length-check');
  const uppercaseCheck = document.getElementById('uppercase-check');
  const numberCheck = document.getElementById('number-check');
  const specialCheck = document.getElementById('special-check');

  const sentinelHead = document.getElementById('sentinel-head');
  const visor = document.getElementById('visor');
  const eye = document.getElementById('eye');
  const registerBtn = document.getElementById('register-btn');
  const tiltCard = document.getElementById('tilt-card');
  const cardGlare = document.getElementById('card-glare');
  const sentinelGlow = document.getElementById('sentinel-glow');
  const pageBody = document.getElementById('page-body');

  let isEmailVerified = false;
  let countdownInterval;

  const MAX_MARGIN = 38; 
  const MAX_CHARS_TRACKED = 28; 

  const REGISTERED_VENDORS = ['vendor.infrabuild@gmail.com', 'bidder@construction.com'];

  function trackEyeMovement(e) {
    const length = e.target.value.length;
    const percentage = Math.min(length / MAX_CHARS_TRACKED, 1);
    eye.style.marginLeft = `${percentage * MAX_MARGIN}px`;
    eye.classList.remove('eye-error', 'eye-success', 'eye-revealed');
  }

  fullNameInput.addEventListener('input', trackEyeMovement);
  emailInput.addEventListener('input', trackEyeMovement);

  togglePwdBtn.addEventListener('click', () => {
    const isPassword = passwordInput.type === 'password';
    
    if (isPassword) {
      passwordInput.type = 'text';
      eyeIcon.innerHTML = `
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
        <line x1="1" y1="1" x2="23" y2="23"></line>
      `;
      sentinelHead.parentElement.classList.add('secure-mode');
      visor.classList.add('visor-reveal');
      eye.classList.add('eye-revealed');
      sentinelGlow.style.background = 'var(--primary)';
    } else {
      passwordInput.type = 'password';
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

  passwordInput.addEventListener('input', (e) => {
    const val = e.target.value;
    let score = 0;

    if (val.length >= 8) {
      lengthCheck.classList.remove('invalid');
      lengthCheck.classList.add('valid');
      score++;
    } else {
      lengthCheck.classList.remove('valid');
      lengthCheck.classList.add('invalid');
    }

    if (/[A-Z]/.test(val)) {
      uppercaseCheck.classList.remove('invalid');
      uppercaseCheck.classList.add('valid');
      score++;
    } else {
      uppercaseCheck.classList.remove('valid');
      uppercaseCheck.classList.add('invalid');
    }

    if (/[0-9]/.test(val)) {
      numberCheck.classList.remove('invalid');
      numberCheck.classList.add('valid');
      score++;
    } else {
      numberCheck.classList.remove('valid');
      numberCheck.classList.add('invalid');
    }

    if (/[^A-Za-z0-9]/.test(val)) {
      specialCheck.classList.remove('invalid');
      specialCheck.classList.add('valid');
      score++;
    } else {
      specialCheck.classList.remove('valid');
      specialCheck.classList.add('invalid');
    }

    const percentages = ['0%', '25%', '50%', '75%', '100%'];
    const colors = ['#e11d48', '#e11d48', '#d97706', '#3b82f6', '#10b981'];
    strengthBar.style.width = percentages[score];
    strengthBar.style.backgroundColor = colors[score];
  });

  sendOtpBtn.addEventListener('click', async () => {
    const emailVal = emailInput.value.trim().toLowerCase();
    const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal);

    if (!isValidEmail) {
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

    if (REGISTERED_VENDORS.includes(emailVal)) {
      sentinelHead.parentElement.classList.add('secure-mode');
      visor.classList.add('visor-error');
      triggerShake(sentinelHead);
      sentinelGlow.style.background = 'var(--error)';
      alert('Registration Error: This email is already in use as a Vendor profile.');
      setTimeout(() => {
        visor.classList.remove('visor-error');
        sentinelHead.parentElement.classList.remove('secure-mode');
        sentinelGlow.style.background = 'var(--primary-light)';
      }, 1500);
      return;
    }

    sendOtpBtn.disabled = true;
    sendOtpBtn.textContent = 'Sending...';

    try {
      const response = await fetch('/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailVal })
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.detail || 'Unable to send OTP');
      }

      otpSection.style.display = 'block';
      sendOtpBtn.textContent = 'Resend';
      otpInputs[0].focus();
      startOtpCountdown();
    } catch (error) {
      sendOtpBtn.textContent = 'Send OTP';
      otpTimer.textContent = error.message;
    } finally {
      sendOtpBtn.disabled = false;
    }
  });

  function startOtpCountdown() {
    clearInterval(countdownInterval);
    let timeLeft = 59;
    otpTimer.textContent = `Resend code in 00:${timeLeft < 10 ? '0' : ''}${timeLeft}`;
    
    countdownInterval = setInterval(() => {
      timeLeft--;
      otpTimer.textContent = `Resend code in 00:${timeLeft < 10 ? '0' : ''}${timeLeft}`;
      if (timeLeft <= 0) {
        clearInterval(countdownInterval);
        otpTimer.textContent = 'You can now request a new code.';
      }
    }, 1000);
  }

  function showSignupOtpValidation(message = 'Numbers only are allowed.') {
    if (!signupOtpValidation) return;
    signupOtpValidation.textContent = message;
    signupOtpValidation.hidden = false;
  }

  function hideSignupOtpValidation() {
    if (!signupOtpValidation) return;
    signupOtpValidation.hidden = true;
  }

  otpInputs.forEach((input, index) => {
    input.addEventListener('input', (e) => {
      const sanitizedValue = e.target.value.replace(/[^0-9]/g, '');
      if (sanitizedValue !== e.target.value) {
        e.target.value = sanitizedValue;
        showSignupOtpValidation();
        return;
      }

      hideSignupOtpValidation();
      if (sanitizedValue && index < otpInputs.length - 1) {
        otpInputs[index + 1].focus();
      }
    });

    input.addEventListener('keydown', (e) => {
      const allowedKeys = ['Backspace', 'Tab', 'Delete', 'ArrowLeft', 'ArrowRight', 'Home', 'End'];
      if (!/^[0-9]$/.test(e.key) && !allowedKeys.includes(e.key)) {
        e.preventDefault();
        showSignupOtpValidation();
      }

      if (e.key === 'Backspace' && !input.value && index > 0) {
        otpInputs[index - 1].focus();
      }
    });

    input.addEventListener('paste', (e) => {
      const pastedText = (e.clipboardData || window.clipboardData).getData('text');
      if (!/^[0-9]*$/.test(pastedText)) {
        e.preventDefault();
        showSignupOtpValidation();
      }
    });
  });

  verifyOtpBtn.addEventListener('click', async () => {
    let otpCode = '';
    otpInputs.forEach(input => otpCode += input.value);

    if (!/^[0-9]{6}$/.test(otpCode)) {
      showSignupOtpValidation();
      sentinelHead.parentElement.classList.add('secure-mode');
      visor.classList.add('visor-error');
      triggerShake(sentinelHead);
      setTimeout(() => {
        visor.classList.remove('visor-error');
        sentinelHead.parentElement.classList.remove('secure-mode');
      }, 1200);
      return;
    }

    hideSignupOtpValidation();

    verifyOtpBtn.disabled = true;
    verifyOtpBtn.textContent = 'Checking...';

    try {
      const response = await fetch('/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailInput.value.trim().toLowerCase(), otp: otpCode })
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.detail || 'OTP verification failed');
      }

      isEmailVerified = true;
      verifyOtpBtn.textContent = 'Verified ✓';
      verifyOtpBtn.style.background = 'var(--success)';
      otpSection.style.opacity = '0.85';
      otpInputs.forEach(inp => inp.disabled = true);
      clearInterval(countdownInterval);
      otpTimer.textContent = 'Email successfully authenticated.';
    } catch (error) {
      verifyOtpBtn.textContent = 'Verify Code';
      otpTimer.textContent = error.message;
    } finally {
      verifyOtpBtn.disabled = isEmailVerified;
    }
  });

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
    setTimeout(() => tiltCard.style.transition = `transform 0.1s linear, box-shadow 0.3s ease, background 0.5s ease, border-color 0.5s ease`, 500);
  });

  function triggerShake(element) {
    element.classList.remove('shake');
    void element.offsetWidth; 
    element.classList.add('shake');
    setTimeout(() => element.classList.remove('shake'), 400);
  }

  registerBtn.addEventListener('click', async () => {
    const fullName = fullNameInput.value;
    const emailVal = emailInput.value;
    const pwdVal = passwordInput.value;

    const isPassValid = pwdVal.length >= 8 && /[A-Z]/.test(pwdVal) && /[0-9]/.test(pwdVal) && /[^A-Za-z0-9]/.test(pwdVal);

    if (!fullName || !emailVal || !isPassValid || !isEmailVerified) {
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
    registerBtn.querySelector('.btn-text').textContent = 'SAVING PROFILE...';

    try {
      const response = await fetch('/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ full_name: fullName, email: emailVal, password: pwdVal })
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.detail || 'Registration failed');
      }

      const regData = await response.json();
      const userPayload = JSON.stringify({
        name: (regData.user && regData.user.name) ? regData.user.name : fullName,
        email: emailVal
      });
      localStorage.setItem('roadsense_user', userPayload);
      sessionStorage.setItem('roadsense_user', userPayload);
    } catch (error) {
      registerBtn.disabled = false;
      registerBtn.querySelector('.btn-text').textContent = 'INITIALIZE SYSTEM';
      otpTimer.textContent = error.message;
      return;
    }

    sentinelHead.parentElement.classList.add('secure-mode');
    visor.classList.add('visor-success');
    sentinelHead.style.boxShadow = '0 0 80px var(--primary-light), inset 0 -5px 15px rgba(0,0,0,0.5)';
    sentinelGlow.style.background = 'var(--success)';
    
    setTimeout(() => {
      sentinelHead.parentElement.classList.remove('secure-mode');
      eye.classList.add('eye-success');
      
      setTimeout(() => {
        pageBody.classList.add('page-exit');
        
        setTimeout(() => {
          window.location.href = 'login.html';
        }, 650);
      }, 600);
    }, 800);
  });
});