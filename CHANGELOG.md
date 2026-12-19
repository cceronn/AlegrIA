# Historial de AlegrIA

## v0.30.1 · 2026-12-19

- Aplaza el análisis de ánimo hasta la renovación de la cuota sin borrar resultados previos. Muestra el respaldo local también al alcanzar el límite de la demo.

## v0.30.0 · 2026-12-19

- Separa la sesión de Wrangler y fija la cuenta de AlegrIA para evitar confusiones entre proyectos.
- Reconoce la cuota diaria de Workers AI, informa cuándo se renueva y pausa los intentos redundantes. Admite respuestas en formato de chat y usa Llama 4 Scout para el chat y las lecturas.
- Permite responder desde el PC con un motor opcional de Windows cuando se agota la cuota. Filtra el hilo y marca los mensajes generados localmente.
- Añade pruebas de aislamiento y recuperación tras la renovación de la cuota.

## v0.29.5 · 2026-12-19

- Recupera respuestas del chat con un reintento fuera del modo JSON de Workers AI y usa un modelo alternativo cuando falla el principal.
- Distingue los errores de capacidad de la cuota agotada. Si ambos intentos fallan, el turno sigue pendiente.

## v0.29.4 · 2026-12-19

- Distingue errores locales de excepciones de Workers AI y conserva su referencia técnica cuando está disponible.
- Identifica errores de capacidad y tipo de solicitud del proveedor sin registrar conversaciones.

## v0.29.3 · 2026-12-19

- Envía a Workers AI los esquemas JSON directamente en `json_schema` para Chat, Perfil e indicadores.
- Si el proveedor rechaza el esquema del chat o devuelve un error genérico, intenta una vez el modo de objeto JSON. Conserva los límites de cuota y autorización.

## v0.29.2 · 2026-12-19

- Mejora la identificación de fallos de Workers AI al reconocer errores de texto y causas anidadas. Registra categorías y códigos técnicos disponibles sin guardar conversaciones.

## v0.29.1 · 2026-12-19

- Añade referencias de diagnóstico a los errores de respuesta del chat y registra su etapa sin incluir conversaciones ni credenciales.
- Reintenta una vez las respuestas de formato inválido antes de mostrar el error.
- Habilita los registros consultables de Cloudflare para localizar las referencias.

## v0.29.0 · 2026-12-19

- Organiza Personas en el perfil con fichas editables, búsqueda y referencias por aclarar.
- Simplifica las fichas a nombre, apodo y tipo de relación.
- Sugiere personas tras menciones repetidas o importancia explícita, con opciones para añadir, vincular o descartar.
- Permite seleccionar varias personas o descartar una referencia.

## v0.28.1 · 2026-12-19

- Permite obtener señales iniciales de personalidad, patrones y conocimiento con conversaciones breves.
- Recupera los análisis con una lectura local cuando la IA falla o entrega resultados vacíos.
- Serializa análisis simultáneos y muestra cuándo una lectura es provisional.

## v0.28.0 · 2026-12-19

- Retira la tarjeta Tu evolución de Inicio y conserva el acceso a Evolución.
- Añade recarga de personalidad con tres rasgos desplegables y fuentes.
- Añade análisis manual y nocturno en Colombia de patrones y posibles puntos ciegos, con hasta diez resultados de solo lectura.
- Retira Mis aprendizajes y migra las anotaciones asociadas, conservando los chats y decisiones.
- Organiza Lo que sé de ti en tarjetas por categoría, fecha y certeza, con análisis de chats pendientes.

## v0.27.1 · 2026-12-19

- Centra la bandeja de notificaciones y adapta su tamaño a la pantalla.
- Presenta cada aviso en una tarjeta de estilo iOS con fondo sólido, resumen, fecha y estado de lectura.
- Permite recorrer todos los avisos y cerrar la bandeja con Escape o tocando fuera.

## v0.27.0 · 2026-12-19

- Añade Configuración y traslada allí las preferencias, los controles de cuenta y la instalación.
- Retira Espejo y Objetivos, incluidos sus servicios y datos al migrar cuentas.
- Sincroniza el calendario de ánimo con Inicio y añade cinco colores y su leyenda.
- Elimina la actividad de la cuenta en Evolución y abre las notificaciones en una bandeja flotante.
- Inicio muestra únicamente la versión actual.

