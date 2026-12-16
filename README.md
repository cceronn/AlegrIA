# AlegrIA · 0.1.3

Consulta el [historial de versiones](CHANGELOG.md) para ver los cambios de cada entrega.

Prototipo local de conversación por turnos. Usa datos ficticios y una sola pestaña. Las respuestas siguen reglas simples. El historial queda sin cifrar en el navegador y se pierde al borrar los datos del sitio.

## Trabajo diario

1. Abre esta carpeta en VS Code y pulsa F5. También puedes ejecutar `node server.mjs` y abrir http://127.0.0.1:4173.
2. Edita los archivos de web, guarda y recarga con Ctrl+R. Reinicia el servidor si modificas server.mjs.
3. Ejecuta `node --test`. Prueba también citar el saludo, enviar tres mensajes, recargar y cerrar el turno dos veces.
4. En Control de código fuente revisa los cambios y haz un commit por función. Una vez conectado GitHub, sincroniza después de cada commit. Si trabajas desde otro equipo, descarga los cambios antes de editar.
5. Detén el servidor con Mayús+F5 o Ctrl+C según cómo lo iniciaste.

Se probó con Node 26. Sin paquetes externos ni instalación con npm. Para agregar archivos web hay que incluirlos en la lista de server.mjs.

## Cloudflare Workers

Desde la raíz del repositorio, Cloudflare ejecuta `npx wrangler deploy --assets ./web` sin compilación previa. El archivo `wrangler.jsonc` define el nombre, la fecha de compatibilidad y la carpeta pública. El servidor local queda fuera del despliegue.

## GitHub

Para un repositorio nuevo usa Publicar en GitHub desde VS Code y elige privado. Si ya existe uno, revisa su historial antes de vincularlo. Mantén el documento maestro, claves y datos personales fuera de Git. Usa privado/ para notas locales.

## Entregas

- 0.1.1 · 16 de diciembre de 2026. Retrato ficticio generado con IA y navegación entre Inicio, Chat, Objetivos, Evolución y Perfil. Objetivos queda como vista previa. Panel y chat, citas, borrador y cierre manual. JavaScript nativo para poder iterar sin dependencias.
- 0.2. Cuentas y almacenamiento por usuario. Verificar aislamiento y caducidad de sesión.
- 0.3. Probar IA con casos ficticios, medir costos y validar seguridad antes de usar datos personales.
- Después, memoria editable, decisiones y seguimiento con horario de descanso. Dejar PWA, Android e integraciones para cuando el flujo esté validado.

El presupuesto de cero pesos con IA ilimitada sigue pendiente de validación.
