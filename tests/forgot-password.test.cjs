const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
function load(file) {
  const code = ts.transpileModule(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(() => { throw Error('Unexpected dependency'); }, module, module.exports);
  return module.exports;
}
const { forgotProblem, forgotSentText } = load('src/screens/auth/forgotOutcome.ts');
const refused = (status, data) => ({ response: { status, data } });

/* Forgot password says what happened (17 Dec 2026), not "if the account exists". */
test('the email sent: names the address on the account, the 15 minutes and the spam folder', () => {
  assert.equal(forgotSentText({ email: 'setter1@ponni-eng.in', delivery: 'sent' }, 'Setter1@Ponni-Eng.in'),
    'We sent a password reset link to setter1@ponni-eng.in. It works for 15 minutes. If it is not in your inbox, check the spam folder.');
  assert.equal(forgotSentText({ email: 'setter1@ponni-eng.in', delivery: 'slow' }, 'x'),
    'A reset link is on its way to setter1@ponni-eng.in, but the mail server is slow. If it has not arrived in 10 minutes, try again.');
  // an older API that says only "if the account exists": its own words
  assert.equal(forgotSentText({ message: 'If the account exists, a reset link has been sent' }, 'a@b.in'),
    'If the account exists, a reset link has been sent');
});

test('no account with that email: said under the email field, in the API\'s words', () => {
  const message = 'No account uses this email. Check the spelling, or ask your company admin to add you.';
  assert.deepEqual(forgotProblem(refused(404, { success: false, code: 'NO_ACCOUNT', message })), { where: 'field', text: message });
  assert.deepEqual(forgotProblem(refused(400, { errors: ['Email must be a valid email address'] })),
    { where: 'field', text: 'That is not a valid email address.' });
});

test('turned off, not sent, too many, offline: said above the form', () => {
  for (const [status, code, message] of [
    [403, 'ACCOUNT_INACTIVE', 'This account is turned off, so its password cannot be reset. Ask your company admin to turn it back on.'],
    [403, 'COMPANY_DISABLED', "Your company's access has been turned off. Contact S&T to turn it back on."],
    [503, 'EMAIL_NOT_SENT', 'The reset email could not be sent right now. Try again in a few minutes.'],
    [429, 'TOO_MANY', 'Too many reset requests for this email. Use the newest email you received, or wait 15 minutes and try again.']
  ]) {
    assert.deepEqual(forgotProblem(refused(status, { success: false, code, message })), { where: 'form', text: message });
  }
  assert.deepEqual(forgotProblem(new Error('Network Error')),
    { where: 'form', text: 'Cannot reach the server. Check the connection and try again.' });
  assert.deepEqual(forgotProblem(refused(500, {})),
    { where: 'form', text: 'The reset link could not be sent. Try again in a few minutes.' });
});
