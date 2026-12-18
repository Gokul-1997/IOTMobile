const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const admin = { id: 1, company_id: 4, roles: ['COMPANY_ADMIN'] };
const url = '/api/files/companies/4/images/company/12345678-1234-4567-8923-123456789abc.png';

function fixture() {
  const script = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/api/companyPicture.ts'), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const calls = [];
  let session = 1;
  const client = {
    post: async (path, body) => { calls.push([path, body]); return { data: { fileUrl: url } }; },
    put: async (path, body) => { calls.push([path, body]); return { data: { success: true, data: body } }; },
  };
  const api = {};
  new Function('exports', 'require', script)(api, name => {
    if (name === './client') return { apiClient: client };
    if (name === './session') return { sessionVersion: () => session };
    throw Error('Unexpected import: ' + name);
  });
  return { api, calls, client, invalidate: () => { session++; } };
}

test('only the current company’s own picture can be read', () => {
  const { api } = fixture();
  assert.equal(api.companyPicturePath('4', url), url.slice(4));
  for (const value of ['https://example.invalid' + url, url + '?a', url + '/..', url.replace('/company/', '/operators/'),
      url.replace('/4/', '/14/'), null, 'file:///photo.png']) {
    assert.equal(api.companyPicturePath(4, value), null);
  }
});

test('only company admins can upload or remove a picture', async () => {
  const { api, calls } = fixture();
  for (const user of [{ ...admin, roles: ['OPERATOR'] }, { ...admin, is_snt_super: true },
    { ...admin, roles: ['SNT_SUPER', 'ADMIN'] }, { ...admin, company_id: null }]) {
    await assert.rejects(api.savePicture(user, null));
  }
  assert.deepEqual(calls, []);
  const upload = new FormData();
  assert.equal(await api.savePicture(admin, upload), url);
  assert.equal(await api.savePicture({ ...admin, roles: ['ADMIN'] }, null), null);
  assert.deepEqual(calls, [['/upload/company', upload], ['/companies/me/picture', { logo_url: url }],
    ['/companies/me/picture', { logo_url: null }]]);
});

test('a stale or foreign upload cannot replace the company picture', async () => {
  for (const stale of [true, false]) {
    const f = fixture();
    f.client.post = async () => {
      if (stale) f.invalidate();
      return { data: { fileUrl: stale ? url : url.replace('/4/', '/12/') } };
    };
    await assert.rejects(f.api.savePicture(admin, new FormData()));
    assert.equal(f.calls.length, 0);
  }
});
