/**
 * SmartStuffing Pro — Base de datos logística
 * -------------------------------------------
 * Especificaciones de referencia de contenedores ISO y pallets estándar.
 *
 * Unidades:
 *   - Dimensiones internas (l, w, h): centímetros
 *   - Payload (carga útil máxima) y tara: kilogramos
 *   - vol (capacidad cúbica interna): metros cúbicos
 *
 * Fuente: dimensiones nominales típicas publicadas por las navieras para
 * equipos ISO de uso general. Los valores reales pueden variar levemente
 * según el fabricante del contenedor.
 */

/** @type {Object.<string, {l: number, w: number, h: number, payload: number, vol: number, name: string}>} */
const DB_CONTAINERS = {
    '20STD': { l: 589,  w: 235, h: 239, payload: 28200, vol: 33.2, name: "20' Dry" },
    '40STD': { l: 1203, w: 235, h: 239, payload: 28800, vol: 67.7, name: "40' Dry" },
    '40HC':  { l: 1203, w: 235, h: 269, payload: 28600, vol: 76.4, name: "40' High Cube" }
};

/**
 * Unidades de manejo (handling units).
 * `tare` es el peso propio del pallet vacío; `h` es la altura de la base.
 * @type {Object.<string, {l: number, w: number, h: number, tare: number, isPallet: boolean}>}
 */
const DB_PALLETS = {
    'none':     { l: 0,   w: 0,   h: 0,  tare: 0,  isPallet: false },
    'euro':     { l: 120, w: 80,  h: 15, tare: 25, isPallet: true },
    'american': { l: 120, w: 100, h: 15, tare: 30, isPallet: true }
};
