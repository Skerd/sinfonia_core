import {render, screen} from "@testing-library/react";
import {describe, expect, it, vi} from "vitest";
import sq from "../../../assets/languages/sq-AL/components/ui/calendar.json";

// The calendar's own dictionary in Albanian: a language some browsers have no date data for.
vi.mock("@coreModule/helpers/hooks/useSelectedLanguage.ts", () => ({
    warmComponentLanguage: () => undefined,
    default: () => ({languageCode: "sq-AL", currentLanguage: sq}),
}));

import {Calendar} from "../calendar.tsx";

const NOVEMBER = new Date(2026, 10, 1);

describe("Calendar language", () => {
    it("captions the month and the weekdays in the app language when the caller brings no names", () => {
        render(<Calendar mode="single" defaultMonth={NOVEMBER} />);
        expect(screen.getByText("Nëntor 2026")).toBeTruthy();
        expect(screen.getByText("Hë")).toBeTruthy();
        expect(screen.queryByText(/November/)).toBeNull();
    });

    it("keeps a caller's own month names", () => {
        const own = ["M1", "M2", "M3", "M4", "M5", "M6", "M7", "M8", "M9", "M10", "M11", "M12"];
        render(<Calendar mode="single" defaultMonth={NOVEMBER} monthNames={own} />);
        expect(screen.getByText("M11 2026")).toBeTruthy();
    });
});
