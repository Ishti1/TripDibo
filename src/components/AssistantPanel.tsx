"use client";
import ProfileAvatar from "@/components/ProfileAvatar";
import { useSession } from "next-auth/react";
import { useEffect, useRef, useState } from 'react';
import { Bot, Send, Sparkles, Route, Wallet, Package, Check, RefreshCw, Square, MessageCircle, Cloud, ChevronDown } from 'lucide-react';
import { Trip, useTripStore } from '@/store/useTripStore';
import type { AssistantMessage, AssistantProposal } from '@/lib/planning-types';
import { readChat, planningContext } from '@/lib/assistant';
import { money } from '@/lib/travel';
type Status={ready:boolean;configured:boolean;connected:boolean;model:string;message:string};
type Mode = 'chat' | 'plan' | 'maps';
export default function AssistantPanel({ trip, scope, threadId }: { trip?: Trip; scope?: string; threadId?: string }) {
  const { data: session } = useSession();
  const store=useTripStore();
  const tripId = scope ?? trip?.id ?? '';
  const messages=store.assistantMessages.filter(m=>m.tripId===tripId && m.threadId===threadId);
  const [mode, setMode] = useState<Mode>('chat');
  const [streamed, setStreamed] = useState('');
  const [input,setInput]=useState(''); const [busy,setBusy]=useState(false); const [error,setError]=useState('');
  const [status,setStatus]=useState<Status|null>(null); const [checking,setChecking]=useState(false);
  const controller=useRef<AbortController|null>(null); const scrollEnd=useRef<HTMLDivElement|null>(null);
  const context=planningContext({trip,bookings:store.bookings.filter(b=>b.tripId===trip?.id),itinerary:store.itinerary.filter(i=>i.tripId===trip?.id),expenses:store.expenses.filter(e=>e.tripId===trip?.id),packing:store.packingList.filter(p=>p.tripId===trip?.id)});
  useEffect(()=>{const c=new AbortController();fetch('/api/assistant',{signal:c.signal}).then(r=>r.json()).then(setStatus).catch(()=>{});return()=>{c.abort();controller.current?.abort();};},[]);
  useEffect(()=>{scrollEnd.current?.scrollIntoView({block:'nearest'});},[messages.length,busy,streamed]);
  async function checkStatus() {setChecking(true);try{const r=await fetch('/api/assistant');setStatus(await r.json());}catch{setError('Could not check the Gemini connection.');}finally{setChecking(false);}}
  async function send(value=input, requestMode=mode) {
    if(controller.current || !value.trim())return;
    if(status && !status.configured){setError(status.message);return;}
    setError('');setBusy(true);setInput('');
    const retry = messages.at(-1)?.role === 'user' && messages.at(-1)?.content === value.trim();
    const recent = retry ? messages.slice(0, -1) : messages;
    const history = requestMode === 'maps' ? [] : recent.slice(-5).map(m => {
      const draft = m.proposal;
      const summary = draft ? [
        ...draft.itinerary.map(p => [p.date, p.time, p.title, p.location].join(' ')),
        ...(draft.budget?.categories.map(c => c.name + ' ' + c.amount) ?? []),
        ...draft.packing,
      ].join(', ') : '';
      return { role: m.role, content: [m.content, summary].filter(Boolean).join('\n').slice(0, 2400) };
    });
    if (!retry) {
      store.addAssistantMessage({tripId,threadId,guideTripId:trip?.id,role:'user',content:value.trim()});
    }
    const abort=new AbortController();controller.current=abort;
    try{
      const requestContext = requestMode === 'plan' ? context : requestMode === 'maps' ? { trip: { destination: trip?.destination } } : { trip: context.trip };
      const response=await fetch('/api/assistant',{method:'POST',headers:{'Content-Type':'application/json'},signal:abort.signal,body:JSON.stringify({mode:requestMode, context:requestContext,messages:[...history,{role:'user',content:value.trim()}]})});
      if(!response.ok) throw new Error((await response.json()).error||'The assistant could not respond.');
      if (requestMode === 'chat') {
        const answer = await readChat(response, setStreamed);
        if (!abort.signal.aborted) store.addAssistantMessage({tripId,threadId,role:'assistant',content:answer});
        return;
      }
      const data=await response.json();
      const proposal=data.proposal as AssistantProposal;
      if (!abort.signal.aborted) store.addAssistantMessage({tripId,threadId,role:'assistant',content:proposal.answer,proposal,currency:trip?.currency||'BDT'});
    }catch(e){setError(e instanceof Error && e.name==='AbortError'?'Request stopped. Your saved plans have not changed.':e instanceof Error?e.message:'Could not reach the assistant.');setInput(value);}
    finally{setBusy(false);setStreamed('');controller.current=null;}
  }
  return <section className="assistant-panel">
    <div className="section-heading"><div><span className="eyebrow">A THOUGHTFUL TRAVEL COMPANION</span><h2><Sparkles size={22}/>Trip Guide</h2><p>Plan around what’s booked. Leave room for what’s next.</p></div><span className="privacy-chip"><Cloud size={13}/>Powered by Gemini</span></div>
    <div className="assistant-layout"><aside className="assistant-context"><span className="assistant-avatar"><Bot size={28}/></span><h3>Let’s make this<br/>a great trip.</h3><p>I can help shape your itinerary, build a budget, and prepare a packing list from your saved trip details.</p><div className="context-facts"><span><Route size={15}/>{context.itinerary.length} existing plans</span><span><Check size={15}/>{context.bookings.length} active bookings</span><span><Wallet size={15}/>{money(context.totals.knownCommitment,context.trip.currency)} known costs</span></div><details><summary>What the assistant sees <ChevronDown size={13}/></summary><p>Google Gemini receives your chat, trip dates, destination, traveler count, budget, itinerary, booking schedules and costs, expenses, and packing item names. Ticket files, PNRs, traveler names, and booking notes are excluded. Chat text is sent as written.</p></details><div className={`ai-connection ${status?.ready?'ready':''}`}><span/><strong>{status?.ready?'Gemini connected':status?'Setup needed':'Checking connection…'}</strong><button className="icon-button" disabled={checking} onClick={checkStatus} aria-label="Check AI connection"><RefreshCw size={14} className={checking?'spin':''}/></button></div><small>{status?.model || 'Gemini'}</small></aside>
    <div className="assistant-main">
      <div className="filter-tabs" role="group" aria-label="Guide mode">
        <button className={mode === 'chat' ? 'active' : ''} aria-pressed={mode === 'chat'} disabled={busy} onClick={() => setMode('chat')}>Ask Trip Guide</button>
        {trip && <button className={mode === 'plan' ? 'active' : ''} aria-pressed={mode === 'plan'} disabled={busy} onClick={() => setMode('plan')}>Draft for saved trip</button>}
        <button className={mode === 'maps' ? 'active' : ''} aria-pressed={mode === 'maps'} disabled={busy} onClick={() => setMode('maps')}>Find places · Google Maps</button>
        {scope && <button disabled={checking} onClick={checkStatus}>Check AI connection</button>}
      </div>
      {mode === 'maps' && <p className="assistant-footnote">Ask in English and include a city or neighborhood. Gemini uses Google Maps to find places.</p>}
      {status && !status.ready && <div className="ai-setup" role="status"><Cloud size={20}/><div><strong>{status.message}</strong>{!status.configured && <><p>Get a key from <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Google AI Studio</a>, add <code>GEMINI_API_KEY</code> to <code>.env.local</code>, and restart the app.</p><span>Keep your key on the server. Never paste it into chat.</span></>}<p>Use “Check AI connection” after updating setup.</p></div></div>}
      <div className="assistant-messages" aria-live="polite" aria-busy={busy}>
        {!messages.length && mode === 'plan' && trip && <div className="assistant-welcome"><MessageCircle size={31}/><h3>A little help, a better adventure.</h3><p>Tell me your interests, pace, and budget. I’ll use your bookings as the starting point.</p><div className="prompt-suggestions"><button disabled={busy||status?.configured===false} onClick={()=>send('Create a relaxed itinerary for the first three days of this trip, around my existing bookings.')}><Route size={18}/><strong>Shape my itinerary</strong><span>Work around booked stays and journeys</span></button><button disabled={busy||status?.configured===false} onClick={()=>send('Build a realistic total-trip budget in my trip currency for all travelers. Include existing expenses and unrecorded bookings exactly once, and show category estimates.')}><Wallet size={18}/><strong>Build my budget</strong><span>Know what’s booked and what’s left</span></button><button disabled={busy||status?.configured===false} onClick={()=>send('Review my saved bookings and itinerary for timing conflicts, missing details, and things I should prepare.')}><Check size={18}/><strong>Check my plans</strong><span>Spot gaps before departure</span></button></div></div>}
        {messages.map(m=><article className={`chat-message ${m.role}`} key={m.id}><div className="chat-author">{m.role==='assistant'?<Bot size={16}/>:<ProfileAvatar {...session?.user} className="tiny-avatar"/>}<strong>{m.role==='assistant'?'TripDibo':session?.user?.name?.trim() || session?.user?.email || 'You'}</strong></div><p>{m.content}</p>{m.proposal?.mapSources?.length ? <MapSources sources={m.proposal.mapSources}/> : trip && m.proposal && <Proposal message={m} trip={trip}/>}</article>)}
        {streamed && <article className="chat-message assistant"><div className="chat-author"><Bot size={16}/><strong>TripDibo</strong></div><p>{streamed}</p></article>}
        {busy && <div className="assistant-working"><span className="spinner"/><span>{mode === 'maps' ? 'Looking up places on Google Maps…' : mode === 'plan' ? 'Preparing your trip draft…' : 'Gemini is responding…'}</span><button className="button secondary" onClick={()=>controller.current?.abort()}><Square size={12}/>Stop</button></div>}
        <div ref={scrollEnd}/>
      </div>
      {error && <div className="assistant-error" role="alert">{error}</div>}
      <form className="assistant-compose" onSubmit={e=>{e.preventDefault();send();}}><label className="sr-only" htmlFor="assistant-input">Message Trip Guide</label><textarea id="assistant-input" maxLength={3000} rows={2} placeholder={mode === 'maps' ? "Find three local restaurants near a landmark…" : "Ask about destinations, itineraries, budgets, or packing…"} value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send();}}}/><button className="button primary" type="submit" disabled={busy||status?.configured===false||!input.trim()} aria-label="Send message"><Send size={17}/></button></form><p className="assistant-footnote">Chat and selected trip details are sent to Google Gemini. Suggestions are drafts with estimated costs; you choose what to save.</p>
    </div></div>
  </section>;
}
function MapSources({sources}:{sources:NonNullable<AssistantProposal['mapSources']>}) {
  return <div className="proposal-card" aria-label="Google Maps sources">
      {sources.map(source => <p key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer" style={{textDecoration:'underline'}}>{source.name} · <span translate="no" style={{whiteSpace:'nowrap'}}>Google Maps</span></a></p>)}
    </div>;
}
function Proposal({message,trip}:{message:AssistantMessage;trip:Trip}) {
  const store=useTripStore();const proposal=message.proposal!;
  const [feedback,setFeedback]=useState('');
  const sameCurrency=message.currency===(trip.currency||'BDT');
  function applyBudget() {
    const budget=proposal.budget;
    if(!budget || !sameCurrency)return;
    const current=useTripStore.getState();
    const latest=planningContext({trip,bookings:current.bookings.filter(b=>b.tripId===trip.id),expenses:current.expenses.filter(e=>e.tripId===trip.id)});
    if(budget.total<latest.totals.knownCommitment){setFeedback('Your known costs have increased beyond this draft. Ask for an updated budget.');return;}
    store.updateTrip(trip.id,{budget:budget.total,budgetPlan:budget});
    store.updateAssistantMessage(message.id,{appliedBudget:true});
    setFeedback('Budget saved. Your existing expenses are unchanged.');
  }
  function applyPlans() {
    if(!sameCurrency){setFeedback('The trip currency changed. Ask for a fresh plan first.');return;}
    const current=useTripStore.getState();
    if(proposal.itinerary.some(p=>!trip.startDate||p.date<trip.startDate||(trip.endDate&&p.date>trip.endDate))){setFeedback('Trip dates changed. Ask for an updated itinerary.');return;}
    let count=0;
    for(const p of proposal.itinerary) {
      if(current.itinerary.some(i=>i.tripId===trip.id&&i.title.toLowerCase()===p.title.toLowerCase()&&i.date===p.date&&i.time===p.time))continue;
      store.addItineraryItem({...p,tripId:trip.id,estimatedCost:money(p.estimatedCost,trip.currency)});count++;
    }
    store.updateAssistantMessage(message.id,{appliedItinerary:true});setFeedback(count+' new plans added. Existing matching plans were kept.');
  }
  return <div className="ai-proposals">
    {proposal.warnings.length>0&&<div className="proposal-notes">{proposal.warnings.map((w,i)=><p key={i}>{w}</p>)}</div>}
    {proposal.itinerary.length>0&&<div className="proposal-card"><header><Route size={17}/><h4>Itinerary draft</h4><span>{proposal.itinerary.length} plans</span></header>{proposal.itinerary.map((p,i)=><div className="proposed-plan" key={i}><span>{p.date}<strong>{p.time}</strong></span><div><strong>{p.title}</strong><p>{p.location} · {money(p.estimatedCost,trip.currency)} estimated</p>{p.notes&&<small>{p.notes}</small>}</div></div>)}<button className="button secondary" disabled={message.appliedItinerary||!sameCurrency} onClick={applyPlans}>{message.appliedItinerary?<Check size={15}/>:<PlusIcon/>}{message.appliedItinerary?'Added to itinerary':'Add these plans'}</button></div>}
    {proposal.budget&&<div className="proposal-card"><header><Wallet size={17}/><h4>Budget draft</h4><span>All travelers</span></header>{proposal.budget.categories.map((c,i)=><div className="proposed-budget" key={i}><div><strong>{c.name}</strong><p>{c.reason}</p></div><strong>{money(c.amount,proposal.budget!.currency)}</strong></div>)}<div className="budget-total"><span>Estimated total</span><strong>{money(proposal.budget.total,proposal.budget.currency)}</strong></div>{proposal.budget.assumptions.map((a,i)=><p key={i} className="proposal-assumption">{a}</p>)}<button className="button secondary" disabled={message.appliedBudget||!sameCurrency} onClick={applyBudget}>{message.appliedBudget?<Check size={15}/>:<Wallet size={15}/>} {message.appliedBudget?'Budget saved':'Use this budget'}</button></div>}
    {proposal.packing.length>0&&<div className="proposal-card"><header><Package size={17}/><h4>Packing suggestions</h4></header><ul>{proposal.packing.map(p=><li key={p}>{p}</li>)}</ul><button className="button secondary" disabled={message.appliedPacking} onClick={()=>{const current=useTripStore.getState().packingList;proposal.packing.filter(p=>!current.some(i=>i.tripId===trip.id&&i.title.toLowerCase()===p.toLowerCase())).forEach(title=>store.addPackingItem({tripId:trip.id,title,assignedTo:'You'}));store.updateAssistantMessage(message.id,{appliedPacking:true});setFeedback('Packing suggestions added. Existing matching items were skipped.');}}><Check size={15}/>{message.appliedPacking?'Added to packing list':'Add packing items'}</button></div>}
    {feedback&&<p className="proposal-feedback" role="status">{feedback}</p>}
    {!sameCurrency&&<p className="form-error">Trip currency changed. Request a fresh proposal before applying costs.</p>}
  </div>;
}
function PlusIcon(){return <span aria-hidden="true" style={{fontSize:18,lineHeight:1}}>+</span>;}
