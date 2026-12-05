"use client";
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  Check,
  Coffee,
  Compass,
  ExternalLink,
  Hotel,
  MapPin,
  Package,
  Plane,
  Route,
  Users,
  Wallet,
} from 'lucide-react';
import TopbarUser from '@/components/TopbarUser';
import TripForm from '@/components/TripForm';
import { discoverTours, type DiscoverTour, type PresetPlanItem } from '@/lib/discoverTours';
import type { CommunityTrip } from '@/lib/community-trips';
import { localDate, money } from '@/lib/travel';
import type { Trip } from '@/store/useTripStore';

const categoryIcons = { activity: Compass, food: Coffee, transport: Plane, hotel: Hotel };

type SectionView = 'all' | 'itinerary' | 'costs' | 'essentials';

export default function DiscoverDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: session } = useSession();

  const presetTour: DiscoverTour | undefined = discoverTours.find((t) => t.id === id);
  const [communityTrip, setCommunityTrip] = useState<CommunityTrip | null>(null);
  const [loading, setLoading] = useState(!presetTour);
  const [section, setSection] = useState<SectionView>('all');
  const [selectedDay, setSelectedDay] = useState<number | 'all'>('all');
  const [creatingModal, setCreatingModal] = useState<{
    initial: Partial<Trip>;
    presetItinerary: PresetPlanItem[];
    presetEssentials?: string[];
  } | null>(null);

  useEffect(() => {
    if (presetTour) return;
    let active = true;
    fetch(`/api/community-trips?id=${encodeURIComponent(id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active) return;
        setCommunityTrip(data?.trips?.[0] || null);
      })
      .catch(() => {
        if (active) setCommunityTrip(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, presetTour]);

  if (loading) {
    return <main className="dashboard detail-page"><div className="loading-state">Loading trip guide…</div></main>;
  }

  if (!presetTour && !communityTrip) {
    return (
      <main className="dashboard detail-page">
        <div className="not-found">
          <Compass size={40} />
          <h1>This guide isn&apos;t available.</h1>
          <p className="muted">It may have been unpublished or removed.</p>
          <Link className="button primary" href="/?view=explore">
            Back to Discover <ArrowUpRight size={17} />
          </Link>
        </div>
      </main>
    );
  }

  const isCommunity = Boolean(communityTrip);
  const heading = isCommunity ? communityTrip!.destination : presetTour!.title;
  const destination = isCommunity ? communityTrip!.destination : presetTour!.destination;
  const daysCount = isCommunity ? communityTrip!.days : presetTour!.days;
  const currency = isCommunity ? communityTrip!.currency || 'BDT' : 'BDT';
  const image = isCommunity
    ? communityTrip!.image || 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1600&q=85'
    : presetTour!.image;
  const summary = isCommunity ? communityTrip!.summary : presetTour!.summary;
  const itinerary = isCommunity ? communityTrip!.itinerary : presetTour!.itinerary;
  const essentials = isCommunity ? communityTrip!.essentials : [];
  const costs = isCommunity
    ? communityTrip!.costs
    : {
        groupTotal: presetTour!.estimatedBudgetBdt,
        personalTotal: presetTour!.estimatedBudgetBdt,
        items: itinerary
          .filter((i) => i.estimatedCost && i.estimatedCost !== 'Free' && i.estimatedCost !== 'Included' && i.estimatedCost !== 'Not estimated')
          .map((i) => ({
            title: i.title,
            category: i.category,
            groupAmount: Number(i.estimatedCost.replace(/[^0-9.]/g, '')) || 0,
            personalAmount: Number(i.estimatedCost.replace(/[^0-9.]/g, '')) || 0,
            splitCount: 1,
          }))
          .filter((c) => c.personalAmount > 0),
      };

  const dayOffsets = Array.from(new Set(itinerary.map((i) => i.dayOffset))).sort((a, b) => a - b);

  const handleUseTrip = () => {
    if (!session) {
      router.push(`/login?callbackUrl=${encodeURIComponent(`/discover/${id}`)}`);
      return;
    }
    const start = new Date();
    start.setDate(start.getDate() + 1);
    const end = new Date(start);
    end.setDate(end.getDate() + Math.max(0, daysCount - 1));
    setCreatingModal({
      initial: {
        title: isCommunity ? `${destination} Trip` : presetTour!.title,
        destination,
        image,
        description: summary,
        currency,
        budget: costs.personalTotal || undefined,
        members: isCommunity ? communityTrip!.members : 1,
        startDate: localDate(start),
        endDate: localDate(end),
      },
      presetItinerary: itinerary,
      presetEssentials: essentials.length ? essentials : undefined,
    });
  };

  return (
    <main className="dashboard detail-page">
      <div className="topbar">
        <div className="breadcrumb">
          <Link href="/">Your workspace</Link>
          <span>/</span>
          <Link href="/?view=explore">Discover</Link>
          <span>/</span>
          <strong>{destination}</strong>
        </div>
        <div className="topbar-actions">
          <button type="button" className="button primary" style={{ minHeight: '36px', padding: '8px 16px' }} onClick={handleUseTrip}>
            Use this trip plan <ArrowUpRight size={15} />
          </button>
          <TopbarUser />
        </div>
      </div>

      <section className="detail-hero" style={{ backgroundImage: `url(${image})` }}>
        <div className="detail-hero-top">
          <Link href="/?view=explore" className="button">
            <ArrowLeft size={15} /> Back to Discover
          </Link>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            {!isCommunity && presetTour?.sourceUrl && (
              <a href={presetTour.sourceUrl} target="_blank" rel="noopener noreferrer" className="button">
                GoZayaan tour <ExternalLink size={14} />
              </a>
            )}
            <button type="button" className="button primary" onClick={handleUseTrip}>
              Use this trip plan <ArrowUpRight size={15} />
            </button>
          </div>
        </div>
        <div className="detail-hero-copy">
          <span className="status-pill">
            {isCommunity ? `Community guide · Shared by ${communityTrip!.authorName}` : presetTour!.tag}
          </span>
          <h1>{heading}</h1>
          <div className="detail-hero-meta">
            <span><MapPin size={14} />{destination}</span>
            <span><CalendarDays size={14} />{daysCount} {daysCount === 1 ? 'day' : 'days'}</span>
            {isCommunity && (
              <span><Users size={14} />{communityTrip!.members} {communityTrip!.members === 1 ? 'traveler' : 'travelers'}</span>
            )}
          </div>
        </div>
      </section>

      <section className="detail-summary">
        <div className="summary-card" role="button" tabIndex={0} onClick={() => setSection('itinerary')} style={{ cursor: 'pointer' }}>
          <span><Route size={15} />Itinerary</span>
          <h3>
            {String(itinerary.length).padStart(2, '0')}{' '}
            <small className="muted" style={{ fontSize: 11 }}>
              across {Math.max(1, dayOffsets.length)} {dayOffsets.length === 1 ? 'day' : 'days'}
            </small>
          </h3>
          <p>Editable day-by-day stops and schedule.</p>
        </div>

        <div className="summary-card" role="button" tabIndex={0} onClick={() => setSection('costs')} style={{ cursor: 'pointer' }}>
          <span><Wallet size={15} />Costs · {currency}</span>
          <h3>{money(costs.personalTotal, currency)}</h3>
          <p>
            {isCommunity
              ? `Group total: ${money(costs.groupTotal, currency)} · Personal share`
              : 'Estimated per traveler'}
          </p>
        </div>

        <div className="summary-card" role="button" tabIndex={0} onClick={() => setSection('essentials')} style={{ cursor: 'pointer' }}>
          <span><Package size={15} />Essentials</span>
          <h3>
            {String(essentials.length).padStart(2, '0')}{' '}
            <small className="muted" style={{ fontSize: 11 }}>items</small>
          </h3>
          <p>{essentials.length ? 'Packing checklist included when adopted.' : 'Customize packing items after adopting.'}</p>
        </div>
      </section>

      {summary && <p className="detail-notes">{summary}</p>}

      <nav className="detail-tabs" aria-label="Guide sections">
        {[
          { key: 'all' as const, label: 'All details', icon: Compass, count: null },
          { key: 'itinerary' as const, label: 'Itinerary', icon: Route, count: itinerary.length },
          { key: 'costs' as const, label: 'Costs', icon: Wallet, count: costs.items.length },
          { key: 'essentials' as const, label: 'Essentials', icon: Package, count: essentials.length },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            className={section === item.key ? 'active' : ''}
            onClick={() => setSection(item.key)}
            aria-current={section === item.key ? 'page' : undefined}
          >
            <item.icon size={17} />
            {item.label}
            {item.count !== null && <span className="count-badge">{item.count}</span>}
          </button>
        ))}
      </nav>

      {/* ── Full-scale Itinerary Frame ── */}
      {(section === 'all' || section === 'itinerary') && (
        <section className="detail-content" style={{ marginBottom: '28px' }}>
          <div className="section-heading">
            <div>
              <h2>Itinerary</h2>
              <p>Full day-by-day plan — every stop can be edited after adding to your trips.</p>
            </div>
            <button type="button" className="button primary" onClick={handleUseTrip}>
              Use this trip plan <ArrowUpRight size={15} />
            </button>
          </div>

          {dayOffsets.length > 1 && (
            <div className="filter-tabs" style={{ marginBottom: '16px' }}>
              <button type="button" className={selectedDay === 'all' ? 'active' : ''} onClick={() => setSelectedDay('all')}>
                All days
              </button>
              {dayOffsets.map((d) => (
                <button key={d} type="button" className={selectedDay === d ? 'active' : ''} onClick={() => setSelectedDay(d)}>
                  Day {d + 1}
                </button>
              ))}
            </div>
          )}

          {itinerary.length > 0 ? (
            dayOffsets
              .filter((d) => selectedDay === 'all' || selectedDay === d)
              .map((d) => (
                <div key={d} style={{ marginBottom: '20px' }}>
                  <div className="timeline-day">
                    <CalendarDays size={16} /> Day {d + 1}
                  </div>
                  {itinerary
                    .filter((item) => item.dayOffset === d)
                    .map((item, idx) => {
                      const Icon = categoryIcons[item.category] || Compass;
                      return (
                        <article className="plan-row" key={`${d}-${idx}`}>
                          <span className="plan-time">{item.time}</span>
                          <span className="plan-icon"><Icon size={19} /></span>
                          <div className="plan-info">
                            <h3>{item.title}</h3>
                            <p><MapPin size={12} />{item.location || destination}</p>
                            {item.notes && <p className="muted" style={{ marginTop: '4px' }}>{item.notes}</p>}
                          </div>
                          <span className="plan-cost">{item.estimatedCost}</span>
                        </article>
                      );
                    })}
                </div>
              ))
          ) : (
            <div className="detail-empty">
              <Route />
              <h3>No itinerary stops listed.</h3>
              <p>You can still adopt this trip and add your own schedule.</p>
            </div>
          )}
        </section>
      )}

      {/* ── Full-scale Costs Frame ── */}
      {(section === 'all' || section === 'costs') && (
        <section className="detail-content" style={{ marginBottom: '28px' }}>
          <div className="section-heading">
            <div>
              <h2>Costs &amp; budget breakdown</h2>
              <p>Full group and per-person cost details in {currency}.</p>
            </div>
          </div>

          <div className="detail-summary" style={{ marginBottom: '20px' }}>
            <div className="summary-card">
              <span>Group expense (Total)</span>
              <h3>{money(costs.groupTotal, currency)}</h3>
              <p>{isCommunity ? `Combined total for ${communityTrip!.members} ${communityTrip!.members === 1 ? 'traveler' : 'travelers'}.` : 'Estimated package cost.'}</p>
            </div>
            <div className="summary-card">
              <span>Personal expense (Per person)</span>
              <h3>{money(costs.personalTotal, currency)}</h3>
              <p>Divided share per traveler.</p>
            </div>
            <div className="summary-card">
              <span>Recorded cost items</span>
              <h3>{String(costs.items.length).padStart(2, '0')}</h3>
              <p>Transparent breakdown from this trip.</p>
            </div>
          </div>

          {costs.items.length > 0 ? (
            <div className="expense-list">
              {costs.items.map((c, idx) => (
                <article className="expense-row" key={`${c.title}-${idx}`}>
                  <span className="plan-icon"><Wallet size={18} /></span>
                  <div className="plan-info">
                    <h3>{c.title}</h3>
                    <p>
                      {c.category}
                      {c.splitCount > 1
                        ? ` · Divided among ${c.splitCount} persons · Group: ${money(c.groupAmount, currency)}`
                        : ` · Group: ${money(c.groupAmount, currency)}`}
                    </p>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span className="expense-value" style={{ display: 'block' }}>{money(c.personalAmount, currency)}</span>
                    <small className="muted micro">per person</small>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="detail-empty">
              <Wallet />
              <h3>No itemized costs listed.</h3>
              <p>
                {costs.personalTotal > 0
                  ? `Estimated total cost is ${money(costs.personalTotal, currency)} per person.`
                  : 'No expenses were recorded on this trip.'}
              </p>
            </div>
          )}
        </section>
      )}

      {/* ── Full-scale Essentials Frame ── */}
      {(section === 'all' || section === 'essentials') && (
        <section className="detail-content" style={{ marginBottom: '40px' }}>
          <div className="section-heading">
            <div>
              <h2>Essentials checklist</h2>
              <p>Items packed for {destination} — automatically added to your packing list when you use this plan.</p>
            </div>
          </div>

          {essentials.length > 0 ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '12px' }}>
              {essentials.map((item) => (
                <article className="packing-row" key={item} style={{ margin: 0 }}>
                  <span className="packing-check checked" aria-hidden="true">
                    <Check size={15} />
                  </span>
                  <div className="plan-info">
                    <h3>{item}</h3>
                    <p>Essential item</p>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="detail-empty">
              <Package />
              <h3>No essentials checklist listed.</h3>
              <p>Once you adopt this plan, you can add your own packing essentials.</p>
            </div>
          )}
        </section>
      )}

      {creatingModal && (
        <TripForm
          initial={creatingModal.initial}
          presetItinerary={creatingModal.presetItinerary}
          presetEssentials={creatingModal.presetEssentials}
          onClose={() => setCreatingModal(null)}
          onSaved={(newId) => router.push(`/trip/${newId}`)}
        />
      )}
    </main>
  );
}
