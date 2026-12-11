/* =========================================================
   INICIO JS MÓDULO 4: TEMPORIZADOR DE DESCANSO
   ========================================================= */
(function initModuloDescanso() {
    let finTimestamp = null;
    let intervalo = null;
    let terminado = false;

    const seccion = document.getElementById('mod-descanso');
    const elSiguiente = document.getElementById('descanso-siguiente');
    const elTimer = document.getElementById('descanso-timer');
    const elMeta = document.getElementById('descanso-meta');
    const btnMas30 = document.getElementById('btn-descanso-mas30');
    const btnContinuar = document.getElementById('btn-descanso-continuar');

    function formatearMMSS(segundos) {
        const s = Math.max(0, Math.ceil(segundos));
        const mins = String(Math.floor(s / 60)).padStart(2, '0');
        const segs = String(s % 60).padStart(2, '0');
        return `${mins}:${segs}`;
    }

    function reproducirAlertaSonora() {
        const data = window.AppStorage.cargarDatos();
        if (data.ajustes && data.ajustes.sonido === false) return;

        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            const ctx = new AudioCtx();

            // Dos pitidos cortos limpios (100% offline)
            [0, 0.22].forEach((offset) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(880, ctx.currentTime + offset);
                gain.gain.setValueAtTime(0.18, ctx.currentTime + offset);
                gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + 0.18);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(ctx.currentTime + offset);
                osc.stop(ctx.currentTime + offset + 0.18);
            });
        } catch (e) {
            // Silencioso si el navegador bloquea audio sin interacción
        }
    }

    function detenerIntervalo() {
        if (intervalo) {
            clearInterval(intervalo);
            intervalo = null;
        }
    }

    function actualizarTick() {
        const restantes = (finTimestamp - Date.now()) / 1000;

        if (restantes <= 0) {
            detenerIntervalo();
            terminado = true;
            elTimer.textContent = '00:00';
            seccion.classList.add('is-finished');
            btnContinuar.textContent = 'Continuar';
            reproducirAlertaSonora();
            return;
        }

        elTimer.textContent = formatearMMSS(restantes);
    }

    function iniciarDescanso(nombreEjercicio) {
        detenerIntervalo();
        terminado = false;

        const data = window.AppStorage.cargarDatos();
        const duracionSeg = (data.ajustes && data.ajustes.descansoSeg) ? data.ajustes.descansoSeg : 180;

        finTimestamp = Date.now() + duracionSeg * 1000;
        seccion.classList.remove('is-finished');
        elSiguiente.textContent = nombreEjercicio ? `Siguiente: ${nombreEjercicio}` : 'Prepárate para la siguiente serie';
        elMeta.textContent = `Meta: ${formatearMMSS(duracionSeg)}`;
        btnContinuar.textContent = 'Omitir';

        actualizarTick();
        intervalo = setInterval(actualizarTick, 250);
        window.navegarA('mod-descanso');
    }

    // Botón +30s
    btnMas30.addEventListener('click', () => {
        if (terminado) {
            terminado = false;
            finTimestamp = Date.now() + 30 * 1000;
            seccion.classList.remove('is-finished');
            btnContinuar.textContent = 'Omitir';
            actualizarTick();
            intervalo = setInterval(actualizarTick, 250);
        } else {
            finTimestamp += 30 * 1000;
            actualizarTick();
        }
    });

    // Botón Omitir / Continuar -> regresa al entrenamiento en vivo
    btnContinuar.addEventListener('click', () => {
        detenerIntervalo();
        window.navegarA('mod-entrenamiento');
    });

    window.ModDescanso = { iniciar: iniciarDescanso };
})();
/* =========================================================
   FIN JS MÓDULO 4
   ========================================================= */