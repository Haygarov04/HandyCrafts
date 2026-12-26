import { NextResponse } from "next/server";
import { manageAllowed } from "@/lib/manage-auth";
import { sameOrigin } from "@/lib/security";
import { saveShopSettings, type ShopSettings } from "@/lib/shop-settings";

export const runtime = "nodejs";

export async function PATCH(req: Request) {
  if (!sameOrigin(req) || !(await manageAllowed())) return NextResponse.json({ error: "Няма достъп." }, { status: 401 });
  const body = await req.json().catch(() => null);
  const change: Partial<ShopSettings> = {};
  if (typeof body?.pausePeople === "boolean") change.pausePeople = body.pausePeople;
  if (typeof body?.pausePets === "boolean") change.pausePets = body.pausePets;
  if (!Object.keys(change).length) return NextResponse.json({ error: "Невалидна заявка." }, { status: 400 });
  return NextResponse.json({ settings: await saveShopSettings(change) });
}
