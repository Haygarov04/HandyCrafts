import { NextResponse } from "next/server";
import { getShopSettings } from "@/lib/shop-settings";

export const dynamic = "force-dynamic";

export async function GET() {
  const { pausePeople, pausePets } = await getShopSettings();
  return NextResponse.json(
    { previews: Boolean(process.env.XAI_API_KEY), pausePeople, pausePets },
    { headers: { "Cache-Control": "no-store" } }
  );
}
