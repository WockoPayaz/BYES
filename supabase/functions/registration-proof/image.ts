import jpeg from "npm:jpeg-js@0.4.4";
import png from "npm:pngjs@7.0.0";
import { Buffer } from "node:buffer";

export const limit = 2 * 1024 * 1024;

function dimensions(width: number, height: number) {
  if (
    !width ||
    !height ||
    width > 4096 ||
    height > 4096 ||
    width * height > 3_200_000
  )
    throw new Error("Image dimensions");
}

// Parse segment boundaries before allocating decoder memory. Reject appended
// streams, truncated scan data and unsupported frames.
function inspectJpeg(bytes: Buffer) {
  let pos = 2;
  let frames = 0;
  let scans = 0;
  while (pos < bytes.length) {
    if (bytes[pos++] !== 255) break;
    while (bytes[pos] === 255) pos++;
    const marker = bytes[pos++];
    if (marker === 0xd9 && pos === bytes.length && frames === 1 && scans)
      return;
    const length = bytes.readUInt16BE(pos);
    if (length < 2 || pos + length > bytes.length) break;
    if (marker === 0xc0 || marker === 0xc2) {
      if (++frames !== 1 || length < 8) break;
      dimensions(bytes.readUInt16BE(pos + 5), bytes.readUInt16BE(pos + 3));
    } else if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4) break;
    pos += length;
    if (marker === 0xda) {
      if (!frames || ++scans > 32) break;
      while (pos < bytes.length) {
        pos = bytes.indexOf(255, pos);
        if (pos < 0) throw new Error("Incomplete scan");
        if (
          bytes[pos + 1] === 0 ||
          (bytes[pos + 1] >= 0xd0 && bytes[pos + 1] <= 0xd7)
        )
          pos += 2;
        else break;
      }
    }
  }
  throw new Error("Invalid JPEG");
}

export function normalize(input: Uint8Array): Uint8Array {
  const b = Buffer.from(input);
  if (b.length > limit || b.length < 16) throw new Error("Image size");
  let pixels;
  if (b.readUInt16BE() === 0xffd8) {
    inspectJpeg(b);
    pixels = jpeg.decode(b, {
      tolerantDecoding: false,
      maxMemoryUsageInMB: 80,
      maxResolutionInMP: 3.2,
    });
  } else {
    if (
      b.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a" ||
      b.toString("ascii", 12, 16) !== "IHDR" ||
      b.readUInt32BE(8) !== 13
    )
      throw new Error("Invalid PNG");
    dimensions(b.readUInt32BE(16), b.readUInt32BE(20));
    // Bound inflation with a non-interlaced scanline budget.
    if (b[24] > 8 || b[28] !== 0) throw new Error("Unsupported PNG");
    let end = false;
    for (let pos = 8; pos < b.length;) {
      const type = b.toString("ascii", pos + 4, pos + 8);
      const length = b.readUInt32BE(pos);
      pos += 12 + length;
      if (
        pos > b.length ||
        (type === "IHDR" && pos !== 33) ||
        ["acTL", "fcTL", "fdAT"].includes(type)
      )
        throw new Error("Invalid PNG");
      if (type === "IEND") {
        if (length || pos !== b.length) throw new Error("Invalid PNG end");
        end = true;
      }
    }
    if (!end) throw new Error("Incomplete PNG");
    pixels = png.PNG.sync.read(b, { checkCRC: true });
  }
  // jpeg-js can copy comments and EXIF from the decoder result. Only encode pixels.
  const { width, height, data } = pixels;
  const output = jpeg.encode({ width, height, data }, 84).data;
  if (output.length > limit) throw new Error("Encoded image size");
  return new Uint8Array(output);
}
