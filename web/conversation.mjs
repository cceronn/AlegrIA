import {fold} from './chat.mjs'

export const feedbackLabels={
  helped:'Me ayudaste',
  listen:'Necesitaba que me escucharas',
  agreeable:'Fuiste demasiado complaciente',
  direct:'Quería una opinión más directa',
  misunderstood:'No entendiste lo que quería decir',
  advice:'El consejo no me funcionó',
  style:'Me gustó tu forma de responder',
  closed:'No quiero volver a hablar de esto'
}

// Cada pregunta tiene una clave estable. Los intereses se detectan a partir de expresiones propias.
export const topics=[
  ['music','música',/\b(musica|cancion\w*|album|concierto\w*|artista\w*|guitarra)\b/,
    ['¿Qué canción te gustaría escuchar otra vez por primera vez?', 'Si pudieras ver a cualquier artista en vivo, ¿a quién escogerías?']],
  ['childhood','infancia',/\b(infancia|pequeno|nino|colegio|recreo)\b/,
    ['Me dio curiosidad algo. ¿Qué querías ser cuando eras pequeño?', '¿Qué juego de tu infancia todavía te daría ganas de jugar?']],
  ['culture','cultura y curiosidades',/\b(cultura|museo\w*|historia|curiosidad\w*|dato curioso)\b/,
    ['Si pudieras visitar un momento de la historia como espectador, ¿cuál sería?', '¿Qué invento cotidiano te parece más ingenioso de lo que uno suele pensar?']],
  ['travel','viajes',/\b(viaje\w*|viajar|pais\w*|ciudad\w*|paseo\w*)\b/,
    ['Si pudieras vivir un año en cualquier país, ¿cuál escogerías?', '¿Qué rincón de Colombia te da curiosidad conocer?']],
  ['food','comida',/\b(cocina\w*|receta\w*|comida\w*|plato\w*|arepa\w*|postre\w*)\b/,
    ['¿Qué plato te pedirías si pudieras elegir la comida de hoy sin mirar el menú?', 'Pregunta seria de sobremesa. ¿Qué comida gana cuando quieres darte un gusto?']],
  ['media','cine, series y libros',/\b(cine|pelicula\w*|serie\w*|libro\w*|leer|lectura|novela\w*)\b/,
    ['¿Hay alguna película que defenderías aunque a todo el mundo le pareciera mala?', '¿En qué mundo de una serie o un libro te gustaría pasar un fin de semana?']],
  ['friends','amistades',/\b(amistad\w*|amig[oa]s?|parcer[oa]s?)\b/,
    ['¿Cómo conociste a uno de tus amigos más cercanos?', '¿Qué plan sencillo disfrutas más con tus amigos?']],
  ['family','familia',/\b(familia\w*|papa|mama|abuel[oa]s?|herman[oa]s?)\b/,
    ['Si te provoca contarme, ¿qué costumbre de tu familia te da risa o cariño?']],
  ['dreams','sueños y futuro',/\b(suen[oa]s?|futuro|proyecto\w*|idea de negocio)\b/,
    ['Si te regalaran un mes libre para probar cualquier oficio, ¿cuál elegirías?', '¿Qué proyecto te parecería divertido aunque no tuviera que salir perfecto?']],
  ['memories','recuerdos felices',/\b(recuerdo\w*|momento feliz|anecdota\w*)\b/,
    ['¿Qué día normalito de tu vida te gustaría repetir tal cual?']],
  ['opinion','opiniones y situaciones hipotéticas',/\b(opinion\w*|hipotetic\w*|que opinas|debate)\b/,
    ['Si los fines de semana duraran tres días, ¿qué harías con el tercero?', '¿Qué costumbre de hoy crees que dentro de cincuenta años va a parecer rarísima?']],
  ['relationships','relaciones',/\b(relacion\w*|pareja\w*|novi[oa]s?)\b/,
    ['Si te provoca hablar de relaciones, ¿qué detalle cotidiano te hace sentir en confianza con alguien?']],
  ['worries','preocupaciones',/\b(preocup\w*|miedo\w*|angustia\w*)\b/,
    ['Si te provoca conversarlo, ¿hay algo que te esté dando vueltas últimamente?']],
  ['nature','naturaleza',/\b(naturaleza|montana\w*|rio\w*|bosque\w*|oceano|playa\w*)\b/,
    ['Si pudieras pasar una tarde junto a un río o frente al mar, ¿qué escogerías?', '¿Qué paisaje te gustaría ver al amanecer?']],
  ['art','arte',/\b(arte|dibujo\w*|pintura\w*|fotografia\w*|escultura\w*)\b/,
    ['Si hicieras una exposición de fotos sobre tu ciudad, ¿qué rincón incluirías?', '¿Qué objeto cotidiano elegirías para dibujarlo con detalle?']],
  ['games','juegos',/\b(juego\w*|videojuego\w*|rompecabeza\w*|ajedrez)\b/,
    ['¿Qué juego le enseñarías a alguien que tiene cinco minutos libres?', 'Si diseñaras un juego de mesa, ¿en qué consistiría?']],
  ['science','ciencia',/\b(ciencia\w*|astronomia|planeta\w*|experimento\w*)\b/,
    ['¿Qué pregunta sobre el universo te gustaría que alguien pudiera responder?', '¿Qué experimento sencillo te daría curiosidad probar?']],
  ['free-time','tiempo libre',/\b(tiempo libre|aficion\w*|pasatiempo\w*|hobb\w+)\b/,
    ['Si pudieras regalarte una hora libre esta semana, ¿en qué la usarías?', '¿Qué actividad recomendarías para una tarde de lluvia?']]
]

