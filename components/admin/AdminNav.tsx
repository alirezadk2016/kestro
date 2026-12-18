"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import Logo from "@/components/Logo";
import { useFrameT } from "@/components/admin/AdminFrame";
import { useInboxCount } from "@/components/admin/InboxCount";
import {
  ChevronDownIcon,
  DeviceIcon,
  ExternalIcon,
  GaugeIcon,
  InboxIcon,
  LogoutIcon,
  PulseIcon,
  SearchIcon,
  StaffIcon,
  TeamIcon,
} from "@/components/admin/icons";
import styles from "@/components/admin/admin-shell.module.css";
import { k } from "@/lib/panel-i18n";

/*
 * Two doors and one drawer (11 December 2026, the owner: the panel was
 * crowded; Beskeder and Medarbejdere alone at the top, easy to walk into,
 * everything else needed gathered in one group that folds away). The
 * content and media browsers and the campaign-link builder went; follow-up
 * and contacts are views of the inbox, opened from its header, and light it.
 */
/* Labels are keys of the frame's table (lib/panel-i18n/chrome.ts): Danish
   everywhere but the staff section, where they follow its language. */
type Destination = { href: string; label: string; Icon: typeof InboxIcon };
const main: Destination[] = [
  { href: "/admin/beskeder", label: k("Beskeder|indbakke"), Icon: InboxIcon },
  { href: "/admin/medarbejdere", label: k("Medarbejdere"), Icon: StaffIcon },
];
const ADMIN_LABEL = k("Administration");
const admin: Destination[] = [
  { href: "/admin", label: k("Oversigt"), Icon: GaugeIcon },
  { href: "/admin/trafik", label: k("Trafik"), Icon: PulseIcon },
  { href: "/admin/seo", label: k("Google & SEO"), Icon: SearchIcon },
  { href: "/admin/team", label: k("Team"), Icon: TeamIcon },
  { href: "/admin/system", label: k("System"), Icon: DeviceIcon },
];
const items = [...main, ...admin];
/* Follow-up and contacts belong to the inbox: they light it. */
const INBOX_PARTS = ["/admin/beskeder", "/admin/opfoelgning", "/admin/kontakter"];
const activePath = (pathname: string, href: string) =>
  href === "/admin"
    ? pathname === href
    : href === "/admin/beskeder"
      ? INBOX_PARTS.some((part) => pathname.startsWith(part))
      : href === "/admin/system"
        ? pathname.startsWith(href) || pathname.startsWith("/admin/konti")
        : pathname.startsWith(href);

