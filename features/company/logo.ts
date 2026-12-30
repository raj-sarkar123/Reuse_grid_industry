import sharp from "sharp";
const formats = {
  "image/jpeg": "jpeg",
  "image/png": "png",
  "image/webp": "webp",
} as const;
export async function optimizeImage(bytes: Buffer, type: string, size = 512) {
  if (
    !Object.hasOwn(formats, type) ||
    bytes.length < 12 ||
    bytes.length > 5242880
  )
    throw Error("Invalid image");
  const signature = bytes.subarray(0, 12).toString("hex");
  const matches =
    type === "image/png"
      ? signature.startsWith("89504e470d0a1a0a")
      : type === "image/jpeg"
        ? signature.startsWith("ffd8ff")
        : signature.startsWith("52494646") &&
          signature.slice(16) === "57454250";
  if (!matches) throw Error("Signature mismatch");
  const image = sharp(bytes, { limitInputPixels: 16777216, failOn: "warning" });
  const info = await image.metadata();
  if (
    info.format !== formats[type as keyof typeof formats] ||
    (info.pages ?? 1) > 1
  )
    throw Error("Unsupported image");
  return image
    .rotate()
    .resize(size, size, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 85 })
    .toBuffer();
}

export const optimizeLogo = optimizeImage;
