# AlegrIA · 0.13.0

## El espejo

Entra en El espejo desde la navegación principal. Si el hilo está vacío y hay dos mensajes propios con fecha, se solicita una primera lectura al abrir. También puedes escribir directamente. Abre las citas para verificar el contexto, responde con Enter y usa Mayús + Enter para saltos de línea. «Buscar otra contradicción» inicia otro tema en el mismo historial. Cada consulta usa una solicitud de la cuota diaria.

El tono frontal, con posibles groserías, se limita a El espejo. La búsqueda compara hasta 80 mensajes propios del chat principal, con 400 caracteres por mensaje. Las citas requieren al menos dos fuentes. Las interpretaciones pueden equivocarse.

Ambos lados de la conversación se guardan en tu cuenta, dentro del límite compartido de 480 000 bytes. Workers AI recibe contexto reciente de hasta 12 intervenciones y puede recuperar fragmentos anteriores tuyos por relevancia. Borrar el historial borra los dos chats. Editar o eliminar una fuente retira las respuestas del espejo vinculadas a ella y conserva tus aclaraciones.

## Conversar con AlegrIA

En Chat, escribe y pulsa Enter para recibir una respuesta de Llama 3.3 70B en Workers AI. Para enviar varios mensajes antes de recibir respuesta, elige Perfil → Respuesta de AlegrIA → Por turnos y guarda. «Responder ahora» permite pedir la respuesta o reintentar si falla.

Para usar el servidor local, instala las dependencias con `npm ci` y usa `npx wrangler login` si no tienes sesión de Cloudflare. Ejecuta `node server.mjs` y abre la dirección que muestra. Si el puerto está ocupado, usa `$env:PORT=4174` en PowerShell antes de arrancar. Con varias cuentas de Cloudflare define CLOUDFLARE_ACCOUNT_ID.

El servidor usa la sesión de Wrangler sin enviar el token al navegador. Requiere internet. Además del contexto del chat, Workers AI recibe el apodo o primer nombre y títulos y fechas de hasta ocho metas. El límite de solicitudes es independiente en cada base de datos. Las pruebas reales también consumen cuota.

Consulta el [historial de versiones](CHANGELOG.md).

## Objetivos inteligentes

En Objetivos puedes crear metas de corto, mediano y largo plazo y añadir tareas, subobjetivos y hábitos diarios. Las metas y los pasos puntuales admiten fechas límite. Cada tarea o subobjetivo tiene el mismo peso en la barra. Sin pasos puntuales puedes editar el porcentaje. Al añadir el primero, la barra pasa a reflejar los pasos completados. Los hábitos tienen un registro independiente con los últimos siete días editables y un total acumulado.

Inicio y Objetivos pueden sugerir una meta si detectan una intención en dos semanas distintas, con al menos siete días entre menciones en los últimos 90 días. Puedes consultar los mensajes, descartar la idea o editarla y guardarla. Las sugerencias y recomendaciones se calculan en el dispositivo, sin solicitudes adicionales de IA.

Desde la creación de cada paso, las declaraciones explícitas como «Hoy practiqué inglés» pueden marcar «Practicar inglés». Se usan reglas en español que pueden omitir avances o interpretar mal una frase. Revisa el enlace al chat y corrige la marca si hace falta. Al cambiar o borrar mensajes se recalculan los avances automáticos. Borrar el historial conserva los objetivos aceptados y las marcas manuales.

Las recomendaciones aparecen dentro de Objetivos cuando quedan tres días o menos, vence un plazo o pasan siete días sin avances registrados. La aplicación no envía notificaciones en segundo plano.

## Asistente de decisiones

En Decisiones, selecciona «Nueva decisión» o usa «Explorar una decisión» en el menú de un mensaje propio. Escribe una pregunta, tus prioridades y entre dos y cuatro alternativas, una por línea. Al guardar tendrás preguntas guía, incluso en el servidor local. Puedes registrar una elección distinta a las opciones iniciales.

Abre «Contexto para la próxima consulta» para revisar qué se enviará. «Analizar con AlegrIA» usa una solicitud de la cuota diaria compartida de Workers AI. Incluye la pregunta, el contexto, las opciones, hasta cinco fragmentos de mensajes propios no excluidos, tres decisiones anteriores con resultado y ocho metas con sus plazos. La selección de antecedentes usa coincidencias de palabras y puede omitir experiencias relevantes. Puedes añadir detalles en el contexto.

El análisis compara ventajas, desventajas, riesgos, consecuencias futuras, impacto económico y emocional, experiencias similares y compatibilidad con objetivos. Es orientativo. Revisa supuestos y datos antes de decidir. Si cambias o eliminas una fuente, se descartan los análisis afectados. El historial del chat y los registros manuales de decisiones son independientes. Si copias un mensaje a una decisión, ese texto se conserva al borrar el chat.

