'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import {
  Chat, ControlBar, GridLayout, LiveKitRoom, ParticipantTile, RoomAudioRenderer,
  useDataChannel, useRemoteParticipants, useTracks,
} from '@livekit/components-react';
import '@livekit/components-styles';
import { Track } from 'livekit-client';
import { ApiError } from '@/lib/api';
import { liveClasses, type JoinPass } from '@/lib/liveclass';
import { Button } from '@/components/ui/button';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

/**
 * One live class. The server gives a join pass only to the tutor, the centre's admins and the batch's students.
 * Students listen and watch; they can use their microphone, chat and raise a hand. "Low data" stops
 * camera video and keeps the voice and the shared screen (slides).
 */
export function ClassRoom({ backHref }: { backHref: string }) {
  const id = useParams()?.id as string;
  const router = useRouter();
  const [pass, setPass] = useState<JoinPass | null>(null);
  const [failed, setFailed] = useState('');

  useEffect(() => {
    liveClasses.join(id).then(setPass)
      .catch(err => setFailed(err instanceof ApiError ? err.message : 'We could not open the class. Check your connection and try again.'));
  }, [id]);

  const leave = () => {
    void liveClasses.leave(id).catch(() => {});
    router.push(backHref);
  };

  if (failed) {
    return (
      <div className="max-w-lg">
        <p role="alert" className="text-sm text-danger mb-4">{failed}</p>
        <Button variant="secondary" onClick={() => router.push(backHref)}>Back to live classes</Button>
      </div>
    );
  }
  if (!pass) return <div role="status" className="h-64 rounded bg-line animate-pulse" />;

  return (
    <LiveKitRoom serverUrl={pass.url} token={pass.token} connect audio={pass.tutor} video={pass.tutor}
      options={{ adaptiveStream: true, dynacast: true }} onDisconnected={leave}
      onError={() => toast.error('The connection had a problem. It will try again.')}
      data-lk-theme="default" className="rounded overflow-hidden border border-line" style={{ height: 'calc(100vh - 140px)' }}>
      <Stage title={pass.title} tutor={pass.tutor} classId={id} />
      <RoomAudioRenderer />
    </LiveKitRoom>
  );
}

function Stage({ title, tutor, classId }: { title: string; tutor: boolean; classId: string }) {
  const [lowData, setLowData] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [hands, setHands] = useState<Record<string, string>>({});
  const [handUp, setHandUp] = useState(false);
  const remote = useRemoteParticipants();

  const { send } = useDataChannel('hand', msg => {
    const data = JSON.parse(decoder.decode(msg.payload)) as { up: boolean; name: string; who?: string };
    const who = data.who ?? msg.from?.identity ?? '';
    setHands(h => {
      const next = { ...h };
      if (data.up) next[who] = data.name; else delete next[who];
      return next;
    });
    if (!tutor && data.who) setHandUp(false);        // the tutor lowered my hand
  });

  // Low data: stop receiving camera video; voice and screen sharing (slides) keep coming.
  useEffect(() => {
    for (const p of remote) {
      for (const pub of p.trackPublications.values()) {
        if (pub.source === Track.Source.Camera) pub.setSubscribed(!lowData);
      }
    }
  }, [lowData, remote]);

  const tracks = useTracks([
    { source: Track.Source.ScreenShare, withPlaceholder: false },
    { source: Track.Source.Camera, withPlaceholder: false },
  ], { onlySubscribed: false });
  // Show the shared screen and cameras that are on; students do not send video, so there are no empty tiles.
  const shown = useMemo(() => tracks.filter(t => t.publication && (!lowData || t.source === Track.Source.ScreenShare)), [tracks, lowData]);

  const raise = (up: boolean) => {
    setHandUp(up);
    void send(encoder.encode(JSON.stringify({ up, name: 'me' })), { reliable: true });
  };
  const lower = (who: string) => {
    setHands(h => { const next = { ...h }; delete next[who]; return next; });
    void send(encoder.encode(JSON.stringify({ up: false, name: '', who })), { reliable: true, destinationIdentities: [who] });
  };
  const endForAll = async () => {
    try { await liveClasses.end(classId); toast.success('Class ended.'); } catch { /* shown */ }
  };

  // The name in a hand message is filled in by who sent it.
  const raised = Object.entries(hands).map(([who]) => ({ who, name: remote.find(p => p.identity === who)?.name || 'A student' }));

  return (
    <div className="flex h-full">
      <div className="flex-1 flex flex-col min-w-0">
        <div className="flex items-center gap-2 px-3 py-2 border-b border-white/10 text-sm">
          <span className="font-medium truncate flex-1">{title}</span>
          <span className="text-xs opacity-70">{remote.length + 1} in class</span>
          <label className="flex items-center gap-1.5 text-xs cursor-pointer">
            <input type="checkbox" checked={lowData} onChange={e => setLowData(e.target.checked)} />
            Low data (voice and slides only)
          </label>
          {!tutor && (
            <button type="button" onClick={() => raise(!handUp)} aria-pressed={handUp}
              className="lk-button text-xs">{handUp ? 'Lower hand' : 'Raise hand'}</button>
          )}
          <button type="button" onClick={() => setShowChat(v => !v)} aria-pressed={showChat} className="lk-button text-xs">Chat</button>
          {tutor && <button type="button" onClick={endForAll} className="lk-button lk-disconnect-button text-xs">End class for everyone</button>}
        </div>
        {tutor && raised.length > 0 && (
          <div className="px-3 py-2 text-xs border-b border-white/10 flex flex-wrap gap-2 items-center" role="status">
            <span>Hands up:</span>
            {raised.map(r => (
              <button key={r.who} type="button" onClick={() => lower(r.who)} className="lk-button text-xs" title="Lower this hand">
                {r.name} ✕
              </button>
            ))}
          </div>
        )}
        <div className="flex-1 min-h-0">
          {shown.length === 0 ? (
            <div className="h-full flex items-center justify-center text-sm opacity-70 p-6 text-center">
              {tutor ? 'Turn on your camera or share your screen to start teaching.' : lowData ? 'Low data is on: you hear the class and see shared slides only.' : 'Waiting for the tutor\'s video or slides…'}
            </div>
          ) : (
            <GridLayout tracks={shown} style={{ height: '100%' }}>
              <ParticipantTile />
            </GridLayout>
          )}
        </div>
        <ControlBar variation="minimal" controls={{ microphone: true, camera: tutor, screenShare: tutor, chat: false, leave: true }} />
      </div>
      {showChat && <Chat style={{ width: 300 }} />}
    </div>
  );
}
