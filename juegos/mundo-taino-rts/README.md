# Mundo Taíno · Cacicazgo de Higüey (prototipo de estrategia en tiempo real)

Primer paso del juego estilo estrategia en tiempo real de Mundo Taíno: un mapa grande del
oriente de Quisqueya que se recorre, con niebla de guerra, minimapa y personas que se
seleccionan y se mueven en formación.

- **Jugar sin instalar nada:** abre `mundo-taino-higuey.html` en Chrome, Safari o Edge.
  Es un solo archivo con todo dentro (código, PixiJS y las ilustraciones).
- **Desarrollar:** `npm install` y luego `npm run dev`.
- **Generar el archivo único:** `npm run build` y copia `dist/index.html` a
  `mundo-taino-higuey.html`.

## Estructura

- `src/map.js`: generador del mapa (costa, río Yuma con vados, sierra, bosque, manglar, isla Saona).
- `src/path.js`: búsqueda de caminos A* en 8 direcciones.
- `src/main.js`: dibujo con PixiJS 8, cámara, niebla, minimapa, selección, órdenes y formaciones.
- `src/assets/`: animaciones de caminar tomadas de Yucayeque v2 (arte del autor).

Referencia de diseño: 0 A.D. (Wildfire Games), solo como inspiración; no se copia su código
ni su arte.
