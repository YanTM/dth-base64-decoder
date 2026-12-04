import {decodeImageInput,serializeError} from './core.mjs';
self.onmessage = ({data}) => {
  const {id,source} = data ?? {};
  try { const result = decodeImageInput(source); self.postMessage({id,result},[result.bytes.buffer]); }
  catch(error) { self.postMessage({id,error:serializeError(error)}); }
};
