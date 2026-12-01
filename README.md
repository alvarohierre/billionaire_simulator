# Billionaire Simulator · Alfa 0.7

Billionaire Simulator es un simulador de vida, economía y negocios para navegador de Deckvoria Studio. Empiezas en 1.º de ESO con 0 €. Gestiona el tiempo de cada año, toma decisiones y construye tu patrimonio a lo largo de una vida.

## Jugar y ejecutar las pruebas

Con Python 3 y Node.js 20 o posterior:

```sh
npm start
npm test
```

Juega en http://localhost:3000. No hay que instalar dependencias. El progreso se guarda automáticamente en el navegador. La opción **Nueva partida** reinicia la historia tras confirmación.

## Publicación

En Cloudflare Pages, selecciona el repositorio y configura la raíz como directorio de salida, sin comando de compilación. El punto de entrada es `index.html`. La alfa no requiere un servidor de aplicaciones, cuentas ni secretos.

## Código

- `src/game.js` contiene las reglas y la migración del guardado.
- `src/events.js` contiene los eventos y su encadenamiento.
- `src/app.js` conecta los controles y renderiza los diez menús.
- `test/` cubre las reglas principales y el funcionamiento de los menús.

Consulta [el historial de cambios](CHANGELOG.md) y [la hoja de ruta](ROADMAP.md).
