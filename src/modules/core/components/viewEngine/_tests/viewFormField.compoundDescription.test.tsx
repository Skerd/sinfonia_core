import {describe, expect, it, vi} from "vitest";
import {render, screen} from "@testing-library/react";
import type {Control, FieldValues} from "react-hook-form";
import type {FieldBinding, ViewNode} from "armonia/src/modules/core/api/auxiliary/private/viewConfig";

vi.mock("../widgetRegistry.ts", () => ({
    isCompoundFormWidget: (token: string) => token === "#Chips",
    resolveWidget: () => () => null,
}));
vi.mock("../form/widgets/compound.tsx", () => ({renderCompoundWidget: () => <div>chips</div>}));

import {createFormFieldRenderer} from "../form/viewFormField.tsx";

const renderField = createFormFieldRenderer<FieldValues>({
    control: {} as Control<FieldValues>,
    resolveLanguageKey: (key: string) => `t:${key}`,
    extra: {},
});
const node = {render: "#Field"} as ViewNode;

// TD-B303: a compound widget (a people picker, a media field) dropped its field's description, so the help a form gave
// for it never showed.
describe("compound form field description", () => {
    it("shows the description below a compound widget", () => {
        render(<>{renderField(node, {name: "notifyUsers", widget: "#Chips", description: "form.notifyUsersDescription"} as FieldBinding, 0)}</>);
        expect(screen.getByText("chips")).toBeTruthy();
        expect(screen.getByText("t:form.notifyUsersDescription")).toBeTruthy();
    });

    it("adds nothing when the field has no description", () => {
        const {container} = render(<>{renderField(node, {name: "notifyUsers", widget: "#Chips"} as FieldBinding, 0)}</>);
        expect(container.querySelectorAll("p")).toHaveLength(0);
    });
});
