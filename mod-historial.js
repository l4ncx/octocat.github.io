/* =========================================================
   INICIO JS MÓDULO 6: CALENDARIO, HISTORIAL Y PROGRESO (SERIES + KG/PLACAS)
   ========================================================= */
(function initModuloHistorial() {
    const btnAbrir = document.getElementById('btn-historial');
    const btnVolver = document.getElementById('btn-hist-volver');
    const btnPrev = document.getElementById('btn-cal-prev');
    const btnNext = document.getElementById('btn-cal-next');

    const elMesTitulo = document.getElementById('cal-mes-titulo');
    const elCalGrid = document.getElementById('cal-grid');
    const elDetalleFecha = document.getElementById('hist-detalle-fecha');
    const elDetalleCont = document.getElementById('hist-detalle-contenido');
    const elFuerzaLista = document.getElementById('hist-fuerza-lista');
    const elTiemposLista = document.getElementById('hist-tiempos-lista');

    const MESES = [
        'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
        'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ];

    const ORDEN_DIAS = ['1', '2', '3', '4', '5', '6', '0'];

    let fechaVista = new Date();
    let fechaSeleccionada = null;

    function formatoYYYYMMDD(anio, mesIdx, dia) {
        return `${anio}-${String(mesIdx + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
    }

    function obtenerSesiones() {
        const datos = window.AppStorage.cargarDatos();
        return Array.isArray(datos.sesiones) ? datos.sesiones : [];
    }

    function formatearCargaEjercicio(ej) {
        const esPlacas = ej.tipoCarga === 'placas';
        const unidad = esPlacas ? 'placas' : 'kg';
        const etiquetaTipo = esPlacas ? 'Placas' : 'Peso libre';

        if (Array.isArray(ej.seriesDetalle) && ej.seriesDetalle.length > 0) {
            const conValor = ej.seriesDetalle.some((v) => Number(v) > 0);
            if (!conValor) return `${etiquetaTipo} · Sin registro`;
            const desglose = ej.seriesDetalle
                .map((v, i) => `S${i + 1}: ${v} ${unidad}`)
                .join(' · ');
            return `${etiquetaTipo} (${desglose})`;
        }

        const pesoUnico = Number(ej.peso) || 0;
        return pesoUnico > 0 ? `${etiquetaTipo}: ${pesoUnico} ${unidad}` : `${etiquetaTipo} · Sin registro`;
    }

    function renderCalendario() {
        const sesiones = obtenerSesiones();
        const fechasConSesion = new Set(sesiones.map((s) => s.fecha));

        const anio = fechaVista.getFullYear();
        const mes = fechaVista.getMonth();
        elMesTitulo.textContent = `${MESES[mes]} ${anio}`;

        const primerDiaSemana = (new Date(anio, mes, 1).getDay() + 6) % 7;
        const diasEnMes = new Date(anio, mes + 1, 0).getDate();

        const hoy = new Date();
        const hoyStr = formatoYYYYMMDD(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());

        elCalGrid.innerHTML = '';

        for (let i = 0; i < primerDiaSemana; i++) {
            const vacio = document.createElement('div');
            vacio.className = 'cal-day empty';
            elCalGrid.appendChild(vacio);
        }

        for (let d = 1; d <= diasEnMes; d++) {
            const fechaStr = formatoYYYYMMDD(anio, mes, d);
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'cal-day';
            btn.textContent = d;

            if (fechasConSesion.has(fechaStr)) btn.classList.add('has-session');
            if (fechaStr === hoyStr) btn.classList.add('is-today');
            if (fechaStr === fechaSeleccionada) btn.classList.add('selected');

            btn.addEventListener('click', () => {
                fechaSeleccionada = fechaStr;
                renderCalendario();
                renderDetalleFecha(fechaStr);
            });

            elCalGrid.appendChild(btn);
        }
    }

    function renderDetalleFecha(fechaStr) {
        elDetalleFecha.textContent = fechaStr;
        const sesionesDia = window.AppStorage.obtenerSesionesPorFecha(fechaStr);

        if (!sesionesDia || sesionesDia.length === 0) {
            elDetalleCont.className = 'hist-empty';
            elDetalleCont.textContent = 'No hay entrenamientos completados en esta fecha.';
            return;
        }

        elDetalleCont.className = 'hist-list';
        elDetalleCont.innerHTML = '';

        sesionesDia.forEach((s) => {
            const item = document.createElement('div');
            item.className = 'hist-item';

            const duracionTxt = window.AppStorage.formatearTiempo(s.duracionSegundos || 0);
            const musculosTxt = s.musculos ? ` · ${s.musculos}` : '';

            let ejerciciosHTML = '';
            if (Array.isArray(s.ejerciciosRealizados) && s.ejerciciosRealizados.length > 0) {
                const filas = s.ejerciciosRealizados.map((ej) => {
                    const detalleCarga = formatearCargaEjercicio(ej);
                    return `
                        <div class="sesion-ej-row" style="flex-direction: column; gap: 2px;">
                            <span><strong>${ej.nombre}</strong> (${ej.series}×${ej.reps})</span>
                            <span style="color: var(--accent-primary); font-weight: 600; font-size: 0.78rem;">${detalleCarga}</span>
                        </div>
                    `;
                }).join('');
                ejerciciosHTML = `<div class="sesion-ej-list">${filas}</div>`;
            }

            item.innerHTML = `
                <div class="hist-item-top">
                    <span class="hist-item-name">${s.diaNombre || 'Entrenamiento'}${musculosTxt}</span>
                    <span class="hist-badge-up">${duracionTxt}</span>
                </div>
                ${ejerciciosHTML}
            `;
            elDetalleCont.appendChild(item);
        });
    }

    function renderIncrementoFuerza() {
        const sesiones = obtenerSesiones();
        const mapaEjercicios = {};

        sesiones.forEach((s) => {
            if (!Array.isArray(s.ejerciciosRealizados)) return;
            s.ejerciciosRealizados.forEach((ej) => {
                if (!ej.nombre) return;
                const tipoCarga = ej.tipoCarga === 'placas' ? 'placas' : 'kg';

                let maxSesion = 0;
                if (Array.isArray(ej.seriesDetalle) && ej.seriesDetalle.length > 0) {
                    maxSesion = Math.max(...ej.seriesDetalle.map((v) => Number(v) || 0));
                } else {
                    maxSesion = Number(ej.peso) || 0;
                }
                if (maxSesion <= 0) return;

                const clave = `${ej.nombre.trim().toLowerCase()}__${tipoCarga}`;
                if (!mapaEjercicios[clave]) {
                    mapaEjercicios[clave] = {
                        nombre: ej.nombre.trim(),
                        tipoCarga,
                        valores: []
                    };
                }
                mapaEjercicios[clave].valores.push(maxSesion);
            });
        });

        const lista = Object.values(mapaEjercicios);
        elFuerzaLista.innerHTML = '';

        if (lista.length === 0) {
            elFuerzaLista.innerHTML = '<p class="hist-empty">Anota el peso (kg) o placas en cada serie para ver tu incremento de fuerza aquí.</p>';
            return;
        }

        lista.forEach((ej) => {
            const unidad = ej.tipoCarga === 'placas' ? 'placas' : 'kg';
            const tipoEtiqueta = ej.tipoCarga === 'placas' ? 'Placas' : 'Peso libre';
            const primero = ej.valores[0];
            const ultimo = ej.valores[ej.valores.length - 1];
            const maximo = Math.max(...ej.valores);
            const diff = +(ultimo - primero).toFixed(1);

            let badgeClass = 'hist-badge-neutral';
            let badgeTxt = `${ultimo} ${unidad}`;
            if (ej.valores.length > 1) {
                if (diff > 0) {
                    badgeClass = 'hist-badge-up';
                    badgeTxt = `+${diff} ${unidad}`;
                } else if (diff < 0) {
                    badgeClass = 'hist-badge-warn';
                    badgeTxt = `${diff} ${unidad}`;
                } else {
                    badgeTxt = `0 ${unidad}`;
                }
            }

            const item = document.createElement('div');
            item.className = 'hist-item';
            item.innerHTML = `
                <div class="hist-item-top">
                    <span class="hist-item-name">${ej.nombre} <small style="color: var(--text-secondary); font-weight: 500;">(${tipoEtiqueta})</small></span>
                    <span class="${badgeClass}">${badgeTxt}</span>
                </div>
                <div class="hist-item-sub">
                    Inicio: ${primero} ${unidad} · Último: ${ultimo} ${unidad} · Récord: ${maximo} ${unidad}
                </div>
            `;
            elFuerzaLista.appendChild(item);
        });
    }

    function renderEvolucionTiempos() {
        const datos = window.AppStorage.cargarDatos();
        const sesiones = obtenerSesiones();
        elTiemposLista.innerHTML = '';

        let hayDatos = false;

        ORDEN_DIAS.forEach((dayId) => {
            const sesionesDia = sesiones.filter((s) => String(s.diaId) === dayId);
            if (sesionesDia.length === 0) return;
            hayDatos = true;

            const nombreDia = datos.dias[dayId]?.nombre || `Día ${dayId}`;
            const promedio = window.AppStorage.obtenerPromedioDia(dayId);
            const primero = sesionesDia[0].duracionSegundos || 0;
            const ultimo = sesionesDia[sesionesDia.length - 1].duracionSegundos || 0;
            const diffSeg = ultimo - primero;

            let badgeClass = 'hist-badge-neutral';
            let badgeTxt = `${sesionesDia.length} sesión`;

            if (sesionesDia.length > 1) {
                const absTxt = window.AppStorage.formatearTiempo(Math.abs(diffSeg));
                if (diffSeg < 0) {
                    badgeClass = 'hist-badge-up';
                    badgeTxt = `-${absTxt}`;
                } else if (diffSeg > 0) {
                    badgeClass = 'hist-badge-warn';
                    badgeTxt = `+${absTxt}`;
                } else {
                    badgeTxt = 'Igual';
                }
            }

            const item = document.createElement('div');
            item.className = 'hist-item';
            item.innerHTML = `
                <div class="hist-item-top">
                    <span class="hist-item-name">${nombreDia}</span>
                    <span class="${badgeClass}">${badgeTxt}</span>
                </div>
                <div class="hist-item-sub">
                    Promedio: ${promedio} · Última: ${window.AppStorage.formatearTiempo(ultimo)} (${sesionesDia.length} sesiones)
                </div>
            `;
            elTiemposLista.appendChild(item);
        });

        if (!hayDatos) {
            elTiemposLista.innerHTML = '<p class="hist-empty">Completa al menos una rutina para ver la evolución de tu tiempo promedio por día.</p>';
        }
    }

    function abrirHistorial() {
        fechaVista = new Date();
        renderCalendario();
        renderIncrementoFuerza();
        renderEvolucionTiempos();
        if (fechaSeleccionada) renderDetalleFecha(fechaSeleccionada);
        window.navegarA('mod-historial');
    }

    if (btnAbrir) btnAbrir.addEventListener('click', abrirHistorial);
    if (btnVolver) btnVolver.addEventListener('click', () => window.navegarA('mod-inicio'));

    if (btnPrev) {
        btnPrev.addEventListener('click', () => {
            fechaVista.setMonth(fechaVista.getMonth() - 1);
            renderCalendario();
        });
    }

    if (btnNext) {
        btnNext.addEventListener('click', () => {
            fechaVista.setMonth(fechaVista.getMonth() + 1);
            renderCalendario();
        });
    }

    window.ModHistorial = { abrir: abrirHistorial };
})();
/* =========================================================
   FIN JS MÓDULO 6
   ========================================================= */