Elige una fecha de revisión, inicialmente dentro de siete días. En Inicio y Decisiones se preguntará qué elegiste y, tras registrar la elección, cómo te fue en la siguiente fecha. Puedes aplazar la revisión o registrar el resultado y cerrar el seguimiento. Los avisos aparecen dentro de la aplicación.

## Iniciativa de AlegrIA

Actívala en Perfil → Iniciativa de AlegrIA. Puedes elegir saludos, cierre del día, eventos, compromisos y cambios de rutina. El horario inicial va de las 07:00 a las 22:00 del dispositivo, con cierre desde las 20:00 y hasta tres invitaciones al día. Puedes ajustar el límite entre una y cinco. Cada tema aparece como máximo una vez al día y se dejan 90 minutos entre invitaciones.

Las invitaciones aparecen en Inicio y Chat con la app visible. «Responder» lleva la pregunta al chat de hoy, «Ahora no» descarta esa invitación y «Silenciar hoy» las pausa hasta medianoche. No se muestran durante un turno abierto, con un borrador, una cita o un adjunto pendiente, ni durante los 30 minutos posteriores a un mensaje. No hay notificaciones externas.

La detección usa reglas locales sobre mensajes propios no excluidos y plazos de metas abiertas. Prueba «Mañana tengo una entrevista», «El viernes tengo una reunión» o «Prometí llamar a Ana hoy». También reconoce fechas AAAA-MM-DD. Puede omitir eventos o interpretar mal una fecha. Para detectar una pausa se buscan dos días completos sin registros de un hábito o de conversación tras al menos cuatro días con actividad en los siete anteriores.

Una despedida clara como «Hasta mañana» cierra el turno con una respuesta breve y pausa las invitaciones hasta el siguiente inicio de horario, durante al menos seis horas. Puedes escribir cuando quieras. Esta función no requiere llamadas adicionales a Workers AI.

## Chats diarios

Cada chat toma su título de una frase de tus mensajes. Busca por texto o nombre de archivo sin distinguir mayúsculas ni tildes. Al abrir un resultado se resalta la última coincidencia del día.

La hora local y el botón «•••» aparecen al pie de cada burbuja. Los mensajes antiguos sin fecha conservan solo el menú. Puedes reaccionar, quitar la reacción tocándola de nuevo, editar tus mensajes y eliminar mensajes de ambos participantes. Al editar o eliminar se revisan las citas y el perfil aprendido y se descarta la reflexión anterior. Las respuestas ya enviadas no se reescriben.

Mientras AlegrIA prepara la respuesta verás un indicador animado que respeta la preferencia de movimiento reducido. Una respuesta puede ocupar hasta tres burbujas en un solo turno.

## Archivos en el chat

Usa «＋» para elegir una foto o documento, o pega una captura en el campo de mensaje. Puedes enviar un archivo por mensaje, con o sin texto. El límite es de 5 MB por archivo y aproximadamente 25 MB por cuenta. Los archivos se guardan por separado del historial y se descargan desde la conversación. JPG, PNG, GIF y WebP también tienen vista previa. El borrador solo conserva el texto al recargar.

Workers AI recibe el nombre y el texto del mensaje. No tiene acceso al contenido del archivo. La exportación del historial incluye referencias a los adjuntos. Descarga los originales por separado antes de eliminar el mensaje, el historial o la cuenta.

Cada conversación se agrupa según la fecha local del dispositivo. Al abrir un día nuevo se conserva el hilo si quedaba un turno, un borrador o una respuesta pendiente. Si el turno estaba cerrado, puedes continuar o empezar otro tema. Los mensajes históricos sin fecha se conservan juntos. Las citas apuntan al original incluso entre días.

Enter envía, Mayús + Enter añade una línea. La flecha al lado de cada burbuja permite responder. La espera inicial es configurable. «Todavía no» aplaza el aviso 30 segundos. Una segunda negativa lo silencia hasta cerrar el turno.

## Memoria interna

El chat y las reflexiones pueden recuperar hasta 12 fragmentos adicionales de tus mensajes guardados en la cuenta, incluso de otros días y temas. La selección usa palabras compartidas y expresiones en español sobre personas, experiencias, gustos, temores, decisiones y consecuencias, compromisos y cambios personales. Puede pasar por alto referencias indirectas. Workers AI recibe los fragmentos en orden cronológico junto con la conversación.

La memoria dura mientras conserves el historial. Excluye mensajes marcados como excluidos y respuestas de AlegrIA. Borrar el historial elimina la fuente de los recuerdos. No se guarda una copia separada ni se hacen solicitudes adicionales.

## Evolución y perfil

Workers AI responde al cerrar el turno y estima el ánimo a partir de la conversación. Puede preguntar si necesita contexto. Las declaraciones explícitas también se reconocen localmente. Las emociones son orientativas y se pueden consultar con sus fuentes. En Evolución se conserva la última reflexión y se revisa al abrir la app o terminar un turno si hay mensajes nuevos y no se ha actualizado ese día. «Actualizar ahora» permite pedir una revisión en cualquier momento. No hay tareas en segundo plano con la app cerrada.

