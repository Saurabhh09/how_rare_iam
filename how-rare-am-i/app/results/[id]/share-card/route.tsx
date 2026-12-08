import { renderShareCard } from "@/features/sharing/render-card";
import { loadResult } from "@/features/rarity/service";
import { isValidPublicId } from "@/domain/research/registry";
import { getRuntimeConfig } from "@/lib/config";

/**
 * Server-rendered share card (PNG). Generated from the stored result — the
 * client cannot pass arbitrary headline text or numbers into it.
 */
export async function GET(request: Request, ctx: RouteContext<"/results/[id]/share-card">) {
  const { id } = await ctx.params;
  if (!isValidPublicId(id)) {
    return new Response("Not found", { status: 404 });
  }

  const loaded = await loadResult(id);
  if (!loaded) return new Response("Not found", { status: 404 });

  const url = new URL(request.url);
  const includeTraits = url.searchParams.get("traits") === "1";
  const config = getRuntimeConfig();
  const host = new URL(config.siteUrl).host;

  return renderShareCard({ result: loaded.result, siteHost: host, includeTraits });
}
