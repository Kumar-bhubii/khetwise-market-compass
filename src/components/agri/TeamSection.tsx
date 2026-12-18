import ayan from "@/assets/team-ayan.jpg.asset.json";
import bhuban from "@/assets/team-bhuban.jpg.asset.json";
import ananda from "@/assets/team-ananda.jpg.asset.json";
import { useI18n } from "@/lib/i18n";

const members = [
  { name: "Ayan Karmakar", role: "team.role.leader", photo: ayan.url },
  { name: "Bhuban Kumar", role: "team.role.developer", photo: bhuban.url },
  { name: "Ananda Sen", role: "team.role.developer", photo: ananda.url },
];

export function TeamSection() {
  const { t } = useI18n();
  return (
    <section id="team" className="scroll-mt-20 border-t bg-secondary/30 py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-5 text-center sm:px-8">
        <p className="eyebrow">{t("team.eyebrow")}</p>
        <h2 className="section-title mt-3">{t("team.title")}</h2>
        <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-muted-foreground">{t("team.subtitle")}</p>
        <ul className="mx-auto mt-10 grid max-w-2xl grid-cols-3 gap-3 sm:gap-6">
          {members.map((member) => (
            <li
              key={member.name}
              className="group rounded-2xl border bg-card p-2 text-center transition-all duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-lg motion-reduce:transform-none sm:rounded-3xl sm:p-3"
            >
              <div className="aspect-[4/5] overflow-hidden rounded-xl bg-secondary sm:rounded-2xl">
                <img
                  src={member.photo}
                  alt={member.name}
                  width={560}
                  height={700}
                  loading="lazy"
                  className="size-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transform-none"
                />
              </div>
              <h3 className="mt-3 font-display text-sm font-semibold leading-tight sm:text-lg">{member.name}</h3>
              <p className="mt-1 pb-1 text-[11px] font-semibold uppercase tracking-wider text-primary sm:text-xs">{t(member.role)}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
