import { ImageResponse } from 'next/og';
import { MARK, WORD } from '@/components/logo';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Clarriva: run your school with clarity';

/** The picture shown when the site is shared in chats and social posts. */
export default function Image() {
  return new ImageResponse(
    (
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', width: '100%', height: '100%', background: '#14145A', color: '#FFFFFF', padding: 80 }}>
        <svg width="360" height="81" viewBox="0 0 1003 225" fill="none">
          <path d={WORD} fill="#FFFFFF" />
          {MARK.map((d, i) => <path key={i} d={d} fill="#FFFFFF" />)}
        </svg>
        <div style={{ display: 'flex', fontSize: 64, fontWeight: 700, marginTop: 56 }}>Run your school with clarity</div>
        <div style={{ display: 'flex', fontSize: 30, marginTop: 28, opacity: 0.8 }}>Records, results, fees and CBT exams for Nigerian secondary schools</div>
      </div>
    ),
    size,
  );
}