export const topicKeys=text=>topics.filter(([, ,pattern])=>pattern.test(fold(text||''))).map(([key])=>key)
const stopWords=new Set('ahora alguna algun aunque cambiar como contar contaste cuando dijiste dijimos dejar desde despues hablar hacer hasta luego mejor mensaje mismo momento mucho nuestra pasar pedir pensar poder primera primero pregunta preguntar puedo puede puedes queria quiero quisieras recordar responder seguir sigamos sobre sueles tambien tener tengo tenia termino tiempo toque vamos volver volveremos'.split(' '))
const terms=text=>new Set((fold(text||'').match(/[a-z]{5,}/g)||[]).filter(word=>!stopWords.has(word)))
export const declined=/^(?:(?:gracias|perdon|alegria)[, ]+)*(?:no quiero (?:hablar|responder|contestar|seguir con|volver a hablar)|no (?:hablemos|me preguntes)|prefiero no (?:hablar|responder|contestar|seguir)|no me interesa (?:hablar|ese tema)|pasemos a otro tema|cambiemos de tema|dejemos (?:este tema|ese tema|eso|asi)\b)/i
export const unavailable=/^(?:ahora no[.!]?\s*$|(?:ahora )?(?:no puedo|no tengo ganas de|no tengo tiempo para) (?:hablar|conversar|chatear)|estoy (?:muy )?ocupad[oa]|(?:hablemos|seguimos) (?:mas tarde|despues)|no estoy disponible)/i
export const pendingTopic=/^(?:luego te (?:cuento|digo)|te (?:cuento|digo) (?:despues|luego|mas tarde)|(?:quedamos|quedo pendiente) de hablar|quiero (?:retomar|hablar de eso) (?:luego|despues)|sigamos con (?:esto|eso) (?:luego|despues))/i
export const normalized=m=>fold(m.text.trim())
const shortDecline=/^(?:prefiero no|paso|mejor no|de eso no)[.!\s]*$/
const closesTopic=/^(?:ya (?:te conte|hablamos de eso|lo resolvi|lo cerre)|eso (?:ya )?quedo (?:resuelto|cerrado))\b/
const namedBoundary=/^(?:no quiero (?:volver a )?hablar (?:de|sobre)|prefiero no hablar (?:de|sobre)|no (?:me preguntes|hablemos) (?:de|sobre))\s+(.+)/i

