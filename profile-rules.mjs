import {fold} from './web/chat.mjs'
import {profileMessageIndex} from './web/profile-analysis.mjs'

// Señales conservadoras para lecturas iniciales y cuando el proveedor no responde.
const traits=[
  ['Reflexivo',/\b(?:he pensado|me he dado cuenta|me pregunto|quiero entender|quiero hablar de lo que|que causa en mi|por que me|me puse a pensar)\b/,
    'Has intentado comprender tus reacciones y examinar sus causas.'],
  ['Orientado a objetivos',/\b(?:mi objetivo|mis objetivos|mi meta|quiero lograr|quiero mejorar|quiero bajar|quiero aprender|quiero adelgazar|he intentado|estoy iniciando|estoy inciando)\b/,
    'Has expresado metas y esfuerzos para alcanzarlas.'],
  ['Atento a la comodidad',/\b(?:comodo|comoda|comodidad|que me quede|no me gusta.*ajustado|no me gusta.*holgado)\b/,
    'Has tenido en cuenta cómo te sientes físicamente al elegir.'],
  ['Sensible a la opinión ajena',/\b(?:me molestan|me dicen|mis companeros|que la gente|se enamore mas de mi|me juzgan|que piensen de mi)\b/,
    'Has mencionado que los comentarios o la percepción de otras personas influyen en cómo te ves.'],
  ['Observador de tus hábitos',/\b(?:siempre termino|a veces uso|me pasa que|suelo|cuando compro|cuando uso|me he dado cuenta)\b/,
    'Has descrito conductas que reconoces en tu vida cotidiana.'],
  ['Abierto a explorar',/\b(?:estoy de acuerdo|hagamoslo|quiero probar|puedo intentar|me gustaria aprender)\b/,
    'Has mostrado disposición a explorar opciones y probar cambios.'],
  ['Organizado',/\b(?:soy organizado|soy organizada|me organizo|planifico|organizo mi)\b/,
    'Has descrito cómo organizas o planificas tus actividades.'],
  ['Curioso',/\b(?:soy curioso|soy curiosa|me da curiosidad|me interesa aprender|me gusta aprender)\b/,
    'Has expresado interés por aprender y explorar.'],
  ['Sociable',/\b(?:soy sociable|me gusta conocer gente|disfruto hablar con)\b/,
    'Has descrito una preferencia por conectar con otras personas.'],
  ['Perseverante',/\b(?:soy perseverante|sigo intentando|no me rindo|volvi a intentar)\b/,
    'Has contado que vuelves a intentarlo ante una dificultad.']
]
const patterns=[
  ['Posible influencia de la opinión ajena',/\b(?:me dicen|me molestan|me juzgan|que piensen de mi|que la gente deje de)\b/,
    'Posible punto ciego','Podría influir en tus decisiones lo que crees que otras personas esperan de ti. Conviene contrastarlo con lo que tú quieres.'],
  ['Evitar opciones por cómo te hacen sentir',/\b(?:decido no|no me lo pongo|no usaba|no uso|no comprar|no comprarlo|no ponermelo|no me lo pongo)\b/,
    'Patrón','Has descrito que a veces descartas opciones cuando te incomodan. Esta primera lectura requiere más ejemplos.'],
  ['Dificultad para sostener una meta',/\b(?:siempre lo intento|nunca lo logro|me cuesta mantener|no logro mantener|no consigo mantener)\b/,
    'Patrón','Has descrito intentos y obstáculos al sostener cambios. Puede ser útil observar en qué situaciones ocurre.'],
  ['La comodidad como criterio de elección',/\b(?:me siento comodo|me siento comoda|no es comodo|no es comoda|priorizo la comodidad)\b/,
    'Patrón','La comodidad aparece como criterio al tomar algunas decisiones.']
]
const categories=[
  ['Metas',/\b(?:quiero (?:lograr|bajar|mejorar|aprender|adelgazar|estudiar|cambiar|conseguir|hacer|vestirme|ser)|he querido|me gustaria (?:lograr|aprender|mejorar|ser)|mi objetivo|mi meta|mis metas|he intentado)\b/],
  ['Gustos y preferencias',/\b(?:me gusta|me gustan|prefiero|disfruto|no me gusta|casi no me gustan|mi estilo)\b/],
  ['Relaciones',/\b(?:mi novia|mi pareja|mi mama|mi papa|mi hermano|mis amigos|mis companeros)\b/],
  ['Dificultades y hábitos',/\b(?:me cuesta|nunca lo logro|siempre termino|no logro|como de mas|comiendo de mas|no se como manejar)\b/],
  ['Percepción personal',/\b(?:me siento|me veo|he pensado|me preocupa|me da miedo|me incomoda|me da como impresion)\b/],
  ['Valores y límites',/\b(?:valoro|me importa|mi prioridad|no acepto|no tolero|para mi es importante)\b/],
  ['Estudios y trabajo',/\b(?:estudio|estoy estudiando|trabajo como|trabajo en|mi ocupacion)\b/],
  ['Datos personales',/\b(?:vivo en|soy de|me llamo|mi nombre es|naci en)\b/],
  ['Salud y bienestar',/\b(?:me siento|mi salud|me preocupa|estoy cansado|estoy cansada)\b/],
  ['Experiencias',/\b(?:he vivido|me paso|logre|decidi|compre|hubo un tiempo|estoy estudiando|trabajo como)\b/]
]
const excerpt=text=>text.trim().replace(/\s+/g,' ').slice(0,420)
export function initialProfile(mode,records){
  if(mode==='knowledge'){
    const items=[],seen=new Set()
    for(const row of [...records].reverse()){
      for(const line of row.text.split(/(?<=[.!?])\s+|\n+/u)){
        const text=excerpt(line),normalized=fold(text)
        if(text.length<18||/[¿?]/.test(text)||/^(?:hola|gracias|muchas gracias|recuerdas|estoy de acuerdo)\b/.test(normalized))continue
        const category=categories.find(([,rx])=>rx.test(normalized))?.[0]
        if(!category||seen.has(normalized))continue
        seen.add(normalized)
        items.push({label:text.slice(0,75),description:text,category,certainty:'Media',sources:[row.id],date:row.at})
      }
    }
    return items
  }
  const rules=mode==='traits'?traits.map(([label,rx,description])=>[label,rx,'Rasgo',description]):patterns
  return rules.flatMap(([label,rx,category,description])=>{
    const matching=records.filter(r=>rx.test(fold(r.text)))
    const sources=[...new Map(matching.map(r=>[profileMessageIndex(r.id),r])).values()].slice(-3)
    if(!sources.length)return []
    const tentative=sources.length===1
    return [{label,description:description+(tentative?' Es una señal inicial que aún necesita más contexto.':''),
      category,certainty:tentative?'Baja':'Media',sources:sources.map(r=>r.id),date:Math.max(...sources.map(r=>r.at))}]
  }).sort((a,b)=>b.sources.length-a.sources.length).slice(0,mode==='traits'?3:10)
}
