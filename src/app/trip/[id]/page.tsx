"use client";
import { Suspense, useEffect, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ArrowUpRight, CalendarDays, MapPin, Users, Plus, Plane, Hotel, Coffee, Compass, Wallet, Check, Package, Trash2, ThumbsUp, Lightbulb, Route, Pencil, X, Ticket, Bot, Share2, Globe } from 'lucide-react';
import { Expense, ItineraryItem, Trip, TripSharedState, useTripStore } from '@/store/useTripStore';
import type { BudgetPlan } from '@/lib/planning-types';
import { buildCommunityPayload } from '@/lib/community-trips';
import toast from 'react-hot-toast';
import BookingsPanel from '@/components/BookingsPanel';
import AssistantPanel from '@/components/AssistantPanel';
import { removeTicket } from '@/lib/ticket-files';
import TopbarUser from '@/components/TopbarUser';
import Modal from '@/components/Modal';
import TripForm from '@/components/TripForm';
import { dateLabel, localDate, money, tripStatus } from '@/lib/travel';
import { currencies } from '@/lib/currencies';
import { getSharedTrip, getTripInvitationStatus, joinSharedTrip, listTripJoinRequests, reviewTripJoinRequest } from '@/app/actions/trip';
import { useSession } from 'next-auth/react';

type Tab = 'itinerary' | 'expenses' | 'packing' | 'ideas' | 'bookings' | 'assistant';
type FormKind = Exclude<Tab,'bookings'|'assistant'> | 'delete' | 'requests' | null;
const categoryIcons = { activity: Compass, food: Coffee, transport: Plane, hotel: Hotel };

export default function TripPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <Suspense fallback={<div className="loading-state">Loading trip…</div>}>
      <TripPageContent key={id} />
    </Suspense>
  );
}