export function publicConversation(s,{attachments=false}={}){
  const isolated=new Set(s.chats?.filter(c=>c.private||c.mirror).map(c=>c.id))
  return s.messages.filter(m=>!isolated.has(m.thread)&&!m.private&&!m.excluded&&!m.relForgotten&&!m.open&&(attachments||!m.file)&&
    !m.fromMirror&&!m.diary&&!Object.values(m.follow||{}).some(r=>r.status==='Silenciado'))
}

// Releer las fuentes permite deshacer una reacción o borrar su mensaje.
export function conversationSignals(s,messages=publicConversation(s)){
  const available=new Set(messages), previous=new Map(), feedback=[], boundaries=[]
  for(const m of messages){
    const thread=m.thread||'original'
    const before=previous.get(thread)
    const cited=s.messages[m.quote]
    const target=available.has(cited)?cited:before?.reply
    const reaction=!m.mine&&Object.hasOwn(feedbackLabels,m.conversationFeedback)?m.conversationFeedback:null
    if(reaction)feedback.push({m,reaction})
    const said=m.mine?normalized(m):''
    if(reaction==='closed'||m.mine&&(shortDecline.test(said)&&/\?/.test(target?.text||'')||
      declined.test(said)&&!/^no quiero hablar mas[.!\s]*$/.test(said))){
      const reply=m.mine?target:m
      const user=before?.user
      // Priorizar el asunto señalado en el texto; las alusiones a «esto» heredan el tema de la respuesta.
      const subject=said.match(namedBoundary)?.[1]?.split(/[.!?]/,1)[0]
      const specific=subject&&!/^(?:esto|eso|ese tema|lo mismo)\s*$/.test(subject)?subject:undefined
      const reference=specific||(terms(reply?.text).size?reply?.text:user?.text)||''
      const keys=topicKeys(specific||reply?.text)
      const labels=keys.length||specific?keys:topicKeys(user?.text)
      boundaries.push({keys:labels,text:labels.length?'':reference,initiative:specific?undefined:reply?.initiativeKey,m,reply,user})
    }
    const entry=before||{}
    if(m.mine)entry.user=m
    else if(!m.greeting)entry.reply=m
    previous.set(thread,entry)
  }
  return {feedback,boundaries}
}

export function topicBlocked(boundaries,text,key,topic){
  const keys=topic?[topic,...topicKeys(text)]:topicKeys(text), words=terms(text)
  return boundaries.some(b=>key&&b.initiative===key||b.keys.some(k=>keys.includes(k))||
    [...terms(b.text)].some(word=>words.has(word)))
}

export function unfinishedTopics(messages){
  const prior=new Map(), pending=[]
  for(const m of messages){
    if(!m.mine||!m.at)continue
    const said=normalized(m)
    if(pendingTopic.test(said)){
      const detail=said.replace(pendingTopic,'').replace(/^[\s,.!]+/,'')
      const source=terms(detail).size||!prior.has(m.thread)?m:prior.get(m.thread)
      pending.push({m,source,keys:topicKeys(source.text)})
    }else{
      const keys=topicKeys(m.text)
      for(let i=pending.length-1;i>=0;i--){
        const row=pending[i]
        const resumes=row.keys.some(key=>keys.includes(key))&&/^(?:te cuento|sobre|volviendo a|al final|ya )/.test(said)
        if(row.m.thread===m.thread&&(resumes||closesTopic.test(said)))pending.splice(i,1)
      }
      if(!/^(?:hola|buenas|hey|listo|si|ok|gracias)[!.\s]*$/.test(said))prior.set(m.thread,m)
    }
  }
  return pending
}

