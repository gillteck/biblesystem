import { ANIMATION_PRESETS, applyAnimationPreset } from "@/lib/animation-presets";
import type { Design, Layout } from "@/lib/graphics";
import { Label } from "@/components/ui/label";

export function AnimationPresets({ design, layout, canEdit, onApply }: {
  design: Design;
  layout: Layout;
  canEdit: boolean;
  onApply: (design: Design) => void;
}) {
  const groups = layout === "lowerthird" ? ["Lower third", "Scripture", "General"] : ["Scripture", "Lower third", "General"];
  return (
    <div className="space-y-1">
      <Label htmlFor="animation-preset">Animation preset</Label>
      <select id="animation-preset" className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value="" disabled={!canEdit} onChange={(event) => {
        const preset = ANIMATION_PRESETS.find((item) => item.id === event.target.value);
        if (preset) onApply(applyAnimationPreset(design, preset));
      }}>
        <option value="" disabled>Apply a preset…</option>
        {groups.map((group) => <optgroup key={group} label={group}>{ANIMATION_PRESETS.filter((preset) => preset.group === group).map((preset) => <option key={preset.id} value={preset.id}>{preset.name}</option>)}</optgroup>)}
      </select>
    </div>
  );
}