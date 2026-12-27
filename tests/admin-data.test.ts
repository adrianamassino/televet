import { test } from "node:test";
import assert from "node:assert/strict";
import { addBooking, emptyStat, parsePct } from "../src/lib/admin-data";
import { reviewEmail } from "../src/lib/review-mail";

const b = (o: object) => ({ practice_id: "p", practitioner_id: "v", owner_id: "o1", pet_id: "pet1", type: "home", status: "confirmed", payment_status: "captured", price_cents: 8000, commission_cents: 960, currency: "EUR", ...o });

test("only captured payments count as revenue; patients and clients are distinct", () => {
  const s = emptyStat(), seen = { pets: new Set<string>(), owners: new Set<string>() };
  addBooking(s, b({}), seen); addBooking(s, b({ type: "video", payment_status: "pending" }), seen); addBooking(s, b({ owner_id: "o2", pet_id: "pet2", status: "cancelled" }), seen);
  assert.equal(s.total, 3);
  assert.deepEqual(s.byType, { home: 2, video: 1 });
  assert.deepEqual(s.revenue.EUR, { gross: 8000, commission: 960, net: 7040 });
  assert.equal(seen.pets.size, 1); assert.equal(seen.owners.size, 1); // cancelled booking is not a patient
});

test("commission percentage: empty clears, bounds enforced", () => {
  assert.equal(parsePct(""), null); assert.equal(parsePct(null), null);
  assert.equal(parsePct("12.345"), 12.35); assert.equal(parsePct(0), 0);
  assert.throws(() => parsePct(101)); assert.throws(() => parsePct(-1)); assert.throws(() => parsePct("abc"));
});

test("review e-mail has five rating links with the booking token, in the owner's language", () => {
  const m = reviewEmail("it", "Luca", "IT", "tok-123");
  assert.match(m.subject, /appuntamento/i);
  for (const n of [1, 2, 3, 4, 5]) assert.ok(m.html.includes(`/it/it/avis/tok-123?r=${n}`));
  assert.ok(reviewEmail("xx", "", "FR", "t").html.includes("/en/fr/avis/t?r=5")); // unknown language falls back to English
});

import { brazilian } from "../src/lib/brazilian";
test("Brazilian Portuguese derivation", () => {
  assert.equal(brazilian("Marcar consulta"), "Agendar consulta");
  assert.equal(brazilian("O seu animal merece atenção. Veterinário ao domicílio."), "Seu animal merece atenção. Veterinário a domicílio.");
  assert.equal(brazilian("A enviar…"), "Enviando…");
  assert.equal(brazilian("Escreva-nos pelo contacto ou telemóvel"), "Escreva para nós pelo contato ou celular");
  assert.equal(brazilian("Os nossos serviços e a nossa equipa"), "Nossos serviços e nossa equipe");
  assert.equal(brazilian("A casa e a mulher"), "A casa e a mulher"); // no false positives on plain articles
  assert.deepEqual(brazilian({ a: ["os seus cães"] }), { a: ["seus cachorros"] });
  // 27/12/2026: the Brazilian pages said "vai sua casa", "a agendamento", "indica a endereço", "entre em contato o veterinário".
  for (const [pt, br] of [
    ["O veterinário vai a sua casa e o seu animal fica tranquilo.", "O veterinário vai até sua casa e seu animal fica tranquilo."],
    ["A marcação faz-se online em poucos cliques.", "O agendamento é feito online em poucos cliques."],
    ["faça a sua marcação", "faça seu agendamento"], ["uma nova marcação", "um novo agendamento"], ["todas as suas marcações", "todos seus agendamentos"],
    ["Marca um horário online, indica a morada e o motivo da consulta.", "Você agenda um horário online, indica o endereço e o motivo da consulta."],
    ["a morada da clínica e a marcação", "o endereço da clínica e o agendamento"], ["no ecrã de início de sessão", "na tela de login"],
    ["Para uma consulta já confirmada, contacte o veterinário.", "Para uma consulta já confirmada, entre em contato com o veterinário."],
    ["contacte de imediato uma clínica de urgência", "entre em contato de imediato com uma clínica de urgência"], ["Contacte-nos", "Fale com a gente"],
    ["Quando devo contactar a Televet?", "Quando devo entrar em contato com a Televet?"], ["Aceda à área para veterinários", "Acesse a área para veterinários"],
    ["Encontre uma clínica perto de si", "Encontre uma clínica perto de você"], ["Menos stress, sem viagens stressantes", "Menos estresse, sem viagens estressantes"],
    ["A guardar…", "Salvando…"], ["Guardar", "Salvar"], ["A aguardar confirmação", "Aguardando confirmação"], ["Total a pagar", "Total a pagar"],
    ["Sem contacto", "Por aproximação"], ["Esqueceu-se da palavra-passe?", "Esqueceu a senha?"], ["Criar a minha conta", "Criar minha conta"],
    ["Não é preciso descarregar nenhuma aplicação", "Não é preciso baixar nenhum aplicativo"], ["os preços variam consoante o país", "os preços variam conforme o país"],
    ["no conforto da sua casa", "no conforto da sua casa"], ["peça conselho ao seu veterinário", "peça conselho ao seu veterinário"],
    // the words before a noun follow it only inside its own group: "um novo" is the link, not the screen
    ["Peça um novo no ecrã de início de sessão.", "Peça um novo na tela de login."], ["não se desloca a essa morada", "não se desloca a esse endereço"],
    ["toda a marcação", "todo o agendamento"], ["Voltar à aplicação", "Voltar ao aplicativo"], ["Essa morada fica fora da zona", "Esse endereço fica fora da zona"],
    ["Inicie sessão para marcar", "Entre para agendar"], ["De momento não há horários.", "No momento não há horários."], ["As duas palavras-passe não coincidem.", "As duas senhas não coincidem."],
    ["Ainda não tem animais guardados.", "Ainda não tem animais salvos."], ["Terminar sessão", "Sair"], ["As minhas consultas", "Minhas consultas"],
    // "consigo" is "with you" in Portugal, "with oneself" in Brazil; "não consigo" (I cannot) is left alone
    ["O veterinário vai ter consigo: o seu animal fica no seu ambiente.", "O veterinário vai até você: seu animal fica no seu ambiente."],
    ["os seus clientes ainda não podem marcar consigo", "seus clientes ainda não podem agendar com você"], ["Os preços e a zona são consigo.", "Os preços e a zona são com você."], ["Não consigo entrar", "Não consigo entrar"],
    ["Entretanto, um veterinário por vídeo já pode aconselhá-lo e orientá-lo.", "Enquanto isso, um veterinário por vídeo já pode aconselhar e orientar você."],
  ] as const) assert.equal(brazilian(pt), br, pt);
});

