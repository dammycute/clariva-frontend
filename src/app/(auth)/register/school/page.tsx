import type { Metadata } from 'next';
import { OnboardForm } from '@/components/onboard-form';

export const metadata: Metadata = {
  title: 'Register your school',
  description: 'Set up your school on Clarriva: students, results, fees and CBT exams in one place.',
  alternates: { canonical: '/register/school' },
};

export default function RegisterSchoolPage() {
  return <OnboardForm kind="school" />;
}
