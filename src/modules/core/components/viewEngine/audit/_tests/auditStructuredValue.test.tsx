import {render, screen} from "@testing-library/react";
import {describe, expect, it} from "vitest";
import {AuditDiffValuePresentation, humanizeAuditKey} from "../auditDisplayValue.tsx";

const t = (key: string) => key;

// TD-F180, D213: a list of embedded records (an appointment's history) reads as a list of labelled values, not JSON.
describe("a nested value in the change history", () => {
    it("names its keys in words", () => {
        expect(humanizeAuditKey("submittedAt")).toBe("Submitted at");
        expect(humanizeAuditKey("unread_for_patient")).toBe("Unread for patient");
    });

    it("shows a list of records as a list of key: value pairs", () => {
        render(<AuditDiffValuePresentation value={[{event: "confirmed", note: "By phone"}, {event: "arrived"}]} hint={{kind: "primitive"}} resolveLanguageKey={t} />);
        const items = screen.getAllByRole("listitem").map((item) => item.textContent);
        expect(items).toEqual(["Event: confirmedNote: By phone", "Event: arrived"]);
        expect(document.body.textContent).not.toContain("{");
    });

    it("shows a record as its pairs and a list of words as words", () => {
        const {container, rerender} = render(<AuditDiffValuePresentation value={{signedName: "Besa Leka", medications: ""}} hint={{kind: "primitive"}} resolveLanguageKey={t} />);
        expect(container.textContent).toBe("Signed name: Besa LekaMedications: —");
        rerender(<AuditDiffValuePresentation value={["implant", "crown"]} hint={{kind: "primitive"}} resolveLanguageKey={t} />);
        expect(container.textContent).toBe("implant, crown");
    });
});
