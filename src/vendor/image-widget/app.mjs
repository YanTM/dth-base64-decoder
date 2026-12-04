import {Base64ImageRunner} from './runner.mjs';
import {Base64ImageError,LIMITS,SAMPLE_PNG,serializeError} from './core.mjs';
import {createI18n} from './locales.mjs';

const i18n=createI18n(location.search,document.documentElement.dataset.locale||''),{t}=i18n;i18n.apply(document);
const $=id=>document.getElementById(id),input=$('base64-input'),preview=$('image-preview');
const runner=new Base64ImageRunner(),exportButtons=[$('copy-data-uri-btn'),$('download-image-btn')];
let revision=0,running=false,output=null,pendingImage=null,liveUrl=null,inputReported=false,inputOrigin='manual';
const downloadUrls=new Map();
function emit(type,payload={}){
  if(window.parent===window)return;
  const message={source:'dev-tooling-hub',version:1,type:`tool:${type}`,toolId:'base64-to-image',payload};
  try{if(typeof window.__dthEmit==='function')window.__dthEmit(message);else window.parent.postMessage(message,location.origin);}catch{}
}
function status(text,state=''){$('status').textContent=text;$('status').dataset.state=state;}
function busy(value){running=value;$('decode-btn').disabled=value;$('cancel-btn').hidden=!value;$('result-panel').setAttribute('aria-busy',String(value));}
function revoke(url){try{URL.revokeObjectURL(url);}catch{}}
function clearOutput(){
  output=null;exportButtons.forEach(button=>{button.disabled=true;});$('result-content').hidden=true;preview.replaceChildren();
  if(liveUrl){revoke(liveUrl);liveUrl=null;}
  for(const[url,timer]of downloadUrls){clearTimeout(timer);revoke(url);}downloadUrls.clear();
  $('data-uri-output').value='';for(const id of ['image-format','image-mime','image-dimensions','image-bytes'])$(id).textContent='';
  $('animation-note').hidden=true;$('result-badge').textContent=t('notDecoded');$('export-status').textContent='';
}
function invalidate(event){
  if(!inputReported&&event?.isTrusted===true&&event.type==='input'&&input.value.trim()){
    inputReported=true;emit('input',{action:'input_started',source_type:'manual'});
  }
  if(event)inputOrigin='manual';
  revision++;runner.cancel();pendingImage?.cancel();busy(false);clearOutput();status(t('changed'));
}
function currentOutput(){if(!output)return null;if(output.source!==input.value){invalidate();return null;}return output;}
function stillCurrent(request,token){return token===revision&&output===request&&Boolean(currentOutput());}
function browserDecode(result){
  return new Promise((resolve,reject)=>{
    let url,image,done=false,timer;
    const request={cancel:()=>finish(new Base64ImageError('cancelled'))};
    function finish(error){
      if(done)return;done=true;clearTimeout(timer);if(pendingImage===request)pendingImage=null;
      if(image){image.onload=null;image.onerror=null;}
      if(error){image?.removeAttribute('src');if(url)revoke(url);reject(error);}else resolve({url,image,blob});
    }
    let blob;
    try{blob=new Blob([result.bytes],{type:result.mime});url=URL.createObjectURL(blob);image=new Image();}catch{finish(new Base64ImageError('image_decode_error'));return;}
    pendingImage=request;timer=setTimeout(()=>finish(new Base64ImageError('timeout')),LIMITS.timeoutMs);
    image.onload=async()=>{
      try{
        if(typeof image.decode==='function')await image.decode();if(done)return;
        const width=image.naturalWidth,height=image.naturalHeight;
        if(!width||!height||width>LIMITS.dimension||height>LIMITS.dimension)throw new Base64ImageError('image_dimensions');
        if(width*height*result.frames>LIMITS.pixels)throw new Base64ImageError('pixel_limit');
        const matches=width===result.width&&height===result.height;
        const orientedJpeg=result.mime==='image/jpeg'&&width===result.height&&height===result.width;
        if(!matches&&!orientedJpeg)throw new Base64ImageError('dimension_mismatch');
        finish();
      }catch(error){finish(error instanceof Base64ImageError?error:new Base64ImageError('image_decode_error'));}
    };
    image.onerror=()=>finish(new Base64ImageError('image_decode_error'));image.src=url;
  });
}
async function decode(event){
  const cause=event?.isTrusted===true?{action:'decode',source_type:inputOrigin==='sample'&&input.value===`data:image/png;base64,${SAMPLE_PNG}`?'sample':event.type==='keydown'?'keyboard':'manual'}:null;
  invalidate();const token=revision,source=input.value;busy(true);status(t('running'));if(cause)emit('action',cause);
  let decodedPreview;
  try{
    const result=await runner.run(source);if(token!==revision)return;
    if(source!==input.value){invalidate();return;}
    decodedPreview=await browserDecode(result);
    if(token!==revision||source!==input.value){revoke(decodedPreview.url);if(token===revision)invalidate();return;}
    const uri=`data:${result.mime};base64,${result.base64}`;
    decodedPreview.image.id='decoded-image';decodedPreview.image.alt=t('previewAlt');decodedPreview.image.className='ym-hide-content ph-no-capture';decodedPreview.image.setAttribute('data-clarity-mask','true');decodedPreview.image.setAttribute('data-private','true');
    preview.replaceChildren(decodedPreview.image);liveUrl=decodedPreview.url;
    $('image-format').textContent=result.format;$('image-mime').textContent=result.mime;
    $('image-dimensions').textContent=t('dimensionsValue',{width:decodedPreview.image.naturalWidth,height:decodedPreview.image.naturalHeight});
    $('image-bytes').textContent=t('bytesValue',{value:result.byteLength.toLocaleString(i18n.locale)});
    $('data-uri-output').value=uri;$('animation-note').hidden=!result.animated;
    output={source,result,uri,blob:decodedPreview.blob};$('result-content').hidden=false;exportButtons.forEach(button=>{button.disabled=false;});$('result-badge').textContent=t('done');status(t('completed'),'success');
    if(cause)emit('result',{...cause,success:true,status:'completed'});
  }catch(error){
    if(token!==revision)return;if(source!==input.value){invalidate();return;}
    if(decodedPreview?.url&&decodedPreview.url!==liveUrl)revoke(decodedPreview.url);clearOutput();
    const safe=serializeError(error);if(safe.code==='cancelled'){status(t('cancelledHelp'));$('result-badge').textContent=t('cancelled');}
    else{status(i18n.error(safe),'error');$('result-badge').textContent=t('noResult');if(cause)emit('error',{...cause,success:false,error_type:safe.code});}
  }finally{if(token===revision)busy(false);}
}
function cancel(){if(!running)return;invalidate();$('result-badge').textContent=t('cancelled');status(t('cancelledHelp'));}
function fallbackCopy(text){
  const node=document.createElement('textarea');node.value=text;node.setAttribute('readonly','');node.className='ym-hide-content ym-disable-keys ph-no-capture';node.setAttribute('data-clarity-mask','true');node.style.position='fixed';node.style.left='-9999px';document.body.append(node);
  try{node.select();return document.execCommand?.('copy')===true;}catch{return false;}finally{node.remove();}
}
async function copy(event){
  const request=currentOutput();if(!request||$('copy-data-uri-btn').disabled)return;const token=revision,trusted=event?.isTrusted===true;
  $('export-status').textContent=t('copying');let copied=false;
  try{if(typeof navigator.clipboard?.writeText==='function'){await navigator.clipboard.writeText(request.uri);copied=true;}}catch{}
  if(!stillCurrent(request,token))return;if(!copied)copied=fallbackCopy(request.uri);if(!stillCurrent(request,token))return;
  $('export-status').textContent=t(copied?'copied':'copyFailed');
  if(trusted)emit(copied?'export':'error',copied?{action:'copy_data_uri',output_type:'clipboard',success:true}:{action:'copy_data_uri',output_type:'clipboard',success:false,error_type:'clipboard_unavailable'});
}
function download(event){
  const request=currentOutput();if(!request||$('download-image-btn').disabled)return;const trusted=event?.isTrusted===true;let url,anchor;
  try{
    url=URL.createObjectURL(request.blob);anchor=document.createElement('a');anchor.href=url;anchor.download=`decoded-image.${{PNG:'png',JPEG:'jpg',GIF:'gif',WebP:'webp'}[request.result.format]}`;document.body.append(anchor);anchor.click();
    $('export-status').textContent=t('downloaded');if(trusted)emit('export',{action:'download_image',output_type:'download',success:true,status:'download_requested'});
    const timer=setTimeout(()=>{revoke(url);downloadUrls.delete(url);},1000);downloadUrls.set(url,timer);
  }catch{if(url)revoke(url);$('export-status').textContent=t('downloadFailed');if(trusted)emit('error',{action:'download_image',output_type:'download',success:false,error_type:'download_unavailable'});}
  finally{anchor?.remove();}
}
input.addEventListener('input',invalidate);
input.addEventListener('change',event=>{if(currentOutput()?.source!==input.value)invalidate(event);});
input.addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&event.key==='Enter'){event.preventDefault();if(!running)void decode(event);}});
$('decode-btn').addEventListener('click',event=>{void decode(event);});$('cancel-btn').addEventListener('click',cancel);
$('load-example-btn').addEventListener('click',()=>{invalidate();input.value=`data:image/png;base64,${SAMPLE_PNG}`;inputOrigin='sample';status(t('prepared'));});
$('clear-btn').addEventListener('click',()=>{invalidate();input.value='';inputOrigin='manual';status(t('initial'));input.focus();});
$('preview-background').addEventListener('change',event=>{preview.dataset.background=['checker','light','dark'].includes(event.target.value)?event.target.value:'checker';});
$('copy-data-uri-btn').addEventListener('click',event=>{void copy(event);});$('download-image-btn').addEventListener('click',download);
$('theme-button').addEventListener('click',()=>{if($('theme-button').dataset.tdlThemeBridge==='true')return;const theme=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=theme;document.documentElement.dataset.siteTheme=theme;document.documentElement.style.colorScheme=theme;});
window.addEventListener('pagehide',()=>{invalidate();status(t('initial'));});
clearOutput();emit('ready');
