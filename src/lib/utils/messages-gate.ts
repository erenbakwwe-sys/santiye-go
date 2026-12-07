/** Mesajlar sayfasında ne gösterileceğini seçer. Kimlik kontrolü bitmeden giriş uyarısı gösterilmez. */

export type MessagesGateState = 'loading' | 'login' | 'ready';

export function messagesGateState(isAuthenticating: boolean, currentUserId: string | null): MessagesGateState {
  if (isAuthenticating) return 'loading';
  return currentUserId ? 'ready' : 'login';
}
