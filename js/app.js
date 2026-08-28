/**
 * SmartStuffing Pro — Lógica de aplicación
 * ----------------------------------------
 * Módulos internos:
 *   1. Tema claro/oscuro (persistido en localStorage)
 *   2. Referencias al DOM
 *   3. Motor de cálculo de estiba (algoritmo de grilla por capas)
 *   4. Actualización del dashboard (gauges, KPIs, consola)
 *   5. Render 2D del plano de estiba (canvas)
 *
 * Requiere que `js/data.js` (DB_CONTAINERS, DB_PALLETS) se cargue antes.
 */

/* =========================================
   1. TEMA CLARO / OSCURO
   ========================================= */
const toggleSwitch = document.querySelector('.theme-switch input[type="checkbox"]');
const currentTheme = localStorage.getItem('theme');

if (currentTheme) {
    document.documentElement.setAttribute('data-theme', currentTheme);
    if (currentTheme === 'dark') toggleSwitch.checked = true;
}

function switchTheme(e) {
    const theme = e.target.checked ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
    // Redibujar el canvas con los colores del nuevo tema
    if (lastSimData) drawAdvancedCanvas(lastSimData.cont, lastSimData.itemDim, lastSimData.grid, lastSimData.items);
}
toggleSwitch.addEventListener('change', switchTheme);

/* =========================================
   2. REFERENCIAS AL DOM
   ========================================= */
const ui = {
    contType: document.getElementById('containerType'),
    palType: document.getElementById('palletType'),
    boxL: document.getElementById('boxL'),
    boxW: document.getElementById('boxW'),
    boxH: document.getElementById('boxH'),
    boxWeight: document.getElementById('boxWeight'),
    boxQty: document.getElementById('boxQty'),
    btnSim: document.getElementById('btnSimulate'),
    btnReset: document.getElementById('btnReset'),
    console: document.getElementById('smartConsole'),
    kpiVolText: document.getElementById('kpiVolText'),
    kpiWeightText: document.getElementById('kpiWeightText'),
    kpiUnits: document.getElementById('kpiUnits'),
    kpiFormat: document.getElementById('kpiFormat'),
    gaugeVol: document.getElementById('gaugeVol'),
    gaugeWeight: document.getElementById('gaugeWeight'),
    canvas: document.getElementById('cargoCanvas'),
    ctx: document.getElementById('cargoCanvas').getContext('2d'),
    mainView: document.getElementById('mainView')
};

/** Última simulación exitosa; se usa para redibujar al cambiar de tema. */
let lastSimData = null;

/* =========================================
   3. MOTOR DE CÁLCULO DE ESTIBA
   ========================================= */

/**
 * Ejecuta la simulación completa de llenado.
 *
 * Modelo simplificado de estiba en grilla:
 *  - Cada capa del piso se llena con el mejor patrón ortogonal
 *    (orientación normal vs. rotada 90°, se elige la que acomoda más unidades).
 *  - Se apilan capas completas hasta agotar la altura interna disponible.
 *  - El resultado se restringe primero por capacidad geométrica y luego
 *    por el payload (peso útil máximo) del contenedor.
 */
