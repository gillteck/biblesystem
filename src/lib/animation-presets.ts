import type { Design, GraphicElement } from "./graphics";

type Motion = NonNullable<GraphicElement["animation"]>;
export interface AnimationPreset {
  id: string;
  name: string;
  group: "Scripture" | "Lower third" | "General";
  transition: Design["transition"];
  duration: number;
  textMotion: Motion;
  textDuration: number;
  stagger: number;
}

export const ANIMATION_PRESETS: readonly AnimationPreset[] = [
  { id: "scripture-soft", name: "Soft reveal", group: "Scripture", transition: "fade", duration: 600, textMotion: "fade", textDuration: 450, stagger: 120 },
  { id: "scripture-rise", name: "Verse rise", group: "Scripture", transition: "fade", duration: 350, textMotion: "slide", textDuration: 500, stagger: 100 },
  { id: "lower-slide", name: "Slide from left", group: "Lower third", transition: "slide-left", duration: 450, textMotion: "fade", textDuration: 300, stagger: 100 },
  { id: "lower-rise", name: "Lower-third rise", group: "Lower third", transition: "slide", duration: 400, textMotion: "fade", textDuration: 350, stagger: 80 },
  { id: "cut", name: "No animation / Cut", group: "General", transition: "none", duration: 0, textMotion: "none", textDuration: 0, stagger: 0 },
];

/** Only motion settings change; geometry, content, colors and image URLs remain intact. */
export function applyAnimationPreset(design: Design, preset: AnimationPreset): Design {
  const textOrder = [...design.elements].filter((el) => el.type === "text").sort((a, b) => a.z - b.z).map((el) => el.id);
  return {
    ...design,
    transition: preset.transition,
    transitionDuration: preset.duration,
    transitionEasing: "ease-out",
    elements: design.elements.map((el) => ({
      ...el,
      animation: el.type === "text" ? preset.textMotion : "none",
      animationDuration: el.type === "text" ? preset.textDuration : 0,
      animationDelay: el.type === "text" && preset.textMotion !== "none" ? preset.stagger * (textOrder.indexOf(el.id) + 1) : 0,
      animationEasing: "ease-out",
    })),
  };
}