import { validate } from "../scripts/import-legacy-practices";
test("legacy practice import validation", () => {
  const ok = { kind: "clinic" as const, name: "Lilas", owner_email: "a@b.fr", country: "fr", stripe_account_id: "acct_1AbC" };
  assert.deepEqual(validate(ok), []);
  assert.ok(validate({ ...ok, owner_email: "x" }).length);
  assert.ok(validate({ ...ok, country: "ZZ" }).length);
  assert.ok(validate({ ...ok, stripe_account_id: "sk_live_x" }).length); // never accept a secret key by mistake
  assert.ok(validate({ ...ok, services: [{ type: "home", duration_min: 1, price_cents: 100 }] }).length);
});

test("Brazil: the Portugal forms seen on the Brazilian home once it was online (27/12)", () => {
  const br = (x: string) => brazilian(x);
  assert.equal(br("Porquê escolher a Televet"), "Por que escolher a Televet");
  assert.equal(br("Explicamos o porquê."), "Explicamos o porquê.", "the noun stays");
  assert.equal(br("um serviço fiável, fácil de usar"), "um serviço confiável, fácil de usar");
  assert.equal(br("respondem por vídeo e dizem-lhe se precisa de atendimento urgente"), "respondem por vídeo e dizem se precisa de atendimento urgente");
  assert.equal(br("examina o animal em sua casa e entrega-lhe um relatório escrito."), "examina o animal em sua casa e entrega a você um relatório escrito.");
  assert.equal(br("A inscrição faz-se em poucos passos"), "A inscrição é feita em poucos passos");
  assert.equal(br("O pagamento faz-se online por cartão"), "O pagamento é feito online por cartão");
  assert.equal(br("A marcação faz-se online."), "O agendamento é feito online.", "the participle follows the Brazilian word's gender");
  assert.equal(br("Escolhe o formato que melhor se adapta ao seu animal, marca online em poucos cliques e recebe um relatório escrito após a consulta."),
    "Você escolhe o formato que melhor se adapta ao seu animal, agenda online em poucos cliques e recebe um relatório escrito após a consulta.");
  assert.equal(br("Marca um horário online, indica a morada e o motivo da consulta."), "Você agenda um horário online, indica o endereço e o motivo da consulta.");
  assert.equal(br("a marca do alimento"), "a marca do alimento", "a brand is still a brand");
});
