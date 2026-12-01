import {act, fireEvent, render, screen} from "@testing-library/react";
import {afterEach, describe, expect, it, vi} from "vitest";
import type {ComponentType} from "react";

vi.mock("@coreModule/helpers/hocs/withLanguage.tsx", () => ({
    default: () => (Wrapped: ComponentType<Record<string, unknown>>) =>
        (props: Record<string, unknown>) => <Wrapped {...props} resolveLanguageKey={(key: string) => key}/>,
}));
vi.mock("react-redux", () => ({useSelector: () => "en-US"}));
vi.mock("sonner", () => ({toast: {success: vi.fn(), error: vi.fn()}}));
vi.mock("@coreModule/helpers/hooks/useHttpRequest.ts", async () => {
    const {useEffect} = await import("react");
    // The preferences load with nothing muted; saves never answer, so a switch keeps its optimistic state.
    const useHttpRequestMock = (request: {method: string}, _body: unknown, count: number, _auto: boolean, callbacks: {success: (data: unknown) => void}) => {
        useEffect(() => {
            if (request.method === "get") callbacks.success({mutedCodes: []});
            // eslint-disable-next-line react-hooks/exhaustive-deps -- reloads only when the load count changes, like the real hook
        }, [count]);
        return {loading: false};
    };
    return {default: useHttpRequestMock};
});
vi.mock("@coreModule/helpers/moduleContributions/loadNotificationTypesContributions.ts", () => ({
    getNotificationTypeGroups: () => [{
        id: "widgets",
        title: "Widgets",
        types: [
            {code: "WIDGET_SHIPPED", title: "Widget shipped", description: "Sent when a widget leaves the warehouse."},
            {code: "WIDGET_DUE", title: "Widget due"},
        ],
    }],
}));

import NotificationTypePreferences from "../notificationTypePreferences.tsx";

afterEach(() => vi.useRealTimers());

describe("notification type switches: hover help", () => {
    it("shows an ⓘ only for a type that has a description, and its text on hover", () => {
        vi.useFakeTimers();
        render(<NotificationTypePreferences/>);

        const help = screen.getAllByLabelText("Sent when a widget leaves the warehouse.");
        expect(help).toHaveLength(1);
        expect(screen.queryByText("Sent when a widget leaves the warehouse.")).toBeNull();

        fireEvent.mouseEnter(help[0]);
        act(() => vi.advanceTimersByTime(2_000));
        expect(screen.getByText("Sent when a widget leaves the warehouse.")).toBeTruthy();
    });

    it("leaves the switch alone when the ⓘ is clicked, while the title still flips it", () => {
        render(<NotificationTypePreferences/>);
        const toggle = screen.getByRole("switch", {name: "Widget shipped"});
        expect(toggle.getAttribute("aria-checked")).toBe("true");

        fireEvent.click(screen.getByLabelText("Sent when a widget leaves the warehouse."));
        expect(toggle.getAttribute("aria-checked")).toBe("true");

        fireEvent.click(screen.getByText("Widget shipped"));
        expect(toggle.getAttribute("aria-checked")).toBe("false");
    });
});
