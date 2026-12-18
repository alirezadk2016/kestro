# Directories and listings for kestro.dk

Prepared 17 December 2026 at the owner's request, with the
`directory-submissions` skill under `mak` (its local-trust part,
`references/beyond-course.md`). Links from other sites weigh more for a
young domain than anything on the page; directories are the floor of that,
not the strategy.

Nothing here is submitted by itself. Every listing is the owner's: an
account, a verification by post, MitID or BankID, or a company number,
none of which this repository holds. Free tiers only; every directory below
also sells paid visibility, which is not needed.

## The blocker: a CVR number and an address

The Danish directories do not take a sign-up form. They copy the company
register: Proff.dk shows the active companies in CVR, and Krak.dk and De
Gule Sider list the company from its basic data, which the owner then
claims and edits with MitID. Without a CVR number Kestro is in none of
them, and `lib/company.ts` has `cvr: ""` today. So, in order:

1. Register the company in CVR (virk.dk). Status on 18 December 2026,
   from the owner: not registered yet.
2. Put the CVR number and the address in `lib/company.ts`; the footer, the
   legal pages and the Organization schema read them from there.
3. The Danish directories then pick the company up from the register; claim
   each listing and add the website.

## The listing kit

The same name, website and description everywhere (search engines match
listings by them). Everything below is already said on the site.

| Field | Value |
| --- | --- |
| Name | Kestro |
| Website | https://www.kestro.dk |
| Email | kontakt@kestro.dk |
| Phone | Only a real company number; none is published yet |
| Address | The registered address, once it exists |
| Area served | Denmark and Norway |
| Category | IT equipment, used computers, computer dealer (choose the directory's own nearest category; do not invent one) |
| Logo | https://www.kestro.dk/icon-512.png (512 × 512 PNG) |
| Short, Danish (58) | Brugte erhvervscomputere, skærme og docks til virksomheder |
| Short, English (50) | Refurbished business computers, monitors and docks |
| Long, Danish (150) | Kestro skaffer brugte og renoverede erhvervscomputere, skærme og dockingstationer til virksomheder i Danmark og Norge, med dansk eller norsk tastatur. |
| Long, English (158) | Kestro sources used and refurbished business computers, monitors and docking stations for companies in Denmark and Norway, with Danish or Norwegian keyboards. |
| LinkedIn | https://www.linkedin.com/company/kestro-dk |
| Instagram | https://www.instagram.com/kestro.dk/ |

Vary the first sentence a little per directory rather than pasting the
same text everywhere. Never a number the site does not state: no delivery
time, no warranty period, no customer count.

## The list

Whether a listing's link passes value (no `nofollow`) is not known until
it is live; record what the published page shows.

### Now, without a CVR number

| Where | What it gives | What the owner needs |
| --- | --- | --- |
| Google Business Profile (business.google.com) | The listing Google shows beside the results and in Maps; the most valuable of all | A business that meets its customers or delivers to them (an online-only business is not eligible), an address Google can verify (a service-area business may hide it), verification by post, video or phone. Best started when Kestro trades |
| Bing Places (bingplaces.com) | The same for Bing, which ChatGPT and Copilot search | Import the Google profile once it is verified |
| Apple Business Connect (businessconnect.apple.com) | Apple Maps and Siri | The same address and verification |
| LinkedIn company page | Already exists | Check that its website field is https://www.kestro.dk and the description matches the kit |
| Trustpilot (business.trustpilot.com) | A profile with the website; reviews later | A free business account with an @kestro.dk email; invite only real customers after real orders |
| Crunchbase (crunchbase.com) | A company profile that search and AI answers read | A free account; the kit's text |

### After the CVR number

| Where | How it works | What the owner needs |
| --- | --- | --- |
| Krak (krak.dk) and De Gule Sider (degulesider.dk) | The same company; the listing comes from the register. The owner searches for Kestro, chooses "Opdatér dine oplysninger" and confirms with MitID; the profile text is free | MitID; add the website and the kit's text |
| Proff (proff.dk) | Shows every active company in CVR; its data comes from the register | Keep CVR correct; contact Proff to add the website if it does not show |

### Norway, only with a Norwegian registration

| Where | How it works | What the owner needs |
| --- | --- | --- |
| Gule Sider (gulesider.no) | Owners edit their listing with "Endre dine detaljer" and BankID | A Norwegian company and BankID |
| 1881 (1881.no) | Listings edited through "Endre oppføring"; whether a basic listing is free was not found | A Norwegian company |
| Proff (proff.no) | From the Norwegian register (Brønnøysund) | A Norwegian organisation number |

### Left out

- **Paid listing packages** (Krak, De Gule Sider, 1881 and others sell
  better placement): not needed for a link.
- **Software and startup directories** (Product Hunt, G2, Capterra and the
  rest of the skill's list): they list software; Kestro sells hardware.
- **Generic international directories** (Hotfrog, Cylex, Brownbook and
  similar): little traffic and little trust; at most after the list above.
- **Paid submission services:** never.

## Tracker

| Directory | Status | Date | Listing URL | Link on the page | Notes |
| --- | --- | --- | --- | --- | --- |
| Google Business Profile | not started | | | | |
| Bing Places | not started | | | | |
| Apple Business Connect | not started | | | | |
| LinkedIn | exists | | https://www.linkedin.com/company/kestro-dk | | check website field |
| Trustpilot | not started | | | | |
| Crunchbase | submitted, waits on Crunchbase | 18 Dec 2026 | | | The owner filled in the kit's text; the profile's address goes into `company.social` (sameAs) once it is live |
| Krak / De Gule Sider | waits on CVR | | | | |
| Proff.dk | waits on CVR | | | | |

## Sources

- Krak, help on company searches and updating a listing with MitID:
  https://www.krak.dk/hjaelp/firmasoeg (read 17 December 2026)
- Proff, help and contact: https://www.proff.dk/info/?p=35 (read
  17 December 2026)
- Gule Sider (Norway), help on editing a listing with BankID:
  https://www.gulesider.no/hjelp/sok-firma (read 17 December 2026)
