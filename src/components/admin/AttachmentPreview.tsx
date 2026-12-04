import { useEffect, useId, useRef, useState } from "react";
import type { AdminCall } from "./DemoRegistrations";

export default function AttachmentPreview({label,route,call}: {
  label:string; route:string; call:AdminCall;
}) {
  const [image,setImage]=useState<Blob|null>(null);
  const [url,setUrl]=useState("");
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState("");
  const heading=useId();
  const dialog=useRef<HTMLDialogElement>(null);

  useEffect(()=>{
    if(!image) { setUrl(""); return; }
    const objectUrl=URL.createObjectURL(image);
    setUrl(objectUrl);
    return ()=>URL.revokeObjectURL(objectUrl);
  },[image]);

  async function load() {
    setError("");
    setLoading(true);
    try {
      const photo=await (await call(route)).blob();
      if(!["image/png","image/jpeg"].includes(photo.type) || !photo.size) throw Error("This image could not be displayed.");
      setImage(photo);
    } catch(reason) {
      setError(reason instanceof Error ? reason.message : "The image could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  return <article className="attachment" aria-labelledby={heading} aria-busy={loading}>
    <h4 id={heading}>{label}</h4>
    {image && url ? <>
      <button type="button" className="attachment-preview" onClick={()=>dialog.current?.showModal()} aria-label={`Enlarge ${label}`}>
        <img src={url} alt={label}/><span>Enlarge image ↗</span>
      </button>
      <button type="button" className="secondary" onClick={()=>setImage(null)}>Hide image</button>
      <dialog ref={dialog} className="attachment-dialog" aria-label={label}>
        <form method="dialog" className="row between"><strong>{label}</strong><button type="submit" className="secondary" autoFocus>Close</button></form>
        <img src={url} alt={label}/>
      </dialog>
    </> : <button type="button" className="secondary" aria-label={`View ${label}`} disabled={loading} onClick={()=>void load()}>{loading ? "Loading image…" : "View image"}</button>}
    {error&&<p role="alert">{error}</p>}
  </article>;
}