/** Group the whole workspace while keeping everyday work within one tap. */
export default function AdminNav({
  person,
}: {
  /** Who is signed in (14 December 2026): their name and role, a tap from their account. */
  person: { name: string; role: string; shared?: boolean };
}) {
  const t = useFrameT();
  const pathname = usePathname();
  /* The shared password's name and every role are the panel's own words,
     so they follow the frame; a person's own name never does. */
  const personName = person.shared ? t(person.name) : person.name;
  const personRole = t(person.role);
  const { count: unread } = useInboxCount();
  const menu = useRef<HTMLDialogElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const current = items.find((item) => activePath(pathname, item.href));
  const secondaryActive = Boolean(current && !main.includes(current));
  const adminActive = admin.some((item) => activePath(pathname, item.href));
  /* The drawer folds away, and opens by itself on a page that lives in it. */
  const [adminOpen, setAdminOpen] = useState(adminActive);
  useEffect(() => {
    if (adminActive) setAdminOpen(true);
  }, [adminActive]);

  function closeMenu() {
    menu.current?.close();
    setMenuOpen(false);
  }
  function openMenu() {
    menu.current?.showModal();
    setMenuOpen(true);
  }

  useEffect(() => {
    menu.current?.close();
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const desktop = window.matchMedia("(min-width: 1024px)");
    const resize = () => {
      if (desktop.matches) closeMenu();
    };
    desktop.addEventListener("change", resize);
    return () => {
      document.body.style.overflow = previous;
      desktop.removeEventListener("change", resize);
    };
  }, [menuOpen]);

  function destination(item: (typeof items)[number], inMenu = false, door = false) {
    const active = activePath(pathname, item.href);
    return (
      <li key={item.href}>
        <Link
          href={item.href}
          prefetch={false}
          aria-current={active ? "page" : undefined}
          onClick={inMenu ? closeMenu : undefined}
          className={`${styles.destination} ${door ? styles.door : ""} ${active ? styles.destinationActive : ""}`}
        >
          <item.Icon className={styles.destinationIcon} />
          <span>{t(item.label)}</span>
          {item.href === "/admin/beskeder" && unread > 0 && (
            <span className={styles.unread} aria-label={t("{n} nye beskeder", { n: unread })}>
              {unread > 99 ? t.d("99+") : t.d(unread)}
            </span>
          )}
        </Link>
      </li>
    );
  }

  /* The two doors, then the drawer. In the phone's sheet the drawer is
     simply open: the sheet is already the place one goes to for more. */
  function sections(inMenu = false) {
    const drawer = (
      <ul className={styles.destinations} aria-label={t(ADMIN_LABEL)}>
        {admin.map((item) => destination(item, inMenu))}
      </ul>
    );
    return (
      <>
        <ul className={styles.doors} aria-label={t("Arbejde")}>
          {main.map((item) => destination(item, inMenu, true))}
        </ul>
        {inMenu ? (
          <div className={styles.navGroup}>
            <p className={styles.navLabel}>{t(ADMIN_LABEL)}</p>
            {drawer}
          </div>
        ) : (
          <details
            className={`group ${styles.drawer}`}
            open={adminOpen}
            onToggle={(event) => setAdminOpen(event.currentTarget.open)}
            data-admin-drawer
          >
            <summary className={styles.drawerSummary}>
              <span>{t(ADMIN_LABEL)}</span>
              <ChevronDownIcon
                aria-hidden="true"
                className="h-4 w-4 transition-transform duration-150 group-open:rotate-180"
              />
            </summary>
            {drawer}
          </details>
        )}
      </>
    );
  }

  const actions = (
    <>
      <Link
        href="/admin/konti"
        className={styles.person}
        aria-label={t("{name}, {role}. Min konto", { name: personName, role: personRole })}
      >
        <span aria-hidden="true" className={styles.personMark}>
          {initials(personName)}
        </span>
        <span className="min-w-0">
          <span className={styles.personName}>{personName}</span>
          <span className={styles.personRole}>{personRole}</span>
        </span>
      </Link>
      <Link
        href="/"
        target="_blank"
        rel="noopener noreferrer"
        className={styles.action}
        aria-label={t("Se sitet (åbner i ny fane)")}
      >
        <ExternalIcon />
        <span className={styles.siteLabel}>{t("Se sitet")}</span>
      </Link>
      <form action="/api/admin/logout" method="post">
        <button type="submit" className={styles.action}>
          <LogoutIcon />
          <span>{t("Log ud")}</span>
        </button>
      </form>
    </>
  );

  return (
    <aside className={styles.nav} aria-label={t("Kestro administration")}>
      <div className={styles.navInner}>
        <Link href="/admin" className={styles.brand} aria-label={t("Kestro admin – oversigt")}>
          <Logo className={styles.brandMark} idPrefix="admin-navigation" />
          <span>
            <span className={styles.brandName}>Kestro</span>
            <span className={styles.brandLabel}>{t(ADMIN_LABEL)}</span>
          </span>
        </Link>

        {/* One search for the whole panel (14 December 2026). There were
            three, each reaching one part and each with its own placeholder,
            so a name typed in the wrong one found nothing; the lists keep
            filters that narrow what is on the screen. On a phone the
            magnifier in the top bar opens the same page. */}
        <Link
          href="/admin/soeg"
          prefetch={false}
          className={styles.searchLink}
          aria-label={t("Søg i hele panelet")}
        >
          <SearchIcon className="h-5 w-5" />
        </Link>
        <form
          action="/admin/soeg"
          method="get"
          role="search"
          className={styles.quickSearch}
          aria-label={t("Søg i panelet")}
        >
          <SearchIcon className={styles.quickSearchIcon} />
          <input
            type="search"
            name="q"
            maxLength={120}
            aria-label={t("Søg i hele panelet")}
            placeholder={t("Søg i hele panelet")}
            className={styles.quickSearchInput}
          />
        </form>

        <nav aria-label={t("Panel")} className={styles.desktopNavigation}>
          {sections()}
        </nav>

        <nav aria-label={t("Panel")} className={styles.mobileNavigation}>
          <ul className={styles.primaryDestinations}>
            {main.map((item) => destination(item))}
            <li className={styles.mobileMenuItem}>
              <button
                type="button"
                ref={menuButton}
                onClick={openMenu}
                aria-haspopup="dialog"
                aria-expanded={menuOpen}
                aria-controls="admin-menu"
                aria-label={
                  secondaryActive && current
                    ? t("Menu · {section}", { section: t(current.label) })
                    : t("Menu")
                }
                className={`${styles.destination} ${secondaryActive ? styles.destinationActive : ""}`}
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.5}
                  strokeLinecap="round"
                  className={styles.destinationIcon}
                >
                  <path d="M4 6h16M4 12h16M4 18h16" />
                </svg>
                <span>{t("Menu")}</span>
              </button>
            </li>
          </ul>
        </nav>

        <noscript>
          <style>{`.${styles.navInner}>noscript{display:contents}.${styles.mobileMenuItem}{display:none!important}.${styles.primaryDestinations}{grid-template-columns:repeat(2,minmax(0,1fr))}`}</style>
          <nav aria-label={t("Flere sektioner")} className={styles.noScriptNavigation}>
            {admin.map((item) => (
              <Link key={item.href} href={item.href} className={styles.noScriptLink}>
                {t(item.label)}
              </Link>
            ))}
          </nav>
        </noscript>

        <div className={styles.actions}>{actions}</div>
      </div>

      <dialog
        id="admin-menu"
        ref={menu}
        aria-labelledby="admin-menu-title"
        className={styles.menuDialog}
        onCancel={() => setMenuOpen(false)}
        onClose={() => {
          setMenuOpen(false);
          if (menuButton.current?.getClientRects().length) menuButton.current.focus();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeMenu();
        }}
      >
        <div className={styles.menuHeader}>
          <h2 id="admin-menu-title">{t("Alle sektioner")}</h2>
          <button
            type="button"
            onClick={closeMenu}
            aria-label={t("Luk menu")}
            className={styles.menuClose}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.5}
              strokeLinecap="round"
            >
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <nav aria-label={t("Alle sektioner")} className={styles.menuNavigation}>
          {sections(true)}
        </nav>
        {/* On a phone the site link and logging out live here, not in the
            top bar: they are used once a session, not once a minute. */}
        <div className={styles.menuActions}>{actions}</div>
      </dialog>
    </aside>
  );
}

/*
 * Two letters for the account's circle. Persian letters join, so the two are
 * kept apart with a zero-width non-joiner and read as two initials, not as
 * the start of a word.
 */
function initials(name: string) {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "");
  return letters.join(/[\u0600-\u06ff]/.test(name) ? "\u200c" : "");
}
