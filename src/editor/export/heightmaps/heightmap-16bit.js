/** Dependency-free, deterministic unsigned 16-bit terrain export. Input range 0..1. */
function dimensions(map) {
  if (
    !map ||
    !Number.isInteger(map.width) ||
    !Number.isInteger(map.height) ||
    map.width < 1 ||
    map.height < 1 ||
    !map.data ||
    map.data.length !== map.width * map.height
  )
    throw new TypeError("Invalid heightmap");
  if (map.width > 65535 || map.height > 65535)
    throw new RangeError("Heightmap dimensions exceed PNG limits");
}
function quantize(value) {
  return Number.isFinite(value) ? Math.round(Math.max(0, Math.min(1, value)) * 65535) : 0;
}
export function heightmapToRaw16(map, littleEndian = true) {
  dimensions(map);
  const bytes = new Uint8Array(map.data.length * 2);
  for (let i = 0; i < map.data.length; i++) {
    const v = quantize(map.data[i]);
    bytes[i * 2] = littleEndian ? v & 255 : v >>> 8;
    bytes[i * 2 + 1] = littleEndian ? v >>> 8 : v & 255;
  }
  return bytes;
}
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const b of bytes) {
    crc ^= b;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function be32(v) {
  return [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
}
function chunk(type, data) {
  const tag = new TextEncoder().encode(type);
  const payload = concat([tag, data]);
  const crc = crc32(payload);
  return concat([new Uint8Array(be32(data.length)), payload, new Uint8Array(be32(crc))]);
}
function adler32(data) {
  let a = 1,
    b = 0;
  for (const byte of data) {
    a = (a + byte) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}
function storedZlib(data) {
  const pieces = [new Uint8Array([0x78, 0x01])];
  let offset = 0;
  do {
    const size = Math.min(65535, data.length - offset),
      last = offset + size === data.length;
    const header = new Uint8Array([
      last ? 1 : 0,
      size & 255,
      size >>> 8,
      ~size & 255,
      (~size >>> 8) & 255,
    ]);
    pieces.push(header, data.subarray(offset, offset + size));
    offset += size;
  } while (offset < data.length);
  pieces.push(new Uint8Array(be32(adler32(data))));
  return concat(pieces);
}
function concat(parts) {
  const size = parts.reduce((n, p) => n + p.length, 0),
    out = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}
export function heightmapToPng16(map) {
  dimensions(map);
  const scan = new Uint8Array(map.height * (1 + map.width * 2));
  for (let y = 0; y < map.height; y++)
    for (let x = 0; x < map.width; x++) {
      const value = quantize(map.data[y * map.width + x]),
        offset = y * (1 + map.width * 2) + 1 + x * 2;
      scan[offset] = value >>> 8;
      scan[offset + 1] = value & 255;
    }
  const ihdr = new Uint8Array([...be32(map.width), ...be32(map.height), 16, 0, 0, 0, 0]);
  return concat([
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", storedZlib(scan)),
    chunk("IEND", new Uint8Array()),
  ]);
}

/** Byte-exact RGBA PNG, including RGB under transparent pixels. */
export function rgbaToPng8(width,height,pixels) {
  if (!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>65535||height>65535||pixels?.length!==width*height*4) throw new TypeError("Invalid RGBA raster");
  const stride=width*4, scan=new Uint8Array(height*(stride+1));
  for(let y=0;y<height;y++) scan.set(pixels.subarray(y*stride,(y+1)*stride),y*(stride+1)+1);
  return concat([new Uint8Array([137,80,78,71,13,10,26,10]),chunk("IHDR",new Uint8Array([...be32(width),...be32(height),8,6,0,0,0])),chunk("IDAT",storedZlib(scan)),chunk("IEND",new Uint8Array())]);
}