## v0.26.3 · 2026-12-19

- Exige registrar cada entrega en el historial visible de Inicio mediante AGENTS.md y la skill del proyecto.
- Muestra los cambios de cada parche de la serie 0.26 en la web.

## v0.26.2 · 2026-12-18

- Unifica la separación de mensajes de la interfaz y la revisión. Detecta preguntas dirigidas incluso después de un punto en la misma línea y en respuestas con cita.
- Incluye el borrador en el único reintento, revisa algunas atribuciones de intenciones y elimina la proporción sugerida de preguntas en el chat.

## v0.26.1 · 2026-12-18

- Ajusta la respuesta cuando la persona se siente poco escuchada, reconsidera su postura o intenta entender su reacción.
- Tras el reintento, elimina ciertos cierres dirigidos en una línea independiente si queda una respuesta general con puntuación final. Conserva las citas.

## v0.26.0 · 2026-12-17

- Refuerza el debate directo y argumentado, con 3 a 6 mensajes como orientación flexible y preguntas solo cuando falta información indispensable.
- Revisa las respuestas antes de mostrarlas y permite un reintento para corregir cierres repetitivos, fórmulas mecánicas o argumentos poco desarrollados.

## v0.25.0 · 2026-12-17

- Prioriza el contexto al hablar de personas y grupos y reconoce referencias a compañeros de apartamento.
- Favorece el debate razonado y separa las ideas en mensajes de extensión flexible.
- Permite copiar el chat completo o una selección con autores, fechas y horas.
- Añade análisis de ánimo y rasgos explicables con actualizaciones en segundo plano y controles de memoria en Perfil.

## v0.24.0 · 2026-12-17

- Devuelve al retrato de AlegrIA sus colores originales en Inicio y Chat.
- Añade mensajes de iniciativa y una bandeja con avisos sin leer que abren el mensaje correspondiente.
- Permite elegir hasta 24 mensajes al día, con al menos una hora entre ellos, días activos, horarios, pausas y temas independientes. Dos preguntas sin respuesta detienen los mensajes espontáneos. Los recordatorios solicitados siguen disponibles dentro del horario permitido.
- Habilita Web Push en la app instalada en iPhone y avisos en segundo plano en el APK firmado de Android.

## v0.23.1 · 2026-12-17

- Unifica los colores de la interfaz, el retrato y los iconos con la paleta azul de AlegrIA.
- Aplica la misma identidad a la descarga, el historial de versiones, la brújula, los avisos sin conexión y la app para Android.

## v0.23.0 · 2026-12-17

- Inicio muestra la versión actual y un historial desplegable con resúmenes por serie y todos los números de versión desde la 0.1.0.
- AlegrIA se puede agregar a la pantalla de inicio desde Safari en iPhone y iPad. Incorpora un nuevo logo y un aviso cuando se pierde la conexión.
- Primer APK firmado de Android, con acceso a la misma cuenta de la web. La descarga directa queda disponible en el acceso y al final de Inicio.
- Se ajustan la navegación, las áreas seguras y el chat con teclado para celular, tablet y PC.

## v0.22.0 · 2026-12-17

- Inicio muestra el ánimo del día o un guion cuando falta, y sustituye Próximos pasos por una lectura de personalidad con sus fuentes.
- Chat añade borrado de toda la bandeja, nombres con numeración diaria y respuestas con citas por mensaje. Se retira la escritura en el diario.
- Tomar decisión abre una conversación guiada en Chat. Analizar ya da una recomendación en ese mismo hilo. Se retira la pantalla Mis decisiones.
- Evolución conserva patrones, calendario, aprendizajes y actividad. Se retiran las comparaciones, informes y colección de recuerdos de su interfaz.
- Mi brújula personal abre desde un botón flotante de Inicio y muestra una declaración vigente en su propia cabecera.

## v0.21.0 · 2026-12-17

- AlegrIA puede contar cómo creció, qué estudió y cómo su vínculo con Colombia marcó la historia ficticia del personaje.
- Incorpora al contexto del modelo el origen de AlegrIA como producto de NoguIA, fundada por Carlos Andrés Cerón Noguera, y una descripción pública de la empresa y de su fundador.

