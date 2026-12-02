import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Register your school',
  description: 'Set up your school on Clarriva: students, results, fees and CBT exams in one place.',
  alternates: { canonical: '/onboard' },
};

export default function OnboardLayout({ children }: { children: React.ReactNode }) {
  return children;
}
