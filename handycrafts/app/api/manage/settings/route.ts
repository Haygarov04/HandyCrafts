import { NextResponse } from "next/server";
import { manageAllowed } from "@/lib/manage-auth";
import { sameOrigin } from "@/lib/security";
import { saveShopSettings } from "@/lib/shop-settings";

export const runtime = "nodejs";

export async function PATCH(req: Request) {
  if (!sameOrigin(req) || !(await manageAllowed())) return NextResponse.json({ error: "Няма достъп." }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (typeof body?.paintedPaused !== "boolean") return NextResponse.json({ error: "Невалидна заявка." }, { status: 400 });
  return NextResponse.json({ settings: await saveShopSettings({ paintedPaused: body.paintedPaused }) });
}
