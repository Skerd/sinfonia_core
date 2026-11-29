import type {ResolveLanguageKey} from "@coreModule/helpers/hocs/withLanguage.tsx";

type Sections = readonly {section: string}[];

/**
 * Wording that names only the sections the site offers, so a portal without properties never promises homes:
 * `<key>Frame` with `{items}` filled by each section's `<key>Part.<section>`, in the order the site lists them.
 * `last` joins the final two parts (", " in a search box, " or " in a sentence); the joining word lives in the locale
 * files because browsers lack list-format data for some of our languages (Albanian). Null when no section has a part.
 */
export function sectionsText(resolveLanguageKey: ResolveLanguageKey, key: string, sections: Sections, last = ", "): string | null {
    const parts = sections
        .map(({section}) => resolveLanguageKey(`${key}Part.${section}`, true))
        .filter((part): part is string => typeof part === "string" && part.length > 0);
    if (parts.length === 0) return null;
    const list = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")}${last}${parts[parts.length - 1]}`;
    const text = resolveLanguageKey(`${key}Frame`).replace("{items}", list);
    // The parts are written as they read mid-sentence, so a frame that starts with the list needs its capital.
    return text.charAt(0).toLocaleUpperCase() + text.slice(1);
}

/**
 * Search box wording for the site's sections: a site with one section searches its own things ("Search
 * treatments…", under `<key>By.<section>`); a site with several names theirs ("Search products, treatments, cars…");
 * a site with none keeps the general text (`<key>`).
 */
export function searchPlaceholder(resolveLanguageKey: ResolveLanguageKey, key: string, sections: Sections): string {
    const own = sections.length === 1 ? resolveLanguageKey(`${key}By.${sections[0].section}`, true) : "";
    if (typeof own === "string" && own) return own;
    return sectionsText(resolveLanguageKey, key, sections) ?? resolveLanguageKey(key);
}
