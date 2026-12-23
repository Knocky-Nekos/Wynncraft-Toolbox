import { Show, For } from 'solid-js';
import type { CatalogueEntry } from '../engine/catalogueIndex';
import { formatWynnHtml } from '../engine/wynnText';

const CLASS_ICON: Record<string, string> = {
  archer: '/wynncraft/Items/Weapons/bow.png',
  warrior: '/wynncraft/Items/Weapons/spear.png',
  mage: '/wynncraft/Items/Weapons/wand.png',
  assassin: '/wynncraft/Items/Weapons/dagger.png',
  shaman: '/wynncraft/Items/Weapons/relik.png'
};

const THEMES: Record<string, { main: string; shadow: string; tag1: string; tag2: string; border: string; grad: string }> = {
  legendary: { main: 'rgb(13, 252, 252)', shadow: 'rgb(3, 68, 68)', tag1: 'rgb(13, 252, 252)', tag2: 'rgb(190, 246, 246)', border: 'legendary', grad: 'rgba(13, 252, 252, 0.25)' },
  fabled: { main: 'rgb(255, 92, 92)', shadow: 'rgb(68, 24, 24)', tag1: 'rgb(255, 92, 92)', tag2: 'rgb(255, 196, 196)', border: 'fabled', grad: 'rgba(255, 92, 92, 0.25)' },
  mythic: { main: 'rgb(170, 0, 170)', shadow: 'rgb(42, 0, 42)', tag1: 'rgb(170, 0, 170)', tag2: 'rgb(200, 80, 200)', border: 'mythic', grad: 'rgba(170, 0, 170, 0.4)' },
  rare: { main: 'rgb(255, 85, 255)', shadow: 'rgb(68, 19, 68)', tag1: 'rgb(255, 85, 255)', tag2: 'rgb(255, 170, 255)', border: 'rare', grad: 'rgba(255, 85, 255, 0.25)' },
  unique: { main: 'rgb(252, 252, 84)', shadow: 'rgb(68, 68, 19)', tag1: 'rgb(252, 252, 72)', tag2: 'rgb(255, 240, 179)', border: 'unique', grad: 'rgba(252, 252, 84, 0.25)' }
};

