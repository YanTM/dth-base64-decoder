export const LIMITS = Object.freeze({ encodedChars: 8 * 1024 * 1024, decodedBytes: 6 * 1024 * 1024, dimension: 8192, pixels: 16 * 1024 * 1024, frames: 100, timeoutMs: 2000 });
export const SAMPLE_PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAGUlEQVR4nGN47+LyX2Bn438G66Zv/xmAAABPQQdyti71xwAAAABJRU5ErkJggg==';
export const ERROR_CODES = Object.freeze(['empty_input','input_limit','invalid_data_uri','unsupported_format','invalid_base64','decoded_limit','non_image','mime_mismatch','invalid_image','image_dimensions','pixel_limit','frame_limit','dimension_mismatch','image_decode_error','worker_unavailable','worker_error','timeout','cancelled','clipboard_unavailable','download_unavailable','internal_error']);
export class Base64ImageError extends Error { constructor(code) { super(code); this.name = 'Base64ImageError'; this.code = ERROR_CODES.includes(code) ? code : 'internal_error'; } }
const fail = code => { throw new Base64ImageError(code); };
export const serializeError = error => ({ code: ERROR_CODES.includes(error?.code) ? error.code : 'internal_error' });
const ascii = (b, p, n) => String.fromCharCode(...b.subarray(p, p + n));
const u16be = (b, p) => b[p] * 256 + b[p + 1];
const u16le = (b, p) => b[p] + b[p + 1] * 256;
const u24le = (b, p) => b[p] + b[p + 1] * 256 + b[p + 2] * 65536;
const u32be = (b, p) => b[p] * 16777216 + b[p + 1] * 65536 + b[p + 2] * 256 + b[p + 3];
const u32le = (b, p) => b[p] + b[p + 1] * 256 + b[p + 2] * 65536 + b[p + 3] * 16777216;
function dimensions(width, height, frames = 1) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width > LIMITS.dimension || height > LIMITS.dimension) fail('image_dimensions');
  if (width * height * frames > LIMITS.pixels) fail('pixel_limit');
  if (!Number.isInteger(frames) || frames < 1 || frames > LIMITS.frames) fail('frame_limit');
  return { width, height, frames, animated: frames > 1 };
}
const crcTable = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let i = 0; i < 8; i++) c = (c >>> 1) ^ ((c & 1) ? 0xedb88320 : 0); return c >>> 0; });
function crc32(b, start, end) { let c = 0xffffffff; for (let p = start; p < end; p++) c = crcTable[(c ^ b[p]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function png(b) {
  if (b.length < 45 || u32be(b, 8) !== 13 || ascii(b, 12, 4) !== 'IHDR') fail('invalid_image');
  const width = u32be(b, 16), height = u32be(b, 20); dimensions(width, height);
  const depths = { 0: [1,2,4,8,16], 2: [8,16], 3: [1,2,4,8], 4: [8,16], 6: [8,16] };
  if (!depths[b[25]]?.includes(b[24]) || b[26] !== 0 || b[27] !== 0 || b[28] > 1) fail('invalid_image');
  let p = 8, data = 0, frames = 1, frameControls = 0, declaredAnimation = false, ended = false;
  while (p + 12 <= b.length) {
    const size = u32be(b, p), type = ascii(b, p + 4, 4), end = p + 12 + size;
    if (end > b.length || !/^[A-Za-z]{4}$/.test(type) || crc32(b, p + 4, p + 8 + size) !== u32be(b, p + 8 + size)) fail('invalid_image');
    if (type === 'IHDR' && p !== 8) fail('invalid_image');
    if (type === 'IDAT') data += size;
    if (type === 'acTL') { if (declaredAnimation || size !== 8 || data) fail('invalid_image'); frames = u32be(b, p + 8); dimensions(width, height, frames); declaredAnimation = true; }
    if (type === 'fcTL') { if (!declaredAnimation || size !== 26) fail('invalid_image'); const w=u32be(b,p+12),h=u32be(b,p+16),x=u32be(b,p+20),y=u32be(b,p+24); if(!w||!h||x+w>width||y+h>height)fail('invalid_image'); frameControls++; }
    if (type === 'IEND') { if (size !== 0 || !data || end !== b.length) fail('invalid_image'); ended = true; break; }
    p = end;
  }
  if (!ended || (declaredAnimation && frameControls !== frames)) fail('invalid_image');
  return { ...dimensions(width, height, frames), animated: declaredAnimation };
}
function gif(b) {
  if (b.length < 14) fail('invalid_image');
  const width = u16le(b, 6), height = u16le(b, 8); dimensions(width, height);
  let p = 13 + ((b[10] & 0x80) ? 3 * (2 ** ((b[10] & 7) + 1)) : 0), frames = 0, ended = false;
  function blocks() { let count = 0; while (p < b.length) { const size = b[p++]; if (!size) return count; if (p + size > b.length) fail('invalid_image'); p += size; count += size; } fail('invalid_image'); }
  while (p < b.length) {
    const type = b[p++];
    if (type === 0x3b) { ended = p === b.length; break; }
    if (type === 0x21) { if (p >= b.length) fail('invalid_image'); p++; blocks(); continue; }
    if (type !== 0x2c || p + 9 > b.length) fail('invalid_image');
    const x = u16le(b, p), y = u16le(b, p + 2), w = u16le(b, p + 4), h = u16le(b, p + 6), flags = b[p + 8]; p += 9;
    if (!w || !h || x + w > width || y + h > height) fail('invalid_image');
    if (flags & 0x80) p += 3 * (2 ** ((flags & 7) + 1));
    if (p >= b.length || b[p] < 2 || b[p] > 8) fail('invalid_image'); p++;
    if (!blocks()) fail('invalid_image'); frames++; dimensions(width, height, frames);
  }
  if (!ended || !frames) fail('invalid_image');
  return dimensions(width, height, frames);
}
function jpeg(b) {
  let p = 2, width, height, sawScan = false, ended = false;
  while (p < b.length) {
    if (b[p++] !== 255) fail('invalid_image'); while (b[p] === 255) p++;
    const marker = b[p++];
    if (marker === 0xd9) { ended = p === b.length; break; }
    if (marker === undefined || marker === 0 || marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7)) fail('invalid_image');
    if (p + 2 > b.length) fail('invalid_image'); const size = u16be(b, p);
    if (size < 2 || p + size > b.length) fail('invalid_image');
    if ([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)) {
      if (size < 8) fail('invalid_image'); const h = u16be(b, p + 3), w = u16be(b, p + 5), channels = b[p + 7];
      if (!channels || channels > 4 || size !== 8 + 3 * channels || (width && (width !== w || height !== h))) fail('invalid_image');
      width = w; height = h; dimensions(width, height);
    }
    p += size;
    if (marker === 0xda) {
      if (!width) fail('invalid_image'); sawScan = true;
      while (p < b.length) {
        if (b[p] !== 255) { p++; continue; }
        if (b[p + 1] === 0 || (b[p + 1] >= 0xd0 && b[p + 1] <= 0xd7)) { p += 2; continue; }
        break;
      }
    }
  }
  if (!ended || !sawScan || !width) fail('invalid_image'); return dimensions(width, height);
}
function webp(b) {
  if (b.length < 20 || u32le(b, 4) + 8 !== b.length) fail('invalid_image');
  let p = 12, width, height, bitWidth, bitHeight, frames = 0, animation = false, image = false;
  while (p + 8 <= b.length) {
    const type = ascii(b, p, 4), size = u32le(b, p + 4), data = p + 8, end = data + size;
    if (end + (size & 1) > b.length) fail('invalid_image');
    if (type === 'VP8X') {
      if (p !== 12 || size !== 10 || (b[data] & 0xc1) || b[data + 1] || b[data + 2] || b[data + 3]) fail('invalid_image');
      width = u24le(b, data + 4) + 1; height = u24le(b, data + 7) + 1; animation = Boolean(b[data] & 2); dimensions(width, height);
    } else if (type === 'VP8 ') {
      if (image || size < 10 || (b[data] & 1) || b[data + 3] !== 0x9d || b[data + 4] !== 1 || b[data + 5] !== 0x2a) fail('invalid_image');
      bitWidth = u16le(b, data + 6) & 0x3fff; bitHeight = u16le(b, data + 8) & 0x3fff; image = true;
    } else if (type === 'VP8L') {
      if (image || size < 5 || b[data] !== 0x2f || (b[data + 4] >> 5)) fail('invalid_image');
      bitWidth = 1 + b[data + 1] + ((b[data + 2] & 0x3f) << 8); bitHeight = 1 + (b[data + 2] >> 6) + (b[data + 3] << 2) + ((b[data + 4] & 15) << 10); image = true;
    } else if (type === 'ANMF') {
      if (!animation || !width || size < 16) fail('invalid_image');
      const x = 2 * u24le(b, data), y = 2 * u24le(b, data + 3), w = 1 + u24le(b, data + 6), h = 1 + u24le(b, data + 9);
      if (x + w > width || y + h > height) fail('invalid_image'); frames++; dimensions(width, height, frames);
    }
    p = end + (size & 1);
  }
  if (p !== b.length || (animation ? !frames || image : !image)) fail('invalid_image');
  if (!animation) { if (width && (width !== bitWidth || height !== bitHeight)) fail('invalid_image'); width = bitWidth; height = bitHeight; }
  return { ...dimensions(width, height, frames || 1), animated: animation };
}
export function decodeImageInput(source) {
  if (typeof source !== 'string') fail('empty_input');
  if (source.length > LIMITS.encodedChars) fail('input_limit');
  if (!source.replace(/[\t\n\f\r ]/g, '')) fail('empty_input');
  let payload = source.replace(/^[\t\n\f\r ]+|[\t\n\f\r ]+$/g, ''), declared = null;
  if (/^data:/i.test(payload)) {
    const match = /^data:([^;,]+);base64,/i.exec(payload); if (!match) fail('invalid_data_uri');
    declared = match[1].toLowerCase(); if (!['image/png','image/jpeg','image/gif','image/webp'].includes(declared)) fail('unsupported_format');
    payload = payload.slice(match[0].length);
  }
  const base64 = payload.replace(/[\t\n\f\r ]/g, '');
  if (!base64 || base64.length % 4) fail('invalid_base64');
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const padding=base64.endsWith('==')?2:base64.endsWith('=')?1:0;
  for(let i=0;i<base64.length-padding;i++)if(alphabet.indexOf(base64[i])<0)fail('invalid_base64');
  if ((base64.endsWith('==') && (alphabet.indexOf(base64.at(-3)) & 15)) || (base64.endsWith('=') && !base64.endsWith('==') && (alphabet.indexOf(base64.at(-2)) & 3))) fail('invalid_base64');
  const length = base64.length / 4 * 3 - (base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0);
  if (length > LIMITS.decodedBytes) fail('decoded_limit');
  let binary; try { binary = atob(base64); } catch { fail('invalid_base64'); }
  const bytes = new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i); let mime, format, size;
  if (bytes.length >= 8 && bytes[0] === 137 && ascii(bytes, 1, 3) === 'PNG' && bytes[4] === 13 && bytes[5] === 10 && bytes[6] === 26 && bytes[7] === 10) { mime = 'image/png'; format = 'PNG'; size = png(bytes); }
  else if (bytes[0] === 255 && bytes[1] === 216) { mime = 'image/jpeg'; format = 'JPEG'; size = jpeg(bytes); }
  else if (['GIF87a','GIF89a'].includes(ascii(bytes, 0, 6))) { mime = 'image/gif'; format = 'GIF'; size = gif(bytes); }
  else if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') { mime = 'image/webp'; format = 'WebP'; size = webp(bytes); }
  else fail('non_image');
  if (declared && declared !== mime) fail('mime_mismatch');
  return { bytes, mime, format, ...size, byteLength: bytes.length, base64 };
}
