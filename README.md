# SmartStuffing Pro — Simulador de Llenado de Contenedores

Simulador web interactivo de llenado (*stuffing*) de contenedores ISO para comercio internacional. Calcula cuántas unidades de un producto caben en un contenedor, identifica la restricción activa (volumen o peso) y proyecta el plan de estiba en un plano 2D.

Proyecto académico desarrollado con **HTML, CSS y JavaScript puros** (sin frameworks ni dependencias), pensado como material de estudio y práctica para cursos de logística y comercio internacional.

> **Demo en vivo:** [https://dsscx-ui.github.io/container-loading-mvp/](https://dsscx-ui.github.io/container-loading-mvp/)
> (requiere GitHub Pages activado en la rama `main`, carpeta raíz)

## Capturas de pantalla

| Modo claro | Modo oscuro |
| --- | --- |
| ![Simulación en modo claro](docs/capturas/simulacion-claro.png) | ![Simulación en modo oscuro](docs/capturas/simulacion-oscuro.png) |

## Funcionalidades

- **3 tipos de contenedor ISO:** 20' Dry Standard, 40' Dry Standard y 40' High Cube.
- **3 unidades de manejo:** carga suelta (*floor loaded*), europallet (120 × 80 cm) y pallet americano (120 × 100 cm).
- **KPIs operativos** con indicadores semicirculares: factor volumétrico y aprovechamiento del payload.
- **Análisis inteligente:** diagnóstico en lenguaje natural del escenario (carga densa, voluminosa, estiba óptima o capacidad insuficiente).
- **Proyección de estiba 2D** (vista superior) en canvas, con posición de puertas y espacio residual.
- **Modo claro / oscuro** persistente e interfaz adaptable a móviles.

## Uso

No requiere instalación ni servidor:

1. Descarga o clona el repositorio: `git clone https://github.com/DsscX-ui/container-loading-mvp.git`
2. Abre `index.html` en cualquier navegador moderno.
3. Configura el contenedor, la unidad de manejo y los datos del *master carton* (dimensiones en cm, peso en kg, cantidad).
4. Presiona **Ejecutar Simulación**.

## Marco teórico

### Datos de los contenedores

Dimensiones internas nominales y carga útil de referencia usadas por el simulador (`js/data.js`). Los valores reales pueden variar levemente según el fabricante del equipo:

| Contenedor | Largo (cm) | Ancho (cm) | Alto (cm) | Payload (kg) | Capacidad (m³) |
| --- | ---: | ---: | ---: | ---: | ---: |
| 20' Dry Standard | 589 | 235 | 239 | 28 200 | 33.2 |
| 40' Dry Standard | 1203 | 235 | 239 | 28 800 | 67.7 |
| 40' High Cube | 1203 | 235 | 269 | 28 600 | 76.4 |

| Unidad de manejo | Huella (cm) | Altura base (cm) | Tara (kg) |
| --- | --- | ---: | ---: |
| Europallet | 120 × 80 | 15 | 25 |
| Pallet americano | 120 × 100 | 15 | 30 |

### Modelo de cálculo

El simulador usa un **modelo de estiba en grilla ortogonal por capas**:

**1. Unidades por capa.** Se evalúan las dos orientaciones ortogonales de la caja (o del pallet dentro del contenedor) y se elige la que acomoda más unidades:

```
u_capa = max( ⌊L/l⌋ × ⌊W/w⌋ ,  ⌊L/w⌋ × ⌊W/l⌋ )
```

donde `L × W` es el plano disponible (pallet o piso del contenedor) y `l × w` la huella de la unidad.

**2. Capas apilables.** Se apilan capas completas hasta agotar la altura interna, con una holgura operativa (2 cm en carga suelta; base de pallet + 5 cm en carga paletizada):

```
capas = ⌊(H_interna − holgura) / h_caja⌋
```

**3. Restricción por peso (payload).** La cantidad geométricamente posible se reduce hasta que el peso bruto total (carga + tara de pallets) no exceda la carga útil máxima del contenedor:

```
peso_total = n_cajas × peso_caja + n_pallets × tara ≤ payload
```

**4. KPIs del escenario:**

```
Factor volumétrico (%) = (volumen ocupado / capacidad cúbica) × 100
Payload (%)            = (peso bruto total / carga útil máxima) × 100
```

El semáforo de los indicadores marca **verde** por debajo de 85 %, **ámbar** entre 85 % y 95 % y **rojo** desde 95 %.

### Limitaciones del modelo

Este es un simulador con fines educativos; simplifica deliberadamente la realidad operativa:

- La estiba es una **grilla uniforme**: todas las unidades comparten orientación por capa, sin patrones mixtos, entrelazados (*interlocking*) ni rotación 3D de la caja.
- No considera distribución de peso por eje, centro de gravedad ni trincado de la carga.
- No modela restricciones de apilamiento por resistencia del embalaje (*stacking strength*).
- Las dimensiones de contenedores son nominales; para operaciones reales debe verificarse el equipo asignado por la naviera.

Por lo tanto, **los resultados son referenciales y no reemplazan un plan de estiba certificado**.

## Estructura del proyecto

```
├── index.html               Página principal de la aplicación
├── css/
│   └── styles.css           Estilos (temas claro/oscuro, layout, KPIs)
├── js/
│   ├── data.js              Base de datos de contenedores ISO y pallets
│   └── app.js               Motor de cálculo, dashboard y render 2D
├── docs/
│   └── capturas/            Capturas de pantalla para la documentación
├── smartstuffing_pro.html   Versión original de una sola página (referencia histórica)
├── LICENSE                  Licencia MIT
└── README.md
```

## Trabajo futuro

- Vista lateral (perfil) del contenedor con capas apiladas.
- Exportación del plan de estiba a PDF/CSV.
- Patrones de estiba mixtos y comparación automática entre contenedores.
- Soporte para múltiples SKU en un mismo contenedor.

## Uso académico y contribuciones

Este proyecto puede usarse y adaptarse libremente con fines educativos (licencia [MIT](LICENSE)). Si lo usas en un trabajo de curso, se agradece citar el repositorio. Las mejoras vía *pull request* son bienvenidas: aportes de compañeros de carrera, correcciones al modelo o nuevas funcionalidades.
