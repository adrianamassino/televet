/** Derives Argentine Spanish (voseo, local vocabulary) from the neutral Spanish copy. Applied to every string, deeply. */
const R: [RegExp, string][] = [
  [/\bEres\b/g, "Sos"], [/\beres\b/g, "sos"], [/\btienes\b/g, "tenés"], [/\bpuedes\b/g, "podés"], [/\bnecesitas\b/g, "necesitás"], [/\bquieres\b/g, "querés"], [/\bestés\b/g, "estés"],
  [/\bBusca\b/g, "Buscá"], [/\bIndica\b/g, "Indicá"], [/\bElige\b/g, "Elegí"], [/\bMira\b/g, "Mirá"], [/\bReserva\b/g, "Reservá"], [/\bHabla\b/g, "Hablá"],
  [/\bRecibe\b/g, "Recibí"], [/\bCrea\b/g, "Creá"], [/\bCompleta\b/g, "Completá"], [/\bPrueba\b/g, "Probá"], [/\bEncuentra\b/g, "Encontrá"], [/\bConsulta su perfil\b/g, "Consultá su perfil"], [/\bgestiona\b/g, "gestioná"], [/\bConsulta\b(?= (?:su|el|la|los|las)\b)/g, "Consultá"],
  [/\bEscríbenos\b/g, "Escribinos"], [/\bPrefieres\b/g, "Preferís"], [/\bacude de inmediato/g, "acudí de inmediato"], [/\bcontacta\b/g, "contactá"], [/\bresponde\b/g, "responde"],
  [/\bpara ti\b/g, "para vos"], [/\bcerca de ti\b/g, "cerca tuyo"], [/\bSea cual sea tu\b/g, "Sea cual sea tu"],
  [/\bcoche\b/g, "auto"], [/\bpienso\b/g, "alimento balanceado"], [/sofá/g, "sillón"], [/\bColegio Nacional de Veterinarios\b/g, "Colegio Nacional de Veterinarios"],
  [/\bcolegiados\b/g, "matriculados"], [/\btitulados\b/g, "matriculados"], [/\btitulado\b/g, "matriculado"], [/\bdueños\b/g, "dueños"], [/\bdesplazarte\b/g, "moverte"], [/\bdesplazamientos\b/g, "traslados"], [/\bdesplazamiento\b/g, "traslado"],
  [/\bcorreo\b/g, "mail"], [/\bBienvenido\b/g, "Bienvenido"], [/\bHora\b/g, "Horario"], [/\buna hora\b/g, "un horario"], [/\bpostal\b/g, "postal"], [/\bcita\b/g, "turno"], [/\bCita\b/g, "Turno"], [/\bcitas\b/g, "turnos"], [/\bReservar cita\b/g, "Reservar turno"],
  [/\by reserva\b/g, "y reservá"], [/\bindicas\b/g, "indicás"], [/\bRecibes\b/g, "Recibís"], [/\bcompleta tu\b/g, "completá tu"], [/\bconsulta su perfil\b/g, "consultá su perfil"], [/\bReservas un\b/g, "Reservás un"], [/\bdeseas\b/g, "querés"],
];
// Second pass (28/12/2026, Adriana: "the Argentine site is not in rioplatense Spanish"): a wider table.
// Imperatives are only changed when a word that follows a command comes next ("Elige tu…", "Escribe a…"), so that nouns
// spelled the same way ("la reserva", "una consulta", "tu cuenta") are left alone.
const AFTER = "(?=,? (?:tu|tus|un|una|unos|unas|el|la|los|las|lo|a|al|aquí|ahora|con|de|del|en|por|para|sesión|otro|otra|su|sus|si|y|cuando|qué|cómo|más|que|directamente|primero|antes|también|online|gratis|hoy)\\b)";
const IMP: [string, string][] = [
  ["Elige", "Elegí"], ["Reserva", "Reservá"], ["Busca", "Buscá"], ["Indica", "Indicá"], ["Añade", "Agregá"], ["Sube", "Subí"], ["Describe", "Describí"], ["Escribe", "Escribí"],
  ["Entra", "Entrá"], ["Accede", "Accedé"], ["Inicia", "Iniciá"], ["Selecciona", "Seleccioná"], ["Introduce", "Ingresá"], ["Confirma", "Confirmá"], ["Cancela", "Cancelá"], ["Paga", "Pagá"],
  ["Descarga", "Descargá"], ["Abre", "Abrí"], ["Vuelve", "Volvé"], ["Prueba", "Probá"], ["Mira", "Mirá"], ["Pide", "Pedí"], ["Llama", "Llamá"], ["Contacta", "Contactá"], ["Completa", "Completá"],
  ["Crea", "Creá"], ["Guarda", "Guardá"], ["Envía", "Enviá"], ["Cambia", "Cambiá"], ["Comparte", "Compartí"], ["Activa", "Activá"], ["Conecta", "Conectá"], ["Revisa", "Revisá"], ["Comprueba", "Comprobá"],
  ["Haz", "Hacé"], ["Ten", "Tené"], ["Pon", "Poné"], ["Usa", "Usá"], ["Lee", "Leé"], ["Recibe", "Recibí"], ["Encuentra", "Encontrá"], ["Habla", "Hablá"], ["Consulta", "Consultá"], ["Sigue", "Seguí"],
  ["Espera", "Esperá"], ["Evita", "Evitá"], ["Lleva", "Llevá"], ["Observa", "Observá"], ["Mantén", "Mantené"], ["Anota", "Anotá"], ["Pregunta", "Preguntá"], ["Acude", "Acudí"], ["Vigila", "Vigilá"], ["Ofrece", "Ofrecé"],
];
const IMP_RULES: [RegExp, string][] = IMP.flatMap(([tu, vos]) => [
  [new RegExp(`\\b${tu}${AFTER}`, "g"), vos] as [RegExp, string],
  [new RegExp(`(?<=[,;:] |\\by |\\bo |¡|¿)${tu.toLowerCase()}${AFTER}`, "g"), vos.toLowerCase()] as [RegExp, string],
]);
// Present tense with "tú" → "vos" (only verb forms that are not also common nouns), clitic commands, and a few everyday words.
const MORE: [RegExp, string][] = ([
  ["eliges", "elegís"], ["sabes", "sabés"], ["debes", "debés"], ["recibes", "recibís"], ["pagas", "pagás"], ["buscas", "buscás"], ["encuentras", "encontrás"], ["haces", "hacés"], ["vives", "vivís"],
  ["prefieres", "preferís"], ["vuelves", "volvés"], ["decides", "decidís"], ["llegas", "llegás"], ["entras", "entrás"], ["hablas", "hablás"], ["describes", "describís"], ["añades", "agregás"],
  ["subes", "subís"], ["confirmas", "confirmás"], ["cancelas", "cancelás"], ["sigues", "seguís"], ["pides", "pedís"], ["cambias", "cambiás"], ["accedes", "accedés"], ["conoces", "conocés"],
  ["escribes", "escribís"], ["envías", "enviás"], ["usas", "usás"], ["abres", "abrís"], ["inicias", "iniciás"], ["llevas", "llevás"], ["vienes", "venís"],
  ["sientes", "sentís"], ["piensas", "pensás"], ["crees", "creés"], ["eliges", "elegís"], 
  ["contigo", "con vos"], ["escríbenos", "escribinos"], ["Escríbenos", "Escribinos"], ["cuéntanos", "contanos"], ["Cuéntanos", "Contanos"], ["llámanos", "llamanos"], ["Llámanos", "Llamanos"],
  ["contáctanos", "contactanos"], ["Contáctanos", "Contactanos"], ["regístrate", "registrate"], ["Regístrate", "Registrate"], ["conéctate", "conectate"], ["Conéctate", "Conectate"],
  ["identifícate", "identificate"], ["Identifícate", "Identificate"], ["únete", "unite"], ["Únete", "Unite"], ["ponte", "ponete"], ["Ponte", "Ponete"], ["asegúrate", "asegurate"], ["Asegúrate", "Asegurate"],
  ["móvil", "celular"], ["móviles", "celulares"], ["ordenador", "computadora"], ["aparcamiento", "estacionamiento"], 
] as [string, string][]).filter(([a, b]) => a !== b).map(([a, b]) => [new RegExp(`(?<![\\p{L}])${a}(?![\\p{L}])`, "gu"), b] as [RegExp, string]);
// Same verbs at the start of a sentence ("Puedes…" → "Podés…"), and the gender of "turno" where the neutral text says "cita".
const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);
const CAPS: [RegExp, string][] = ([["tienes", "tenés"], ["puedes", "podés"], ["quieres", "querés"], ["necesitas", "necesitás"], ["eliges", "elegís"], ["recibes", "recibís"], ["pagas", "pagás"], ["sabes", "sabés"], ["debes", "debés"], ["prefieres", "preferís"], ["hablas", "hablás"], ["describes", "describís"], ["indicas", "indicás"], ["encuentras", "encontrás"], ["decides", "decidís"]] as [string, string][])
  .map(([a, b]) => [new RegExp(`(?<![\\p{L}])${cap(a)}(?![\\p{L}])`, "gu"), cap(b)] as [RegExp, string]);
