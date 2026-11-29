# Mundo Taíno · Cacicazgo de Higüey (prototipo de estrategia en tiempo real)

Juego de estrategia en tiempo real de Mundo Taíno en el oriente de Quisqueya: mapa grande con
niebla de guerra y minimapa; naborías que pescan, lavan oro, cultivan conucos y llevan cada
carga al caney; construcción de bohíos, conucos, batey, atalaya y cemí; mejoras de nivel y
entrenamiento de nuevas naborías. Usa el arte de Yucayeque v2.

- **Jugar sin instalar nada:** abre `mundo-taino-higuey.html` en Chrome, Safari o Edge.
  Es un solo archivo con todo dentro (código, PixiJS y las ilustraciones).
- **Desarrollar:** `npm install` y luego `npm run dev`.
- **Generar el archivo único:** `npm run build` y copia `dist/index.html` a
  `mundo-taino-higuey.html`.

## Estructura

- `src/map.js`: generador del mapa (costa, río Yuma con vados, sierra, bosque, manglar, isla Saona).
- `src/path.js`: búsqueda de caminos A* en 8 direcciones.
- `src/main.js`: dibujo con PixiJS 8, cámara, niebla, minimapa, selección, órdenes y formaciones.
- `src/art.js`: dibujo de edificios, árboles y palmas copiado de Yucayeque v2 (arte del autor).
- `src/assets/`: animaciones de caminar y poses de trabajo de Yucayeque v2.

Referencia de diseño: 0 A.D. (Wildfire Games), solo como inspiración; no se copia su código
ni su arte.
