import type {ComponentType, ReactNode} from "react";

/** One kind of item a section lists in the home catalog (e.g. `product`, `vehicleCategory`). */
export type PortalCatalog = {
    /** Item kind, as `POST /api/portal/browse` reports it. */
    kind: string;
    /** This kind's own filters on the home catalog; they read and write `f.<name>` search params. */
    Filters?: ComponentType;
    /** A block above this kind's filters while its tab is open (the dentists' estimate request); links start at `useSectionBase()`. */
    Intro?: ComponentType;
};

/**
 * A page a module serves at `/<path>` on every portal host (the apex and every company's own site), whatever sections
 * the host lists, inside the portal shell and `SitePageLayout`. Never linked from the navbar or footer: it is the
 * target of a link the module sends itself (e.g. a token link in an email, D96).
 */
export type PortalHostPage = {
    /** Path from the host root, e.g. `tender-portal`; a leading `/` is ignored. Pick one no section path takes. */
    path: string;
    Page: ComponentType;
};

/**
 * A kind of business a person may create on the portal with the section's module (D178), shown on the apex's
 * "For businesses" page and in its sign-up form. The module's API declares the same `key` (maestro
 * `moduleBootstrap.selfServeBusinessTypes`), which decides what the new company starts with.
 */
export type PortalBusinessType = {
    /** The business type's key, as the API declares it (the module's name). */
    key: string;
    Icon: ComponentType<{className?: string}>;
    /** The type's name (a heading) and a one-line pitch, in the module's own language files. */
    Summary: ComponentType;
};

/** Where a link the visitor is about to follow leads inside a section (see {@link PortalSection.prefetch}). */
export type PortalPrefetchTarget = {
    /** The path after `/<path>`, and on the apex after a company site's `/<company>`: `/product`, `/categories/suv`. */
    path: string;
    params: URLSearchParams;
    /** On the apex, the company whose site the link opens: pass it on as `prefetchHttpRequest(…, {siteCompany})`. */
    siteCompany?: string;
};

/**
 * One section of the portal (shop, car rental, dentists, properties). The portal renders
 * its pages in its own shell, on the apex and on every company's own site.
 */
export type PortalSection = {
    id?: string;
    /** Lower runs earlier; default 100. */
    order?: number;
    /** Section key, as `POST /api/portal/site` lists it (e.g. `carRental`). */
    section: string;
    /** URL segment of the section (e.g. `car-rental`). */
    path: string;
    /**
     * One company's pages: under `/<path>/<company>/*` on the apex (the company travels in
     * `x-site-company`), under `/<path>/*` on the company's own site. Links start at `useSectionBase()`.
     */
    CompanySite?: ComponentType;
    /** Pages spanning the section (the shop), under `/<path>/*` on every host; the API scopes them by host. */
    SectionSite?: ComponentType;
    /**
     * Pages about several of the section's companies at once (e.g. one estimate request to several
     * clinics), on the apex only, under `/<path>/<page.path>`. A fixed segment, so it wins over
     * `/<path>/<company>`; pick one no company slug would take.
     */
    sectionPages?: readonly {path: string; Page: ComponentType}[];
    /** Item kinds the section lists in the home catalog, in tab order. */
    catalogs?: readonly PortalCatalog[];
    /** A block on the home page above the catalog (the shop's CMS blocks and categories). */
    Home?: ComponentType;
    /** Wraps the whole site, for state the navbar shares with the section's pages (the shop's cart). */
    Provider?: ComponentType<{children: ReactNode}>;
    /** A control in the navbar (the shop's cart). */
    NavAction?: ComponentType;
    /** The signed-in visitor's bookings or orders in this section, on the account page. */
    AccountSection?: ComponentType;
    /**
     * The section's own tabs in the account menu (D210), under `/account/<path>` on every host that lists the section:
     * `Label` renders the tab's name in the module's language, `Page` its content.
     */
    accountPages?: readonly PortalAccountPage[];
    /** Pages outside the section's URL space, on every host (see {@link PortalHostPage}). */
    hostPages?: readonly PortalHostPage[];
    /** The business a person may create with this section's module, offered whatever this host lists (D178). */
    businessType?: PortalBusinessType;
    /**
     * Runs when the visitor points at, touches or focuses a link into the section, before the click: load the page's
     * code (`import()` of the same file its route lazy-loads) and `prefetchHttpRequest` the cached reads it opens with,
     * so it opens at once. Reads only; the portal already asks for the company of an apex company site.
     */
    prefetch?: (target: PortalPrefetchTarget) => void;
};

/** One tab a section adds to the portal account menu (D210). A fixed segment no core tab uses (`saved`, `profile`, `security`). */
export type PortalAccountPage = {path: string; Label: ComponentType; Page: ComponentType};

/** A module that offers no section, only pages on every host (see {@link PortalHostPage}). */
export type PortalHostPagesContribution = {
    id?: string;
    /** Lower runs earlier; default 100. */
    order?: number;
    section?: undefined;
    hostPages: readonly PortalHostPage[];
};

/**
 * Optional attach file: `src/modules/<pkg>/clients/portal/portalContribution.ts(x)`.
 * Either a section of the portal, or only pages on every host.
 */
export type PortalContribution = PortalSection | PortalHostPagesContribution;