const TURNO: [RegExp, string][] = [
  [/\b([Uu])na turno\b/g, "$1n turno"], [/\b([Ee])sta turno\b/g, "$1ste turno"], [/\bLa turno\b/g, "El turno"], [/\bla turno\b/g, "el turno"], [/\b([Oo])tra turno\b/g, "$1tro turno"],
  [/\b([Nn])ueva turno\b/g, "$1uevo turno"], [/\b([Pp])róxima turno\b/g, "$1róximo turno"], [/\b([Pp])rimera turno\b/g, "$1rimer turno"], [/\b([Ll])as turnos\b/g, "$1os turnos"],
  [/\b([Uu])nas turnos\b/g, "$1nos turnos"], [/\b([Tt])urno confirmada\b/g, "$1urno confirmado"], [/\b([Tt])urno cancelada\b/g, "$1urno cancelado"], [/\b([Tt])urnos confirmadas\b/g, "$1urnos confirmados"],
  [/\b([Tt])urno reservada\b/g, "$1urno reservado"], [/\bvídeo/g, "video"], [/\bVídeo/g, "Video"], [/(?<![\p{L}])aquí(?![\p{L}])/gu, "acá"], [/(?<![\p{L}])Aquí(?![\p{L}])/gu, "Acá"],
];
const ALL: [RegExp, string][] = [...R, ...IMP_RULES, ...MORE, ...CAPS, ...TURNO];

export function voseo<T>(v: T): T {
  if (typeof v === "string") return ALL.reduce((s, [re, to]) => s.replace(re, to), v as string) as unknown as T;
  if (Array.isArray(v)) return v.map(voseo) as unknown as T;
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, voseo(x)])) as unknown as T;
  return v;
}
