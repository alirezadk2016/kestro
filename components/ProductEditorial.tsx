import Image from "next/image";
import type { Lang } from "@/lib/i18n";
import Container from "./Container";

const features = {
  sell: {
    image: "2-cutout",
    title: ["Fra jeres IT-flåde.", "From your IT fleet."],
    body: ["Send model, antal og stand.", "Send the model, quantity and condition."],
  },
  prices: {
    image: "6-cutout",
    title: ["Hvad koster en ThinkPad?", "What does a ThinkPad cost?"],
    body: [
      "Se priseksempler for brugt udstyr i tabellen.",
      "Find pricing examples for used equipment in the table.",
    ],
  },
  repair: {
    image: "keyboard",
    title: ["Problemer med tastaturet?", "Keyboard trouble?"],
    body: [
      "Fortæl os, hvilke taster der driller, og om problemet også opstår med et eksternt tastatur.",
      "Tell us which keys are affected and whether the same thing happens with an external keyboard.",
    ],
  },
  guides: {
    image: "trackpoint",
    title: ["Brug din TrackPoint.", "Use your TrackPoint."],
    body: [
      "Tryk let på den røde knap mellem tasterne i den retning, markøren skal bevæge sig. Klik med knapperne over pegefeltet.",
      "Gently press the red pointing stick in the direction you want the pointer to move. Click with the buttons above the touchpad.",
    ],
  },
};

export default function ProductEditorial({
  kind,
  lang,
}: {
  kind: keyof typeof features;
  lang: Lang;
}) {
  const item = features[kind];
  const index = lang === "da" ? 0 : 1;
  const light = kind === "prices" || kind === "guides";
  return (
    <aside
      data-product-editorial={kind}
      aria-label={item.title[index]}
      className={light ? "bg-[#e7ebf0] text-[#101b2c]" : "bg-[#101c30] text-white"}
    >
      <Container className="py-5 sm:py-7">
        <div className="grid items-center gap-4 border-y border-current/20 py-5 sm:grid-cols-2 sm:gap-10">
          <div>
            <p className="mb-3 text-xs font-semibold tracking-wide">Lenovo ThinkPad T480</p>
            <h2 className="font-display t-h2 font-extrabold tracking-display">
              {item.title[index]}
            </h2>
            <p className="mt-3 max-w-lg text-base leading-relaxed">{item.body[index]}</p>
          </div>
          <Image
            src={`/thinkpad-t480-${item.image}.webp`}
            alt=""
            width={620}
            height={320}
            sizes="(max-width: 640px) 90vw, 45vw"
            className="mx-auto h-36 w-full object-contain sm:h-52 lg:h-60"
          />
        </div>
      </Container>
    </aside>
  );
}
