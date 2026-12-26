import type { MetadataRoute } from "next";
import { categories, categoryIndexed } from "@/lib/categories";
import { models } from "@/lib/models";
import { modelIndexed } from "@/lib/model-index";
import { guides } from "@/lib/guides";
import { practicalDates, practicalGuides } from "@/lib/practical-guides";
import { legalUpdated } from "@/lib/legal";
import { services } from "@/lib/services";
import { repairs } from "@/lib/repairs";
import { localePath } from "@/lib/i18n";
import { SITE_ORIGIN } from "@/lib/site";
import pageDates from "@/lib/page-dates.json";

/* The host every <loc> sits on. Defined once in lib/site.ts — a sitemap on a
   different host than the Search Console property is rejected outright. */
const BASE_URL = SITE_ORIGIN;

/** Absolute URL for a site path, matching the canonical's no-trailing-slash form. */
function absolute(path: string, lang: "da" | "en"): string {
  const p = localePath(path, lang);
  return p === "/" ? BASE_URL : `${BASE_URL}${p}`;
}

type Route = { path: string; lastModified?: string; images?: string[] };

export default function sitemap(): MetadataRoute.Sitemap {
  const staticRoutes: Route[] = [
    { path: "/" },
    { path: "/flaadeloesninger" },
    { path: "/produkter" },
    { path: "/modeller" },
    { path: "/maskinen" },
    { path: "/kvalitet" },
    { path: "/priser" },
    { path: "/tilbud-eksempel" },
    { path: "/vejledninger" },
    { path: "/saelg-til-os" },
    { path: "/reparation" },
    { path: "/ydelser" },
    { path: "/tilbud" },
    { path: "/om-os" },
    { path: "/kontakt" },
    /* The two documents that state their own "last updated" on the page. The
       date is read from lib/legal.ts, which the pages read too, so the
       <lastmod> and the line the visitor sees are the same value. */
    { path: "/handelsbetingelser", lastModified: legalUpdated["/handelsbetingelser"] },
    { path: "/privatlivspolitik", lastModified: legalUpdated["/privatlivspolitik"] },
  ];

  /* Not the categories with no models: they carry noindex (lib/categories.ts). */
  const categoryRoutes: Route[] = categories
    .filter((category) => categoryIndexed(category.slug))
    .map((category) => ({
      path: `/produkter/${category.slug}`,
    }));

  /* A model page with photographs lists them as image entries, so Google
     Images can find the photo on the page that is about that model. Only
     photographs (model.images) are listed; the labelled illustrations are
     not a picture of the model and are left out. */
  /* Only the pages Google is asked to index: a line's other generations
     carry noindex (lib/model-index.ts), and a sitemap that lists a noindex
     page is an error in Search Console's page indexing report. */
  const modelRoutes: Route[] = models
    .filter((model) => modelIndexed(model.slug))
    .map((model) => ({
      path: `/modeller/${model.slug}`,
      ...(model.images?.length
        ? { images: model.images.map((image) => `${BASE_URL}${image.src}`) }
        : {}),
    }));

  /*
   * Guides carry a real edit date, so they get a <lastmod> — as do the two
   * legal documents above, which state their own on the page.
   *
   * It used to be `new Date()` everywhere, which stamped all 110 URLs with
   * the moment of the last build — so a deploy that changed one component
   * told Google that every page on the site had just been rewritten. Google
   * only uses lastmod when it is consistently accurate, so every date here is
   * one a reader can see on the page (the rest come from git, below).
   */
  const guideRoutes: Route[] = [...guides, ...practicalGuides].map((guide) => ({
    path: `/vejledninger/${guide.slug}`,
    /* A practical guide's own modified date, the one its page shows. */
    lastModified: "updated" in guide ? guide.updated : practicalDates(guide).modified,
  }));

  const serviceRoutes: Route[] = services.map((service) => ({
    path: `/ydelser/${service.slug}`,
  }));

  const repairRoutes: Route[] = repairs.map((repair) => ({
    path: `/reparation/${repair.slug}`,
    /* A repair added after the template's last change carries its own day. */
    ...(repair.dates ? { lastModified: repair.dates.modified } : {}),
  }));

  /*
   * Every other page gets the date its own "Opdateret" line shows (12
   * December 2026): lib/page-dates.json, written from git by
   * scripts/build/page-dates.mjs, moves only when a commit changes what a page
   * says (a styling commit carries Page-Dates: skip). It is the visible date,
   * so it is as accurate as the page; 154 of 202 addresses had no lastmod.
   * A page of a template (a model, a category, a service, a repair) takes
   * the template's date, which is the one it shows.
   */
  const dated =
    (template: keyof typeof pageDates) =>
    (route: Route): Route =>
      route.lastModified ? route : { ...route, lastModified: pageDates[template].modified };
  const routes: Route[] = [
    ...staticRoutes.map((route) =>
      route.path in pageDates ? dated(route.path as keyof typeof pageDates)(route) : route,
    ),
    ...categoryRoutes.map(dated("/produkter/[slug]")),
    ...modelRoutes.map(dated("/modeller/[slug]")),
    ...guideRoutes,
    ...serviceRoutes.map(dated("/ydelser/[slug]")),
    ...repairRoutes.map(dated("/reparation/[slug]")),
  ];

  /*
   * Each page is listed once per language, and every entry carries the
   * alternates for both, so Google pairs the Danish and English versions
   * instead of treating them as duplicates.
   *
   * No <priority> and no <changefreq>: Google has stated it ignores both, and
   * a field that is read by nothing is a field that can only be wrong. The one
   * hint it does use is <lastmod>, which is why each one is the date the
   * page itself shows.
   *
   * hreflang is "da", not "da-DK": the region subtag would target Danish
   * speakers in Denmark only, and the same pages serve Norway.
   */
  return routes.flatMap(({ path, lastModified, images }) => {
    const da = absolute(path, "da");
    const en = absolute(path, "en");
    const languages = { da, en, "x-default": da };

    return [
      {
        url: da,
        ...(lastModified ? { lastModified } : {}),
        alternates: { languages },
        ...(images ? { images } : {}),
      },
      {
        url: en,
        ...(lastModified ? { lastModified } : {}),
        alternates: { languages },
        ...(images ? { images } : {}),
      },
    ];
  });
}
