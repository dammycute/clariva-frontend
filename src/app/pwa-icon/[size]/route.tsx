import { ImageResponse } from 'next/og';
import { MARK } from '@/components/logo';

const SIZES = new Set([192, 512]);

/** Home-screen icons for the installed app. `?maskable=1` leaves a safe margin for round and squircle masks. */
export async function GET(request: Request, { params }: { params: Promise<{ size: string }> }) {
  const size = Number((await params).size);
  if (!SIZES.has(size)) return new Response('Not found', { status: 404 });
  const maskable = new URL(request.url).searchParams.get('maskable') === '1';
  const mark = size * (maskable ? 0.4 : 0.55);
  return new ImageResponse(
    (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%', background: '#FFFFFF' }}>
        <svg width={mark} height={mark * (225 / 198)} viewBox="0 0 198 225" fill="none">
          {MARK.map((d, i) => <path key={i} d={d} fill="#1619E4" />)}
        </svg>
      </div>
    ),
    { width: size, height: size, headers: { 'Cache-Control': 'public, max-age=86400' } },
  );
}
