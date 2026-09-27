import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

/**
 * Cloudflare R2 (S3-compatible) storage for product images. Server-only.
 * Uploads go through the S3 API endpoint; customers load images from R2_PUBLIC_URL
 * (the bucket's public r2.dev URL or a custom domain), because the S3 endpoint is private.
 */
function getConfig() {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucket = process.env.R2_BUCKET;
  const publicUrl = process.env.R2_PUBLIC_URL?.replace(/\/+$/, "");
  if (!accountId || !accessKeyId || !secretAccessKey || !bucket || !publicUrl) return null;
  return { accountId, accessKeyId, secretAccessKey, bucket, publicUrl };
}

let client: S3Client | null = null;

function getClient(config: NonNullable<ReturnType<typeof getConfig>>) {
  client ??= new S3Client({
    region: "auto",
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
  });
  return client;
}

export function isR2Configured() {
  return getConfig() !== null;
}

/** Uploads a file and returns its public URL. */
export async function uploadToR2(key: string, body: Buffer, contentType: string) {
  const config = getConfig();
  if (!config) throw new Error("R2 is not configured.");
  await getClient(config).send(new PutObjectCommand({
    Bucket: config.bucket,
    Key: key,
    Body: body,
    ContentType: contentType,
    CacheControl: "public, max-age=31536000, immutable",
  }));
  return `${config.publicUrl}/${key}`;
}

/** Deletes an image previously uploaded to this bucket. Ignores URLs that point elsewhere. */
export async function deleteFromR2(url: string) {
  const config = getConfig();
  if (!config || !url.startsWith(`${config.publicUrl}/`)) return;
  const key = url.slice(config.publicUrl.length + 1);
  await getClient(config).send(new DeleteObjectCommand({ Bucket: config.bucket, Key: key }));
}
