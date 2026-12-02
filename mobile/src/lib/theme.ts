import { Platform, type TextStyle, type ViewStyle } from "react-native";

/** Televet look: deep blue → azure → turquoise, white glass cards, pill buttons. */
export const C = {
  navy: "#102B46",       // headings
  ink: "#173B5E",        // strong body text
  soft: "#58728C",       // secondary text
  mute: "#7896AD",       // hints
  blue: "#1677D2",       // brand blue (logo)
  blueDeep: "#145B9C",
  night: "#102B46",
  azure: "#278FD8",
  cyan: "#42C6D5",
  teal: "#42C6D5",
  aqua: "#42C6D5",
  bg: "#FFFFFF",
  card: "#FFFFFF",
  line: "#DCEAF5",
  glass: "rgba(255,255,255,0.88)",
  glassLine: "rgba(255,255,255,0.9)",
  tint: "#EAF6FF",       // pale blue fills
  ok: "#126B7A", okBg: "#DDF7FA",
  warn: "#315F83", warnBg: "#EAF6FF",
  danger: "#B3261E", dangerBg: "#FDE7E5",
  white: "#FFFFFF",
} as const;

/** Gradients (expo-linear-gradient colour stops). */
export const G = {
  brand: ["#102B46", "#145B9C", "#1677D2", "#278FD8", "#42C6D5"] as const,
  brandStops: [0, 0.28, 0.58, 0.82, 1] as const,
  pro: ["#102B46", "#145B9C", "#1677D2", "#278FD8"] as const,
  proStops: [0, 0.42, 0.76, 1] as const,
  button: ["#145B9C", "#1677D2", "#1E6BFF"] as const,
  light: ["#FFFFFF", "#EEF6FF", "#DDEFFF"] as const,
};
/** Colours used to tint a headline's accent words from blue to turquoise, letter by letter. */
export const ACCENT_ON_LIGHT = ["#1677D2", "#278FD8", "#42C6D5", "#1FC3BC"] as const;
export const ACCENT_ON_DEEP = ["#7FE9FF", "#5FF0E0", "#8CF5D8"] as const;

export const F = { regular: "Manrope_400Regular", medium: "Manrope_500Medium", semi: "Manrope_600SemiBold", bold: "Manrope_700Bold" } as const;

export const T: Record<"h1" | "h2" | "h3" | "body" | "strong" | "small" | "tiny" | "eyebrow" | "button", TextStyle> = {
  h1: { fontFamily: F.bold, fontSize: 30, lineHeight: 36, letterSpacing: -0.6, color: C.navy },
  h2: { fontFamily: F.bold, fontSize: 22, lineHeight: 28, letterSpacing: -0.3, color: C.navy },
  h3: { fontFamily: F.semi, fontSize: 17, lineHeight: 23, color: C.navy },
  body: { fontFamily: F.regular, fontSize: 16, lineHeight: 23, color: C.ink },
  strong: { fontFamily: F.semi, fontSize: 16, lineHeight: 23, color: C.ink },
  small: { fontFamily: F.medium, fontSize: 13.5, lineHeight: 19, color: C.soft },
  tiny: { fontFamily: F.medium, fontSize: 12, lineHeight: 16, color: C.mute },
  eyebrow: { fontFamily: F.bold, fontSize: 12, lineHeight: 16, letterSpacing: 1.4, color: C.blue, textTransform: "uppercase" },
  button: { fontFamily: F.semi, fontSize: 16, lineHeight: 21 },
};

export const R = { sm: 12, md: 18, lg: 24, xl: 30, pill: 999 } as const;
export const S = { xs: 6, sm: 10, md: 16, lg: 22, xl: 30 } as const;

/** Soft blue shadow under white cards. */
export const shadow = (strength: "soft" | "lift" = "soft"): ViewStyle =>
  Platform.select<ViewStyle>({
    android: { elevation: strength === "lift" ? 8 : 3, shadowColor: "#1677D2" },
    default: { shadowColor: "#1677D2", shadowOpacity: strength === "lift" ? 0.28 : 0.14, shadowRadius: strength === "lift" ? 22 : 16, shadowOffset: { width: 0, height: strength === "lift" ? 14 : 10 } },
  }) as ViewStyle;
