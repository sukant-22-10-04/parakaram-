document.addEventListener('DOMContentLoaded', () => {
    
    // ==========================================
    // 1. PRELOADER & HEX DATA STREAMS
    // ==========================================
    const preloader = document.getElementById('ai-preloader');
    const progressBar = document.getElementById('boot-progress');
    const progressTip = document.getElementById('boot-progress-tip');
    const bootPercentage = document.getElementById('boot-percentage');
    const bootText = document.getElementById('boot-text');
    const mainHeader = document.getElementById('main-header');
    const mainHero = document.getElementById('main-hero');
    
    const hexStreamLeft = document.getElementById('hex-stream-left');
    const hexStreamRight = document.getElementById('hex-stream-right');

    const bootSequence = [
        "INITIALIZING_NEURAL_WEIGHTS...",
        "CALIBRATING_RADAR_GEOSPATIAL_GRID...",
        "LOADING_YOLOV11_DAMAGE_DETECTION...",
        "CONNECTING_MUNICIPAL_TELEMETRY_FEED...",
        "RS-VISION-OS_SYSTEM_ONLINE"
    ];

    function generateHexStr() {
        let str = '';
        const chars = '0123456789ABCDEF';
        for(let i=0; i<20; i++) {
            str += chars[Math.floor(Math.random() * chars.length)];
            if(i % 4 === 3) str += ' ';
        }
        return str;
    }

    let hexInterval;
    if (hexStreamLeft && hexStreamRight) {
        hexInterval = setInterval(() => {
            const pL = document.createElement('p'); pL.textContent = generateHexStr(); hexStreamLeft.appendChild(pL);
            if (hexStreamLeft.children.length > 30) hexStreamLeft.removeChild(hexStreamLeft.firstChild);

            const pR = document.createElement('p'); pR.textContent = generateHexStr(); hexStreamRight.appendChild(pR);
            if (hexStreamRight.children.length > 30) hexStreamRight.removeChild(hexStreamRight.firstChild);
        }, 50);
    }

    let progress = 0; let step = 0;

    setTimeout(() => {
        if(bootText) bootText.innerHTML = bootSequence[0] + '<span class="animate-pulse font-black">_</span>';

        const bootInterval = setInterval(() => {
            progress += Math.random() * 6 + 2; 
            if (progress > 100) progress = 100;
            
            if (progressBar) progressBar.style.width = `${progress}%`;
            if (progressTip) progressTip.style.left = `calc(${progress}% - 8px)`;
            if (bootPercentage) bootPercentage.textContent = `${Math.floor(progress)}`;

            if (progress >= (step + 1) * 20 && step < bootSequence.length) {
                let currentStep = step; 
                if (bootText) bootText.innerHTML = bootSequence[currentStep] + '<span class="animate-pulse font-black">_</span>';
                step++;
            }

            if (progress === 100) {
                clearInterval(bootInterval); clearInterval(hexInterval);

                setTimeout(() => {
                    if (preloader) preloader.classList.add('preloader-hidden');
                    setTimeout(() => {
                        if (mainHeader) { mainHeader.classList.remove('opacity-0'); mainHeader.classList.add('opacity-100'); }
                        if (mainHero) { mainHero.classList.remove('opacity-0'); mainHero.classList.add('opacity-100'); }
                        initializeLetterColorWave(); initGodLevelInteractiveCanvas(); initCardParallax();
                    }, 400); 
                    setTimeout(() => { if (preloader) preloader.style.display = 'none'; }, 1200);
                }, 800); 
            }
        }, 60);
    }, 1000); 

    // ==========================================
    // 2. 3D CARD PARALLAX HOVER EFFECT
    // ==========================================
    function initCardParallax() {
        const card = document.getElementById('hero-3d-card');
        if (!card) return;
        window.addEventListener('mousemove', (e) => {
            const x = (window.innerWidth / 2 - e.pageX) / 80;
            const y = (window.innerHeight / 2 - e.pageY) / 80;
            card.style.transform = `rotateY(${x}deg) rotateX(${y}deg) translateY(0)`;
        });
        window.addEventListener('mouseleave', () => { card.style.transform = `rotateY(0deg) rotateX(0deg) translateY(0)`; });
    }

    // ==========================================
    // 3. INTERACTIVE CONSTELLATION CANVAS
    // ==========================================
    function initGodLevelInteractiveCanvas() {
        const canvas = document.getElementById('hero-interactive-canvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const container = canvas.parentElement;

        function resizeCanvas() { canvas.width = container.clientWidth; canvas.height = container.clientHeight; }
        resizeCanvas(); window.addEventListener('resize', resizeCanvas);

        let mouse = { x: null, y: null, radius: 180 };
        window.addEventListener('mousemove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
        window.addEventListener('mouseleave', () => { mouse.x = null; mouse.y = null; });

        let particles = [];
        const numParticles = Math.floor(container.clientWidth < 768 ? 40 : 85);
        for (let i = 0; i < numParticles; i++) {
            particles.push({
                x: Math.random() * canvas.width, y: Math.random() * canvas.height,
                vx: (Math.random() - 0.5) * 0.8, vy: (Math.random() - 0.5) * 0.8,
                radius: Math.random() * 2.5 + 1, baseColor: Math.random() > 0.3 ? '#2563EB' : '#06B6D4'
            });
        }

        function animate() {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            for (let i = 0; i < particles.length; i++) {
                let p = particles[i]; p.x += p.vx; p.y += p.vy;
                if (p.x < 0 || p.x > canvas.width) p.vx *= -1;
                if (p.y < 0 || p.y > canvas.height) p.vy *= -1;

                if (mouse.x !== null && mouse.y !== null) {
                    let dx = mouse.x - p.x; let dy = mouse.y - p.y; let dist = Math.hypot(dx, dy);
                    if (dist < mouse.radius) {
                        let force = (mouse.radius - dist) / mouse.radius; let angle = Math.atan2(dy, dx);
                        p.x -= Math.cos(angle) * force * 2.5; p.y -= Math.sin(angle) * force * 2.5;
                    }
                }
                ctx.fillStyle = p.baseColor; ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2); ctx.fill();

                for (let j = i + 1; j < particles.length; j++) {
                    let p2 = particles[j]; let distance = Math.hypot(p.x - p2.x, p.y - p2.y);
                    if (distance < 140) {
                        ctx.strokeStyle = `rgba(37, 99, 235, ${(1 - (distance / 140)) * 0.22})`; ctx.lineWidth = 1;
                        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
                    }
                }
                if (mouse.x !== null && mouse.y !== null) {
                    let cursorDist = Math.hypot(mouse.x - p.x, mouse.y - p.y);
                    if (cursorDist < mouse.radius) {
                        ctx.strokeStyle = `rgba(6, 182, 212, ${(1 - (cursorDist / mouse.radius)) * 0.45})`; ctx.lineWidth = 1.2;
                        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
                    }
                }
            }
            requestAnimationFrame(animate);
        }
        animate();
    }

    // ==========================================
    // 4. CTA BUTTON SCRAMBLE TEXT LOGIC
    // ==========================================
    const ctaBtn = document.getElementById('primary-cta');
    const btnText = ctaBtn ? ctaBtn.querySelector('.btn-text') : null;
    let scrambleInterval;

    if (ctaBtn && btnText) {
        const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ01<>-_\\/[]{}—=+*^?#________";
        
        ctaBtn.addEventListener('mousemove', (e) => {
            const rect = ctaBtn.getBoundingClientRect();
            const x = e.clientX - rect.left; const y = e.clientY - rect.top;
            ctaBtn.style.transform = `perspective(1000px) rotateX(${(rect.height/2 - y) / 6}deg) rotateY(${(x - rect.width/2) / 6}deg) scale3d(1.04, 1.04, 1.04) translateY(-3px)`;
        });

        ctaBtn.addEventListener('mouseenter', () => {
            let iterations = 0; clearInterval(scrambleInterval);
            const currentText = btnText.getAttribute('data-text') || "PROCEED TO LOGIN";
            scrambleInterval = setInterval(() => {
                btnText.innerText = currentText.split("").map((letter, index) => {
                    if (index < iterations) return currentText[index];
                    return letter === " " ? " " : chars[Math.floor(Math.random() * chars.length)];
                }).join("");
                if (iterations >= currentText.length) clearInterval(scrambleInterval);
                iterations += 1/4;
            }, 30);
        });

        ctaBtn.addEventListener('mouseleave', () => {
            ctaBtn.style.transform = `perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1) translateY(0)`;
            clearInterval(scrambleInterval); 
            const currentText = btnText.getAttribute('data-text') || "PROCEED TO LOGIN";
            btnText.innerText = currentText;
        });
    }

    function initializeLetterColorWave() {
        const targetElement = document.querySelector('.color-wave-text');
        if (!targetElement) return;
        const text = targetElement.innerText; targetElement.innerHTML = ""; 
        for (let i = 0; i < text.length; i++) {
            const span = document.createElement('span'); span.className = 'letter';
            span.innerText = text[i] === " " ? "\u00A0" : text[i]; 
            span.style.animationDelay = `${i * 0.08}s`; targetElement.appendChild(span);
        }
    }

    // ==========================================
    // 5. TRUE 3D ENVIRONMENT ENGINE 
    // ==========================================
    const roadMaster = document.getElementById('road-master');
    const skyContainer = document.getElementById('sky-container');
    const skyline = document.getElementById('skyline');

    if (roadMaster && skyContainer) {
        
        for (let i = 0; i < 5; i++) {
            const m = document.createElement('div'); m.className = 'mountain';
            m.style.width = (20 + Math.random()*30) + 'vw'; m.style.height = (10 + Math.random()*30) + '%';
            m.style.left = (Math.random()*80) + 'vw';
            skyContainer.insertBefore(m, skyline);
        }
        for (let i = 0; i < 150; i++){
            const b = document.createElement('div'); b.className = 'bld';
            b.style.width = (18 + Math.random()*30) + 'px'; b.style.height = (20 + Math.random()*80) + '%';
            skyline.appendChild(b);
        }

        setInterval(() => {
            const c = document.createElement('div'); c.className = 'cloud';
            c.style.width = (50 + Math.random()*150) + 'px'; c.style.height = (20 + Math.random()*40) + 'px';
            c.style.top = (Math.random()*40) + '%';
            c.style.animationDuration = (30 + Math.random()*30) + 's';
            skyContainer.appendChild(c);
            setTimeout(() => c.remove(), 60000);
        }, 8000);

        function spawnScenery(){
            const el = document.createElement('div');
            el.className = 'drive-3d';
            el.style.left = Math.random() > 0.5 ? (15 + Math.random()*5) + '%' : (80 + Math.random()*5) + '%';
            el.style.animationDuration = (1.5 + Math.random()*0.5) + 's';
            
            const isTree = Math.random() > 0.4;
            el.innerHTML = `<div class="stand-up"><div class="${isTree ? 'tree-3d' : 'pole-3d'}"></div></div>`;
            
            roadMaster.appendChild(el);
            setTimeout(() => el.remove(), 3000);
        }
        setInterval(spawnScenery, 300);

        const severities = [ { color:'var(--amber)' }, { color:'var(--red)' }, { color:'var(--green)' } ];
        const damageTypes = ['CRACK','POTHOLE','RUTTING','EROSION'];
        
        const lanes = [37.5, 62.5]; 

        function spawn3DTrafficAndTelemetry(){
            const isVehicle = Math.random() > 0.6; 
            const el = document.createElement('div');
            el.className = 'drive-3d';
            
            el.style.left = isVehicle ? lanes[Math.floor(Math.random() * lanes.length)] + '%' : (32 + Math.random() * 36) + '%';
            
            const duration = isVehicle ? (2.2 + Math.random() * 2) : (1.6 + Math.random() * 0.4);
            el.style.animationDuration = duration + 's';

            if (isVehicle) {
                const conf = (92 + Math.random()*7).toFixed(0);
                el.innerHTML = `
                    <div class="car-shadow"></div>
                    <div class="stand-up">
                        <div class="car-body">
                            <div class="car-wheel left"></div>
                            <div class="car-wheel right"></div>
                            <div class="tail-lights"><span></span><span></span></div>
                        </div>
                        <div class="box wrap-car" style="--sev:var(--blue)"><i></i><i></i><i></i><i></i></div>
                        <div class="tag" style="--sev:var(--blue)">VEHICLE ${conf}%</div>
                    </div>
                `;
            } else {
                const sev = severities[Math.floor(Math.random()* severities.length)]; 
                const type = damageTypes[Math.floor(Math.random()*damageTypes.length)];
                const conf = (72 + Math.random()*26).toFixed(0);
                // Renders flat on the road surface with an upright label tracking above it
                el.innerHTML = `
                    <div class="box" style="--sev:${sev.color}"><i></i><i></i><i></i><i></i></div>
                    <div class="tag" style="--sev:${sev.color}">${type} ${conf}%</div>
                `;
            }
            
            roadMaster.appendChild(el);
            setTimeout(() => el.remove(), duration * 1000);
        }

        function telemetryLoop(){
            spawn3DTrafficAndTelemetry();
            if (Math.random() < 0.7) setTimeout(spawn3DTrafficAndTelemetry, 300 + Math.random()*500);
        }
        setInterval(telemetryLoop, 1200);
        telemetryLoop();
    }
});