## v0.20.0 · 2026-12-17

- Evolución compara periodos y quince aspectos con registros fechados, enlaces y límites de cobertura. Chat responde las preguntas de evolución reconocidas con la evidencia vigente, incluso con la cuota agotada.
- Añade informes diarios, semanales, mensuales y anuales consultables y revisables, una colección de recuerdos positivos y patrones que distinguen registros comparables de hipótesis.
- Inicio reúne el ánimo de Chat, El Espejo y el diario, próximos acontecimientos, pendientes, revisiones, avances y una pregunta apoyada en experiencias recientes.
- Elimina las solicitudes automáticas de reflexión general. Carga la cuota al llamar al proveedor y permite guardar Chat y El Espejo sin respuesta si falla la IA.
- Refuerza la exclusión de datos privados, silenciados o corregidos en las fuentes de evolución, ánimo, perfil y objetivos. Añade pruebas de regresión para periodos, privacidad, evidencias, informes, patrones y disponibilidad sin cuota.

## v0.19.0 · 2026-12-17

- Inicio y Chat incorporan invitaciones opcionales para conversar por gusto, explorar preguntas nuevas o retomar temas aplazados. Se alternan temas y se consideran gustos expresados, asuntos recientes, horarios y límites.
- Perfil permite ajustar la intensidad, el máximo diario y los tipos de iniciativa. Las invitaciones dan prioridad a los turnos pendientes y se espacian según la actividad, la disponibilidad expresada y el ánimo reciente. Aparecen con la app visible.
- Chat adapta la escucha, la franqueza, el humor y la ayuda práctica al turno y a ocho reacciones editables. Evita insistir en temas rechazados y conserva el aislamiento de los chats privados.
- Se añaden pruebas de variedad, personalización, aplazamientos, pausas, privacidad y contexto de respuesta. Las iniciativas funcionan con reglas locales y las reacciones aprovechan la solicitud de IA existente.

## v0.18.0 · 2026-12-17

- Perfil incorpora Mi brújula personal con 17 temas, conversaciones guiadas, propuestas con fuente, confirmación y edición manual.
- Chat, Decisiones, Objetivos, Evolución y El Espejo usan declaraciones vigentes para explorar qué respalda una elección y dónde podrían competir las prioridades. El Espejo contrasta mensajes, decisiones y hábitos registrados con citas fechadas y considera aclaraciones.
- Se guardan versiones de las declaraciones y revisiones voluntarias con recordatorio opcional en la app. Se retiran los datos dependientes al corregir o eliminar su fuente.
- Se mantiene el presupuesto de $0 COP. Las propuestas se generan localmente y las comparaciones reutilizan las consultas existentes. Se añaden pruebas de confirmación, cambios fechados, evidencia, privacidad y contexto.

## v0.17.0 · 2026-12-17

- Perfil incorpora Personas importantes con campos editables, fuentes, aclaración de identidades, unión de duplicados, separación de mensajes y control de pendientes.
- Chat y El Espejo recuperan antecedentes pertinentes y distinguen relatos, interpretaciones, límites y sentimientos expresados. Las fichas se enlazan desde Memoria, Acontecimientos, Decisiones, Objetivos y Evolución.
- Se añaden exclusiones por persona, supresión de datos derivados, protección de chats privados y pruebas de reconocimiento, archivo, seguimiento y contexto de IA.

## v0.16.1 · 2026-12-17

- Una cuenta existente puede quedar exenta del límite diario de la demo mediante la configuración del servidor. La excepción evita que la cuota compartida interrumpa sus consultas de IA.

## v0.16.0 · 2026-12-16

- Evolución incorpora Mis aprendizajes con seis vistas, fuentes y revisión de propuestas generadas desde conversaciones y decisiones.
- Chat, El Espejo, Objetivos, hábitos, seguimiento y Decisiones reutilizan la selección central de experiencias. Se aplican exclusiones y se invalidan conclusiones dependientes al corregir fuentes.
- Decisiones añade ocho dimensiones, comparación ponderada editable y un registro previo para revisar las razones sin sesgo por el desenlace.
- Se mantienen el esquema de cuenta y las cuotas. La extracción local evita llamadas adicionales. Se agregan pruebas de selección, privacidad, trazabilidad, recurrencias, razonamiento y ponderación.

