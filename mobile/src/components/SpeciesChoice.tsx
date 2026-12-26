import { View } from "react-native";
import { Choice, Txt } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { speciesIcon } from "@/lib/actions";
import { CATEGORIES, COMMON, categoryOf, speciesName } from "@/lib/shared/species";

/**
 * A pet's species, in two short steps instead of one long list: dog, cat, rabbit and the categories first
 * (rodents, birds, reptiles…), then the animal inside the chosen category. Same list as the website.
 */
export function SpeciesChoice({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { lang } = useI18n();
  const cat = CATEGORIES.find((c) => c.code === value || c.code === categoryOf(value));
  const top = [...COMMON.map((c) => ({ value: c as string, label: speciesName(c, lang), icon: speciesIcon(c) })),
    ...CATEGORIES.map((c) => ({ value: c.code, label: speciesName(c.code, lang, true), icon: speciesIcon(c.code) })),
    { value: "other", label: speciesName("other", lang), icon: speciesIcon("other") }];
  return (
    <View style={{ gap: 10 }}>
      <Choice wrap value={cat ? cat.code : value} onChange={(v) => { const c = CATEGORIES.find((x) => x.code === v); onChange(c ? c.members[0] : v); }} options={top} />
      {cat && (
        <>
          <Txt v="small">{speciesName(cat.code, lang, true)}</Txt>
          <Choice wrap value={value} onChange={onChange} options={cat.members.map((m) => ({ value: m, label: speciesName(m, lang), icon: speciesIcon(m) }))} />
        </>
      )}
    </View>
  );
}
