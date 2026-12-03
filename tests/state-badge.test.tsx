import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ITEM_STATES, StateBadge, type ItemState } from "../src/components/state-badge";

describe("StateBadge", () => {
  it.each(Object.keys(ITEM_STATES) as ItemState[])("renders the text and an icon for %s", (state) => {
    const html = renderToStaticMarkup(<StateBadge state={state} />);

    expect(html).toContain(ITEM_STATES[state].label);
    expect(html).toContain("<svg");
    expect(html).toContain('aria-hidden="true"');
  });

  it("shows the Spanish label for each item state", () => {
    expect(renderToStaticMarkup(<StateBadge state="listo" />)).toContain(">Listo<");
    expect(renderToStaticMarkup(<StateBadge state="rechazado" />)).toContain(">Rechazado<");
  });
});
