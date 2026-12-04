import {Base64ImageError,LIMITS} from './core.mjs';
export class Base64ImageRunner {
  constructor({WorkerClass=globalThis.Worker,timeoutMs=LIMITS.timeoutMs}={}) { this.WorkerClass=WorkerClass;this.timeoutMs=timeoutMs;this.sequence=0;this.pending=null; }
  cancel() { this.pending?.finish(new Base64ImageError('cancelled')); }
  run(source) {
    this.cancel();
    if(typeof source!=='string')return Promise.reject(new Base64ImageError('empty_input'));
    if(source.length>LIMITS.encodedChars)return Promise.reject(new Base64ImageError('input_limit'));
    const id=++this.sequence;
    return new Promise((resolve,reject)=>{
      if(typeof this.WorkerClass!=='function') {reject(new Base64ImageError('worker_unavailable'));return;}
      let worker;try{worker=new this.WorkerClass(new URL('./worker.mjs',import.meta.url),{type:'module'});}catch{reject(new Base64ImageError('worker_unavailable'));return;}
      let done=false,timer;
      const finish=(error,result)=>{if(done)return;done=true;clearTimeout(timer);worker.onmessage=null;worker.onerror=null;worker.onmessageerror=null;try{worker.terminate();}catch{}if(this.pending?.id===id)this.pending=null;error?reject(error):resolve(result);};
      this.pending={id,finish};timer=setTimeout(()=>finish(new Base64ImageError('timeout')),this.timeoutMs);
      worker.onmessage=({data})=>{if(data?.id!==id)return;if(data.error)finish(new Base64ImageError(data.error.code));else if(data.result?.bytes instanceof Uint8Array)finish(null,data.result);else finish(new Base64ImageError('worker_error'));};
      worker.onerror=event=>{event.preventDefault?.();finish(new Base64ImageError('worker_error'));};
      worker.onmessageerror=()=>finish(new Base64ImageError('worker_error'));
      try{worker.postMessage({id,source});}catch{finish(new Base64ImageError('worker_error'));}
    });
  }
}
