/* =========================================================
   INICIO JS MÓDULO 5: AJUSTES Y RESPALDO (INDEXEDDB)
   ========================================================= */
(function initModuloAjustes() {
    const btnAbrir = document.getElementById('btn-ajustes');
    const btnVolver = document.getElementById('btn-ajustes-volver');
    const inputDescanso = document.getElementById('ajuste-descanso-seg');
    const previewDescanso = document.getElementById('ajuste-descanso-preview');
    const inputSonido = document.getElementById('ajuste-sonido');

    const btnExportar = document.getElementById('btn-exportar-json');
    const btnImportar = document.getElementById('btn-importar-json');
    const inputArchivo = document.getElementById('input-importar-json');
    const elStatus = document.getElementById('backup-status');

    function formatearMMSS(seg) {
        const s = Math.max(10, Math.min(600, parseInt(seg, 10) || 180));
        const mins = String(Math.floor(s / 60)).padStart(2, '0');
        const segs = String(s % 60).padStart(2, '0');
        return `${mins}:${segs}`;
    }

    function mostrarEstado(texto, esError = false) {
        elStatus.textContent = texto;
        elStatus.style.color = esError ? '#FF6B6B' : 'var(--accent-secondary)';
    }

    function abrirAjustes() {
        const data = window.AppStorage.cargarDatos();
        const ajustes = data.ajustes || { descansoSeg: 180, sonido: true };

        inputDescanso.value = ajustes.descansoSeg || 180;
        previewDescanso.textContent = formatearMMSS(inputDescanso.value);
        inputSonido.checked = ajustes.sonido !== false;
        elStatus.textContent = '';

        window.navegarA('mod-ajustes');
    }

    // Guardar tiempo de descanso en IndexedDB
    inputDescanso.addEventListener('change', async () => {
        const valor = Math.max(10, Math.min(600, parseInt(inputDescanso.value, 10) || 180));
        inputDescanso.value = valor;
        previewDescanso.textContent = formatearMMSS(valor);

        const data = window.AppStorage.cargarDatos();
        if (!data.ajustes) data.ajustes = {};
        data.ajustes.descansoSeg = valor;

        await window.AppStorage.guardarDatos({ ajustes: data.ajustes });
    });

    // Guardar preferencia de sonido en IndexedDB
    inputSonido.addEventListener('change', async () => {
        const data = window.AppStorage.cargarDatos();
        if (!data.ajustes) data.ajustes = {};
        data.ajustes.sonido = inputSonido.checked;

        await window.AppStorage.guardarDatos({ ajustes: data.ajustes });
    });

    // Exportar respaldo completo en JSON (incluye días, ajustes y sesiones con pesos)
    btnExportar.addEventListener('click', () => {
        const data = window.AppStorage.cargarDatos();
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);

        const fecha = new Date().toISOString().slice(0, 10);
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.download = `appgym-respaldo-${fecha}.json`;
        document.body.appendChild(enlace);
        enlace.click();
        document.body.removeChild(enlace);
        URL.revokeObjectURL(url);

        mostrarEstado('Respaldo JSON descargado correctamente.');
    });

    // Importar respaldo desde JSON hacia IndexedDB
    btnImportar.addEventListener('click', () => {
        inputArchivo.value = '';
        inputArchivo.click();
    });

    inputArchivo.addEventListener('change', (e) => {
        const archivo = e.target.files[0];
        if (!archivo) return;

        const lector = new FileReader();
        lector.onload = async (ev) => {
            try {
                const parsed = JSON.parse(ev.target.result);
                if (!parsed || !parsed.dias || !parsed.dias['1']) {
                    mostrarEstado('El archivo no es un respaldo válido de AppGym.', true);
                    return;
                }

                mostrarEstado('Restaurando datos en IndexedDB...');
                await window.AppStorage.guardarDatos(parsed);

                if (window.ModInicio) window.ModInicio.render();
                abrirAjustes();
                mostrarEstado('Datos restaurados correctamente.');
            } catch (err) {
                mostrarEstado('Error al leer o guardar el archivo JSON.', true);
            }
        };
        lector.readAsText(archivo);
    });

    // Conectar botón de engrane en Módulo 1 y botón Volver
    if (btnAbrir) btnAbrir.addEventListener('click', abrirAjustes);
    if (btnVolver) {
        btnVolver.addEventListener('click', () => {
            if (window.ModInicio) window.ModInicio.render();
            window.navegarA('mod-inicio');
        });
    }

    window.ModAjustes = { abrir: abrirAjustes };
})();
/* =========================================================
   FIN JS MÓDULO 5
   ========================================================= */