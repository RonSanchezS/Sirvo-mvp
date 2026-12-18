import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Flash, Pop } from "../src/components/motion/pop";
import { Skeleton, SkeletonList } from "../src/components/ui/skeleton";

describe("Skeleton", () => {
  it("es decorativo y no pulsa con reducir movimiento", () => {
    const html = renderToStaticMarkup(<Skeleton className="h-4" />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("animate-pulse");
    expect(html).toContain("motion-reduce:animate-none");
  });

  it("SkeletonList anuncia el texto de carga", () => {
    const html = renderToStaticMarkup(<SkeletonList label="Cargando el pedido…" rows={2} itemClassName="h-10" />);
    expect(html).toContain('role="status"');
    expect(html).toContain("Cargando el pedido…");
    expect(html.match(/data-slot="skeleton"/g)).toHaveLength(2);
  });
});

describe("Pop y Flash", () => {
  it("Pop muestra el contenido sin estilo inicial al montar", () => {
    const html = renderToStaticMarkup(<Pop value={2}>2</Pop>);
    expect(html).toContain(">2<");
    expect(html).not.toContain("scale");
  });

  it("Flash no pinta nada al montar", () => {
    expect(renderToStaticMarkup(<Flash trigger="listo" />)).toBe("");
  });

  it("Flash con seenKey destella al montar lo que se ve por primera vez", () => {
    expect(renderToStaticMarkup(<Flash trigger="anulado" seenKey="item-nuevo" />)).toContain("aria-hidden");
    expect(renderToStaticMarkup(<Flash trigger={null} seenKey="item-sin-estado" />)).toBe("");
  });
});
