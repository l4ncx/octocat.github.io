/* =========================================================
   INICIO JS MÓDULO 1: INTERFAZ INICIAL (MENÚ SEMANAL)
   ========================================================= */
(function initModuloInicio() {
    const diaActual = String(new Date().getDay());

    function renderInicio() {
        const tarjetas = document.querySelectorAll('#mod-inicio .day-card');

        tarjetas.forEach(card => {
            const dayId = card.dataset.day;
            const dia = window.AppStorage.obtenerDia(dayId);
            const promedio = window.AppStorage.obtenerPromedioDia(dayId);

            // Marcar el día actual ("HOY")
            card.classList.toggle('is-today', dayId === diaActual);

            const musclesEl = card.querySelector('.day-muscles');
            const avgEl = card.querySelector('.avg-pill');

            const tieneEjercicios = dia && dia.ejercicios.length > 0;
            card.classList.toggle('is-empty', !tieneEjercicios);

            if (tieneEjercicios) {
                const resumen = dia.musculos
                    ? `${dia.musculos} · ${dia.ejercicios.length} ej.`
                    : `${dia.ejercicios.length} ejercicio${dia.ejercicios.length === 1 ? '' : 's'}`;
                musclesEl.textContent = resumen;
            } else if (dia && dia.musculos) {
                musclesEl.textContent = `${dia.musculos} · Sin ejercicios aún`;
            } else {
                musclesEl.textContent = 'Sin rutina · Toca el lápiz para agregar';
            }

            if (promedio) {
                avgEl.textContent = promedio;
                avgEl.classList.remove('empty');
            } else {
                avgEl.textContent = '--';
                avgEl.classList.add('empty');
            }
        });
    }

    // Conectar botón lápiz de cada tarjeta -> abre Módulo 2
    document.querySelectorAll('#mod-inicio .day-card').forEach(card => {
        const dayId = card.dataset.day;
        const btnEdit = card.querySelector('.btn-edit');

        btnEdit.addEventListener('click', (e) => {
            e.stopPropagation();
            if (window.ModEditor) {
                window.ModEditor.abrir(dayId);
            }
        });

        // Si toca la tarjeta y aún no tiene ejercicios (RO-08), lo lleva al editor
        card.addEventListener('click', () => {
            const dia = window.AppStorage.obtenerDia(dayId);
            if (!dia || dia.ejercicios.length === 0) {
                if (window.ModEditor) window.ModEditor.abrir(dayId);
            } else if (window.ModEntrenamiento) {
                window.ModEntrenamiento.abrir(dayId);
            }
        });
    });

    window.ModInicio = { render: renderInicio };
    renderInicio();
})();
/* =========================================================
   FIN JS MÓDULO 1
   ========================================================= */