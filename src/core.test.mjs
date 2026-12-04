import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeBase64, Base64DecodeError } from './core.mjs';
function expectCode(source, code, options) {
  assert.throws(() => decodeBase64(source, options), error => error instanceof Base64DecodeError && error.code === code && Boolean(error.message));
}
test('RFC 4648 non-empty vectors decode exactly, padded and unpadded', () => {
  for (const [text, encoded] of [['f','Zg=='],['fo','Zm8='],['foo','Zm9v'],['foob','Zm9vYg=='],['fooba','Zm9vYmE='],['foobar','Zm9vYmFy']]) {
    for (const variant of [encoded, encoded.replace(/=+$/, '')]) {
      const result = decodeBase64(variant);
      assert.equal(result.text, text); assert.equal(result.base64, encoded);
      assert.equal(result.isUtf8, true); assert.equal(result.kind, 'text');
      assert.equal(result.byteLength, text.length); assert.deepEqual(result.bytes, new TextEncoder().encode(text));
    }
  }
});
test('UTF-8 multilingual text, emoji and BOM are preserved', () => {
  const text = '\uFEFFHello — Привет — नमस्ते — 日本語 — 🌍', encoded = Buffer.from(text).toString('base64');
  assert.equal(decodeBase64(encoded).text, text);
  assert.deepEqual(decodeBase64(encoded).bytes, new Uint8Array(Buffer.from(text)));
});
test('all 256 byte values round-trip without replacing non-UTF-8 sequences', () => {
  const bytes = Uint8Array.from({ length: 256 }, (_, i) => i), encoded = Buffer.from(bytes).toString('base64'), result = decodeBase64(encoded);
  assert.deepEqual(result.bytes, bytes); assert.equal(result.base64, encoded);
  assert.equal(result.isUtf8, false); assert.equal(result.text, null); assert.equal(result.kind, 'binary');
});
test('auto detects URL-safe alphabet and reports normalization', () => {
  const result = decodeBase64('-_8');
  assert.deepEqual(result.bytes, Uint8Array.of(251,255)); assert.equal(result.alphabet, 'url-safe'); assert.equal(result.base64, '+/8='); assert.equal(result.normalizations.length, 2);
  assert.equal(decodeBase64('Zm9v').alphabet, 'compatible');
  assert.equal(decodeBase64('Zm9v', { alphabet:'standard' }).alphabet, 'standard');
  assert.equal(decodeBase64('Zm9v', { alphabet:'url-safe' }).alphabet, 'url-safe');
  expectCode('-_8=', 'alphabet_mismatch', { alphabet:'standard' });
  expectCode('+/8=', 'alphabet_mismatch', { alphabet:'url-safe' });
  expectCode('+-8=', 'mixed_alphabet');
});
test('ASCII whitespace is ignored, Unicode whitespace and percent escapes are rejected', () => {
  const result = decodeBase64(' \tZ\ng\v=\f=\r ');
  assert.equal(result.text, 'f'); assert.ok(result.normalizations.includes('ASCII whitespace was ignored.'));
  for (const source of ['Zg==\u00A0', 'Zg%3D%3D', 'Zg==\u200B']) expectCode(source, 'invalid_character');
});
test('strict padding rejects malformed groups and non-zero unused bits', () => {
  for (const source of ['Zg=', 'Zg===', 'Z=g=', '=Zg=', 'Zm9v=', 'Zg==AA==', '====', 'AA===']) expectCode(source, 'invalid_padding');
  for (const source of ['A','AAAAA']) expectCode(source, 'invalid_length');
  for (const source of ['Zh==','Zh','Zm9=','Zm9','/x==','__9=']) expectCode(source, 'noncanonical_bits');
  assert.deepEqual(decodeBase64('AA==').bytes, Uint8Array.of(0));
  assert.deepEqual(decodeBase64('AAA=').bytes, Uint8Array.of(0,0));
  assert.deepEqual(decodeBase64('AAAA').bytes, Uint8Array.of(0,0,0));
});
test('Data URI metadata is parsed without fetching or executing content', () => {
  const result = decodeBase64('data:text/plain;charset=UTF-8;base64,SGVsbG8=');
  assert.equal(result.mime, 'text/plain'); assert.equal(result.text, 'Hello');
  assert.equal(decodeBase64('DATA:TEXT/PLAIN;BASE64,SGVsbG8=').mime, 'text/plain');
  assert.equal(decodeBase64('data:;base64,SGVsbG8=').mime, 'text/plain'); assert.equal(decodeBase64('SGVsbG8=').mime, null);
  const html = '<script>alert(1)</script>';
  assert.equal(decodeBase64('data:text/html;base64,' + Buffer.from(html).toString('base64')).text, html);
  for (const source of ['data:text/plain,SGVsbG8=','data:text/plain;base64','data:not-a-mime;base64,SGVsbG8=','data:text/plain;;base64,SGVsbG8=','data:text/plain;bad;base64,SGVsbG8=','data:text/plain;name=;base64,SGVsbG8=','data:text/plain;base64;charset=UTF-8,SGVsbG8=']) expectCode(source, 'invalid_data_uri');
});
test('only a whole http(s) URL is classified as URL and exact content is preserved', () => {
  const url = 'https://example.com/a%2fb?x=1&x=2#part', result = decodeBase64(Buffer.from('  ' + url + '\n').toString('base64'));
  assert.equal(result.kind, 'url'); assert.equal(result.url, url); assert.equal(result.text, '  ' + url + '\n');
  for (const value of ['javascript:alert(1)','ftp://example.com/file','https://','See https://example.com','https://example.com\nsecond line','https://example.com/a b']) {
    const decoded = decodeBase64(Buffer.from(value).toString('base64')); assert.equal(decoded.kind, 'text'); assert.equal(decoded.url, null);
  }
});
test('input and decoded limits include headers and whitespace', () => {
  expectCode(' Zg== ', 'input_limit', { maxInputChars:5 }); expectCode('data:;base64,Zg==', 'input_limit', { maxInputChars:4 });
  expectCode('Zm9v', 'decoded_limit', { maxDecodedBytes:2 }); expectCode('AA==', 'decoded_limit', { maxDecodedBytes:0 });
  assert.equal(decodeBase64('Zm9v', { maxInputChars:4,maxDecodedBytes:3 }).text, 'foo');
});
test('empty, non-text input and unsupported options have explicit errors', () => {
  for (const source of ['', ' \r\n\t ', 'data:;base64,']) expectCode(source, 'empty_input');
  for (const source of [null,undefined,42,new Uint8Array([1])]) expectCode(source, 'invalid_input');
  expectCode('Zg==','invalid_options',{alphabet:'guess'}); expectCode('Zg==','invalid_options',{maxInputChars:-1});
  expectCode('Zg==','invalid_options',{maxDecodedBytes:Infinity}); expectCode('Zg==','invalid_options',null);
});
test('byte corpus round-trips for every tail length with either alphabet', () => {
  for (let length = 1; length <= 257; length++) {
    const bytes = Uint8Array.from({ length }, (_, i) => (i * 73 + length * 19) % 256), standard = Buffer.from(bytes).toString('base64');
    const urlSafe = standard.replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
    assert.deepEqual(decodeBase64(standard).bytes,bytes); assert.deepEqual(decodeBase64(urlSafe).bytes,bytes);
  }
});
