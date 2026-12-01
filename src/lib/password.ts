/** The server's rules that can be checked before sending. It also refuses common passwords. */
export function passwordProblem(password: string): string {
  if (!password) return 'Enter a password.';
  if (password.length < 8) return 'Use at least 8 characters.';
  if (/^\d+$/.test(password)) return 'Add a letter. A password cannot be only numbers.';
  return '';
}