## v0.15.0 · 2026-12-16

- «Finalizar tema» archiva El Espejo en Chat con icono propio y conserva las relaciones entre mensajes para poder revisar el contexto sin reiniciar la discusión.
- Chat y El Espejo comparten siete categorías de aclaración, con explicación y fuentes en Perfil. Las interpretaciones resueltas dejan de proponerse en El Espejo y Evolución.
- Inicio muestra el origen del ánimo, acepta correcciones y añade un diario compartido. Se incorporan resultados fechados de Decisiones.
- «Asuntos pendientes» permite revisar, corregir, posponer, cerrar, cancelar y silenciar acontecimientos. El seguimiento reutiliza los permisos, pausas y límites de iniciativa.
- Se conservan los datos existentes sin migración de SQLite. Se añaden pruebas de archivo, privacidad, memoria, ánimo, fechas y seguimiento.

## v0.14.0 · 2026-12-16

- Chat, El Espejo, Evolución y Decisiones comparten contexto filtrado por cuenta y relevancia. Se corrige la omisión de la ocupación y se añade Estudios.
- Perfil organiza recuerdos con fuente, fecha, tipo, certeza, edición, confirmación y olvido. Las respuestas nuevas permiten revisar el contexto enviado.
- Chat y El Espejo esperan confirmación tras cinco segundos de pausa por defecto. Se conservan los turnos, citas, adjuntos y la opción de respuesta inmediata.
- Historial por conversación con búsqueda, creación, eliminación confirmada, chats privados y títulos locales desde el décimo mensaje.
- Los TXT y CSV nuevos comparten un extracto anunciado. Se añaden pruebas de privacidad, persistencia, eliminación de derivados y acceso real opcional a Workers AI.

## v0.13.0 · 2026-12-16

- El espejo pasa a su propia pestaña con chat persistente, citas enlazadas, refutaciones y voz directa. El chat principal puede recordar las aclaraciones sin adoptar el tono del espejo.

## v0.12.0 · 2026-12-16

- El espejo en Evolución compara mensajes a petición del usuario y vincula cada observación con sus fuentes fechadas. Descarta referencias inválidas y respeta las exclusiones.

## v0.11.0 · 2026-12-16

- Conexión local con Workers AI mediante Wrangler y actualización a Llama 3.3 70B para chat, reflexión y decisiones.
- Respuesta al enviar, modo por turnos opcional y contexto de nombre y metas. Separación de respuesta y ánimo mediante esquema JSON.

## v0.10.0 · 2026-12-16

Iniciativa opcional en Inicio y Chat con horarios, temas y frecuencia configurables. Incluye saludos personalizados, preguntas sobre eventos y rutinas, recordatorios de compromisos, cierre del día y pausa tras despedirse.

Commit sugerido — AlegrIA v0.10.0 - Añade iniciativa personalizada y respeta las despedidas

## v0.9.0 · 2026-12-16

Asistente de decisiones con comparación de dos a cuatro opciones, preguntas guía y análisis bajo demanda con Workers AI. Incluye vista previa de antecedentes y metas, acceso desde el chat y seguimiento de la elección y su resultado en Inicio y Decisiones.

Commit sugerido — AlegrIA v0.9.0 - Añade el asistente de decisiones y el seguimiento de resultados

## v0.8.0 · 2026-12-16

Objetivos por plazo con progreso, tareas, subobjetivos, hábitos diarios y fechas límite. Inicio y Objetivos proponen metas recurrentes. Los avances detectados en el chat se pueden revisar y corregir. Se incorporaron recomendaciones para retomar el ritmo y atender vencimientos.

Commit sugerido — AlegrIA v0.8.0 - Añade objetivos inteligentes, hábitos y seguimiento desde el chat

## v0.7.0 · 2026-12-16

Chats con títulos automáticos, búsqueda, hora local, indicador de escritura animado y respuestas de hasta tres burbujas. Se añadieron reacciones, edición de mensajes propios, eliminación y adjuntos por cuenta con vista previa de imágenes.

Commit sugerido — AlegrIA v0.7.0 - Añade reacciones, edición, búsqueda y adjuntos al chat

## v0.6.0 · 2026-12-16

