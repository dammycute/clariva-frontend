import { ImageResponse } from 'next/og';
import { MARK } from '@/components/logo';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

/** The home-screen icon on phones: the Clarriva mark on white. */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%', background: '#FFFFFF' }}>
        <svg width="104" height="118" viewBox="0 0 198 225" fill="none">
          {MARK.map((d, i) => <path key={i} d={d} fill="#1619E4" />)}
        </svg>
      </div>
    ),
    size,
  );
}