El modelo recibe hasta 20 mensajes del hilo para conversar o 40 del historial para reflexionar, con hasta 800 caracteres por mensaje y referencias breves a las citas. Se respetan las exclusiones guardadas. La reflexión anterior se conserva si no hay cambios. La demo limita a 40 solicitudes por día UTC entre todas las cuentas para controlar el consumo. El servidor local consulta Workers AI por HTTPS. Comprueba las cuotas del plan de Cloudflare.

El perfil extrae datos explícitos como «Me llamo Ana» y respeta las ediciones manuales. La ubicación se selecciona desde un catálogo local. Para Colombia se usa [DIVIPOLA de Datos Abiertos](https://www.datos.gov.co/d/gdxc-w37w) con nombres normalizados y agrupados por departamento o distrito. Para otros países y territorios se utiliza [GeoNames cities500](https://download.geonames.org/export/dump/) bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), filtrando localidades y agrupando nombres únicos por código de país. El catálogo no incluye todas las localidades del mundo.

Cambiar usuario, contraseña o duración requiere la contraseña actual y cierra todas las sesiones. Eliminar la cuenta borra los registros activos, no los archivos descargados anteriormente.

## Cuentas

Al crear una cuenta, usa entre 8 y 128 caracteres con al menos una letra y un número. Las contraseñas anteriores siguen funcionando.

Usa datos ficticios. Crea un usuario y conserva tu contraseña, pues aún no hay recuperación. En producción, un Durable Object de Cloudflare con SQLite almacena las cuentas, sesiones y conversaciones. En desarrollo, Node usa privado/local.sqlite. Las bases son independientes. No se importa el historial anónimo de versiones anteriores.

Tras publicar en main, comprueba el registro, el cierre y el reingreso bajo Cloudflare Access. Después desactiva la regla del Worker en Workers & Pages → alegria → Access para mostrar directamente el acceso de AlegrIA. Esto abre el registro a cualquier visitante. Prueba en incógnito.

Con «Recordar usuario» la sesión dura el plazo elegido (7 días por defecto) desde el ingreso. Sin marcarla se usa una cookie temporal que caduca al terminar la sesión del navegador, con el mismo plazo máximo. Algunos navegadores restauran las sesiones al reabrir. En dispositivos compartidos usa «Salir». Usa una pestaña por cuenta. Si otro dispositivo modifica el historial, recarga antes de seguir. El guardado admite hasta 480 000 bytes por historial. No hay cifrado de extremo a extremo.

## Trabajo diario

1. Abre esta carpeta en VS Code y pulsa F5. También puedes ejecutar `node server.mjs` y abrir http://127.0.0.1:4173.
2. Edita los archivos de web, guarda y recarga con Ctrl+R. Reinicia el servidor si modificas server.mjs.
3. Ejecuta `node --test`. Prueba también responder al saludo, enviar tres mensajes, recargar y cerrar el turno dos veces.
4. En Control de código fuente revisa los cambios y haz un commit por función. Una vez conectado GitHub, sincroniza después de cada commit. Si trabajas desde otro equipo, descarga los cambios antes de editar.
5. Detén el servidor con Mayús+F5 o Ctrl+C según cómo lo iniciaste.

Se probó con Node 26. El servidor local usa Wrangler para autenticar las consultas. Para las pruebas y el Worker se usa @noble/hashes. En una copia nueva ejecuta `npm ci` una vez antes de probar. Cloudflare instala la dependencia desde el archivo de bloqueo. Para agregar archivos web hay que incluirlos en la lista de server.mjs.

## Cloudflare Workers

Desde la raíz del repositorio, Cloudflare ejecuta `npx wrangler deploy --assets ./web` sin compilación previa. El archivo `wrangler.jsonc` define el nombre, la fecha de compatibilidad y la carpeta pública. El servidor local queda fuera del despliegue.

## GitHub

Para un repositorio nuevo usa Publicar en GitHub desde VS Code y elige privado. Si ya existe uno, revisa su historial antes de vincularlo. Mantén el documento maestro, claves y datos personales fuera de Git. Usa privado/ para notas locales.

## Entregas

- 0.1.1 · 16 de diciembre de 2026. Retrato ficticio generado con IA y navegación entre Inicio, Chat, Objetivos, Evolución y Perfil. Objetivos queda como vista previa. Panel y chat, citas, borrador y cierre manual. JavaScript nativo para poder iterar sin dependencias.
- 0.2.0. Registro, sesiones y almacenamiento por cuenta.
- 0.3.0. Inicio personalizado y chat con avisos por turno.
- 0.5.0. Chats diarios, reflexión persistente y ubicación por catálogo.
- 0.4.0. Evolución, perfil, memoria editable y seguridad de cuenta.
- Después, decisiones y seguimiento. Dejar PWA, Android e integraciones para cuando el flujo esté validado.

El presupuesto de cero pesos con IA ilimitada sigue pendiente de validación.
