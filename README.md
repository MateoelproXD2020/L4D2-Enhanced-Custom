# L4D2Center Enhanced Custom v3.72

## Cambios v3.72
- **Create / Join Party**: los paneles flotantes ya no tapan el panel de crear/unirse a party (z-index más alto, opacidad baja en flotantes, detección mejorada y comprobación periódica).
- **Icono de la extensión**: en el popup puedes elegir el icono de la barra/pestaña (por defecto, escopeta o subir una imagen propia).

## Paneles flotantes (v3.68+)
- Cache local (`localStorage` key `l4d2c_pageLayout`) con **toda** la config: floats, hidden, alpha, min, barSize, magnet, fixed…
- Se escribe en cada arrastre, place, Soltar y Fijar (síncrono).
- Al abrir/recargar se lee primero localStorage y luego se fusiona con chrome.storage sin borrar ajustes.
- Banner Welcome también se busca como `div.newlook` (antes de que main añada la clase enhanced).
- Reaplicación agresiva si la web quita clases/estilos.

## Uso
1. ⚙ Ajustes → Soltar todos → mueve paneles → Fijar todos
2. F5: deben volver a su sitio
3. Icono: abre el popup de la extensión → sección "Icono de la extensión" → elige o sube → Aplicar

Comprobar en consola: `JSON.parse(localStorage.getItem("l4d2c_pageLayout"))`