function TripPageContent() {
  const { id } = useParams<{ id: string }>(); const router = useRouter();
  const searchParams = useSearchParams();
  const shouldAutoJoin = searchParams.get('join') === '1';
  const store = useTripStore(); const trip = store.trips.find(t => t.id === id);
  const mergeSharedTrip = useTripStore(s => s.mergeSharedTrip);
  const { data: session, status: sessionStatus } = useSession();
  const userId = session?.user?.email || 'guest';
  const accountId = session?.user?.id;
  const [access, setAccess] = useState<'loading' | 'joined' | 'open' | 'full' | 'pending' | 'declined' | 'missing' | 'error'>('loading');
  const [isTripOwner, setIsTripOwner] = useState(false);
  const [joining, setJoining] = useState(false);
  const [requests, setRequests] = useState<Awaited<ReturnType<typeof listTripJoinRequests>> | null>(null);
  const [reviewing, setReviewing] = useState(false);

  const hydrateFromCloudTrip = (cloudTrip: NonNullable<Awaited<ReturnType<typeof getSharedTrip>>>) => {
    const mappedTrip: Trip = {
      id: cloudTrip.id,
      title: cloudTrip.title,
      destination: cloudTrip.destination,
      dates: cloudTrip.dates,
      startDate: cloudTrip.startDate || undefined,
      endDate: cloudTrip.endDate || undefined,
      members: cloudTrip.members,
      image: cloudTrip.image,
      description: cloudTrip.description || undefined,
      currency: cloudTrip.currency || 'BDT',
      budget: cloudTrip.budget ?? undefined,
      budgetPlan: (cloudTrip.budgetPlan as BudgetPlan | null) || undefined,
      favorite: cloudTrip.favorite,
    };
    const sharedState =
      cloudTrip.sharedState && typeof cloudTrip.sharedState === 'object'
        ? (cloudTrip.sharedState as TripSharedState)
        : null;
    mergeSharedTrip(mappedTrip, sharedState);
    setIsTripOwner(cloudTrip.userId === accountId);
    setAccess('joined');
  };

  useEffect(() => {
    if (!accountId) return;
    let active = true;
    async function load() {
      try {
        const cloudTrip = await getSharedTrip(id);
        if (!active) return;
        if (cloudTrip) {
          hydrateFromCloudTrip(cloudTrip);
        } else if (shouldAutoJoin) {
          const result = await joinSharedTrip(id, false);
          if (!active) return;
          if (result.status === 'joined') hydrateFromCloudTrip(result.trip);
          else setAccess(result.status);
        } else {
          const invitation = await getTripInvitationStatus(id);
          if (active) setAccess(invitation);
        }
      } catch {
        if (active) setAccess('error');
      }
    }
    void load();
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, accountId, shouldAutoJoin, mergeSharedTrip]);

  async function handleExplicitJoin() {
    setJoining(true);
    try {
      const result = await joinSharedTrip(id);
      if (result.status === 'joined') {
        hydrateFromCloudTrip(result.trip);
        toast.success('You joined this trip!');
      } else {
        setAccess(result.status);
      }
    } catch {
      toast.error('Could not join this trip. Make sure you are signed in.');
    } finally {
      setJoining(false);
    }
  }

  const plans = store.itinerary.filter(i => i.tripId === id).sort((a,b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  const allExpenses = store.expenses.filter(e => e.tripId === id);
  const allPacking = store.packingList.filter(p => p.tripId === id);
  const ideas = store.ideas.filter(i => i.tripId === id);
  const allBookings = store.bookings.filter(b => b.tripId === id);
  
  const [tab, setTab] = useState<Tab>('itinerary'); const [modal, setModal] = useState<FormKind>(null); const [editing, setEditing] = useState(false);
  async function openJoinRequests() {
    setModal('requests');
    setRequests(null);
    try { setRequests(await listTripJoinRequests(id)); }
    catch { toast.error('Could not load join requests.'); setModal(null); }
  }

  async function decideJoinRequest(requesterId: string, approve: boolean) {
    setReviewing(true);
    try {
      const members = await reviewTripJoinRequest(id, requesterId, approve);
      if (members !== null) useTripStore.setState(state => ({
        trips: state.trips.map(item => item.id === id ? { ...item, members } : item),
      }));
      setRequests(current => current?.filter(request => request.requesterId !== requesterId) ?? null);
      toast.success(members === null ? 'This request has already been reviewed.' : approve ? 'Traveler added to the trip.' : 'Request declined.');
    } catch { toast.error('Could not review this request. Try again.'); }
    finally { setReviewing(false); }
  }
  const [subTab, setSubTab] = useState<string>('common');
  
  const expenses = allExpenses.filter(e => (e.ownerId || 'common') === subTab);
  const packing = allPacking.filter(p => (p.ownerId || 'common') === subTab);
  const bookings = allBookings.filter(b => (b.ownerId || 'common') === subTab);

  const getSubTabs = () => {
    let items: { ownerId?: string }[] = [];
    if (tab === 'packing') items = allPacking;
    else if (tab === 'expenses') items = allExpenses;
    else if (tab === 'bookings') items = allBookings;
    else return [];
    
    const owners = new Set(items.map(i => i.ownerId || 'common'));
    owners.delete('common');
    const tabs = ['common'];
    if (userId !== 'guest') {
       tabs.push(userId);
       owners.delete(userId);
    }
    return [...tabs, ...Array.from(owners)];
  };
  const activeSubTabs = getSubTabs();
  const canEdit = subTab === 'common' || subTab === userId;

  const [expensePer, setExpensePer] = useState<'group'|'person'>('group');
  const [editPlanId, setEditPlanId] = useState<string | null>(null);
  const [spendingModal, setSpendingModal] = useState(false);
  const [publishModal, setPublishModal] = useState(false);
  const [publishLocation, setPublishLocation] = useState('');
  const [publishSummary, setPublishSummary] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [publishedId, setPublishedId] = useState<string | null>(null);
  const [notice, setNotice] = useState(''); const [day, setDay] = useState('all');

  useEffect(() => {
    fetch(`/api/community-trips?sourceTripId=${encodeURIComponent(id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.trips?.[0]?.id) setPublishedId(data.trips[0].id);
      })
      .catch(() => {});
  }, [id]);
  const [form, setForm] = useState({ title: '', titles: [''], date: '', time: '10:00', category: 'activity', location: '', estimatedCost: '', amount: '', person: 'You', description: '' });
  const packed = packing.filter(p => p.isCompleted).length;
  if (sessionStatus === 'loading' || (accountId && access === 'loading')) return <div className="loading-state">Loading trip…</div>;
  if (!accountId && (shouldAutoJoin || !trip)) return <div className="not-found"><h1>Sign in to open this trip</h1><Link className="button primary" href={`/login?callbackUrl=${encodeURIComponent(`/trip/${id}?join=1`)}`}>Sign in</Link></div>;
  if (accountId && ['open', 'full', 'pending', 'declined', 'error'].includes(access)) {
    const messages = {
      open: 'Join to view the trip and plan with the group.',
      full: 'This trip has reached its planned traveler count. Ask the trip owner to add you.',
      pending: 'Your request is waiting for the trip owner to review it.',
      declined: 'The trip owner declined your request.',
      error: 'The trip could not be loaded. Refresh the page to try again.',
    };
    return <div className="not-found"><Compass size={40}/><h1>{access === 'pending' ? 'Request sent' : 'Shared trip'}</h1>
      <p className="muted">{messages[access as keyof typeof messages]}</p>
      {access !== 'declined' && access !== 'error' && <button className="button primary" disabled={joining} onClick={handleExplicitJoin}>
        {joining ? 'Checking…' : access === 'full' ? 'Request to join' : access === 'pending' ? 'Check approval' : 'Join this trip'}
      </button>}
    </div>;
  }
  if (!trip || (accountId && access !== 'joined' && (access !== 'missing' || shouldAutoJoin))) return <div className="not-found"><Compass size={40}/><h1>This adventure isn’t here.</h1><Link className="button primary" href="/">Back to Trip Board</Link></div>;
  const membersCount = Math.max(1, trip.members || 1);
  const getSplitDivisor = (e: Expense) => Math.max(1, e.splitCount || membersCount);
  const getPersonalShare = (e: Expense) => (e.expensePer === 'person' ? e.amount : e.amount / getSplitDivisor(e));
  const getGroupShare = (e: Expense) => (e.expensePer === 'person' ? e.amount * membersCount : e.amount);
  const total = expenses.reduce((sum, e) => sum + getPersonalShare(e), 0);
  const groupTotal = expenses.reduce((sum, e) => sum + getGroupShare(e), 0);
  const currency = trip.currency || 'BDT'; const budget = trip.budget || 0;
  const days = [...new Set(plans.map(p => p.date))];
  function openForm(kind: FormKind) { setEditPlanId(null); setForm({ title: '', titles: [''], date: trip?.startDate || localDate(), time: '10:00', category: 'activity', location: trip?.destination || '', estimatedCost: '', amount: '', person: 'You', description: '' }); setModal(kind); }
  function save(e: React.FormEvent) {
    e.preventDefault(); 
    if (modal === 'packing') {
      const validTitles = form.titles.map(i => i.trim()).filter(Boolean);
      if (!validTitles.length) return;
      validTitles.forEach(t => store.addPackingItem({ tripId: id, title: t, assignedTo: form.person.trim() || 'You', ownerId: subTab === 'common' ? 'common' : subTab }));
    } else {
      if (!form.title.trim()) return;
      if (modal === 'itinerary') { const data = { tripId: id, title: form.title.trim(), date: form.date, time: form.time, category: form.category as ItineraryItem['category'], location: form.location.trim(), estimatedCost: form.estimatedCost.trim() || 'Not estimated' }; if (editPlanId) store.updateItineraryItem(editPlanId, data); else store.addItineraryItem(data); }
      if (modal === 'expenses') { const amount = Number(form.amount); if (!Number.isFinite(amount) || amount <= 0) return; store.addExpense({ tripId: id, title: form.title.trim(), amount, paidBy: form.person.trim() || 'You', date: form.date, expensePer, ownerId: subTab === 'common' ? 'common' : subTab }); }
      if (modal === 'ideas') store.addIdea({ tripId: id, title: form.title.trim(), description: form.description.trim(), author: form.person.trim() || 'You' });
    }
    setModal(null); setNotice('Added to your adventure.');
  }

  function cloneFromCommon() {
    if (tab === 'packing') {
      const commonItems = allPacking.filter(p => (p.ownerId || 'common') === 'common');
      commonItems.forEach(p => store.addPackingItem({ tripId: id, title: p.title, assignedTo: p.assignedTo, category: p.category, ownerId: userId }));
      toast.success("Copied common packing list to your tab!");
    } else if (tab === 'expenses') {
      const commonItems = allExpenses.filter(e => (e.ownerId || 'common') === 'common');
      commonItems.forEach(e => store.addExpense({ tripId: id, title: e.title, amount: e.amount, paidBy: e.paidBy, category: e.category, date: e.date, expensePer: e.expensePer, splitCount: e.splitCount, ownerId: userId }));
      toast.success("Copied common expenses to your tab!");
    } else if (tab === 'bookings') {
      toast.error("Cloning bookings is not supported yet.");
    }
  }
  async function handlePublishTrip(e: React.FormEvent) {
    e.preventDefault();
    if (!trip) return;
    if (!session?.user) {
      toast.error('Please sign in to publish your trip.');
      router.push('/login');
      return;
    }
    setPublishing(true);
    try {
      const payload = buildCommunityPayload({
        trip,
        itinerary: plans,
        expenses: allExpenses.filter((exp) => (exp.ownerId || 'common') === 'common'),
        packingList: allPacking.filter((p) => (p.ownerId || 'common') === 'common'),
        authorName: session.user.name || session.user.email?.split('@')[0] || 'Traveler',
        destinationOverride: publishLocation.trim() || trip.destination,
        summary: publishSummary,
      });
      const res = await fetch('/api/community-trips', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not publish trip.');
      setPublishedId(data.trip.id);
      setPublishModal(false);
      toast.success(`Published under "${data.trip.destination}"! Travelers searching for it will now see it in Discover.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not publish trip.');
    } finally {
      setPublishing(false);
    }
  }

  async function handleUnpublishTrip() {
    if (!publishedId) return;
    setPublishing(true);
    try {
      const res = await fetch(`/api/community-trips?id=${encodeURIComponent(publishedId)}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Could not remove published trip.');
      setPublishedId(null);
      setPublishModal(false);
      toast.success('Removed from public Discover.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not unpublish trip.');
    } finally {
      setPublishing(false);
    }
  }

  const openPublishModal = () => {
    setPublishLocation(trip.destination || '');
    setPublishSummary(trip.description || '');
    setPublishModal(true);
  };

  const commonExpensesForPublish = allExpenses.filter((e) => (e.ownerId || 'common') === 'common');
  const commonPackingForPublish = Array.from(
    new Set(allPacking.filter((p) => (p.ownerId || 'common') === 'common').map((p) => p.title.trim()).filter(Boolean))
  );
  const publishGroupTotal = commonExpensesForPublish.reduce((sum, e) => sum + getGroupShare(e), 0);
  const publishPersonalTotal = commonExpensesForPublish.reduce((sum, e) => sum + getPersonalShare(e), 0);

  const icons = { itinerary: Route, expenses: Wallet, packing: Package, ideas: Lightbulb, bookings: Ticket, assistant: Bot };
  const counts = { itinerary: plans.length, expenses: expenses.length, packing: packing.length, ideas: ideas.length, bookings: bookings.length, assistant: 0 };
  const tabLabels = { itinerary: 'Itinerary', expenses: 'Budget & expenses', packing: 'Packing list', ideas: 'Ideas board', bookings: 'Bookings & tickets', assistant: 'Trip Guide' };
  const addLabels = { itinerary: 'Add a plan', expenses: 'Add expense', packing: 'Add an item', ideas: 'Add an idea' };
  return <main className="dashboard detail-page">
    <div className="topbar"><div className="breadcrumb"><Link href="/">Trip Board</Link><span>/</span><strong>Trip planner</strong></div><div className="topbar-actions"><label className="today" style={{ gap: '6px' }} title="Trip currency"><span className="sr-only">Currency</span><select aria-label="Change trip currency" value={currency} onChange={e => store.updateTrip(id, { currency: e.target.value })} style={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '6px', padding: '4px 8px', fontSize: '11px', fontWeight: 600, color: 'var(--ink)', cursor: 'pointer' }}>{currencies.map(c => <option key={c.code} value={c.code}>{c.code}</option>)}</select></label><span className="today"><CalendarDays size={14}/>{new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span><button className="button secondary" style={{ padding: '6px 12px', minHeight: 'auto', fontSize: '11px' }} onClick={openPublishModal} title="Publish itinerary, costs & essentials to Discover"><Globe size={14}/>{publishedId ? 'Published' : 'Publish to Discover'}</button><button className="icon-button" onClick={() => { navigator.clipboard.writeText(new URL(`/trip/${encodeURIComponent(id)}?join=1`, window.location.origin).href); toast.success("Share link copied to clipboard!"); }} aria-label="Share trip" title="Share with friends"><Share2 size={17} /></button>{isTripOwner && <button className="button secondary" onClick={openJoinRequests}><Users size={15}/>Join requests</button>}{(isTripOwner || !accountId) && <button className="icon-button" onClick={() => setModal('delete')} aria-label="Delete trip"><Trash2 size={17}/></button>}<TopbarUser /></div></div>
    <section className="detail-hero" style={{ backgroundImage: `url(${trip.image})` }}><div className="detail-hero-top"><Link href="/?view=trips" className="button"><ArrowLeft size={15}/>Your adventures</Link><button className="button" onClick={() => setEditing(true)}><Pencil size={14}/>Edit trip</button></div><div className="detail-hero-copy"><span className="status-pill">{tripStatus(trip)}</span><h1>{trip.title}</h1><div className="detail-hero-meta"><span><MapPin size={14}/>{trip.destination}</span><span><CalendarDays size={14}/>{trip.dates}</span><span><Users size={14}/>{trip.members} {trip.members === 1 ? 'traveler' : 'travelers'}</span></div></div></section>
    {tripStatus(trip) === 'Past' && !publishedId && (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', padding: '14px 18px', borderRadius: '12px', border: '1px solid var(--line)', background: 'var(--surface)', marginTop: '18px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Globe size={18} style={{ color: 'var(--accent)' }} />
          <div>
            <strong style={{ display: 'block', fontSize: '13px' }}>Completed this trip? Share your guide with other travelers.</strong>
            <span className="muted micro">Only your itinerary, costs, and essentials will be uploaded — private bookings and tickets stay private.</span>
          </div>
        </div>
        <button type="button" className="button primary" onClick={openPublishModal} style={{ minHeight: '34px', padding: '8px 14px' }}>
          Publish to Discover <ArrowUpRight size={15} />
        </button>
      </div>
    )}
    <section className="detail-summary"><div className="summary-card"><span><Route size={15}/>Moments planned</span><h3>{String(plans.length).padStart(2,'0')} <small className="muted" style={{ fontSize: 11 }}>across {days.length} {days.length === 1 ? 'day' : 'days'}</small></h3><p>A little structure. Plenty of possibility.</p></div><div className="summary-card" role="button" tabIndex={0} onClick={() => setSpendingModal(true)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSpendingModal(true); } }} style={{ cursor: 'pointer' }} title="Click to view Group & Personal expenses"><span><Wallet size={15}/>Trip spending · {currency}</span><h3>{money(total,currency)}</h3><p>{budget ? `${money(Math.abs(budget-total),currency)} ${total > budget ? 'over budget' : 'left to enjoy'}` : 'Click to view Group & Personal expenses'}</p>{budget > 0 && <div className={`progress-track ${total > budget ? 'over' : ''}`}><span style={{ width: Math.min(100,total / budget * 100) + '%' }}/></div>}</div><div className="summary-card"><span><Package size={15}/>Ready for takeoff</span><h3>{packed}<small className="muted" style={{ fontSize: 12 }}> / {packing.length} packed</small></h3><div className="progress-track"><span style={{ width: (packing.length ? packed / packing.length * 100 : 0) + '%' }}/></div></div></section>
    {trip.description && <p className="detail-notes">{trip.description}</p>}
    <nav className="detail-tabs" aria-label="Trip sections">{(['itinerary','bookings','expenses','packing','ideas','assistant'] as Tab[]).map(t => { const Icon = icons[t]; return <button key={t} className={tab === t ? 'active' : ''} onClick={() => { setTab(t); setSubTab('common'); }} aria-current={tab === t ? 'page' : undefined}><Icon size={17}/>{tabLabels[t]}{t !== "assistant" && <span className="count-badge">{counts[t]}</span>}</button>; })}</nav>
    {(tab === 'packing' || tab === 'expenses' || tab === 'bookings') && activeSubTabs.length > 0 && (
      <div className="detail-content" style={{ marginTop: '-10px', marginBottom: '20px' }}>
        <div className="filter-tabs" style={{ borderBottom: '1px solid var(--line)' }}>
          {activeSubTabs.map(t => (
            <button key={t} className={subTab === t ? 'active' : ''} onClick={() => setSubTab(t)}>
              {t === 'common' ? 'Common Trip' : t === userId ? 'My Personal Tab' : t.split('@')[0] + "'s Tab"}
            </button>
          ))}
        </div>
      </div>
    )}
    {tab === "bookings" && <BookingsPanel trip={trip} subTab={subTab} canEdit={canEdit}/>}
    {tab === "assistant" && <AssistantPanel trip={trip}/>}
    {(tab !== "bookings" && tab !== "assistant") && <section className="detail-content"><div className="section-heading"><div><h2>{tabLabels[tab]}</h2><p>{tab === 'itinerary' ? 'The best days have a little room for the unexpected.' : tab === 'expenses' ? 'Keep the numbers simple. Focus on the memories.' : tab === 'packing' ? 'A little preparation goes a long way.' : 'Keep your maybes, must-dos, and brilliant little ideas here.'}</p></div><div className="detail-actions">{(tab === 'itinerary' || tab === 'ideas' || canEdit) && <button className="button primary" onClick={() => openForm(tab)}><Plus size={16}/>{addLabels[tab]}</button>}{tab !== 'itinerary' && tab !== 'ideas' && canEdit && subTab === userId && (tab === 'packing' ? packing.length === 0 : expenses.length === 0) && <button className="button secondary" onClick={cloneFromCommon}>Copy from Common</button>}</div></div>
    {tab === 'itinerary' && <>{days.length > 1 && <div className="filter-tabs"><button className={day === 'all' ? 'active' : ''} onClick={() => setDay('all')}>All days</button>{days.map(d => <button key={d} className={day === d ? 'active' : ''} onClick={() => setDay(d)}>{/^\d{4}-\d{2}-\d{2}$/.test(d) ? dateLabel(d) : d}</button>)}</div>}{plans.length ? days.filter(d => day === 'all' || day === d).map(d => <div key={d}><div className="timeline-day"><CalendarDays size={16}/>{/^\d{4}-\d{2}-\d{2}$/.test(d) ? dateLabel(d) : d}</div>{plans.filter(p => p.date === d).map(p => { const Icon = categoryIcons[p.category] || Compass; return <article className="plan-row" key={p.id}><span className="plan-time">{p.time}</span><span className="plan-icon"><Icon size={19}/></span><div className="plan-info"><h3>{p.title}</h3><p><MapPin size={12}/>{p.location || trip.destination}</p></div><span className="plan-cost">{p.estimatedCost}</span><button className="icon-button" aria-label={`Edit plan ${p.title}`} onClick={() => { setEditPlanId(p.id); setForm({ title: p.title, titles: [''], date: /^\d{4}-\d{2}-\d{2}$/.test(p.date) ? p.date : trip.startDate || localDate(), time: /^\d{2}:\d{2}$/.test(p.time) ? p.time : "10:00", category: p.category, location: p.location, estimatedCost: p.estimatedCost, amount: "", person: "You", description: "" }); setModal("itinerary"); }}><Pencil size={14}/></button><button className="icon-button" aria-label={`Remove ${p.title}`} onClick={() => { store.deleteItineraryItem(p.id); setDay('all'); }}><Trash2 size={14}/></button></article>; })}</div>) : <Empty icon={<Route/>} title="Make room for memorable days." text="Add your own plans to build out your day-by-day itinerary."/>}</>}
    {tab === 'expenses' && <>{trip.budgetPlan && trip.budgetPlan.currency === currency && subTab === 'common' && <div className="saved-budget"><div className="section-heading"><h3>Your budget plan</h3><span className="privacy-chip">AI draft · saved by you</span></div>{trip.budgetPlan.categories.map((c,i)=><div className="proposed-budget" key={i}><div><strong>{c.name}</strong><p>{c.reason}</p></div><strong>{money(c.amount,currency)}</strong></div>)}</div>}<div className="detail-summary"><div className="summary-card"><span>Personal expense (My share)</span><h3>{money(total,currency)}</h3><p>Divided share per traveler.</p></div><div className="summary-card"><span>Group expense (Total)</span><h3>{money(groupTotal,currency)}</h3><p>Combined spending for all {trip.members} travelers.</p></div><div className="summary-card"><span>My trip budget</span><h3>{budget ? money(budget,currency) : 'Not set'}</h3>{canEdit && <button className="text-link" onClick={() => setEditing(true)}>Adjust budget <Pencil size={11}/></button>}</div></div>{expenses.length ? <div className="expense-list">{expenses.map(e => { const divisor = getSplitDivisor(e); const personal = getPersonalShare(e); return <article className="expense-row" key={e.id}><span className="plan-icon"><Wallet size={18}/></span><div className="plan-info"><h3>{e.title}</h3><p>Paid by {e.paidBy} · {e.date} · {e.expensePer === 'person' ? 'Individual' : divisor > 1 ? `Group (split among ${divisor} · ${money(personal, currency)}/person)` : 'Group'}</p></div><span className="expense-value">{money(e.amount,currency)}</span>{canEdit && <button className="icon-button" onClick={() => store.deleteExpense(e.id)} aria-label={`Delete expense ${e.title}`}><Trash2 size={14}/></button>}</article>; })}</div> : <Empty icon={<Wallet/>} title="Good times, clear numbers." text="Add flights, stays, meals, and everything in between. Your total and individual share update automatically."/>}<p className="muted micro">Amounts are recorded in {currency}. Changing your trip currency changes the label; it does not convert previous amounts.</p></>}
    {tab === 'packing' && <>{packing.length ? <>{packing.map(item => <article className="packing-row" key={item.id}><button className={`packing-check ${item.isCompleted ? 'checked' : ''}`} role="checkbox" aria-checked={item.isCompleted} aria-label={`Packed: ${item.title}`} onClick={() => { if (canEdit) store.togglePackingItem(item.id); }}>{item.isCompleted && <Check size={16}/>}</button><div className={`plan-info ${item.isCompleted ? 'completed' : ''}`}><h3>{item.title}</h3><p>{item.assignedTo}</p></div>{canEdit && <button className="icon-button" onClick={() => store.deletePackingItem(item.id)} aria-label={`Remove ${item.title}`}><Trash2 size={14}/></button>}</article>)}</> : <Empty icon={<Package/>} title="Pack light. Feel ready." text="Create your checklist, assign items to travelers, and check things off as you go."/>}</>}
    {tab === 'ideas' && <>{ideas.length ? <div className="idea-grid">{[...ideas].sort((a,b) => b.votes - a.votes).map(i => <article className="idea-card" key={i.id}><h3>{i.title}</h3><p>{i.description || 'A possibility worth keeping.'}</p><footer><small>By {i.author}</small><button className="idea-vote" aria-label={`Add a vote for ${i.title}`} onClick={() => store.voteIdea(i.id)}><ThumbsUp size={13}/>{i.votes}</button><button className="icon-button" onClick={() => store.deleteIdea(i.id)} aria-label={`Delete idea ${i.title}`}><Trash2 size={13}/></button></footer></article>)}</div> : <Empty icon={<Lightbulb/>} title="Save a little possibility." text="A tucked-away café, a sunrise hike, a place someone mentioned. Give your ideas a home."/>}<p className="muted micro">Ideas and votes are shared on this device. Each tap adds one vote.</p></>}
    </section>}
    {editing && <TripForm trip={trip} canEditTravelers={isTripOwner || !accountId} onClose={() => setEditing(false)}/>}
    {modal === 'requests' && <Modal title="Join requests" subtitle="Approving a request adds one traveler to this trip." onClose={() => setModal(null)}>
      {requests === null ? <p role="status">Loading requests…</p> : requests.length === 0 ? <p>No pending requests.</p> :
        <ul className="expense-list">{requests.map(({ requesterId, requester }) => <li key={requesterId} className="expense-row">
          <div className="plan-info"><h3>{requester.name || requester.email || 'Traveler'}</h3>{requester.name && requester.email && <p>{requester.email}</p>}</div>
          <button className="button secondary" disabled={reviewing} onClick={() => decideJoinRequest(requesterId, false)}>Decline</button>
          <button className="button primary" disabled={reviewing} onClick={() => decideJoinRequest(requesterId, true)}>Approve</button>
        </li>)}</ul>}
    </Modal>}
    {modal && modal !== 'delete' && modal !== 'requests' && <Modal title={editPlanId && modal === "itinerary" ? "Edit your plan" : addLabels[modal]} subtitle="One more detail to look forward to." onClose={() => setModal(null)}><form className="form-stack" onSubmit={save}>{modal === 'packing' ? <label>Items<div style={{display:'flex',flexDirection:'column',gap:'8px'}}>{form.titles.map((t, i) => <div key={i} style={{ display: 'flex', gap: '8px' }}><input autoFocus={i === form.titles.length - 1} required maxLength={160} value={t} placeholder="e.g. Passport" onChange={e => { const newTitles = [...form.titles]; newTitles[i] = e.target.value; setForm({ ...form, titles: newTitles }); }}/><button type="button" className="icon-button" style={{ background: 'var(--canvas)', border: '1px solid var(--line)', flexShrink: 0, width: '38px', height: '38px' }} onClick={() => { if (i === form.titles.length - 1) { setForm({ ...form, titles: [...form.titles, ''] }); } else { const newTitles = form.titles.filter((_, index) => index !== i); setForm({ ...form, titles: newTitles }); } }}>{i === form.titles.length - 1 ? <Plus size={16}/> : <Trash2 size={16}/>}</button></div>)}</div></label> : <label>Title<input autoFocus required maxLength={160} value={form.title} placeholder={modal === 'itinerary' ? 'e.g. Coffee & a neighborhood wander' : modal === 'expenses' ? 'e.g. Train tickets' : 'e.g. A sunset picnic'} onChange={e => setForm({ ...form, title: e.target.value })}/></label>}
    {modal === 'itinerary' && <><div className="form-grid"><label>Date<input type="date" required min={trip.startDate} max={trip.endDate} value={form.date} onInput={e => setForm({ ...form, date: e.currentTarget.value })}/></label><label>Time<input type="time" required value={form.time} onInput={e => setForm({ ...form, time: e.currentTarget.value })}/></label></div><div className="form-grid"><label>Category<select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}><option value="activity">Explore & experience</option><option value="food">Food & drink</option><option value="hotel">Stay & rest</option><option value="transport">Getting around</option></select></label><label>Estimated cost ({currency})<input maxLength={50} placeholder={`e.g. 500 ${currency} or Free`} value={form.estimatedCost} onChange={e => setForm({ ...form, estimatedCost: e.target.value })}/></label></div><label>Location<input maxLength={150} value={form.location} onChange={e => setForm({ ...form, location: e.target.value })}/></label></>}
    {modal === 'expenses' && <div className="form-grid"><label>Amount ({currency}) <select style={{display:'inline', width:'auto', padding:'2px 4px', fontSize:'9px', marginLeft:'6px', background: 'var(--canvas)', border: '1px solid var(--line)', borderRadius: '4px', color: 'var(--muted)'}} value={expensePer} onChange={e=>setExpensePer(e.target.value as 'group'|'person')}><option value="group">Total</option><option value="person">Per traveler</option></select><input type="number" required min="0.01" step="0.01" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })}/></label><label>Date<input type="date" required value={form.date} onInput={e => setForm({ ...form, date: e.currentTarget.value })}/></label></div>}
    {modal === 'ideas' && <label>Notes<textarea rows={4} maxLength={1500} placeholder="What makes it worth a visit?" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })}/></label>}
    {modal !== 'itinerary' && <label>{modal === 'expenses' ? 'Paid by' : modal === 'packing' ? 'Assigned to' : 'Suggested by'}<input required maxLength={80} value={form.person} onChange={e => setForm({ ...form, person: e.target.value })}/></label>}
    <div className="modal-footer"><button type="button" className="button secondary" onClick={() => setModal(null)}>Cancel</button><button className="button primary" type="submit">Save to trip <Check size={16}/></button></div></form></Modal>}
    {spendingModal && <Modal title="Trip spending" subtitle={`Group and personal expense breakdown in ${currency}.`} onClose={() => setSpendingModal(false)}>
      <div className="form-stack" style={{ gap: '18px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
          <div style={{ padding: '16px', borderRadius: '10px', border: '1px solid var(--line)', background: 'var(--canvas)' }}>
            <span className="eyebrow">GROUP EXPENSE</span>
            <h3 style={{ fontSize: '22px', margin: '6px 0 4px' }}>{money(groupTotal, currency)}</h3>
            <p className="muted micro">Total combined cost across all bookings & expenses.</p>
          </div>
          <div style={{ padding: '16px', borderRadius: '10px', border: '1px solid var(--line)', background: 'var(--canvas)' }}>
            <span className="eyebrow">PERSONAL EXPENSE</span>
            <h3 style={{ fontSize: '22px', margin: '6px 0 4px' }}>{money(total, currency)}</h3>
            <p className="muted micro">Your divided share per person.</p>
          </div>
        </div>
        {expenses.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '260px', overflowY: 'auto' }}>
            {expenses.map(e => {
              const divisor = getSplitDivisor(e);
              const groupAmt = getGroupShare(e);
              const personalAmt = getPersonalShare(e);
              return (
                <div key={e.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--line)' }}>
                  <div>
                    <strong style={{ display: 'block', fontSize: '13px' }}>{e.title}</strong>
                    <span className="muted micro">{e.expensePer === 'person' ? 'Individual' : divisor > 1 ? `Divided among ${divisor} persons` : 'Group'} · {e.date}</span>
                  </div>
                  <div style={{ textAlign: 'right', fontSize: '12px', flexShrink: 0 }}>
                    <div><strong>Group:</strong> {money(groupAmt, currency)}</div>
                    <div className="muted"><strong>Personal:</strong> {money(personalAmt, currency)}</div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="muted">No expenses recorded yet. Add a booking or expense to see the breakdown.</p>
        )}
        <div className="modal-footer">
          <button type="button" className="button secondary" onClick={() => { setSpendingModal(false); setTab('expenses'); }}>Open Budget & expenses</button>
          <button type="button" className="button primary" onClick={() => setSpendingModal(false)}>Done</button>
        </div>
      </div>
    </Modal>}
    {publishModal && (
      <Modal
        title={publishedId ? 'Update your published trip' : 'Publish trip to Discover'}
        subtitle={`Help travelers searching for ${trip.destination} plan their own adventure.`}
        onClose={() => { if (!publishing) setPublishModal(false); }}
      >
        <form className="form-stack" onSubmit={handlePublishTrip} style={{ gap: '16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '10px' }}>
            <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--line)', background: 'var(--canvas)' }}>
              <span className="eyebrow">ITINERARY</span>
              <strong style={{ display: 'block', fontSize: '18px', marginTop: '4px' }}>{plans.length}</strong>
              <span className="muted micro">across {Math.max(1, days.length)} {days.length === 1 ? 'day' : 'days'}</span>
            </div>
            <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--line)', background: 'var(--canvas)' }}>
              <span className="eyebrow">COSTS ({currency})</span>
              <strong style={{ display: 'block', fontSize: '15px', marginTop: '4px' }}>{money(publishPersonalTotal, currency)}</strong>
              <span className="muted micro">Group: {money(publishGroupTotal, currency)}</span>
            </div>
            <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--line)', background: 'var(--canvas)' }}>
              <span className="eyebrow">ESSENTIALS</span>
              <strong style={{ display: 'block', fontSize: '18px', marginTop: '4px' }}>{commonPackingForPublish.length}</strong>
              <span className="muted micro">packing items</span>
            </div>
          </div>
          <label>
            Location name (shown publicly in Discover)
            <input
              required
              maxLength={140}
              placeholder="e.g. Nepal, Cox's Bazar, Sylhet"
              value={publishLocation}
              onChange={(e) => setPublishLocation(e.target.value)}
            />
          </label>
          <label>
            Short overview for other travelers
            <textarea
              rows={3}
              maxLength={600}
              placeholder="Highlights, best season, tips for people visiting this location…"
              value={publishSummary}
              onChange={(e) => setPublishSummary(e.target.value)}
            />
          </label>
          <p className="muted micro">
            Privacy protected: published under the <strong>location name</strong> (not your private trip title) with <strong>only</strong> your itinerary, costs, and essentials. Bookings, PNRs, ticket PDFs, emails, personal tabs, and AI chats are never shared.
          </p>
          <div className="modal-footer">
            {publishedId && (
              <button type="button" className="button danger" disabled={publishing} onClick={handleUnpublishTrip} style={{ marginRight: 'auto' }}>
                Unpublish
              </button>
            )}
            <button type="button" className="button secondary" disabled={publishing} onClick={() => setPublishModal(false)}>Cancel</button>
            <button type="submit" className="button primary" disabled={publishing || (!plans.length && !commonExpensesForPublish.length && !commonPackingForPublish.length)}>
              <Globe size={15} /> {publishing ? 'Publishing…' : publishedId ? 'Update published trip' : 'Publish trip'}
            </button>
          </div>
        </form>
      </Modal>
    )}
    {modal === 'delete' && <Modal title="Let this adventure go?" subtitle="This removes this trip, bookings, ticket files, plans, expenses, packing items, ideas, and AI conversation from this device." onClose={() => setModal(null)}><p>Delete <strong>{trip.title}</strong>?</p><div className="modal-footer"><button className="button secondary" onClick={() => setModal(null)}>Keep trip</button><button className="button danger" onClick={async () => { try { await Promise.all(allBookings.flatMap(b => b.attachments).map(f => removeTicket(f.id))); store.deleteTrip(id); router.push('/'); } catch { setNotice('Could not remove ticket files. Please try again.'); } }}>Delete trip</button></div></Modal>}
    {notice && <div className="toast" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Dismiss notification"><X size={15}/></button></div>}
  </main>;
}
function Empty({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) { return <div className="detail-empty">{icon}<h3>{title}</h3><p>{text}</p></div>; }
