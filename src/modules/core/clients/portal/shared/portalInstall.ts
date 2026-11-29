import {useEffect} from "react";
import {portalAppIconUrl, portalAppManifestUrl} from "armonia/src/modules/core/helpers/portalAppInstall.ts";

type InstallLinks = {manifest: string; appleIcon: string; appleTitle: string};

/** The portal's own install links, as in `apps/portal/index.html`: what the apex installs as outside a company's pages. */
const PORTAL_INSTALL_LINKS: InstallLinks = {manifest: "/manifest.webmanifest", appleIcon: "/pwa/apple-touch-icon.png", appleTitle: "Kudoo"};

function showInstallLinks(links: InstallLinks): void {
    document.querySelector('link[rel="manifest"]')?.setAttribute("href", links.manifest);
    document.querySelector('link[rel="apple-touch-icon"]')?.setAttribute("href", links.appleIcon);
    document.querySelector('meta[name="apple-mobile-web-app-title"]')?.setAttribute("content", links.appleTitle);
}

/**
 * On a company's own site (`path` "/") or its pages on the apex (`/dentists/dental-smile`), installing installs that
 * company: its name, its icon, opening on its pages. The server sends the same links when its page came through the API;
 * this keeps them right when it did not (a dev server, the gateway's fallback) and as the visitor moves in and out of a
 * company's pages without a reload. `null` while the company loads, and on the rest of the apex.
 */
export function usePortalInstall(company: {name: string; path: string} | null): void {
    const name = company?.name;
    const path = company?.path;
    useEffect(() => {
        if (!name || !path) return;
        const install = {name, path};
        showInstallLinks({manifest: portalAppManifestUrl(install), appleIcon: portalAppIconUrl(install, "maskable", 180), appleTitle: name});
        return () => showInstallLinks(PORTAL_INSTALL_LINKS);
    }, [name, path]);
}