function calculateStuffing() {
    ui.mainView.classList.add('is-processing');

    setTimeout(() => {
        const cont = DB_CONTAINERS[ui.contType.value];
        const pal = DB_PALLETS[ui.palType.value];
        const box = {
            l: parseFloat(ui.boxL.value), w: parseFloat(ui.boxW.value),
            h: parseFloat(ui.boxH.value), wt: parseFloat(ui.boxWeight.value)
        };
        const qtyDemanded = parseInt(ui.boxQty.value);

        if (!validateInputs(box, qtyDemanded)) {
            ui.mainView.classList.remove('is-processing');
            return;
        }

        let loadedBoxes = 0, loadedPallets = 0, totalWeight = 0;
        let itemTypeForFloor = '';
        let itemDimensions = { l: 0, w: 0 };
        let gridPattern = { rows: 0, cols: 0 };

        if (pal.isPallet) {
            // --- Carga paletizada ---
            // Cajas por capa sobre el pallet: se prueba la caja en orientación
            // normal (b1) y rotada 90° (b2) y se toma el mejor patrón.
            const b1 = Math.floor(pal.l / box.l) * Math.floor(pal.w / box.w);
            const b2 = Math.floor(pal.l / box.w) * Math.floor(pal.w / box.l);
            const bLayer = Math.max(b1, b2);

            if (bLayer === 0) {
                setSmartMessage('Incompatibilidad Geométrica: El empaque excede la huella del pallet seleccionado.', 'err');
                ui.mainView.classList.remove('is-processing');
                return;
            }

            // Capas apilables: altura interna menos base del pallet y 5 cm de holgura.
            const layers = Math.floor((cont.h - pal.h - 5) / box.h);
            const maxBPP = bLayer * layers;              // cajas por pallet completo
            const pGross = (maxBPP * box.wt) + pal.tare; // peso bruto de un pallet

            // Pallets por piso del contenedor: orientación normal (p1) vs. rotada (p2).
            const p1 = Math.floor(cont.l / pal.l) * Math.floor(cont.w / pal.w);
            const p2 = Math.floor(cont.l / pal.w) * Math.floor(cont.w / pal.l);

            let maxPallets = 0;
            if (p1 >= p2) {
                maxPallets = p1;
                gridPattern = { rows: Math.floor(cont.l / pal.l), cols: Math.floor(cont.w / pal.w) };
                itemDimensions = { l: pal.l, w: pal.w };
            } else {
                maxPallets = p2;
                gridPattern = { rows: Math.floor(cont.l / pal.w), cols: Math.floor(cont.w / pal.l) };
                itemDimensions = { l: pal.w, w: pal.l };
            }

            const pNeeded = Math.ceil(qtyDemanded / maxBPP);
            loadedPallets = Math.min(pNeeded, maxPallets);

            // Restricción por payload: se retiran pallets hasta cumplir el peso útil.
            while ((loadedPallets * pGross) > cont.payload && loadedPallets > 0) loadedPallets--;

            loadedBoxes = loadedPallets * maxBPP;
            if (loadedBoxes > qtyDemanded) loadedBoxes = qtyDemanded;
            totalWeight = (loadedBoxes * box.wt) + (loadedPallets * pal.tare);
            itemTypeForFloor = 'pallets';

        } else {
            // --- Carga suelta (floor loaded) ---
            const opt1 = Math.floor(cont.l / box.l) * Math.floor(cont.w / box.w);
            const opt2 = Math.floor(cont.l / box.w) * Math.floor(cont.w / box.l);

            let bLayer = 0;
            if (opt1 >= opt2) {
                bLayer = opt1;
                gridPattern = { rows: Math.floor(cont.l / box.l), cols: Math.floor(cont.w / box.w) };
                itemDimensions = { l: box.l, w: box.w };
            } else {
                bLayer = opt2;
                gridPattern = { rows: Math.floor(cont.l / box.w), cols: Math.floor(cont.w / box.l) };
                itemDimensions = { l: box.w, w: box.l };
            }

            // Capas apilables con 2 cm de holgura superior.
            const layers = Math.floor((cont.h - 2) / box.h);
            const maxBoxes = bLayer * layers;
            loadedBoxes = Math.min(qtyDemanded, maxBoxes);

            // Restricción por payload.
            while ((loadedBoxes * box.wt) > cont.payload && loadedBoxes > 0) loadedBoxes--;
            totalWeight = loadedBoxes * box.wt;
            itemTypeForFloor = 'cajas';
        }

        // --- KPIs ---
        // Factor volumétrico: volumen ocupado por la carga / capacidad cúbica.
        const boxVolM3 = (box.l * box.w * box.h) / 1000000;
        const effectiveVolM3 = pal.isPallet ?
            loadedPallets * ((pal.l * pal.w * (pal.h + (Math.floor((cont.h - pal.h) / box.h) * box.h))) / 1000000) :
            loadedBoxes * boxVolM3;

        const volPct = Math.min((effectiveVolM3 / cont.vol) * 100, 100);
        const weightPct = (totalWeight / cont.payload) * 100;
        const floorItems = itemTypeForFloor === 'pallets' ? loadedPallets :
            Math.ceil(loadedBoxes / Math.floor((cont.h - (pal.isPallet ? pal.h : 0)) / box.h));

        // Guardar para redibujar al cambiar de tema
        lastSimData = { cont, itemDim: itemDimensions, grid: gridPattern, items: floorItems };

        updateDashboard(volPct, weightPct, loadedBoxes, qtyDemanded, loadedPallets, itemTypeForFloor);
        generateSmartAnalysis(volPct, weightPct, loadedBoxes, qtyDemanded, cont.name);
        drawAdvancedCanvas(cont, itemDimensions, gridPattern, floorItems);

        ui.mainView.classList.remove('is-processing');

    }, 300); // Retardo breve para dar sensación de procesamiento
}

