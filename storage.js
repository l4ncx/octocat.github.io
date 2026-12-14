/* =========================================================
   STORAGE CON INDEXEDDB + RESPALDO JSON (OFFLINE-FIRST)
   ========================================================= */
(function initIndexedDBStorage() {
    const DB_NAME = 'AppGymDB';
    const DB_VERSION = 1;
    const FALLBACK_KEY = 'appgym_fallback_v1';

    const DEFAULT_DIAS = {
        '1': { id: '1', nombre: 'Lunes', musculos: '', ejercicios: [] },
        '2': { id: '2', nombre: 'Martes', musculos: '', ejercicios: [] },
        '3': { id: '3', nombre: 'Miércoles', musculos: '', ejercicios: [] },
        '4': { id: '4', nombre: 'Jueves', musculos: '', ejercicios: [] },
        '5': { id: '5', nombre: 'Viernes', musculos: '', ejercicios: [] },
        '6': { id: '6', nombre: 'Sábado', musculos: '', ejercicios: [] },
        '0': { id: '0', nombre: 'Domingo', musculos: '', ejercicios: [] }
    };

    const DEFAULT_AJUSTES = {
        descansoSeg: 180,
        sonido: true
    };

    let dbInstance = null;
    let cacheEstado = {
        schemaVersion: 2,
        ajustes: structuredClone(DEFAULT_AJUSTES),
        dias: structuredClone(DEFAULT_DIAS),
        sesiones: []
    };

    function abrirDB() {
        return new Promise((resolve, reject) => {
            if (dbInstance) return resolve(dbInstance);
            if (!('indexedDB' in window)) return reject(new Error('IndexedDB no disponible'));

            const req = indexedDB.open(DB_NAME, DB_VERSION);

            req.onupgradeneeded = (event) => {
                const db = event.target.result;

                if (!db.objectStoreNames.contains('dias')) {
                    db.createObjectStore('dias', { keyPath: 'id' });
                }
                if (!db.objectStoreNames.contains('ajustes')) {
                    db.createObjectStore('ajustes', { keyPath: 'id' });
                }
                if (!db.objectStoreNames.contains('sesiones')) {
                    const storeSesiones = db.createObjectStore('sesiones', {
                        keyPath: 'id',
                        autoIncrement: true
                    });
                    storeSesiones.createIndex('fecha', 'fecha', { unique: false });
                    storeSesiones.createIndex('diaId', 'diaId', { unique: false });
                }
            };

            req.onsuccess = (event) => {
                dbInstance = event.target.result;
                resolve(dbInstance);
            };

            req.onerror = () => reject(req.error);
        });
    }

    function guardarFallback() {
        try {
            localStorage.setItem(FALLBACK_KEY, JSON.stringify(cacheEstado));
        } catch (e) {}
    }

    function cargarFallback() {
        try {
            const raw = localStorage.getItem(FALLBACK_KEY);
            if (!raw) return;
            const parsed = JSON.parse(raw);
            if (parsed.dias) cacheEstado.dias = { ...structuredClone(DEFAULT_DIAS), ...parsed.dias };
            if (parsed.ajustes) cacheEstado.ajustes = { ...structuredClone(DEFAULT_AJUSTES), ...parsed.ajustes };
            if (Array.isArray(parsed.sesiones)) cacheEstado.sesiones = parsed.sesiones;
        } catch (e) {}
    }

    function ejecutarTransaccion(storeNames, mode, callback) {
        return abrirDB().then((db) => new Promise((resolve, reject) => {
            const tx = db.transaction(storeNames, mode);
            let resultado;

            tx.oncomplete = () => {
                guardarFallback();
                resolve(resultado);
            };
            tx.onerror = () => reject(tx.error);
            tx.onabort = () => reject(tx.error || new Error('Transacción abortada'));

            resultado = callback(tx);
        })).catch((err) => {
            guardarFallback();
            return typeof callback.fallback === 'function' ? callback.fallback(err) : undefined;
        });
    }

    function sincronizarDesdeDB() {
        return abrirDB().then((db) => new Promise((resolve) => {
            const tx = db.transaction(['dias', 'ajustes', 'sesiones'], 'readonly');

            tx.objectStore('dias').getAll().onsuccess = (e) => {
                const rows = e.target.result || [];
                if (rows.length > 0) {
                    const mapa = structuredClone(DEFAULT_DIAS);
                    rows.forEach((d) => { mapa[String(d.id)] = d; });
                    cacheEstado.dias = mapa;
                }
            };

            tx.objectStore('ajustes').get('config').onsuccess = (e) => {
                if (e.target.result && e.target.result.valor) {
                    cacheEstado.ajustes = {
                        ...structuredClone(DEFAULT_AJUSTES),
                        ...e.target.result.valor
                    };
                }
            };

            tx.objectStore('sesiones').getAll().onsuccess = (e) => {
                cacheEstado.sesiones = e.target.result || [];
            };

            tx.oncomplete = () => {
                guardarFallback();
                resolve(cacheEstado);
            };
            tx.onerror = () => resolve(cacheEstado);
        })).catch(() => {
            cargarFallback();
            return cacheEstado;
        });
    }

    function persistirDiaEnDB(diaObj) {
        guardarFallback();
        return ejecutarTransaccion('dias', 'readwrite', (tx) => {
            tx.objectStore('dias').put(diaObj);
            return diaObj;
        });
    }

    function persistirAjustesEnDB(ajustesObj) {
        guardarFallback();
        return ejecutarTransaccion('ajustes', 'readwrite', (tx) => {
            tx.objectStore('ajustes').put({ id: 'config', valor: ajustesObj });
            return ajustesObj;
        });
    }

    function insertarSesionEnDB(sesionObj) {
        guardarFallback();
        return ejecutarTransaccion('sesiones', 'readwrite', (tx) => {
            const req = tx.objectStore('sesiones').add(sesionObj);
            req.onsuccess = () => {
                sesionObj.id = req.result;
                guardarFallback();
            };
            return sesionObj;
        });
    }

    function formatearTiempo(segundosTotales) {
        const mins = Math.floor(segundosTotales / 60);
        const segs = Math.round(segundosTotales % 60);
        return `${mins}m ${segs}s`;
    }

    function construirEstadoCompatible() {
        const diasCompat = {};
        Object.keys(DEFAULT_DIAS).forEach((k) => {
            const d = cacheEstado.dias[k] || DEFAULT_DIAS[k];
            const histDia = cacheEstado.sesiones
                .filter((s) => String(s.diaId) === k)
                .map((s) => ({
                    fecha: s.fechaIso || s.fecha,
                    duracionSegundos: s.duracionSegundos,
                    ejerciciosRealizados: s.ejerciciosRealizados || []
                }));
            diasCompat[k] = {
                nombre: d.nombre,
                musculos: d.musculos || '',
                ejercicios: d.ejercicios || [],
                historial: histDia
            };
        });

        return {
            schemaVersion: 2,
            ajustes: { ...cacheEstado.ajustes },
            dias: diasCompat,
            sesiones: [...cacheEstado.sesiones]
        };
    }

    function cargarDatos() {
        return construirEstadoCompatible();
    }

    async function guardarDatos(data) {
        if (!data || typeof data !== 'object') return;

        if (data.ajustes) {
            cacheEstado.ajustes = { ...structuredClone(DEFAULT_AJUSTES), ...data.ajustes };
            await persistirAjustesEnDB(cacheEstado.ajustes);
        }

        if (data.dias) {
            const promesasDias = [];
            Object.keys(DEFAULT_DIAS).forEach((k) => {
                if (data.dias[k]) {
                    const actualizado = {
                        id: k,
                        nombre: data.dias[k].nombre || DEFAULT_DIAS[k].nombre,
                        musculos: data.dias[k].musculos || '',
                        ejercicios: Array.isArray(data.dias[k].ejercicios) ? data.dias[k].ejercicios : []
                    };
                    cacheEstado.dias[k] = actualizado;
                    promesasDias.push(persistirDiaEnDB(actualizado));
                }

                // Migra historial heredado (v1) si el JSON importado trae historial por día
                if (Array.isArray(data.dias[k]?.historial) && !Array.isArray(data.sesiones)) {
                    data.dias[k].historial.forEach((h) => {
                        const fIso = h.fecha || new Date().toISOString();
                        const fObj = new Date(fIso);
                        const fechaLocal = Number.isNaN(fObj.getTime())
                            ? fIso.slice(0, 10)
                            : `${fObj.getFullYear()}-${String(fObj.getMonth() + 1).padStart(2, '0')}-${String(fObj.getDate()).padStart(2, '0')}`;
                        cacheEstado.sesiones.push({
                            fecha: fechaLocal,
                            fechaIso: fIso,
                            diaId: k,
                            diaNombre: data.dias[k].nombre || DEFAULT_DIAS[k].nombre,
                            musculos: data.dias[k].musculos || '',
                            duracionSegundos: Math.max(1, Math.round(h.duracionSegundos || 1)),
                            ejerciciosRealizados: h.ejerciciosRealizados || []
                        });
                    });
                }
            });
            await Promise.all(promesasDias);
        }

        if (Array.isArray(data.sesiones)) {
            cacheEstado.sesiones = data.sesiones;
            guardarFallback();
            await ejecutarTransaccion('sesiones', 'readwrite', (tx) => {
                const store = tx.objectStore('sesiones');
                store.clear();
                data.sesiones.forEach((s) => store.add(s));
            });
        } else if (Array.isArray(cacheEstado.sesiones) && cacheEstado.sesiones.length > 0) {
            guardarFallback();
            await ejecutarTransaccion('sesiones', 'readwrite', (tx) => {
                const store = tx.objectStore('sesiones');
                store.clear();
                cacheEstado.sesiones.forEach((s) => store.add(s));
            });
        }
    }

    function obtenerDia(dayId) {
        const key = String(dayId);
        const d = cacheEstado.dias[key] || DEFAULT_DIAS[key];
        const historial = cacheEstado.sesiones
            .filter((s) => String(s.diaId) === key)
            .map((s) => ({
                fecha: s.fechaIso || s.fecha,
                duracionSegundos: s.duracionSegundos,
                ejerciciosRealizados: s.ejerciciosRealizados || []
            }));
        return {
            nombre: d.nombre,
            musculos: d.musculos || '',
            ejercicios: d.ejercicios || [],
            historial
        };
    }

    async function actualizarMusculos(dayId, textoMusculos) {
        const key = String(dayId);
        if (!cacheEstado.dias[key]) return;
        cacheEstado.dias[key].musculos = textoMusculos.trim();
        await persistirDiaEnDB(cacheEstado.dias[key]);
    }

    async function agregarEjercicio(dayId, nombre, series, reps, peso = 0, rpe = '') {
        const key = String(dayId);
        if (!cacheEstado.dias[key]) return;
        cacheEstado.dias[key].ejercicios.push({
            id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
            nombre: nombre.trim(),
            series: parseInt(series, 10),
            reps: String(reps).trim(),
            ultimoPeso: Number(peso) || 0,
            rpe: rpe !== '' && rpe !== null ? String(rpe).trim() : ''
        });
        await persistirDiaEnDB(cacheEstado.dias[key]);
    }

    async function eliminarEjercicio(dayId, index) {
        const key = String(dayId);
        if (!cacheEstado.dias[key]) return;
        cacheEstado.dias[key].ejercicios.splice(index, 1);
        await persistirDiaEnDB(cacheEstado.dias[key]);
    }

    async function moverEjercicio(dayId, index, direccion) {
        const key = String(dayId);
        const lista = cacheEstado.dias[key]?.ejercicios;
        if (!lista) return;
        const nuevoIndex = index + direccion;
        if (nuevoIndex < 0 || nuevoIndex >= lista.length) return;
        const [item] = lista.splice(index, 1);
        lista.splice(nuevoIndex, 0, item);
        await persistirDiaEnDB(cacheEstado.dias[key]);
    }

    async function registrarSesionCompletada(dayId, duracionSegundos, ejerciciosRealizados = []) {
        const key = String(dayId);
        const dia = cacheEstado.dias[key];
        if (!dia) return null;

        const ahora = new Date();
        const fechaLocal = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}-${String(ahora.getDate()).padStart(2, '0')}`;

        const sesion = {
            fecha: fechaLocal,
            fechaIso: ahora.toISOString(),
            diaId: key,
            diaNombre: dia.nombre,
            musculos: dia.musculos || '',
            duracionSegundos: Math.max(1, Math.round(duracionSegundos)),
            ejerciciosRealizados
        };

        cacheEstado.sesiones.push(sesion);
        await insertarSesionEnDB(sesion);
        return sesion;
    }

    function obtenerPromedioDia(dayId) {
        const key = String(dayId);
        const sesionesDia = cacheEstado.sesiones.filter((s) => String(s.diaId) === key);
        if (sesionesDia.length === 0) return null;
        const suma = sesionesDia.reduce((acc, s) => acc + (s.duracionSegundos || 0), 0);
        return formatearTiempo(suma / sesionesDia.length);
    }

    function obtenerSesionesPorFecha(fechaYYYYMMDD) {
        return cacheEstado.sesiones.filter((s) => s.fecha === fechaYYYYMMDD);
    }

    window.navegarA = function (idModulo) {
        document.querySelectorAll('.screen').forEach(sec => sec.classList.remove('active'));
        const destino = document.getElementById(idModulo);
        if (destino) destino.classList.add('active');
    };

    cargarFallback();
    sincronizarDesdeDB().then(() => {
        if (window.ModInicio && typeof window.ModInicio.render === 'function') {
            window.ModInicio.render();
        }
    });

    window.AppStorage = {
        cargarDatos,
        guardarDatos,
        obtenerDia,
        actualizarMusculos,
        agregarEjercicio,
        eliminarEjercicio,
        moverEjercicio,
        registrarSesionCompletada,
        formatearTiempo,
        obtenerPromedioDia,
        obtenerSesionesPorFecha,
        sincronizarDesdeDB
    };
})();
