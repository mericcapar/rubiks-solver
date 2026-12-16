// Read the 9 sticker colors from a camera photo.
// Steps: load the photo small -> cut out the guide square -> make it tiny ->
// decode the JPEG pixels -> average the 9 sticker areas.

import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { decode } from "jpeg-js";

import type { Sample } from "@/logic/autoCapture";
import { getGridPoints, getRegionColor, guideRectInPhoto, type Size } from "@/logic/grid";

const LOAD_MAX = 1000; // load the photo at most this big (a phone photo is huge)
const SQUARE = 120; // the guide square becomes 120 x 120 pixels, so each sticker is 40 x 40
const HALF = 8; // look at a 16 x 16 area in the middle of each sticker

// A file uri (web), or a picture kept in memory by the camera (phone).
export type PhotoSource = Parameters<typeof ImageManipulator.manipulate>[0];

export async function readFaceColors(source: PhotoSource, view: Size, guideSize: number): Promise<Sample> {
  // 1) Load a smaller copy. Its width/height are the real, upright size.
  const photo = await ImageManipulator.manipulate(source, {
    maxWidth: LOAD_MAX,
    maxHeight: LOAD_MAX,
  }).renderAsync();

  // 2) Cut out the part that was inside the guide square, and shrink it.
  const rect = guideRectInPhoto(view, guideSize, { width: photo.width, height: photo.height });
  const square = await ImageManipulator.manipulate(photo)
    .crop(rect)
    .resize({ width: SQUARE, height: SQUARE })
    .renderAsync();
  const saved = await square.saveAsync({ format: SaveFormat.JPEG, compress: 1, base64: true });

  // Free the native images: we don't need them anymore.
  photo.release();
  square.release();

  if (!saved.base64) throw new Error("No image data");

  // 3) Decode the JPEG into RGBA pixels and measure each sticker area.
  const image = decode(base64ToBytes(saved.base64), { useTArray: true, formatAsRGBA: true });
  const regions = getGridPoints(image.width).map(([x, y]) =>
    getRegionColor(image.data, image.width, image.height, x, y, HALF),
  );
  return { rgb: regions.map((r) => r.rgb), spread: regions.map((r) => r.spread) };
}

// Turn base64 text into bytes (4 characters -> 3 bytes).
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function base64ToBytes(text: string): Uint8Array {
  const clean = text.replace(/^data:[^,]*,/, "").replace(/[^A-Za-z0-9+/]/g, "");
  const bytes = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let bits = 0;
  let bitCount = 0;
  let j = 0;
  for (let i = 0; i < clean.length; i++) {
    bits = (bits << 6) | ALPHABET.indexOf(clean[i]);
    bitCount += 6;
    if (bitCount >= 8) {
      bitCount -= 8;
      bytes[j++] = (bits >> bitCount) & 0xff;
    }
  }
  return bytes.subarray(0, j);
}