El chat y las reflexiones recuperan antecedentes de la cuenta entre días y temas, sin sección visual ni solicitudes adicionales de IA.

Commit sugerido — AlegrIA v0.6.0 - Añade memoria interna al chat y las reflexiones

## v0.5.0 · 2026-12-16

Chats por día con continuidad, respuesta de Workers AI y estimación de ánimo. Reflexión diaria persistente y actualización manual. Ubicación por catálogo con departamento y municipio en Colombia. Se retiraron los informes, dimensiones de vida, foto de perfil, descanso y administración de recuerdos.

Commit sugerido — AlegrIA v0.5.0 - Organiza chats diarios, conecta la IA y simplifica Evolución y Perfil

## v0.4.0 · 2026-12-16

Evolución con análisis opcional de Workers AI, informes descargables, calendario, gráfica emocional y radar de ocho dimensiones. Perfil automático y editable con foto, recuerdos, preferencias, exportación, control de sesiones y eliminación de cuenta. Se conserva la apariencia existente.

Commit sugerido — AlegrIA v0.4.0 - Añade Evolución, perfil automático, memoria y controles de cuenta

## v0.3.0 · 2026-12-16

Inicio con tarjetas de ánimo, actividad semanal, prioridades y características declaradas. Navegación flotante y chat compacto con respuesta por mensaje, atajos de teclado y avisos tras 5 y 30 segundos de inactividad.

Commit sugerido — AlegrIA v0.3.0 - Personaliza el inicio y rediseña el chat con respuestas y avisos por turno

## v0.2.4 · 2026-12-16

AlegrIA encabeza el acceso y el registro. El botón del ojo muestra u oculta la contraseña. «Recordar usuario» permite conservar el acceso durante siete días desde el ingreso. Las sesiones anteriores a esta versión requieren volver a entrar.

Commit sugerido — AlegrIA v0.2.4 - Destaca la marca, añade visibilidad de contraseña y sesiones opcionales de 7 días

## v0.2.3 · 2026-12-16

Pantalla de acceso y registro en azul tinta y celeste con retrato circular y disposición adaptable. La opción «Recordar usuario» guarda únicamente el nombre en este navegador.

Commit sugerido — AlegrIA v0.2.3 - Rediseña el inicio de sesión y el registro

## v0.2.2 · 2026-12-16

El Worker usa una implementación alternativa de PBKDF2 con los mismos parámetros. Los errores del servicio incluyen una referencia de diagnóstico. Pendiente de validar en producción.

Commit sugerido — AlegrIA v0.2.2 - Ajusta la verificación de contraseñas y mejora los errores de acceso

## v0.2.1 · 2026-12-16

El registro admite contraseñas desde 8 caracteres con al menos una letra y un número. El inicio de sesión conserva la compatibilidad con las cuentas anteriores.

Commit sugerido — AlegrIA v0.2.1 - Simplifica los requisitos de contraseña al crear una cuenta

## v0.2.0 · 2026-12-16

Registro, acceso por usuario y contraseña, cierre de sesión e historial por cuenta en SQLite. La interfaz de AlegrIA reemplaza el acceso externo cuando se desactiva la regla de Cloudflare Access.

`AlegrIA v0.2.0 - Añade registro, inicio de sesión e historial por cuenta`

## v0.1.3 · 2026-12-16

Configuración de Cloudflare Workers para publicar solo la carpeta web. Se especifican el nombre del Worker y la fecha de compatibilidad que faltaba en el primer intento.

`AlegrIA v0.1.3 - Configura el nombre y la fecha de compatibilidad de Cloudflare Workers`

## v0.1.2 · 2026-12-16

Preparación para Cloudflare Pages. Se actualizó la etiqueta de la demo y se añadieron cabeceras de seguridad y una solicitud de no indexación. La publicación está pendiente de confirmar.

Mensaje de commit sugerido

`AlegrIA v0.1.2 - Prepara la demo para Cloudflare Pages y registra las versiones`

## v0.1.1 · 2026-12-16

Retrato de AlegrIA y navegación por cinco secciones. Commit `86f37a9`.

## v0.1.0 · 2026-12-16

Panel y chat local por turnos con citas y borradores. El commit inicial `a284f6e` lleva «1.0» en el título. Se conserva la numeración del prototipo para dar continuidad a v0.1.1.
