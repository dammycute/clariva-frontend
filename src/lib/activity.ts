/** Counts the requests that are in flight, so one box can tell the person "working" while a save or a long job runs. */

type Listener = () => void;

/** Background calls the person did not start: they must never cover the screen (exam answers, sign-out, read marks). */
const QUIET = [/\/exams\/sessions\/[^/]+\/save\/$/, /\/auth\/(logout|refresh)\//, /\/comms\/notifications\//, /\/schools\/by-domain\//];

let writes = 0;
let reads = 0;
let covered = 0;
let lastPath = '';
let version = 0;
const listeners = new Set<Listener>();
const emit = () => { version++; listeners.forEach(l => l()); };

export const activity = {
  subscribe(l: Listener) { listeners.add(l); return () => { listeners.delete(l); }; },
  snapshot: () => version,
  state: () => ({ writes, reads, covered, path: lastPath }),
  /** Starts counting one request. Call the returned function when it ends, however it ends. */
  begin(method: string, path: string): () => void {
    if (QUIET.some(q => q.test(path))) return () => {};
    const isWrite = method.toUpperCase() !== 'GET';
    if (isWrite) { writes++; lastPath = path; } else reads++;
    emit();
    let done = false;
    return () => { if (done) return; done = true; if (isWrite) writes--; else reads--; emit(); };
  },
  /** A page's own "working" box is showing, so the shared one stays out of the way. */
  cover() { covered++; emit(); return () => { covered--; emit(); }; },
};

/** A plain title for what is running, from the address being called. */
export function titleFor(path: string): string {
  const rules: [RegExp, string][] = [
    [/regenerate_logins|bulk_create_accounts|reset_password|reset_parent_password/, 'Making passwords'],
    [/import/, 'Importing'],
    [/promote/, 'Moving students up'],
    [/release/, 'Releasing results'],
    [/generate/, 'Generating'],
    [/backup|restore/, 'Working on the backup'],
    [/submit/, 'Handing in'],
    [/upload/, 'Uploading'],
    [/send|remind|broadcast/, 'Sending'],
    [/payment|invoice/, 'Saving the payment'],
  ];
  return rules.find(([re]) => re.test(path))?.[1] ?? 'Saving';
}
