/** Explicit, in-memory Colab → DTH transfer. User data never enters a URL. */
export const HANDOFF_VERSION = 1;
export const MAX_HANDOFF_BYTES = 8 * 1024 * 1024;
export const HANDOFF_TARGETS = Object.freeze(['url-decoder', 'regex-tester', 'image-to-base64']);
export const IMAGE_TYPES = Object.freeze(['image/png', 'image/jpeg', 'image/gif', 'image/webp']);
const encoder = new TextEncoder();
export class HandoffError extends Error {
  constructor(code, message) { super(message); this.name = 'HandoffError'; this.code = code; }
}
export function validateHandoffPayload(value) {
  if (!value || typeof value !== 'object' || !HANDOFF_TARGETS.includes(value.target)) throw new HandoffError('invalid_target', 'Choose a supported DTH tool.');
  const payload = { target: value.target };
  if (value.target === 'image-to-base64') {
    if (typeof value.base64 !== 'string' || !value.base64 || value.base64.length > MAX_HANDOFF_BYTES || value.base64.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value.base64) || !IMAGE_TYPES.includes(value.mime)) throw new HandoffError('invalid_image', 'Use a decoded PNG, JPEG, GIF or WebP image.');
    try { const binary = atob(value.base64); if (btoa(binary) !== value.base64 || binary.length > 6 * 1024 * 1024) throw new Error(); }
    catch { throw new HandoffError('invalid_image', 'The image data is invalid or too large to transfer.'); }
    payload.base64 = value.base64; payload.mime = value.mime;
    const extension = {'image/png':'png','image/jpeg':'jpg','image/gif':'gif','image/webp':'webp'}[value.mime];
    payload.filename = typeof value.filename === 'string' && /^[\w .()-]{1,100}$/.test(value.filename) ? value.filename : `decoded-image.${extension}`;
  } else {
    if (typeof value.text !== 'string' || !value.text.length) throw new HandoffError('empty_text', 'Decode some text before continuing.');
    payload.text = value.text;
    if (value.target === 'url-decoder') {
      try { const url = new URL(value.text); if (!['http:','https:'].includes(url.protocol) || value.text !== value.text.trim() || /[\u0000-\u0020\u007f]/.test(value.text) || encoder.encode(value.text).length > 1024*1024) throw new Error(); }
      catch { throw new HandoffError('invalid_url', 'The decoded result must be a complete HTTP or HTTPS URL.'); }
    }
  }
  // postMessage uses structured cloning, not JSON escaping. Measure actual data,
  // and allow the small fixed metadata envelope in addition to that data cap.
  const dataBytes=payload.target==='image-to-base64'?payload.base64.length:encoder.encode(payload.text).length;
  if (dataBytes > MAX_HANDOFF_BYTES) throw new HandoffError('too_large', 'This result is too large for the browser handoff. Download it and open it in the next tool.');
  return payload;
}
export function validateReceiverUrl(value) {
  let url; try { url = new URL(value); } catch { throw new HandoffError('invalid_receiver', 'The DTH destination URL is invalid.'); }
  const production = url.protocol === 'https:' && url.hostname === 'developertoolinghub.com' && !url.port;
  const local = ['http:','https:'].includes(url.protocol) && ['localhost','127.0.0.1','[::1]'].includes(url.hostname);
  if ((!production && !local) || url.username || url.password) throw new HandoffError('invalid_receiver', 'Results can only be sent to DTH or the local preview.');
  return url;
}
export function matchesHandoffMessage(event, { window: destination, origin, token, target, type }) {
  const data = event?.data;
  return event?.source === destination && event.origin === origin && data?.version === HANDOFF_VERSION && data.token === token && data.target === target && data.type === type;
}
/** Call directly from a user click so the browser can open the new tab. */
export async function continueOnDth(value, { receiverUrl='https://developertoolinghub.com/colab/continue/', timeoutMs=35000, signal }={}) {
  const payload=validateHandoffPayload(value), destination=validateReceiverUrl(receiverUrl);
  if (signal?.aborted) throw new HandoffError('cancelled','The result changed. Decode it again before continuing.');
  const random=new Uint8Array(16); crypto.getRandomValues(random);
  const token=Array.from(random,byte=>byte.toString(16).padStart(2,'0')).join('');
  destination.searchParams.set('tool',payload.target); destination.searchParams.set('utm_source','github'); destination.searchParams.set('utm_medium','referral'); destination.searchParams.set('utm_campaign','dth_base64_decoder'); destination.hash=`token=${token}`;
  return new Promise((resolve,reject)=>{
    let child=null,sent=false,done=false,timer,closedTimer;
    const cleanup=()=>{clearTimeout(timer);clearInterval(closedTimer);window.removeEventListener('message',receive);signal?.removeEventListener('abort',abort);};
    const finish=(error,result)=>{if(done)return;done=true;cleanup();error?reject(error):resolve(result);};
    const abort=()=>finish(new HandoffError('cancelled','The result changed. Decode it again before continuing.'));
    const receive=event=>{
      const common={window:child,origin:destination.origin,token,target:payload.target};
      if(matchesHandoffMessage(event,{...common,type:'dth-colab:ready'})){
        if(done||sent)return;sent=true;
        try{child.postMessage({type:'dth-colab:payload',version:HANDOFF_VERSION,token,payload},destination.origin);}catch{finish(new HandoffError('send_failed','The result could not be sent. Download it and open the next tool.'));}
      }else if(sent&&matchesHandoffMessage(event,{...common,type:'dth-colab:received'})){
        if(event.data.status==='prefilled')finish(null,{target:payload.target,status:'prefilled'});
      }else if(sent&&matchesHandoffMessage(event,{...common,type:'dth-colab:error'}))finish(new HandoffError('receiver_failed','The next tool could not load this result. Download it and open the tool manually.'));
    };
    window.addEventListener('message',receive);signal?.addEventListener('abort',abort,{once:true});
    try{child=window.open(destination.href,'_blank');}catch{}
    if(!child){finish(new HandoffError('popup_blocked','Allow this tool to open a new tab, then choose Continue again. Your decoded result is still here.'));return;}
    if(done)return;
    timer=setTimeout(()=>finish(new HandoffError('timeout','The site did not confirm loading your result. Keep this tab open, or download the result and open the next tool manually.')),Math.max(100,timeoutMs));
    closedTimer=setInterval(()=>{try{if(child.closed)finish(new HandoffError('closed','The next tab was closed before the result was loaded.'));}catch{}},500);
  });
}
