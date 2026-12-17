/*
 * What Forgot password tells the person (17 Dec 2026). The API now says what
 * happened: no account with that email (404 NO_ACCOUNT), an account or company
 * that is turned off (403), the email not sent (503), too many requests (429),
 * or the email sent — and to which address. It used to answer "if the account
 * exists" to everything, so nobody could tell whether to wait or try again.
 */
export type ForgotDelivery = 'sent' | 'slow';
export interface ForgotReply { email?: string; delivery?: ForgotDelivery; message?: string }
/** Where a problem is shown: under the email field, or in the alert above the form. */
export interface ForgotProblem { where: 'field' | 'form'; text: string }

/** The sentence on the "Check your email" screen. */
export function forgotSentText(reply: ForgotReply | null | undefined, typed: string): string {
  const to = reply?.email || typed;
  if (reply?.delivery === 'slow') {
    return `A reset link is on its way to ${to}, but the mail server is slow. If it has not arrived in 10 minutes, try again.`;
  }
  if (reply?.delivery === 'sent') {
    return `We sent a password reset link to ${to}. It works for 15 minutes. If it is not in your inbox, check the spam folder.`;
  }
  // an API from before 17 Dec 2026 says only "if the account exists"
  return reply?.message || `If ${to} has an account, a reset link is on its way.`;
}

/** The problem to show for a refused request (an axios-style error). */
export function forgotProblem(error: any): ForgotProblem {
  const status: number | undefined = error?.response?.status;
  const body = error?.response?.data;
  if (!status) return { where: 'form', text: 'Cannot reach the server. Check the connection and try again.' };
  if (body?.code === 'NO_ACCOUNT') {
    return { where: 'field', text: body.message || 'No account uses this email. Check the spelling, or ask your company admin to add you.' };
  }
  if (status === 400) return { where: 'field', text: 'That is not a valid email address.' };
  return { where: 'form', text: body?.message || 'The reset link could not be sent. Try again in a few minutes.' };
}
