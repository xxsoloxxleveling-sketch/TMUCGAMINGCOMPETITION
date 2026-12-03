import { useEffect, useRef } from 'react'

type Verification = {
  render: (target: HTMLElement, options: Record<string,unknown>) => string
  remove: (id: string) => void
}
declare global { interface Window { turnstile?: Verification } }
let loader: Promise<Verification> | undefined
function load() {
  if (window.turnstile) return Promise.resolve(window.turnstile)
  if (!loader) loader = new Promise<Verification>((resolve,reject) => {
    const el = document.createElement('script')
    el.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    el.async = true
    el.onload = () => window.turnstile ? resolve(window.turnstile) : reject(Error())
    el.onerror = () => { el.remove(); reject(Error()) }
    document.head.appendChild(el)
  }).catch(err => {loader = undefined; throw err})
  return loader
}
export default function Turnstile({siteKey,onToken,onFailure}: {siteKey:string;onToken:(s:string)=>void;onFailure:()=>void}) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let active = true
    let id: string | undefined
    load().then(api => {
      if (!active || !box.current) return
      id = api.render(box.current, {sitekey:siteKey,theme:'light',size:'flexible',callback:onToken,
        'expired-callback':() => onToken(''), 'error-callback':() => {onToken(''); onFailure()} })
    }).catch(() => { if (active) onFailure() })
    return () => {active=false; if (id) window.turnstile?.remove(id)}
  },[siteKey,onToken,onFailure])
  return <div ref={box} className="turnstile-box" aria-label="Human verification"/>
}