/**
 * Valida las entradas del formulario antes de simular.
 * @param {{l:number,w:number,h:number,wt:number}} box Dimensiones y peso de la caja.
 * @param {number} qty Cantidad demandada.
 * @returns {boolean} `true` si los datos son válidos.
 */
function validateInputs(box, qty) {
    const values = [box.l, box.w, box.h, box.wt, qty];
    if (values.some(v => !Number.isFinite(v))) {
        setSmartMessage('Error de Validación: Dimensiones, peso o cantidad incompletos.', 'err');
        return false;
    }
    if (values.some(v => v <= 0)) {
        setSmartMessage('Error de Validación: Todos los valores deben ser mayores que cero.', 'err');
        return false;
    }
    return true;
}

/* =========================================
   4. ACTUALIZACIÓN DEL DASHBOARD
   ========================================= */

/**
 * Actualiza un gauge semicircular SVG.
 * @param {SVGPathElement} svgElement Trazo del valor.
 * @param {HTMLElement} textElement Texto porcentual asociado.
 * @param {number} percent Valor en porcentaje (se limita a 0–100).
 */
function updateGauge(svgElement, textElement, percent) {
    const val = Math.max(0, Math.min(100, percent));
    // 125.6 = longitud del arco semicircular con r=40
    const offset = 125.6 - (125.6 * (val / 100));

    svgElement.style.strokeDashoffset = offset;
    textElement.textContent = val.toFixed(1) + '%';

    // Semáforo: verde < 85 % <= ámbar < 95 % <= rojo
    const style = getComputedStyle(document.body);
    let color = style.getPropertyValue('--status-ok');
    if (val >= 95) color = style.getPropertyValue('--status-err');
    else if (val >= 85) color = style.getPropertyValue('--status-warn');

    svgElement.style.stroke = color;
}

/**
 * Refresca gauges y tarjetas KPI con los resultados de la simulación.
 */
function updateDashboard(vPct, wPct, boxes, demanded, pallets, type) {
    updateGauge(ui.gaugeVol, ui.kpiVolText, vPct);
    updateGauge(ui.gaugeWeight, ui.kpiWeightText, wPct);

    ui.kpiUnits.innerHTML = `${boxes}<span class="units-total">/${demanded}</span>`;

    if (type === 'pallets') {
        ui.kpiFormat.innerHTML = `Estructurado en <strong>${pallets} Pallets</strong>`;
    } else {
        ui.kpiFormat.innerHTML = 'Carga Suelta (Floor Loaded)';
    }
}

