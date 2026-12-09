import { NextResponse } from "next/server";
import { getShopSettings } from "@/lib/shop-settings";

export const dynamic = "force-dynamic";

export async function GET() {
  const { paintedPaused } = await getShopSettings();
  return NextResponse.json({ previews: Boolean(process.env.XAI_API_KEY), paintedPaused }, { headers: { "Cache-Control": "no-store" } });
}
