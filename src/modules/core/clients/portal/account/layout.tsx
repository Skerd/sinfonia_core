import {compose} from "redux";
import withLanguage, {WithLanguageType} from "@coreModule/helpers/hocs/withLanguage.tsx";
import AccountShell from "./accountShell.tsx";
import {usePortalSite} from "@coreModule/clients/portal/shared/portalSiteContext.tsx";

/** The visitor's account: what they booked, what they keep, their profile and their sign-in security. */
function PortalAccountLayout({resolveLanguageKey}: WithLanguageType) {
    // The sections this host lists add their own tabs after "My bookings" (D210).
    const {sections} = usePortalSite();
    const sectionTabs = sections.flatMap((section) => (section.accountPages ?? []).map((page) => ({
        to: `/account/${page.path}`, end: true, label: <page.Label />,
    })));
    return (
        <div className="site-container py-10 sm:py-14">
            <AccountShell
                navLabel={resolveLanguageKey("navLabel")}
                items={[
                    {to: "/account", end: true, label: resolveLanguageKey("navBookings")},
                    ...sectionTabs,
                    {to: "/account/saved", end: true, label: resolveLanguageKey("navSaved")},
                    {to: "/account/profile", end: true, label: resolveLanguageKey("navProfile")},
                    {to: "/account/security", end: true, label: resolveLanguageKey("navSecurity")},
                ]}
            />
        </div>
    );
}

export default compose(withLanguage("src/modules/core/clients/portal/account/layout.tsx"))(PortalAccountLayout);
