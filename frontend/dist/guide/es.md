# OpenDraw 2.0.0 · Manual ilustrado

## Primeros pasos y espacio de trabajo

<a id="guide-01"></a>

### Primer dibujo

Use Windows 10/11 x64 y Microsoft Edge WebView2. Descomprima todo y ejecute `OpenDraw.exe`. Puede configurar las asociaciones después. Los clientes de IA usan la edición MCP. Los orbitales locales requieren `OpenDraw-3D` y `OpenDraw-xTB`.

![① Estructura　② Más　③ Panel de nomenclatura　④ Propiedades　⑤ Estilo del documento　⑥ ±](figs/es/overview.webp)

Abra `aspirin.chemdoc` con `Ctrl+O`. Pulse `V` y haga doble clic en un enlace para seleccionar la molécula. Compare los nombres chino e inglés en ③ y compruebe la fórmula C₉H₈O₄ en ④. Guarde una copia de práctica con `Ctrl+Shift+S`.

#### Elija una tarea

- [Flechas y condiciones](#guide-17) → [Rutas de varias etapas](#guide-62) → [Estilos de revistas](#guide-22) → [Exportar una figura](#guide-34)
- [Corchetes, orbitales y formas](#guide-60) → [Color, grupos y escala](#guide-61)
- [Comparar los dos nombres](#guide-24) → [Registros y campos](#guide-31) → [Intercambiar estructuras](#guide-35)
- [Buscar subestructuras](#guide-43) → [Esqueleto y grupos R](#guide-45) → [Balance y rendimiento](#guide-47)
- [Predecir desplazamientos de RMN](#guide-49) → [Medir y exportar picos](#guide-50) → [Patrón isotópico](#guide-52)
- [Conectar un cliente MCP](#guide-39) → [Nomenclatura por lotes](#guide-40)

- **Primeros pasos y espacio de trabajo**　[Personalizar espacio de trabajo](#guide-89)
- **Importación y bibliotecas locales**　[Extraer estructura de imagen](#guide-75) · [Biblioteca local de compuestos](#guide-76) · [Biblioteca local de reacciones](#guide-99)
- **Dibujo y edición de estructuras**　[Unidades de repetición](#guide-79) · [Edición precisa](#guide-91) · [Quiralidad axial, helicoidal y planar](#guide-92) · [Diseño de polímeros](#guide-94)
- **Texto, disposición y estilos**　[Inclinar una estructura en la página](#guide-55) · [Organizar estructuras en cuadrícula](#guide-56) · [Gestionar guías](#guide-78) · [Diseños alternativos](#guide-90) · [Unificar estilo de figura](#guide-93)
- **Nomenclatura química**　[Localizadores y grupos](#guide-77)
- **Propiedades, registros y series**　[Calcular por proporción](#guide-64) · [Tabla de sustituyentes](#guide-65) · [Alinear y comparar esqueletos](#guide-66) · [Fichas de compuestos](#guide-70) · [Enumeración y filtrado](#guide-80) · [Diferencias estructurales](#guide-95) · [Datos de átomos](#guide-96) · [Series de compuestos](#guide-97) · [Exportar figuras y tablas de una serie](#guide-98)
- **Reacciones, rutas y estequiometría**　[Revisar ruta de reacción](#guide-67) · [Cantidades por etapa](#guide-81) · [Reparto y comparación de rutas](#guide-100)
- **RMN y espectrometría de masas**　[Espectros medidos](#guide-71) · [Desdoblamiento de primer orden](#guide-72) · [Simulación de espín](#guide-84) · [Comparar espectros de RMN](#guide-101)
- **Propiedades en disolución y fotofísica**　[Disociación y reparto](#guide-73) · [Emisión y cromaticidad](#guide-85) · [Ajuste de tiempos de vida](#guide-86) · [Rendimiento cuántico relativo](#guide-87) · [Stern–Volmer](#guide-88) · [Predecir pKₐ, log S y estructura fina isotópica](#guide-102) · [Asignar espectros](#guide-103)
- **Confórmeros 3D y química computacional**　[Confórmeros 3D](#guide-74) · [Orbitales moleculares](#guide-83) · [Gaussian y ORCA](#guide-104)
- **Exportación, Office y MCP**　[Exportar ZIP](#guide-68) · [Historial local](#guide-69) · [Comparar al volver a abrir](#guide-82) · [Guardar copia compatible](#guide-105)

> [!TIP]
> Vuelva a abrir el manual en **Ayuda → Manual ilustrado…**. Puede buscar texto y hacer clic en las figuras para ampliarlas. Véanse también [Pestañas, idioma y aspecto](#guide-53) y [Actualizaciones](#guide-54).

<a id="guide-02"></a>

### Dibujar anisol

Cree un dibujo con `Ctrl+N`. Trace primero un enlace y cambie su extremo libre por un grupo metoxi.

1. Sitúe el puntero en una zona vacía, pulse `B` y haga clic para colocar el benceno. Compruebe que el anillo de seis miembros tenga tres enlaces dobles alternos.
2. Vuelva al espacio vacío y pulse `1` para elegir el enlace sencillo. Haga clic en un vértice de la derecha para extender un enlace hacia fuera.

![① B → 1　② Enter → OMe](figs/anisole.webp)

![COc1ccccc1](figs/anisole2.webp)
3. Apunte al **extremo exterior** y teclee `Enter` → `OMe` → `Enter`. El metilo debe unirse al anillo por el oxígeno. Si OMe sustituye a un átomo del anillo, deshaga con `Ctrl+Z` y pruebe en el extremo libre.
4. Pulse `V` y haga doble clic en un enlace del anillo. Compruebe C₇H₈O a la derecha. **Estructura → Grupos abreviados → Expandir abreviaturas** muestra el enlace O–C. Use `Ctrl+Z` para recuperar la abreviatura.

> [!TIP]
> Si `B` introduce Br, el puntero estaba en un átomo. Deshaga y vaya a un espacio vacío.

#### Comprobar el nombre chino

Con toda la molécula seleccionada, haga clic derecho en una zona vacía del marco y elija **Generar nombre en chino**. Compruebe **甲氧基苯** (metoxibenceno) bajo la estructura y `COc1ccccc1` en **Datos químicos**.

<a id="guide-03"></a>

### Nombrar una estructura

![① Generar nombre en chino　② Generar nombre en inglés　③ Más opciones de nomenclatura　④ Panel de nomenclatura](figs/es/context.webp)

1. Pulse `V`. Haga doble clic en un enlace o trace un marco alrededor de la estructura. Haga clic derecho **en un espacio vacío de la selección**. En el enlace se abre su menú de edición.
2. Elija ① **Generar nombre en chino** / ② **Generar nombre en inglés**. El nombre aparece bajo la estructura. Para tener ambos, vuelva a seleccionar la estructura y ejecute el otro comando.
3. Para compararlos antes de la inserción, pulse `Ctrl+K`. Sin selección, se examina todo el lienzo.

#### Consultar un nombre específico

- Seleccione un solo componente cargado completo y elija ③ **Más opciones de nomenclatura → Ver nombres de iones…**. En un ion complejo, incluya todos los ligandos unidos al centro.
- Para una estructura bioquímica compatible, elija **Más opciones de nomenclatura → Ver nombres bioquímicos…** y después **Copiar nombre en chino** / **Copiar nombre en inglés**. Para insertar el nombre, cambie el método de nomenclatura en ④. Véanse [Azúcares, péptidos y nucleósidos](#guide-27) y [Si falta un nombre](#guide-28).

> [!TIP]
> Todos los comandos están también en **Estructura**. Antes de nombrar una sal, agrupe el componente principal y los contraiones en un registro y compruebe las cargas y la proporción. Véase [Sales y agrupación](#guide-32).

<a id="guide-04"></a>

### Archivos y pestañas

![① Abrir…　② Historial y recuperación　③ Importar　④ Biblioteca local　⑤ Exportar…　⑥ Preferencias…](figs/es/file.webp)

1. Pulse `Ctrl+O` y mantenga Ctrl para seleccionar `aspirin.chemdoc` y `figure-text.chemdoc`. Cada archivo se abre en una pestaña.
2. En `figure-text`, guarde como `route-practice.chemdoc` con `Ctrl+Shift+S`. Pase el puntero sobre la pestaña para ver la ruta. `Ctrl+S` guardará en el nuevo archivo.
3. Edite el texto. Un punto indica cambios hasta que pulse `Ctrl+S`. Avance con `Ctrl+Tab` y vuelva con `Ctrl+Shift+Tab`. Cada pestaña conserva selección, vista e historial.

| Tarea | Procedimiento |
| --- | --- |
| Nuevo | `Ctrl+N` o +. Con el foco en las pestañas, use ←/→ o Home/End para ir a los extremos. Hasta 32 por ventana normal. |
| Ctrl+Shift+L | Busque un archivo. Arrastre las pestañas para ordenarlas. Véase [Pestañas, idioma y aspecto](#guide-53). |
| Archivo → Archivos recientes | Ocho archivos. Las pestañas abiertas conservan los cambios. Solo lectura. Ctrl+S puede pedir un destino. «Borrar la lista de recientes y los permisos de lectura previos» conserva los archivos en disco. |
| Arrastrar archivos | Suéltelos en una ventana normal para abrirlos por separado. |
| Archivo → Importar → Importar al lienzo… | Active primero la pestaña de destino. El contenido queda seleccionado para moverlo. Deshaga con `Ctrl+Z`. |
| Cerrar pestaña | ×, clic central o `Ctrl+W`. También Delete con el foco en la pestaña. Al cerrar la última queda un lienzo vacío. |
| Archivo → Salir | Al salir, decida si guarda cada pestaña modificada. Si cancela o falla el guardado, la ventana sigue abierta. |

`Ctrl+S` guarda solo la pestaña actual. Tras abrir MOL, SDF o SMILES, indique una ruta al guardar por primera vez. Después de exportar con `Ctrl+E`, guarde también el `.chemdoc` con estructuras, estilos, textos, flechas, registros y comprobaciones de importación.

Si el archivo en disco cambió o se eliminó, elija **Guardar una copia**, use otro nombre y compare versiones. No se puede sobrescribir el original de otra pestaña.

<a id="guide-05"></a>

### Recuperación y aplicaciones predeterminadas

1. Si WebView2 se cierra de forma inesperada, pulse **Reintentar** para reiniciar OpenDraw. En una ventana de dibujo normal, elija **Archivo → Historial y recuperación → Recuperar dibujos sin guardar…** o pulse **Ver…** en el aviso de inicio.
2. Identifique la copia por la hora, la miniatura y el número de átomos, textos y flechas. **Cerrado sin guardar** incluye los dibujos descartados a propósito. Si aparece **Puede estar abierto en otra ventana**, revise primero la ventana original.
3. **Restaurar** abre una copia sin guardar en otra pestaña. Revise los últimos cambios y guárdela con otro nombre mediante `Ctrl+Shift+S`. En objetos de Office, compruebe también la última versión integrada en Word o PowerPoint.
4. Tras verificar la copia, use **Eliminar** para borrar una sola. **Eliminar las demás copias** indica cuántas se borrarán y, al confirmar, elimina todas las que no estén en uso.

Los cambios actualizan la copia local. Tras unos 10 minutos más de edición se inicia otra. Se suelen conservar 30 días, hasta 20 en total y 6 por sesión de un documento. Las copias activas están protegidas. Al guardar se borra la copia automática correspondiente. Tras un fallo pueden faltar los últimos cambios. Si falla la copia automática, guarde enseguida un nuevo archivo nativo y compruébelo. Si falta espacio, se conserva la copia anterior sin los últimos cambios.

#### Definir aplicaciones predeterminadas

![① Formato　② Definir aplicaciones predeterminadas　③ Volver a comprobar](figs/es/files.webp)

Abra **Archivo → Preferencias… → Aplicaciones predeterminadas…**. Se preselecciona `.chemdoc` y puede añadir MOL (`.mol`), SDF (`.sdf`, `.sd`), SMILES (`.smi`, `.smiles`). Pulse **Definir aplicaciones predeterminadas**. Si se abre la configuración de Windows, elija OpenDraw. Vuelva, pulse **Volver a comprobar** y compruebe **Se abre con esta aplicación** en cada fila.

En **¿No aparece OpenDraw?** puede registrarlo para todos si la cuenta en uso tiene permisos de administrador y OpenDraw está en una carpeta local protegida. Confirme la aplicación predeterminada en Windows. Puede cerrar el aviso inicial. El doble clic en Office se activa aparte en [Editar en Word o PowerPoint](#guide-37).

<a id="guide-53"></a>

### Pestañas, idioma y aspecto

![Buscar archivo abierto](figs/es/switcher.webp)

![Idioma de la interfaz](figs/es/languages.webp)

#### Editar varios dibujos

- Pulse `Ctrl+Shift+L` y escriba parte del nombre o de la ruta. Elija con ↑ o ↓. Intro abre y Esc cancela. Una marca señala el archivo actual y un punto los cambios sin guardar.
- Arrastre las pestañas o enfóquelas y pulse `Ctrl+Shift+←` o `Ctrl+Shift+→`. Desplace la barra si no caben. El botón central cierra la pestaña.
- Para añadir estructuras desde **Archivo**, cambiar y guardar, vea [Archivos y pestañas](#guide-04).

#### Idioma de la interfaz

En **Ver → Idioma de la interfaz / Language…** elija un idioma. Los menús, paneles y el manual integrado se actualizan. La selección se conserva.

Los nombres de compuestos siguen disponibles en chino e inglés. Se conservan los textos del dibujo, nombres de archivo y de plantillas personales y campos de registro.

En `OpenDraw-Manual.html` cambie texto, pies y capturas desde la navegación. Todos los capítulos están en diez idiomas.

Al iniciar por primera vez se usa el primer idioma compatible del sistema o, en su defecto, el inglés. Su elección tiene prioridad.

#### Preferencias

Use `Ctrl+,` o **Archivo → Preferencias…** para el idioma, los atajos de átomos y **Mis abreviaturas**. La ventana independiente permite configurar aplicaciones predeterminadas y edición con doble clic en Word / PPT.

El aspecto claro es el predeterminado. Active **Modo oscuro** aquí o en **Ver**. Marque **Mantener el lienzo blanco** para revisar los colores sobre blanco. La copia, la impresión y la exportación conservan los colores originales.

<a id="guide-54"></a>

### Actualizaciones

En una ventana normal de dibujo elija **Ayuda → Actualización…**. La versión actual aparece bajo el título.

![① Modo de actualización　② Comprobar　③ Actualizaciones y privacidad](figs/es/updater.webp)

| ① Modo de actualización | Funcionamiento |
| --- | --- |
| Solo manual | Opción predeterminada. Pulse ② para consultar las versiones estables de GitHub. Si hay una nueva, elija **Descargar actualización**. |
| Comprobar y avisar automáticamente | Comprueba una vez al día con el programa abierto. Decida si descargar al recibir el aviso. |
| Descargar e instalar al salir | Descarga y verifica la actualización. Puede cancelar aquí la instalación antes de salir. |

1. Cuando esté lista, guarde los dibujos y cierre las demás ventanas de OpenDraw, los editores integrados en Office y los servidores MCP.
2. Salga normalmente. Tras la instalación, abra desde la carpeta original y compruebe la versión.
3. Si los archivos cambiaron o falta el manifiesto firmado, abra **Versiones**. Extraiga el paquete completo en otra carpeta vacía. Conserve los originales y sus dibujos.

Consulte ③ para el uso de red. La consulta omite estructuras, nombres de archivo y rutas locales. La instalación automática acepta paquetes firmados de la misma edición y guarda una copia anterior.

<a id="guide-89"></a>

### Personalizar espacio de trabajo

![① Espacio de trabajo　② Barra de herramientas　③ Buscar comando　④ Atajo adicional　⑤ Aplicar](figs/es/guide-workspace.webp)

1. Abra **Ver → Espacio de trabajo → Personalizar espacio de trabajo…**. En ① elija Dibujo, Síntesis, Análisis o Publicación. Configure el panel, la rueda y el botón central.

2. ② muestra la barra. Busque en ③ y marque las herramientas. Pulse × para quitarlas. Elija un atajo libre en ④ y pulse ⑤. Use **Restaurar valores predeterminados** para restablecer la configuración.

## Importación y bibliotecas locales

<a id="guide-06"></a>

### Importar estructuras

Abra con `Ctrl+O` o añada al dibujo con **Archivo → Importar → Importar al lienzo…**. Ambas opciones admiten `.chemdoc`, MOL, SDF / SD, SMI / SMILES, RXN, `.inchi` y `.txt` con SMILES o InChI. Consulte también [Importar SMILES de reacción y archivos RXN](#guide-57) y [Abrir y revisar archivos de ChemDraw](#guide-58). En escritorio, el límite por archivo leído o documento nativo guardado es de 64 MiB. Si falla la codificación, guarde otra copia en UTF-8 o UTF-16 con BOM desde la aplicación de origen. Conserve el original para detectar pérdidas.

![① SMILES / InChI　② Ayuda de entrada　③ Importar](figs/es/import.webp)

**Importar dos compuestos.** En una página en blanco, pulse `Ctrl+I` o elija **Archivo → Importar → Importar SMILES o InChI…**. Pegue ambas líneas y pulse **Importar**.

```text
CCO EtOH-01
CC(=O)Oc1ccccc1C(=O)O ASA-01
```

Inicie cada línea con una estructura y, opcionalmente, un espacio y el nombre del registro. `Shift+Enter` añade una línea y `Enter` confirma. `@`, `@@`, `/`, `\` indican la estereoquímica. RDKit genera las coordenadas 2D localmente. Seleccione la segunda estructura completa y compruebe `ASA-01` y C₉H₈O₄ a la derecha. Corrija las líneas no válidas y reintente. Si se está cargando el motor, espere un momento.

**InChI estándar.** Pruebe el etanol por separado con `InChI=1S/C2H6O/c1-2-3/h3H,2H2,1H3`. Un identificador por línea, hasta 64 por lote y 32 768 caracteres por línea. Se reconstruyen y verifican sin conexión. Si uno falla, no se añade ninguno. Corrija las líneas indicadas. InChIKey no sustituye al identificador. La normalización puede cambiar el dibujo y la posición de los protones.

**MOL y SDF.** Se leen V2000 y V3000. Una tabla de conexiones MOL puede contener varios iones de una sal. SDF se lee por registros y conserva nombres y campos válidos. Los omitidos no se dibujan. **Detalles** muestra número original, nombre disponible y motivo de los 8 primeros. Si falla un registro único, se conserva el dibujo.

Los átomos y enlaces de consulta, mapeos, grupos S complejos o atributos no admitidos pueden impedir la importación MOL/SDF. Exporte una copia 2D concreta con cargas, H explícitos, isótopos, cuñas y geometría de dobles enlaces. Las imágenes no se abren como estructuras. Los archivos ChemDraw `.cdx` y `.cdxml` se abren directamente, véase [Abrir y revisar archivos de ChemDraw](#guide-58).

<a id="guide-07"></a>

### Comprobar la importación

![① Por revisar　② Localizar en el lienzo　③ Marcar como revisado](figs/es/check.webp)
![Revisar estructura](figs/es/structure-check.webp)

1. Abra **Estructura → Revisar importación…**. El número entre paréntesis indica los pendientes. También puede seleccionar la estructura marcada y pulsar **Detalles** a la derecha. [Copia 3D](#guide-117)
2. En **Por revisar**, lea el origen y el aviso. **Localizar en el lienzo** selecciona la estructura. Compare con el archivo o un dibujo verificado y haga las correcciones necesarias.
3. Vuelva y pulse **Marcar como revisado** o **Revisado** a la derecha. Para revisar de nuevo, elija **Todo → Marcar para revisión**. Solo se muestran los primeros 200 elementos. **Marcar todo como revisado** incluye los pendientes ocultos.

| Aviso | Qué verificar |
| --- | --- |
| N–H deducido o incierto | N unido a H, órdenes de enlace aromáticos y tautómero. La fórmula no localiza H. |
| Proyección 3D | Revise cuñas y geometría de dobles enlaces. `Ctrl+Shift+K` ordena en 2D. Guarde el original 3D. |
| Grupo S incompleto | Átomos, puntos de unión, unidades repetitivas y abreviaturas. Volver a exportar no restaura los grupos. |
| Grupos mixtos o relativos | Verifique si se conservaron. AND / OR impide asignar un nombre absoluto único, SMILES ordinario o InChI estándar. Si un archivo antiguo perdió los grupos, las cuñas pueden leerse como absolutas. |

**Revisado** solo cambia el estado. No mueve H, recupera grupos ni demuestra la configuración.

Abra **Estructura → Revisar estructura** mientras dibuja. Pulse un aviso para seleccionar los objetos. Revise primero la valencia y el número de hidrógenos. Compruebe visualmente superposiciones, longitudes, ángulos y orientación de cuñas. El balance usa los coeficientes guardados o 1 por defecto.

<a id="guide-08"></a>

### Buscar una estructura por su nombre

![① Nombre　② Consultar PubChem　③ Buscar e insertar](figs/es/lookup.webp)

1. Pulse `Ctrl+Shift+N` para abrir **Buscar estructura por nombre…**. Escriba en ① un nombre chino o inglés, por ejemplo `2-(乙酰氧基)苯甲酸`. Revise la vista previa local y la fórmula y pulse ③. Si selecciona antes un nombre en el lienzo, el campo se rellena automáticamente. Compruebe las cuñas y los dobles enlaces según R/S y E/Z.
2. `aspirin` y `acetaminophen` se reconocen sin conexión. Active ② para buscar nombres ingleses desconocidos o números CAS como `50-78-2`. En Datos, revise `PUBCHEM_COMPOUND_CID` y `PUBCHEM_IUPAC_NAME` del primer resultado de PubChem. Cancelar detiene la consulta.
3. La entrada da nombre al registro. Compare `3-cyanopyridine 1-oxide` y `pyridine-3-carbonitrile oxide`. La fórmula es la misma. El O se une al N del anillo y al del nitrilo, respectivamente. Revise estereoquímica, sal e hidratación. `Ctrl+Z` deshace la inserción.
4. Tras editar, seleccione un registro obsoleto y pulse **Volver a consultar** para actualizar el CID y el nombre IUPAC disponible. **Quitar datos obsoletos** borra los nombres e identificadores caducados de la consulta. Conserva los nombres manuales y otros campos. Revise los nombres manuales y títulos de origen incierto.
5. Pruebe `Leu-D-Glu-L-aThr-D-Val-Leu` o `cyclo-(Ala-Gly-)`. En `ambo-Ala-Leu`, solo la alanina presenta ambas configuraciones. No se indica la proporción.

> [!WARNING]
> **Red.** Los nombres chinos se procesan localmente. Solo con ② activado se pueden enviar a PubChem nombres ingleses sin resolver o números CAS. Una nueva consulta por estructura envía el SMILES actual. Con muestras confidenciales, deje ② desactivado y evite esta consulta.

<a id="guide-57"></a>

### Importar SMILES de reacción y archivos RXN

Abra `esterification.rsmi` con Ctrl+O o introduzca una reacción por línea con Ctrl+I. Use `reactivos>agentes>productos` y separe los componentes con puntos. Sin agentes, escriba por ejemplo `CCO>>CC=O`. La flecha y las estructuras se editan por separado.

Escriba varias etapas en una línea como `A>agente>B>agente>C`. Las etapas escritas en líneas distintas se enlazan cuando una usa el producto de otra. Ambas se disponen como [ruta](#guide-62).

![① Mapeo original　② Pares de átomos　③ Copiar SMILES de reacción](figs/es/rx-input.webp)

Elija Análisis → Análisis de reacciones → Mapeo de átomos. Consulte los números originales en ①, revise los pares en ② y use ③ para copiar la reacción en un dibujo en blanco.

Se admiten hasta 32 reacciones por importación y 36 componentes por reacción. Con mapeo, el límite es de 84 átomos por lado. Cada número de 1 a 999 solo se usa una vez por lado. El .chemdoc conserva el mapeo original. Las fijaciones manuales duran una sesión.

**Archivos RXN** Abra, arrastre o añada un archivo `.rxn` V2000 o V3000, o pegue el texto `$RXN` en el lienzo. Revise reactivos, productos y agentes sobre la flecha. El límite es de 36 componentes en total y 2048 átomos por función. Corrija en el origen números repetidos o mayores de 999 y discrepancias de elementos. Se omiten las marcas del centro de reacción.

Se admiten archivos MDL RDfile con registros de reacción exclusivamente. Consulte la [sección 67](#guide-96).  Use Ctrl+E y **Archivo de reacción RXN** para exportar un paso completo en modo automático, V2000 o V3000. Para ajustar funciones o pares, exporte desde la [ventana de mapeo](#guide-48). Guarde un `.chemdoc` para conservar textos, cantidades y diseño.

<a id="guide-58"></a>

### Abrir y revisar archivos de ChemDraw

Abra `aspirin.cdxml` con Ctrl+O. Los archivos binarios `.cdx` se abren del mismo modo. Pulse V y haga clic en ①. Compruebe ② en el panel derecho. Auto coloca el trazo corto dentro del anillo de benceno. Puede elegir un lado o centrar el enlace del carbonilo.

![① Enlace doble del anillo　② Posición del enlace doble](figs/es/cdxml.webp)

Se pueden editar estructuras, cuñas, textos, flechas, colores, corchetes, formas, orbitales y enlaces multicéntricos. Las abreviaturas con un solo punto de unión y tabla de conexiones se pueden expandir. Las páginas se apilan en vertical. Un aviso indica lo que se ha simplificado u omitido, como tablas, espectros e imágenes incrustadas. Compare con el original.

Guarde el `.chemdoc` con Ctrl+Shift+S y exporte [CDXML o CDX](#guide-82) con Ctrl+E. Compruebe los pares de átomos de cada paso. Guarde también el SMILES de reacción para conservar los números de mapeo.

Al exportar un fragmento a CDX o CDXML se recalculan los hidrógenos implícitos en los cortes y puede expandirse una abreviatura aislada. Seleccione la molécula entera para conservar todos los enlaces y las etiquetas originales.

Reabra en OpenDraw. Compare el espaciado de los enlaces dobles, el extremo ancho de las cuñas sólidas y rayadas y las condiciones de cada flecha. Cambie un tiempo y pruebe el otro formato. Si las coordenadas exceden el límite de CDX, use CDXML. Revise disposición y enlaces en el programa de destino.

Exporte los registros SDF completos para conservar la declaración de solvato. Una cruz sobre la flecha indica que no hay reacción. Si una etiqueta contradice la estructura, compruebe el número de átomo indicado en el archivo original.

<a id="guide-75"></a>

### Recuperar una estructura incrustada o trazar un esqueleto carbonado

![① Original / Vista previa　② Umbral de detección　③ Elementos, conectividad y órdenes de enlace verificados　④ Insertar estructura](figs/es/image-carbon.webp)

1. Abra `carbon-skeleton.png` mediante **Archivo → Importar → Extraer estructura de imagen**. Compare el original y la vista previa en ①. Si hace falta, encuadre una estructura dejando un margen blanco y ajuste ②.
2. Compruebe el anillo de seis miembros y tres dobles enlaces alternos. Marque ③ y pulse ④. Ejecute **Revisar estructura** y confirme C₆H₆.
3. La estructura incrustada en PNG o SVG tiene prioridad. El lector de dibujos reconoce algunos símbolos químicos. Pulse átomos y enlaces en la vista previa para corregir elementos y órdenes de enlace. Recorte una sola estructura sobre blanco sin cruces ni enlaces estereoquímicos.

> [!WARNING]
> Compare el resultado con la imagen original. Revise en particular los enlaces en cuña, los heteroátomos y las cargas.

<a id="guide-76"></a>

### Biblioteca local de compuestos

![① Añadir estructuras del dibujo　② SMARTS　③ Resultados de búsqueda　④ Insertar estructura](figs/es/compound-library.webp)

1. Abra `series.chemdoc` y quite la selección. En **Archivo → Biblioteca local → Biblioteca local de compuestos**, añada las seis estructuras con ①. También admite archivos y carpetas locales, hasta 5000 entradas.
2. Elija **Subestructura**, escriba `c1ccccc1` en ② y busque. En ③ revise el anillo y las posiciones de sustitución. Verifique la estereoquímica aparte. **Estructuras similares** ordena por similitud de huellas Morgan.
3. Al pulsar ④ se regeneran las coordenadas 2D. El índice guarda identificadores, nombres y nombres de archivo. Conserve los originales. Eliminar una entrada no borra el archivo fuente. Revise las líneas `.smi` omitidas por extensiones incompatibles y los registros SDF incompletos antes de volver a importarlos.

<a id="guide-99"></a>

### Biblioteca local de reacciones

![① Ecuación de reacción　② Vista previa de la estructura　③ Añadir a la biblioteca](figs/es/guide-catalog.webp)

1. Abra `allocation.chemdoc` y **Archivo → Biblioteca local → Biblioteca local de reacciones → Añadir desde el dibujo**. Marque los pasos en ① y revise ②. Para incluir texto de las flechas, marque **Incluir condiciones de la flecha** antes de añadir. Guarde en ③. Los cambios quedan en borrador hasta pulsar ③. Use **Descartar cambios de esta reacción** para descartar los cambios de una reacción o **Cancelar este lote** para descartar el lote.

2. Busque por reactivo, agente o producto. Use **Insertar reacción** para reutilizar y **Guardar componentes** para guardar componentes. **Exportar resultados…** guarda todos los resultados en un ZIP que se recupera con **Importar archivos…**.

## Dibujo y edición de estructuras

<a id="guide-09"></a>

### Herramientas y elementos

**Más** abajo a la izquierda muestra grupos y atajos. Los botones con triángulo recuerdan la última herramienta. Pulse la esquina inferior derecha, haga clic derecho o mantenga 0,4 s. Con el foco, use `↓` o `Alt+Enter`. Al pasar por el lienzo, la barra inferior indica qué hará el clic. `F1` abre **Ayuda → Atajos y controles**.

| Grupo | Herramientas | Uso frecuente |
| --- | --- | --- |
| Selección | Seleccionar / mover (rectángulo), Lazo, Borrador | `V` último modo de selección, `E` borrar |
| Enlaces | Enlace sencillo, Enlace doble, Enlace triple, Cuña sólida, Cuña rayada | `1` · `2` · `3` · `W` · `H` |
| Otros enlaces | Enlace dativo, Enlace rayado paralelo, Enlace ondulado, Enlace grueso, Enlace discontinuo, Doble enlace cruzado | Pulse un enlace para cambiarlo. |
| Cadenas y anillos | Cadena de carbono, Anillo de benceno, Ciclohexano, Ciclopentano, Plantillas de estructuras | `Z` · `B` · `6` · `5` |
| Más anillos | Ciclopropano, Ciclobutano, Cicloheptano, Ciclooctano, [sillas](#guide-10) | `4`, `7`, `8` por tamaño. Sobre un enlace, `V` fusiona un triángulo, `3` crea un enlace triple. |
| Átomo | C, N, O, S, Cl · Más elementos (F, Br, I, P, H, B, Tabla periódica) | Pulse en vacío para colocar o en un átomo para sustituir. Arrastre desde el átomo para unir con enlace simple. |
| Notas | Texto, Carga positiva, Carga negativa, Radical, Flecha, Enlace de hidrógeno | `T` Texto, `A` Flecha de reacción |
| Gráficos | Formas y líneas, Corchetes, Mano alzada, Aspecto del anillo, Orbitales, Símbolos químicos | [Corchetes, orbitales y formas](#guide-60) |

![Más elementos → Tabla periódica](figs/es/table.webp)

<a id="guide-10"></a>

### Atajos según el puntero

Salvo al editar varias etiquetas, apunte al objeto o al espacio vacío para cambiar de herramienta. En campos se edita texto.

| Tecla | Espacio vacío | Sobre un átomo | Sobre un enlace |
| --- | --- | --- | --- |
| `1` `2` `3` | Simple, doble, triple | Simple · carbonilo o acetilo · fenilo | Simple, doble, triple |
| `4`–`8` | Anillo de ese tamaño | `4` Cuña sólida, `5` Cuña rayada, `6` c-C₆H₁₁, `7` c-C₅H₉, `8` =CH₂ | Fusionar ese anillo |
| `9` / `0` | Silla, `9` izquierda arriba, `0` derecha arriba | `9` dos metilos o isopropilo, `0` enlace simple hacia el cierre del anillo | Fusionar la silla en un enlace simple |
| `A` | Flecha de reacción | Fenilo | Fusionar benceno |
| `Z` | Cadena de carbono | Alquinilo | Fusionar ciclopentadieno |
| `B` | Anillo de benceno | Br | Enlace grueso |
| `H` | Cuña rayada | H | Cuña rayada · `Shift+H` Enlace rayado paralelo |
| `W` | Cuña sólida | N | Cuña sólida |
| `V` | Último modo de selección | — | Fusionar un anillo de 3 |
| `D` `Y` | — | `D` → ²H | Discontinuo · ondulado |
| `L` `C` `R` | — | Cl · C · R | Doble a izquierda, centro, derecha |

En un espacio vacío, pulse `9` para **Ciclohexano en silla (izquierda arriba)** o `0` para **Ciclohexano en silla (derecha arriba)** y haga clic. Con enlace simple, haga clic en un carbono para un enlace ecuatorial o arrastre en dirección axial. Con benceno, `Shift` alterna los dobles enlaces.

**Sobre un átomo** · `Q X Shift+C Shift+N` → O, X, Cl, Na. `C N O S P F I K` → C, N, O, S, P, F, I, K. `M E` → Me, Et. `Shift` + `P A E O F B S` → Ph, Ac, CO₂Me, OMe, CF₃, B, Si. Las teclas siguen la convención de ChemDraw. Ajustes en [Abreviaturas y teclas propias](#guide-63). Tras sustituir, revise carga, isótopo y número de H fijado.

#### Otros enlaces

![① Enlace rayado paralelo　② Enlace ondulado (configuración incierta)　③ E/Z ?](figs/es/bonds.webp)

Para cambiar un enlace, apunte al centro. Para dibujarlo, elija el tipo y arrastre en la dirección deseada.

<a id="guide-11"></a>

### Enlaces, cadenas y anillos

**Trazar un enlace.** Haga clic en el espacio en blanco para empezar o en un átomo para seguir la dirección propuesta. Al arrastrar, se ajusta a un ángulo local cercano o a pasos de 15°. `Alt` libera el ángulo y `Shift` la longitud. Suelte en un átomo para crear o editar el enlace.

**Orden.** Pulsaciones con **Enlace sencillo** quitan primero el estilo especial y luego alternan 1 → 2 → 3 → 1. Pulse un doble enlace normal con **Enlace doble** o haga clic derecho y elija **Posición del enlace doble → Auto / Centro / Izq. / Der.**. Solo se desplaza la línea paralela.

**Cadena de carbono.** Pulse `Z` sobre un espacio vacío. Arrastre desde allí o desde un átomo. Paso de 15°, `Shift` invierte el zigzag. Para girar, mantenga `Ctrl` desde el inicio o al arrastrar. Retroceda para acortar. Un clic crea 3 enlaces en el vacío o 1 en un átomo. `Alt` + clic repite el último número de carbonos añadidos en esta pestaña.

C≡C–, –C≡C y =C= se alinean. Arrastre al átomo de destino. Si los extremos no encajan, nada cambia. Para evitar átomos o etiquetas, invierta el zigzag o desvíe la cadena. Arrastre con `Alt` para elegir el ángulo.

**Fijar el número de carbonos.** Durante el arrastre normal, mantenga pulsado el botón del ratón y escriba un número de `1` a `200`. Corrija con `Backspace`. Al escribir `12` en un espacio vacío, C₁₂ indica 12 carbonos y 11 enlaces. Desde un átomo, +C₁₂ añade 12 carbonos. Suelte para confirmar o pulse `Esc` para cancelar. El modo de trazado con cambios de dirección no admite cifras.

**Anillos.** Elija un anillo. Al apuntar, revise la vista previa y la barra de estado. Si se solapa, gire o mueva la estructura vecina.

| Destino | Resultado |
| --- | --- |
| Vacío | Colocar aparte. Arrastre para girar, `Alt` libera el paso de 15°. |
| Centro del enlace | Haga clic para compartir el lado o arrastre hacia un lado para ver la fusión. Suelte para colocar. |
| C normal con dos enlaces en un ciclo saturado | La herramienta de ciclo saturado comparte ese C y forma una unión espiro. |
| Heteroátomo, etiqueta de grupo o benceno en C con ≥2 vecinos | Se añade un enlace. Coloque benceno en un vértice del benceno para obtener bifenilo. |

**Unir con un enlace sencillo.** Elija un anillo o una plantilla y haga clic con `Alt` sobre un átomo con valencia disponible. Por ejemplo, use la herramienta de ciclopentano en un vértice del ciclohexano para unir ambos anillos sin compartir el vértice. Para fusionarlos, arrastre desde un enlace hacia el lado deseado. Si quedan separados, amplíe el dibujo y revise la unión.

![① Arrastre desde el centro del enlace　② Revise la vista en azul　③ Suelte para formar naftaleno](figs/drag-ring.webp)

<a id="guide-12"></a>

### Etiquetas y abreviaturas

Pulse `V` y haga doble clic en el átomo, sitúese sobre él y pulse `Enter` o `F2`, o elija **Editar etiqueta…** con el botón derecho. `Enter` confirma y `Esc` cancela. Confirme en blanco para restaurar el carbono del esqueleto. Máximo 200 caracteres por etiqueta.

Con la herramienta de selección, mantenga pulsada Mayús y haga clic en dos carbonos terminales. Seleccione solo átomos. Pulse `N` para nitrógeno o `Shift+O` para OMe. Si un enlace es incompatible, no se cambia nada. `Ctrl+Z` deshace el cambio en ambos sitios.

| Entrada para copiar | Uso |
| --- | --- |
| `13CH3`, `D`, `T` | ¹³CH₃ terminal, deuterio o tritio. |
| `NH3+`, `O-`, `Fe3+` | Fije la cantidad de H y la carga. Revise enlaces vecinos. |
| `OMe`, `CO2Et`, `NHBoc`, `CH2OH`, `B(OH)2`, `PPh3` | Seleccione los grupos reconocidos y use **Estructura → Grupos abreviados → Expandir abreviaturas**. Guarde grupos largos en [Abreviaturas y teclas propias](#guide-63). |
| `R1`, `Ar` | Marcadores genéricos. Los grupos sin definir impiden calcular la masa total y el análisis elemental completo. |
| `[Ar]`, `[Ac]`, `[Pr]`, `[Ts]` | Los corchetes especifican un elemento. `Ac` es acetilo, `[Ac]` actinio. |

Se expanden los sitios válidos seleccionados o todo el dibujo si no hay selección. Los marcadores y el texto libre no dan estructuras definidas.

Para mostrar como Boc un grupo ya dibujado, haga clic derecho en el enlace sencillo que lo une al resto, elija **Identificar grupo terminal…** y [revise la vista previa](#guide-63).

> [!TIP]
> Para números de figura o condiciones, pulse en vacío con **Texto**. La etiqueta del átomo cambia la interpretación de la estructura.

<a id="guide-13"></a>

### Carga, isótopos y radicales

![① Elemento o etiqueta　② Más propiedades del átomo　③ Mostrar símbolo C](figs/es/atom.webp)

Seleccione un átomo, edite **Elem./texto** y pulse `Enter`. Si no ve el panel, active **Ver → Propiedades**. Despliegue **Más propiedades del átomo**.

| Propiedad | Acción |
| --- | --- |
| Carga | Fije con `−2 − 0 + +2`. Ajuste de −8 a +8 con las herramientas de carga o al apuntar con `+` / `=`, `-`. |
| Isótopo | El intervalo 1–999 del número másico solo limita la entrada. En blanco, abundancia natural. |
| Radical | 0, 1 o 2 electrones desapareados. Pulse con la herramienta o use `.` sobre el átomo para 1 → 2 → 0. |
| N.º de H | Vacío para automático, `0` para ningún H. Revise al cambiar el orden de enlace. |
| Pares libres | Elija 0–4 pares o la herramienta de pares en **Símbolos químicos**. Solo visual, no cambia la valencia. |
| Mostrar símbolo C | Para ese carbono. Clic derecho para mostrar o **Ocultar símbolo C**. |

Dos puntos radicalarios en un átomo indican dos electrones desapareados, un triplete en MOL (`RAD=3`). Para un par libre use **Pares libres**. Los puntos no representan un singlete (`RAD=1`). Verifique aparte la multiplicidad de espín molecular, véase [Solvatos y declaraciones](#guide-33).

En selección parcial se separan átomos y enlaces. **Mixto / Varios valores** indica valores distintos. Los cambios afectan a toda la lista. Para la molécula completa, use **Átomos y enlaces → Edición en lote…** y luego **Finalizar edición en lote**. Edite átomos aislados en **Átomos y enlaces**. El marco naranja avisa de valencia. Revise elemento, orden, carga, número de H y puntos de unión.

<a id="guide-14"></a>

### Estereoquímica y coordinación

![① Estereoquímica y trazo　② Posición del enlace doble　③ Eliminar enlace](figs/es/bond.webp)

| Representación | Trazado y comprobación |
| --- | --- |
| Cuña sólida, Cuña rayada | Arrastre desde el centro estereogénico, con el extremo estrecho en el origen. Para convertir, pulse la línea cerca del centro. Repita con la misma herramienta o elija **Invertir cuña** con el botón derecho para invertir. |
| Enlace ondulado (configuración incierta) | Para configuración indefinida en enlace simple. Las rayas paralelas, trazos y líneas gruesas tienen herramientas propias. Todos fijan el orden en uno. |
| Doble enlace cruzado (geometría incierta) | Repita para volver al doble enlace normal. En algunos anillos pequeños y macrociclos conjugados se ve normal. Lea el tipo y la nota a la derecha. |
| Enlace dativo | Arrastre del donante al aceptor. Pulse otra vez o elija **Invertir enlace dativo** con el botón derecho. Una flecha de reacción no une átomos. |

Active **Ver → Visualización de estructuras → Mostrar etiquetas R/S y E/Z**. Coloque **Plantillas de estructuras → Biomoléculas → L-alanina** y busque una S morada en el centro quiral. La asignación depende de RDKit. La falta de marca no descarta estereoisomería.

**Configuración.** Con un H implícito, use una sola cuña. La revisión de estructura localiza las ambigüedades. Al voltear la estructura completa se intercambian cuñas sólidas y rayadas para conservar la configuración. Para el enantiómero, edite los centros y verifíquelos.

Seleccione el origen de la cuña o un centro agrupado. En **Más propiedades del átomo → Configuración** elija **Absoluta / Mezcla (AND) / Relativa (OR)**. Reutilice un grupo de esa molécula o créelo con **Grupo estéreo / Nuevo grupo**. Admite selección múltiple, deshacer y rehacer.

`&1` y `or1` siguen visibles sin R/S. Se numeran desde 1 por molécula y tipo. R en `R &1` solo describe el dibujo. El indicador quiral V2000 en 0 puede producir AND. Verifique la configuración absoluta antes de convertir en bloque. Conserve grupos en `.chemdoc`, V3000 o CDXML.

> [!TIP]
> Las flechas de reacción no contribuyen a la fórmula molecular. Compruebe los enlaces dativos entre dos carbonos aislados. Si dibujó uno por error, selecciónelo y elija **Convertir en flecha de reacción**. Para deshacer, pulse `Ctrl+Z`.

<a id="guide-15"></a>

### Usar o guardar plantillas

1. Abra **Cadenas y anillos → Plantillas de estructuras** a la izquierda. Busque `NDI` y pulse **Diimida de naftaleno (NDI)** o `Enter` para el primer resultado. Se aceptan nombres chinos, ingleses y abreviaturas como `indole` y `THF`. `Esc` borra la búsqueda y al repetir cierra la biblioteca.
2. Pulse en vacío para colocar o arrastre para girar. `V` vuelve a selección.
3. Pase el puntero por un átomo o enlace para ver el resultado. Un carbono terminal puede coincidir con el de la plantilla. En otros sitios puede unirse por enlace simple. Arrastre desde un lado compatible para elegir dónde fusionar. Si el sitio está ocupado, elija otro o coloque la plantilla aparte. Para conservar el carbono terminal, haga clic en él con `Alt` y la plantilla se unirá mediante un enlace sencillo.
4. La estrella superior derecha alterna favoritos. **Recientes** guarda los últimos 12. Con el foco en las categorías, use `←`, `→`, `Home` y `End`.

![① Buscar plantillas　② Seleccionar　③ Guardar como plantilla](figs/es/templates.webp)

![① Nombre de plantilla　② Átomo　③ Guardar plantilla](figs/es/saveTpl.webp)

#### Mis plantillas

1. Haga doble clic en un enlace para la estructura completa o use el lazo para un fragmento. Solo se guardan los átomos seleccionados y sus enlaces internos, sin textos ni flechas aparte.
2. **Estructura → Guardar como plantilla…** / **Plantillas de estructuras → Guardar como plantilla…**
3. Dé un nombre y **pulse el átomo de unión** en la vista previa. Revise el círculo azul, pulse **Guardar plantilla** y úselo desde **Mis plantillas**. Borre desde la miniatura. Si se equivoca, pulse **Deshacer** de inmediato en el aviso.

Límites locales de 200 plantillas, 80 caracteres por nombre, 2000 átomos y 4000 enlaces por plantilla. Grupos estereoquímicos relativos o mixtos, ciertas geometrías de Pt, solvatos declarados y avisos de importación pueden impedir el guardado. Consulte **Estructura → Revisar importación…** y conserve una copia nativa.

<a id="guide-16"></a>

### 100 plantillas incluidas

Busque por categoría en la biblioteca. **Bifenilo** está en **Otros** porque sus dos anillos de benceno se unen por un enlace simple sin compartir arista.

| Categoría de plantilla | Plantilla |
| --- | --- |
| Heterociclos aromáticos (14) | Piridina, Pirimidina, Pirazina, Piridazina, 1,3,5-triazina, Furano, Tiofeno, Pirrol, Imidazol, Pirazol, Oxazol, Tiazol, 1,2,3-triazol, Tetrazol |
| Heterociclos saturados (10) | Piperidina, Pirrolidina, Morfolina, Piperazina, Tetrahidrofurano, Tetrahidropirano, 1,4-dioxano, Oxirano, Azetidina, Tetrahidrotiofeno |
| Anillos fusionados (26) | Naftaleno, Antraceno, Fenantreno, Pireno, Fluoreno, Indeno, Tetralina, Indol, Benzofurano, Benzotiofeno, Bencimidazol, Benzotiazol, Quinolina, Isoquinolina, Quinoxalina, Purina, Carbazol, Acridina, Fenotiazina, Fenoxazina, Dibenzofurano, Dibenzotiofeno, Fenazina, 1,10-Fenantrolina, Perileno, Trifenileno |
| Fluoróforos y colorantes (17) | Cumarina, 1,8-naftalimida, Diimida de naftaleno (NDI), Diimida de perileno (PDI), BODIPY, Fluoresceína (lactona), Fluoresceína (dianión), Rodamina B (lactona), Rodamina B (catión), Rodamina B (zwitterión), Cianidina (catión), Antraquinona, Dicetopirrolopirrol (DPP), Trifenilamina, Tetrafeniletileno, Porfirina, Benzotiadiazol (BTD) |
| Biomoléculas (25) | Glicina, L-alanina, L-fenilalanina, L-cisteína, L-tirosina, L-triptófano, L-lisina, L-prolina, L-arginina, L-asparagina, Ácido L-aspártico, L-glutamina, Ácido L-glutámico, L-histidina, L-isoleucina, L-leucina, L-metionina, L-serina, L-treonina, L-valina, Adenina, Guanina, Citosina, Timina, Uracilo |
| Otros (8) | Adamantano, 18-corona-6, Ciclopentadieno, Norbornano, Decalina, Ciclohexeno, 1,4-ciclohexadieno, Bifenilo |

<a id="guide-60"></a>

### Corchetes, orbitales y formas

![① Unidad repetitiva　② Estado de transición　③ Puente de hidrógeno　④ Enlace multicéntrico　⑤ Orbitales　⑥ Anillo relleno y círculo](figs/objects.webp)

Abra `objects.chemdoc` para probarlos. Estos objetos solo cambian el dibujo, no la fórmula, el nombre ni un archivo MOL. Las herramientas están a la izquierda en el grupo Gráficos. Los puentes de hidrógeno y otras líneas están en el grupo Notas. El pequeño triángulo de un botón [abre](#guide-09) las demás herramientas de su grupo.

| Herramientas | Uso |
| --- | --- |
| Corchetes, paréntesis, llaves | Seleccione la estructura y use Objeto → Añadir corchetes para [ ]ₙ o [ ]‡. También puede pulsar una estructura o trazar un recuadro. Doble clic para el subíndice. Ajuste a la derecha el superíndice, el estilo o un solo lado. |
| Puentes de hidrógeno, conexión discontinua | Arrastre de un átomo a otro |
| Enlace multicéntrico, enlace dativo multicéntrico | Arrastre desde el metal hasta el centro de un anillo o el punto medio de un enlace. El enlace dativo lleva flecha |
| Rectángulo, rectángulo redondeado, elipse, círculo | Arrastre. Shift crea un cuadrado o un círculo y Alt dibuja desde el centro |
| Línea recta, línea discontinua, línea gruesa, línea ondulada, arco | Arrastre del inicio al final. Arrastre el punto medio de un arco para curvarlo |
| Curva libre, curva con flecha, curva cerrada | Dibuje con el botón del ratón pulsado. Los extremos próximos se unen |
| Orbital p, orbital s, orbital híbrido, un solo lóbulo, orbital d, orbital d (z²) | Haga clic en un átomo o arrastre para fijar la dirección. El sombreado y la fase se cambian a la derecha |
| Pares libres, electrón desapareado | Pulse un átomo para fijar la marca. Vuelva a pulsar para añadir pares libres. |
| Más en círculo, menos en círculo, catión radical, anión radical, δ⁺, δ⁻, estado de transición ‡, obelisco † | Haga clic para colocarlos. Los signos en círculo son solo gráficos. Carga positiva y Carga negativa cambian la carga |
| Rellenar anillo, anillo deslocalizado (círculo) | Haga clic dentro del anillo. Otro clic los quita |

Arrastre los cuadrados que rodean una forma seleccionada para cambiar su tamaño y el tirador redondo para girarla. El color, el relleno, el tipo de línea y el grosor se ajustan a la derecha.

> [!NOTE]
> **Electrón desapareado** en un átomo marca un radical y afecta al recuento de hidrógenos y a la exportación MOL. En un espacio vacío es un gráfico.

<a id="guide-63"></a>

### Abreviaturas y teclas propias

![① Abreviatura y lado　② Antes y después　③ Contraer a abreviatura](figs/es/nick.webp)

`Ctrl+I` → `CC(C)(C)OC(=O)N[C@@H](CO)C(=O)OC`

**Identificar un grupo predefinido.** En una amina protegida con Boc, haga clic derecho en el enlace sencillo entre el nitrógeno y el carbono del carbonilo del grupo protector. Elija **Identificar grupo terminal…**. En ① compruebe que figuran Boc, el lado correcto y 7 átomos. Si hay opciones en ambos lados, elija el que le interesa. Compare el punto de unión y las cuñas en ② y pulse ③. `Esc` cancela.

Se reconocen grupos terminales de 2 a 200 átomos con un solo punto de unión. El dibujo se conserva si no se puede verificar la identidad o si se perderían asignaciones de átomos o cantidades. Al expandir el grupo puede cambiar su disposición. Para recuperar las posiciones originales, pulse `Ctrl+Z` de inmediato.

#### Mis abreviaturas

1. Seleccione un sustituyente unido al resto de la molécula por un único enlace sencillo. Elija **Estructura → Grupos abreviados → Contraer a abreviatura…** y compruebe la composición.
2. Escriba un nombre como `OTEG`. Guárdelo en **Mis abreviaturas** para reutilizarlo en otros dibujos. Para reemplazar la selección ahora, marque la opción de contraerla y pulse **Aceptar**.
3. La fórmula, la masa y el SMILES usan el grupo completo. **Estructura → Grupos abreviados → Expandir abreviaturas** recupera la estructura. El dibujo guarda las definiciones para abrirlo en otros equipos.

En **Estructura → Grupos abreviados → Mis abreviaturas…** consulte o elimine las abreviaturas guardadas. Para un grupo aislado, dibuje una `R` en el punto de unión y seleccione todo el grupo antes de contraerlo.

Ayuda → Personalizar atajos de átomos muestra las letras que actúan sobre un átomo. Haga clic en «Añadir tecla», pulse `T`, escriba `OTBS` y guarde. Desde entonces `T` coloca esa etiqueta en el átomo situado bajo el puntero. «Restaurar valores predeterminados» deshace todos los cambios. Sin Mayús, `A` añade fenilo y `Z` etinilo. `Shift+A` asigna Ac de forma predeterminada. Puede asignar `Shift+Z`.

<a id="guide-79"></a>

### Unidades de repetición

![① Etiqueta de unidad　② Vista previa　③ Longitud de cadena　④ Insertar copia](figs/es/guide-repeat.webp)

1. Abra `repeat-unit.chemdoc` y elija **Estructura → Diseño de series y polímeros → Unidades de repetición**. Para definir una unidad propia, seleccione los átomos internos de modo que un enlace sencillo cruce cada extremo.
2. Defina etiqueta y conexión en ①. Elija **Copia expandida** en ② e introduzca 3 en ③. Compruebe C₈H₁₈O₃.
3. Pulse ④ para insertar una cadena editable aparte. Se puede expandir una única unidad lineal cabeza-cola entre 1 y 128 veces. Para guardar solo corchetes y etiqueta, vuelva a la vista de la unidad.

<a id="guide-91"></a>

### Edición precisa

![① Fijar orientación　② Vista previa de la estructura　③ Aplicar](figs/es/guide-turn.webp)

`Ctrl+I` → `C[C@@H](O)C(=O)O`

1. Pulse `V` y seleccione un enlace, por ejemplo el que une el estereocentro con el carbono del carboxilo del ácido láctico. También puede usar `Shift` para seleccionar dos átomos de la misma molécula. Pulse `Ctrl+R`, elija **Fijar orientación** en ① e indique 45°. El ángulo se mide en sentido horario desde la horizontal hacia la derecha. La estructura completa gira el ángulo más corto hasta quedar paralela a la dirección elegida. Revise ② y pulse ③.

**Poner enlaces en paralelo.** Haga clic en el enlace de referencia y luego, con `Shift`, en un enlace de cada una de las demás moléculas. Pulse `Ctrl+R` y elija **Paralelo al primer enlace**. Para un giro relativo, seleccione una estructura completa e indique el ángulo en **Girar a la derecha**.

Para girar o invertir la estructura en torno a un átomo, selecciónelo y elija **Objeto → Edición precisa → Transformar alrededor del átomo…**.

2. Con Mayús seleccione dos enlaces simples de sustituyentes y use **Intercambiar sustituyentes…**. Si cambia el sitio, cambia la conectividad. Elija el carbono terminal de un alquilo lineal y fije el número de carbonos en **Ajustar cadena carbonada…**.

3. En **Bloquear y aislar** use **Bloquear selección**, **Desbloquear selección** o **Desbloquear todo**. Tras **Ocultar selección** o **Aislar selección**, vuelva con **Mostrar todos los objetos**.  [Unir dos estructuras](#guide-119)

<a id="guide-119"></a>

### Unir dos estructuras

![① Método　② Vista previa　③ Estructura fija　④ Aplicar](figs/es/guide-join.webp)

1. Pulse `6` y haga clic en dos espacios libres para dibujar dos anillos de seis miembros. Con `V`, seleccione un carbono del primero y, manteniendo `Shift`, otro del segundo. Elija **Unir estructuras…** a la derecha.

2. En ①, **Enlace simple** une los anillos. Con **Fusionar átomos**, el compuesto espiro de ② comparte un carbono. El color azul indica la unión solo en la vista previa. Compruebe la fórmula.

3. La primera estructura queda fija. Cambie el lado fijo con ③ y aplique con ④. `Ctrl+Z` restaura las dos estructuras.

**Fusión por un enlace.** Seleccione un enlace simple en cada anillo. Para obtener naftaleno a partir de dos anillos de benceno, elija un enlace doble de cada uno. Así se respeta la valencia del carbono.

La unión cambia la conectividad. Las marcas estereoquímicas, los bloqueos o los registros vinculados pueden impedirla. Para cambiar la posición, vea [Selección y giro](#guide-120).

<a id="guide-92"></a>

### Quiralidad axial, helicoidal y planar

![① Configuración　② Nombre　③ Aplicar](figs/es/guide-axis.webp)

1. Importe el [6]heliceno con Ctrl+I. Abra **Estructura → Quiralidad axial, helicoidal y planar**, elija P o M en ①, revise ② y pulse ③.

```
c1ccc2c(c1)ccc1ccc3ccc4ccc5ccccc5c4c3c12
```

2. Asigne configuraciones conocidas. También se admiten ciertos alenos, biarilos impedidos y [2.2]paraciclofanos monosustituidos. Borre con **Sin especificar**. Guarde `.chemdoc` o el registro SDF completo.

<a id="guide-94"></a>

### Diseño de polímeros

![① Arquitectura　② Monómero　③ Añadir bloque　④ Copiar　⑤ Insertar estructura](figs/es/guide-chains.webp)

1. Abra **Estructura → Diseño de series y polímeros → Diseño de polímeros**. En ① elija **Copolímero de bloques** con extremos Cl y OH. En ② elija PS y luego PMMA con n y m.

2. Añada bloques con ③. Revise corchetes, extremos y orden. Copie los nombres en ④ e inserte las unidades en ⑤. Para una cadena finita elija **Copia expandida** y longitudes enteras.

## Texto, disposición y estilos

<a id="guide-18"></a>

### Texto y subíndices

![2a (85%)](figs/es/text.webp)

![① Tamaño (pt)　② Interlineado (×)　③ Rotación (°)　④ Formato químico](figs/es/details.webp)

**Editar → Buscar y reemplazar texto…** · `EtOH` → `MeOH`

Pulse `Ctrl+H` para modificar rótulos o condiciones de reacción. Seleccione una flecha para incluir las condiciones asociadas. Cada fila muestra el primer cambio del cuadro de texto y el total de sustituciones. Desmarque las filas que quiera conservar. Deje el reemplazo vacío para eliminar las coincidencias. `Ctrl+Z` deshace el lote entero. Se conservan las etiquetas atómicas, los nombres generados y los registros moleculares.

**Texto**. Pulse `T` y haga clic en vacío. En un átomo se edita la etiqueta. `Enter` añade línea, `Ctrl+Enter` confirma y `Esc` cancela. Reabra con doble clic o con `Enter` o `F2` sobre el texto. Confirmar en blanco lo borra. Editar un nombre generado lo desvincula de la estructura.

**Caracteres seleccionados.** Use **B** (`Ctrl+B`), **I** (`Ctrl+I`), **x²**, **x₂** para negrita, cursiva, superíndice y subíndice. Cambie fuente o color e inserte desde **Símbolos** (α, β, λ, Φ, Å, ±, ×, →, ⇌, ≤, ≥). Se mantiene el texto original y hay vista previa si cabe. Compruebe los índices al confirmar.

Active **Formato químico** a la derecha. Algunos subíndices son automáticos. Use `^` y `_`, con llaves para varios caracteres.

| Texto para copiar | Resultado |
| --- | --- |
| `H2O`, `C6H5OH` | H₂O, C₆H₅OH |
| `SO4^{2-}`, `Fe^{3+}` | SO₄²⁻, Fe³⁺ |
| `λ_{em} = 520 nm` | Solo em en subíndice. |
| `10^{-3} mol L^{-1}` | 10⁻³ mol L⁻¹ |
| Elem./texto · `R^a`, `BAr^F_4` | Automático · `R1`, `CO2Me`, `C1-6alkyl` |

Para conservar el guion bajo, desactive el formato o escriba `\_`. Para texto plano, seleccione solo el texto y elija **Copiar texto** con clic derecho.

**Cuadros completos.** Seleccione uno o varios con `V`. Ajuste tamaño (2–400 pt), fuente, color, interlineado (0,5–5×), ancho (1–10 000 pt), giro (−360° a 360°), negrita, cursiva y alineación izquierda, centro o derecha. Vacíe tamaño y fuente para heredar el estilo, use **Por defecto** para el color y vacíe el ancho para ajustarlo al texto. Un cuadro solo tiene un tirador derecho.

<a id="guide-19"></a>

### Seleccionar y mover

| Objetivo | Acción |
| --- | --- |
| Estructura conectada | `V` y doble clic en el enlace, o clic derecho en átomo o enlace y **Seleccionar estructura completa**. En un átomo de registro, **Seleccionar registro completo** lo incluye entero. |
| Ajustar la selección | Trace un marco en blanco o elija el lazo en el triángulo. `Shift`+clic añade o quita un objeto. Mantenga `Shift` para añadir una zona. `Esc` cancela el lazo. |
| Texto, flechas, enlaces | El marco debe cubrir todo el cuadro de texto, el lazo solo el centro. Incluya ambos extremos de la flecha. Ambos átomos incluyen el enlace. |
| Mover estructura | Sin selección, arrastre un enlace. Con marco, arrastre contenido, interior vacío o borde. |
| Mover un átomo | Quite la selección y arrastre el átomo. Puede fusionarse con uno no adyacente. Observe la indicación del destino. Los conflictos de propiedades impiden la fusión. |
| Mover y copiar | Flechas para mover, `Shift` ×10. Arrastre con `Ctrl` para copiar. `Ctrl+D` repite el desplazamiento. `Ctrl+Z` deshace, `Ctrl+Y` o `Ctrl+Shift+Z` rehace. |

**Recorrer el dibujo sin desplazarlo.** Anule la selección, apunte a un átomo o enlace y use las flechas para pasar de uno a otro. Con `Shift` se avanza entre elementos del mismo tipo y con `Shift+Alt` se salta a un átomo de una estructura cercana. Compruebe el resaltado antes de teclear un elemento o un orden de enlace. Mueva el ratón o pulse `Esc` para salir.

**Eliminar.** `Supr` o `Retroceso` elimina la selección. Sin selección, elimina el objeto bajo el puntero. Al seleccionar un enlace se incluyen los dos átomos. Para romper solo el enlace, haga clic derecho y elija **Eliminar enlace**. Los carbonos aislados sin etiqueta pueden desaparecer. Con `E`, haga clic o arrastre para borrar.

`Esc` cancela el arrastre, quita la selección y vuelve al selector. Cambiar de herramienta también deselecciona. `Ctrl+A` selecciona todo. El clic derecho en vacío ofrece **Pegar** o **Seleccionar todo** y, con selección, **Aplicar estilo de revista · Ordenar estructura · Girar y voltear · Alinear y distribuir · Guardar como plantilla…**. En un enlace tiene prioridad su menú.

![① Arrastre la selección con Ctrl　② Ctrl+D repite la separación](figs/drag-copy.webp)

<a id="guide-120"></a>

### Selección y giro alrededor de un punto

![① Centro de la selección　② Carbono del carbonilo fijo　③ 60° en sentido horario](figs/drag-turn.webp)

1. Abra `aspirin.chemdoc`, pulse `V` y haga doble clic en un enlace. Con `Alt`, arrastre el centro de ① al carbono del carbonilo inferior. Mantenga `Shift` para evitar el ajuste automático.

2. También puede hacer clic en el control de giro y luego en el pivote. Compruebe ②. Arrastre el control hasta 60° como en ③. `Alt` libera el giro y `Esc` lo cancela. Cambiar la selección restablece el centro.

También puede elegir **Estructura → Transformación y perspectiva → Definir centro de rotación** y hacer clic en el lienzo. El comando cambia a **Restablecer centro de rotación**.

3. Seleccione un enlace y pulse `Ctrl+R` para fijar un extremo. Tras girar una molécula entera, seleccione otra y pulse `F4` o elija **Repetir rotación** en el mismo menú. Los atajos personalizados tienen prioridad.

**Selección múltiple.** `Shift` y doble clic añaden o quitan una molécula. Use `Tab` y `Shift+Tab` en el lienzo. Arrastrar entre los marcos no mueve las estructuras.

**Contorno.** El marco y el lazo resaltan los objetos al instante. Mantenga Espacio para mover el contorno. `Esc` conserva la selección anterior. Puede deshacer en un paso el movimiento con una flecha mantenida.

<a id="guide-20"></a>

### Alinear y reorganizar

#### Alinear y distribuir

1. Coloque dos estructuras y una flecha de izquierda a derecha, dejando espacio entre los extremos. Enmarque los tres objetos o añada con `Shift`. Agregue condiciones después.
2. Use **Estructura → Alinear y distribuir → Centrar verticalmente** para alinear los centros horizontalmente y luego **Distribuir horizontalmente**. Los extremos quedan fijos y se igualan los huecos entre bordes. Si se solapan, separe antes los extremos.
3. En columna use **Centrar horizontalmente → Distribuir verticalmente**. También puede alinear a izquierda, derecha, arriba o abajo en **Organizar**. Alinear requiere 2 objetos, distribuir 3. Una estructura conectada parcialmente seleccionada cuenta entera.

#### Girar y voltear · Ordenar estructura

| Control | Ámbito y efecto |
| --- | --- |
| Control circular superior | Pasos de 15° o libre con `Alt`. Para un solo texto, escriba el ángulo a la derecha. |
| Rotación precisa · `Ctrl+R` | Usar un enlace o dos átomos como referencia. Véase [Edición precisa](#guide-91). |
| Cuadrado inferior derecho | Escala proporcional, véase [Color, grupos y escala](#guide-61). |
| Estructura → Transformación y perspectiva → Girar 90° a la derecha / Girar 90° a la izquierda | Selección o, sin ella, todo el dibujo, alrededor de su centro |
| Estructura → Transformación y perspectiva → Voltear horizontalmente / Voltear verticalmente | `Ctrl+Shift+H` / `Ctrl+Shift+V` · Selección o, sin ella, todo el dibujo |
| Estructura → Ordenar estructura | `Ctrl+Shift+K` usa RDKit. Un átomo basta para toda la estructura y pueden moverse otros componentes del registro. Sin selección, todas. Se omiten con motivo los casos sin espacio o que alterarían la estructura. |
| Estructura → Disposición y estilo → Igualar longitudes de enlace | Ajusta la mediana de longitudes al objetivo del documento manteniendo proporciones internas. Puede reiniciar estilos y tamaños locales. Para deformación local pruebe antes la limpieza. |

![Adamantano y fluorenona antes y después del ajuste](figs/cleanup.webp)

Los nombres vinculados siguen a la estructura. Flechas y notas quedan fijas. Aparte los vecinos si falta espacio. `Ctrl+Z` deshace.

<a id="guide-21"></a>

### Vista y propiedades

![Ver](figs/es/view.webp)

![① Nombre del registro　② Girar y voltear　③ Átomos y enlaces](figs/es/name.webp)

- `Ctrl+rueda` amplía en el puntero. En **Ver**, use `Ctrl+=` o `Ctrl+-`. Pulse el porcentaje de la barra de estado para elegir un ajuste o escribir un valor del 5 % al 1600 %.
- `Ctrl+0` ajusta el dibujo, `Ctrl+1` vuelve al 100 % y `Ctrl+2` ajusta la selección. Con **Zoom de área** (`Ctrl+3`), trace un marco o haga clic para duplicar la escala. `Esc` cancela. `Ctrl+4` recupera la vista anterior.
- `Rueda / Shift+rueda` desplaza en vertical u horizontal. Arrastre con Espacio o el botón central para desplazar la vista.
- **Ver** · Colorear átomos, Mostrar CH₃ terminales, Mostrar etiquetas R/S y E/Z, Mostrar numeración de átomos, Cuadrícula, Propiedades. Arrastre el borde junto al lienzo para ajustar el ancho. Haga doble clic para restablecerlo.
- Los números siguen el orden actual, sin indicar localizadores sistemáticos. Cuadrícula, números y marcas estereoquímicas moradas se omiten al exportar imágenes normales. Añada texto para notas permanentes. Alineación y reacciones en [Alinear y organizar una reacción](#guide-59).

**Ver resultados y dibujo.** Arriba a la derecha del análisis elija **Acoplar a la derecha / Acoplar abajo**. Arrastre el separador y haga doble clic para restablecer. Arrastre para desplazarse, use la rueda para ampliar o reducir y haga doble clic para ver todo el dibujo. Pulse otra vez el botón activo para desacoplar.

Al acoplar, localizar resalta temporalmente la estructura. Los datos se conservan y el dibujo se pausa. Al cerrar vuelven la vista y la selección. Se recuerda el acoplamiento para el próximo análisis.

<a id="guide-22"></a>

### Estilos de revistas

![① Estilos de revista　② Comparar estilos　③ Estructuras seleccionadas　④ Aplicar al documento　⑤ Editar ajustes](figs/es/style.webp)

Abra **Archivo → Estilo del documento → Estilos de revista…** para comparar la misma estructura. De ACS 1996 a Nature, el grosor pasa de 0,6 a 0,595 pt y las etiquetas atómicas de 10 a 6 pt. Despliegue **Detalles del estilo** para ver las fuentes. La tabla contiene ajustes del programa. Revise las normas de la revista antes del envío.

| Estilo | Longitud de enlace (pt) | Grosor de línea (pt) | Etiquetas atómicas (pt) | Leyendas (pt) |
| --- | --- | --- | --- | --- |
| ACS 1996 | 14.4 | 0.6 | 10 | 10 |
| RSC | 12.2 | 0.5 | 7 | 7 |
| Estándar Wiley | 12.6 | 0.6 | 9 | 9 |
| Wiley-VCH (Angewandte) | 17 | 0.75 | 12 | 12 |
| Nature | 10.8 | 0.595 | 6 | 6.5 |
| Science | 12 | 0,55 | 7 | 7 |
| Elsevier | 13 | 0,6 | 8 | 8 |
| Thieme (Synthesis/Synlett) | 10.12 | 0.567 | 6 | 6 |
| Presentación / póster | 28.8 | 1.2 | 20 | 20 |

<a id="guide-23"></a>

### Estilo personalizado

![① Longitud de enlace　② Guardar como　③ Guardar estilo](figs/es/editor.webp)

**Dibujo completo.** **Aplicar al documento** escala estructuras y flechas con la longitud de enlace y unifica estilos locales y tamaños manuales. El zoom se ajusta y el tamaño aparente puede variar poco. El estilo guardado aplicado al documento se hereda en dibujos nuevos. El inicial es ACS 1996.

**Selección.** Seleccione objetos, elija un ajuste a la derecha en **Estilo de selección → Cambiar estilo…** y pulse **Aplicar a la selección**. Un átomo afecta a toda su estructura. Se incluyen textos y flechas seleccionados. La barra superior muestra el estilo del documento. Consulte ajustes locales en **Estilo de selección → Ajustes y fuentes**. El doble clic aplica de inmediato. Al empezar, use el botón de ámbito.

**Ajustes propios.** Use **Archivo → Estilo del documento → Editar ajustes de estilo…** para el documento o **Estilo de selección → Editar ajustes…** para la selección. Longitud de enlace, grosor, ancho de trazos gruesos o cuñas, margen de etiqueta y separación de rayas admiten pt o cm. La distancia del doble enlace es un porcentaje de la longitud. Ambos tamaños usan pt. Fuentes disponibles — Arial, Helvetica, Times New Roman. Introduzca valores positivos y **Guardar como**, pulse **Guardar estilo**. Para usarlo, selecciónelo en la lista y aplique. Abra **Editar ajustes…** para actualizar o **Eliminar este estilo** para quitar.

<a id="guide-55"></a>

### Inclinar una estructura en la página

Abra `perspective-before.chemdoc`. Pulse V y haga doble clic en un enlace para seleccionar toda la molécula. Arrastre el trapecio ① de arriba a la derecha. Observe el anillo y el ángulo ② y suelte el botón. El control circular gira la figura en el plano.

![① Control de perspectiva　② Ángulo　③ Perspectiva de la estructura](figs/es/perspective.webp)

También puede elegir Estructura → Transformación y perspectiva → Perspectiva de la estructura o pulsar Ctrl+Shift+D y arrastrar dentro de la selección. Shift fija un eje, Alt permite el ajuste fino y Esc cancela. Las flechas ajustan por pasos. Use ③ para volver a inclinar, desactive el grosor según la profundidad o elija Volver a la vista frontal.

Compare con `perspective-after.chemdoc`. Se conservan la conectividad y la orientación de las cuñas. Guarde un .chemdoc para seguir ajustando la vista. Ctrl+E exporta el aspecto actual a SVG. MOL y SDF usan las coordenadas frontales.

Si dos enlaces de una estructura se cruzan sin compartir un átomo, puede aparecer un hueco en el trazo posterior cuando el ángulo y el espacio lo permiten. El hueco queda transparente en SVG. El cruce no añade un átomo y las cuñas permanecen intactas.

<a id="guide-56"></a>

### Organizar estructuras en cuadrícula

Abra `series.chemdoc`, pulse Ctrl+A y elija Estructura → Disposición y estilo → Organizar estructuras en cuadrícula. Ajuste las columnas y el espaciado. Compruebe las dimensiones en la vista previa. Si la revista especifica anchos de columna, pruebe los ajustes de una o dos columnas.

![① Columnas　② Espaciado　③ Aplicar diseño](figs/es/grid.webp)

Pulse ③. La longitud de los enlaces se mantiene. Los componentes de cada registro se mueven junto con los nombres generados. Ctrl+Z deshace el diseño completo.

Seleccione al menos dos entradas completas. Si hay flechas, marque solo las estructuras. Las flechas y los textos libres conservan su posición. Ajuste el espaciado o mueva las anotaciones si se superponen.

<a id="guide-61"></a>

### Color, grupos y escala

![① Agrupar　② Orden　③ Color　④ Corchetes　⑤ Escalar](figs/es/objmenu.webp)

Selecciona al menos dos objetos. Mantén `Ctrl+Shift+Alt` y pulsa L, C o R para alinear a la izquierda, al centro o a la derecha, o T, M o B para alinear arriba, en medio o abajo. Con tres objetos o más, usa las mismas teclas con H o V para igualar los espacios horizontales o verticales.

Seleccione átomos, enlaces, textos o flechas y elija un color o un resaltado a la derecha o en el menú Objeto. Un color elegido a mano prevalece sobre Ver → Visualización de estructuras → Colorear átomos. El círculo tachado restablece el valor predeterminado.

Ctrl+G agrupa los objetos seleccionados. Un clic selecciona entonces todo el grupo y Alt+clic un solo objeto. Ctrl+Shift+G desagrupa. Los grupos solo afectan a la selección y al movimiento, no a los [registros](#guide-32). Traer al frente y Enviar al fondo cambian el orden de textos, flechas y gráficos.

Si dos enlaces se cruzan en una misma estructura, haga clic en un tramo visible de un enlace normal. En Objeto, elija Traer al frente o Enviar al fondo. Restablecer orden recupera la vista inicial. Se excluyen los enlaces en cuña y los cruces sin espacio para dejar un hueco.

Arrastre el cuadrado inferior derecho de la selección para cambiar su tamaño junto con los textos y las líneas. Con Shift se conservan el tamaño del texto y el grosor de las líneas. Objeto → Escalar admite un porcentaje. Para una publicación es preferible un [estilo de revista](#guide-22).

<a id="guide-78"></a>

### Gestionar guías

![① Añadir guía　② Posición　③ Aplicar](figs/es/guide-guides.webp)

1. Active **Ver → Reglas**. Con la herramienta de selección, arrastre desde la regla superior o izquierda. Abra **Ver → Guías → Gestionar guías**.
2. Pulse ① y defina la orientación y la posición en ②. Pruebe una vertical a 3 cm y una horizontal a 6,45 cm. Pulse ③. Al mover la estructura se ajusta el borde o el centro. Mantenga Alt para omitir el ajuste.
3. Seleccione uno o varios objetos. Use **Añadir en los bordes de la selección** para los cuatro bordes o **Añadir al centro de la selección** para el centro.
4. Active o desactive **Mostrar guías** y **Bloquear guías** en el submenú **Guías**. Para quitar una guía desbloqueada, haga doble clic en ella o arrástrela a la regla. Use **Borrar guías** para quitarlas todas. Las guías se limitan a la pestaña actual y quedan fuera de los archivos guardados o exportados.

<a id="guide-90"></a>

### Diseños alternativos

![① Diseños alternativos　② Orientación de la rama　③ Aplicar diseño](figs/es/guide-layout.webp)

1. Seleccione una molécula completa y abra **Estructura → Disposición y estilo → Diseños alternativos**. Compare las cadenas en ① y ② y pulse ③. Para mover solo un tramo, selecciónelo y use **Ajustar solo la selección**.

2. Seleccione el núcleo NDI y use **Ajustar estructura con la selección fija** para conservarlo. Para varias ediciones, elija **Objeto → Bloquear y aislar** y **Fijar posiciones atómicas**, **Fijar ángulos de enlace** o **Fijar sistema de anillos**. Al fijar el vértice se fijan también los átomos vecinos. Use **Quitar todas las fijaciones** para liberarlos.

<a id="guide-93"></a>

### Unificar estilo de figura

![① Columnas　② Ancho de columna　③ Rótulos de panel　④ Aplicar diseño](figs/es/guide-plate.webp)

1. Abra `series.chemdoc` y elija Science o Elsevier en **Archivo → Estilo del documento → Estilos de revista…**. Use **Estructura → Disposición y estilo → Unificar estilo de figura** para conservar la disposición.

2. Para una cuadrícula nueva elija **Organizar estructuras en cuadrícula**. Ponga 3 columnas en ① o ajuste el ancho en ②. Seleccione a, b, c en ③, revise y pulse ④. Compruebe ancho final, tamaño de letra y grosor de línea con Ctrl+E.

## Nomenclatura química

<a id="guide-24"></a>

### Comparar los dos nombres

Abra `rule-20.chemdoc`. Pulse `Esc` para quitar la selección y luego `Ctrl+K`. Pruebe el complejo de platino de la primera fila. Para el dibujo, véase [Materiales y complejos](#guide-26).

![① Estructuras a nombrar　② Nomenclatura　③ Nombre, fórmula o motivo　④ Ver en el lienzo　⑤ Insertar　⑥ Insertar nombre en chino / Insertar nombre en inglés　⑦ Copiar tabla](figs/es/workbench.webp)

1. En ① alterne entre selección y lienzo. Elija **Sistemática** en ②. Escriba `01` o parte del nombre en ③. Pulse una fila para revisar vista previa, nombres chino e inglés, fórmula y avisos.
2. Con ⑤ copie o inserte el nombre en el idioma deseado. Para editar, ④ **Localizar en el lienzo** cierra el espacio de trabajo y selecciona la estructura.
3. Borre la búsqueda para insertar en lote con ⑥. Si solo necesita la lista, use ⑦ sin añadir texto al dibujo. Véase [Filtrar e insertar](#guide-25).

<a id="guide-25"></a>

### Filtrar e insertar

#### Comprobar el filtro

- **Incompletos** muestra estructuras sin nombre chino o inglés. Use **Con notas** para los avisos. Busque por nombre, fórmula, número o mensaje.
- Avisos y encabezados TSV siguen el idioma de la interfaz. Despliegue **Ver mensaje original** para más detalles. Los nombres siguen en chino e inglés.
- Hasta 30 filas por página. `↑` y `↓` cambian de fila, `Home` y `End` van a los extremos del filtro. **Detener** detiene el cálculo, **Regenerar nombres** lo repite.

#### Insertar · Copiar tabla · Exportar TSV…

1. A la derecha, **Insertar** actúa en una fila. Los botones con recuento insertan o actualizan los nombres disponibles en el idioma elegido entre las filas filtradas, hasta 300 por vez. `Ctrl+Z` deshace el lote.
2. **Copiar tabla** permite pegar en una hoja de cálculo. **Exportar TSV…** escribe texto tabulado. Ambos incluyen **todas las filas procesadas** del filtro en todas las páginas. Al detener, se excluyen las filas pendientes.
3. Revise sistema, reglas y motivos. Masa y carga neta van separadas. Véanse [Fórmula e identificadores](#guide-29) y [Masa y análisis elemental](#guide-30).

#### Tras editar la estructura

Pulse el nombre automático para ver sistema, idioma y reglas. Use **Regenerar** en el aviso o repita el comando en la estructura. Editar el texto rompe el vínculo.

**Estructura → Más opciones de nomenclatura → Últimos nombres generados…** muestra motivos y localiza resultados directos. Revise uniones, H fijados, cargas, configuración, **Revisar importación…** y registro. Fuera de cobertura, guarde el dibujo y verifique el nombre aparte.

<a id="guide-26"></a>

### Materiales y complejos

Abra `rule-20.chemdoc`. Cargas y enlaces de coordinación identifican los ligandos. Ambos N y ambos Cl⁻ apuntan a Pt²⁺. Carga neta 0. El dibujo habitual con enlaces simples Pt–Cl no sirve para esta regla.

![N → Pt²⁺ ← Cl⁻](figs/ptRight.webp)

![Pt–Cl ×](figs/ptWrong.webp)

| Estructura | Nombre en chino | Nombre en inglés |
| --- | --- | --- |
| Complejo de Pt | 二氯·(4,4′-二叔丁基-2,2′-联吡啶-κ²N,N′)合铂(II) | dichlorido(4,4′-di-tert-butyl-2,2′-bipyridine-κ²N,N′)platinum(II) |
| Ciclo fusionado con Se | 4,4-二甲基-4H-二硒吩并[3,2-b:2′,3′-d]硅杂环戊二烯 | 4,4-dimethyl-4H-diselenopheno[3,2-b:2′,3′-d]silole |
| Bisfosfonato | P,P′-(苯-1,4-叉基)二膦酸四甲酯 | tetramethyl P,P′-(1,4-phenylene)bis(phosphonate) |
| Ditiocarbamato | N,N-二乙基二硫代氨基甲酸乙酯 | ethyl N,N-diethylcarbamodithioate |

#### Cobertura y revisión

También abarca compuestos orgánicos acíclicos y cíclicos habituales. Algunos nombres se conservan. El inglés no siempre es el nombre preferido de la IUPAC.

| Área | Ejemplos | Revisar |
| --- | --- | --- |
| Optoelectrónica | Núcleos fusionados y espiro, ciclos Se/Te, grupos aldehído, carboxilo, ciano y sulfónico | Sentido de fusión, cabezas de puente, H indicados, oxidación y sustitución. |
| Reactivos orgánicos | Ácidos diborónicos y bisfosfónicos, algunos ésteres, ditiocarbamatos, xantatos, tiurams y ciertos organometálicos | Conserve C–metal. Revise el orden S/O. No se deducen agregados ni especies en solución. |
| Inorgánicos y complejos | Óxidos, oxoácidos, sales, algunos halocomplejos, bipiridinas sustituidas, fenantrolina, fosfinas y éteres corona | Donante → metal. Revise carga y coordinación. Incluya contraiones en el mismo registro. |

> [!TIP]
> Abra `rule-22.chemdoc` para ver cuatro ejemplos de la regla 22, la actual. Vea el ion complejo de Ru y el compuesto espiro de la regla 21 en [Ejemplos complejos](#guide-42).

<a id="guide-27"></a>

### Azúcares, péptidos y nucleósidos

Abra `rule-20-biochemical.chemdoc`, pulse `Ctrl+K` y elija **Nomenclatura → Bioquímica**. Revise cuñas, orden de residuos y puntos de unión de cada fila.

![① Bioquímica　② Seleccionar　③ Insertar](figs/es/bio.webp)

| Estructura | Nombre en chino | Nombre en inglés |
| --- | --- | --- |
| Nucleósido modificado | 2′-脱氧-2′-氟-5-碘-5′-O-甲基胞苷 | 2′-deoxy-2′-fluoro-5-iodo-5′-O-methylcytidine |
| Nucleótido cíclico | 腺苷-3′,5′-环磷酸 | adenosine 3′,5′-cyclic phosphate |
| Tripéptido cíclico | 环-(甘氨酰-丙氨酰-亮氨酰-) | cyclo(glycyl-L-alanyl-L-leucyl) |
| Aminoácido protegido | N-(苄氧羰基)-L-丙氨酸异丙酯 | propan-2-yl N-(benzyloxycarbonyl)-L-alaninate |

> [!NOTE]
> En el primer ejemplo, 5 pertenece a la base y 5′ al azúcar. En el segundo, los dos enlaces éster de fosfato comparten un átomo de fósforo. Una estructura puede conservar ambos nombres, sistemático y bioquímico.

<a id="guide-28"></a>

### Si falta un nombre

#### Un solo idioma o ningún nombre

Lea el aviso de la fila y seleccione la estructura completa. Revise grupos R sin definir, valencia, importaciones pendientes, datos estereoquímicos ausentes y declaraciones incompatibles del registro.

#### Si el dibujo parece correcto

- Azúcares y nombres bioquímicos requieren configuración y enlaces correctos. Vista previa en **Estructura → Más opciones de nomenclatura → Ver nombres bioquímicos…**.
- Revise componente principal, contraiones y estequiometría. `CCN.Cl` puede ser clorhidrato de etilamina. `C.Cl` no representa un clorhidrato.
- La disposición no determina la geometría ni la proporción de disolvente. Verifique la fuente y declare en **Datos**.

| Familia | Ejemplos admitidos | Verificar |
| --- | --- | --- |
| Nucleósidos y nucleótidos | 22 formas de bases, con algunos derivados halogenados o metilados. Ciertas formas desoxi, fluoro, O-metil e isopropilideno, mono a trifosfatos, bisfosfatos y fosfatos cíclicos 2′,3′ o 3′,5′. | Estereoquímica completa del azúcar. Polifosfato como ácido libre o totalmente desprotonado. Un solo tipo de contraión en cantidad adecuada (Li⁺, Na⁺, K⁺, Mg²⁺, Ca²⁺). |
| Aminoácidos y péptidos | Ornitina, citrulina, homoserina, homocisteína, selenocisteína, selenometionina, norvalina, norleucina y algunas protecciones terminales. Hasta 16 residuos lineales o 12 en ciclo cabeza-cola. | Revise configuración, dirección del enlace peptídico y protecciones. Se mantienen límites de enlace, ramificación, combinación y átomos. |

#### Referencias incluidas

Consulte la regla 22 en `docs/naming-144-r22.md`. `docs/naming-guide.md` · `docs/naming-144.md` explican el uso y ocho casos de la regla 21 en [Ejemplos complejos](#guide-42). En `docs`, `materials-r19.md`, `coordination-rule19.md`, `nucleosides-r19.md` tratan materiales, complejos y nucleósidos de la regla 19. Practique con `structure-and-naming.chemdoc`, `rule-17.chemdoc`.

Antes del envío revise la cursiva de estereodescriptores y localizadores de elementos en inglés. Algunos se formatean en el lienzo. Tras copiar texto plano o exportar TSV, compruebe en el programa de maquetación.

<a id="guide-42"></a>

### Ejemplos complejos

Abra `rule-21.chemdoc` y use `Ctrl+K` → **Todo el lienzo** → **Sistemática**. Pulse una fila y compare la estructura con ambos nombres a la derecha.

![Ru²⁺ · κ²N,N′ · Se · P=S](figs/d-rule-21.webp)

Ambos N de cada ligando apuntan a Ru²⁺, seis enlaces de coordinación en total. Los ciclos espiro comparten un solo carbono, 3 y 9′. El biuret tiene dos carbonilos centrales y arilos terminales distintos.

| Nombre en chino | Nombre en inglés |
| --- | --- |
| 三(4,4′-二苯基-2,2′-联吡啶-κ²N,N′)合钌(II)离子 | tris(4,4′-diphenyl-2,2′-bipyridine-κ²N,N′)ruthenium(II) |
| 螺[2-苯并呋喃-3,9′-硒杂蒽]-1-酮 | spiro[2-benzofuran-3,9′-selenoxanthen]-1-one |
| 1-(4-氟苯基)-5-(4-甲氧基苯基)缩二脲 | 1-(4-fluorophenyl)-5-(4-methoxyphenyl)biuret |
| 2-苯氧基-1,3,2-二氧磷杂环己烷 2-硫化物 | 2-phenoxy-1,3,2-dioxaphosphorinane 2-sulfide |
| 2′-O-乙基腺苷 | 2′-O-ethyladenosine |
| N⁴-苄基-2′-脱氧胞苷-3′,5′-环磷酸 | N⁴-benzyl-2′-deoxycytidine 3′,5′-cyclic phosphate |
| 甘氨酰-4-(三氟甲基)-L-苯丙氨酸 | glycyl-4-(trifluoromethyl)-L-phenylalanine |
| 1,2-二(辛酰基)-sn-甘油-3-磷酰胆碱 | 1,2-dioctanoyl-sn-glycero-3-phosphocholine |

#### Bioquímica

En `rule-21-biochemical.chemdoc` elija **Bioquímica**. Compare arriba el nucleósido modificado, fosfato cíclico y dipéptido. Seleccione la fosfocolina inferior. Conserve la cuña del glicerol y las cargas del fosfato y N cuaternario.

> [!TIP]
> `docs/naming-144.md` contiene los ocho nombres chinos e ingleses.

<a id="guide-77"></a>

### Localizadores y grupos

![① Localizadores y grupos　② Estructura　③ Compuesto principal](figs/es/guide-locants.webp)

1. Abra `aspirin.chemdoc`, pulse `Ctrl+K`, elija el resultado y pulse ①.
2. Localice en ② la posición 1 unida al carboxilo y la posición 2 contigua. Pase el puntero por el grupo acetiloxi en ③ y siga los enlaces resaltados hasta el punto de unión.
3. Pulse el grupo para fijar el resaltado y vuelva a pulsarlo para soltarlo. Estas marcas aparecen cuando se pueden asignar los átomos y quedan fuera del dibujo.
4. Con la herramienta de selección, señale un nombre generado o un átomo. Haga doble clic en el nombre y seleccione un fragmento para resaltar sus átomos. Copie el nombre recién generado desde la barra de estado.

## Propiedades, registros y series

<a id="guide-29"></a>

### Fórmula e identificadores

![① Datos químicos　② Fórmula　③ HRMS　④ Propiedades estimadas (RDKit)](figs/es/chem.webp)
![Propiedades moleculares en vivo](figs/es/live-props.webp)

Abra `aspirin.chemdoc`, pulse `V` y haga doble clic en un enlace. Revise a la derecha en **Datos químicos** — C₉H₈O₄ · Masa molecular relativa 180.16 · Masa exacta 180.0423 Da (valor copiado 180.042259 Da) · Grado de insaturación 6. La masa molecular relativa es adimensional. Pulse el icono junto a la fórmula para copiarla.

#### Composición

La masa molecular relativa usa pesos atómicos medios. La masa exacta toma el isótopo natural más abundante en cada sitio sin marcar. Sin marcas es la masa monoisotópica. Ambos cálculos respetan los isótopos indicados.

Use el índice de insaturación para una sola estructura neutra. Revise aparte P o S de alta valencia y radicales. Los grupos indefinidos pueden dejar la composición incompleta. Si falta una masa isotópica, se suspenden ambas masas, HRMS y análisis elemental.

#### Identificadores

Seleccione una estructura para copiar su SMILES, InChIKey o InChI. Haga clic en un InChI largo para desplegarlo. Si hay varias estructuras independientes, elija primero la que desea examinar.

#### Propiedades estimadas (RDKit)

Compare cLogP, superficie polar topológica (TPSA, Å²), donantes y aceptores de puentes de H y enlaces rotables. Registre las medidas aparte.

Elija **Análisis → Propiedades moleculares en vivo**. En `series.chemdoc` seleccione la primera estructura y pulse **Fijar referencia**. Pase a la segunda con la flecha para comparar la masa molar y la TPSA. Al editar solo cambian los valores actuales. Cambiar de documento borra la referencia.

> [!TIP]
> Si selecciona solo flechas, texto o formas, verá sus propiedades. Seleccione la molécula completa para copiar la fórmula.

<a id="guide-30"></a>

### Masa y análisis elemental

#### Copiar una plantilla para iones

1. Seleccione una estructura completa y abra **Datos químicos → HRMS (m/z calculado)** a la derecha.
2. Elija el ion observado. La masa exacta de la aspirina es 180.0423 Da. Los *m/z* calculados son `[M + H]⁺` 181.0495, `[M − H]⁻` 179.0350. No sustituya el *m/z* del ion por la masa neutra.
3. Copie la fila correspondiente al informe. Verifique ionización, aducto y carga. Rellene el espacio con el valor medido.

Los cálculos de ESI comunes incluyen la masa del electrón. Los aductos Na⁺, K⁺ y NH₄⁺ son posibilidades. En mezclas, seleccione solo el ion o molécula de interés.

**Grupo isotópico.** Con Pt o varios Cl o Br, el pico más intenso puede diferir del monoisotópico. Compare separaciones e intensidades relativas y luego el *m/z* correspondiente. El pico base es el más intenso del espectro y por sí solo no identifica el ion objetivo.

#### Análisis elemental (calc.)

Seleccione la aspirina y abra **Análisis elemental (calc.)**. Debe ver C 60,00 %, H 4,48 % y O 35,52 %. Copie la plantilla y añada los datos medidos. Compruebe la [proporción](#guide-64) de sales y solvatos.

> [!NOTE]
> Estructuras y campos se guardan por separado. Tras editar, revise análisis elemental, lote e identificación manuales.

<a id="guide-31"></a>

### Registros y campos

![① Datos　② Campo　③ Valor del campo　④ Listo](figs/es/viewdata.webp)

1. Seleccione una molécula completa. Active **Ver → Propiedades** si está oculto. Si solo ve propiedades de átomo o enlace, enmarque de nuevo toda la molécula.
2. Escriba `ASA-01` en **Nombre del registro** arriba y pulse `Enter`. Se usa en la primera línea MOL/SDF y en el nombre SMILES. El nombre sistemático insertado en el lienzo se guarda aparte.
3. Elija **Datos → Añadir campo**. En el nombre, use `Alt+↓` o la flecha para elegir `Batch` e introduzca `B01`. Añada `Source`, `Purity` o un campo propio. `Enter` añade una línea. `Ctrl+Enter` o **Listo** termina.
4. Use **Editar campos**. × borra solo el valor. Vaciar el nombre o elegir **Eliminar campo** elimina el campo y admite deshacer. Todo campo nuevo requiere nombre. Exporte SDF, vuelva a abrirlo y compruebe **Datos**.

Hasta 20 000 registros de 500 campos. Nombre del registro, nombre del campo y valor admiten 500, 100 y 100 000 caracteres. Ante recortes, límites u omisiones, revise la fuente y divida el lote. Las líneas vacías terminan los campos SDF y se quitan de los valores al exportar.

<a id="guide-32"></a>

### Sales y agrupación

![① Moléculas y grupos　② Combinar registros　③ Eliminar registros (conservar estructuras)…](figs/es/record.webp)

Use `Ctrl+I` → `[Na+]` → `Shift+Enter` → `[Cl-]` e importe las dos líneas. Enmarque los iones, elija **Estructura → Moléculas y grupos** → **Combinar registros**, escriba `Salt-01` en **Nombre del registro** y añada `Batch` = `B01`. Los iones comparten registro sin enlace químico.

| Objetivo | Acción y revisión |
| --- | --- |
| Componente y contraiones | Seleccione un componente y elija **Estructura → Moléculas y grupos → Seleccionar registro completo**. Compruebe que estén todos. |
| Campos distintos | **Combinar registros…** conserva una vez cada par idéntico. Resuelva nombres a mano. Elija un valor o **Conservar todo en campos por origen**. Revise la cantidad de campos antes de **Combinar**. |
| Separar componentes | **Dividir registro** suele copiar nombre y campos normales a cada parte. Verifique los nombres. Se eliminan proporciones de solvato y cocristal. La geometría exige un complejo intacto inequívoco. Otras declaraciones sin destino pueden impedir la división. |
| Conservar el dibujo | **Eliminar registros (conservar estructuras)…** quita nombres, campos y pertenencia de cada registro afectado completo. Conserva estructuras y nombres insertados. Deshaga con `Ctrl+Z`. |

Un enlace entre registros puede vincular varios a una estructura. Si solo se escribiría el principal, use **Combinar…** o **Combinar primero…** al exportar. Revise los campos secundarios.

<a id="guide-33"></a>

### Solvatos y declaraciones

**Disolvente de cristalización.** Dibuje dos unidades anfitrionas iguales y una molécula de agua independiente en el mismo registro. Selecciónelo, abra **Datos → Indicar disolvente de cristalización…**, marque **Agua**, fije **Unidades de anfitrión dibujadas** en 2 y pulse **Aplicar proporción**. Revise el campo inferior. Para sales cuente la unidad de fórmula mínima equilibrada. Se registra la composición conocida sin determinar la fase cristalina.

Elija 1–3 disolventes separados detectados y 1–23 unidades anfitrionas, hasta 24 componentes reales. Se admite escribir `water 1; ethanol 1`. Los isótopos deben coincidir con el dibujo. Agua, Agua pesada, Agua marcada con oxígeno-18, Metanol, Etanol, Acetonitrilo, Acetona, Tetrahidrofurano, Dimetilsulfóxido, N,N-Dimetilformamida, Acetato de etilo, Isopropanol, Tolueno, Éter dietílico, n-Hexano, Diclorometano, 1,4-dioxano.

Use **Datos → Añadir campo** para datos verificados de todo el registro. Copie los nombres en la aplicación o guía sin conexión. Prefiera registros SDF completos.

| Campo | Valor y límites |
| --- | --- |
| `OPENDRAW_SOLVATE` | `water 1/2` — un agua por dos unidades. |
| `OPENDRAW_PT_GEOMETRY` | Platino(II) cuadrado plano con dos ligandos NH₃ y dos haluros, `cis` o `trans`. |
| `OPENDRAW_COORD_GEOMETRY` | `square-cis`, `square-trans`, `oct-cis`, `oct-trans`, `fac`, `mer`. Para tres ligandos bidentados iguales admitidos, `delta` (Δ), `lambda` (Λ) indican helicidad global y δ, λ la conformación de anillos quelato locales. Use un único campo geométrico. |
| `OPENDRAW_COCRYSTAL` | Proporción entera mínima como `1/2` de 2 o 3 componentes neutros por nombre sistemático inglés generado en orden alfabético. Cada uno 1–9, total ≤12. |
| `OPENDRAW_AXIAL_STEREO` | Un eje biarilo admitido, `Ra` o `Sa`. |
| `OPENDRAW_SPIN_MULTIPLICITY` | Valor conocido 1–9. Solo se guarda, sin nombre con espín. No basta contar electrones desapareados. |
| `OPENDRAW_OCCUPANCY` | `variable` — ocupación incierta, sin nombre estequiométrico entero exacto. |
| `OPENDRAW_MULTICENTRE` | `mu`, `eta`, `mu+eta` para puentes o coordinación π. Guarde aparte átomos coordinantes y conexiones. |

Solo una de las cinco últimas declaraciones por registro. Ante conflictos o límites, conserve la evidencia y lea los avisos de nomenclatura.

<a id="guide-43"></a>

### Buscar subestructuras

Abra mediante `series.chemdoc` → `Ctrl+Shift+F` o **Análisis → Búsqueda de subestructuras…**.

![① Consulta de subestructura　② Buscar　③ Átomos coincidentes　④ Seleccionar coincidencias](figs/es/lab-search.webp)

1. Elija **Todo el lienzo** y SMARTS. Escriba `c1ccccc1` en ① y pulse `Enter` o ②. Deben coincidir las seis estructuras.
2. Pase por la miniatura de ③ para ampliarla. Los átomos y enlaces coincidentes van en azul claro. Pulse para seleccionar esa parte en el lienzo.
3. Pulse ④ para seleccionar todo y compruebe antes de editar.

| Consulta | Ejemplo |
| --- | --- |
| SMARTS | `[F,Cl,Br,I]` encuentra halógenos en tres estructuras. |
| SMILES | `COC` busca el fragmento éter C–O–C. |
| Opciones bajo el campo | Anillo de benceno, Amida, Éster, Éster borónico, N aromático |

El recuento excluye átomos y enlaces repetidos por estructura. Máximo 512 caracteres y 128 átomos.

Con la ventana acoplada, ③ y ④ resaltan temporalmente. Para editar, desacople primero según [Vista y propiedades](#guide-21).

<a id="guide-44"></a>

### Comparar propiedades

Abra `series.chemdoc`, quite la selección y elija **Análisis → Comparar propiedades moleculares…**.

![① Localizar estructura　② TPSA　③ Exportar TSV　④ Filtros](figs/es/lab-compare.webp)

1. En ④ fije ambos filtros (Masa molar 150–180 g/mol, TPSA ≥ 40 Å²). Los límites se incluyen con valores sin redondear. Quedan las filas 3 y 5.
2. Pulse ② para ordenar por TPSA y de nuevo para invertir. Pase por ① para ampliar y pulse para localizar. Las fórmulas distinguen mayúsculas.
3. **Seleccionar resultados**, copia y exportación TSV ③ incluyen todas las filas filtradas. Para varios componentes solo se muestran valores calculables.
4. Tras **Detener**, use **Recalcular** con los mismos filtros. Copie y exporte al terminar.

| Columna | Significado |
| --- | --- |
| M / Monoisotópico | Masa molar (g/mol) / Masa monoisotópica (Da) |
| cLogP / TPSA | Logaritmo decimal estimado del coeficiente de reparto octanol/agua / Área polar topológica (Å²) |
| HBD / HBA | Donantes de puente H / Aceptores de puente H |
| RotB / Rings / Ar rings | Enlaces rotables / Número de anillos / Anillos aromáticos |
| Fsp³ | Fracción de carbonos sp³ entre todos los carbonos |

<a id="guide-45"></a>

### Esqueleto y grupos R

Abra `series.chemdoc` y elija **Análisis → Análisis de esqueletos y agrupaciones…**. En ① seleccione **Núcleo común y grupos R**.

![① Modo de análisis　② Ámbito　③ R1　④ Localizar estructura](figs/es/lab-series.webp)

1. En ② elija **Todo el lienzo**. El núcleo común de ácido benzoico va en azul claro. R1 marca la sustitución.
2. Pase por `F` / `OMe` en ③. Se resalta flúor o metoxi a la izquierda. La ayuda muestra el SMILES original, como `CO[*:1]`. `[*:1]` conecta con el sitio 1 del núcleo. H indica ausencia de sustitución.
3. Pulse ④ para localizar. La referencia de ΔM aparece abajo. Copie la tabla o guarde TSV o SVG.

#### Usar selección como núcleo

En una molécula seleccione una parte conectada de átomos pesados sin cortar sistemas de anillos. Reabra y elija **Usar selección como núcleo** en ②. Si no hay núcleo común, reduzca el conjunto o ajuste el núcleo.

Compare 2–64 moléculas individuales completas. El núcleo admite hasta 100 átomos pesados conectados por molécula. Expanda primero las abreviaturas.

<a id="guide-46"></a>

### Similitud y agrupación

Conserve las seis moléculas de `series.chemdoc`. En **Análisis → Análisis de esqueletos y agrupaciones…** pase a **Similitud y agrupación**.

![① Modo de análisis　② Umbral de agrupación　③ Tᵢⱼ　④ T · ΔM](figs/es/lab-cluster.webp)

1. Ajuste ② a 0,50. Los recuadros de la diagonal señalan dos grupos. Las filas y columnas se ordenan por grupo y conservan los números de estructura.
2. Pase por ③ para ver un par. Al salir vuelve la selección anterior. Seleccione con un clic o las flechas y pulse Intro para localizar. En ④ la similitud T vale 1 en la diagonal.
3. Suba el umbral a 0,60 y compare el número de grupos. **Exportar SVG…** guarda la matriz y **Exportar TSV…** los valores.

La similitud de Tanimoto mide la coincidencia de huellas de Morgan de radio 2. Cada grupo se forma alrededor de una molécula central. Algunos pares del grupo pueden quedar bajo el umbral. Las huellas no distinguen todos los estereoisómeros.

<a id="guide-64"></a>

### Calcular la composición según la proporción

![① Cantidad　② Composición　③ Copiar tabla](figs/es/measure-ratio.webp)

1. Seleccione una estructura completa. Las moléculas independientes no se suman automáticamente. Fije una referencia en las [propiedades en vivo](#guide-29) para comparar las diferencias.
2. Dibuje y seleccione el etanol y el agua. En **Datos químicos**, abra **Calcular por proporción**. En ① escriba 2 y 1 respectivamente. Use enteros del 1 al 99.
3. Compruebe C₄H₁₄O₃, la carga neta y 110,0943 Da (valor copiado 110,094294 Da) en ②. Copie con ③. El dibujo queda intacto. Verifique las proporciones de sales y solvatos en la ficha de la muestra.

<a id="guide-65"></a>

### Crear una serie a partir de una tabla de grupos R

![① Tabla de sustituyentes　② Columnas · Vista previa　③ Insertar](figs/es/series-table.webp)

1. Abra `series-sites.chemdoc` y elija **Estructura → Diseño de series y polímeros → Generar estructuras desde la tabla de grupos R**. En ① escriba un compuesto por fila en el orden ID, R1, R2.

```
ID R1 R2
1a H H
1b F H
1c Cl H
1d Br H
1e OMe H
1f CN H
```

2. Compruebe OMe en 1e y CN en 1f en ②. Pulse ③ para insertar copias y conservar el núcleo. En **Reemplazar sustituyentes**, marque los grupos terminales unidos por enlace sencillo. El asterisco de `*OC` indica el punto de unión.
3. Seleccione el núcleo y use **Ajustar estructura con la selección fija**. Haga clic derecho en un enlace sencillo fuera del anillo y use **Girar en torno al punto de unión** para girar un lado. Tras mover una copia, repita el desplazamiento con Ctrl+D.
4. Seleccione parte de un anillo o ambos extremos de una cadena. Solo se ajustan los demás átomos de la misma estructura. La estereoquímica se conserva.

<a id="guide-66"></a>

### Alinear y comparar esqueletos

![① Referencia　② Vista previa　③ Aplicar](figs/es/series-fit.webp)

1. Abra `series.chemdoc` y elija **Estructura → Diseño de series y polímeros → Alinear y comparar esqueletos**. Elija #1 en ①. En ② se resaltan los grupos ajenos al núcleo. En #2, cambiar F por Cl aumenta la masa molar en 16,46 g/mol (al pasar el cursor 16,455 g/mol).
2. Si la serie está alineada, ③ se desactiva. Gire una molécula y vuelva a probar. La referencia permanece fija. Las demás se rotan y escalan uniformemente. Revise la estereoquímica si hay varias correspondencias.
3. Localice los pares con **Revisar duplicados e isómeros** y numere la serie con **ID del compuesto**. Active **Bloquear número** para conservar un identificador.

<a id="guide-70"></a>

### Registrar lotes y comprobar la HRMS

![① Lotes · HRMS　② Ion · m/z observado　③ Calculado　④ Aplicar](figs/es/record-hrms.webp)

1. Abra `synthetic-record.chemdoc` y elija **Análisis → Fichas de compuestos**. Todos los datos son simulados. Compruebe Demo-01 y el lote Demo-A en ①. Añada un lote por repetición.
2. En ② elija `[M + H]+` e introduzca ESI y 153.054927. En ③ verá el cálculo 153.0546 (al pasar el cursor 153.054621) y una desviación de +2,0 ppm. Revise la carga y el aducto.
3. Pulse ④ y guarde el dibujo. Si modifica la estructura, verifique el vínculo con el registro antes de utilizar las medidas.

<a id="guide-80"></a>

### Enumeración y filtrado

![① R2　② Enumerar　③ SDF　④ Insertar selección](figs/es/guide-enumerate.webp)

1. Abra `pyridine-r.chemdoc` y elija **Estructura → Diseño de series y polímeros → Enumeración y filtrado**. Mantenga `H F Cl Br` en R1 y escriba `H F Me OMe` en ①.
2. Pulse ②. La simetría hace que las 16 combinaciones den 15 estructuras distintas. Filtre por SMARTS o por propiedades. Cambie a **Sustitución en un sitio** para comparar cambios en un solo sitio.
3. Marque las filas que desee exportar a SDF con ③ o insertar con ④. Puede guardar la tabla en TSV y exportar duplicados por separado. El límite es 4096 combinaciones por ejecución.

<a id="guide-95"></a>

### Diferencias estructurales

![① Referencia　② Cambio　③ Todos los cambios　④ Exportar SVG…](figs/es/guide-changes.webp)

1. Importe los dos bromoanisoles con Ctrl+I. Abra **Estructura → Diseño de series y polímeros → Diferencias estructurales** y elija la referencia en ①.

```
COc1ccc(Br)cc1
COc1cc(Br)ccc1
```

2. Pulse los enlaces rotos y formados en ② para localizar el carbono unido a Br. Vuelva con ③ y exporte SVG con ④. La simetría admite varias correspondencias. Para una versión anterior use **Historial local → Comparar con la versión actual**.

<a id="guide-96"></a>

### Datos de átomos

![① Campo　② Valor del campo　③ Guardar](figs/es/guide-dat.webp)

1. En `aspirin.chemdoc` seleccione el oxígeno carbonílico del acetilo. Abra **Datos de átomos → Añadir datos de átomos**. Escriba Site en ① y Acetyl C=O en ②. Pulse ③.

2. El dibujo guarda los grupos DAT. En MOL o SDF active los datos atómicos y conserve cada grupo en un registro. Cargue consultas en **Búsqueda de subestructuras…**.

3. Tras Ctrl+E en CDX o CDXML, revise reactivos y asignaciones. Prefiera CDXML para radicales y listas de elementos. Use RDfile con un RXN por etapa. Lotes, cantidades y diseño permanecen en el original.

<a id="guide-97"></a>

### Series de compuestos

![① Ámbito　② Resumen　③ Estructura　④ Exportar figuras y tablas…](figs/es/guide-desk.webp)

1. Abra `ndi-series.chemdoc` y **Análisis → Series de compuestos**. En ① elija el núcleo con R1 y R2. Compare nombres, propiedades y HRMS de tres derivados en ②.

2. Marque las estructuras en ③ y exporte figuras y tablas en ④. Los máximos medidos de absorción y emisión y Φ proceden de **Fichas de compuestos**.

![① Vista previa de la estructura　② R1, R2　③ Vista previa　④ Añadir fila](figs/es/guide-derivatives.webp)

3. Pulse **Editar grupos R**. Según ① de abajo, escriba Me y Et en ②. Compruebe las posiciones en ③ y añada una fila con ④. Asigne códigos únicos, pulse **Insertar** y guarde.

<a id="guide-98"></a>

### Exportar figuras y tablas de una serie

![① Columnas　② Figuras　③ Exportar figuras y tablas…](figs/es/guide-figures.webp)

1. Abra `ndi-series.chemdoc`. En **Series de compuestos**, marque las estructuras en **Resumen** y abra **Figuras**. Ajuste el número de columnas en ① y compruebe los identificadores y la orientación en ②.

2. Pulse ③ y extraiga el ZIP en una carpeta nueva. Use los SVG para maquetar y verifique las fórmulas de cada identificador en `Compounds.tsv`. Revise las columnas y las condiciones de medida antes de compartir los archivos.

## Reacciones, rutas y estequiometría

<a id="guide-17"></a>

### Flechas y condiciones

![Flecha](figs/es/arrowtools.webp)

![Condiciones](figs/es/arrows.webp)
![Editar condiciones de varias etapas](figs/es/conditions.webp)

1. Pulse `A` en un espacio vacío. Haga clic para una flecha a la derecha o arrastre en pasos de 15° (`Alt` libera el ángulo). Luego arrastre un extremo libremente o por pasos con `Shift`. Ajuste longitud y ángulo a la derecha.
2. Con `V` seleccione solo esta flecha. A la derecha, use **Flecha → Arriba** → `THF` → `Ctrl+Enter`. Luego **Abajo** → `25 °C, 2 h` → `Ctrl+Enter`.
3. Arrastre el eje para mover y los puntos extremos para ajustar longitud y dirección. Revise que ambas líneas se centren. Pulse la misma condición para editar. `Esc` cancela.
4. Arrastre una condición sola para separarla. Borrar solo la flecha deja el texto. Enmarque ambas etiquetas y la flecha y use **Editar → Eliminar** para borrar todo.

En una flecha recta, abra **Condiciones…**. Arriba, reactivos y catalizador. Abajo, disolvente, temperatura, tiempo y rendimiento. `60`, `2`, `85` dan 60 °C, 2 h, 85 %. Se admite `30 min`. El texto pasa a notas.

Con `Shift` elija flechas rectas. Mismo botón. [Reutilice condiciones o plantillas](#guide-67) o escriba THF, 25 y 2. Revise cada paso y pulse **Aplicar**. Por defecto se usa **Rellenar solo campos vacíos**. Los campos en blanco no alteran datos. Se conservan rendimientos y notas. `Ctrl+Z` deshace el lote. Si las condiciones tapan un reactivo de la etapa, desmarque **Mover las estructuras de reactivos superpuestas** para dejarlo en su sitio. Si hay restricciones, ajuste a mano.


| Notas → Flecha | Uso |
| --- | --- |
| Flecha de reacción, Flecha reversible o de equilibrio | Proceso unidireccional, reversible o en equilibrio |
| Flecha de resonancia, Flecha de retrosíntesis | Formas de resonancia o retrosíntesis |
| Flecha curva (par de electrones), Media flecha (un electrón) | Transferencia de un par o un electrón |
| Sin reacción, Flecha discontinua | Sin reacción u otra vía indicada en la leyenda |
| Equilibrio hacia productos, Equilibrio hacia reactivos | La flecha larga señala el lado favorecido |
| Flecha gruesa hueca, Inhibición (⊣), Flecha de dipolo | Flujo, inhibición o polaridad del enlace |

Cambie el tipo en la lista. **Invertir sentido** permuta los extremos. En curvas y anzuelos, mueva el centro o ajuste **Curvatura**. **Invertir curvatura** solo cambia el arco. En anzuelos, use `T` para anotar.

**Paso siguiente.** Seleccione la estructura. `Ctrl+→` añade a la derecha flecha y copia editable. La flecha evita el texto. Se conservan las revisiones. Cuatro direcciones. [Rutas](#guide-62).

> [!TIP]
> Seleccione a la vez una flecha de reacción recta y un texto independiente. Elija **Usar como condición superior** o **Usar como condición inferior**. Para separar el texto, seleccione la condición y elija **Desvincular de la flecha**.

<a id="guide-47"></a>

### Balance y rendimiento

Abra `esterification.chemdoc` y elija **Análisis → Análisis de reacciones → Tabla estequiométrica…**. Aparecen en orden ácido acético, etanol, acetato de etilo y agua.

![① Ajustar ecuación　② Usado / obtenido　③ Masa teórica (mg)　④ Rendimiento (%)](figs/es/lab-stoich.webp)

1. Compruebe los reactivos al inicio de la flecha y los productos en la punta. Excluya disolventes y catalizadores en **Papel**. Si hace falta, pulse **Invertir reacción** y luego ①. Los cuatro coeficientes son 1.
2. Elija las unidades. En ② introduzca **1 mmol** de ácido y **3 mL** de solución de etanol a **0,5 mol/L**. Resultan 1,5 mmol de etanol, o 1,5 equivalentes. El ácido es el reactivo limitante. Los equivalentes se refieren a los moles del primer reactivo limitante. El factor compara cada cantidad con su requisito estequiométrico. El etanol aporta 1,5 veces lo necesario, un exceso del 50 %.
3. En ③ la masa teórica de éster es 88,11 mg. Con 75 mg aislados al 100 % de pureza, ④ da un rendimiento de **85,1 %**. Deje en blanco la cantidad de agua para omitir su rendimiento.
4. Las cantidades se conservan en la pestaña. Revise el ámbito, marque **Guardar con el dibujo**, cierre la tabla y guarde el `.chemdoc`. Un ámbito nuevo sustituye la tabla del paso. Desmarcar elimina sus cantidades y se puede deshacer. Antes de compartir puede borrar todas las cantidades. Conserve el original y el TSV. Las versiones antiguas no leen los dibujos protegidos con tablas. Comparta una [copia compatible](#guide-105).

En mg o g puede indicar la pureza. En mL indique la concentración molar. El ajuste verifica elementos, isótopos y carga. Si hay varias soluciones independientes, introduzca los coeficientes a mano.

Pulse la estructura al inicio de la fila para localizarla. La tabla [se acopla](#guide-21) y conserva los datos.

<a id="guide-48"></a>

### Correspondencia de átomos

En `esterification.chemdoc` elija **Análisis → Análisis de reacciones → Mapeo de átomos…**. Compruebe el papel de cada componente y compare los átomos con el mismo número.

![① Mapeo　② EtOH　③ EtOAc　④ Copiar SMILES de reacción　⑤ Pares de átomos](figs/es/lab-map.webp)

1. Si ① ofrece varias opciones, compare los enlaces rotos en naranja, los nuevos en azul y los cambios de la tabla inferior. La conectividad por sí sola puede dejar dudas sobre el origen de los átomos.
2. Para conservar el oxígeno del etanol en el éster, pulse el oxígeno ② a la izquierda y luego ③ a la derecha. Un punto junto al número marca la fijación. O 7 se enlaza con C 2.
3. Vuelva a pulsar el átomo fijado a la izquierda para soltar el par o use **Quitar fijaciones** para empezar de nuevo. Si faltan productos, marque **Permitir mapeo parcial**.
4. Abra ⑤ para ver los pares. ↑ y ↓ cambian de fila, Espacio fija o libera e Intro localiza. Ajuste el zoom con + y −. Pulse ④ para copiar el SMILES de reacción.

TSV incluye cambios y pares, SVG el esquema. Las fijaciones se mantienen en el mismo ámbito hasta editar o cerrar el documento. Guarde las [correspondencias importadas](#guide-57) en `.chemdoc`.

**Exportar RXN…** guarda las funciones y el mapeo actuales en RXN V3000. Exporte antes de cerrar el documento para conservar los pares fijados temporalmente.

<a id="guide-59"></a>

### Alinear y organizar una reacción

Abra `esterification.chemdoc`. Pulse `V` y arrastre el producto por un enlace. Suelte cuando la guía discontinua coincida con la flecha. Mantenga `Alt` para mover libremente. Pulse `Shift` durante el arrastre para fijar un eje o `Esc` para cancelar.

![El producto queda en el eje de la flecha. Las marcas indican espacios iguales a ambos lados del signo +.](figs/snap-reaction.webp)

Ver → Guías inteligentes también alinea bordes y líneas de base. Pulse la esquina de las Reglas para cambiar entre cm y pt. Mueva la intersección de Guías en cruz para fijar el origen. Si lo prefiere, active Ajustar a la cuadrícula. Las guías no se exportan.

En `figure-text.chemdoc`, haga doble clic en la flecha. Pulse `Ctrl+Shift+X` o elija Estructura → Dibujar reacciones → Organizar reacción. Sitúe los reactivos auxiliares encima de la flecha. Para varias etapas consulte [74 · Rutas de varias etapas](#guide-62).

![① Espaciado　② Longitud de flecha　③ Aplicar diseño](figs/es/rx-arrange.webp)

Ajuste ① y deje ② en blanco para adaptar la flecha a las condiciones. Una reacción más ancha que el ancho total se reparte en varias líneas. Revise los signos + añadidos y los rótulos inferiores. Pulse ③. `Ctrl+Z` deshace el cambio completo.

<a id="guide-62"></a>

### Rutas de varias etapas

Abra `route.chemdoc`. Sus seis etapas están en una sola línea y la barra de estado avisa de que superan dos columnas. Haga clic en ese aviso o pulse `Ctrl+Shift+X`.

![① Ancho total　② Salto de línea　③ Alineación　④ Alinear sistemas de anillos coincidentes　⑤ Aplicar diseño](figs/es/route.webp)

1. En ① elija el ancho de una o dos columnas o un ancho propio. La ruta se divide en filas de ese ancho. **Sin saltos de línea** mantiene una sola fila.
2. En ② elija la posición de la flecha. **Flecha al inicio de la línea** abre la línea siguiente. **Ida y vuelta (serpentina)** alterna el sentido. **Conservar filas y columnas** mantiene los saltos. Si una flecha de reacción importada quedara sola en una fila, se coloca en vertical para unir las filas.
3. Las condiciones largas se dividen de preferencia tras comas o puntos y coma. Desmarque **Partir condiciones largas** para conservar una línea.
4. Marque ④ si los anillos del mismo tamaño y orientación tienen una correspondencia única. Los anillos bencénicos y los de seis miembros fusionados, como en el naftaleno, admiten formas de Kekulé distintas si son neutros y solo contienen carbono. Se trasladan sin cambiar los órdenes de enlace. Pulse ⑤. Los nombres y condiciones acompañan al dibujo. `Ctrl+Z` deshace el cambio.

Para organizar solo una parte, seleccione antes sus estructuras y flechas. Los esquemas ramificados, convergentes y cíclicos conservan su forma. Se alinean, pero no se reparten en líneas. Seleccione todas las flechas de reacción. En [edición por lotes](#guide-67), marque **Organizar la reacción al aplicar** si aparece para ver la ruta completa.

Para dibujar una ruta con rapidez, pulse `Ctrl+→` con una estructura seleccionada y edite la copia situada tras la flecha nueva. También puede pulsar `Ctrl+I` e introducir el [SMILES de reacción](#guide-57) `A>agente>B>agente>C`.

<a id="guide-67"></a>

### Revisar ruta de reacción

![① Tabla estequiométrica…　② Cerrar](figs/es/route-check.webp)

1. Abra `linked-yield.chemdoc` y elija **Análisis → Análisis de reacciones → Revisar ruta de reacción**. Revise las funciones y coeficientes en la tabla guardada de ①. Sin tabla se parte de coeficientes de 1. Omitir subproductos puede generar avisos.
2. Con **Guardar con el dibujo** activo, cambie la masa de acetato de etilo obtenida de 75 mg a 70 mg. El rendimiento pasa de 85,1 % a 79,4 %. Revíselo en **Condiciones** y use **Usar rendimiento**. La entrada manual elimina el vínculo.
3. Cierre con ②. **Plantillas de reacción** incluye rutas ramificadas, convergentes y paralelas. Sustituya los marcadores y revise la disposición con Ctrl+Shift+X. Las plantillas guardadas excluyen registros, tablas y rendimientos.

En la [edición por lotes](#guide-17), elija **Usar condiciones de este paso** antes de escribir para copiar los campos comunes del paso visible. Cada paso conserva rendimiento y notas. En **Plantillas de condiciones** puede guardar reactivos, catalizador, disolvente, temperatura y tiempo localmente. Haga clic en la vista previa para ampliarla, desplácese para verla y vuelva a hacer clic para ajustarla. Si también organiza la reacción, `Ctrl+Z` deshace el texto y la disposición de una vez.

> [!NOTE]
> Si la ruta ocupa varias filas, compruebe los reactivos y productos en **Revisar ruta de reacción**. Seleccione una flecha y elija **Etapa de la flecha seleccionada** en la hoja de cálculo. Revise la cantidad obtenida y el rendimiento.

<a id="guide-81"></a>

### Cantidades por etapa

![① Cantidad objetivo　② Paso 2　③ Métricas de masa　④ TSV　⑤ Guardar plan](figs/es/guide-plan.webp)

1. Abra `stepwise.chemdoc` y elija **Análisis → Análisis de reacciones → Cantidades por etapa**. En ①, fije como objetivo 6 mmol del producto de la etapa 2.
2. En ②, confirme que el etanol procede de la etapa 1. Los rendimientos del 80 % y el 75 % dan un 60 % global. Revise los aportes externos y las cantidades por etapa.
3. Compare AE, RME y PMI en ③. Con las proporciones reales y 1,5 g de otros materiales en la etapa 2, el PMI es 4,90. Pulse ④ para exportar TSV y ⑤ para guardar el plan en el dibujo.

<a id="guide-100"></a>

### Reparto y comparación de rutas

![① Déficit　② Reparto　③ Exportar TSV…　④ Guardar plan](figs/es/guide-split.webp)

1. Abra `allocation.chemdoc`. Pulse ① en **Análisis → Análisis de reacciones → Cantidades por etapa**. En ② se necesitan 40 mg y 35 mg de un lote de 70 mg. Faltan 5 mg. Revise origen, lotes y masa real.

2. Consulte rendimiento global, AE, PMI y factor E en **Comparar rutas** y **Métricas de masa**. Exporte TSV en ③ y guarde en ④. En **Revisar ruta de reacción** revise **Centro de reacción…**, marque la confirmación y use **Exportar pasos en ZIP…**.

3. Con Ctrl+Shift+X fije el ancho y active **Redistribuir al editar**. Compruebe flechas y condiciones tras sustituir un intermedio. Ajuste antes los bloqueos en conflicto.

## RMN y espectrometría de masas

<a id="guide-49"></a>

### Predecir desplazamientos de RMN

Abra `spectra.chemdoc` y elija **Análisis → Predicción de RMN…**. Empiece por la primera molécula, el acetato de etilo.

![① Estructura　② Núcleo　③ Superponer　④ Frecuencia de observación　⑤ Sitio　⑥ Exportar análisis de picos　⑦ Copiar desplazamientos](figs/es/nmr.webp)

1. En ① elija C₄H₈O₂ y en ② ¹H. Cambie a DMSO-d₆. Con ③ superponga la predicción en CDCl₃. El azul indica el disolvente actual y el naranja la referencia. Δδ es el valor actual menos el de referencia.
2. En ④ escriba `600` y pulse Intro. La frecuencia convierte ppm en Hz. Cambie a ¹³C para ajustar su frecuencia por separado.
3. Señale un pico azul o naranja para ver el sitio en ⑤ y en la estructura. En la tabla cambie de fila con ↑ y ↓ y de espectro principal a referencia con ← y →.
4. Con ⑥ exporte el informe SVG con estructura, vista actual y tabla completa de picos. Para ampliar y medir, vea [Medir y exportar picos](#guide-50).
5. Con ⑦ copie los desplazamientos predichos del espectro principal en orden decreciente de δ. Para ¹H se indica entre paréntesis el número previsto de protones.

Para ¹H y ¹³C hay CDCl₃, DMSO-d₆ y **Sin especificar**. Los protones intercambiables en DMSO-d₆ usan una predicción general sin diferencia entre disolventes. ¹⁹F y ³¹P usan modelos generales. Vea errores y fuentes en **Modelos y datos**.

<a id="guide-50"></a>

### Medir y exportar picos

En el espectro de ¹H de [Predecir desplazamientos de RMN](#guide-49) desactive la superposición. La posición del puntero aparece arriba a la derecha. Cerca de un pico se destaca el sitio a la izquierda.

![① Medir distancia　② Picos en el intervalo　③ Δδ · Δν](figs/es/nmr-tools.webp)

1. Con ① arrastre desde el pico de 1,97 ppm al de 1,18 ppm. La diferencia en ③ usa valores sin redondear. A 600 MHz, 0,7909 ppm equivale a unos 474,53 Hz.
2. Con ② seleccione de 2,1 a 1,0 ppm. Se cuentan los sitios predichos y los núcleos, en este caso dos sitios y seis protones.
3. En **Ajustes**, elija la anchura de línea y la guía del disolvente. En **Desdoblamiento** elija **Primer orden**. Haga doble clic en la fila CH₂ del acetato de etilo y mida la separación entre líneas contiguas del cuarteto (unos 7,1 Hz). Para ¹H también hay **Simulación de espín**. Sin valores J aplicables solo aparecen los centros.

Con el foco en el gráfico, + y − ajustan el zoom, ← y → desplazan, ↑ y ↓ ajustan la altura 1D, `[` y `]` cambian de vista e Inicio restablece. Pulse el encabezado para ordenar e Intro para centrar el pico.

| Acción | Método |
| --- | --- |
| Zoom | Rueda en el puntero, recuadro de zoom o + y −. |
| Desplazamiento y altura | Arrastre con Mayús o el botón central. Alt y rueda ajustan la altura 1D. |
| Enfoque y reinicio | Doble clic en la fila. Vuelva con Vista anterior. Restablezca con doble clic en el gráfico o con Espectro completo. |
| Etiquetas | Pulse el icono de etiqueta de la barra de herramientas. |
| Exportación | Tabla o TSV para datos. SVG e informe conservan las marcas. Vuelva al zoom de recuadro para borrarlas. El informe añade la estructura y todos los picos. |

<a id="guide-51"></a>

### Correlaciones 2D

En la ventana de RMN abra **2D** en ① y elija el tipo de correlación. El eje horizontal muestra desplazamientos de ¹H. El vertical depende del tipo. Ambos usan ppm.

![① 2D　② HSQC　③ δ ¹H · δ ¹³C](figs/es/nmr-2d.webp)

| Tipo | Condición para mostrar un punto |
| --- | --- |
| HSQC | ¹H y ¹³C conectados directamente por un enlace. |
| HMBC | ¹H y ¹³C separados por dos o tres enlaces. |
| COSY | Protones en átomos pesados vecinos, separados por tres enlaces. |

Para el acetato de etilo en DMSO-d₆ elija HSQC. En ③ seleccione la fila próxima a 4,12 / 60,4 ppm. Se destaca el CH₂ del grupo etoxi a la izquierda. Señale ② y compare otros puntos. Trace un cuadro para ampliar ambos ejes.

Los puntos se generan a partir de la conectividad y los desplazamientos predichos. Su tamaño no indica la intensidad de los picos cruzados.

<a id="guide-52"></a>

### Patrón isotópico

En `spectra.chemdoc` abra **Análisis → Predicción del patrón isotópico…** y seleccione la segunda molécula, el 1,2-dibromobenceno.

![① Ion　② Resolución　③ Intensidad relativa mínima　④ m/z](figs/es/ms.webp)

1. Elija `[M + H]⁺` en ①, 60000 en ② y 0,5 % en ③. Los tres picos principales en *m/z* 234.8753, 236.8732, 238.8712 tienen intensidades en proporción aproximada 1∶2∶1.
2. En ④ lea *m/z*, intensidad relativa y componentes combinados. El pico base vale 100 %. El *m/z* monoisotópico inferior puede diferir del *m/z* del pico más intenso.
3. Aumente el poder de resolución y amplíe picos cercanos para comparar la estructura fina. Baje el umbral para ver picos débiles. Vuelva al espectro completo, cambie de ion y exporte el análisis.

Si hay carga neta, se calcula el ion dibujado. Para moléculas neutras elija aducto, desprotonación o carga múltiple. La predicción cubre la distribución isotópica y excluye los iones fragmento. `[M − H]⁻` elimina primero un H sin marcar o, en su defecto, un ¹H explícito. Se excluyen D y T.

<a id="guide-71"></a>

### Comparar espectros y tablas de picos

![① Importar espectros　② Absorción · Emisión　③ Normalizar · Exportar tabla de picos](figs/es/measured-data.webp)

1. En **Espectros medidos** de `synthetic-record.chemdoc`, marque ambas curvas simuladas en ②. Importe absorción y emisión por separado con ①. Use dos columnas TXT, CSV o TSV, longitud de onda en nm ascendente o descendente e intensidad. También se admiten espectros JCAMP-DX continuos en nm. Si falla el control de diferencias, compare la línea indicada con el último valor de la línea anterior.
2. La normalización en ③ solo modifica el gráfico. Señale la curva para leer la intensidad original. Tras hacer clic, use ← → para los puntos y ↑ ↓ para los espectros. Exporte valores originales, picos o SVG. El ZIP contiene un TSV de dos columnas por espectro y una tabla de picos.
3. Los picos están en 400 y 500 nm, con anchos a media altura de 36 y 56 nm sobre línea base cero. Verifique compuesto, lote y condiciones antes de **Añadir medida desde los picos**. El desplazamiento de Stokes es 100 nm o 5000 cm⁻¹.

<a id="guide-72"></a>

### Integrales de protón y desdoblamiento de primer orden

![① Desdoblamiento de primer orden　② δ · Integral · J　③ Simular](figs/es/j-lines.webp)

1. En **RMN** de `synthetic-record.chemdoc`, compruebe 400 MHz, DMSO-d₆ y la integración 8 / 8. Revise los protones intercambiables y solapamientos en el espectro original.
2. Abra ①. En ② introduzca por fila el desplazamiento en ppm, la integral y J en Hz. `7.91 2 8.8` da un doblete separado por 0,022 ppm. Omita J para un singlete.

```
7.91 2 8.8
7.01 2 8.8
3.82 3
```

3. Pruebe solo `7.20 2 8.4×2 1.2`. En ③ aparecen seis líneas. Exporte posiciones y áreas relativas en TSV. Se simulan los acoplamientos introducidos de espín ½ sin efectos de segundo orden.

<a id="guide-84"></a>

### Simulación de espín

![① Ajustes　② Desdoblamiento　③ CH₂　④ Exportar análisis de picos…](figs/es/guide-spin.webp)

1. Abra `spectra.chemdoc` y elija **Análisis → Predicción de RMN…**. Para el espectro de ¹H del acetato de etilo, abra ① y seleccione **Primer orden** en ②.
2. Haga doble clic en la fila CH₂ en ③ para ampliar el cuarteto. La separación entre líneas es de unos 7,1 Hz. Cambie a **Simulación de espín** para estudiar el efecto del acoplamiento fuerte.
3. El cálculo admite 7 protones por red local. Para redes mayores se usa la aproximación de primer orden con los acoplamientos conocidos. Exporte el análisis de picos en ④ y anote el disolvente y la frecuencia.

<a id="guide-101"></a>

### Comparar espectros de RMN

![① Referencia　② Átomo　③ Disolvente　④ Vínculo　⑤ Exportar SVG…](figs/es/guide-signals.webp)

1. En `series.chemdoc` abra **Análisis → Comparar espectros de RMN**. Elija la primera estructura en ①, C2 en ② y CDCl₃ en ③. Corrija las correspondencias en ④. Ambos núcleos siguen el mismo sitio.

2. Apile o superponga. Arrastre para ampliar y haga doble clic para volver. Δδ usa centros sin redondear. El carbono de la fila 2 da +0,03 ppm. Use ⑤ para SVG y TSV para recalcular.

3. En la [predicción individual](#guide-49) elija un sitio 1D, rellene **Asignación del pico** y pulse Intro. Active **Incluir asignaciones** para incluir anotaciones.

## Propiedades en disolución y fotofísica

<a id="guide-73"></a>

### Ajustar pKₐ por valoración y estimar log D

![① Ajustar pKₐ con datos de valoración　② pH y señal　③ Ajustar pKₐ](figs/es/titration.webp)

1. Abra **Análisis → Disociación y reparto**, despliegue ① y cargue `simulated-titration.tsv` con **Cargar datos…**. En ② figuran el pH y una señal lineal con la fracción de la especie.
2. Compruebe las dos mesetas y pulse ③. El ajuste simulado da pKₐ 4,65. Elija **Usar valor ajustado** e introduzca pH 4,65 y log P 2. La fracción neutra es 50 % y log D aproximadamente 1,70.
3. Se supone un equilibrio y que solo la especie neutra pasa a la fase orgánica. Para bases use el pKₐ del ácido conjugado. La estructura permite estimar log P de la forma neutra. Introduzca o ajuste pKₐ por separado.

<a id="guide-85"></a>

### Emisión y cromaticidad

![① Emisión y cromaticidad　② Espectro de emisión　③ Tipo de intensidad　④ Calcular　⑤ SVG](figs/es/guide-emission.webp)

1. Abra `synthetic-record.chemdoc` y elija **Análisis → Análisis fotofísico…**. Seleccione **Emisión y cromaticidad** en ① y pulse **Ejemplo**.
2. Para sus datos, importe o pegue en ② la longitud de onda (nm) y la intensidad en dos columnas. Elija energía o número de fotones en ③. Revise la línea base y el intervalo y pulse ④. Si hay valores negativos tras la corrección, se integra con signo y se omiten el centroide y las coordenadas de cromaticidad. Revise el mínimo y la línea base.
3. Con paso de 2 nm, el ejemplo da un máximo de 526 nm, FWHM de 86,9 nm, centroide de 530,7 nm e integral de 97,3. Elija CIE 1931 para ampliar el diagrama con el punto (0,267 / 0,552).
4. Pase el puntero para ver más cifras. Use ⑤ para SVG o elija TSV para obtener valores. Con datos propios puede añadir una medición. Los ejemplos sirven para practicar.

> [!TIP]
> También puede ir a **Fichas de compuestos → Fotofísica**. Compruebe las condiciones de adquisición y las unidades de intensidad de la muestra y la referencia.

<a id="guide-86"></a>

### Ajuste de tiempos de vida

![① Curva de decaimiento　② Unidad de tiempo　③ IRF　④ Calcular　⑤ SVG](figs/es/guide-decay.webp)

1. Abra **Fichas de compuestos → Fotofísica → Ajuste de tiempos de vida**. Introduzca en ① tiempo creciente e intensidad. Seleccione en ② la unidad de tiempo y entre 1 y 3 componentes o el modo automático.
2. Ajuste el intervalo y el fondo. Si tiene una IRF, introdúzcala en ③ alineada con el decaimiento, en la misma malla uniforme y con el mismo número de puntos. Pulse ④.
3. Examine los residuos y errores estándar. En el ejemplo, la vida media ponderada por amplitud τA es 2,37 ns y la ponderada por intensidad τI es 3,83 ns. Exporte la figura o los datos en ⑤. Si el fondo ajustado de Poisson llega al límite cero, los SE suponen el fondo fijo en cero. Para una sola exponencial, el rango de perfil con ΔD = 3,84, si aparece, solo indica sensibilidad. No es un intervalo de confianza.

<a id="guide-87"></a>

### Rendimiento cuántico relativo

![① Muestra　② Referencia　③ n　④ Φref　⑤ Calcular](figs/es/guide-quantumyield.webp)

1. Abra **Fichas de compuestos → Fotofísica → Rendimiento cuántico relativo**. Introduzca para la muestra ① y la referencia ② la absorbancia a la longitud de excitación y la integral de fotones corregida. Mantenga las mismas condiciones de medida.
2. Introduzca los dos índices de refracción en ③ y el rendimiento porcentual de referencia en ④. Use un punto o al menos tres por serie. Ajustar la ordenada en el origen exige al menos tres por serie.
3. Pulse ⑤. Con Φref = 55 %, el ejemplo da Φ = 46,59 %. SE recoge la incertidumbre de las pendientes. Evalúe por separado la calibración y los efectos de filtro interno. Con intercepto fijo, un R² negativo indica más error que predecir con la media. Revise el blanco y el intercepto.

<a id="guide-88"></a>

### Stern–Volmer

![① Concentración y señal　② Unidad de concentración　③ Desactivación dinámica　④ Calcular](figs/es/guide-quenching.webp)

1. Elija Stern–Volmer en **Fichas de compuestos → Fotofísica**. En ① introduzca concentración de desactivador e intensidad o tiempo de vida para al menos tres concentraciones distintas, incluido cero.
2. Compruebe unidades y señal en ② y pulse ④. El ajuste usa I₀/I o τ₀/τ y expresa KSV en M⁻¹. Si R² es negativo con intercepto fijo, revise el blanco y el intervalo lineal de concentraciones.
3. Si hay indicios independientes de desactivación dinámica, introduzca en ③ el tiempo de vida sin desactivador τ₀ (ns) y pulse ④ para calcular kq. La linealidad por sí sola no identifica el mecanismo.

<a id="guide-102"></a>

### Predecir pKₐ, log S y estructura fina isotópica

![① Según la estructura　② pH　③ Fracción neutra　④ Exportar datos…](figs/es/guide-estimate.webp)

1. Importe `O=C(O)c1ccccc1` con Ctrl+I. En **Análisis → Disociación y reparto**, ① estima pKₐ 3,7 y log S −1,3 para el ácido benzoico con intervalos de predicción del 90 %.

2. Introduzca pH 3,75 en ② y lea la fracción neutra en ③. Pase el ratón sobre pKₐ para ver el valor usado. Escribir lo sustituye. Exporte en ④.

![① Resolución　② Gaussiano　③ Componentes agrupados　④ Exportar análisis de picos…](figs/es/guide-profile.webp)

3. Importe cafeína `Cn1cnc2c1c(=O)n(C)c(=O)n2C`. En **Predicción del patrón isotópico** elija [M + H]⁺, 30000 en ①, umbral 0,01 % y **Gaussiano** en ②.

4. Haga doble clic en *m/z* 196,0901 en ③ para ver cuatro contribuciones. Sepárelas con **Isotopólogos**. Exporte el informe en ④.

> [!NOTE]
> Abra **Método y ámbito de aplicación** y revise las entradas y el dominio de validez. Mantenga las predicciones separadas de las medidas.

<a id="guide-103"></a>

### Asignar espectros

![① Espectro　② Tipo　③ Estructura vinculada　④ Añadir a las fichas](figs/es/guide-channels.webp)

1. En `synthetic-record.chemdoc` abra **Fichas de compuestos → Espectros medidos**. Indique el mismo lote nuevo (p. ej., Demo-B) y las mismas condiciones para ambas curvas. Con **Importar espectros…** elija juntos `simulated-abs.tsv` y `simulated-em.tsv`.

2. Marque ①, revise absorción y emisión en ② y elija la misma estructura en ③. Tras ④ marque ambas curvas y use **Añadir medida desde los picos** para el desplazamiento de Stokes. Para CIE 1931 marque solo emisión. Pulse **Aplicar**. Revise nombres de archivo y datos antes de compartir. [Unidades](#guide-118)

<a id="guide-118"></a>

### Unidades de intensidad de emisión

![① Datos y unidad original　② Tipo de intensidad](figs/es/guide-q-units.webp)

1. Elija emisión en Análisis fotofísico. Para practicar, cambie Intensity por `Emission (photons/s/nm)` en el archivo simulado `simulated-em.tsv`. Pegue los datos en ①.

2. Compruebe Fotones en ②. W/nm expresa potencia espectral. Para counts o a.u., consulte los ajustes del equipo. La unidad original sigue visible tras la selección manual.

3. El cálculo CIE 1931 convierte el espectro con la energía de los fotones. 560 mAU y 0.56 AU indican la misma absorbancia. Revise los valores y unidades originales en el TSV.

## Confórmeros 3D y química computacional

<a id="guide-74"></a>

### Examinar y medir confórmeros 3D

![① Coordenadas 3D del archivo　② Confórmero · Vista](figs/es/conformer.webp)

1. Abra `lactic-acid-3d.sdf` con **Análisis → Confórmeros 3D → Abrir archivo 3D…**. Ver las coordenadas guardadas no requiere complementos ni modifica el dibujo 2D.
2. Arrastre en ① para girar, use la rueda para ampliar y Home para restablecer. Seleccione 2, 3 o 4 átomos en orden para medir distancia, ángulo o diedro. Cambie confórmero o estilo en ②.
3. Para generar desde 2D, coloque la carpeta `OpenDraw-3D` correspondiente junto a `OpenDraw.exe`. Especifique la estereoquímica. Los confórmeros ETKDGv3 se optimizan con un campo de fuerza. Compare ΔE solo dentro del mismo cálculo. Sin R/S o E/Z, los candidatos pueden ser estereoisómeros diferentes. La ventana 3D oculta el ΔE del campo de fuerza y desactiva la exportación de candidatos.

<a id="guide-117"></a>

### Recuperar coordenadas 3D originales

![① MOL 3D original　② Marcar como revisado](figs/es/guide-q-3d.webp)

1. Abra `lactic-acid-3d.sdf`. En Revisión de importación del menú Estructura, compruebe cuñas, dobles enlaces y grupos estereoquímicos. El lienzo muestra una proyección 2D.

2. Si hay copia 3D, ① exporta la tabla de conexiones y las coordenadas originales con cabecera nueva y sin campos SD. Conserve el original. Las ediciones del dibujo no modifican la copia.

3. ② solo cambia el estado de revisión. El grupo AND deja abierta la configuración absoluta. Puede quitar la copia antes de compartir.

<a id="guide-83"></a>

### Orbitales moleculares

![① Fase gaseosa　② HOMO　③ Energías orbitales　④ Exportar…](figs/es/guide-orbital.webp)

1. Use el paquete con `OpenDraw-3D` y `OpenDraw-xTB`. Abra `dimethyl-ndi.chemdoc` y elija **Análisis → Orbitales moleculares**. Mantenga ① y pulse **Calcular**.
2. El cálculo GFN2-xTB de punto único sobre el confórmero del campo de fuerza da HOMO ≈ −11,49 eV y LUMO ≈ −9,59 eV. La diferencia es 1,90 eV. Los colores indican las fases del orbital.
3. Cambie de orbital en ②. Arrastre para girar y use la rueda para ampliar ambas vistas. Despliegue ③ para ver las ocupaciones. Vuelva a calcular al cambiar de confórmero o de medio ALPB.
4. En ④ elija PNG, TSV, CUBE, XYZ o un archivo de entrada. Con **Importar archivos…**, abra un registro de Gaussian u ORCA. Verifique los niveles de un mismo paso del cálculo.

> [!NOTE]
> Las energías dependen del método, del confórmero y del medio. La diferencia HOMO–LUMO no equivale directamente a la brecha óptica.

[SOMO](#guide-106)　[ESP](#guide-107)　[CUBE / Molden](#guide-108)　[XYZ](#guide-109)　[ALPB](#guide-110)　[ODMO](#guide-112)

<a id="guide-111"></a>

### Punto único u optimización de geometría

![① Tarea　② Opciones de cálculo　③ Cambio de la brecha](figs/es/guide-q-task.webp)

1. Importe `O` con Ctrl+I. En Orbitales moleculares, elija en ① un punto único para fijar las coordenadas 3D o una optimización para ajustar las posiciones. Ambos dan los orbitales de la geometría final.

2. Active Muestrear el potencial electrostático en ② y optimice en fase gaseosa. En ③, la brecha del agua pasa de 14.16 a 14.39 eV. Confirme el mínimo con un cálculo de frecuencias.

![① Orbitales para redibujar　② Malla orbital　③ Archivo de entrada](figs/es/guide-q-formats.webp)

3. Elija ① para volver a dibujar o ② para la malla CUBE del orbital seleccionado. Después pulse Exportar. Esc cierra la lista.

4. ③ crea un archivo de entrada de fase gaseosa. Ejecútelo por separado en Gaussian u ORCA.

<a id="guide-104"></a>

### Gaussian y ORCA

![① Química computacional　② Importar…　③ Vista previa de la estructura　④ Tarea　⑤ Exportar…](figs/es/guide-external.webp)

1. Importe `O` con Ctrl+I. En **Análisis → Fichas de compuestos**, elija ①. Guarde las coordenadas (Å) en `water.xyz`, importe en ② y revise ③.

```
3
H2O
O 0 0 0
H 0.964 0 0
H -0.24 0.92 0
```

2. En ④ elija optimización, PBE0, def2-TZVP, q = 0 y multiplicidad 1. En ⑤ exporte GJF para Gaussian o INP para ORCA. Para excitaciones verticales TD-DFT o TDA, elija un singlete de capa cerrada en fase gaseosa e indique el número de estados.
3. Ejecute ese programa aparte. Tras la terminación normal, importe el `.log` o `.out` completo en ②. Revise en las líneas indicadas la geometría, la carga, el espín total y los niveles HOMO / LUMO, SOMO o α / β disponibles. Pulse **Añadir a las fichas** y **Aplicar** y guarde.
4. Para ΔE (actual − referencia), elija una referencia con la misma estructura y ajustes. ΔG exige además optimizaciones convergidas en fase gaseosa, todas las frecuencias de vibración positivas e idénticos modelo térmico, temperatura y presión. CSV / TSV en ⑤. [Orbitales](#guide-83)

> [!WARNING]
> La ficha guarda un resumen. Conserve la salida. Las coordenadas solas no incluyen energía. Revise los modos para confirmar un mínimo. Repita el cálculo si cambia la estructura. Las versiones antiguas pueden rechazar los campos nuevos.

<a id="guide-112"></a>

### Redibujar orbitales de un registro

![① Verificar ODMO…　② Redibujar orbitales](figs/es/guide-q-replay.webp)

1. Calcule un punto único en fase gaseosa para `CCO`. Antes de cerrar, [exporte el ODMO](#guide-111), pulse Añadir a las fichas y guarde el dibujo.

2. Elija la entrada en Fichas de compuestos → Química computacional y el archivo `.odmo` en ①. Si coinciden, ② restaura la vista y los orbitales sin repetir el cálculo. Una discrepancia deja intacto el registro.

3. También puede importar el archivo en la ventana de orbitales. SHA-256 verifica el contenido. Compruebe aparte la procedencia y revise las coordenadas y los coeficientes antes de compartirlo.

<a id="guide-106"></a>

### Radicales y espín

![① spGFN2-xTB · α / β　② Multiplicidad　③ Canal de espín　④ Vista y exportación](figs/es/guide-mo-spin.webp)

1. Importe `[CH3]` con Ctrl+I. En **Análisis → Orbitales moleculares**, elija spGFN2-xTB en ①. El radical metilo es un doblete. Confirme 2S + 1 = 2 en ② antes de calcular.
2. Alterne entre α y β en ③ y revise las ocupaciones y energías de cada canal. Despliegue ④ y elija **Densidad de espín** a la izquierda para ver la diferencia de densidades electrónicas.
3. En GFN2-xTB convencional ambos espines comparten orbitales espaciales. Solo se indica SOMO si el orbital tiene ocupación simple. Si la ocupación es fraccionaria, revise los valores.

> [!WARNING]
> La polarización de espín solo se admite aquí en cálculos de punto único en fase gaseosa. Varios centros radicalarios pueden dar distintos espines totales. Verifique la asignación. El modelo apareado de 2S + 1 = 1 no describe singuletes de capa abierta.

<a id="guide-107"></a>

### Optimización de la geometría y potencial electrostático

![① Optimización　② Opciones de cálculo　③ Muestrear el potencial electrostático　④ Cargas atómicas y momento dipolar](figs/es/guide-mo-esp.webp)

1. Importe `O` con Ctrl+I. En **Análisis → Orbitales moleculares**, elija ① en fase gaseosa con 2S + 1 = 1. Despliegue ②, marque **Muestrear el potencial electrostático** y calcule.
2. ③ muestra los puntos de xTB en la superficie de van der Waals, rojo para valores negativos y azul para positivos. En **Vista y exportación**, elija **Átomos y enlaces** a la izquierda. Active **Etiquetas de carga** y **Sentido del dipolo**.
3. En ④ revise las coordenadas (Å), las cargas parciales (e) y el momento dipolar (D). La flecha va de − a +. El TSV incluye coordenadas iniciales y optimizadas. El XYZ usa la geometría optimizada.

> [!NOTE]
> Tras converger se necesita un análisis de frecuencias para identificar un mínimo. Las cargas parciales dependen del método. En sistemas cargados, el momento dipolar también depende del origen de coordenadas.

<a id="guide-108"></a>

### Lectura de CUBE y Molden

![① Unidad de coordenadas　② Tipo de datos　③ Isovalor　④ PNG…](figs/es/guide-mo-file.webp)

1. En el ejemplo anterior, exporte el LUMO de la derecha como CUBE. Abra el archivo `.cube` con **Orbitales moleculares → Importar archivos…**.
2. En ① revise la unidad de los vectores de los ejes y del origen, bohr o Å. Elija ψ · MO en ② y ajuste ③ para ver la isosuperficie. Indique densidad electrónica, ESP o NTO solo si la fuente lo confirma.
3. Guarde la imagen con ④. En `.molden` puede elegir el orbital. Compruebe primero el espín, la energía y la ocupación. Solo se admiten algunas representaciones de la base. Si Ene contiene ocupaciones o es ambiguo, se muestran los valores originales sin eV.

> [!NOTE]
> La vista de solo lectura conserva el dibujo y el archivo de cálculo. El tipo cambia la etiqueta sin convertir los valores. Las líneas se estiman por distancia. Si la isosuperficie toca el borde, amplíe la malla original.

<a id="guide-109"></a>

### Complejos metálicos a partir de coordenadas

![① Importar archivos…　② Multiplicidad　③ Carga total　④ Calcular](figs/es/guide-mo-metal.webp)

1. Guarde este ejemplo (Å) en `cucl4.xyz`. Impórtelo con ① en **Análisis → Orbitales moleculares**.

```
5
CuCl4 demo
Cu 0 0 0
Cl 1.3 1.3 1.3
Cl 1.3 -1.3 -1.3
Cl -1.3 1.3 -1.3
Cl -1.3 -1.3 1.3
```

2. Fije ② 2S + 1 = 2 y ③ q = −2. Revise coordenadas, coordinación, estado de oxidación y espín. Marque ambas casillas y pulse ④. Un MOL o SDF 3D debe incluir todos los hidrógenos.

> [!WARNING]
> Solo se admiten complejos mononucleares compatibles y cálculos de punto único en fase gaseosa. Estas coordenadas ideales no determinan la geometría estable ni el espín del estado fundamental.

<a id="guide-110"></a>

### Comparar confórmeros y medios

![① Estructura / Confórmero　② Disolvente　③ Exportar… TSV　④ Comparar niveles de energía](figs/es/guide-mo-series.webp)

1. Importe `CCO` con Ctrl+I y abra **Análisis → Orbitales moleculares**. En **Opciones de cálculo**, elija **Todos los medios** y ejecute un cálculo de punto único.
2. Con ① y ② compruebe el mismo confórmero de etanol en fase gaseosa y en seis disolventes ALPB. Exporte el TSV en ③ y abra ④ para comparar los niveles (eV). La energía total se expresa en Eₕ. La tabla conserva hasta 48 filas y el gráfico muestra las 12 últimas. α y β se conservan en pareja. Al cancelar se omite el lote nuevo.
3. En **Todos los confórmeros**, la numeración sigue el orden de las energías iniciales del campo de fuerza. En **Vista y exportación**, puede elegir una sola vista con fondo transparente para el PNG.

> [!NOTE]
> La ventana puede reutilizar resultados en idénticas condiciones. Exporte los datos antes de cerrar. Verifique método, carga, espín y geometría antes de comparar.

<a id="guide-113"></a>

### Niveles y cargas de fragmentos

![① Anchura gaussiana　② Exportar　③ Intervalos adyacentes](figs/es/guide-q-levels.webp)

1. Abra `dimethyl-ndi.chemdoc` y calcule un [punto único en fase gaseosa](#guide-83). En Análisis de cálculos → Distribución de niveles, fije σ en 0.15 eV en ①. Pondere por número de orbitales u ocupación.

2. Exporte TSV o SVG con ②. La separación HOMO–LUMO en ③ es 1.8973 eV. El ancho solo afecta a la curva. La integral gaussiana en el intervalo visible puede diferir ligeramente de la suma de trapecios de los puntos exportados.

3. Introduzca `1, 2, 4-6` en Cargas de fragmentos para sumar las cargas parciales de esos átomos. Las cargas formales se muestran aparte.

<a id="guide-114"></a>

### Comparar geometría y órdenes de enlace

![① RMSD tras el ajuste　② Índices atómicos　③ Índice de Wiberg](figs/es/guide-q-geometry.webp)

1. Tras [optimizar el agua](#guide-111), abra Geometría y órdenes de enlace. ① indica la desviación cuadrática media de las posiciones tras eliminar la rotación y la traslación globales.

2. Escriba `2, 1, 3` en ②. El ángulo H–O–H pasa de 104.0° a 107.3°. Dos índices dan una distancia y cuatro un ángulo diedro.

3. En ③, el WBO de O–H es 0.920. Los pares sin datos quedan en blanco. Con el muestreo activo, Potencial electrostático indica los cuantiles de los puntos de la superficie.

<a id="guide-115"></a>

### Examinar perfiles de orbitales

![① Colocalización　② Plano　③ Par de átomos](figs/es/guide-q-profile.webp)

1. Abra Perfiles de orbitales para el HOMO y el LUMO del [ejemplo de niveles](#guide-113). ① vale alrededor de 0.54 e indica la coincidencia espacial de las densidades orbitales. No permite deducir la intensidad de transición.

2. Elija XY, XZ o YZ en ② y mueva el deslizador. En ③, escriba `1, 2` para ver la densidad entre los núcleos. Exporte los datos en TSV o la curva en SVG.

3. Se agrupan los niveles vecinos separados por 0.001 eV o menos. Solo se suman las densidades de grupos completos. Compare con el mismo paso de malla.

<a id="guide-116"></a>

### Cargas de fragmentos entre confórmeros

![① Exportar TSV　② Índices del fragmento　③ Cambio de carga](figs/es/guide-q-fragment.webp)

1. Importe `CCCCCC` con Ctrl+I. En Opciones de cálculo, elija Todos los confórmeros y calcule. Use la primera fila como referencia. Cambie Agrupar por elemento por Cargas de fragmentos.

2. Escriba `2, 3` en ②. Los confórmeros de igual origen y orden atómico comparten índices. Entre registros, asigne los átomos en el orden de elementos e isótopos de referencia. Se omiten las filas vacías.

3. Lea Δq en ③ y guarde con ①. Compare condiciones compatibles. Para las diferencias de energía total también se requiere la misma molécula.

## Exportación, Office y MCP

<a id="guide-34"></a>

### Exportar una figura

![① Formato　② Ámbito　③ Resolución de imagen　④ Fondo　⑤ Ancho de salida　⑥ Exportar](figs/es/export.webp)

El ancho de salida parte del tamaño real. Elija una columna del estilo del documento o introduzca entre 0,1 y 200 cm, incluidos los márgenes. PNG, TIFF, PDF, SVG y EMF conservan las proporciones. Compruebe el tamaño mínimo de letra, incluidos subíndices y superíndices, y el trazo más fino. El original no cambia. La resolución solo cambia el número de píxeles del mapa de bits. Abra **Revisar figura** para fijar los mínimos de texto y trazo que exige la revista. Los índices se indican por separado. **Localizar** vuelve al dibujo. **Vista en grises** solo afecta a la vista previa.

1. Use `Esc` para quitar la selección o elija **Todo el lienzo**. Para una parte, incluya todos los átomos, textos y flechas, incluso de varias moléculas o registros.
2. `Ctrl+E` / **Archivo → Exportar…** usa **Solo selección** si hay selección, si no, todo. Revise formato, ámbito y vista previa. Se recuerdan formato, resolución, fondo y agrupación SDF tras exportar.
3. Revise cm y columna, píxeles y dpi en PNG/TIFF, registros, líneas y pérdidas en estructuras. Pulse **Exportar…**, elija ubicación y nombre, y revise en la aplicación de destino.

| Formato | Uso | Opciones y límites |
| --- | --- | --- |
| PNG `.png` | Revistas | 150, 300, 600 (inicial) o 1200 dpi. Transparente o blanco. Al superar 12 000 px por lado bajan los dpi. |
| TIFF `.tif` | TIFF exigido | Blanco. Límites PNG. LZW sin pérdida y dpi guardados. |
| PDF `.pdf` | Impresión | Una página al tamaño elegido. Fuentes incrustadas, texto seleccionable. Glifos ausentes como imagen con aviso. |
| EMF `.emf` | Office | Tamaño físico escalable. Para doble clic en Word o PowerPoint para Windows use `Ctrl+J`. Véase [Editar en Word o PowerPoint](#guide-37). |
| SVG `.svg` | Maquetación | Fondo blanco o transparente. En **Texto SVG** mantenga o unifique las fuentes. Desactive **Convertir en trazados** para editar texto en Illustrator o Inkscape. Los contornos fijan los glifos. |
| CDXML `.cdxml`, CDX `.cdx` | ChemDraw | Intercambio de estructuras, estilos, colores, corchetes y gráficos. CDX es binario. Para radicales o listas de elementos, prefiera CDXML. Véase [Abrir y revisar archivos de ChemDraw](#guide-58). Revise las flechas, el texto y los enlaces. En macrociclos conjugados, los enlaces dobles de geometría sin especificar pueden mostrarse cruzados. |

**Ejemplo.** Exporte todo `figure-text.chemdoc` en SVG blanco. Revise flechas, condiciones, rendimientos y superíndice ¹³C. En PNG a 600 dpi verifique los dpi reales. El tamaño sin redondear puede diferir 1 px del cálculo con los cm mostrados. Si se excede, reduzca el ámbito o use vector. Se omite la cuadrícula.

`Ctrl+P` imprime. El dibujo se coloca a tamaño real en el centro de una página A4 y solo se reduce si no cabe. Elija papel, orientación y tamaño en el cuadro de diálogo. Revise la vista previa en **Archivo → Imprimir…** antes de imprimir.

<a id="guide-35"></a>

### Intercambiar estructuras

![① Formato　② Agrupar registros　③ MOL](figs/es/sdf.webp)

![① SDF　② Agrupar registros　③ MOL](figs/es/sdfSplit.webp)

**Dos exportaciones de una sal.** Seleccione `Salt-01` de [Sales y agrupación](#guide-32), exporte ambos SDF y vuelva a abrirlos. **Por registro** da 1 registro con Na⁺, Cl⁻, nombre y lote. **Por componente conexo** da 2 con `Batch`, sin nombre de la sal ni identificadores como CAS. El original no cambia.

| Formato | Uso | Opciones y límites |
| --- | --- | --- |
| MOL `.mol` | Estructuras 2D | **Versión de MOL → Auto / V2000 / V3000**. Una tabla para todos los fragmentos. Un único registro completo admite nombre en la primera línea. Sin campos propios, textos ni flechas. |
| SDF `.sdf` | Bibliotecas y campos | **Versión de MOL + Agrupar registros**. Conserve sales y mezclas agrupadas o separe componentes. Sin textos ni flechas. |
| SMILES `.smi` | Lotes | Una línea por registro, nombre opcional. Sin más campos, disposición ni coordenadas. |

**Cuatro comprobaciones previas**

- V3000 para enlaces de coordinación, ciertos grupos estereoquímicos, coordenadas largas o más de 999 átomos o enlaces al expandir abreviaturas y H necesarios. Si V2000 bloquea, revise la vista previa. **Auto** elige por registro.
- En MOL/SDF, trazos gruesos, rayas paralelas y líneas discontinuas pasan a simples. Cuñas y ondas pueden conservarse. Adjunte el original para los estilos.
- Para geometría y cocristales use registros SDF completos. Los fragmentos pueden perder nombres e identificadores o bloquearse. Ante **Exportar estereoquímica**, revise el original y use **Cancelar** si duda.
- Se excluyen nombres consultados e identificadores rastreados obsoletos. Para nombres del dibujo use **Nombres obsoletos → Regenerar** y revise, o elija **Excluir nombres obsoletos / Incluir nombres obsoletos** una vez. Seleccione el nombre automático con toda la estructura. La flecha incluye sus condiciones.

<a id="guide-36"></a>

### Portapapeles

![① Imagen　② Otros formatos](figs/es/quick.webp)

Devuelva el foco al lienzo. En campos de texto y datos se suele copiar el contenido editado. En el lienzo se copia la selección. Sin selección, `Ctrl+C` y `Ctrl+J` usan todo el dibujo.

La opción **Copiar imagen → Imagen / Objeto editable** copia al instante y cambia el botón principal. **Otros formatos** copia texto. Los atajos no cambian. Si la copia solo sirve en esta página, reintente con el portapapeles del sistema antes de pegar fuera.

| Objetivo | Acción |
| --- | --- |
| Imagen fija en Office | `Ctrl+C` / **Editar → Copiar imagen**. Windows puede ofrecer EMF y PNG a la vez. La aplicación receptora elige. |
| Copia en OpenDraw | `Ctrl+C`, cambie de página, apunte al destino y pulse `Ctrl+V`. Se prioriza la estructura interna, adaptada al enlace de destino y seleccionada en un hueco cercano. Un registro completo se copia de forma independiente. |
| Análogo en la página | Seleccione la estructura base, `Ctrl+D` (**Duplicar selección**). Se copia el texto manual. La numeración automática queda en el original. |
| Mover | `Ctrl+X` y `Ctrl+V`. Para conservar vínculos, arrastre o use las flechas. Si falla el corte o cambia la selección o el dibujo, se conserva el original. Sin selección `Ctrl+X` solo copia el dibujo. |
| Desde otra aplicación | Copie un dibujo ChemDraw o texto (SMILES, InChI, MOL, SDF, RXN, CDXML) y pulse `Ctrl+V` en el lienzo. Un mapa de bits no recupera la estructura. `Ctrl+Shift+V` voltea en vertical. |
| → ChemDraw | `Ctrl+C` incluye formato editable de ChemDraw. Para destino de texto use **Editar → Copiar como → Texto CDXML (ChemDraw)**. |
| Texto plano | Solo texto, clic derecho **Copiar texto**. Para estructuras use **Editar → Copiar como → SMILES / Texto MOL / InChI / InChIKey**. **Código SVG** requiere átomos en la selección o el lienzo. |

El SMILES copiado une fragmentos con puntos en una línea. Exporte `.smi` para una línea con nombre por registro. Enlaces de coordinación, configuraciones relativas o grupos indefinidos pueden impedir identificadores estándar. Use el documento nativo o MOL/SDF adecuado.

<a id="guide-37"></a>

### Editar en Word o PowerPoint

![① Activar　② Diagnóstico completo](figs/es/office.webp)

1. Ejecute OpenDraw para Windows desde una carpeta fija con su cuenta habitual. En **Archivo → Preferencias… → Editar con doble clic en Word / PPT…** pulse **Activar** y revise ruta y prueba de inicio. **Usar esta versión** afecta también a los objetos ya incrustados. El primer `Ctrl+J` ofrece **Activar y copiar / Copiar solo imagen**.
2. Seleccione estructuras y texto, use `Ctrl+J` / **Editar → Copiar objeto editable** y pegue con `Ctrl+V` en Word o PowerPoint de escritorio para Windows. Para empezar en blanco, busque `OpenDraw 结构式` en Insertar → Objeto.
3. Haga doble clic y verifique arriba el documento de destino. Solo puede editar el objeto. No hay pestañas, Nuevo ni Abrir. Los archivos de estructura arrastrados se añaden al objeto.
4. Haga un cambio visible. **Actualizar documento** o `Ctrl+S` actualiza al instante. Cerrar normalmente o con **Cerrar y actualizar documento** también actualiza Office. Para una copia `.chemdoc` use **Archivo → Guardar copia en archivo…** / `Ctrl+Shift+S`.
5. Compruebe en Office, guarde el `.docx` o `.pptx` y reabra para probar el doble clic antes del envío. El destinatario también necesita la asociación de OpenDraw para editar.

**Descartar cambios y cerrar** conserva lo ya enviado, incluido `Ctrl+S`. Si falla la lectura, la conexión o la actualización, guarde primero una copia aparte. Revise el documento de Office antes de volver a incrustar.

<a id="guide-38"></a>

### Diagnóstico de Office

| Síntoma | Primeras comprobaciones |
| --- | --- |
| Office lo trata como imagen | Copie otra vez el original con `Ctrl+J` sin elegir **Copiar solo imagen** y pegue. La asociación no convierte un PNG, EMF o SVG ya pegado. |
| Se abre otra versión | Tras mover o actualizar, revise ajustes, prueba de inicio y **Detalles** en **Archivo → Preferencias… → Editar con doble clic en Word / PPT…**. Si hace falta, cierre Office, inicie la versión deseada desde el Explorador y elija **Usar esta versión / Reactivar**. |
| Solo inferido, Office de 32 bits apunta a otra versión o falla el inicio | Anote el mensaje. Pegue una estructura de prueba en un documento vacío y haga doble clic antes del diagnóstico completo. |
| Se abre tras desactivar | Tras **Desactivar**, Windows puede usar la asociación global. Revise el alcance. **Quitar para todos los usuarios…** exige permisos de administrador y afecta a otros. |

Suele bastar una cuenta normal. Como administrador lea el aviso, pues podrían cambiar ambas asociaciones. Para imágenes use `Ctrl+C`.

#### Diagnóstico completo…

> [!WARNING]
> **Guarde su trabajo y el contenido necesario del portapapeles.** El diagnóstico sustituye el portapapeles por una estructura de prueba y asocia esta versión en lugar de la anterior. PowerPoint muestra brevemente una ventana. Para ver ruta y estado, basta **Archivo → Preferencias… → Editar con doble clic en Word / PPT…**.

1. Abra **Ayuda → Diagnóstico de Word / PPT…** en ventana normal o **Diagnóstico completo…** en ajustes. Lea los efectos y pulse **Iniciar diagnóstico**.
2. Revise pegado, inserción, doble clic, actualización, guardado y reapertura. Con **Seguir en segundo plano** vuelva por Ayuda. Cerrar no detiene la prueba. Use **Detener** y espere la limpieza.
3. Distinga **Correcto / Error / Sin confirmar / Sin ejecutar**. **Inferido / Referencia** no cuentan como pruebas realizadas con éxito. **Copiar resultados · Abrir carpeta de informes · Repetir diagnóstico**. El informe compartido excluye documentos temporales y registros locales detallados.

<a id="guide-39"></a>

### Conectar un cliente MCP

Descomprima todo el paquete MCP de Windows x64 en una carpeta fija. OpenDraw puede quedar cerrado. Ejecute en PowerShell desde la carpeta con `runtime` y `mcp`.

```powershell
.\runtime\node.exe .\mcp\config.mjs
```

Solo imprime la configuración local. Integre `opendraw` en `mcpServers` sin quitar otros servicios. Comando y argumento corresponden a `runtime\node.exe` → `mcp\server.mjs`. Tras mover, regenere ambas rutas. Oculte usuario y rutas antes de compartir.

Si dispone de Codex CLI, puede registrar desde esa carpeta en lugar de configurar a mano.

```powershell
codex mcp add opendraw -- (Resolve-Path .\runtime\node.exe).Path (Resolve-Path .\mcp\server.mjs).Path
```

Recargue el servicio y compruebe las nueve herramientas. Copie nombres en la aplicación o guía. Pida nombrar CCO y luego analizar fórmula y masa. Ambas llamadas aceptan `{"format":"smiles","structure":"CCO"}`.

| Herramienta | Entrada y resultado |
| --- | --- |
| `opendraw_name_structure` | Nombre individual. Por defecto `mode` = `systematic`, o `biochemical`. CCO → 乙醇 / ethanol · `ruleVersion` = 22. |
| `opendraw_structure_from_name` | Use `{"name":"(S)-2-羟基丙酸"}` para obtener la estructura sin conexión. Devuelve `mol` en general y `sdf` si debe conservar una declaración de η⁵ o de geometría de coordinación. |
| `opendraw_analyze_structure` | Fórmula, carga, masa molar media y monoisotópica de CCO — `C2H6O` · 0 · 46.069 g·mol⁻¹ · ≈46.041865 Da. SMILES / InChI / InChIKey. `null` → `warnings`. El *m/z* incluye carga y masa del electrón. |
| `opendraw_create_document` | Use `"output":"chemdoc"`. Guarde `structuredContent.chemdoc` sin cambios en UTF-8 como `.chemdoc`. Abra con `Ctrl+O`. |
| `opendraw_name_batch` | De 1 a 16 `records`, modo por registro. Devuelve resumen y `rows` en orden de entrada. Véase [Nomenclatura por lotes](#guide-40). |
| `opendraw_structures_from_names` | Envíe nombres chinos o ingleses en `names` para obtener estructuras en el orden original. |
| `opendraw_analyze_batch` | Elija `tasks` para calcular propiedades, HRMS y desplazamientos de los `records`. |
| `opendraw_spectra_batch` | Envíe `emission` y opcionalmente `absorption` para obtener la integral, coordenadas CIE 1931 y picos. |
| `opendraw_reactions_batch` | Revise cada paso `rsmi` o `rxn` y compare los átomos asignados. |

<a id="guide-40"></a>

### Nomenclatura por lotes

Envíe estos argumentos a `opendraw_name_batch`.

```json
{
  "records": [
    {"format":"smiles","structure":"Cl[Mg]c1ccccc1"},
    {"format":"smiles","structure":"NCC(=O)NCC(=O)O","mode":"biochemical"},
    {"format":"smiles","structure":"C.Cl"}
  ]
}
```

Se espera `structuredContent` → `total` 3, `succeeded` 2, `failed` 1. La fila 1 es cloruro de fenilmagnesio y la 2 glicilglicina. La 3 tiene `ok` = `false` al no detectarse nitrógeno básico para formar una sal. `index` comienza en 1. Un idioma basta para contar un éxito. Revise `names.zh`, `names.en`, `reasons`, `warnings` por separado antes de citar.

**Límites y solución de problemas**

- En `structure` use texto original. Para `smiles` una línea sin nombre, espacios ni CXSMILES. Para `mol` una tabla completa hasta `M  END`. Para `sdf` un registro hasta `$$$$`, con líneas en blanco entre campos. Separe los registros en elementos de la matriz.
- Por registro, 256 átomos, 512 enlaces y 4096 caracteres SMILES. Tanto un MOL/SDF como el texto total del lote admiten 131 072 unidades UTF-16. Los errores de lectura o nombre pueden ser por fila. Parámetros inválidos, exceso total, cancelación o tiempo agotado afectan a toda la solicitud.
- Por servicio se admiten 2 cálculos simultáneos, 8 contando la cola y 15 s por cálculo con espera. Cada solicitud o respuesta admite 2 MiB de JSON UTF-8. Si se llena la cola, reintente después. Reduzca el lote si supera el tiempo o el tamaño. Si faltan herramientas, revise la extracción del paquete MCP y ambas rutas absolutas.
- El servicio procesa en memoria local mediante stdio, sin puertos de escucha, lectura directa del lienzo, portapapeles o rutas ni guardado automático. Con modelos en la nube, el cliente controla la transmisión y conservación de estructuras, campos SDF y resultados.

Con Python 3.10 o posterior, ejecute `python -B python/example.py` en la raíz del paquete MCP. Revise `ok`, `partial` y los posibles `errors` en cada fila. `app.document_text("CCO")` devuelve el texto nativo. Si falla un lote, `OpenDrawBatchError.completed` conserva las filas ya recibidas.

<a id="guide-68"></a>

### Áreas y exportación por lotes

![① Añadir selección　② Nombre del archivo　③ Exportar ZIP　④ Aplicar](figs/es/batch-pictures.webp)

1. Seleccione un texto o flecha y abra **Editar → Copiar formato**. Elija **Copiar formato**, seleccione los destinos o use **Seleccionar objetos del mismo tipo** y luego **Aplicar formato**.
2. Seleccione una molécula en `series.chemdoc` y añádala con ① en **Archivo → Áreas y exportación por lotes**. En ② elija `Figure 1`, PNG, 4,2 cm y 600 dpi. Compruebe el tamaño de letra y el grosor de línea con la [revisión de figuras](#guide-34).
3. Use ③ para crear un ZIP con figuras y listado. Para conservar las áreas, pulse también ④ y guarde el `.chemdoc`. Las áreas siguen a los objetos. Vuelva a definirlas si elimina objetos.

<a id="guide-69"></a>

### Guardar, recuperar y compartir copias

![① Guardar instantánea　② Solo el documento actual　③ Abrir como copia](figs/es/snapshot.webp)

1. En **Archivo → Historial y recuperación → Historial local**, escriba `Scheme A` en ① y guarde. Seleccione una fila en ② para verla y use ③ para abrir otra pestaña. Las copias manuales incluyen los registros experimentales y se conservan hasta su eliminación. La opción automática guarda las últimas 10 por documento.
2. Conserve el `.chemdoc` completo. Revise las omisiones antes de **Guardar copia compatible**. Las versiones antiguas pueden no abrir el original. Tras importar CDX o CDXML, revise el informe y los pares de átomos.
3. En Windows, Ctrl+C copia una imagen y Ctrl+J un objeto editable de Word / PPT. Revise los campos adjuntos. Se excluyen registros experimentales, espectros e historial local.

<a id="guide-82"></a>

### Comparar al volver a abrir

![① Formato　② Comparar al volver a abrir　③ Exportar…](figs/es/guide-readback.webp)

1. Abra `aspirin.chemdoc`, pulse `Ctrl+E` y elija CDXML en ①. También puede comprobar CDX, MOL, SDF, RXN y SMILES.
2. Despliegue ② y compare el original con la estructura que vuelve a leer OpenDraw. La aspirina tiene 13 átomos pesados y 13 enlaces. Revise la estereoquímica, los grupos y los campos del registro.
3. Si hay diferencias, ajuste formato o alcance antes de pulsar ③. Conserve el original `.chemdoc` y compruebe la presentación en la aplicación de destino.

**CDX / CDXML** Una condición por lado se edita con la flecha si está vinculada de forma explícita, cerca y centrada. Los textos múltiples o ambiguos quedan en su lugar. Al exportar, use **Comparar al volver a abrir** para revisar condiciones, estilo de texto y orden de los enlaces cruzados. Guarde la estequiometría y los planes de carga en `.chemdoc`.

<a id="guide-105"></a>

### Guardar copia compatible

![① 1.0.43　② Guardar una copia](figs/es/guide-compat.webp)

1. Compruebe la compilación y **Versión mínima** en **Ayuda → Acerca de OpenDraw**. Puede haber varias compilaciones de 1.0.44. Verifique el programa del doble clic en **Diagnóstico de Word / PPT…**.

2. Conserve el original de `reaction-worksheet.chemdoc`. En **Archivo → Guardar copia compatible** lea las omisiones, marque ① y pulse ②. La copia para 1.0.43 fija las etiquetas de condiciones. La estequiometría y el mapeo quedan en el original. Reabra con la versión de destino. Los dibujos con copia 3D, unidades de espectro o datos de cálculo ampliados requieren una compilación compatible como 2.0.0 16C. Use 16D para listas de elementos con carga o para alinear anillos automáticamente tras editar.

La copia compatible no incluye los registros experimentales. Para conservar los [cálculos de la estructura anterior](#guide-104), guarde el original y ábralo con OpenDraw 2.0.0 o posterior.

## Atajos y ayuda

<a id="guide-41"></a>

### Ayuda y comentarios

![① Buscar comando　② Manual ilustrado　③ Diagnóstico de Word / PPT](figs/es/help.webp)

Elija ① **Buscar comando…** o pulse `Ctrl+Shift+P`. Busque un comando, herramienta o atajo. Pruebe `B` para el anillo de benceno y `Br` para el bromo. Elija con ↑ y ↓, ejecute con `Enter` o salga con `Esc`.

**Ayuda → Atajos y controles** (`F1`) muestra gestos y permite personalizar teclas de átomos. Consulte versión y licencias en **Acerca de OpenDraw → Licencias de terceros**. Copie `OpenDraw-Manual.html` a otro equipo y abra con doble clic sin conexión.

#### Referencia rápida

| Tarea | Atajo |
| --- | --- |
| Pestañas | `Ctrl+N` Nuevo · `Ctrl+O` Abrir… · `Ctrl+S` Guardar · `Ctrl+Shift+S` Guardar como… · `Ctrl+W` Cerrar pestaña · `Ctrl+Shift+L` Buscar archivo abierto |
| Ver | `Ctrl+,` Preferencias · `Ctrl+Shift+D` Perspectiva de la estructura · `Ctrl+Shift+P` Buscar comando |
| Archivos y búsqueda | `Ctrl+I` Importar · `Ctrl+Shift+N` Buscar estructura por nombre… · `Ctrl+Shift+F` Búsqueda de subestructuras… · `Ctrl+E` Exportar… · `Ctrl+P` Imprimir… |
| Editar | `V` Seleccionar · `Ctrl+A` Seleccionar todo · `Ctrl+D` Duplicar selección · `Ctrl+X` Cortar · `Ctrl+V` Pegar · `Ctrl+Z` Deshacer · `Ctrl+Y` Rehacer |
| Office | `Ctrl+C` Copiar imagen · `Ctrl+J` Copiar objeto editable |
| Estructura | `Ctrl+K` Panel de nomenclatura · `Ctrl+Shift+K` Ordenar estructura · `Ctrl+Shift+X` Ordenar reacción o ruta |
| Agrupar | `Ctrl+G` Agrupar · `Ctrl+Shift+G` Desagrupar · `Ctrl+←/↑/→/↓` Añadir flecha y copia |
| Ver | `Ctrl+0` Ajustar a ventana · `Ctrl+1` Tamaño real (100 %) · `Ctrl+2` Ajustar a la selección · `Ctrl+3` Zoom de área · `Ctrl+4` Vista anterior · Espacio + arrastrar |
| Texto | `T` Texto · `Ctrl+Enter` Listo · `Esc` Cancelar · `Ctrl+H` Buscar y reemplazar texto · `Ctrl+Z` Deshacer el lote |

#### Informar de un problema

Reproduzca con un ejemplo incluido o mínimo. Copie el error desde **Ayuda → Registro de errores…**. Los registros quedan locales sin envío automático. Incluya versión, pasos y resultados esperado y real. Para nombres añada estructura, idioma, sistema y aviso. Antes de publicar en GitHub Issues quite usuarios, rutas, estructuras inéditas, campos y datos personales de informes.
