import { z } from "zod";
import { getActiveCompany } from "@/lib/auth/company";
import { getCurrentSession } from "@/lib/auth/current-user";
import { getProductImage } from "@/lib/products/repository";

// Why a Route Handler (rules/data-layer.md): the consumer is the browser's
// <img> request for binary data, not a Server Component — HTML cannot embed
// a Server Component read here without inlining megabytes as data: URLs.
//
// Cache intent: with Cache Components `export const dynamic` no longer exists,
// so caching is declared via HTTP headers. Images are immutable (a replaced
// slot gets a new id), so the browser may keep them forever — but only in its
// private cache: they require a session, so shared caches/CDNs must not store them.

const paramsSchema = z.object({ imageId: z.cuid() });

export async function GET(
  _request: Request,
  context: RouteContext<"/api/product-images/[imageId]">,
): Promise<Response> {
  // Auth is re-checked here: proxy.ts is only an optimistic cookie check.
  const session = await getCurrentSession();
  if (!session) {
    return Response.json({ error: "Authentication required" }, { status: 401 });
  }
  // Only images of the active company's products (another company's image = 404).
  const company = await getActiveCompany(session);
  if (!company) {
    return Response.json({ error: "Image not found" }, { status: 404 });
  }

  const parsed = paramsSchema.safeParse(await context.params);
  if (!parsed.success) {
    return Response.json({ error: "Invalid image id" }, { status: 400 });
  }

  const image = await getProductImage(company.id, parsed.data.imageId);
  if (!image) {
    return Response.json({ error: "Image not found" }, { status: 404 });
  }

  return new Response(image.data, {
    headers: {
      // Stored type was detected from magic bytes (JPEG/PNG/WebP only).
      "Content-Type": image.mimeType,
      "Content-Length": String(image.size),
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
