import sharp from "sharp";
import type { CropRect } from "./crop-check";

const MIN_CROP_HEIGHT = 96;

/** Cuts each rectangle out of the JPEG the browser sent, scaled up when small so its characters stay legible. */
export async function cutCrops(imageBase64: string, rects: readonly CropRect[]): Promise<string[]> {
  const source = Buffer.from(imageBase64, "base64");
  return Promise.all(
    rects.map(async (rect) => {
      const crop = await sharp(source)
        .extract(rect)
        .resize({ height: Math.max(rect.height, MIN_CROP_HEIGHT) })
        .jpeg({ quality: 90 })
        .toBuffer();
      return crop.toString("base64");
    }),
  );
}
