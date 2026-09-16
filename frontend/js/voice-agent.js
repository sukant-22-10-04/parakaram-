/**
 * RoadSense AI Voice Agent Controller
 * Integrates Web Speech API (SpeechRecognition & SpeechSynthesis) with backend AI agent queries.
 */

document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const voiceOrb = document.getElementById('voice-agent-orb');
    const voicePanel = document.getElementById('voice-agent-panel');
    const closeVoiceBtn = document.getElementById('close-voice-panel');
    const micToggleBtn = document.getElementById('voice-mic-btn');
    const muteTtsBtn = document.getElementById('voice-mute-btn');
    const voiceStatusText = document.getElementById('voice-status-label');
    const transcriptBox = document.getElementById('voice-transcript-list');
    const textInput = document.getElementById('voice-text-input');
    const sendTextBtn = document.getElementById('voice-send-btn');
    const visualizerCanvas = document.getElementById('voice-visualizer-canvas');
    const quickChips = document.querySelectorAll('.voice-chip');

    let recognition = null;
    let isListening = false;
    let isSpeaking = false;
    let isMuted = false;
    let animFrameId = null;

    // Check Speech Recognition Support
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (SpeechRecognition) {
        recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.lang = 'en-US';

        recognition.onstart = () => {
            isListening = true;
            updateUIState('listening');
            addTranscriptMessage('user', 'Listening...', 'interim');
        };

        recognition.onresult = (event) => {
            let interimTranscript = '';
            let finalTranscript = '';

            for (let i = event.resultIndex; i < event.results.length; ++i) {
                if (event.results[i].isFinal) {
                    finalTranscript += event.results[i][0].transcript;
                } else {
                    interimTranscript += event.results[i][0].transcript;
                }
            }

            const currentText = finalTranscript || interimTranscript;
            if (currentText) {
                updateInterimMessage(currentText);
            }

            if (finalTranscript) {
                processUserQuery(finalTranscript);
            }
        };

        recognition.onerror = (event) => {
            console.warn('Speech Recognition Error:', event.error);
            isListening = false;
            updateUIState('idle');
            if (event.error === 'not-allowed') {
                addTranscriptMessage('agent', 'Microphone access was denied. Please allow microphone permissions or use text input.');
            } else if (event.error !== 'no-speech') {
                addTranscriptMessage('agent', `Speech recognition issue (${event.error}). Type your query below.`);
            }
        };

        recognition.onend = () => {
            isListening = false;
            if (!isSpeaking) {
                updateUIState('idle');
            }
        };
    } else {
        console.warn('SpeechRecognition API not supported in this browser.');
    }

    // Canvas Visualizer Setup
    let ctx = visualizerCanvas ? visualizerCanvas.getContext('2d') : null;
    let visualizerBars = 18;

    function drawVisualizer() {
        if (!ctx || !visualizerCanvas) return;
        const width = visualizerCanvas.width;
        const height = visualizerCanvas.height;

        ctx.clearRect(0, 0, width, height);

        const barWidth = (width / visualizerBars) - 3;
        const time = Date.now() * 0.005;

        for (let i = 0; i < visualizerBars; i++) {
            let amplitude = 0;

            if (isListening) {
                amplitude = Math.sin(time * 2 + i * 0.4) * 0.4 + 0.5;
            } else if (isSpeaking) {
                amplitude = Math.cos(time * 3 + i * 0.6) * 0.45 + 0.55;
            } else {
                amplitude = 0.1 + Math.sin(time + i) * 0.05;
            }

            const barHeight = Math.max(4, amplitude * height);
            const x = i * (barWidth + 3);
            const y = (height - barHeight) / 2;

            const gradient = ctx.createLinearGradient(0, y, 0, y + barHeight);
            if (isListening) {
                gradient.addColorStop(0, '#00f2fe');
                gradient.addColorStop(1, '#4facfe');
            } else if (isSpeaking) {
                gradient.addColorStop(0, '#ff9a9e');
                gradient.addColorStop(1, '#fecfef');
            } else {
                gradient.addColorStop(0, 'rgba(0, 242, 254, 0.4)');
                gradient.addColorStop(1, 'rgba(79, 172, 254, 0.2)');
            }

            ctx.fillStyle = gradient;
            ctx.shadowColor = isListening ? '#00f2fe' : (isSpeaking ? '#ff9a9e' : 'transparent');
            ctx.shadowBlur = 8;
            ctx.beginPath();
            ctx.roundRect(x, y, barWidth, barHeight, 3);
            ctx.fill();
        }

        animFrameId = requestAnimationFrame(drawVisualizer);
    }

    if (visualizerCanvas) {
        visualizerCanvas.width = visualizerCanvas.offsetWidth || 280;
        visualizerCanvas.height = 36;
        drawVisualizer();
    }

    // Voice Synthesis (TTS)
    function speakText(text, callback) {
        if (!('speechSynthesis' in window) || isMuted || !text) {
            if (callback) callback();
            return;
        }

        window.speechSynthesis.cancel(); // Stop any active speech

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 1.05;
        utterance.pitch = 1.0;
        utterance.volume = 1.0;

        // Try selecting a natural English voice
        const voices = window.speechSynthesis.getVoices();
        const preferredVoice = voices.find(v => v.lang.startsWith('en') && (v.name.includes('Natural') || v.name.includes('Google') || v.name.includes('Samantha') || v.name.includes('Alex')));
        if (preferredVoice) {
            utterance.voice = preferredVoice;
        }

        utterance.onstart = () => {
            isSpeaking = true;
            updateUIState('speaking');
        };

        utterance.onend = () => {
            isSpeaking = false;
            updateUIState('idle');
            if (callback) callback();
        };

        utterance.onerror = (err) => {
            console.error('Speech synthesis error:', err);
            isSpeaking = false;
            updateUIState('idle');
            if (callback) callback();
        };

        window.speechSynthesis.speak(utterance);
    }

    // Toggle Panel visibility
    if (voiceOrb) {
        voiceOrb.addEventListener('click', () => {
            const isOpen = voicePanel.classList.contains('active');
            if (isOpen) {
                closePanel();
            } else {
                openPanel();
            }
        });
    }

    if (closeVoiceBtn) {
        closeVoiceBtn.addEventListener('click', closePanel);
    }

    function openPanel() {
        voicePanel.classList.add('active');
        voiceOrb.classList.add('active');
        if (transcriptBox && transcriptBox.children.length === 0) {
            addTranscriptMessage('agent', 'Hello! I am RoadSense AI Voice Agent. Ask me anything or say a command like "Navigate to 3D Map" or "Show high risk hazards".');
        }
    }

    function closePanel() {
        voicePanel.classList.remove('active');
        voiceOrb.classList.remove('active');
        if (isListening && recognition) {
            recognition.stop();
        }
        if (isSpeaking) {
            window.speechSynthesis.cancel();
            isSpeaking = false;
            updateUIState('idle');
        }
    }

    // Listening Toggle Button
    if (micToggleBtn) {
        micToggleBtn.addEventListener('click', () => {
            if (!recognition) {
                alert('Speech recognition is not supported in your browser. You can type queries in the input box.');
                return;
            }

            if (isListening) {
                recognition.stop();
                isListening = false;
                updateUIState('idle');
            } else {
                if (isSpeaking) {
                    window.speechSynthesis.cancel();
                    isSpeaking = false;
                }
                try {
                    recognition.start();
                } catch (e) {
                    console.warn('Recognition start error:', e);
                }
            }
        });
    }

    // Mute TTS Toggle
    if (muteTtsBtn) {
        muteTtsBtn.addEventListener('click', () => {
            isMuted = !isMuted;
            if (isMuted) {
                muteTtsBtn.classList.add('muted');
                muteTtsBtn.innerHTML = '<i class="fa-solid fa-volume-xmark"></i>';
                if (isSpeaking) {
                    window.speechSynthesis.cancel();
                    isSpeaking = false;
                    updateUIState('idle');
                }
            } else {
                muteTtsBtn.classList.remove('muted');
                muteTtsBtn.innerHTML = '<i class="fa-solid fa-volume-high"></i>';
            }
        });
    }

    // Text Input Submission
    if (sendTextBtn && textInput) {
        const handleTextSubmit = () => {
            const val = textInput.value.strip ? textInput.value.strip() : textInput.value.trim();
            if (val) {
                addTranscriptMessage('user', val);
                textInput.value = '';
                processUserQuery(val);
            }
        };

        sendTextBtn.addEventListener('click', handleTextSubmit);
        textInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') handleTextSubmit();
        });
    }

    // Quick Action Chips
    quickChips.forEach(chip => {
        chip.addEventListener('click', () => {
            const prompt = chip.getAttribute('data-query') || chip.innerText.trim();
            addTranscriptMessage('user', prompt);
            processUserQuery(prompt);
        });
    });

    // Send query to backend & process action
    async function processUserQuery(userQuery) {
        updateUIState('thinking');

        try {
            const response = await fetch('/voice-agent/query', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ query: userQuery })
            });

            if (!response.ok) {
                throw new Error(`Server returned status ${response.status}`);
            }

            const data = await response.json();
            const spokenResponse = data.spoken_response || "Query processed successfully.";

            addTranscriptMessage('agent', spokenResponse);

            // Execute client-side dashboard action
            executeDashboardAction(data.action, data.action_data);

            // Speak response aloud
            speakText(spokenResponse);

        } catch (error) {
            console.warn('Voice Query API call failed, attempting local fallback:', error);
            const localResult = tryLocalIntentFallback(userQuery);
            if (localResult) {
                addTranscriptMessage('agent', localResult.spoken_response);
                executeDashboardAction(localResult.action, localResult.action_data);
                speakText(localResult.spoken_response);
            } else {
                const fallbackText = "I encountered an error connecting to the voice engine. Please check your network connection.";
                addTranscriptMessage('agent', fallbackText);
                speakText(fallbackText);
            }
        }
    }

    // Local client-side fallback intent parser
    function tryLocalIntentFallback(userQuery) {
        const q = (userQuery || '').toLowerCase();
        if (q.includes('start camera') || q.includes('turn on camera') || q.includes('start live camera') || q.includes('enable camera')) {
            return {
                spoken_response: "Starting live camera feed stream now.",
                action: "TRIGGER_CAMERA",
                action_data: { target: "telemetry-section", command: "start" }
            };
        }
        if (q.includes('stop camera') || q.includes('turn off camera') || q.includes('disable camera')) {
            return {
                spoken_response: "Stopping live camera feed.",
                action: "TRIGGER_CAMERA",
                action_data: { target: "telemetry-section", command: "stop" }
            };
        }
        if (q.includes('camera feed') || q.includes('live camera') || q.includes('open camera') || q.includes('telemetry') || q.includes('camera page')) {
            return {
                spoken_response: "Opening Live Camera & Data Ingestion section.",
                action: "NAVIGATE_TAB",
                action_data: { target: "telemetry-section" }
            };
        }
        if (q.includes('map') || q.includes('3d map') || q.includes('gps')) {
            return {
                spoken_response: "Switching to 3D Road Map section.",
                action: "NAVIGATE_TAB",
                action_data: { target: "map-section" }
            };
        }
        if (q.includes('forecast') || q.includes('analytics') || q.includes('predict')) {
            return {
                spoken_response: "Opening Future Damage Forecast section.",
                action: "NAVIGATE_TAB",
                action_data: { target: "analytics-section" }
            };
        }
        if (q.includes('contract') || q.includes('tender')) {
            return {
                spoken_response: "Opening Repair Contracts section.",
                action: "NAVIGATE_TAB",
                action_data: { target: "tenders-section" }
            };
        }
        if (q.includes('quality') || q.includes('audit')) {
            return {
                spoken_response: "Opening Repair Quality Check scanner.",
                action: "NAVIGATE_TAB",
                action_data: { target: "audit-section" }
            };
        }
        if (q.includes('depth') || q.includes('profil') || q.includes('mesh') || q.includes('elevation') || q.includes('asphalt calc')) {
            return {
                spoken_response: "Opening 3D Depth & Profiling section with topographic elevation mesh and asphalt volume analysis.",
                action: "NAVIGATE_TAB",
                action_data: { target: "depth-section" }
            };
        }
        if (q.includes('overview') || q.includes('dashboard') || q.includes('home')) {
            return {
                spoken_response: "Returning to Overview dashboard.",
                action: "NAVIGATE_TAB",
                action_data: { target: "dashboard-section" }
            };
        }
        return null;
    }

    // Execute Client Actions
    function executeDashboardAction(action, actionData) {
        if (!action) return;

        console.log('Executing Agent Action:', action, actionData);

        if (action === 'NAVIGATE_TAB') {
            const targetTab = actionData.target;
            const navBtn = document.querySelector(`.nav-btn[data-target="${targetTab}"]`);
            if (navBtn) {
                navBtn.click();
                navBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
        } else if (action === 'FILTER_MAP') {
            const targetTab = actionData.target || 'map-section';
            const navBtn = document.querySelector(`.nav-btn[data-target="${targetTab}"]`);
            if (navBtn) navBtn.click();

            const severity = (actionData.severity || '').toLowerCase();
            const filterBtns = document.querySelectorAll('.filter-btn');
            filterBtns.forEach(btn => {
                const btnText = btn.innerText.toLowerCase();
                if ((severity.includes('high') && btnText.includes('high')) ||
                    (severity.includes('medium') && btnText.includes('medium')) ||
                    (severity.includes('all') && btnText.includes('all'))) {
                    btn.click();
                }
            });
        } else if (action === 'TRIGGER_CAMERA') {
            const targetTab = actionData.target || 'telemetry-section';
            const navBtn = document.querySelector(`.nav-btn[data-target="${targetTab}"]`);
            if (navBtn) navBtn.click();

            const command = actionData.command;
            setTimeout(() => {
                if (command === 'start') {
                    const startBtn = document.getElementById('start-camera-btn');
                    if (startBtn && !startBtn.disabled) startBtn.click();
                } else if (command === 'stop') {
                    const stopBtn = document.getElementById('stop-camera-btn');
                    if (stopBtn && !stopBtn.disabled) stopBtn.click();
                }
            }, 150);
        }
    }

    // UI Helper Functions
    function updateUIState(state) {
        if (!voiceStatusText) return;

        voiceOrb.classList.remove('listening', 'speaking', 'thinking');

        if (state === 'listening') {
            voiceStatusText.innerText = 'LISTENING...';
            voiceStatusText.className = 'voice-status text-cyan';
            voiceOrb.classList.add('listening');
            if (micToggleBtn) micToggleBtn.classList.add('active');
        } else if (state === 'thinking') {
            voiceStatusText.innerText = 'ANALYZING QUERY...';
            voiceStatusText.className = 'voice-status text-amber';
            voiceOrb.classList.add('thinking');
            if (micToggleBtn) micToggleBtn.classList.remove('active');
        } else if (state === 'speaking') {
            voiceStatusText.innerText = 'AGENT SPEAKING...';
            voiceStatusText.className = 'voice-status text-pink';
            voiceOrb.classList.add('speaking');
            if (micToggleBtn) micToggleBtn.classList.remove('active');
        } else {
            voiceStatusText.innerText = 'VOICE AGENT IDLE';
            voiceStatusText.className = 'voice-status text-muted';
            if (micToggleBtn) micToggleBtn.classList.remove('active');
        }
    }

    function addTranscriptMessage(sender, text, flag = '') {
        if (!transcriptBox) return;

        // Remove interim message if exists
        const existingInterim = transcriptBox.querySelector('.transcript-msg.interim');
        if (existingInterim && flag !== 'interim') {
            existingInterim.remove();
        }

        const msgDiv = document.createElement('div');
        msgDiv.className = `transcript-msg ${sender} ${flag}`;

        const icon = sender === 'user' ? '<i class="fa-solid fa-user"></i>' : '<i class="fa-solid fa-robot"></i>';
        msgDiv.innerHTML = `
            <div class="msg-avatar">${icon}</div>
            <div class="msg-content">${text}</div>
        `;

        transcriptBox.appendChild(msgDiv);
        transcriptBox.scrollTop = transcriptBox.scrollHeight;
    }

    function updateInterimMessage(text) {
        let existingInterim = transcriptBox.querySelector('.transcript-msg.interim');
        if (!existingInterim) {
            addTranscriptMessage('user', text, 'interim');
        } else {
            const content = existingInterim.querySelector('.msg-content');
            if (content) content.innerText = text;
            transcriptBox.scrollTop = transcriptBox.scrollHeight;
        }
    }
});
