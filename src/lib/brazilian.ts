/**
 * Derives Brazilian Portuguese (vocabulary, spelling, pronoun use) from the European Portuguese copy. Applied to every
 * string, deeply. The Portuguese texts are written once, for Portugal; Brazil reads them through this.
 *
 * Order matters: whole phrases first, then nouns whose gender changes (the words before them must follow:
 * "a sua marcação" → "seu agendamento", not "sua agendamento"), then single words, then possessives.
 */
type Rule = [RegExp, string | ((...m: string[]) => string)];
const B = "(?<![\\p{L}])", E = "(?![\\p{L}])";
const up = (s: string) => s[0].toUpperCase() + s.slice(1);
const word = (from: string, to: string): Rule => [new RegExp(B + from + E, "gu"), to];
const cap = (from: string, to: string): Rule[] => [word(from, to), word(up(from), up(to))];

// feminine → masculine forms of the small words that agree with a noun
const F2M: Record<string, string> = {
  a: "o", as: "os", uma: "um", umas: "uns", da: "do", das: "dos", na: "no", nas: "nos", "à": "ao", "às": "aos", pela: "pelo", pelas: "pelos",
  esta: "este", estas: "estes", essa: "esse", essas: "esses", nesta: "neste", nessa: "nesse", desta: "deste", dessa: "desse",
  sua: "seu", suas: "seus", nossa: "nosso", nossas: "nossos", minha: "meu", minhas: "meus", nova: "novo", novas: "novos",
  "próxima": "próximo", "próximas": "próximos", primeira: "primeiro", "última": "último", outra: "outro", outras: "outros", mesma: "mesmo",
  toda: "todo", todas: "todos", nenhuma: "nenhum", alguma: "algum",
};
const M2F: Record<string, string> = Object.fromEntries(Object.entries(F2M).map(([f, m]) => [m, f]));
// the words a noun phrase starts with: what stands before them belongs to something else ("peça um novo | no ecrã")
const STARTS = new Set(["a", "as", "uma", "umas", "da", "das", "na", "nas", "à", "às", "pela", "pelas", "esta", "estas", "essa", "essas", "nesta", "nessa", "desta", "dessa", "nenhuma", "alguma"].flatMap((f) => [f, F2M[f]]));
const WHOLE = new Set(["toda", "todas", "todo", "todos"]); // "toda a marcação": the one word that agrees from before the article

/** Swaps a noun for one of the other gender and makes the words just before it agree ("na sua morada" → "no seu endereço"). */
const regender = (from: string, to: string, map: Record<string, string>): Rule => [
  new RegExp(`((?:[\\p{L}]+ ){0,3})${B}([${from[0].toUpperCase()}${from[0]}])${from.slice(1)}${E}`, "gu"),
  (_m, before: string, first: string) => {
    const words = before.split(" ").filter(Boolean);
    const flip = (i: number) => { const to2 = map[words[i].toLowerCase()]; if (to2) words[i] = words[i][0] === words[i][0].toUpperCase() ? up(to2) : to2; return !!to2; };
    for (let i = words.length - 1; i >= 0; i--) {
      const w = words[i].toLowerCase();
      if (!flip(i)) break; // only the unbroken run of agreeing words right before the noun
      if (STARTS.has(w)) { if (i > 0 && WHOLE.has(words[i - 1].toLowerCase())) flip(i - 1); break; }
    }
    return (words.length ? words.join(" ") + " " : "") + (first === first.toUpperCase() ? up(to) : to);
  },
];

