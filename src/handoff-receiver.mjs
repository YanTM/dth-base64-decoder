import {HANDOFF_VERSION,validateHandoffPayload,HANDOFF_TARGETS} from './handoff.mjs';
export const TOOL_PATHS=Object.freeze({
  'url-decoder':'/tool-apps/url-decoder/index.html?lang=en&theme=dark',
  'regex-tester':'/tool-apps/regex-tester/index.html?lang=en&theme=dark',
  'image-to-base64':'/tool-apps/image-to-base64/index.html?lang=en&theme=dark',
});
const TOOL_NAMES={'url-decoder':'URL Decoder','regex-tester':'Regex Tester','image-to-base64':'Image to Base64'};
export function receiverSession(locationValue){
  const url=new URL(locationValue),target=url.searchParams.get('tool'),token=new URLSearchParams(url.hash.slice(1)).get('token');
  return HANDOFF_TARGETS.includes(target)&&/^[a-f0-9]{32}$/.test(token||'')?{target,token}:null;
}
export function isOpenerPayload(event,opener,session){
  return Boolean(opener&&session&&event?.source===opener&&event.data?.type==='dth-colab:payload'&&event.data.version===HANDOFF_VERSION&&event.data.token===session.token);
}
function waitForCondition(check,{timeoutMs=10000,errorMessage='The next tool did not finish loading.'}={}){
  return new Promise((resolve,reject)=>{
    const started=Date.now();
    const checkNow=()=>{try{const value=check();if(value){clearInterval(timer);resolve(value);return;}}catch(error){clearInterval(timer);reject(error);return;}if(Date.now()-started>timeoutMs){clearInterval(timer);reject(new Error(errorMessage));}};
    const timer=setInterval(checkNow,40);checkNow();
  });
}
/** Populate the existing native tool and retain its normal input behavior. */
export async function prefillNativeTool(frame,value){
  const payload=validateHandoffPayload(value);
  const doc=await waitForCondition(()=>frame.contentDocument?.readyState==='complete'&&frame.contentDocument),view=frame.contentWindow;
  if(payload.target==='image-to-base64'){
    const field=doc.getElementById('file-input');if(!field)throw new Error('Image file input was not found.');
    const binary=atob(payload.base64),bytes=Uint8Array.from(binary,character=>character.charCodeAt(0));
    const file=new view.File([bytes],payload.filename,{type:payload.mime}),files=new view.DataTransfer();files.items.add(file);field.files=files.files;
    field.dispatchEvent(new view.Event('change',{bubbles:true}));
    await waitForCondition(()=>{
      const error=doc.getElementById('error-message');if(error&&!error.hidden&&error.textContent.trim())throw new Error('The image tool rejected this file.');
      const output=doc.getElementById('output-text'),image=doc.getElementById('preview-image');
      return field.files?.[0]?.size===bytes.byteLength&&output?.value===`data:${payload.mime};base64,${payload.base64}`&&image?.complete&&image.naturalWidth>0;
    },{errorMessage:'The image tool did not confirm a current image preview.'});
    return{target:payload.target,status:'prefilled'};
  }
  const field=doc.getElementById(payload.target==='url-decoder'?'url-input':'testInput');if(!field)throw new Error('The tool input was not found.');
  field.value=payload.text;field.dispatchEvent(new view.Event('input',{bubbles:true}));field.dispatchEvent(new view.Event('change',{bubbles:true}));
  if(field.value!==payload.text)throw new Error('The tool did not retain the transferred text.');
  return{target:payload.target,status:'prefilled'};
}
export function startReceiver(){
  const session=receiverSession(location.href),status=document.getElementById('handoff-status'),name=document.getElementById('tool-name'),frame=document.getElementById('native-tool'),note=document.getElementById('next-instruction'),openerWindow=window.opener;
  history.replaceState(null,'',location.pathname+location.search);
  if(!session||!openerWindow){status.textContent='Open this page using Continue from the DTH Base64 Decoder. Your result is transferred directly between the two browser tabs.';status.dataset.state='error';return;}
  name.textContent=TOOL_NAMES[session.target];frame.title=TOOL_NAMES[session.target];
  let consumed=false,senderOrigin='*',readyTimer,deadlineTimer,resizeObserver;
  const send=(type,extra={})=>{try{openerWindow.postMessage({type,version:HANDOFF_VERSION,token:session.token,target:session.target,...extra},senderOrigin);}catch{}};
  const receive=async event=>{
    if(consumed||!isOpenerPayload(event,openerWindow,session))return;
    consumed=true;senderOrigin=event.origin==='null'?'*':event.origin;clearInterval(readyTimer);clearTimeout(deadlineTimer);
    try{
      const payload=validateHandoffPayload(event.data.payload);if(payload.target!==session.target)throw new Error('Destination mismatch.');
      status.textContent='Loading your decoded result into the tool…';frame.hidden=false;
      await new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(new Error('The tool could not be loaded.')),12000);
        frame.addEventListener('load',()=>{clearTimeout(timer);resolve();},{once:true});
        frame.src=TOOL_PATHS[session.target];
      });
      const result=await prefillNativeTool(frame,payload);
      status.textContent='Your decoded result is loaded in the tool below.';status.dataset.state='success';
      note.textContent=session.target==='url-decoder'?'Choose Decode / Parse to inspect the URL, its query parameters and encoding layers. The tool does not visit the decoded address.':session.target==='regex-tester'?'Your decoded text is in Test String. Choose a pattern to find, extract or replace the values you need.':'Your original decoded image is ready. Choose HTML <img> or CSS url() to get a snippet for your page.';note.hidden=false;
      const fit=()=>{try{frame.style.height=`${Math.max(720,frame.contentDocument.documentElement.scrollHeight+12)}px`;}catch{}};fit();
      if(typeof ResizeObserver==='function'){resizeObserver=new ResizeObserver(fit);resizeObserver.observe(frame.contentDocument.body);}
      send('dth-colab:received',result);
    }catch{status.textContent='The result could not be loaded. Return to the decoder, download or copy the result, and open the tool manually.';status.dataset.state='error';send('dth-colab:error',{code:'load_failed'});}
    finally{window.removeEventListener('message',receive);}
  };
  window.addEventListener('message',receive);
  const ready=()=>{if(!consumed)send('dth-colab:ready');};
  readyTimer=setInterval(ready,300);
  deadlineTimer=setTimeout(()=>{if(consumed)return;clearInterval(readyTimer);window.removeEventListener('message',receive);status.textContent='No result arrived. Return to the decoder and choose Continue again.';status.dataset.state='error';},30000);
  ready();
  window.addEventListener('pagehide',()=>{clearInterval(readyTimer);clearTimeout(deadlineTimer);resizeObserver?.disconnect();window.removeEventListener('message',receive);},{once:true});
}
if(typeof window!=='undefined'&&typeof document!=='undefined'&&document.getElementById('handoff-status'))startReceiver();
