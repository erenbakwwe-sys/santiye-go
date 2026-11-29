import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canUseCachedProfile, isAdminAllowed } from '../src/lib/utils/session-guards';

test('Supabase yapılandırılmamışsa (yerel demo) önbellek kaydı kullanılabilir', () => {
  assert.equal(
    canUseCachedProfile({ supabaseConfigured: false, sessionUserId: null, cachedProfileId: 'demo-1' }),
    true
  );
});

test('Supabase yapılandırılmış + oturum yok -> kullanılamaz', () => {
  assert.equal(
    canUseCachedProfile({ supabaseConfigured: true, sessionUserId: null, cachedProfileId: 'u-1' }),
    false
  );
  assert.equal(
    canUseCachedProfile({ supabaseConfigured: true, sessionUserId: undefined, cachedProfileId: 'u-1' }),
    false
  );
  assert.equal(
    canUseCachedProfile({ supabaseConfigured: true, sessionUserId: '', cachedProfileId: 'u-1' }),
    false
  );
});

test('Supabase yapılandırılmış + oturum var + id eşleşiyor -> kullanılabilir', () => {
  assert.equal(
    canUseCachedProfile({ supabaseConfigured: true, sessionUserId: 'u-1', cachedProfileId: 'u-1' }),
    true
  );
});

test('Supabase yapılandırılmış + oturum var + id farklı -> kullanılamaz', () => {
  assert.equal(
    canUseCachedProfile({ supabaseConfigured: true, sessionUserId: 'u-1', cachedProfileId: 'u-2' }),
    false
  );
});

test('Supabase yapılandırılmış + cachedProfileId boş -> kullanılamaz', () => {
  for (const cachedProfileId of ['', null, undefined]) {
    assert.equal(
      canUseCachedProfile({ supabaseConfigured: true, sessionUserId: 'u-1', cachedProfileId }),
      false
    );
  }
});

// isAdminAllowed: src/lib/supabase/middleware.ts ile aynı kural.
// yetkili = (RPC hatasız ve === true) VEYA (DB'den okunan profiles.role 'admin' | 'super_admin').
test('isAdminAllowed: rpc true -> true', () => {
  assert.equal(isAdminAllowed({ rpcResult: true, rpcFailed: false, profileRole: undefined }), true);
});

test('isAdminAllowed: rpc false + rol admin -> true', () => {
  assert.equal(isAdminAllowed({ rpcResult: false, rpcFailed: false, profileRole: 'admin' }), true);
});

test('isAdminAllowed: rpc false + rol super_admin -> true', () => {
  assert.equal(isAdminAllowed({ rpcResult: false, rpcFailed: false, profileRole: 'super_admin' }), true);
});

test('isAdminAllowed: rpc hata + rol admin -> true', () => {
  assert.equal(isAdminAllowed({ rpcResult: null, rpcFailed: true, profileRole: 'admin' }), true);
});

test('isAdminAllowed: rpc hata + rol yok -> false', () => {
  for (const profileRole of [undefined, null, '']) {
    assert.equal(isAdminAllowed({ rpcResult: null, rpcFailed: true, profileRole }), false);
  }
});

test('isAdminAllowed: rpc hata ama data true gelse bile hata sayılır (middleware: !adminErr şartı)', () => {
  assert.equal(isAdminAllowed({ rpcResult: true, rpcFailed: true, profileRole: undefined }), false);
});

test('isAdminAllowed: rpc false + rol company -> false', () => {
  assert.equal(isAdminAllowed({ rpcResult: false, rpcFailed: false, profileRole: 'company' }), false);
});

test("isAdminAllowed: rpc 'true' (metin) -> false", () => {
  assert.equal(isAdminAllowed({ rpcResult: 'true', rpcFailed: false, profileRole: undefined }), false);
  assert.equal(isAdminAllowed({ rpcResult: 1, rpcFailed: false, profileRole: undefined }), false);
});

test("isAdminAllowed: rol 'ADMIN' (büyük harf) -> false (middleware === ile birebir karşılaştırıyor)", () => {
  assert.equal(isAdminAllowed({ rpcResult: false, rpcFailed: false, profileRole: 'ADMIN' }), false);
  assert.equal(isAdminAllowed({ rpcResult: false, rpcFailed: false, profileRole: ' admin' }), false);
});
