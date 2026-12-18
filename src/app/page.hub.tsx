// Hub build only: the hub has no home page, so the address opens the student login.
import { redirect } from 'next/navigation';

export default function HubHome() {
  redirect('/login/');
}
