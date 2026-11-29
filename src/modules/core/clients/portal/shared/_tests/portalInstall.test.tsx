import {render} from "@testing-library/react";
import {beforeEach, describe, expect, it} from "vitest";
import {usePortalInstall} from "../portalInstall.ts";

function CompanyPages({company}: {company: {name: string; path: string} | null}) {
    usePortalInstall(company);
    return null;
}

const links = () => ({
    manifest: document.querySelector('link[rel="manifest"]')?.getAttribute("href"),
    appleIcon: document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute("href"),
    appleTitle: document.querySelector('meta[name="apple-mobile-web-app-title"]')?.getAttribute("content"),
});

describe("usePortalInstall", () => {
    beforeEach(() => {
        // As the server sends a company's page opened first: its links, not the portal's.
        document.head.innerHTML = '<link rel="manifest" href="/api/portal/manifest.webmanifest?path=%2Fdentists%2Fdental-smile" />'
            + '<link rel="apple-touch-icon" href="/api/portal/app-icon.png?x" /><meta name="apple-mobile-web-app-title" content="Dental Smile" />';
    });

    it("installs the company while its pages are open, and the portal again once the visitor leaves them", () => {
        const view = render(<CompanyPages company={null} />);
        // Still loading the company: the links stay as they are.
        expect(links().appleTitle).toBe("Dental Smile");

        view.rerender(<CompanyPages company={{name: "Adria", path: "/car-rental/adria"}} />);
        expect(links()).toEqual({
            manifest: "/api/portal/manifest.webmanifest?path=%2Fcar-rental%2Fadria",
            appleIcon: expect.stringMatching(/^\/api\/portal\/app-icon\.png\?path=%2Fcar-rental%2Fadria&variant=maskable&size=180&v=[0-9a-f]{8}$/),
            appleTitle: "Adria",
        });

        view.unmount();
        expect(links()).toEqual({manifest: "/manifest.webmanifest", appleIcon: "/pwa/apple-touch-icon.png", appleTitle: "Kudoo"});
    });
});
