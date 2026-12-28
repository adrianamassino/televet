import { brazilian } from "./brazilian";
import { voseo } from "./voseo";

/** Descriptions follow the image, including when a photo is used on several pages. */
type Scene = "hero" | "family" | "kitten" | "online" | "exam" | "dachshund" | "tabby" | "whiteCat";
export const PHOTO_ALT: Record<string, Record<Scene, string>> = {
  fr: {
    hero: "Un golden retriever et un chat gris côte à côte",
    family: "Un vétérinaire examine le chiot tenu par une enfant",
    kitten: "Un chaton blanc pendant son examen vétérinaire",
    online: "Une femme et son chat en vidéo avec un vétérinaire",
    exam: "Un vétérinaire portant des lunettes grossissantes examine un chien",
    dachshund: "Un teckel sur la table d’examen",
    tabby: "Une femme caresse un chat tigré près de la fenêtre",
    whiteCat: "Une jeune fille tient un chat blanc dans ses bras",
  },
  it: {
    hero: "Un golden retriever accanto a un gatto grigio",
    family: "Un veterinario visita il cucciolo in braccio a una bambina",
    kitten: "Un gattino bianco durante la visita veterinaria",
    online: "Una donna con il suo gatto in videochiamata con un veterinario",
    exam: "Un veterinario con lenti di ingrandimento visita un cane",
    dachshund: "Un bassotto sul lettino da visita",
    tabby: "Una donna accarezza un gatto tigrato vicino alla finestra",
    whiteCat: "Una ragazza tiene in braccio un gatto bianco",
  },
  en: {
    hero: "A golden retriever beside a grey cat",
    family: "A vet examines a puppy held by a child",
    kitten: "A white kitten during a veterinary exam",
    online: "A woman and her cat on a video call with a vet",
    exam: "A vet examines a dog using magnifying glasses",
    dachshund: "A dachshund on the examination table",
    tabby: "A woman strokes a tabby cat by a window",
    whiteCat: "A girl holding a white cat",
  },
  es: {
    hero: "Un golden retriever junto a un gato gris",
    family: "Un veterinario examina al cachorro en brazos de una niña",
    kitten: "Un gatito blanco durante una revisión veterinaria",
    online: "Una mujer y su gato en una videollamada con un veterinario",
    exam: "Un veterinario con gafas de aumento examina a un perro",
    dachshund: "Un perro salchicha en la mesa de exploración",
    tabby: "Una mujer acaricia a un gato atigrado junto a la ventana",
    whiteCat: "Una joven con un gato blanco en brazos",
  },
  de: {
    hero: "Ein Golden Retriever neben einer grauen Katze",
    family: "Ein Tierarzt untersucht einen Welpen auf dem Arm eines Kindes",
    kitten: "Ein weißes Kätzchen bei der Untersuchung",
    online: "Eine Frau und ihre Katze beim Videoanruf mit einem Tierarzt",
    exam: "Ein Tierarzt mit Lupenbrille untersucht einen Hund",
    dachshund: "Ein Dackel auf dem Untersuchungstisch",
    tabby: "Eine Frau streichelt eine getigerte Katze am Fenster",
    whiteCat: "Ein Mädchen hält eine weiße Katze im Arm",
  },
  nl: {
    hero: "Een golden retriever naast een grijze kat",
    family: "Een dierenarts onderzoekt een puppy in de armen van een kind",
    kitten: "Een wit katje tijdens het onderzoek",
    online: "Een vrouw en haar kat videobellen met een dierenarts",
    exam: "Een dierenarts met een loepbril onderzoekt een hond",
    dachshund: "Een teckel op de onderzoekstafel",
    tabby: "Een vrouw aait een gestreepte kat bij het raam",
    whiteCat: "Een meisje met een witte kat in haar armen",
  },
  pl: {
    hero: "Golden retriever obok szarego kota",
    family: "Weterynarz bada szczeniaka na rękach dziecka",
    kitten: "Biały kotek podczas badania weterynaryjnego",
    online: "Kobieta z kotem podczas wideorozmowy z weterynarzem",
    exam: "Weterynarz w okularach powiększających bada psa",
    dachshund: "Jamnik na stole do badań",
    tabby: "Kobieta głaszcze pręgowanego kota przy oknie",
    whiteCat: "Dziewczyna trzyma białego kota na rękach",
  },
  pt: {
    hero: "Um golden retriever ao lado de um gato cinzento",
    family: "Um veterinário examina o cachorro ao colo de uma criança",
    kitten: "Um gatinho branco durante o exame veterinário",
    online: "Uma mulher e o seu gato numa videochamada com um veterinário",
    exam: "Um veterinário com óculos de ampliação examina um cão",
    dachshund: "Um dachshund na mesa de exame",
    tabby: "Uma mulher acaricia um gato malhado junto à janela",
    whiteCat: "Uma jovem com um gato branco ao colo",
  },
};
PHOTO_ALT["pt-BR"] = brazilian(PHOTO_ALT.pt);
PHOTO_ALT["es-AR"] = voseo(PHOTO_ALT.es);