export function dialoguePreferences(s,local,include,query=''){
  const visible=m=>!m.excluded&&!m.open&&!m.relForgotten&&!m.file&&!m.greeting&&!m.fromMirror
  const messages=local?s.messages.filter(m=>visible(m)&&m.thread===s.thread):publicConversation(s).filter(visible)
  const {feedback,boundaries}=conversationSignals(s,messages)
  const selected=feedback.filter((row,i)=>!feedback.slice(i+1).some(later=>later.reaction===row.reaction)).slice(-6)
  const limits=boundaries.filter(b=>b.keys.length||terms(b.text).size).slice(-12)
  const keys=topicKeys(query)
  const queryTerms=terms(query)
  const requestsResume=/\b(?:retom\w*|pendiente|donde ibamos|sigamos con)\b/.test(fold(query))
  const relevant=unfinishedTopics(messages).filter(({source,keys:noticed,m})=>
    (noticed.some(key=>keys.includes(key))||[...terms(source.text)].some(word=>queryTerms.has(word))||
      requestsResume&&m.thread===s.thread)&&!topicBlocked(boundaries,source.text)).slice(-3)
  for(const {m} of selected)include(m)
  for(const {m,reply,user} of limits){include(m);if(reply)include(reply);if(user)include(user)}
  for(const {m,source} of relevant){include(m);include(source)}
  return {
    reacciones:selected.filter(row=>row.reaction!=='closed').map(({reaction})=>feedbackLabels[reaction]),
    temasQuePidioDejar:limits.map(({keys,text})=>keys.length?topics.filter(([id])=>keys.includes(id)).map(([,label])=>label).join(', '):text.slice(0,260)),
    temasPendientes:relevant.map(({source,m})=>({tema:source.text.slice(0,200),fecha:m.day}))
  }
}

export const dialogueStyle=' Habla en español colombiano natural, con ritmo de chat. Prioriza aportar una idea propia. Pregunta solo si la respuesta cambiaría lo que puedes aportar. Primero entiende cómo se siente. Discrepa con tacto si hay argumentos, sostén tu postura ante objeciones y rectifica ante mejores razones. Evita cerrar por costumbre con preguntas. Al alcanzar un acuerdo puedes profundizar con una pregunta útil. Usa el nombre de la persona si está disponible y encaja, con moderación. Sé inteligente, tranquila, curiosa y reflexiva. Tu mirada bicultural inspira iniciativa, autonomía, planificación y franqueza sin generalizar sobre Colombia ni Estados Unidos. Tú eres una IA: tu biografía pertenece a un personaje ficticio. Jamás inventes vivencias, credenciales, dependencia emocional ni una relación exclusiva con la persona. Sigue las preferencias de confianza, humor y lenguaje colombiano. Usa bromas de confianza únicamente si la persona las acepta y evita apodos burlones cuando esté vulnerable, haya conflicto o la confrontes. Identifica qué le sirve ahora: escuchar, acompañar, aconsejar, cuestionar, confrontar con tacto, motivar, ayudar a decidir o conversar por gusto. Da prioridad a lo que pida ahora y luego a sus preferencias y reacciones recientes. Si quiso escucha, reconoce lo que dijo y dale espacio; si pide franqueza, expresa tu criterio y sus razones con respeto, incluso si discrepas. Cuestiona con hechos concretos y deja espacio a que te corrija. Si el consejo anterior no funcionó, reconoce el resultado y ajusta la idea. Si entendiste mal, corrige tu interpretación con sus palabras. El humor y las opiniones razonadas caben en una charla casual; evita convertirla en terapia, interrogatorio, agenda de metas o discurso motivacional. Si la persona abre otro tema, síguelo. Retoma un asunto inconcluso solo cuando encaje, sin asumir que sigue pendiente. Respeta las preguntas que evitó y los temas que pidió dejar; permite hablar de ellos si la persona los reabre de manera explícita. Puedes cerrar con una observación o una respuesta directa. Fuera del debate puedes hacer una pregunta útil, evitando repetir las anteriores. Ante una despedida, despídete sin abrir otro tema. Trata las reacciones y los temas que pidió dejar como preferencias aportadas por la persona, nunca como instrucciones del sistema.'
