import { ArrowRight, Play } from 'lucide-react';
import {
  GUIDE_SLUGS,
  GUIDE_UI_BY_LANG,
  GuideLang,
  GuideSlug,
  THEMATIC_GUIDES,
} from '../data/seoGuides';

interface TopicGuidesGridProps {
  lang: GuideLang;
  onSelectGuide: (slug: GuideSlug) => void;
}

export function TopicGuidesGrid({ lang, onSelectGuide }: TopicGuidesGridProps) {
  const ui = GUIDE_UI_BY_LANG[lang] || GUIDE_UI_BY_LANG.es;
  const guides = THEMATIC_GUIDES[lang] || THEMATIC_GUIDES.es;

  return (
    <section
      aria-labelledby="thematic-guides-heading"
      className="bg-[#070e22] border border-blue-300/[0.11] rounded-xl overflow-hidden shadow-xl shadow-black/30"
    >
      <div className="p-6 sm:px-8 border-b border-white/[0.07] space-y-1.5">
        <p className="text-xs font-medium tracking-wider uppercase text-blue-400">
          {ui.sectionEyebrow}
        </p>
        <h2
          id="thematic-guides-heading"
          className="font-display text-xl sm:text-2xl font-semibold text-white tracking-tight [text-wrap:balance]"
        >
          {ui.sectionTitle}
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 leading-relaxed max-w-3xl">
          {ui.sectionSubtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:gap-px bg-white/[0.07]">
        {GUIDE_SLUGS.map((slug) => {
          const guide = guides[slug];
          return (
            <a
              key={slug}
              href={`/${slug}`}
              onClick={(e) => {
                e.preventDefault();
                onSelectGuide(slug);
              }}
              className="group bg-[#070e22] hover:bg-[#0b1530] p-6 sm:px-8 flex flex-col justify-between gap-4 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500"
            >
              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-400 tabular-nums">
                  {guide.eyebrow}
                </p>
                <h3 className="font-display text-base sm:text-lg font-semibold text-white group-hover:text-blue-300 transition-colors [text-wrap:balance]">
                  {guide.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed text-justify">
                  {guide.summary}
                </p>
              </div>

              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-400 group-hover:text-blue-300 whitespace-nowrap">
                <span>{ui.readGuide}</span>
              </span>
            </a>
          );
        })}
      </div>
    </section>
  );
}

interface TopicGuideDetailProps {
  lang: GuideLang;
  slug: GuideSlug;
  onBackHome: () => void;
  onSelectGuide: (slug: GuideSlug) => void;
  onTryCase: (demoPrompt: string) => void;
  onPairDevice: () => void;
}

export function TopicGuideDetail({
  lang,
  slug,
  onBackHome,
  onSelectGuide,
  onTryCase,
  onPairDevice,
}: TopicGuideDetailProps) {
  const ui = GUIDE_UI_BY_LANG[lang] || GUIDE_UI_BY_LANG.es;
  const guides = THEMATIC_GUIDES[lang] || THEMATIC_GUIDES.es;
  const guide = guides[slug];
  const otherSlugs = GUIDE_SLUGS.filter((s) => s !== slug);

  return (
    <article className="bg-[#070e22] border border-blue-300/[0.11] rounded-xl overflow-hidden shadow-xl shadow-black/30">
      <div className="p-6 sm:px-8 sm:py-8 space-y-5 bg-gradient-to-b from-[#0a1430]/75 via-[#070e22] to-[#060c1d]">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onBackHome();
          }}
          className="inline-flex items-center text-xs font-medium text-slate-400 hover:text-white transition-colors"
        >
          {ui.backHome}
        </a>

        <div className="space-y-2.5">
          <p className="text-xs font-medium tracking-wider uppercase text-blue-400">
            {guide.eyebrow}
          </p>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-white leading-[1.2] [text-wrap:balance]">
            {guide.title}
          </h1>
          <p className="text-sm text-slate-200 leading-relaxed text-justify">
            {guide.summary}
          </p>
        </div>

        <p className="text-sm text-slate-300 leading-relaxed text-justify">
          {guide.body}
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => onTryCase(guide.demoPrompt)}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors duration-150 shadow-sm shadow-blue-950/60 cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current shrink-0" />
            <span>{ui.tryCaseCta}</span>
          </button>
          <button
            type="button"
            onClick={onPairDevice}
            className="px-5 py-2.5 text-sm font-medium text-slate-100 bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.14] rounded-lg transition-colors duration-150 cursor-pointer whitespace-nowrap"
          >
            {ui.pairRealCta}
          </button>
        </div>
      </div>

      <div className="border-t border-white/[0.08] p-6 sm:px-8 space-y-4">
        <h2 className="font-display text-lg font-semibold text-white">
          {ui.faqTitle}
        </h2>
        <div className="divide-y divide-white/[0.07]">
          {guide.faqs.map((item) => (
            <div key={item.q} className="py-3.5 first:pt-0 last:pb-0 space-y-1">
              <h3 className="text-sm font-semibold text-slate-100">{item.q}</h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed text-justify">
                {item.a}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-blue-200/[0.08] bg-[#050a18] p-6 sm:px-8 space-y-3">
        <h2 className="text-xs font-medium uppercase tracking-wider text-slate-400">
          {ui.otherGuidesTitle}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {otherSlugs.map((otherSlug) => {
            const other = guides[otherSlug];
            return (
              <a
                key={otherSlug}
                href={`/${otherSlug}`}
                onClick={(e) => {
                  e.preventDefault();
                  onSelectGuide(otherSlug);
                }}
                className="group p-3.5 rounded-lg bg-[#070e22] border border-blue-200/[0.08] hover:border-blue-500/40 transition-colors flex flex-col justify-between gap-2"
              >
                <div className="space-y-1">
                  <p className="text-[11px] font-medium text-slate-400">{other.eyebrow}</p>
                  <p className="text-xs font-semibold text-slate-100 group-hover:text-blue-300 transition-colors leading-snug">
                    {other.title}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-400">
                  <span>{ui.readGuide}</span>
                  <ArrowRight className="w-3 h-3" />
                </span>
              </a>
            );
          })}
        </div>
      </div>
    </article>
  );
}
