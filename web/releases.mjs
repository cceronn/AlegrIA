// Public functional history, grouped by feature release. Each entry lists all shipped patch numbers.
export const releases = [
  ['0.30', ['0.30.0','0.30.1'], 'El chat avisa cuándo vuelve la cuota y permite responder con la IA de este PC. Se separa la cuenta de Cloudflare, se actualizan los modelos y se evitan reintentos innecesarios.', {
    '0.30.1': 'El análisis de ánimo queda pendiente hasta la renovación y el límite diario de la demo permite usar la IA del PC.'
  }],
  ['0.29', ['0.29.0','0.29.1','0.29.2','0.29.3','0.29.4','0.29.5'], 'Perfil reúne Personas importantes y Referencias por aclarar. Las fichas permiten crear, editar y eliminar personas. Chat y Notificaciones sugieren añadir o vincular personas mencionadas repetidamente o descritas como importantes. Puedes seleccionar varias personas y descartar sugerencias.', {
    '0.29.5': 'El chat reintenta fuera del modo JSON cuando falla el formato y usa un modelo alternativo si falla el principal. Distingue falta de capacidad de cuota agotada.',
    '0.29.4': 'Los diagnósticos distinguen los errores locales de Workers AI y conservan referencias técnicas disponibles para investigar fallos.',
    '0.29.3': 'Corrige el formato de los esquemas enviados a Workers AI y añade una alternativa JSON cuando el chat recibe un rechazo del esquema.',
    '0.29.2': 'El diagnóstico de Workers AI reconoce más tipos de error y registra códigos técnicos disponibles para facilitar la solución.',
    '0.29.1': 'Los errores del chat incluyen una referencia para localizar su causa. AlegrIA reintenta una vez si recibe una respuesta con formato inválido.'
  }],
  ['0.28', ['0.28.0','0.28.1'], 'Inicio retira Tu evolución y añade recarga de personalidad con tres rasgos y sus fuentes. Evolución permite analizar hasta diez patrones y posibles puntos ciegos de solo lectura, también cada medianoche de Colombia. Se retiran Mis aprendizajes y sus anotaciones. Perfil organiza Lo que sé de ti en tarjetas con fecha y certeza.', {
    '0.28.1': 'Los análisis ofrecen señales provisionales con pocos mensajes. Una lectura local recupera resultados cuando la IA falla o devuelve una lista vacía. Las solicitudes simultáneas se procesan en orden.'
  }],
  ['0.27', ['0.27.0', '0.27.1'], 'Configuración reúne los controles de cuenta, las preferencias y la instalación. Se retiran Espejo y Objetivos. Evolución muestra el ánimo diario por colores. La campana abre una bandeja centrada con tarjetas resumidas de fondo sólido.', {
    '0.27.1': 'La bandeja se centra y se adapta a la pantalla. Cada aviso muestra un resumen, fecha y estado de lectura en una tarjeta de estilo iOS con fondo sólido. Se pueden recorrer todos los avisos y cerrar la bandeja con Escape o tocando fuera.'
  }],
  ['0.26', ['0.26.0', '0.26.1', '0.26.2', '0.26.3'], '', {
    '0.26.3': 'El historial muestra cada parche y sus cambios. Las instrucciones del proyecto ahora exigen actualizar este historial en cada entrega.',
    '0.26.2': 'Mejora la detección de preguntas dirigidas y revisa las respuestas para evitar atribuir intenciones sin fundamento.',
    '0.26.1': 'Adapta las respuestas cuando alguien se siente poco escuchado y reduce ciertos cierres repetitivos.',
    '0.26.0': 'AlegrIA desarrolla su postura en los debates y revisa las respuestas para evitar preguntas repetitivas.'
  }],
  ['0.25', ['0.25.0'], 'Chat entiende mejor las referencias a personas, desarrolla opiniones y permite copiar conversaciones completas o parciales. Inicio muestra la evolución del ánimo y rasgos de personalidad desplegables.'],
  ['0.24', ['0.24.0'], 'AlegrIA inicia conversaciones con mensajes en el chat y avisos en la campana, iPhone y Android. Configura hasta 24 mensajes al día, los temas, los horarios y las pausas. El retrato vuelve a sus colores originales.'],
  ['0.23', ['0.23.0', '0.23.1'], 'Instala AlegrIA en Android o desde Safari en iPhone y iPad. Usa tu cuenta en la web y las apps, descarga el APK más reciente y consulta el historial desde Inicio. La 0.23.1 unifica la paleta azul de la interfaz y los iconos en todas las plataformas.'],
  ['0.22', ['0.22.0'], 'Inicio reúne tu ánimo y una lectura de tu personalidad con sus fuentes. Las decisiones pasan a un chat guiado con recomendaciones. Chat incorpora citas por mensaje, numeración diaria y borrado de toda la bandeja. Evolución se centra en patrones, calendario, aprendizajes y actividad. Mi brújula personal tiene acceso directo desde Inicio.'],
  ['0.21', ['0.21.0'], 'AlegrIA puede contarte su historia ficticia, sus estudios, su vínculo con Colombia y el origen del producto en NoguIA.'],
  ['0.20', ['0.20.0'], 'Evolución incorpora comparaciones con evidencias fechadas, informes, recuerdos positivos y patrones. Inicio reúne ánimo, próximos acontecimientos y avances. Chat y El Espejo pueden guardar mensajes aunque la IA no responda.'],
  ['0.19', ['0.19.0'], 'Inicio y Chat ofrecen conversaciones opcionales ajustadas a tus intereses, horarios y límites. Puedes elegir la intensidad y el máximo diario. Las respuestas adaptan la escucha, la franqueza, el humor y la ayuda práctica según tus reacciones.'],
  ['0.18', ['0.18.0'], 'Mi brújula personal organiza tus valores y prioridades en 17 temas, con declaraciones editables, fuentes, historial y revisiones. AlegrIA puede considerar lo que confirmes cuando exploran decisiones, metas y experiencias.'],
  ['0.17', ['0.17.0'], 'Personas importantes reúne fichas editables, fuentes y asuntos pendientes. Puedes aclarar identidades, unir duplicados y controlar qué información se usa en las conversaciones.'],
  ['0.16', ['0.16.0', '0.16.1'], 'Mis aprendizajes organiza experiencias y propuestas revisables con sus fuentes. Las decisiones incorporan ocho dimensiones y criterios ponderados. La 0.16.1 permite configurar una excepción al límite diario de IA para una cuenta habilitada.'],
  ['0.15', ['0.15.0'], 'Puedes archivar temas de El Espejo en Chat. Las aclaraciones se comparten entre ambas vistas. Inicio incorpora correcciones de ánimo, diario y seguimiento de resultados. Los asuntos pendientes se pueden corregir, posponer, cerrar o silenciar.'],
  ['0.14', ['0.14.0'], 'Chat y El Espejo comparten antecedentes relevantes de la cuenta y permiten confirmar cada turno antes de responder. Perfil incorpora estudios y recuerdos revisables. Chat ofrece historial buscable, conversaciones privadas y adjuntos TXT y CSV con extracto opcional.'],
  ['0.13', ['0.13.0'], 'El Espejo estrena su propio chat persistente con observaciones directas, citas enlazadas y espacio para refutar sus interpretaciones.'],
  ['0.12', ['0.12.0'], 'El Espejo llega a Evolución para comparar tus mensajes a petición, señalar posibles contradicciones y vincular cada observación con sus fuentes.'],
  ['0.11', ['0.11.0'], 'Chat, reflexiones y decisiones pueden usar Workers AI en desarrollo. Puedes recibir respuesta al enviar o mantener el modo por turnos. El chat considera tu nombre y tus metas.'],
  ['0.10', ['0.10.0'], 'AlegrIA ofrece saludos, recordatorios e invitaciones opcionales en Inicio y Chat. Puedes configurar horarios, temas y frecuencia. Si te despides, las invitaciones se pausan.'],
  ['0.9', ['0.9.0'], 'El asistente de decisiones ayuda a comparar entre dos y cuatro opciones, pregunta por tus criterios y permite registrar la elección y revisar su resultado.'],
  ['0.8', ['0.8.0'], 'Objetivos incorpora plazos, progreso, tareas, subobjetivos y hábitos. Puedes revisar los avances detectados en Chat y recibir propuestas de objetivos desde Inicio.'],
  ['0.7', ['0.7.0'], 'Los chats ganan títulos automáticos, búsqueda, hora local e indicador de escritura. Puedes reaccionar, editar y borrar mensajes, o adjuntar archivos con vista previa de imágenes.'],
  ['0.6', ['0.6.0'], 'Chat y las reflexiones recuperan antecedentes de tu cuenta de distintos días y conversaciones.'],
  ['0.5', ['0.5.0'], 'El chat se organiza por días y responde con Workers AI. Se añade una estimación de ánimo, una reflexión diaria que puedes actualizar y un selector de departamento y municipio en Colombia.'],
  ['0.4', ['0.4.0'], 'Evolución añade calendario, gráficas e informes descargables. Perfil incorpora edición, recuerdos, preferencias, exportación de datos y controles de sesiones y cuenta.'],
  ['0.3', ['0.3.0'], 'Inicio personaliza las tarjetas de ánimo, actividad semanal, prioridades y rasgos. El chat gana respuestas a mensajes concretos, atajos de teclado y avisos para cerrar el turno.'],
  ['0.2', ['0.2.0', '0.2.1', '0.2.2', '0.2.3', '0.2.4'], 'La 0.2.0 presenta registro, inicio y cierre de sesión e historial separado por cuenta. La 0.2.1 simplifica el registro. La 0.2.2 mejora los mensajes de error de acceso. La 0.2.3 renueva la pantalla de acceso. La 0.2.4 permite ver la contraseña y conservar la sesión durante siete días.'],
  ['0.1', ['0.1.0', '0.1.1', '0.1.2', '0.1.3'], 'La 0.1.0 presenta el panel y chat por turnos con citas y borradores. La 0.1.1 añade el retrato y la navegación por cinco secciones. La 0.1.2 prepara la demo web y la 0.1.3 configura su publicación en Cloudflare Workers.']
]

export const currentVersion = releases[0][1].at(-1)

if(typeof document!=='undefined')document.querySelector('#currentVersion').textContent = currentVersion