/**
 * Muestra un mensaje en la consola de análisis con el color de estado.
 * @param {string} msg Mensaje (admite HTML simple).
 * @param {'info'|'ok'|'warn'|'err'} [type='info'] Severidad.
 */
function setSmartMessage(msg, type = 'info') {
    const style = getComputedStyle(document.body);
    let color = style.getPropertyValue('--primary');
    if (type === 'err') color = style.getPropertyValue('--status-err');
    if (type === 'warn') color = style.getPropertyValue('--status-warn');
    if (type === 'ok') color = style.getPropertyValue('--status-ok');

    ui.console.style.borderLeftColor = color;
    ui.console.innerHTML = msg;
}

/**
 * Interpreta los KPIs y genera un diagnóstico operativo en lenguaje natural.
 */
function generateSmartAnalysis(vPct, wPct, loaded, demanded, contName) {
    if (loaded < demanded) {
        const reason = wPct >= 99 ? 'exceso de peso (Payload)' : 'limitación volumétrica';
        setSmartMessage(`<strong>⚠️ Capacidad Insuficiente:</strong>&nbsp;Solo se acomodaron ${loaded} unidades debido a ${reason}. Se requiere un equipo adicional o evaluar un ${contName === "20' Dry" ? "40' Dry" : "High Cube"}.`, 'err');
        return;
    }

    if (wPct >= 95 && vPct < 70) {
        setSmartMessage(`<strong>⚖️ Carga Densa (Deadweight):</strong>&nbsp;Límite de Payload alcanzado (${wPct.toFixed(1)}%). Existe un alto volumen vacío, pero ingresar más carga excedería las normas de tránsito.`, 'warn');
    } else if (vPct >= 90 && wPct < 60) {
        setSmartMessage('<strong>📦 Carga Voluminosa:</strong>&nbsp;Excelente aprovechamiento del factor de estiba sin comprometer la capacidad de peso del chasis.', 'ok');
    } else if (vPct > 85 && wPct > 85) {
        setSmartMessage('<strong>⭐ Estiba Óptima:</strong>&nbsp;Balance perfecto entre volumen y peso. Alta rentabilidad del flete.', 'ok');
    } else {
        setSmartMessage(`<strong>ℹ️ Plan Viable:</strong>&nbsp;Escenario simulado con éxito. Queda margen operativo seguro (Espacio: ${(100 - vPct).toFixed(1)}%, Peso: ${(100 - wPct).toFixed(1)}%).`, 'info');
    }
}

/* =========================================
   5. RENDER 2D DEL PLANO DE ESTIBA
   ========================================= */

/**
 * Dibuja la vista superior (top-down) del contenedor con la primera capa
 * de unidades estibadas, usando los colores del tema activo.
 * @param {{l:number,w:number}} cont Dimensiones internas del contenedor (cm).
 * @param {{l:number,w:number}} itemDim Huella de la unidad estibada (cm).
 * @param {{rows:number,cols:number}} grid Patrón de grilla (filas a lo largo, columnas a lo ancho).
 * @param {number} totalItems Unidades a dibujar en el piso.
 */
