import { CareSymbol, HeartLine, HeroPair, PetMark, PetTrail } from "@/components/CareArt";
import { ArrowRight, CircleCheck, Hospital, House, Video } from "lucide-react";
import { CONSULT_CATEGORIES, consultName, consultCategoryName } from "@/lib/consult-catalog";
import { pick } from "@/lib/pick";
import { pageName } from "@/lib/species";
import { welcome } from "@/lib/welcome-copy";
import type { HL } from "./home-light-copy";
import { CareTopic } from "./CareTopic";

const pets = ["dog", "cat", "rabbit", "bird", "reptile", "equine"] as const;
const services = [
  ["consultation", ["general_consult", "annual_checkup", "followup"]],
  ["prevention", ["vaccination", "deworming", "microchip"]],
  ["nutrition", ["nutrition", "weight", "food_allergy"]],
  ["comportement", ["behaviour", "separation_anxiety", "puppy_education"]],
] as const;
const specialties = [
  ["dermatologie", ["dermatology", "allergy", "lump_check"]],
  ["orthopedie", ["orthopaedics", "lameness", "physiotherapy"]],
  ["digestif", ["digestive", "food_allergy"]],
  ["cardiologie", ["cardiology", "echocardiography", "ecg"]],
  ["dentaire", ["dental_check", "dental_scaling", "tooth_extraction"]],
  ["autres", ["eyes", "ears", "neurology"]],
] as const;
const stepIcons = ["compte", "calendrier", "visio"] as const;

export function HomeCare({ lang, country, copy, heroAlt }: {
  lang: string; country: string; copy: HL; heroAlt: string;
}) {
  const w = pick(welcome, lang, country);
  const base = `/${lang}/${country}`;
  const search = `${base}/recherche`;
  const topic = { close: copy.close, action: w.menu[0], href: search };
  const names = (codes: readonly string[]) => codes.flatMap(code => consultName(code, lang) ?? []);
  const categories = CONSULT_CATEGORIES.filter(c => c.code !== "vets")
    .flatMap(c => consultCategoryName(c.code, lang) ?? []);

  return (
    <div className="care">
      <section className="care-hero" aria-labelledby="tv-h1">
        <div className="care-stage">
          <div className="care-copy">
            <HeroPair />
            <h1 id="tv-h1">{w.title[0]} <span>{w.title[1]}</span></h1>
            <p>{w.mobile.intro}</p>
            {/* Chrome and Android fetch the three result pages as soon as a finger or the pointer lands on a button: the page is there when the click ends */}
            <script type="speculationrules" dangerouslySetInnerHTML={{ __html: JSON.stringify({ prefetch: [{ urls: ["video", "home", "clinic"].map((m) => `${search}?type=${m}`), eagerness: "moderate" }] }) }} />
            <div className="care-actions">
              {(["video", "home"] as const).map(mode => {
                const Icon = mode === "video" ? Video : House;
                return (
                  <a key={mode} href={`${search}?type=${mode}`}>
                    <span className="care-icon"><Icon aria-hidden /></span>
                    <strong>{mode === "video" ? w.mobile.videoTitle : w.home[0]}</strong>
                    <small>{mode === "video" ? w.mobile.videoText : w.mobile.homeText}</small>
                    <b>{mode === "video" ? w.mobile.videoAction : w.mobile.homeAction}<ArrowRight aria-hidden /></b>
                  </a>
                );
              })}
            </div>
            <a className="care-clinic" href={`${search}?type=clinic`}>
              <Hospital aria-hidden />{w.mobile.clinic}<ArrowRight aria-hidden />
            </a>
          </div>
          <ul className="care-trust">
            {w.trust.map(label => <li key={label}><CircleCheck aria-hidden />{label}</li>)}
          </ul>
          <picture>
            <source media="(max-width: 760px)" srcSet="/brand/home/mobile-hero-chien-chat.webp" width={852} height={297} />
            <img src="/brand/home/hero-chien-chat.webp" alt={heroAlt} width={317} height={258} fetchPriority="high" />
          </picture>
          <HeartLine />
        </div>
      </section>

      <nav id="animals" className="care-pets" aria-labelledby="pets-heading">
        <h2 id="pets-heading">{w.animals}</h2>
        <p>{copy.animalGuide}</p>
        <div className="care-species">
          {pets.map(code =>
            <a key={code} href={code === "rabbit" ? "#small-pets" : `${search}?sp=${code}`}>
              <PetMark code={code} />
              <span>{code === "rabbit" ? copy.rabbits : pageName(code === "equine" ? "horse" : code, lang)} <ArrowRight aria-hidden /></span>
            </a>
          )}
        </div>
        <div id="small-pets">
          {["rabbit", "rodent"].map(code => <a key={code} href={`${search}?sp=${code}`}>{pageName(code, lang)}</a>)}
        </div>
        <PetTrail cat />
      </nav>

      <section id="how" className="care-how" aria-labelledby="how2-h">
        <div className="care-band">
          <img loading="lazy" src="/brand/home/veterinaire-chien.webp" alt="" width={373} height={277} />
          <div>
            <h2 id="how2-h">{copy.howH}</h2>
            <ol>
              {copy.steps.map((title, i) =>
                <li key={title}>
                  <b aria-hidden>{i + 1}</b>
                  <CareSymbol name={stepIcons[i]} />
                  <div><h3>{title}</h3><p>{copy.stepDetails[i]}</p></div>
                </li>
              )}
            </ol>
            <a className="care-link" href={`${base}/bienvenue`}>{copy.seeHow}<ArrowRight aria-hidden /></a>
          </div>
        </div>
      </section>

      <section id="services" className="care-services" aria-labelledby="svc2-h">
        <h2 id="svc2-h">{copy.svcH}</h2>
        <p>{copy.svcP}</p>
        <div className="care-options">
          {services.map(([image, codes], i) =>
            <CareTopic key={image} {...topic} title={copy.cards[i]} items={names(codes)}>
              <CareSymbol name={image} />
              <strong>{copy.cards[i]}</strong>
              <span>{copy.descriptions[i]}</span>
              <ArrowRight aria-hidden />
            </CareTopic>
          )}
        </div>
        <PetTrail />
      </section>

      <section id="specialties" className="care-specialties" aria-labelledby="specialties-heading">
        <div className="care-band">
          <img loading="lazy" src="/brand/home/chat-pelote.webp" alt="" width={318} height={185} />
          <div>
            <h2 id="specialties-heading">{copy.specialtyHeading}</h2>
            <p>{copy.specialtyLead}</p>
            <div className="care-fields">
              {specialties.map(([image, codes], i) =>
                <CareTopic key={image} {...topic} title={copy.specialties[i]} items={names(codes)}>
                  <CareSymbol name={image} />
                  {copy.specialties[i]}
                </CareTopic>
              )}
            </div>
            <CareTopic {...topic} title={copy.specialtyHeading} items={categories}>
              {copy.allSpecialties}<ArrowRight aria-hidden />
            </CareTopic>
          </div>
        </div>
      </section>
    </div>
  );
}
