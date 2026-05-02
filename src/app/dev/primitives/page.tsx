import { notFound } from "next/navigation";
import { PrimitivesShowcase } from "./showcase";

/**
 * `/dev/primitives` — manual visual check of the design primitives.
 *
 * Dev-only surface. We hide it in production by returning `notFound()`
 * when `NODE_ENV === "production"`, so a deployed Mission Control can
 * never accidentally expose raw scaffolding. Server-component wrapper
 * keeps the guard out of React's client render path (the showcase
 * itself is a client component for stateful demo events).
 *
 * Per the Next 16 docs (`node_modules/next/dist/docs/01-app/03-api-reference/04-functions/not-found.md`),
 * calling `notFound()` from a route segment renders the nearest
 * `not-found.tsx` and returns a 404 status.
 */
export default function DevPrimitivesPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <PrimitivesShowcase />;
}
