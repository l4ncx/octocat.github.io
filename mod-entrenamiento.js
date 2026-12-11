/* =========================================================
   INICIO JS MÓDULO 3: ENTRENAMIENTO EN VIVO (CON PESO)
   ========================================================= */
(function initModuloEntrenamiento() {
    let estado = {
        dayId: null,
        dia: null,
        ejercicioIdx: 0,
        serieActual: 1,
        iniciada: false,
        inicioTimestamp: null,
        intervaloCrono: null,
        pesosSesion: {}
    };

    const elDiaBadge = document.getElementById('live-dia-badge');
    const elProgreso = document.getElementById('live-progreso');
    const elCrono = document.getElementById('live-cronometro');
    const elNombre = document.getElementById('live-ejercicio-nombre');
    const elReps = document.getElementById('live-ejercicio-reps');
    const elPeso = document.getElementById('live-ejercicio-peso');
    const elSerie = document.getElementById('live-serie-contador');
    const elSiguiente = document.getElementById('live-siguiente');

    const btnSalir = document.getElementById('btn-live-salir');
    const btnIniciar = document.getElementById('btn-iniciar-rutina');
    const btnTerminado = document.getElementById('btn-terminado-serie');

    const vistaActiva = document.getElementById('live-vista-activa');
    const vistaCompletada = document.getElementById('live-vista-completada');
    const btnCompleteVolver = document.getElementById('btn-complete-volver');

    function emitirEvento(nombre, detalle) {
        window.dispatchEvent(new CustomEvent(nombre, { detail: detalle }));
    }

    function detenerCronometro() {
        if (estado.intervaloCrono) {
            clearInterval(estado.intervaloCrono);
            estado.intervaloCrono = null;
        }
    }

    function obtenerSegundosTranscurridos() {
        if (!estado.inicioTimestamp) return 0;
        return Math.floor((Date.now() - estado.inicioTimestamp) / 1000);
    }

    function actualizarCronometroUI() {
        elCrono.textContent = window.AppStorage.formatearTiempo(obtenerSegundosTranscurridos());
    }

    function guardarPesoActualEnMemoria() {
        if (!elPeso || !estado.dia) return;
        const val = parseFloat(elPeso.value);
        estado.pesosSesion[estado.ejercicioIdx] = isNaN(val) || val < 0 ? 0 : val;
    }

    if (elPeso) {
        elPeso.addEventListener('input', guardarPesoActualEnMemoria);
    }

    function renderEjercicioActual() {
        const ejercicios = estado.dia.ejercicios;
        const actual = ejercicios[estado.ejercicioIdx];
        const siguiente = ejercicios[estado.ejercicioIdx + 1];

        elDiaBadge.textContent = estado.dia.nombre;
        elProgreso.textContent = `Ejercicio ${estado.ejercicioIdx + 1} de ${ejercicios.length}`;
        elNombre.textContent = actual.nombre;
        elReps.textContent = `${actual.reps} repeticiones`;
        elSerie.textContent = `${estado.serieActual}/${actual.series}`;

        if (elPeso) {
            const pesoGuardado = estado.pesosSesion[estado.ejercicioIdx];
            const pesoInicial = pesoGuardado !== undefined ? pesoGuardado : (actual.ultimoPeso || '');
            elPeso.value = pesoInicial === 0 ? '' : pesoInicial;
        }

        if (siguiente) {
            elSiguiente.textContent = `Siguiente: ${siguiente.nombre}`;
        } else {
            elSiguiente.textContent = 'Último ejercicio del día';
        }
    }

    function abrirEntrenamiento(dayId) {
        const dia = window.AppStorage.obtenerDia(dayId);
        if (!dia || !dia.ejercicios || dia.ejercicios.length === 0) {
            if (window.ModEditor) window.ModEditor.abrir(dayId);
            return;
        }

        detenerCronometro();
        estado = {
            dayId: String(dayId),
            dia,
            ejercicioIdx: 0,
            serieActual: 1,
            iniciada: false,
            inicioTimestamp: null,
            intervaloCrono: null,
            pesosSesion: {}
        };

        elCrono.textContent = '0m 0s';
        vistaActiva.style.display = 'flex';
        vistaCompletada.style.display = 'none';
        btnIniciar.style.display = 'block';
        btnTerminado.style.display = 'none';

        renderEjercicioActual();
        window.navegarA('mod-entrenamiento');
    }

    btnIniciar.addEventListener('click', () => {
        estado.iniciada = true;
        estado.inicioTimestamp = Date.now();
        btnIniciar.style.display = 'none';
        btnTerminado.style.display = 'block';

        actualizarCronometroUI();
        estado.intervaloCrono = setInterval(actualizarCronometroUI, 1000);

        emitirEvento('onSerieIniciada', {
            dayId: estado.dayId,
            ejercicio: estado.dia.ejercicios[estado.ejercicioIdx],
            serie: estado.serieActual
        });
    });

    btnTerminado.addEventListener('click', () => {
        const ejercicios = estado.dia.ejercicios;
        const actual = ejercicios[estado.ejercicioIdx];

        guardarPesoActualEnMemoria();

        emitirEvento('onSerieTerminada', {
            dayId: estado.dayId,
            ejercicio: actual,
            serie: estado.serieActual,
            peso: estado.pesosSesion[estado.ejercicioIdx] || 0
        });

        const esUltimaSerie = estado.serieActual >= actual.series;
        const esUltimoEjercicio = estado.ejercicioIdx >= ejercicios.length - 1;

        if (!esUltimaSerie) {
            estado.serieActual += 1;
            renderEjercicioActual();
            if (window.ModDescanso) {
                window.ModDescanso.iniciar(actual.nombre);
            }
        } else if (!esUltimoEjercicio) {
            estado.ejercicioIdx += 1;
            estado.serieActual = 1;
            renderEjercicioActual();
            if (window.ModDescanso) {
                window.ModDescanso.iniciar(ejercicios[estado.ejercicioIdx].nombre);
            }
        } else {
            const duracionTotal = obtenerSegundosTranscurridos();
            detenerCronometro();

            const ejerciciosRealizados = ejercicios.map((ej, idx) => {
                const pesoFinal = estado.pesosSesion[idx] !== undefined
                    ? estado.pesosSesion[idx]
                    : (Number(ej.ultimoPeso) || 0);
                ej.ultimoPeso = pesoFinal;
                return {
                    nombre: ej.nombre,
                    series: ej.series,
                    reps: ej.reps,
                    peso: pesoFinal
                };
            });

            // Guardar ultimoPeso actualizado en la rutina del día
            const datos = window.AppStorage.cargarDatos();
            if (datos.dias && datos.dias[estado.dayId]) {
                datos.dias[estado.dayId].ejercicios = ejercicios;
                window.AppStorage.guardarDatos({ dias: { [estado.dayId]: datos.dias[estado.dayId] } });
            }

            window.AppStorage.registrarSesionCompletada(estado.dayId, duracionTotal, ejerciciosRealizados);

            emitirEvento('onRutinaFinalizada', {
                dayId: estado.dayId,
                duracionSegundos: duracionTotal,
                ejerciciosRealizados
            });

            if (window.ModInicio) window.ModInicio.render();
            window.navegarA('mod-inicio');
        }
    });

    btnSalir.addEventListener('click', () => {
        if (estado.iniciada && vistaCompletada.style.display === 'none') {
            const confirmar = confirm('¿Salir de la rutina? El tiempo de esta sesión incompleta no se guardará.');
            if (!confirmar) return;
        }
        detenerCronometro();
        if (window.ModInicio) window.ModInicio.render();
        window.navegarA('mod-inicio');
    });

    if (btnCompleteVolver) {
        btnCompleteVolver.addEventListener('click', () => {
            if (window.ModInicio) window.ModInicio.render();
            window.navegarA('mod-inicio');
        });
    }

    window.ModEntrenamiento = { abrir: abrirEntrenamiento };
})();
/* =========================================================
   FIN JS MÓDULO 3
   ========================================================= */
