import { redirect } from 'next/navigation';

// Old address, kept so links that are already out there still work.
export default async function OnboardRedirect({ searchParams }: { searchParams: Promise<{ centre?: string }> }) {
  const { centre } = await searchParams;
  redirect(centre === '1' ? '/register/centre' : '/register/school');
}
