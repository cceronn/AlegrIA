---
name: registro-actualizaciones
description: Registra cada entrega de AlegrIA en README.md, CHANGELOG.md y el registro de versiones del código. Úsala al finalizar cualquier modificación del proyecto.
---

# Registrar actualizaciones de AlegrIA

1. Revisa la versión vigente y los cambios de la entrega. Incrementa el parche para ajustes y la versión menor para funcionalidades nuevas, siguiendo `AGENTS.md`.
2. Actualiza la versión en `README.md` y añade una entrada fechada en `CHANGELOG.md`.
3. Actualiza `web/releases.mjs` con la misma versión y un resumen comprensible de los cambios. Conserva cada parche en el registro del código. Inicio muestra solo la versión actual. Si agrupas versiones, conserva el detalle de cada una.
4. Verifica que la versión visible de la web refleje la entrega. Ejecuta `node --test tests/releases.test.mjs` y las pruebas pertinentes. Comunica cualquier publicación pendiente.
5. Al finalizar, indica la versión y el mensaje de commit sugerido según `AGENTS.md`. El usuario gestiona los commits y GitHub.
