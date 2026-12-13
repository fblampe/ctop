// ctop - Heart Rate Estimator & Timer App
(function() {
    'use strict';

    // ============= STATE =============
    const state = {
        heartRate: {
            taps: [],
            tapCount: 0,
            lastTapTime: null,
            bpm: 0,
            isMeasuring: false
        },
        timer: {
            isActive: false,
            activeDuration: 30,
            restDuration: 15,
            remainingTime: 0,
            mode: 'active', // 'active' or 'rest'
            durationsEdited: false,
        }
    };

    // ============= HEART RATE LOGIC =============
    const heartRateElement = document.querySelector('#heart-screen');
    const bpmValueElement = document.querySelector('.bpm-value');
    const bpmUnitElement = document.querySelector('.bpm-unit');
    const hintElement = document.querySelector('.hint');
    const tapButton = document.getElementById('tap-button');
    const resetHeartRateButton = document.getElementById('reset-heart');

    // Minimum taps before showing BPM estimate
    const MIN_TAPS_FOR_BPM = 3;
    // Maximum tap history to keep for calculation
    const MAX_TAP_HISTORY = 5;

    function calculateBPM() {
        if (state.heartRate.tapCount < MIN_TAPS_FOR_BPM) {
            return null;
        }

        const lastTaps = state.heartRate.taps.slice(-MAX_TAP_HISTORY);
        const intervals = [];

        for (let i = 1; i < lastTaps.length; i++) {
            intervals.push(lastTaps[i] - lastTaps[i - 1]);
        }

        if (intervals.length === 0) return null;

        // Calculate average interval in milliseconds
        const avgInterval = intervals.reduce((sum, val) => sum + val, 0) / intervals.length;

        // Convert to BPM (60000ms / avg interval * beats per window)
        // We count beats between taps, so we multiply by the number of intervals in a minute
        const bpm = Math.round(60000 / avgInterval);
        
        return bpm;
    }

    function updateHeartRateDisplay() {
        const bpm = calculateBPM();
        if (bpm !== null) {
            bpmValueElement.textContent = bpm.toFixed();
            heartRateElement.classList.remove('pulse-anim');
            bpmValueElement.classList.remove('display-none');
            bpmUnitElement.classList.remove('display-none');
            hintElement.classList.add('hidden');
        } else {
            bpmValueElement.textContent = '';
            heartRateElement.classList.add('pulse-anim');
            bpmValueElement.classList.add('display-none');
            bpmUnitElement.classList.add('display-none');
            hintElement.classList.remove('hidden');
        }
    }

    function handleTap() {
        const now = performance.now();
        
        // Auto-reset if too slow (no tap for 2s)
        if (state.heartRate.lastTapTime && (now - state.heartRate.lastTapTime) > 2000) {
            resetHeartRate();
            return;
        }

        state.heartRate.tapCount++;
        state.heartRate.lastTapTime = now;
        
        // Add current tap time and remove oldest if needed
        state.heartRate.taps.push(now);
        if (state.heartRate.taps.length > MAX_TAP_HISTORY + 1) {
            state.heartRate.taps.shift();
        }

        updateHeartRateDisplay();
    }

    function resetHeartRate() {
        state.heartRate.tapCount = 0;
        state.heartRate.taps = [];
        state.heartRate.lastTapTime = null;
        bpmValueElement.textContent = '';
        heartRateElement.classList.remove('pulse-anim');
        bpmValueElement.classList.add('display-none');
        bpmUnitElement.classList.add('display-none');
        hintElement.classList.remove('hidden');
    }

    // ============= TIMER LOGIC =============
    const startTimerBtn = document.getElementById('start-timer');
    const activeDurationInput = document.getElementById('active-duration');
    const restDurationInput = document.getElementById('rest-duration');
    const timerDisplay = document.getElementById('timer-display');
    const modeIndicator = document.getElementById('mode-indicator');
    const modeTextElement = document.getElementById('mode-text');

    function formatTime(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }

    function updateTimerDisplay() {
        timerDisplay.textContent = formatTime(state.timer.remainingTime);
        modeTextElement.textContent = state.timer.mode === 'active' ? 'Active' : 'Rest';
        
        // Visual indicator
        if (state.timer.isActive) {
            modeIndicator.classList.remove('hidden');
            modeIndicator.style.opacity = '1';
        } else {
            modeIndicator.classList.add('hidden');
        }

        // Color coding: red for rest/urgent, blue for active/calm
        modeIndicator.style.backgroundColor = state.timer.mode === 'rest' 
            ? 'rgba(174, 56, 43, 0.78)' 
            : 'rgba(42, 127, 185, 0.63)';
    }

    function startTimer() {
        const activeDuration = parseInt(activeDurationInput.value) || 30;
        const restDuration = parseInt(restDurationInput.value) || 20;

        if (activeDuration <= 0 || restDuration <= 0) {
            alert('Please enter valid durations (greater than 0)');
            return;
        }

        state.timer.isActive = true;
        state.timer.activeDuration = activeDuration;
        state.timer.restDuration = restDuration;
        state.timer.remainingTime = activeDuration;
        state.timer.mode = 'active';
        state.timer.startTime = performance.now();

        // Reset display elements
        timerDisplay.classList.remove('hidden');
        modeIndicator.classList.remove('hidden');

        updateTimerDisplay();

        const loop = () => {
            if (state.timer.isActive) {
                const elapsed = performance.now() - state.timer.startTime;
                const secondsElapsed = Math.floor(elapsed / 1000);

                state.timer.remainingTime = (state.timer.mode === 'rest' ? restDuration : activeDuration) - secondsElapsed;
                updateTimerDisplay();

                if (state.timer.remainingTime <= 0) {
                    playBeep();

                    if (state.timer.mode === 'active') {
                        state.timer.mode = 'rest';
                        state.timer.startTime = performance.now();
                        state.timer.remainingTime = restDuration;
                    } else {
                        state.timer.startTime = performance.now();
                        state.timer.remainingTime = activeDuration;
                        state.timer.mode = 'active';
                    }

                    updateTimerDisplay();
                }

                requestAnimationFrame(loop);
            }
        };

        requestAnimationFrame(loop);
    }

    function toggleTimer() {
        const editedDurations = state.timer.durationsEdited;

        // Branch 1: nothing running -> start, label flips to stop (running, durations unchanged)
        if (!state.timer.isActive) {
            state.timer.durationsEdited = false;
            startTimer();
            setTimerButtonLabel();
            return;
        }

        // Branch 2: running, durations unchanged -> stop, label stop
        if (!editedDurations) {
            state.timer.isActive = false;
            resetTimer();
            setTimerButtonLabel();
            return;
        }

        // Branch 3: running, durations edited -> restart with the new durations,
        // durationsEdited cleared so label flips to stop (now running, unchanged)
        startTimer();
        state.timer.durationsEdited = false;
        setTimerButtonLabel();
    }

    function setTimerButtonLabel() {
        const isStop = state.timer.isActive && !state.timer.durationsEdited;
        startTimerBtn.textContent = isStop ? 'stop' : 'start';
        startTimerBtn.classList.toggle('timer-stop', isStop);
    }

    function resetTimer() {
        state.timer.isActive = false;
        timerDisplay.classList.add('hidden');
        modeIndicator.classList.add('hidden');
    }

    // Simple beep using Web Audio API
    let audioContext = null;
    
    function playBeep() {
        try {
            if (!audioContext) {
                audioContext = new (window.AudioContext || window.webkitAudioContext)();
            }
        } catch (e) { }

        if (!audioContext) return;

        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);

        oscillator.type = 'sine';
        oscillator.frequency.value = state.timer.mode === 'rest' ? 523 : 440;
        
        gainNode.gain.setValueAtTime(0.8, audioContext.currentTime);
        
        oscillator.start();
        
        // Fade out
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
        
        setTimeout(() => {
            oscillator.stop();
        }, 500);
    }

    // ============= NAVIGATION =============
    const navButtons = document.querySelectorAll('.nav-btn');
    
    navButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const targetScreen = btn.dataset.screen;

            // Update button states
            navButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            // Update screen visibility
            document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
            document.getElementById(`${targetScreen}-screen`).classList.add('active');

            // Reset state when switching screens
            resetHeartRate();
            resetTimer();
        });
    });

    // ============= SWIPE NAVIGATION (mobile) =============
    let swipeActive = false;
    let swipeStartX = 0;
    let swipeStartY = 0;

    function onSwipeStart(e) {
        if (e.pointerType !== 'touch') return;
        swipeActive = true;
        swipeStartX = e.clientX;
        swipeStartY = e.clientY;
    }

    function onSwipeMove(e) {
        if (!swipeActive) return;
    }

    function onSwipeEnd(e) {
        if (!swipeActive) return;
        swipeActive = false;
        const dx = e.clientX - swipeStartX;
        const dy = e.clientY - swipeStartY;
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) {
            toggleScreen();
        }
    }

    function toggleScreen() {
        const heartScreen = document.getElementById('heart-screen');
        const timerScreen = document.getElementById('timer-screen');
        const screens = [heartScreen, timerScreen];

        const heartBtn = document.getElementById('nav-heart');
        const timerBtn = document.getElementById('nav-timer');
        const navButtons = [heartBtn, timerBtn];

        // Screen leaving (slides out) and screen entering (slides in)
        const outgoing = screens.find((screen) => screen.classList.contains('active'));
        const incoming = screens.find((screen) => !screen.classList.contains('active'));
        let switched = false;

        let navButtonOutgoing = navButtons.find((btn) => btn.classList.contains('active'));
        let navButtonIncoming = navButtons.find((btn) => !btn.classList.contains('active'));
        navButtonOutgoing.classList.remove('active');
        navButtonIncoming.classList.add('active');

        // Keep the outgoing screen active so the slide-out animation renders;
        // it slides away first, then we switch screens and slide the incoming
        // screen in. Switched only happens after the slide-out finishes.
        outgoing.classList.add('swipe-out');
        
        function switchScreens() {
            if (switched) return;
            switched = true;

            outgoing.classList.remove('active', 'swipe-out', 'swipe-in');
            incoming.classList.add('active', 'swipe-in');
            
            resetTimer();
            resetHeartRate();
        }

        // Switch after the slide-out animation finishes, using animationend
        // with a fallback timeout in case the event doesn't fire
        outgoing.addEventListener('animationend', switchScreens, { once: true });
        setTimeout(switchScreens, 300);
    }

    document.addEventListener('pointerdown', onSwipeStart);
    document.addEventListener('pointermove', onSwipeMove);
    document.addEventListener('pointerup', onSwipeEnd);

    // ============= EVENT LISTENERS =============
    tapButton.addEventListener('click', handleTap);
    resetHeartRateButton.addEventListener('click', resetHeartRate);

    startTimerBtn.addEventListener('click', toggleTimer);

    // Allow Enter key to toggle timer (same button behavior)
    [activeDurationInput, restDurationInput].forEach(input => {
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                toggleTimer();
            }
        });
        input.addEventListener('input', () => {
            state.timer.durationsEdited = true;
            setTimerButtonLabel();
        });
    });

    // ============= INITIALIZATION =============
    updateHeartRateDisplay();
    bpmValueElement.classList.add('display-none');
    timerDisplay.classList.add('hidden');

})();
