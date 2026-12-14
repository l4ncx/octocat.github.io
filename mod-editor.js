/* =========================================================
   INICIO JS MÓDULO 2: EDITOR DE RUTINA (INDEXEDDB)
   ========================================================= */
(function initModuloEditor() {
    let diaActivoId = '1';
    let badgeTimer = null;

    const elDiaNombre = document.getElementById('editor-dia-nombre');
    const elInputMusculos = document.getElementById('input-musculos');
    const elBadgeGuardado = document.getElementById('badge-guardado');
    const elContador = document.getElementById('editor-contador-ejercicios');
    const elLista = document.getElementById('lista-ejercicios-editor');
    const elForm = document.getElementById('form-agregar-ejercicio');
    const elInputEjercicio = document.getElementById('input-ejercicio');
    const elInputSeries = document.getElementById('input-series');
    const elInputReps = document.getElementById('input-reps');
    const elInputRpe = document.getElementById('input-rpe');
    const btnVolver = document.getElementById('btn-editor-volver');

    function mostrarGuardado() {
        elBadgeGuardado.classList.add('visible');
        clearTimeout(badgeTimer);
        badgeTimer = setTimeout(() => {
            elBadgeGuardado.classList.remove('visible');
        }, 1200);
    }

    function renderListaEjercicios() {
        const dia = window.AppStorage.obtenerDia(diaActivoId);
        const ejercicios = dia ? dia.ejercicios : [];

        elContador.textContent = `${ejercicios.length} ejercicio${ejercicios.length === 1 ? '' : 's'}`;
        elLista.innerHTML = '';

        if (ejercicios.length === 0) {
            elLista.innerHTML = `
                <li class="exercise-empty">
                    Aún no hay ejercicios para este día.<br>
                    Agrega el primero abajo para armar tu rutina.
                </li>
            `;
            return;
        }

        ejercicios.forEach((ej, index) => {
            const rpeVal = parseFloat(ej.rpe);
            const textoRpe = !isNaN(rpeVal)
                ? ` · RPE ${rpeVal} (RIR ${Number.isInteger(10 - rpeVal) ? 10 - rpeVal : `${Math.floor(10 - rpeVal)}-${Math.ceil(10 - rpeVal)}`})`
                : '';

            const li = document.createElement('li');
            li.className = 'exercise-item';
            li.innerHTML = `
                <div class="exercise-left">
                    <span class="exercise-order">${index + 1}</span>
                    <div class="exercise-info">
                        <p class="exercise-name"></p>
                        <p class="exercise-meta">${ej.series} series · ${ej.reps} reps${textoRpe}</p>
                    </div>
                </div>
                <div class="exercise-actions">
                    <button type="button" class="btn-mini btn-up" aria-label="Subir ejercicio">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"></polyline></svg>
                    </button>
                    <button type="button" class="btn-mini btn-down" aria-label="Bajar ejercicio">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                    </button>
                    <button type="button" class="btn-mini btn-delete" aria-label="Eliminar ejercicio">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path></svg>
                    </button>
                </div>
            `;

            // Evita inyección de HTML en el nombre del ejercicio
            li.querySelector('.exercise-name').textContent = ej.nombre;

            li.querySelector('.btn-up').addEventListener('click', async () => {
                await window.AppStorage.moverEjercicio(diaActivoId, index, -1);
                renderListaEjercicios();
            });

            li.querySelector('.btn-down').addEventListener('click', async () => {
                await window.AppStorage.moverEjercicio(diaActivoId, index, 1);
                renderListaEjercicios();
            });

            li.querySelector('.btn-delete').addEventListener('click', async () => {
                await window.AppStorage.eliminarEjercicio(diaActivoId, index);
                renderListaEjercicios();
            });

            elLista.appendChild(li);
        });
    }

    function abrirEditor(dayId) {
        diaActivoId = String(dayId);
        const dia = window.AppStorage.obtenerDia(diaActivoId);
        if (!dia) return;

        elDiaNombre.textContent = dia.nombre;
        elInputMusculos.value = dia.musculos || '';
        elForm.reset();

        renderListaEjercicios();
        window.navegarA('mod-editor');
    }

    // Guardar descripción de músculos en IndexedDB
    elInputMusculos.addEventListener('input', async () => {
        await window.AppStorage.actualizarMusculos(diaActivoId, elInputMusculos.value);
        mostrarGuardado();
    });

    // Agregar nuevo ejercicio en IndexedDB
    elForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const nombre = elInputEjercicio.value.trim();
        const series = elInputSeries.value;
        const reps = elInputReps.value.trim();
        const rpe = elInputRpe ? elInputRpe.value.trim() : '';

        if (!nombre || !series || !reps) return;

        await window.AppStorage.agregarEjercicio(diaActivoId, nombre, series, reps, 0, rpe);
        elForm.reset();
        elInputEjercicio.focus();
        renderListaEjercicios();
    });

    // Volver al Módulo 1 y refrescar tarjetas
    btnVolver.addEventListener('click', () => {
        if (window.ModInicio) window.ModInicio.render();
        window.navegarA('mod-inicio');
    });

    window.ModEditor = { abrir: abrirEditor };
})();
/* =========================================================
   FIN JS MÓDULO 2
   ========================================================= */
