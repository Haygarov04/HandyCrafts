import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { translator } from "@/lib/api-lang";
import { isOffered, isProductId, isSubjectId, normalizePeople, priceFor } from "@/lib/catalog";
import { christmasOutfit, figurinePrompt } from "@/lib/figurine";
import { pullImage, readStoredFile, saveFile, sniffImage } from "@/lib/files";
import { incr } from "@/lib/kv";
import { getDraft, saveDraft } from "@/lib/orders";
import { allow, cleanText } from "@/lib/security";
import { pausedMessage, pausedNow } from "@/lib/shop-settings";
import { hasVehicle } from "@/lib/vision";
import { editImage, streamToBuffer } from "@/lib/xai-image";

export const runtime = "nodejs";
// The image model alone can take up to 80 s; saving and the vehicle check come after it.
export const maxDuration = 150;

const MAX_BYTES = 8 * 1024 * 1024;

export async function POST(req: Request) {
  const tr = translator(req);
  try {
    const key = process.env.XAI_API_KEY;
    if (!key) {
      return NextResponse.json(
        { error: tr("Визуализациите още не са включени (липсва XAI_API_KEY).", "Previews aren't switched on yet.") },
        { status: 503 }
      );
    }

    // Each preview costs money at xAI: a few an hour per visitor, a handful a day, and a cap for the whole shop.
    if (!(await allow("preview-day", req, Number(process.env.PREVIEW_PER_VISITOR_DAILY || 8), 86400))) {
      return NextResponse.json(
        { error: tr("За днес направи достатъчно визуализации 🙂 Избери най-добрата и я поръчай, или ни пиши и ще помогнем.", "That's enough previews for today 🙂 Pick the best one and order it, or write to us and we'll help.") },
        { status: 429 }
      );
    }
    if (!(await allow("preview", req, Number(process.env.PREVIEW_HOURLY_LIMIT || 4), 3600))) {
      return NextResponse.json(
        { error: tr("Направи много визуализации за кратко. Опитай пак след около час.", "You've made a lot of previews in a short time. Please try again in about an hour.") },
        { status: 429 }
      );
    }
    const day = new Date().toISOString().slice(0, 10);
    if ((await incr(`previews:${day}`, 60 * 60 * 26)) > Number(process.env.PREVIEW_DAILY_LIMIT || 150)) {
      return NextResponse.json(
        { error: tr("За днес визуализациите свършиха. Пиши ни и ще я направим ръчно.", "We've reached today's preview limit. Write to us and we'll make it by hand.") },
        { status: 429 }
      );
    }

    const form = await req.formData();
    const product = String(form.get("product") || "");
    const cm = Number(form.get("cm"));
    const subjectRaw = String(form.get("subject") || "person");
    const subject = isSubjectId(subjectRaw) ? subjectRaw : "person";
    const christmas = form.get("christmas") === "1";
    // With the Christmas option the outfit is fixed; what the panel and the order show says so.
    const clothes = christmas ? `🎄 Коледна: ${christmasOutfit.bg}` : cleanText(form.get("clothes"), 500);
    const pose = cleanText(form.get("pose"), 300);

    // Keychains are only made of pets now.
    if (!isProductId(product) || !isOffered(product, subject) || priceFor(product, cm, 1, subject) === null) {
      return NextResponse.json({ error: tr("Избери продукт и размер.", "Choose a product and size.") }, { status: 400 });
    }
    // The shop can stop taking hand-painted pieces (Настройки): then only the kit can be previewed.
    if (await pausedNow(product, subject)) return NextResponse.json({ error: tr(pausedMessage.bg, pausedMessage.en), paused: true }, { status: 409 });
    const people = normalizePeople(product, subject, form.get("people"));

    // A new photo, or the photo from an earlier try when the customer only regenerates.
    let photoRef = "";
    let photo: { bytes: Buffer; contentType: string } | null = null;
    const file = form.get("photo");
    const previous = await getDraft(String(form.get("draftId") || ""));

    if (file instanceof File && file.size > 0) {
      if (file.size > MAX_BYTES) {
        return NextResponse.json({ error: tr("Снимката е над 8 MB.", "The photo is over 8 MB.") }, { status: 400 });
      }
      const bytes = Buffer.from(await file.arrayBuffer());
      const contentType = sniffImage(bytes);
      if (!contentType) {
        return NextResponse.json({ error: tr("Качи снимка в JPG, PNG или WEBP.", "Please upload a JPG, PNG or WEBP photo.") }, { status: 400 });
      }
      photo = { bytes, contentType };
    } else if (previous) {
      const stored = await readStoredFile(previous.photo);
      if (stored) {
        photo = { bytes: await streamToBuffer(stored.body), contentType: stored.contentType };
        photoRef = previous.photo;
      }
    }
    if (!photo) {
      return NextResponse.json({ error: tr("Качи снимка.", "Please upload a photo.") }, { status: 400 });
    }

    const source = await editImage(key, figurinePrompt({ product, subject, people, cm, clothes, pose, christmas }), [photo]);
    if (!source) {
      return NextResponse.json(
        { error: tr("Визуализацията не се получи. Опитай с друга снимка след малко.", "The preview didn't work. Try another photo in a moment.") },
        { status: 502 }
      );
    }
    const preview = await pullImage(source);
    if (!preview) {
      return NextResponse.json({ error: tr("Визуализацията не се зареди. Опитай пак.", "The preview didn't load. Please try again.") }, { status: 502 });
    }

    const id = randomUUID();
    // A car or other vehicle in the figurine is charged extra; checked while the files are saved.
    const [vehicle, savedPhoto, previewRef] = await Promise.all([
      hasVehicle(key, preview),
      photoRef ? Promise.resolve(photoRef) : saveFile(`drafts/${id}`, "photo", photo.bytes, photo.contentType),
      saveFile(`drafts/${id}`, "preview", preview.bytes, preview.contentType),
    ]);
    photoRef = savedPhoto;

    await saveDraft({
      id,
      createdAt: new Date().toISOString(),
      product,
      subject,
      people,
      cm,
      clothes,
      pose,
      photo: photoRef,
      preview: previewRef,
      root: previous ? previous.root || previous.id : undefined,
      vehicle: vehicle || undefined,
      christmas: christmas || undefined,
    });

    return NextResponse.json({ draftId: id, previewUrl: `/api/studio/draft/${id}`, vehicle });
  } catch (error) {
    console.error("PREVIEW", error);
    return NextResponse.json({ error: tr("Нещо се обърка. Опитай пак.", "Something went wrong. Please try again.") }, { status: 500 });
  }
}
