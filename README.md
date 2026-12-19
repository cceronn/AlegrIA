# AlegrIA · 0.26.3

La paleta visual de AlegrIA combina azul tinta `#102B46`, celeste `#77CCF4` y fondo claro `#F3F8FC`. Los tonos secundarios de la interfaz se derivan de esos tres colores.

## Instalar AlegrIA

Abre [AlegrIA](https://alegria.cceronn.workers.dev/) y usa tu cuenta habitual. La web, la PWA y la app Android guardan el historial en la misma cuenta de producción. Cada dispositivo puede pedirte iniciar sesión. Con dos dispositivos abiertos, recarga para ver los cambios del otro antes de seguir editando.

- **iPhone y iPad.** Abre el sitio en Safari, toca **Compartir → Agregar a pantalla de inicio**, activa **Abrir como app web** si aparece y toca **Agregar**. El icono abre AlegrIA como una app. Si se pierde la conexión, AlegrIA muestra un aviso y necesita internet para volver a consultar tu cuenta.
- **Android.** Pulsa **Descargar para Android** en la pantalla de acceso o al final de Inicio. Abre el APK descargado. Android puede pedirte autorizar la instalación desde el navegador o gestor de archivos que lo abre. Para actualizar, vuelve a descargarlo desde ese mismo enlace e instálalo sobre tu app. El APK requiere Android 8 o posterior.

La tarjeta **Versiones de AlegrIA**, al final de Inicio, muestra la versión actual y permite desplegar los resúmenes de todas las series. Desde la serie 0.26, cada parche incluye su propio resumen. Cada entrega debe actualizar `web/releases.mjs` junto con este archivo y `CHANGELOG.md`.

### Publicar otra versión de Android

El APK firmado se publica como recurso estático de Cloudflare en `web/downloads/alegria-android.apk`. El mismo enlace sirve siempre el instalador incluido en el despliegue vigente. Conserva el identificador `co.noguia.alegria`, firma con la clave original e incrementa la versión al compilar.

En Windows, el script `pwsh -File android/build.ps1 -Version 0.23.1` usa JDK 21, Android SDK Platform 35 y Build Tools 35.0.0. En otro equipo puedes indicar las rutas con `-Jdk`, `-BuildTools` y `-PlatformJar`. El script verifica la firma y deja el APK listo para el siguiente despliegue de la web.

La clave inicial se creó con `-InitializeSigning` y quedó en `%LOCALAPPDATA%\AlegrIA\signing\alegria-release.p12`. La contraseña está cifrada con DPAPI en `alegria-release.dpapi` y se puede recuperar desde el usuario de Windows que la generó. Haz una copia privada del `.p12` y guarda su contraseña en tu gestor de claves para poder firmar desde otro equipo. En esa cuenta de Windows, puedes recuperar la contraseña en una terminal privada con este comando:

```powershell
$credentialPath = Join-Path $env:LOCALAPPDATA 'AlegrIA/signing/alegria-release.dpapi'
$securePassword = Get-Content -LiteralPath $credentialPath | ConvertTo-SecureString
[System.Net.NetworkCredential]::new('', $securePassword).Password
```

En el nuevo equipo, coloca el `.p12` en la misma ruta y cifra la contraseña con la nueva cuenta local. Cierra la terminal después de guardar la contraseña en un lugar privado.

```powershell
$credentialPath = Join-Path $env:LOCALAPPDATA 'AlegrIA/signing/alegria-release.dpapi'
Read-Host 'Contraseña de firma de AlegrIA' -AsSecureString |
  ConvertFrom-SecureString | Set-Content -LiteralPath $credentialPath -NoNewline
```

## Identidad de AlegrIA

En Chat puedes preguntarle «¿Quién eres?», «¿Cómo creciste?», «¿Qué estudiaste?» o «¿Quién te creó?». AlegrIA sabe que es una asistente de IA creada por **NoguIA**, empresa fundada por **Carlos Andrés Cerón Noguera**. Su personaje ficticio nació en Colombia, creció en Estados Unidos y allí estudió Psicología y cursó una especialización, una maestría y un doctorado.

`identity.mjs` reúne la historia del personaje y la descripción pública de NoguIA y su fundador. El servidor incorpora esa identidad a las consultas al modelo. AlegrIA puede ampliar su historia si le piden detalles y reconoce cuándo un dato no está documentado.

## Evolución personal

En **Evolución** puedes consultar patrones y posibles puntos ciegos, el calendario de ánimo, tus aprendizajes y la actividad de la cuenta. Las recurrencias requieren episodios de días distintos. Las coincidencias entre relatos se presentan como hipótesis y las aclaraciones tienen prioridad.

En Chat, cierra el turno como siempre después de escribir «¿En qué he cambiado desde que empezamos a hablar?», «¿Qué problemas he conseguido superar?», «¿Qué errores sigo repitiendo?», «¿En qué estoy mejorando?», «¿En qué aspectos me estoy estancando?» o «¿Qué cosas antes me hacían feliz y he dejado de hacer?». Las formulaciones reconocidas abren una lectura breve con fechas y fuentes. La respuesta guardada reconstruye la evidencia al volver a abrir el chat, de modo que refleja correcciones y eliminaciones posteriores.

Las lecturas de Evolución funcionan sin consumir cuota de IA. Si el proveedor falla, Chat y El Espejo ofrecen **Guardar turno sin respuesta**.

## Inicio

**Tu ánimo hoy** estima hasta tres emociones y muestra cómo cambian durante el día en Colombia. **Tu personalidad** muestra rasgos tentativos con explicaciones desplegables. La primera lectura se solicita al disponer de datos. Con información nueva se vuelve a analizar el ánimo cada cinco minutos y la personalidad cada 24 horas. Cloudflare comprueba las tareas pendientes cada cinco minutos. En local la app debe estar abierta. Cada análisis usa la cuota de IA y puede aplazarse si falla el servicio. Se excluyen chats privados, mensajes silenciados y fuentes restringidas para Evolución.

En los debates, AlegrIA plantea su posición, responde a las objeciones y reserva las preguntas para aclaraciones indispensables. El chat revisa repeticiones, preguntas y extensión antes de mostrar la respuesta. Si detecta problemas, envía el borrador y las observaciones al modelo para una única revisión adicional por turno. Conserva la primera respuesta si la segunda falla o no reduce los problemas detectados. Si la persona reconsidera su postura, se siente poco escuchada o intenta entender su reacción, el chat adapta las instrucciones al nuevo enfoque. En esos casos y en debates, tras intentar una corrección puede omitir preguntas dirigidas como «¿No crees que podrías…?» si forman la última burbuja de una respuesta general o citada y queda texto terminado en punto o exclamación. Las conversaciones guiadas de decisiones y brújula mantienen su dinámica.

En **Chat → Copiar** puedes copiar toda la conversación o elegir mensajes. Se incluyen fechas, horas, autores y nombres de adjuntos. En **Perfil → Lo que sé de ti** puedes revisar, corregir y olvidar recuerdos. Las fichas de **Personas importantes** conservan el historial de vínculos. AlegrIA prioriza el hilo actual para interpretar referencias y adapta el debate, las preguntas y la extensión al tema.

## Conversación e iniciativa

En **Perfil → Iniciativa de AlegrIA** puedes habilitar la charla casual, dejar que AlegrIA retome temas aplazados o permitir preguntas personales y propuestas ligadas a gustos que expresaste. Por ejemplo, «Me encanta cocinar» puede orientar una futura pregunta sobre comida y «Luego te cuento» deja el tema disponible para retomarlo. Los saludos, eventos, compromisos y cambios de rutina siguen disponibles. La charla casual, los temas aplazados y las preguntas personales se activan por separado.

AlegrIA adapta el tono a lo que le pidas en el momento. Puedes decirle «Solo quiero que me escuches», «Dime qué piensas con franqueza» o «Hablemos de otra cosa». Puede conversar por gusto, mostrar humor o discrepar con razones. Su historia colombiana y su formación en Estados Unidos son parte de un personaje ficticio. AlegrIA se identifica como IA.

En el menú **•••** de una respuesta, **¿Cómo te acompañé?** permite decir si te ayudó, si querías escucha o franqueza, si fue demasiado complaciente, si entendió mal, si el consejo no funcionó, si te gustó su manera de responder o si quieres dejar el tema. Puedes cambiar o quitar tu elección en el mismo menú. Las próximas respuestas usan las reacciones recientes junto con tus preferencias de Perfil y lo que pidas en ese momento. Si pides dejar un tema, AlegrIA evita sugerirlo y espera a que tú lo retomes.

## Mi brújula personal

Pulsa el botón flotante con el icono de brújula en **Inicio**. La vista muestra una declaración de tu brújula en la cabecera cuando hay una disponible. Allí puedes explorar quién eres y quién quieres llegar a ser, tus valores, principios, prioridades, límites, motivaciones, temores y lo que estás dispuesto a sacrificar. También puedes definir éxito y felicidad, escribir tu visión a uno, tres, cinco y diez años y pensar en el legado que quieres dejar.

Pulsa **Conversar** en un tema para empezar en Chat con una pregunta reflexiva. Puedes escribir «Valoro la honestidad» o «Rechacé el ascenso porque para mí era más importante cuidar a mi familia». Las propuestas muestran su fuente. Puedes confirmarlas, editarlas, descartarlas o escribir tu propia declaración. La extracción usa reglas locales y puede pasar por alto expresiones indirectas. Los chats privados, los adjuntos y los turnos abiertos quedan fuera de las propuestas.

Chat puede tener en cuenta tus declaraciones vigentes cuando conversas sobre un plan o pides un análisis de decisión. Los objetivos muestran declaraciones relacionadas al consultar la meta. En **El Espejo → Revisar coherencia**, AlegrIA puede señalar tensiones y reconocer decisiones o acciones que respaldan tus prioridades. Las citas enlazan a los mensajes, las declaraciones y los hábitos registrados. Si corriges o borras una fuente, se retiran las propuestas y declaraciones que dependían de ella.

En la brújula puedes consultar el historial o pulsar **Hacer una revisión**. Puedes dejar notas y elegir un recordatorio a los 30, 90, 180 o 365 días. El historial reúne las versiones fechadas, incluidas las razones que escribas al editar.

Las propuestas, ediciones, revisiones y el historial funcionan localmente y se sincronizan en el historial de la cuenta. Las comparaciones de IA reutilizan las solicitudes y cuotas existentes. Esta versión mantiene el presupuesto de $0 COP y no añade servicios, dependencias ni migraciones de base de datos.

## Personas importantes

En **Perfil → Personas importantes** puedes consultar o crear fichas, corregir sus campos, unir duplicados y separar a dos personas moviendo un mensaje a otra ficha. Cada ficha reúne una línea de tiempo, la última interacción mencionada y los pendientes que puedes cerrar o reabrir. Puedes añadir, editar o quitar entradas. Las entradas extraídas de conversaciones enlazan al mensaje original y muestran la fecha del relato.

Prueba «Mi hermana se llama Laura. Su apodo es Lau», luego «Ayer discutí con ella» y «Quiero aclarar lo ocurrido con Lau». Cierra cada turno. Si el nombre, el apodo, el parentesco o un pronombre admiten varias lecturas, AlegrIA pide aclaración. Puedes responder «Me refiero a Laura», usar **Referencias por aclarar** o elegir **Vincular a una persona** desde las opciones del mensaje. Los pronombres requieren un antecedente cercano en el mismo hilo o una cita clara. El reconocimiento usa reglas de español y puede omitir referencias indirectas. Los campos sin evidencia quedan vacíos.

Chat y El Espejo pueden recuperar relatos pertinentes para hablar de conflictos, límites, cambios y momentos positivos. Las interpretaciones se identifican como propias, y el análisis puede ayudarte a considerar otras explicaciones o preparar una conversación con ejemplos concretos. Las fichas también se pueden abrir desde los recuerdos, acontecimientos, decisiones, objetivos y registros de evolución que contengan una referencia reconocida.

Cada ficha permite excluir a la persona de iniciativas automáticas, El Espejo, análisis de decisiones y análisis de evolución. Los chats privados y el contenido de los adjuntos quedan fuera de la extracción relacional. Al borrar una ficha, se quitan sus vínculos y se retiran los resultados que usaron esos datos. Los mensajes originales quedan en su conversación y se pueden eliminar desde Chat. Los mensajes ya desvinculados por ese borrado quedan fuera de futuras recuperaciones. Una mención nueva puede iniciar una ficha nueva. Si editas, silencias o borras una fuente, la línea de tiempo se recalcula y los análisis dependientes se invalidan.

La extracción y las fichas funcionan en el navegador con los datos de la cuenta. Al solicitar una respuesta de IA, AlegrIA puede enviar al proveedor una selección de información relacional pertinente como parte de la misma solicitud. Se mantienen el esquema de SQLite, las cuotas y los permisos de iniciativa existentes.

## Aprendizaje personal

En **Evolución → Mis aprendizajes** puedes filtrar los relatos más recientes, estrategias que funcionaron o tuvieron dificultades, posibles errores recurrentes, experiencias superadas y conclusiones por comprobar. Abre una propuesta para ver su fuente, ajustar el balance y confirmar o corregir el texto. También puedes rechazarla o eliminarla. En ambos casos se conserva una marca en la fuente para evitar que vuelva a proponerse. El relato original sigue disponible para la memoria general hasta que lo edites o elimines.

Prueba a contar «Intenté adoptar cinco hábitos simultáneamente y terminé abandonándolos». Cierra el turno. Cuando vuelvas a hablar de hábitos, AlegrIA podrá recuperar ese intento y sugerir comenzar con uno. Revisa «Contexto enviado a AlegrIA» para saber qué recibió el modelo. Objetivos, hábitos, asuntos de seguimiento y decisiones incluyen un desplegable de experiencias similares cuando hay coincidencias.

La selección se calcula en `web/learning.mjs` sobre el estado de cada cuenta. Reconoce expresiones en primera persona en Chat, diario y El Espejo, y decisiones con elección y resultado. Puede enlazar una elección y un desenlace en dos mensajes consecutivos del mismo hilo separados por menos de diez minutos. Extrae situación, objetivo, elección, motivos, expectativa, resultado, efectos positivos y negativos, emoción, lección y próximo intento cuando se expresan. Omite mensajes privados, excluidos, silenciados, abiertos, protegidos por aclaraciones o archivo y mensajes con adjuntos.

Las reglas de español y las coincidencias de palabras pueden perder matices, confundir citas o unir situaciones distintas. Las recurrencias son hipótesis a partir de dos relatos distintos con dos términos compartidos. La vista de revisión incluye propuestas sin confirmar, balances dudosos, resultados contrapuestos y registros de más de 90 días. Las conclusiones se recalculan al consultar. Las confirmaciones y correcciones se guardan con su fuente. No se entrena un modelo ni se añaden servicios, llamadas de IA o dependencias. Se mantienen las cuotas existentes.

## Seguimiento emocional y asuntos pendientes

El seguimiento reconoce expresiones como «Mañana tengo un examen», «Aplazaron mi entrevista para el viernes», «Ayer tuve una discusión» y «Me preocupa el dinero». Identifica fechas ISO, días de semana, fechas como «18 de diciembre» y plazos como «en 3 días». Sin fecha explícita usa el día del relato. Con la iniciativa de eventos habilitada puede preguntar cómo te sientes ese día y cómo te fue después. Los eventos automáticos vencidos hace más de siete días permanecen en la lista sin generar avisos. Una corrección manual permite reprogramarlos.

La clasificación de emociones y asuntos es orientativa. Puede omitir expresiones indirectas, confundir dos eventos del mismo tipo o interpretar mal una cita. Se usan reglas locales y las respuestas de IA de los turnos existentes. No hay sincronización con calendarios externos.

## Aclaraciones y archivo

En El Espejo termina el turno y pulsa «Finalizar tema». El hilo completo pasa al historial con 🪞, sus citas, evidencias, adjuntos y conclusiones. Puedes consultarlo, buscarlo o eliminarlo con las reglas de Chat. El compositor del archivo permanece cerrado. El Espejo vuelve a estar vacío. Las fuentes citadas quedan fuera de nuevas búsquedas automáticas y del seguimiento automático del asunto archivado.

En Perfil → Lo que sé de ti puedes consultar las aclaraciones con sus fuentes. Chat y El Espejo distinguen contradicción real, cambio de opinión, cambio de circunstancias, error de interpretación, información incompleta, aclaración y problema superado. Se reconstruyen desde los mensajes, respetando cambios y eliminaciones. Las explicaciones tienen prioridad y la IA debe justificar cualquier reconsideración con evidencia nueva pertinente. Una coincidencia temática automática puede ser imperfecta.

## El espejo

Entra en El espejo desde la navegación principal. Con dos mensajes propios fechados y cerrados puedes pedir la primera lectura con «Confróntame». Abrir la sección no consume IA. También puedes escribir directamente. Abre las citas para verificar el contexto, responde con Enter y usa Mayús + Enter para saltos de línea. «Buscar otra contradicción» inicia otro tema en el mismo historial. Cada consulta usa una solicitud de IA.

El tono frontal, con posibles groserías, se limita a El espejo. La búsqueda compara hasta 80 mensajes propios del chat principal, con 400 caracteres por mensaje. Las citas requieren al menos dos fuentes. Las interpretaciones pueden equivocarse.

Ambos lados de la conversación se guardan en tu cuenta, dentro del límite compartido de 480 000 bytes. Workers AI recibe contexto reciente de hasta 12 intervenciones y puede recuperar fragmentos anteriores tuyos por relevancia. Borrar el historial borra los dos chats. Editar o eliminar una fuente retira las respuestas del espejo vinculadas a ella y conserva tus aclaraciones.

## Conversar con AlegrIA

En Chat y El Espejo, Enter envía y Mayús + Enter añade una línea. Cada envío reinicia la espera predeterminada de cinco segundos. **Ya terminé, respóndeme** solicita la respuesta y **Sigo respondiendo** reinicia la espera. Un borrador, una cita o un archivo por enviar detienen el aviso. En **Perfil → Personalizar a AlegrIA** puedes cambiar la espera o elegir **Al enviar**. En **Tomar decisión**, enviar un mensaje solicita la siguiente pregunta.

Para usar el servidor local, instala las dependencias con `npm ci` y usa `npx wrangler login` si no tienes sesión de Cloudflare. Ejecuta `node server.mjs` y abre la dirección que muestra. Si el puerto está ocupado, usa `$env:PORT=4174` en PowerShell antes de arrancar. Con varias cuentas de Cloudflare define CLOUDFLARE_ACCOUNT_ID.

El servidor usa la sesión de Wrangler sin enviar el token al navegador. Requiere internet. Consulta más abajo cómo se selecciona el contexto. AlegrIA aplica una cuota de demo de 40 solicitudes de IA por día UTC, compartida entre las cuentas de cada base de datos. Las pruebas con el proveedor real también consumen cuota de Workers AI.

Para eximir a una cuenta existente, configura `ALEGRIA_UNLIMITED_AI_USER` con su nombre de usuario en `wrangler.jsonc` o, para el servidor local, en PowerShell antes de ejecutar `node server.mjs`. La excepción cubre Chat, El Espejo, reflexiones y análisis de decisiones. El nombre configurado queda reservado. Si cambias el nombre de la cuenta, actualiza también la variable. Workers AI sigue aplicando sus propios límites.

Consulta el [historial de versiones](CHANGELOG.md).

## Objetivos inteligentes

En Objetivos puedes crear metas de corto, mediano y largo plazo y añadir tareas, subobjetivos y hábitos diarios. Las metas y los pasos puntuales admiten fechas límite. Cada tarea o subobjetivo tiene el mismo peso en la barra. Sin pasos puntuales puedes editar el porcentaje. Al añadir el primero, la barra pasa a reflejar los pasos completados. Los hábitos tienen un registro independiente con los últimos siete días editables y un total acumulado.

Inicio y Objetivos pueden sugerir una meta si detectan una intención en dos semanas distintas, con al menos siete días entre menciones en los últimos 90 días. Puedes consultar los mensajes, descartar la idea o editarla y guardarla. Las sugerencias y recomendaciones se calculan en el dispositivo, sin solicitudes adicionales de IA.

Desde la creación de cada paso, las declaraciones explícitas como «Hoy practiqué inglés» pueden marcar «Practicar inglés». Se usan reglas en español que pueden omitir avances o interpretar mal una frase. Revisa el enlace al chat y corrige la marca si hace falta. Al cambiar o borrar mensajes se recalculan los avances automáticos. Borrar el historial conserva los objetivos aceptados y las marcas manuales.

Las recomendaciones aparecen dentro de Objetivos cuando quedan tres días o menos, vence un plazo o pasan siete días sin avances registrados. En Iniciativa también puedes activar las preguntas sobre metas y avances.

## Asistente de decisiones

En **Chat → Tomar decisión**, cuéntale a AlegrIA qué estás considerando. También puedes abrir este modo desde el menú de un mensaje propio. AlegrIA hace preguntas de seguimiento para aclarar tus alternativas, prioridades y dudas. Pulsa **Analizar ya** para recibir una recomendación razonada en el mismo chat. Si falta información, la recomendación indica de qué supuestos depende.

## Iniciativa de AlegrIA

Activa la función en **Perfil → Iniciativa y notificaciones**. La campana abre los avisos y cada aviso lleva al mensaje en **Mensajes de AlegrIA**. El horario inicial es de 07:00 a 22:00, todos los días, con un máximo de tres mensajes. Puedes elegir de 1 a 24 al día, con al menos una hora entre mensajes. Para habilitar las 24 horas, elige 00:00 a 23:59. Los horarios usan la zona del dispositivo desde el que guardaste los ajustes.

En **Temas** selecciona saludos, reflexiones, eventos, compromisos, metas, hábitos, seguimiento de ideas y preguntas espontáneas. Puedes pausar la iniciativa por un día o una semana. Después de dos mensajes espontáneos sin respuesta, AlegrIA espera a que envíes un mensaje en un chat público. Los recordatorios que pediste con frases como «Recuérdame llamar a Ana hoy» pueden seguir llegando en los horarios activos. Los turnos abiertos y los borradores tienen prioridad. Una despedida confirmada sigue pausando la iniciativa durante al menos seis horas.

En **Avisos en este dispositivo** permite los avisos del sistema si quieres recibirlos con la app cerrada. En iPhone y iPad se requiere iOS o iPadOS 16.4 o posterior y abrir AlegrIA desde su icono en la pantalla de inicio. En Android instala el APK de la versión actual. Android consulta los avisos en segundo plano con la programación del sistema, que puede retrasarlos. Los avisos muestran el texto de AlegrIA y dependen de que la sesión siga activa.

En Cloudflare, el disparador configurado revisa las cuentas activadas cada cinco minutos. La clave de Web Push se genera y conserva en el mismo Durable Object. La selección aprovecha el catálogo y las reglas de conversación sin llamadas adicionales a Workers AI. El servidor local permite probar la bandeja con la app abierta.

## Conversaciones y privacidad

Los chats que creas se llaman **AlegrIA N**. El número se asigna al crearlo, vuelve a empezar cada día y se conserva al borrar otros chats. **Eliminar** borra una conversación. **Eliminar todos los chats** vacía la bandeja, incluidos borradores y adjuntos, con confirmación. Puedes buscar por contenido, título, fecha o archivo.

Los chats privados se guardan en la cuenta y se incluyen en la exportación. Workers AI recibe el hilo privado activo, las preferencias de tono y sus propias reacciones al responder. Las reacciones privadas se aplican solo dentro de ese hilo. El contenido privado queda fuera del perfil, metas, decisiones, memoria, evolución, iniciativa y El Espejo. En los chats públicos, Workers AI puede recibir una selección de reacciones y temas pertinentes dentro de la solicitud de respuesta habitual. Se reutiliza el modelo actual sin reentrenamiento.

La hora local y el botón «•••» aparecen al pie de cada burbuja. Los mensajes antiguos sin fecha conservan solo el menú. Puedes reaccionar, quitar la reacción tocándola de nuevo, editar tus mensajes y eliminar mensajes de ambos participantes. Al editar o eliminar se revisan las citas y el perfil aprendido y se descarta la reflexión anterior. Las respuestas ya enviadas no se reescriben.

Mientras AlegrIA prepara la respuesta verás un indicador animado que respeta la preferencia de movimiento reducido. Cuando envías varios mensajes antes de cerrar un turno, AlegrIA puede contestarlos por separado con una cita que te lleva al mensaje original.

## Archivos en el chat

Usa «＋» para elegir una foto o documento, o pega una captura en el campo de mensaje. Puedes enviar un archivo por mensaje, con o sin texto. El límite es de 5 MB por archivo y aproximadamente 25 MB por cuenta. Los archivos se guardan por separado del historial y se descargan desde la conversación. JPG, PNG, GIF y WebP también tienen vista previa. El borrador solo conserva el texto al recargar.

Workers AI recibe el nombre y el texto del mensaje. Para nuevos TXT y CSV se anuncia y comparte el inicio del texto UTF-8, hasta 2000 caracteres por archivo en el turno. Los demás formatos aportan solo el nombre. Evita adjuntar material confidencial. La exportación del historial incluye referencias a los adjuntos. Descarga los originales por separado antes de eliminar el mensaje, el historial o la cuenta.

Los hilos anteriores se agrupan por su identificador original. Se conservan los días de cada mensaje y las citas. Al cambiar de día puedes continuar o empezar otro tema. Cada chat conserva su turno por separado.

## Contexto compartido y memoria

Chat, incluido el modo **Tomar decisión**, y El Espejo pasan sus solicitudes a Workers AI por el contexto compartido de la cuenta autenticada. El servidor selecciona campos por tema, como ocupación, estudios y ubicación. El correo requiere una consulta específica. Combina fragmentos anteriores, recuerdos, metas, decisiones registradas, aprendizajes, eventos y ánimo con el contexto propio de la conversación. Evolución e Inicio reutilizan las fuentes de estos módulos para preparar sus lecturas locales.

En Perfil → Lo que sé de ti, revisa frases de Chat y El Espejo por categoría, fuente, fecha, tipo y certeza. Editar corrige el recuerdo para consultas posteriores. Confirmar registra tu aprobación. Olvidar elimina la frase original tras pedir confirmación. Si era todo el mensaje, también se elimina el adjunto. Los análisis vinculados se descartan y las respuestas de Chat afectadas quedan fuera de futuras consultas aunque sigan visibles en el historial. Cuando faltan referencias o hay datos agregados, pueden descartarse análisis adicionales. Los registros manuales y otras menciones independientes se conservan.

«Contexto enviado a AlegrIA» resume los recuerdos y datos adicionales seleccionados para respuestas nuevas. El proveedor no indica cuáles determinaron su respuesta. El contexto se construye con campos permitidos, sin credenciales de cuenta ni configuración técnica. Hay un filtro adicional para patrones de secretos en texto libre, que puede equivocarse. Evita escribir o adjuntar claves. El historial y las referencias comparten 480 000 bytes.

## Perfil personal

El perfil extrae datos explícitos como «Me llamo Ana» y respeta las ediciones manuales. La ubicación se selecciona desde un catálogo local. Para Colombia se usa [DIVIPOLA de Datos Abiertos](https://www.datos.gov.co/d/gdxc-w37w) con nombres normalizados y agrupados por departamento o distrito. Para otros países y territorios se utiliza [GeoNames cities500](https://download.geonames.org/export/dump/) bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), filtrando localidades y agrupando nombres únicos por código de país. El catálogo no incluye todas las localidades del mundo.

Cambiar usuario, contraseña o duración requiere la contraseña actual y cierra todas las sesiones. Eliminar la cuenta borra los registros activos, no los archivos descargados anteriormente.

## Arquitectura y auditoría de v0.20.0

- **Datos.** `web/evolution-data.mjs` construye evidencia fechada desde Chat, diario, El Espejo, memoria, aprendizajes, decisiones, objetivos, relaciones y brújula. Excluye conversaciones privadas, fuentes silenciadas o desvinculadas, turnos abiertos, evidencia protegida al archivar y datos que las personas tengan excluidos de Evolución. El contenido de los archivos queda fuera. `web/evolution.mjs` y `web/app.mjs` presentan las vistas. Se sincronizan los periodos guardados con el mismo estado de cuenta en SQLite. Los informes se calculan al consultar la app y no requieren migraciones.
- **Solicitudes.** `accounts.mjs` autentica y resuelve las preguntas de Evolución reconocidas antes de consultar la cuota. `context.mjs` aplica el contexto y las exclusiones en solicitudes al modelo. Una consulta duplicada mientras se responde un turno no suma otro cargo a la cuota. Se retiró de la interfaz la reflexión general automática al iniciar sesión o cerrar un turno.
- **Regresión.** En Node 26 pasaron 89 pruebas, con una prueba opcional de Workers AI omitida. La suite cubre aislamiento de cuentas, memoria, chats privados y archivados, aclaraciones, adjuntos, turnos, espera de cinco segundos, despedidas, aprendizaje, límites de IA y las nuevas lecturas. Las siete pantallas se comprobaron en Chromium a 1 440, 390 y 320 px sin desbordamiento horizontal. La prueba del proveedor real requiere habilitación explícita y consume cuota.
- **Límites.** El motor local reconoce expresiones en español y coincidencias de tema, así que puede omitir alusiones indirectas, atribuir al mismo tema experiencias distintas o requerir una reformulación. Las fechas son las del registro salvo fechas de eventos explícitas. El historial antiguo sin fecha queda fuera de las comparaciones. Los archivos aportan a Chat únicamente su nombre y, si se autorizó el envío, un extracto de TXT o CSV. La programación de avisos e informes se evalúa con la app abierta. El límite de la demo y el del proveedor siguen vigentes.
- **Pendientes del documento maestro.** Integraciones autorizadas con calendario, ubicación y actividad del teléfono, deduplicación de avisos del sistema entre dispositivos, simulador y árbol de decisiones, y registro específico de arrepentimientos. También quedan pendientes la extracción de episodios estructurados con políticas de retención, la interpretación de fotos y documentos, el vencimiento por 96 horas de inactividad, un modo de seguridad con ayuda urgente y contactos de confianza, y el uso ilimitado sostenible a $0 COP.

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

### Prueba opcional del proveedor

En PowerShell, ejecuta `$env:ALEGRIA_LIVE='1'` y luego `node --test` para incluir una consulta real de ocupación con SQLite temporal y un perfil de prueba. Consume cuota de Workers AI. Quita la variable con `Remove-Item Env:ALEGRIA_LIVE`. Sin ella las pruebas no requieren red.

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
- 0.23.1. Paleta azul unificada en la web, los iconos, la PWA y el APK firmado.
- 0.23.0. Historial público de versiones dentro de Inicio, PWA para iPhone y iPad, APK firmado y descarga directa para Android.

El presupuesto de cero pesos con IA ilimitada sigue pendiente de validación.
