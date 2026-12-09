import type { Metadata } from 'next';
import { OnboardForm } from '@/components/onboard-form';

export const metadata: Metadata = {
  title: 'Register your tutorial centre',
  description: 'Set up your JAMB and WAEC tutorial centre on Clarriva: practice, mock exams and live classes.',
  alternates: { canonical: '/register/centre' },
};

export default function RegisterCentrePage() {
  return <OnboardForm kind="centre" />;
}
