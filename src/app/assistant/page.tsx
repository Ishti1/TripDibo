"use client";

import { useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { MessageSquare, Plus } from 'lucide-react';
import { useTripStore } from '@/store/useTripStore';
import AssistantPanel from '@/components/AssistantPanel';
import styles from './guide.module.css';

type Conversation = { id: string; tripId: string; title?: string; legacy?: boolean };

export default function AssistantPage() {
  const { data: session, status } = useSession();
  if (status === 'loading') return <main className="dashboard">Loading Trip Guide…</main>;
  if (!session?.user?.id) return <main className="dashboard">
    <h1>Trip Guide</h1><Link className="button primary" href="/login?callbackUrl=/assistant">Sign in to chat</Link>
  </main>;
  return <Guide key={session.user.id} userId={session.user.id}/>;
}

function Guide({ userId }: { userId: string }) {
  const scope = 'guide:' + userId;
  const trips = useTripStore(s => s.trips);
  const messages = useTripStore(s => s.assistantMessages);
  const [selected, setSelected] = useState<Conversation>(() => ({ id: crypto.randomUUID(), tripId: '' }));
  const history = new Map<string, Conversation>();
  for (const message of messages) {
    const trip = trips.find(item => item.id === message.tripId);
    if (message.tripId === scope && message.threadId) {
      const previous = history.get(message.threadId);
      if (message.role === 'user' && !previous) history.set(message.threadId, {
        id: message.threadId, tripId: message.guideTripId || '', title: message.content,
      });
    } else if (trip && !message.threadId) {
      history.set(trip.id, { id: trip.id, tripId: trip.id, title: trip.title, legacy: true });
    }
  }
  const trip = trips.find(item => item.id === selected.tripId);
  return <main className="dashboard detail-page">
    <div className="topbar"><div className="breadcrumb"><Link href="/">Trip Board</Link><span>/</span><strong>Trip Guide</strong></div></div>
    <div className={styles.layout}>
      <aside className={styles.history} aria-label="Chat history">
        <button className="button primary" onClick={() => setSelected({ id: crypto.randomUUID(), tripId: '' })}><Plus size={16}/>New chat</button>
        <h2>Chat history</h2>
        {history.size === 0 && <p>Conversations appear here after you send a message.</p>}
        {Array.from(history.values()).reverse().map(chat => <button key={chat.id} className={styles.chat}
          title={chat.title} aria-current={selected.id === chat.id ? 'true' : undefined} onClick={() => setSelected(chat)}>
          <MessageSquare size={15}/><span>{chat.title}</span>
        </button>)}
      </aside>
      <div className={styles.content}>
        <label className={styles.trip}>Saved trip context
          <select value={selected.tripId} disabled={selected.legacy || history.has(selected.id)} onChange={event => setSelected({ ...selected, tripId: event.target.value })}>
            <option value="">Any destination</option>
            {trips.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
            {selected.tripId && !trip && <option value={selected.tripId}>Trip unavailable</option>}
          </select>
        </label>
        <AssistantPanel key={selected.id} trip={trip} scope={selected.legacy ? selected.tripId : scope} threadId={selected.legacy ? undefined : selected.id}/>
      </div>
    </div>
  </main>;
}
