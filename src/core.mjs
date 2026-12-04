/** Strict browser-local Base64 decoding. No network, DOM, storage or evaluation. */
const STANDARD = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const ASCII_SPACE = /[\t\n\v\f\r ]/g;
const TOKEN = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

export class Base64DecodeError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'Base64DecodeError';
    this.code = code;
  }
}
function fail(code, message) { throw new Base64DecodeError(code, message); }
function checkedLimit(value, name) {
  if (!Number.isSafeInteger(value) || value < 0) fail('invalid_options', `${name} must be a non-negative safe integer.`);
  return value;
}
function parseDataUri(source) {
  const comma = source.indexOf(',');
  if (comma < 0) fail('invalid_data_uri', 'The Data URI needs a comma before its Base64 data.');
  const parts = source.slice(5, comma).split(';');
  if (parts.length < 2 || parts.pop().toLowerCase() !== 'base64') fail('invalid_data_uri', 'Use a Base64 Data URI ending its header with ;base64,.');
  const mediaType = parts.shift();
  const mimeParts = mediaType.split('/');
  if (mediaType && (mimeParts.length !== 2 || !mimeParts.every(part => TOKEN.test(part)))) fail('invalid_data_uri', 'The Data URI media type must have the form type/subtype.');
  for (const parameter of parts) {
    const equals = parameter.indexOf('=');
    if (equals < 1 || !TOKEN.test(parameter.slice(0, equals)) || !parameter.slice(equals + 1) || /[\x00-\x20\x7f,]/.test(parameter.slice(equals + 1))) fail('invalid_data_uri', 'The Data URI contains an invalid media-type parameter.');
  }
  return { payload: source.slice(comma + 1), mime: mediaType ? mediaType.toLowerCase() : 'text/plain' };
}
function decodeBytes(canonical, byteLength) {
  const bytes = new Uint8Array(byteLength);
  let offset = 0;
  for (let i = 0; i < canonical.length; i += 4) {
    const a = STANDARD.indexOf(canonical[i]);
    const b = STANDARD.indexOf(canonical[i + 1]);
    const c = canonical[i + 2] === '=' ? 0 : STANDARD.indexOf(canonical[i + 2]);
    const d = canonical[i + 3] === '=' ? 0 : STANDARD.indexOf(canonical[i + 3]);
    const bits = (a << 18) | (b << 12) | (c << 6) | d;
    if (offset < byteLength) bytes[offset++] = (bits >>> 16) & 255;
    if (offset < byteLength) bytes[offset++] = (bits >>> 8) & 255;
    if (offset < byteLength) bytes[offset++] = bits & 255;
  }
  return bytes;
}
function classifyText(bytes) {
  let text;
  try { text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes); }
  catch { return { text: null, isUtf8: false, kind: 'binary', url: null }; }
  const candidate = text.trim();
  if (/^https?:\/\//i.test(candidate) && !/[\x00-\x20\x7f]/.test(candidate)) {
    try {
      const parsed = new URL(candidate);
      if ((parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.hostname) return { text, isUtf8: true, kind: 'url', url: candidate };
    } catch { /* Non-URLs remain ordinary UTF-8 text. */ }
  }
  return { text, isUtf8: true, kind: 'text', url: null };
}

/** Decode standard/URL-safe Base64 or a Base64 Data URI; report normalization. */
export function decodeBase64(source, options = {}) {
  if (typeof source !== 'string') fail('invalid_input', 'Base64 input must be text.');
  if (!options || typeof options !== 'object') fail('invalid_options', 'Decoder options must be an object.');
  const { alphabet = 'auto', maxInputChars = 8 * 1024 * 1024, maxDecodedBytes = 6 * 1024 * 1024 } = options;
  if (!['auto', 'standard', 'url-safe'].includes(alphabet)) fail('invalid_options', 'Choose auto, standard or url-safe as the Base64 alphabet.');
  checkedLimit(maxInputChars, 'maxInputChars'); checkedLimit(maxDecodedBytes, 'maxDecodedBytes');
  if (source.length > maxInputChars) fail('input_limit', `Input exceeds the ${maxInputChars.toLocaleString('en-US')}-character limit.`);
  const normalizations = [];
  const outer = source.replace(/^[\t\n\v\f\r ]+|[\t\n\v\f\r ]+$/g, '');
  let payload = outer, mime = null;
  if (/^data:/i.test(outer)) {
    ({ payload, mime } = parseDataUri(outer));
    normalizations.push('The Data URI header was removed; its media type is metadata only.');
  }
  const compact = payload.replace(ASCII_SPACE, '');
  if (compact.length !== payload.length || outer.length !== source.length) normalizations.push('ASCII whitespace was ignored.');
  if (!compact) fail('empty_input', 'Paste Base64 data or choose an encoded text file first.');
  if (/[^A-Za-z0-9+/_=\-]/.test(compact)) fail('invalid_character', 'Input contains a character outside the Base64 alphabet. Only ASCII whitespace is ignored.');
  const hasStandard = /[+/]/.test(compact), hasUrlSafe = /[-_]/.test(compact);
  if (hasStandard && hasUrlSafe) fail('mixed_alphabet', 'Standard (+ /) and URL-safe (- _) Base64 characters are mixed.');
  if ((alphabet === 'standard' && hasUrlSafe) || (alphabet === 'url-safe' && hasStandard)) fail('alphabet_mismatch', 'The input does not match the selected Base64 alphabet.');
  const detectedAlphabet = hasUrlSafe ? 'url-safe' : hasStandard ? 'standard' : alphabet === 'auto' ? 'compatible' : alphabet;
  const firstPadding = compact.indexOf('=');
  const unpadded = firstPadding < 0 ? compact : compact.slice(0, firstPadding);
  const padding = compact.length - unpadded.length;
  if (firstPadding >= 0 && (!/^={1,2}$/.test(compact.slice(firstPadding)) || compact.length % 4 !== 0)) fail('invalid_padding', 'Padding must be one or two = signs at the end of a complete four-character group.');
  const remainder = unpadded.length % 4;
  if (remainder === 1) fail('invalid_length', 'A Base64 payload cannot have one character in its final group.');
  const requiredPadding = remainder === 2 ? 2 : remainder === 3 ? 1 : 0;
  if (padding && padding !== requiredPadding) fail('invalid_padding', 'The number of padding characters does not match the Base64 payload.');
  const standardPayload = unpadded.replace(/-/g, '+').replace(/_/g, '/');
  if ((remainder === 2 && (STANDARD.indexOf(standardPayload.at(-1)) & 15) !== 0) || (remainder === 3 && (STANDARD.indexOf(standardPayload.at(-1)) & 3) !== 0)) fail('noncanonical_bits', 'The final Base64 character has non-zero unused bits. Check the encoded data instead of guessing a correction.');
  const byteLength = Math.floor(unpadded.length * 6 / 8);
  if (byteLength > maxDecodedBytes) fail('decoded_limit', `Decoded data exceeds the ${maxDecodedBytes.toLocaleString('en-US')}-byte limit.`);
  if (!padding && requiredPadding) normalizations.push('Missing Base64 padding was restored.');
  if (hasUrlSafe) normalizations.push('URL-safe Base64 was normalized to standard Base64.');
  const base64 = standardPayload + '='.repeat(requiredPadding);
  const bytes = decodeBytes(base64, byteLength);
  return { bytes, base64, alphabet: detectedAlphabet, mime, byteLength, normalizations, ...classifyText(bytes) };
}
