"use client";
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Compass, LayoutGrid, Map, ArrowUpRight, Moon, Plane, Clock, Sparkles } from 'lucide-react';
import { Suspense, useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useTripStore } from '@/store/useTripStore';
import { dateLabel, tripStatus } from '@/lib/travel';

function Navigation() {
  const params = useSearchParams(); const path = usePathname(); const current = params.get('view') || 'overview';
  return <nav className="main-nav" aria-label="Main navigation">{[{ key: 'overview', href: '/', label: 'Overview', icon: LayoutGrid }, { key: 'trips', href: '/?view=trips', label: 'My trips', icon: Map }, { key: 'assistant', href: '/assistant', label: 'Trip Guide', icon: Sparkles }, { key: 'explore', href: '/?view=explore', label: 'Discover', icon: Compass }].map(item => <Link key={item.key} href={item.href} className={(path === '/' && current === item.key) || (path.startsWith('/trip') && item.key === 'trips') || (path.startsWith('/discover') && item.key === 'explore') || (path === '/assistant' && item.key === 'assistant') ? 'active' : ''}><item.icon size={19}/><span>{item.label}</span>{item.key === 'explore' && <span className="nav-new">NEW</span>}</Link>)}</nav>;
}

function SidebarCountdown() {
  const trips = useTripStore(s => s.trips);
  const packingList = useTripStore(s => s.packingList);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const ongoingTrip = trips.find(t => tripStatus(t) === 'Ongoing');
  const nextUpcoming = [...trips]
    .filter(t => tripStatus(t) === 'Upcoming' && t.startDate)
    .sort((a, b) => a.startDate!.localeCompare(b.startDate!))[0];

  const target = ongoingTrip || nextUpcoming;

  if (!target) {
    return (
      <div className="sidebar-note countdown-note">
        <div className="countdown-kicker"><Clock size={13} /> TRIP COUNTDOWN</div>
        <h3>No trip on the clock yet.</h3>
        <p>Add departure dates to any trip to start your live countdown.</p>
        <Link href="/?view=explore">Explore itineraries <ArrowUpRight size={15} /></Link>
      </div>
    );
  }

  const tripPacking = packingList.filter(p => p.tripId === target.id);
  const packedCount = tripPacking.filter(p => p.isCompleted).length;
  const isOngoing = Boolean(ongoingTrip && ongoingTrip.id === target.id);

  let daysLeft = 0;
  let hoursLeft = 0;
  let minsLeft = 0;
  if (!isOngoing && target.startDate) {
    const targetMs = new Date(`${target.startDate}T00:00:00`).getTime();
    const diff = Math.max(0, targetMs - now);
    daysLeft = Math.floor(diff / 86_400_000);
    hoursLeft = Math.floor((diff % 86_400_000) / 3_600_000);
    minsLeft = Math.floor((diff % 3_600_000) / 60_000);
  }

  return (
    <div className="sidebar-note countdown-note">
      <div className="countdown-kicker">
        <Clock size={13} /> {isOngoing ? 'HAPPENING NOW' : 'NEXT DEPARTURE'}
      </div>
      {isOngoing ? (
        <div className="countdown-live-pill">On the road!</div>
      ) : (
        <div className="countdown-digits" aria-label={`${daysLeft} days ${hoursLeft} hours ${minsLeft} minutes`}>
          <span><strong>{daysLeft}</strong><small>days</small></span>
          <span><strong>{String(hoursLeft).padStart(2, '0')}</strong><small>hrs</small></span>
          <span><strong>{String(minsLeft).padStart(2, '0')}</strong><small>min</small></span>
        </div>
      )}
      <h3 className="countdown-dest">{target.destination}</h3>
      <p>
        {dateLabel(target.startDate)}
        {tripPacking.length > 0 ? ` · ${packedCount}/${tripPacking.length} packed` : ''}
      </p>
      <Link href={`/trip/${target.id}`}>Open trip plan <ArrowUpRight size={15} /></Link>
    </div>
  );
}

export default function Header({ toggleDarkMode }: { toggleDarkMode: () => void }) {
  const count = useTripStore(s => s.trips.length);
  const { data: session } = useSession();
  const userName = session?.user?.name || 'Your workspace';
  const userInitial = session?.user?.name ? session.user.name.charAt(0).toUpperCase() : 'Y';
  const avatar = session?.user?.image
    ? <img src={session.user.image} alt="" className="avatar" style={{ objectFit: 'cover' }}/>
    : <span className="avatar">{userInitial}</span>;
  const profileHref = session ? '/profile' : '/login?callbackUrl=/profile';
  return <>
    <aside className="sidebar">
      <Link href="/" className="brand"><span className="brand-mark"><Plane size={23}/></span>tripdibo<span className="brand-dot">.</span></Link>
      <div className="workspace-label">YOUR TRAVEL SPACE</div>
      <Suspense><Navigation/></Suspense><SidebarCountdown />
      <div className="sidebar-bottom">
        <div className="local-status"><span/>{session ? 'Synced with cloud' : 'Saved on this device'}</div>
        <Link className="profile-button" href={profileHref} aria-label="Open your profile">
          {avatar}<span><strong>{userName}</strong><small>{count} {count === 1 ? 'adventure' : 'adventures'} and counting</small></span><ArrowUpRight size={17}/>
        </Link>
        <button className="icon-button" onClick={toggleDarkMode} aria-label="Toggle color theme"><Moon size={17}/></button>
      </div>
    </aside>
    <header className="mobile-header">
      <Link className="brand" href="/"><span className="brand-mark"><Plane size={20}/></span>tripdibo.</Link>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button className="icon-button" onClick={toggleDarkMode} aria-label="Toggle color theme"><Moon size={19}/></button>
        {session && <Link href={profileHref} aria-label="Open your profile">{avatar}</Link>}
      </div>
    </header>
    <div className="mobile-navigation"><Suspense><Navigation/></Suspense></div>
  </>;
}
