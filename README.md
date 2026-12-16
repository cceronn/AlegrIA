# AlegrIA · 0.3.0

Consulta el [historial de versiones](CHANGELOG.md).

## Inicio y conversación

El inicio reconoce frases directas como «Me siento feliz», «Soy creativo» y «Mi prioridad es estudiar». Toca cada dato para volver a su fuente. Son reglas de texto limitadas y pueden equivocarse. El gráfico cuenta mensajes propios con fecha de los últimos siete días. Los mensajes anteriores a v0.3.0 carecen de fecha y se excluyen de las métricas diarias.

Enter envía y Mayús + Enter añade una línea. La flecha junto a cada mensaje permite responderle. Tras cinco segundos sin escribir, el chat pregunta si puede responder. «Todavía no» aplaza el aviso por treinta segundos de inactividad. La segunda negativa lo cancela hasta cerrar el turno con «Ya terminé». Los borradores y las respuestas en preparación suspenden el aviso.

## Cuentas

Al crear una cuenta, usa entre 8 y 128 caracteres con al menos una letra y un número. Las contraseñas anteriores siguen funcionando.

Usa datos ficticios. El chat sigue dando respuestas simuladas. Crea un usuario y conserva tu contraseña, pues aún no hay recuperación. En producción, un Durable Object de Cloudflare con SQLite almacena las cuentas, sesiones y conversaciones. En desarrollo, Node usa privado/local.sqlite. Las bases son independientes. No se importa el historial anónimo de versiones anteriores.

Tras publicar en main, comprueba el registro, el cierre y el reingreso bajo Cloudflare Access. Después desactiva la regla del Worker en Workers & Pages → alegria → Access para mostrar directamente el acceso de AlegrIA. Esto abre el registro a cualquier visitante. Prueba en incógnito.

Con «Recordar usuario» la sesión dura 7 días desde el ingreso. Sin marcarla se usa una cookie temporal que caduca al terminar la sesión del navegador, con un máximo de 7 días. Algunos navegadores restauran las sesiones al reabrir. En dispositivos compartidos usa «Salir». Usa una pestaña por cuenta. Si otro dispositivo modifica el historial, recarga antes de seguir. El guardado admite hasta 480 000 bytes por historial. No hay cifrado de extremo a extremo.

## Trabajo diario

1. Abre esta carpeta en VS Code y pulsa F5. También puedes ejecutar `node server.mjs` y abrir http://127.0.0.1:4173.
2. Edita los archivos de web, guarda y recarga con Ctrl+R. Reinicia el servidor si modificas server.mjs.
3. Ejecuta `node --test`. Prueba también responder a el saludo, enviar tres mensajes, recargar y cerrar el turno dos veces.
4. En Control de código fuente revisa los cambios y haz un commit por función. Una vez conectado GitHub, sincroniza después de cada commit. Si trabajas desde otro equipo, descarga los cambios antes de editar.
5. Detén el servidor con Mayús+F5 o Ctrl+C según cómo lo iniciaste.

Se probó con Node 26. El servidor local funciona sin paquetes externos. Para las pruebas y el Worker se usa @noble/hashes. En una copia nueva ejecuta `npm ci` una vez antes de probar. Cloudflare instala la dependencia desde el archivo de bloqueo. Para agregar archivos web hay que incluirlos en la lista de server.mjs.

## Cloudflare Workers

Desde la raíz del repositorio, Cloudflare ejecuta `npx wrangler deploy --assets ./web` sin compilación previa. El archivo `wrangler.jsonc` define el nombre, la fecha de compatibilidad y la carpeta pública. El servidor local queda fuera del despliegue.

## GitHub

Para un repositorio nuevo usa Publicar en GitHub desde VS Code y elige privado. Si ya existe uno, revisa su historial antes de vincularlo. Mantén el documento maestro, claves y datos personales fuera de Git. Usa privado/ para notas locales.

## Entregas

- 0.1.1 · 16 de diciembre de 2026. Retrato ficticio generado con IA y navegación entre Inicio, Chat, Objetivos, Evolución y Perfil. Objetivos queda como vista previa. Panel y chat, citas, borrador y cierre manual. JavaScript nativo para poder iterar sin dependencias.
- 0.2.0. Registro, sesiones y almacenamiento por cuenta.
- 0.3.0. Inicio personalizado y chat con avisos por turno.
- Próxima etapa. Probar IA con casos ficticios, medir costos y validar seguridad antes de usar datos personales.
- Después, memoria editable, decisiones y seguimiento con horario de descanso. Dejar PWA, Android e integraciones para cuando el flujo esté validado.

El presupuesto de cero pesos con IA ilimitada sigue pendiente de validación.
