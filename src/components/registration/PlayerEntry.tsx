import { useCallback, useEffect, useRef, useState, type FormEvent, type RefObject } from 'react'
import { available, formatFee, lineUp, type EventConfig } from '../../lib/publicEvent'
import { prepareReceipt } from './receipt'
import Turnstile from './Turnstile'
import { referralFee, validStudentReference } from '../../../shared/referralPricing'

type Props = {
  config: EventConfig; slug: string; onGame: (slug: string) => void
  selectRef: RefObject<HTMLSelectElement | null>
  loadError: boolean; reload: () => void
}
type Result = {reference:string; game:string; payment_status:string}
function send(body: FormData, progress:(pct:number)=>void, submitted:()=>void): Promise<Result> {
  return new Promise((resolve,reject) => {
    const req = new XMLHttpRequest()
    req.open('POST','/api/register')
    req.timeout = 60000
    const networkError = () => reject(Error('The connection was interrupted. Your form is still here. Verify again and retry to recover your registration reference.'))
    req.onerror = networkError
    req.ontimeout = networkError
    req.upload.onprogress = e => {if (e.lengthComputable) progress(Math.round(100 * e.loaded/e.total))}
    req.upload.onload = submitted
    req.onload = () => {
      let data
      try {data = JSON.parse(req.responseText)} catch {networkError();return}
      if (req.status >= 200 && req.status < 300 && data.reference) resolve(data)
      else reject(Error(data.message || 'Registration could not be completed. Please try again.'))
    }
    req.send(body)
  })
}
export default function PlayerEntry({config,slug,onGame,selectRef,loadError,reload}:Props) {
  const {settings,games} = config
  const game = games.find(g => g.slug === slug)
  const accepting = games.some(g => available(settings,g))
  const open = available(settings,game)
  const [affiliation,setAffiliation] = useState('')
  const [referenceStudent,setReferenceStudent] = useState('')
  const [token,setToken] = useState('')
  const [widget,setWidget] = useState(0)
  const [failure,setFailure] = useState('')
  const [phase,setPhase] = useState('')
  const [result,setResult] = useState<Result|null>(null)
  const [copied,setCopied] = useState('')
  const [retryWidget,setRetryWidget] = useState(false)
  const key = useRef('')
  const sending = useRef(false)
  const success = useRef<HTMLDivElement>(null)
  const failedVerification = useCallback(() => {setRetryWidget(true); setFailure('Human verification could not load. Check your connection and retry verification.')},[])
  useEffect(() => {key.current='';setFailure('')},[slug])
  useEffect(() => {if (result) success.current?.focus()},[result])
  const idLabel = settings.id_mode === 'full_cnic' ? 'Full CNIC number' : settings.id_mode === 'partial_cnic' ? 'Last four digits of CNIC' : 'Student ID'
  const discount = referralFee(game?.fee_pkr ?? null, settings.tmuc_referral_fee_pkr)
  const fee = discount !== null && validStudentReference(referenceStudent) ? discount : game?.fee_pkr
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (sending.current || !game || !open) return
    if (!token) {setFailure('Complete human verification before submitting.');return}
    const form = e.currentTarget
    const data = new FormData(form)
    const reference = String(data.get('referral') ?? '').trim()
    if (reference && !validStudentReference(reference)) {setFailure('Enter the name of the TMUC student referring you, or leave it blank.');return}
    const file = data.get('receipt')
    if (!(file instanceof File) || !file.size) {setFailure('Choose a payment screenshot.');return}
    const cnicPhoto = data.get('cnic_photo')
    sending.current = true
    setFailure('')
    setPhase('Preparing attachments…')
    try {
      const [image,photo] = await Promise.all([
        prepareReceipt(file),
        cnicPhoto instanceof File && cnicPhoto.size ? prepareReceipt(cnicPhoto,'CNIC photo') : null,
      ])
      data.set('receipt',image)
      if (photo) data.set('cnic_photo',photo)
      else data.delete('cnic_photo')
      data.set('game_id',game.id)
      data.set('fee_pkr',String((reference ? discount : null) ?? game.fee_pkr))
      data.set('id_mode',settings.id_mode)
      data.set('privacy_notice',settings.privacy_notice || '')
      data.set('easypaisa_number',settings.easypaisa_number || '')
      data.set('account_holder',settings.account_holder || '')
      data.set('turnstile_token',token)
      data.set('idempotency_key',key.current ||= crypto.randomUUID())
      data.set('team_members',JSON.stringify(data.getAll('member').map(v => String(v).trim())))
      data.delete('member')
      setPhase('Uploading attachments…')
      const receipt = await send(data,pct => setPhase('Uploading attachments · ' + pct + '%'),() => setPhase('Submitting registration…'))
      setResult({...receipt,game:game.name})
      form.reset()
      setReferenceStudent('')
      key.current = ''
    } catch (err) {
      setFailure(err instanceof Error ? err.message : 'Registration could not be completed.')
    } finally {
      setToken(''); setWidget(n => n+1); sending.current=false; setPhase('')
    }
  }
  async function copyNumber() {
    try { await navigator.clipboard.writeText(settings.easypaisa_number || '');setCopied('Copied') }
    catch {setCopied('Select and copy the number above.')}
  }
  return <section className="cet-entry cet-wrap" id="registration" aria-labelledby="entry-title">
    <p className="cet-kicker"><span className="mini-steps" aria-hidden="true"/>Registration</p>
    <h2 id="entry-title">Player entry</h2><p className="entry-intro">Register your player profile and secure your place in CET Gaming League.</p>
    {result ? <div className="entry-success" role="status" tabIndex={-1} ref={success}><p className="cet-kicker">Player receipt</p><h3>Registration received</h3><dl>
      <div><dt>Registration reference</dt><dd>{result.reference}</dd></div><div><dt>Game</dt><dd>{result.game}</dd></div><div><dt>Payment status</dt><dd>{result.payment_status === 'verified' ? 'Verified' : result.payment_status === 'rejected' ? 'Rejected' : 'Pending verification'}</dd></div></dl>
      <p>{result.payment_status === 'verified' ? 'The organiser has verified your payment and confirmed your entry.' : result.payment_status === 'rejected' ? 'The organiser rejected this payment. Contact the organiser with your reference.' : 'The organiser will confirm your tournament spot after verifying your Easypaisa transaction.'} Save your reference for enquiries.</p>
      <button className="cet-button" onClick={() => {setResult(null);onGame('');setAffiliation('');setReferenceStudent('')}}>Back to entry</button></div> :
    <form onSubmit={submit} onChange={() => {if (!sending.current) {key.current='';setFailure('')}}}>
      {!accepting && <div className="entry-notice" role="status"><strong>Registration closed</strong><span>{loadError ? 'Live registration settings are unavailable.' : 'Entry and payment are currently closed.'}</span>{loadError && <button onClick={reload} type="button">Refresh status</button>}</div>}
      <div className="entry-columns"><div className="entry-panel">
        <div className="panel-heading"><span aria-hidden="true">P1</span><h3>Player profile</h3></div>
        <label className="reg-label">Game selection<select ref={selectRef} value={slug} required disabled={Boolean(phase)} onChange={e => onGame(e.target.value)}>
          <option value="">Select your game</option>{lineUp.map(g => <option key={g.slug} value={g.slug}>{g.name}</option>)}</select></label>
        <fieldset disabled={!open || Boolean(phase)} className="entry-fields">
          <label className="reg-label">Full name<input required name="full_name" autoComplete="name" maxLength={100}/></label>
          <label className="reg-label">Email address (optional)<input type="email" name="email" autoComplete="email" maxLength={254}/></label>
          <label className="reg-label">{idLabel}{settings.id_mode !== 'student_id' ? ' (optional)' : ''}<input name="identification" required={settings.id_mode==='student_id'} autoComplete="off" minLength={settings.id_mode==='student_id'?2:4} maxLength={settings.id_mode==='student_id'?40:settings.id_mode==='partial_cnic'?4:15}
            inputMode={settings.id_mode==='student_id'?'text':'numeric'} pattern={settings.id_mode==='partial_cnic'?'[0-9]{4}':settings.id_mode==='full_cnic'?'[0-9]{13}|[0-9]{5}\\-[0-9]{7}\\-[0-9]':undefined}/>
          {settings.id_mode === 'full_cnic' && <small>Enter 13 digits, with or without hyphens.</small>}</label>
          {settings.id_mode === 'full_cnic' && <label className="reg-label">CNIC photo (optional)<input type="file" name="cnic_photo" accept="image/jpeg,image/png"/><small>If you choose to provide a CNIC photo, upload a clear JPG or PNG of the front, up to 2 MB after compression.</small></label>}
          <label className="reg-label">Mobile number (required)<input required type="tel" name="phone" autoComplete="tel" maxLength={24}/></label>
          <label className="reg-label">University affiliation<select required name="university_affiliation" value={affiliation} onChange={e => setAffiliation(e.target.value)}>
            <option value="">Select affiliation</option><option value="tmuc">TMUC Abbottabad</option><option value="other">Another university or college</option><option value="none">No university affiliation</option></select></label>
          {affiliation==='other' && <label className="reg-label">Institution name<input required name="university_name" maxLength={160}/></label>}
          {discount !== null && <label className="reg-label">TMUC student reference <small>(optional)</small>
            <input name="referral" value={referenceStudent} onChange={event => setReferenceStudent(event.target.value)} autoComplete="off" maxLength={100}/>
            <small>Enter the referring student’s name with their permission to claim the PKR {discount.toLocaleString('en-PK')} rate. The organiser will verify the reference.</small>
          </label>}
          {game?.team_size && game.team_size>1 ? <><label className="reg-label">Team name<input required name="team_name" maxLength={80}/></label>
            {Array.from({length:game.team_size-1},(_,i) => <label key={i} className="reg-label">Teammate {i+1} full name<input required name="member" maxLength={100}/></label>)}</>:null}
        </fieldset>
      </div><div className="entry-panel payment-panel">
        <div className="panel-heading"><span aria-hidden="true">PKR</span><h3>Pay with Easypaisa</h3></div>
        <dl className="fee-summary"><div><dt>Selected game</dt><dd>{game?.name || 'Choose a game'}</dd></div><div><dt>Amount to pay</dt><dd aria-live="polite">{game ? formatFee({...game,fee_pkr:fee ?? null}) : '—'}</dd></div></dl>
        {open && <><div className="payment-account"><small>Account holder</small><strong>{settings.account_holder}</strong><small>Easypaisa number</small><strong>{settings.easypaisa_number}</strong>
          <button type="button" onClick={copyNumber}>Copy number</button><span role="status">{copied}</span></div>
          <ol className="payment-steps"><li>Open Easypaisa and send the exact registration fee to the account above.</li><li>Enter your transaction ID and upload a clear payment screenshot.</li><li>Submit your registration and wait for organiser verification.</li></ol></>}
        {!open && <p className="payment-hint">{!slug && accepting ? 'Select a game to see its payment details.' : 'Please wait until registration opens before sending a payment.'}</p>}
        <fieldset disabled={!open || Boolean(phase)} className="entry-fields">
          <label className="reg-label">Easypaisa transaction ID<input required name="transaction_id" autoComplete="off" minLength={6} maxLength={32} pattern="[A-Za-z0-9\-]{6,32}" title="Enter 6 to 32 letters, numbers or hyphens."/></label>
          <label className="reg-label">Payment screenshot<input required type="file" name="receipt" accept="image/jpeg,image/png"/><small>JPG or PNG. Larger screenshots are compressed to 2 MB when possible.</small></label>
          {open && <details className="form-privacy"><summary>Read the registration privacy notice</summary><p>{settings.privacy_notice}</p></details>}
          <label className="reg-consent"><input required name="consent" type="checkbox" value="true"/><span>I have read the privacy notice and consent to the use of my information for tournament registration and payment verification.</span></label>
        </fieldset>
        {open && settings.turnstile_site_key && <Turnstile key={widget} siteKey={settings.turnstile_site_key} onToken={setToken} onFailure={failedVerification}/>}
        {retryWidget && open && <button type="button" className="cet-text-link" onClick={() => {setWidget(n => n+1);setRetryWidget(false);setFailure('');setToken('')}}>Retry verification</button>}
        {failure && <p className="entry-error" role="alert">{failure}</p>}
        <div aria-live="polite" className="entry-status">{phase}</div>
        <button className="cet-button form-submit" type="submit" disabled={!open || Boolean(phase)}>{phase ? 'Please wait…' : 'Submit registration'}</button>
      </div></div>
    </form>}
  </section>
}

