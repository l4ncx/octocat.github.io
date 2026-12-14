/* =========================================================
   INICIO JS MÓDULO 3: ENTRENAMIENTO EN VIVO (SERIE A SERIE + PLACAS/KG + RIR)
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
        registroSesion: {}
    };

    const elDiaBadge = document.getElementById('live-dia-badge');
    const elProgreso = document.getElementById('live-progreso');
    const elCrono = document.getElementById('live-cronometro');
    const elNombre = document.getElementById('live-ejercicio-nombre');
    const elReps = document.getElementById('live-ejercicio-reps');
    const elRir = document.getElementById('live-ejercicio-rir');
    const elPeso = document.getElementById('live-ejercicio-peso');
    const elPesoLabel = document.getElementById('live-peso-label');
    const elPesoAnterior = document.getElementById('live-peso-anterior');
    const botonesTipo = document.querySelectorAll('.weight-type-switch .type-btn');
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

    function traducirRpeARir(rpe) {
        const val = parseFloat(rpe);
        if (isNaN(val) || val < 1 || val > 10) return '';
        const rir = 10 - val;
        if (rir === 0) return `RIR 0 · Al fallo (RPE ${val})`;
        if (!Number.isInteger(rir)) {
            return `RIR ${Math.floor(rir)}-${Math.ceil(rir)} (RPE ${val})`;
        }
        return `RIR ${rir} (RPE ${val})`;
    }

    function asegurarRegistroEjercicio(idx) {
        if (!estado.registroSesion[idx]) {
            const ej = estado.dia.ejercicios[idx];
            estado.registroSesion[idx] = {
                tipoCarga: ej.tipoCarga || 'kg',
                series: {}
            };
        }
        return estado.registroSesion[idx];
    }

    function actualizarUIEtiquetaPeso(tipoCarga) {
        botonesTipo.forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.tipo === tipoCarga);
        });
        if (elPesoLabel) {
            const unidad = tipoCarga === 'placas' ? 'placas' : 'kg';
            elPesoLabel.textContent = `Hoy S${estado.serieActual} (${unidad})`;
        }
        if (elPeso) {
            elPeso.step = tipoCarga === 'placas' ? '1' : '0.5';
        }
    }

    function guardarCargaSerieActual() {
        if (!elPeso || !estado.dia) return;
        const reg = asegurarRegistroEjercicio(estado.ejercicioIdx);
        const val = parseFloat(elPeso.value);
        reg.series[estado.serieActual] = isNaN(val) || val < 0 ? 0 : val;
    }

    botonesTipo.forEach((btn) => {
        btn.addEventListener('click', () => {
            if (!estado.dia) return;
            const reg = asegurarRegistroEjercicio(estado.ejercicioIdx);
            reg.tipoCarga = btn.dataset.tipo;
            actualizarUIEtiquetaPeso(reg.tipoCarga);
        });
    });

    if (elPeso) {
        elPeso.addEventListener('input', guardarCargaSerieActual);
    }

    function renderEjercicioActual() {
        const ejercicios = estado.dia.ejercicios;
        const actual = ejercicios[estado.ejercicioIdx];
        const siguiente = ejercicios[estado.ejercicioIdx + 1];
        const reg = asegurarRegistroEjercicio(estado.ejercicioIdx);

        elDiaBadge.textContent = estado.dia.nombre;
        elProgreso.textContent = `Ejercicio ${estado.ejercicioIdx + 1} de ${ejercicios.length}`;
        elNombre.textContent = actual.nombre;
        elReps.textContent = `${actual.reps} repeticiones`;

        if (elRir) {
            const textoRir = traducirRpeARir(actual.rpe);
            if (textoRir) {
                elRir.textContent = textoRir;
                elRir.style.display = 'inline-block';
            } else {
                elRir.textContent = '';
                elRir.style.display = 'none';
            }
        }

        elSerie.textContent = `${estado.serieActual}/${actual.series}`;

        actualizarUIEtiquetaPeso(reg.tipoCarga);

        // Mostrar referencia de la sesión anterior para ESTA serie exacta (S1, S2, S3...)
        const tieneHistorialSeries = Array.isArray(actual.ultimasSeries);
        const valorAnteriorSerie = tieneHistorialSeries ? actual.ultimasSeries[estado.serieActual - 1] : undefined;
        const unidadAnterior = actual.tipoCarga === 'placas' ? 'placas' : 'kg';

        if (elPesoAnterior) {
            if (valorAnteriorSerie !== undefined && Number(valorAnteriorSerie) > 0) {
                elPesoAnterior.textContent = `Anterior (S${estado.serieActual}): ${valorAnteriorSerie} ${unidadAnterior}`;
            } else if (!tieneHistorialSeries && Number(actual.ultimoPeso) > 0) {
                elPesoAnterior.textContent = `Anterior: ${actual.ultimoPeso} ${unidadAnterior}`;
            } else {
                elPesoAnterior.textContent = `Anterior (S${estado.serieActual}): Sin registro`;
            }
        }

        if (elPeso) {
            // Prioridad: 1) Lo que ya escribiste en esta serie hoy -> 2) Lo de esta misma serie la sesión pasada -> 3) Serie anterior de hoy
            let valorMostrar = reg.series[estado.serieActual];
            if (valorMostrar === undefined && valorAnteriorSerie !== undefined) {
                valorMostrar = valorAnteriorSerie;
            }
            if (valorMostrar === undefined && estado.serieActual > 1 && reg.series[estado.serieActual - 1] !== undefined) {
                valorMostrar = reg.series[estado.serieActual - 1];
            }
            if (valorMostrar === undefined) {
                valorMostrar = actual.ultimoPeso || '';
            }
            elPeso.value = !valorMostrar || valorMostrar === 0 ? '' : valorMostrar;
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
            registroSesion: {}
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

    btnTerminado.addEventListener('click', async () => {
        guardarCargaSerieActual();

        const ejercicios = estado.dia.ejercicios;
        const actual = ejercicios[estado.ejercicioIdx];
        const regActual = asegurarRegistroEjercicio(estado.ejercicioIdx);

        emitirEvento('onSerieTerminada', {
            dayId: estado.dayId,
            ejercicio: actual,
            serie: estado.serieActual,
            tipoCarga: regActual.tipoCarga,
            carga: regActual.series[estado.serieActual] || 0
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
                const reg = asegurarRegistroEjercicio(idx);
                const seriesDetalle = [];
                for (let s = 1; s <= ej.series; s++) {
                    const valSerie = reg.series[s] !== undefined
                        ? reg.series[s]
                        : (Array.isArray(ej.ultimasSeries) && ej.ultimasSeries[s - 1] !== undefined
                            ? ej.ultimasSeries[s - 1]
                            : (Number(ej.ultimoPeso) || 0));
                    seriesDetalle.push(valSerie);
                }

                const maxCarga = seriesDetalle.length > 0 ? Math.max(...seriesDetalle) : 0;
                ej.tipoCarga = reg.tipoCarga;
                ej.ultimasSeries = seriesDetalle;
                ej.ultimoPeso = maxCarga;

                return {
                    nombre: ej.nombre,
                    series: ej.series,
                    reps: ej.reps,
                    rpe: ej.rpe || '',
                    tipoCarga: reg.tipoCarga,
                    seriesDetalle,
                    peso: maxCarga
                };
            });

            // Guarda únicamente la rutina actualizada del día (sin historial para evitar duplicados)
            const datos = window.AppStorage.cargarDatos();
            if (datos.dias && datos.dias[estado.dayId]) {
                await window.AppStorage.guardarDatos({
                    dias: {
                        [estado.dayId]: {
                            nombre: datos.dias[estado.dayId].nombre,
                            musculos: datos.dias[estado.dayId].musculos,
                            ejercicios
                        }
                    }
                });
            }

            await window.AppStorage.registrarSesionCompletada(estado.dayId, duracionTotal, ejerciciosRealizados);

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