export default function AspectCard(props: { entry: CatalogueEntry }) {
  const e = () => props.entry;
  const theme = () => THEMES[e().rarity] || THEMES.legendary;
  const classKey = () => String(e().aspectClass || '').toLowerCase();
  const icon = () => CLASS_ICON[classKey()] || '/wynncraft/Items/Frame/square.png';
  const tierRows = () => (e().aspectTiers || []).filter(t => t.desc && t.desc.trim().length > 0);
  const singleDesc = () => e().aspectDesc || '';

  const divider = () => (
    <div class="mx-auto w-[240px] h-[12px] flex justify-center my-[8px]" style={{ "-webkit-mask-image": "url('/wynncraft/Items/line.webp')", "-webkit-mask-size": "contain", "-webkit-mask-repeat": "no-repeat", "-webkit-mask-position": "center", "background-color": theme().tag1 }}></div>
  );

  return (
    <div
      class="relative flex flex-col shadow-2xl h-fit font-wynncraft"
      style={{
        "color": "rgb(252, 252, 252)",
        "letter-spacing": "0.5px",
        "width": "100%",
        "box-sizing": "border-box",
        "content-visibility": "auto",
        "contain": "style layout"
      }}
    >
      <div
        class="absolute z-0"
        style={{
          "top": "8px", "bottom": "3px", "left": "10px", "right": "10px",
          "background": `linear-gradient(180deg, #050404 0%, ${theme().grad} 100%)`,
          "border-radius": "4px"
        }}
      />
      <div
        class="absolute inset-0 z-10 pointer-events-none"
        style={{
          "border-style": "solid",
          "border-width": "53px 22px",
          "border-image": `url('/wynncraft/Items/Border/${theme().border}.webp') 25 10 / 53px 22px / 0px stretch`,
          "image-rendering": "pixelated"
        }}
      />
      <div class="relative z-20 flex flex-col px-[28px] pt-[32px] pb-[46px] h-full w-full">
        {/* HEADER */}
        <div class="flex flex-row gap-[10px] mb-[12px] items-center">
          <div class="relative min-w-[72px] mr-[6px] h-[72px]">
            <img src="/wynncraft/Items/Frame/diamond_6.png" decoding="async" class="absolute inset-0 w-[72px] h-[72px]" style={{ "image-rendering": "pixelated", transform: "scale(1.2)" }} />
            <div class="absolute top-0 left-0 w-[72px] h-[72px] flex flex-col justify-center items-center">
              <img src={icon()} decoding="async" class="w-[42px] h-[42px]" style={{ "image-rendering": "pixelated" }} onError={(ev) => (ev.currentTarget.src = '/wynncraft/Items/Frame/square.png')} />
            </div>
          </div>
          <div class="flex flex-col justify-center min-w-0 flex-1">
            <span class="block leading-tight break-words whitespace-normal font-wynncraft" style={{ color: theme().main, "text-shadow": `${theme().shadow} 2px 2px 0px`, "font-size": "20px", "margin-bottom": "4px" }}>
              {e().name}
            </span>
            <div class="flex flex-row flex-wrap gap-[5px] uppercase font-bold font-five" style={{ "font-size": "10px", "line-height": "14px" }}>
              <div style={{ "background-color": theme().tag1, "color": e().rarity === 'mythic' ? '#fff' : '#000', padding: "2px 5px", "border-radius": "1px" }}>
                {e().rarity}
              </div>
              <div style={{ "background-color": theme().tag2, "color": "#000", padding: "2px 5px", "border-radius": "1px" }}>
                {e().aspectClass}
              </div>
              <div style={{ "background-color": "rgb(60, 60, 60)", "color": "#fff", padding: "2px 5px", "border-radius": "1px" }}>
                Aspect
              </div>
            </div>
          </div>
        </div>

        {/* REQUIRED ABILITY */}
        <Show when={e().aspectRequired}>
          <div class="flex items-center gap-[8px] mb-[6px]">
            <span class="font-wynncraft" style={{ color: "rgb(252, 252, 252)", "text-shadow": "rgb(68, 68, 68) 2px 2px 0px", "font-size": "16px" }}>Requires</span>
            <span class="ml-auto font-wynncraft text-right" style={{ color: theme().tag2, "text-shadow": `${theme().shadow} 2px 2px 0px`, "font-size": "16px" }}>{e().aspectRequired}</span>
          </div>
        </Show>

        {divider()}

        {/* TIER DESCRIPTIONS */}
        <Show when={tierRows().length > 0} fallback={
          <Show when={singleDesc()}>
            <div class="font-wynncraft wb-desc" style={{ color: "rgb(174, 174, 174)", "text-shadow": "rgb(46, 46, 46) 2px 2px 0px", "font-size": "15px", "line-height": "1.35" }}
              innerHTML={formatWynnHtml(singleDesc())} />
          </Show>
        }>
          <div class="flex flex-col gap-[10px]">
            <For each={tierRows()}>{t => (
              <div class="flex items-start gap-[10px]">
                <span class="shrink-0 flex items-center justify-center font-five font-bold"
                  style={{
                    width: "26px", height: "26px", "margin-top": "1px",
                    color: theme().tag2, "background-color": "rgba(0,0,0,0.45)",
                    border: `2px solid ${theme().tag1}`, "border-radius": "3px",
                    "font-size": "12px", "text-shadow": `${theme().shadow} 1px 1px 0px`
                  }}>
                  {t.label}
                </span>
                <div class="font-wynncraft flex-1 min-w-0" style={{ color: "rgb(174, 174, 174)", "text-shadow": "rgb(46, 46, 46) 2px 2px 0px", "font-size": "15px", "line-height": "1.35" }}
                  innerHTML={formatWynnHtml(t.desc)} />
              </div>
            )}</For>
          </div>
        </Show>

        {/* FOOTER */}
        <div class="pt-[16px] mt-auto">
          <div class="flex flex-row justify-between">
            <span class="font-wynncraft" style={{ color: "rgb(174, 174, 174)", "text-shadow": "rgb(46, 46, 46) 2px 2px 0px", "font-size": "16px" }}>Tiers</span>
            <span class="font-wynncraft" style={{ color: "rgb(252, 252, 252)", "text-shadow": "rgb(68, 68, 68) 2px 2px 0px", "font-size": "16px" }}>
              {Math.max(tierRows().length, (e().aspectTiers || []).length, 1)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}