const R: Rule[] = [
  // ── whole phrases ────────────────────────────────────────────────────────────────────────────────────────────────
  // "vai a sua casa" must not lose its preposition when the article of the possessive is dropped further down
  [new RegExp(`${B}([Vv]ai|[Vv]ão|[Vv]em|[Vv]êm|[Ii]r|[Vv]ir|[Ii]rá|[Vv]irá|[Vv]á|[Vv]enha|[Dd]esloca-se|[Dd]eslocam-se) a sua casa${E}`, "gu"), "$1 até sua casa"],
  [/vai ter consigo(?![\p{L}])/gu, "vai até você"], [/(?<![Nn]ão )(?<![Ee]u )(?<![\p{L}])consigo(?![\p{L}])/gu, "com você"], // never "não consigo" (I cannot)
  [/estão a juntar-se/g, "estão se juntando"], [/aconselhá-lo e orientá-lo/g, "aconselhar e orientar você"], [/diz-lhe se/g, "diz se"], [/Entretanto,/g, "Enquanto isso,"],
  // seen on the Brazilian home on 27/12, once online: forms a Brazilian reader does not use
  [/dizem-lhe se/g, "dizem se"], [/entrega-lhe/g, "entrega a você"], [/Porquê (?=\p{Ll})/gu, "Por que "],
  [/Escolhe o formato/g, "Você escolhe o formato"], [/Marca um horário/g, "Você agenda um horário"], [/marca um horário/g, "agenda um horário"], [/marca online/g, "agenda online"],
  [/perto de si(?![\p{L}])/gu, "perto de você"], [/junto de si(?![\p{L}])/gu, "perto de você"], [/para si(?![\p{L}])/gu, "para você"],
  // "aceder a" takes no preposition in Brazil: "Aceda à área" → "Acesse a área"
  [/Aceda à(?![\p{L}])/gu, "Acesse a"], [/aceda à(?![\p{L}])/gu, "acesse a"], [/Aceda ao(?![\p{L}])/gu, "Acesse o"], [/aceda ao(?![\p{L}])/gu, "acesse o"], [/aceder à(?![\p{L}])/gu, "acessar a"], [/aceder ao(?![\p{L}])/gu, "acessar o"],
  [/ligação à internet/g, "conexão com a internet"], [/encaminhá-lo(?![\p{L}])/gu, "encaminhar você"], [/de momento(?![\p{L}])/gu, "no momento"], [/De momento(?![\p{L}])/gu, "No momento"],
  [/Inicie sessão/g, "Entre"], [/inicie sessão/g, "entre"], [/está a ser(?![\p{L}])/gu, "está sendo"], [/estão a ser(?![\p{L}])/gu, "estão sendo"],
  [/metro, autocarro/g, "metrô, ônibus"], [/entre si e(?![\p{L}])/gu, "entre você e"], [/Em França/g, "Na França"], [/em França/g, "na França"], [/aplicam-se a França/g, "aplicam-se à França"], [/Sobre si(?![\p{L}])/gu, "Sobre você"], [/sobre si(?![\p{L}])/gu, "sobre você"], [/[Cc]ódigos postais/g, "CEPs"],
  [/Número de cédula profissional/g, "Número do CRMV"],
  [/Esqueceu-se da palavra-passe\?/g, "Esqueceu a senha?"], [/início de sessão/g, "login"], [/Início de sessão/g, "Login"],
  [/Sem contacto/g, "Por aproximação"], [/Tem a certeza/g, "Tem certeza"], [/tem a certeza/g, "tem certeza"],
  [/iniciar sessão/gi, (m: string) => (m[0] === "I" ? "Entrar" : "entrar")], [/terminar sessão/gi, (m: string) => (m[0] === "T" ? "Sair" : "sair")],
  [/animal de companhia/g, "animal de estimação"], [/animais de companhia/g, "animais de estimação"], [/Animal de companhia/g, "Animal de estimação"], [/Animais de companhia/g, "Animais de estimação"],
  [/ao domicílio/g, "a domicílio"], [/Ao domicílio/g, "A domicílio"], [/código postal/gi, "CEP"],
  // enclitic pronouns (before the single words: "Contacte-nos" is not "contacte" + something)
  [/liga-o a/g, "conecta você a"], [/Liga-o a/g, "Conecta você a"], [/Escreva-nos/g, "Escreva para nós"], [/escreva-nos/g, "escreva para nós"],
  [/Contacte-nos/g, "Fale com a gente"], [/contacte-nos/g, "fale com a gente"], [/Conte-nos/g, "Conte para nós"], [/Diga-nos/g, "Conte para nós"],
  [/Registe-se/g, "Cadastre-se"], [/registe-se/g, "cadastre-se"], [/atende-o(?![\p{L}])/gu, "atende você"], [/ajuda-o(?![\p{L}])/gu, "ajuda você"], [/orienta-o(?![\p{L}])/gu, "orienta você"],
  [/receba-o em casa/g, "receba o veterinário em casa"],
  // "contacte o veterinário" → "entre em contato com o veterinário" ("contacte de imediato uma clínica": the adverb stays in between)
  [new RegExp(`${B}([Cc])ontacte (de imediato|imediatamente|já) (?=[\\p{L}])`, "gu"), (_m: string, c: string, adv: string) => `${c === "C" ? "Entre" : "entre"} em contato ${adv} com `],
  [new RegExp(`${B}([Cc])ontacte (?=[\\p{L}])`, "gu"), (_m: string, c: string) => (c === "C" ? "Entre" : "entre") + " em contato com "],
  [new RegExp(`${B}([Cc])ontactar (?=[\\p{L}])`, "gu"), (_m: string, c: string) => (c === "C" ? "Entrar" : "entrar") + " em contato com "],
  // progressive: "A enviar…" → "Enviando…"
  ...(Object.entries({ enviar: "enviando", carregar: "carregando", procurar: "procurando", guardar: "salvando", processar: "processando", verificar: "verificando", pesquisar: "pesquisando", aguardar: "aguardando", ler: "lendo" })
    .flatMap(([v, g]) => [word(`A ${v}`, up(g)), word(`a ${v}`, g)])),

  // ── nouns whose gender changes: the words before them follow ─────────────────────────────────────────────────────
  regender("marcação", "agendamento", F2M), regender("marcações", "agendamentos", F2M),
  regender("morada", "endereço", F2M), regender("moradas", "endereços", F2M),
  regender("ecografia", "ultrassom", F2M),
  regender("ecrã", "tela", M2F), regender("ecrãs", "telas", M2F),
  regender("internamento", "internação", M2F), regender("alojamento", "hospedagem", M2F), regender("apagamento", "eliminação", M2F),
  regender("deslocação", "deslocamento", F2M), regender("deslocações", "deslocamentos", F2M), regender("aplicação", "aplicativo", F2M), regender("aplicações", "aplicativos", F2M),
  // "faz-se" after the gender changes, so the participle agrees with the word Brazil reads: «A marcação faz-se» → «O agendamento é feito»
  [new RegExp(`${B}([Aa]) (\\p{L}+) faz-se${E}`, "gu"), "$1 $2 é feita"], [new RegExp(`${B}([Oo]) (\\p{L}+) faz-se${E}`, "gu"), "$1 $2 é feito"], [/faz-se/g, "se faz"],

  // ── single words ─────────────────────────────────────────────────────────────────────────────────────────────────
  ...cap("telemóvel", "celular"), ...cap("telemóveis", "celulares"),
  ...cap("marcar", "agendar"), ...cap("marcado", "agendado"), ...cap("marcada", "agendada"), ...cap("marcados", "agendados"), ...cap("marcadas", "agendadas"), ...cap("marque", "agende"), ...cap("marcou", "agendou"),
  ...cap("contacto", "contato"), ...cap("contactos", "contatos"), ...cap("contacte", "entre em contato"), ...cap("contactar", "entrar em contato"),
  ...cap("equipa", "equipe"), ...cap("partilhar", "compartilhar"), ...cap("partilhe", "compartilhe"), ...cap("partilha", "compartilha"),
  ...cap("ficheiro", "arquivo"), ...cap("ficheiros", "arquivos"), ...cap("utilizador", "usuário"), ...cap("utilizadores", "usuários"),
  ...cap("palavra-passe", "senha"), ...cap("registo", "cadastro"), ...cap("registar", "cadastrar"), ...cap("subscrição", "assinatura"),
  ...cap("descarregar", "baixar"), ...cap("transferir", "baixar"), ...cap("aceda", "acesse"), ...cap("aceder", "acessar"),
  ...cap("cão", "cachorro"), ...cap("cães", "cachorros"), ...cap("brevemente", "em breve"), ...cap("facto", "fato"), ...cap("objectivo", "objetivo"),
  ...cap("stress", "estresse"), ...cap("stressante", "estressante"), ...cap("stressantes", "estressantes"), ...cap("stressado", "estressado"),
  ...cap("imagiologia", "diagnóstico por imagem"), ...cap("câmara", "câmera"), ...cap("connosco", "conosco"), ...cap("guardar", "salvar"), ...cap("planear", "planejar"), ...cap("controlo", "controle"),
  ...cap("consoante", "conforme"), ...cap("libertado", "liberado"), ...cap("libertada", "liberada"), ...cap("aceites", "aceitos"), ...cap("enviámos", "enviamos"),
  ...cap("guarde", "salve"), ...cap("marcam", "agendam"), ...cap("encriptada", "criptografada"), ...cap("encriptadas", "criptografadas"), ...cap("encriptado", "criptografado"), ...cap("encriptados", "criptografados"),
  ...cap("partilhado", "compartilhado"), ...cap("partilhada", "compartilhada"), ...cap("levantada", "retirada"), ...cap("levantado", "retirado"), ...cap("definições", "configurações"), ...cap("autocarro", "ônibus"), ...cap("sénior", "sênior"), ...cap("guardado", "salvo"), ...cap("guardada", "salva"), ...cap("guardados", "salvos"), ...cap("guardadas", "salvas"), ...cap("registados", "registrados"), ...cap("registadas", "registradas"), ...cap("palavras-passe", "senhas"), ...cap("registado", "registrado"), ...cap("registada", "registrada"),
  ...cap("eletrónico", "eletrônico"), ...cap("eletrónica", "eletrônica"), ...cap("eletrónicos", "eletrônicos"), ...cap("cómodo", "cômodo"), ...cap("fiável", "confiável"), ...cap("fiáveis", "confiáveis"), ...cap("vómitos", "vômitos"),

  // ── possessives without article ("o seu animal" → "seu animal") ──────────────────────────────────────────────────
  [/(?<![\p{L}])([Oo]) seu(?![\p{L}])/gu, (_m: string, o: string) => (o === "O" ? "Seu" : "seu")],
  [/(?<![\p{L}])([Aa]) sua(?![\p{L}])/gu, (_m: string, o: string) => (o === "A" ? "Sua" : "sua")],
  [/(?<![\p{L}])([Oo])s seus(?![\p{L}])/gu, (_m: string, o: string) => (o === "O" ? "Seus" : "seus")],
  [/(?<![\p{L}])([Aa])s suas(?![\p{L}])/gu, (_m: string, o: string) => (o === "A" ? "Suas" : "suas")],
  [/(?<![\p{L}])([Oo])s nossos(?![\p{L}])/gu, (_m: string, o: string) => (o === "O" ? "Nossos" : "nossos")],
  [/(?<![\p{L}])([Aa])s nossas(?![\p{L}])/gu, (_m: string, o: string) => (o === "A" ? "Nossas" : "nossas")],
  [/(?<![\p{L}])([Oo]) nosso(?![\p{L}])/gu, (_m: string, o: string) => (o === "O" ? "Nosso" : "nosso")],
  [/(?<![\p{L}])([Aa]) nossa(?![\p{L}])/gu, (_m: string, o: string) => (o === "A" ? "Nossa" : "nossa")],
  [/(?<![\p{L}])([Oo]) meu(?![\p{L}])/gu, (_m: string, o: string) => (o === "O" ? "Meu" : "meu")],
  [/(?<![\p{L}])([Aa]) minha(?![\p{L}])/gu, (_m: string, o: string) => (o === "A" ? "Minha" : "minha")],
  [/(?<![\p{L}])([Oo])s meus(?![\p{L}])/gu, (_m: string, o: string) => (o === "O" ? "Meus" : "meus")],
  [/(?<![\p{L}])([Aa])s minhas(?![\p{L}])/gu, (_m: string, o: string) => (o === "A" ? "Minhas" : "minhas")],
];

export function brazilian<T>(v: T): T {
  if (typeof v === "string") return R.reduce((s, [re, to]) => s.replace(re, to as string), v as string) as unknown as T;
  if (Array.isArray(v)) return v.map(brazilian) as unknown as T;
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, brazilian(x)])) as unknown as T;
  return v;
}
