import {render, screen} from "@testing-library/react";
import {describe, expect, it, vi} from "vitest";
import type {ComponentType} from "react";
import {MemoryRouter, Route, Routes} from "react-router-dom";

vi.mock("@coreModule/helpers/hocs/withLanguage.tsx", () => ({
    default: () => (Wrapped: ComponentType<Record<string, unknown>>) =>
        (props: Record<string, unknown>) => <Wrapped {...props} resolveLanguageKey={(key: string) => key} languageCode="en-US" />,
}));
const {sections} = vi.hoisted(() => ({sections: {current: [] as unknown[]}}));
vi.mock("@coreModule/clients/portal/shared/portalSiteContext.tsx", () => ({usePortalSite: () => ({site: null, sections: sections.current})}));

import PortalAccountLayout from "../layout.tsx";

// D210: a section the host lists adds its own tabs to the account menu, after "My bookings".
describe("the account menu", () => {
    const renderAt = (path: string) => render(
        <MemoryRouter initialEntries={[path]}>
            <Routes><Route path="/account/*" element={<PortalAccountLayout />} /></Routes>
        </MemoryRouter>,
    );

    it("lists a section's own tab after the bookings, linking under /account", () => {
        sections.current = [{section: "dentists", accountPages: [{path: "estimate-requests", Label: () => <>Estimate requests</>, Page: () => null}]}];
        renderAt("/account");
        const links = screen.getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")]);
        expect(links).toEqual([
            ["navBookings", "/account"],
            ["Estimate requests", "/account/estimate-requests"],
            ["navSaved", "/account/saved"],
            ["navProfile", "/account/profile"],
            ["navSecurity", "/account/security"],
        ]);
    });

    it("adds nothing for a host whose sections have no tabs", () => {
        sections.current = [{section: "shop"}];
        renderAt("/account");
        expect(screen.getAllByRole("link")).toHaveLength(4);
    });
});
