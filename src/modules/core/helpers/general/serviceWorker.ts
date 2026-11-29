/**
 * Registers the shared service worker (`public/sw.js`) of the installable clients, the panel and the portal: with the
 * client's `manifest.webmanifest` it lets people install the app, and shows an offline page when there is no connection.
 * Production builds only: in development it would sit between the page and Vite's live reload.
 */
export function registerServiceWorker(): void {
    // Missing on plain-http hosts other than localhost; the app works the same without it.
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
    window.addEventListener("load", () => {
        // A failed registration only means no install and no offline page; nothing for the visitor to act on.
        navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    });
}
