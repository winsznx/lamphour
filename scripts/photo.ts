import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { targetSize } from "../lib/image-size";

export interface PreparedPhoto {
  data: string;
  buffer: Buffer;
  width: number;
  height: number;
}

/** The same resizing the browser does: upright, within 2,000 px and the model's visual token limit, as JPEG. */
export async function preparePhoto(path: string): Promise<PreparedPhoto> {
  const upright = sharp(await readFile(path)).rotate();
  const meta = await upright.metadata();
  if (!meta.width || !meta.height) throw new Error(`${path} has no size`);
  const size = targetSize(meta.width, meta.height);
  const buffer = await upright.resize(size.width, size.height, { fit: "fill" }).jpeg({ quality: 86 }).toBuffer();
  return { data: buffer.toString("base64"), buffer, width: size.width, height: size.height };
}

export const PHOTO_PATTERN = /\.(jpe?g|png|webp|heic)$/i;
