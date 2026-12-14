import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GraphicStage } from "@/components/broadcast/GraphicRenderer";
import { designSchema } from "@/lib/graphics";

const design = designSchema.parse({ transition: "fade", elements: [
  { id: "verse", type: "text", x: 100, y: 100, w: 1600, h: 700, text: "{{text}}" },
] });
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

it("retains the selected overlay while replacing text and retires the outgoing verse", () => {
  const { rerender } = render(<GraphicStage fixed design={design} data={{ text: "First verse" }} animKey="template-first" />);
  const overlay = screen.getByTestId("graphic");
  rerender(<GraphicStage fixed design={structuredClone(design)} data={{ text: "Second verse" }} animKey="template-second" />);
  expect(screen.getByTestId("graphic")).toBe(overlay);
  expect(screen.getByText("First verse")).toBeInTheDocument();
  expect(screen.getByText("Second verse")).toBeInTheDocument();
  act(() => vi.advanceTimersByTime(300));
  expect(screen.queryByText("First verse")).not.toBeInTheDocument();
  expect(screen.getByText("Second verse")).toBeInTheDocument();
});

it("keeps the latest text when verses change rapidly", () => {
  const { rerender } = render(<GraphicStage fixed design={design} data={{ text: "One" }} />);
  rerender(<GraphicStage fixed design={design} data={{ text: "Two" }} />);
  act(() => vi.advanceTimersByTime(150));
  rerender(<GraphicStage fixed design={design} data={{ text: "Three" }} />);
  act(() => vi.advanceTimersByTime(300));
  expect(screen.queryByText("One")).not.toBeInTheDocument();
  expect(screen.queryByText("Two")).not.toBeInTheDocument();
  expect(screen.getByText("Three")).toBeInTheDocument();
});

it("honors Cut and disabled editor animation without retaining old text", () => {
  const cut = { ...design, transition: "none" as const };
  const { rerender } = render(<GraphicStage fixed design={cut} data={{ text: "One" }} />);
  rerender(<GraphicStage fixed design={cut} data={{ text: "Two" }} />);
  expect(screen.queryByText("One")).not.toBeInTheDocument();
  rerender(<GraphicStage fixed design={design} data={{ text: "Three" }} animate={false} />);
  rerender(<GraphicStage fixed design={design} data={{ text: "Four" }} animate={false} />);
  expect(screen.queryByText("Three")).not.toBeInTheDocument();
  expect(screen.getByText("Four")).toBeInTheDocument();
});

it("still restarts the overlay when the editor requests replay", () => {
  const { rerender } = render(<GraphicStage fixed design={design} data={{ text: "One" }} animKey="replay-1" />);
  const overlay = screen.getByTestId("graphic");
  rerender(<GraphicStage fixed design={design} data={{ text: "One" }} animKey="replay-2" />);
  expect(screen.getByTestId("graphic")).not.toBe(overlay);
});