function drawAdvancedCanvas(cont, itemDim, grid, totalItems) {
    const ctx = ui.ctx;
    const cvsW = ui.canvas.width;
    const cvsH = ui.canvas.height;

    ctx.clearRect(0, 0, cvsW, cvsH);

    const padding = 30;
    const scale = Math.min((cvsW - padding * 2) / cont.l, (cvsH - padding * 2) / cont.w);
    const contPxL = cont.l * scale;
    const contPxW = cont.w * scale;
    const startX = (cvsW - contPxL) / 2;
    const startY = (cvsH - contPxW) / 2;

    const style = getComputedStyle(document.body);
    const colorBorder = style.getPropertyValue('--border-color').trim();
    const colorDoor = style.getPropertyValue('--status-err').trim();
    const boxFill = style.getPropertyValue('--box-fill').trim();
    const boxStroke = style.getPropertyValue('--box-stroke').trim();

    // 1. Base del contenedor
    ctx.fillStyle = style.getPropertyValue('--bg-panel');
    ctx.fillRect(startX, startY, contPxL, contPxW);

    // Paredes del contenedor (trazo grueso)
    ctx.strokeStyle = colorBorder;
    ctx.lineWidth = 4;
    ctx.strokeRect(startX, startY, contPxL, contPxW);

    // Puertas (lado derecho, en rojo distintivo)
    ctx.fillStyle = colorDoor;
    ctx.fillRect(startX + contPxL - 6, startY + 2, 6, contPxW - 4);

    // Línea central (ayuda visual)
    ctx.beginPath();
    ctx.setLineDash([5, 5]);
    ctx.moveTo(startX, startY + contPxW / 2);
    ctx.lineTo(startX + contPxL, startY + contPxW / 2);
    ctx.strokeStyle = 'rgba(100,100,100,0.2)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.setLineDash([]);

    // 2. Mercancía con profundidad (sombra)
    const itemPxL = itemDim.l * scale;
    const itemPxW = itemDim.w * scale;
    let drawn = 0;

    ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 2;

    for (let c = 0; c < grid.rows; c++) {
        for (let r = 0; r < grid.cols; r++) {
            if (drawn >= totalItems) break;

            const x = startX + (c * itemPxL);
            const yOffset = (contPxW - (grid.cols * itemPxW)) / 2;
            const y = startY + yOffset + (r * itemPxW);

            // Degradado con acabado metálico/industrial
            const grad = ctx.createLinearGradient(x, y, x + itemPxL, y + itemPxW);
            grad.addColorStop(0, boxFill);
            grad.addColorStop(1, boxStroke);

            ctx.fillStyle = grad;
            ctx.fillRect(x + 2, y + 2, itemPxL - 4, itemPxW - 4);

            // Borde sin sombra (realce)
            ctx.shadowColor = 'transparent';
            ctx.strokeStyle = 'rgba(255,255,255,0.2)';
            ctx.lineWidth = 1;
            ctx.strokeRect(x + 2, y + 2, itemPxL - 4, itemPxW - 4);

            // Restaurar sombra para la siguiente unidad
            ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';

            drawn++;
        }
    }

    ctx.shadowColor = 'transparent';

    // Etiquetas de orientación
    ctx.fillStyle = style.getPropertyValue('--text-muted');
    ctx.font = "600 11px 'Inter', system-ui";
    ctx.fillText('FONDO (FRONT WALL)', startX - 20, startY - 10);
    ctx.fillText('PUERTAS (DOORS)', startX + contPxL - 80, startY - 10);
}

/* =========================================
   INICIALIZACIÓN Y EVENTOS
   ========================================= */

/** Restablece el formulario y todos los indicadores a su estado inicial. */
function resetForm() {
    ui.boxL.value = ''; ui.boxW.value = ''; ui.boxH.value = '';
    ui.boxWeight.value = ''; ui.boxQty.value = '';

    updateGauge(ui.gaugeVol, ui.kpiVolText, 0);
    updateGauge(ui.gaugeWeight, ui.kpiWeightText, 0);
    ui.kpiUnits.innerHTML = '0<span class="units-total">/0</span>';
    ui.kpiFormat.innerHTML = 'Cajas Sueltas';

    setSmartMessage('Escenario reiniciado. Ingrese nuevos parámetros logísticos.', 'info');
    ui.ctx.clearRect(0, 0, ui.canvas.width, ui.canvas.height);
    lastSimData = null;
}

// Estado inicial de los gauges
updateGauge(ui.gaugeVol, ui.kpiVolText, 0);
updateGauge(ui.gaugeWeight, ui.kpiWeightText, 0);

ui.btnSim.addEventListener('click', calculateStuffing);
ui.btnReset.addEventListener('click', resetForm);
