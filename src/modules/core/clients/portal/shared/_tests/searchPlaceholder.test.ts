import {describe, expect, it} from "vitest";
import type {ResolveLanguageKey} from "@coreModule/helpers/hocs/withLanguage.tsx";
import {searchPlaceholder, sectionsText} from "../searchPlaceholder.ts";
import homeSq from "../../../../assets/languages/sq-AL/clients/portal/home/index.json";
import homeEn from "../../../../assets/languages/en-US/clients/portal/home/index.json";
import navSq from "../../../../assets/languages/sq-AL/clients/portal/shared/navigation/index.json";
import navEn from "../../../../assets/languages/en-US/clients/portal/shared/navigation/index.json";

/** The real dictionaries, resolved the way `withLanguage` does: dotted keys, null for a missing optional key. */
function resolverOf(dictionary: Record<string, unknown>): ResolveLanguageKey {
    const resolve = (key: string, returnUndefinedIfNeeded?: boolean) => {
        const value = key.split(".").reduce<unknown>((node, part) => (node && typeof node === "object" ? (node as Record<string, unknown>)[part] : undefined), dictionary);
        if (typeof value === "string") return value;
        return returnUndefinedIfNeeded ? null : `---${key}---`;
    };
    return resolve as ResolveLanguageKey;
}

const of = (...keys: string[]) => keys.map((section) => ({section}));
const subtitle = (dictionary: Record<string, unknown>, sections: {section: string}[]) => {
    const resolve = resolverOf(dictionary);
    return sectionsText(resolve, "subtitle", sections, ` ${resolve("subtitleOr")} `);
};

describe("portal wording follows the sections the site offers (TD-F185)", () => {
    it("names only the offered sections in the home subtitle, in their order, and never homes without properties", () => {
        expect(subtitle(homeSq, of("shop", "carRental", "dentalClinic")))
            .toBe("Blini, merrni me qira një makinë ose shkoni te dentisti te kompanitë pranë jush.");
        expect(subtitle(homeEn, of("shop", "carRental", "dentalClinic", "properties")))
            .toBe("Shop, rent a car, see a dentist or find your next home, from the companies near you.");
        expect(subtitle(homeEn, of("carRental"))).toBe("Rent a car, from the companies near you.");
    });

    it("builds the search boxes from the offered sections, and keeps a single section's own wording", () => {
        expect(searchPlaceholder(resolverOf(navSq), "searchPlaceholder", of("shop", "services", "carRental")))
            .toBe("Kërko produkte, shërbime, makina…");
        expect(searchPlaceholder(resolverOf(homeSq), "whatPlaceholder", of("shop", "dentalClinic")))
            .toBe("Produkt, trajtim…");
        expect(searchPlaceholder(resolverOf(navEn), "searchPlaceholder", of("dentalClinic"))).toBe("Search treatments…");
    });

    it("falls back to the general text when no offered section has wording", () => {
        expect(searchPlaceholder(resolverOf(navEn), "searchPlaceholder", [])).toBe(navEn.searchPlaceholder);
        expect(subtitle(homeEn, of("unknown"))).toBeNull();
    });
});
