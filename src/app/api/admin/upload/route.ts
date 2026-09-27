import { randomUUID } from "node:crypto";
import { requireAdmin } from "@/lib/server/admin-api";
import { isR2Configured, uploadToR2 } from "@/lib/server/r2";

const extensions: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const maxBytes = 5 * 1024 * 1024;

export async function POST(request: Request) {
  const access = await requireAdmin(request);
  if (access.error) return access.error;
  if (!isR2Configured()) return Response.json({ error: "Image storage (Cloudflare R2) is not configured." }, { status: 503 });
  if (Number(request.headers.get("content-length")) > maxBytes + 100_000) return Response.json({ error: "Image must be under 5 MB." }, { status: 413 });

  const form = await request.formData().catch(() => null);
  const image = form?.get("image");
  if (!(image instanceof File) || !extensions[image.type] || image.size === 0 || image.size > maxBytes) {
    return Response.json({ error: "Choose a JPG, PNG, or WebP image under 5 MB." }, { status: 400 });
  }

  const buffer = Buffer.from(await image.arrayBuffer());
  const signatures: Record<string, boolean> = {
    "image/jpeg": buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
    "image/png": buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
    "image/webp": buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP",
  };
  if (!signatures[image.type]) return Response.json({ error: "Image file does not match its format." }, { status: 400 });

  const key = `products/${randomUUID()}.${extensions[image.type]}`;
  try {
    const url = await uploadToR2(key, buffer, image.type);
    return Response.json({ url }, { status: 201 });
  } catch (error) {
    console.error("R2 upload failed", error);
    return Response.json({ error: "Image upload failed. Please try again." }, { status: 502 });
  }
}
