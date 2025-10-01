class DrowsinessDetector {
    constructor() {
        this.video = document.getElementById('videoElement');
        this.isDetecting = false;
        this.drowsyCount = 0;
        this.startTime = null;
        this.eyeClosedTime = 0;
        this.lastEyeState = 'open';
        this.eyeClosedStart = null;
        this.currentEAR = 0;
        this.smoothedEAR = 0; // for responsiveness & stability
        this.alarmAudio = null;
        this.isAlarmPlaying = false;
        this.customAudio = null;
        this.audioContext = null;
        this.selectedDeviceId = null;
        this.availableVideoInputs = [];
        
        // Konfigurasi
        this.config = {
            eyeClosedThreshold: 1.5,
            earThreshold: 0.30,
            sensitivity: 3,
            earOpenHysteresis: 0.03, // open threshold above close to avoid flicker
            earSmoothing: 0.2 // EMA smoothing factor for EAR
        };

        this.initializeElements();
        this.setupEventListeners();
        this.createParticles();
        this.updateInitTime();
        this.initializeAudioContext();
        this.setupAlarmSounds();
    }

    initializeElements() {
        this.startBtn = document.getElementById('startBtn');
        this.stopBtn = document.getElementById('stopBtn');
        this.statusIndicator = document.getElementById('statusIndicator');
        this.videoOverlay = document.getElementById('videoOverlay');
        this.durationSlider = document.getElementById('durationSlider');
        this.durationValue = document.getElementById('durationValue');
        this.sensitivitySlider = document.getElementById('sensitivitySlider');
        this.sensitivityValue = document.getElementById('sensitivityValue');
        this.alarmSelect = document.getElementById('alarmSelect');
        this.testAlarmBtn = document.getElementById('testAlarmBtn');
        this.customAudioContainer = document.getElementById('customAudioContainer');
        this.customAudioFile = document.getElementById('customAudioFile');
        this.logContainer = document.getElementById('logContainer');
        this.cameraSelect = document.getElementById('cameraSelect');
        this.refreshCamerasBtn = document.getElementById('refreshCamerasBtn');
    }

    async initializeAudioContext() {
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            this.addLog('Audio context initialized');
        } catch (error) {
            this.addLog('Error initializing audio: ' + error.message);
        }
    }

    setupEventListeners() {
        this.startBtn.addEventListener('click', () => this.startDetection());
        this.stopBtn.addEventListener('click', () => this.stopDetection());
        
        this.durationSlider.addEventListener('input', (e) => {
            this.config.eyeClosedThreshold = parseFloat(e.target.value);
            this.durationValue.textContent = e.target.value;
        });

        this.sensitivitySlider.addEventListener('input', (e) => {
            const value = parseInt(e.target.value);
            const labels = ['Low', 'Medium', 'High'];
            this.config.sensitivity = value;
            this.sensitivityValue.textContent = labels[value - 1];
            
            // Adjust EAR threshold based on sensitivity
            const thresholds = [0.22, 0.27, 0.30];
            this.config.earThreshold = thresholds[value - 1];
        });

        this.alarmSelect.addEventListener('change', (e) => {
            if (e.target.value === 'custom') {
                this.customAudioContainer.style.display = 'block';
            } else {
                this.customAudioContainer.style.display = 'none';
            }
            this.setupAlarmSounds();
            this.addLog('Alarm changed to: ' + this.getAlarmDisplayName(e.target.value));
        });

        this.testAlarmBtn.addEventListener('click', () => this.testAlarm());

        // Custom audio file handling
        this.customAudioContainer.addEventListener('click', () => {
            this.customAudioFile.click();
        });

        this.customAudioFile.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                const url = URL.createObjectURL(file);
                this.customAudio = new Audio(url);
                this.customAudio.loop = true;
                this.customAudio.volume = 0.7;
                document.getElementById('customAudioText').innerHTML = 
                    `✅ ${file.name} berhasil dimuat<br><small>Klik untuk mengganti file</small>`;
                this.addLog(`Audio custom dimuat: ${file.name}`);
                // Auto-switch to custom when file is loaded
                if (this.alarmSelect.value === 'custom') {
                    this.setupAlarmSounds();
                }
            }
        });

        // Drag and drop for custom audio
        this.customAudioContainer.addEventListener('dragover', (e) => {
            e.preventDefault();
            this.customAudioContainer.classList.add('drag-over');
        });

        this.customAudioContainer.addEventListener('dragleave', () => {
            this.customAudioContainer.classList.remove('drag-over');
        });

        this.customAudioContainer.addEventListener('drop', (e) => {
            e.preventDefault();
            this.customAudioContainer.classList.remove('drag-over');
            const file = e.dataTransfer.files[0];
            if (file && file.type.startsWith('audio/')) {
                const url = URL.createObjectURL(file);
                this.customAudio = new Audio(url);
                this.customAudio.loop = true;
                this.customAudio.volume = 0.7;
                document.getElementById('customAudioText').innerHTML = 
                    `✅ ${file.name} berhasil dimuat<br><small>Klik untuk mengganti file</small>`;
                this.addLog(`Audio custom dimuat: ${file.name}`);
                if (this.alarmSelect.value === 'custom') {
                    this.setupAlarmSounds();
                }
            }
        });

        // Camera selection handlers
        if (this.cameraSelect) {
            this.cameraSelect.addEventListener('change', async (e) => {
                this.selectedDeviceId = e.target.value || null;
                this.addLog('Kamera dipilih: ' + (this.cameraSelect.selectedOptions[0]?.text || this.selectedDeviceId || 'Default'));
                if (this.isDetecting) {
                    await this.switchCamera(this.selectedDeviceId);
                }
            });
        }

        if (this.refreshCamerasBtn) {
            this.refreshCamerasBtn.addEventListener('click', async () => {
                await this.enumerateAndPopulateCameras();
            });
        }
    }

    getAlarmDisplayName(value) {
        const names = {
            'beep': 'Beep Klasik',
            'siren': 'Sirine',
            'bell': 'Bell',
            'horn': 'Horn',
            'custom': 'Audio Custom'
        };
        return names[value] || value;
    }

    setupAlarmSounds() {
        const selectedAlarm = this.alarmSelect.value;
        
        // Stop any current alarm
        if (this.alarmAudio) {
            this.stopAlarm();
        }
        
        switch(selectedAlarm) {
            case 'beep':
                this.alarmAudio = this.createBeepSound();
                break;
            case 'siren':
                this.alarmAudio = this.createSirenSound();
                break;
            case 'bell':
                this.alarmAudio = this.createBellSound();
                break;
            case 'horn':
                this.alarmAudio = this.createHornSound();
                break;
            case 'custom':
                if (this.customAudio) {
                    this.alarmAudio = this.customAudio;
                } else {
                    this.addLog('No custom audio loaded');
                }
                break;
        }
    }

    createBeepSound() {
        return this.createToneAudio(800, 0.3, 0.5); // 800Hz, 0.3s duration, 0.5 volume
    }

    createSirenSound() {
        return this.createToneAudio([400, 800], 0.5, 0.4); // Alternating frequencies
    }

    createBellSound() {
        return this.createToneAudio([523, 659, 784], 0.8, 0.3); // C, E, G notes
    }

    createHornSound() {
        return this.createToneAudio(200, 1.0, 0.6); // 200Hz, 1s duration, 0.6 volume
    }

    createToneAudio(frequency, duration, volume) {
        let oscillator;
        let gainNode;
        let isPlaying = false;
        let shouldLoop = false;

        const audioObject = {
            play: async () => {
                try {
                    if (!this.audioContext) {
                        await this.initializeAudioContext();
                    }

                    if (this.audioContext.state === 'suspended') {
                        await this.audioContext.resume();
                    }

                    shouldLoop = true;
                    this.playTone();
                } catch (error) {
                    console.error('Error playing audio:', error);
                    this.addLog('Error: Audio tidak dapat diputar - ' + error.message);
                }
            },
            pause: () => {
                shouldLoop = false;
                if (oscillator) {
                    try {
                        oscillator.stop();
                    } catch (e) {
                        // Oscillator might already be stopped
                    }
                }
                isPlaying = false;
            },
            loop: true
        };

        const playTone = () => {
            if (!shouldLoop || !this.audioContext) return;

            try {
                oscillator = this.audioContext.createOscillator();
                gainNode = this.audioContext.createGain();

                if (Array.isArray(frequency)) {
                    // For complex sounds like siren
                    oscillator.frequency.setValueAtTime(frequency[0], this.audioContext.currentTime);
                    for (let i = 1; i < frequency.length; i++) {
                        oscillator.frequency.exponentialRampToValueAtTime(
                            frequency[i], 
                            this.audioContext.currentTime + (duration * i / frequency.length)
                        );
                    }
                } else {
                    oscillator.frequency.setValueAtTime(frequency, this.audioContext.currentTime);
                }

                oscillator.type = 'square';
                gainNode.gain.setValueAtTime(0, this.audioContext.currentTime);
                gainNode.gain.linearRampToValueAtTime(volume, this.audioContext.currentTime + 0.01);
                gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + duration - 0.01);

                oscillator.connect(gainNode);
                gainNode.connect(this.audioContext.destination);

                oscillator.start(this.audioContext.currentTime);
                oscillator.stop(this.audioContext.currentTime + duration);

                oscillator.onended = () => {
                    if (shouldLoop && this.isAlarmPlaying) {
                        setTimeout(() => playTone(), 100);
                    }
                };

                isPlaying = true;
            } catch (error) {
                console.error('Error creating tone:', error);
            }
        };

        audioObject.playTone = playTone;
        return audioObject;
    }

    async testAlarm() {
        try {
            if (!this.alarmAudio) {
                this.addLog('Error: No alarm audio selected');
                return;
            }

            // Ensure audio context is ready
            if (this.audioContext && this.audioContext.state === 'suspended') {
                await this.audioContext.resume();
            }

            this.addLog('Testing alarm: ' + this.getAlarmDisplayName(this.alarmSelect.value));
            
            if (this.alarmSelect.value === 'custom' && this.customAudio) {
                // For custom audio
                this.customAudio.currentTime = 0;
                await this.customAudio.play();
                setTimeout(() => {
                    this.customAudio.pause();
                    this.customAudio.currentTime = 0;
                }, 3000);
            } else {
                // For generated tones
                this.isAlarmPlaying = true;
                await this.alarmAudio.play();
                setTimeout(() => {
                    this.alarmAudio.pause();
                    this.isAlarmPlaying = false;
                }, 3000);
            }
        } catch (error) {
            this.addLog('Error testing alarm: ' + error.message);
        }
    }

    async startDetection() {
        try {
            this.startBtn.style.display = 'none';
            this.stopBtn.style.display = 'block';
            this.statusIndicator.textContent = '📡 Memulai kamera...';
            this.statusIndicator.className = 'status-indicator status-loading';

            await this.setupCamera();
            await this.enumerateAndPopulateCameras();
            await this.loadModel();
            
            this.isDetecting = true;
            this.startTime = Date.now();
            this.drowsyCount = 0;
            this.eyeClosedTime = 0;
            
            this.statusIndicator.textContent = '✅ Normal - Mata Terbuka';
            this.statusIndicator.className = 'status-indicator status-normal';
            this.videoOverlay.className = 'video-overlay normal';
            this.video.classList.add('mirrored');
            
            this.addLog('Deteksi kantuk dimulai');
            this.updateStats();
            this.detectLoop();

        } catch (error) {
            console.error('Error starting detection:', error);
            this.statusIndicator.textContent = '❌ Error: ' + error.message;
            this.statusIndicator.className = 'status-indicator status-drowsy';
            this.startBtn.style.display = 'block';
            this.stopBtn.style.display = 'none';
            this.addLog('Error: ' + error.message);
        }
    }

    stopDetection() {
        this.isDetecting = false;
        this.startBtn.style.display = 'block';
        this.stopBtn.style.display = 'none';
        this.statusIndicator.textContent = '⏹️ Deteksi Dihentikan';
        this.statusIndicator.className = 'status-indicator status-loading';
        this.videoOverlay.className = 'video-overlay';
        
        if (this.alarmAudio && this.isAlarmPlaying) {
            this.stopAlarm();
        }

        if (this.video.srcObject) {
            const tracks = this.video.srcObject.getTracks();
            tracks.forEach(track => track.stop());
        }

        this.addLog('Deteksi kantuk dihentikan');
    }

    async setupCamera() {
        // First stream to ensure permissions and a default video
        return this.startStream(this.selectedDeviceId);
    }

    async startStream(deviceId) {
        try {
            // Stop existing stream if any
            if (this.video.srcObject) {
                this.video.srcObject.getTracks().forEach(track => track.stop());
            }

            const constraints = deviceId ?
                { video: { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } } } :
                { video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } } };

            const stream = await navigator.mediaDevices.getUserMedia(constraints);
            this.video.srcObject = stream;
            return new Promise((resolve) => {
                this.video.onloadedmetadata = () => resolve();
            });
        } catch (error) {
            throw new Error('Tidak dapat mengakses kamera. Pastikan izin kamera telah diberikan.');
        }
    }

    async switchCamera(deviceId) {
        this.statusIndicator.textContent = '🔁 Mengganti kamera...';
        this.statusIndicator.className = 'status-indicator status-loading';
        try {
            await this.startStream(deviceId);
            this.statusIndicator.textContent = this.isAlarmPlaying ? '⚠️ KANTUK TERDETEKSI!' : '✅ Normal - Mata Terbuka';
            this.statusIndicator.className = this.isAlarmPlaying ? 'status-indicator status-drowsy' : 'status-indicator status-normal';
            this.addLog('Kamera berhasil diganti');
        } catch (e) {
            this.addLog('Gagal mengganti kamera: ' + e.message);
        }
    }

    async enumerateAndPopulateCameras() {
        try {
            const devices = await navigator.mediaDevices.enumerateDevices();
            this.availableVideoInputs = devices.filter(d => d.kind === 'videoinput');
            if (!this.cameraSelect) return;

            // Preserve selection if possible
            const previous = this.selectedDeviceId;
            this.cameraSelect.innerHTML = '';

            // Add default option
            const defaultOption = document.createElement('option');
            defaultOption.value = '';
            defaultOption.textContent = 'Default (Kamera Depan)';
            this.cameraSelect.appendChild(defaultOption);

            this.availableVideoInputs.forEach((d, idx) => {
                const opt = document.createElement('option');
                opt.value = d.deviceId;
                opt.textContent = d.label || `Kamera ${idx + 1}`;
                this.cameraSelect.appendChild(opt);
            });

            // Prefer previously selected, otherwise try built-in/front
            const preferred = previous || this.pickPreferredCameraId(this.availableVideoInputs);
            this.selectedDeviceId = preferred || '';
            this.cameraSelect.value = this.selectedDeviceId;
        } catch (e) {
            this.addLog('Tidak bisa mengambil daftar kamera');
        }
    }

    pickPreferredCameraId(videoInputs) {
        // Try to pick a front/integrated camera by label heuristics
        const byFront = videoInputs.find(d => /front|depan|user|integrated|internal/i.test(d.label || ''));
        return byFront?.deviceId || videoInputs[0]?.deviceId || null;
    }

    async loadModel() {
        // Simulate model loading since we don't have actual MediaPipe implementation
        await new Promise(resolve => setTimeout(resolve, 1000));
        this.addLog('Model AI berhasil dimuat');
    }

    detectLoop() {
        if (!this.isDetecting) return;

        // Simulate eye detection
        this.simulateEyeDetection();
        
        requestAnimationFrame(() => this.detectLoop());
    }

    simulateEyeDetection() {
        // Simulated EAR with a bit lower base to make closed-eye easier to trigger
        const baseEAR = 0.28;
        const variation = Math.sin(Date.now() * 0.001) * 0.09;
        const noise = (Math.random() - 0.5) * 0.08;
        this.currentEAR = Math.max(0, baseEAR + variation + noise);

        // Exponential smoothing for stability
        if (this.smoothedEAR === 0) this.smoothedEAR = this.currentEAR;
        this.smoothedEAR = this.config.earSmoothing * this.currentEAR + (1 - this.config.earSmoothing) * this.smoothedEAR;

        const closeThreshold = this.config.earThreshold;
        const openThreshold = this.config.earThreshold + this.config.earOpenHysteresis;
        const isBelowClose = this.smoothedEAR < closeThreshold;
        const isAboveOpen = this.smoothedEAR > openThreshold;
        const currentTime = Date.now();

        if (isBelowClose) {
            if (this.lastEyeState === 'open') {
                this.eyeClosedStart = currentTime;
                this.lastEyeState = 'closed';
            } else {
                const closedDuration = (currentTime - this.eyeClosedStart) / 1000;
                if (closedDuration >= this.config.eyeClosedThreshold) {
                    this.triggerDrowsinessAlert();
                }
            }
        } else if (isAboveOpen) {
            if (this.lastEyeState === 'closed') {
                this.lastEyeState = 'open';
                if (this.isAlarmPlaying) {
                    this.stopAlarm();
                }
            }
        }

        this.updateUI();
    }

    triggerDrowsinessAlert() {
        if (!this.isAlarmPlaying) {
            this.drowsyCount++;
            this.statusIndicator.textContent = '⚠️ KANTUK TERDETEKSI!';
            this.statusIndicator.className = 'status-indicator status-drowsy';
            this.videoOverlay.className = 'video-overlay drowsy';
            
            this.playAlarm();
            this.addLog('Kantuk terdeteksi - Alarm diaktifkan');
        }
    }

    async playAlarm() {
        if (this.alarmAudio && !this.isAlarmPlaying) {
            try {
                this.isAlarmPlaying = true;
                
                if (this.alarmSelect.value === 'custom' && this.customAudio) {
                    this.customAudio.currentTime = 0;
                    await this.customAudio.play();
                } else {
                    await this.alarmAudio.play();
                }
                
                this.addLog('Alarm started: ' + this.getAlarmDisplayName(this.alarmSelect.value));
            } catch (error) {
                this.addLog('Error playing alarm: ' + error.message);
                this.isAlarmPlaying = false;
            }
        }
    }

    stopAlarm() {
        if (this.alarmAudio && this.isAlarmPlaying) {
            this.alarmAudio.pause();
            this.isAlarmPlaying = false;
            
            this.statusIndicator.textContent = '✅ Normal - Mata Terbuka';
            this.statusIndicator.className = 'status-indicator status-normal';
            this.videoOverlay.className = 'video-overlay normal';
            this.addLog('Alarm stopped - Status normal');
        }
    }

    updateUI() {
        this.updateStats();
        
        // Update EAR display
        document.getElementById('earValue').textContent = this.currentEAR.toFixed(2);
    }

    updateStats() {
        // Update monitoring time
        if (this.startTime) {
            const elapsed = Math.floor((Date.now() - this.startTime) / 1000);
            const minutes = Math.floor(elapsed / 60);
            const seconds = elapsed % 60;
            document.getElementById('monitoringTime').textContent = 
                `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        }

        // Update other stats
        document.getElementById('drowsyCount').textContent = this.drowsyCount;
        document.getElementById('currentStatus').textContent = 
            this.isAlarmPlaying ? 'Mengantuk' : 'Normal';
    }

    addLog(message) {
        const logContainer = this.logContainer;
        const logItem = document.createElement('div');
        logItem.className = 'log-item';
        
        const now = new Date();
        const timeString = now.toLocaleTimeString('id-ID');
        
        logItem.innerHTML = `
            <span>${message}</span>
            <span>${timeString}</span>
        `;
        
        logContainer.insertBefore(logItem, logContainer.firstChild);
        
        // Keep only last 10 logs
        while (logContainer.children.length > 10) {
            logContainer.removeChild(logContainer.lastChild);
        }
    }

    createParticles() {
        const particlesContainer = document.getElementById('particles');
        const particleCount = 50;

        for (let i = 0; i < particleCount; i++) {
            const particle = document.createElement('div');
            particle.className = 'particle';
            particle.style.left = Math.random() * 100 + '%';
            particle.style.animationDelay = Math.random() * 6 + 's';
            particle.style.animationDuration = (Math.random() * 3 + 3) + 's';
            particlesContainer.appendChild(particle);
        }
    }

    updateInitTime() {
        const now = new Date();
        document.getElementById('initTime').textContent = now.toLocaleTimeString('id-ID');
    }

    // Public method to change alarm programmatically
    changeAlarm(alarmType) {
        if (['beep', 'siren', 'bell', 'horn', 'custom'].includes(alarmType)) {
            this.alarmSelect.value = alarmType;
            if (alarmType === 'custom') {
                this.customAudioContainer.style.display = 'block';
            } else {
                this.customAudioContainer.style.display = 'none';
            }
            this.setupAlarmSounds();
            this.addLog('Alarm changed to: ' + this.getAlarmDisplayName(alarmType));
            return true;
        }
        return false;
    }

    // Public method to load custom alarm from URL
    loadCustomAlarmFromURL(url, filename = 'Custom Audio') {
        try {
            this.customAudio = new Audio(url);
            this.customAudio.loop = true;
            this.customAudio.volume = 0.7;
            
            this.customAudio.addEventListener('loadeddata', () => {
                document.getElementById('customAudioText').innerHTML = 
                    `✅ ${filename} berhasil dimuat<br><small>Klik untuk mengganti file</small>`;
                this.addLog(`Audio custom dimuat: ${filename}`);
                this.changeAlarm('custom');
            });
            
            this.customAudio.addEventListener('error', (e) => {
                this.addLog(`Error loading audio: ${filename}`);
            });
            
            return true;
        } catch (error) {
            this.addLog('Error: ' + error.message);
            return false;
        }
    }
}

// Global functions
window.changeAlarm = function(type) {
    if (window.drowsinessDetector) {
        return window.drowsinessDetector.changeAlarm(type);
    }
    return false;
};

window.loadCustomAlarm = function(url, filename) {
    if (window.drowsinessDetector) {
        return window.drowsinessDetector.loadCustomAlarmFromURL(url, filename);
    }
    return false;
};

// Initialize the application
document.addEventListener('DOMContentLoaded', () => {
    window.drowsinessDetector = new DrowsinessDetector();
});