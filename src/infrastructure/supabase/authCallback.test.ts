import { describe, expect, it } from 'vitest';
import { authCallbackFromUrl } from './authCallback';

describe('enlaces de incorporación y recuperación', () => {
  it('admite los enlaces de recuperación e invitación enviados por Administración', () => {
    expect(authCallbackFromUrl('https://cer.test/auth/callback#access_token=test&refresh_token=test&type=recovery'))
      .toEqual({ flowType: 'implicit', recovery: true, isCallback: true });
    expect(authCallbackFromUrl('https://cer.test/auth/callback#access_token=test&refresh_token=test&type=invite'))
      .toEqual({ flowType: 'implicit', recovery: false, isCallback: true });
  });
  it('conserva PKCE para códigos y no interpreta las rutas de la aplicación como autenticación', () => {
    expect(authCallbackFromUrl('https://cer.test/auth/callback?code=test'))
      .toEqual({ flowType: 'pkce', recovery: false, isCallback: true });
    for (const hash of ['#records', '#settings?view=modules', '#type=recovery', '#access_token=test&type=recovery', '#access_token=test&refresh_token=test&type=unknown']) {
      expect(authCallbackFromUrl('https://cer.test/' + hash)).toEqual({ flowType: 'pkce', recovery: false, isCallback: false });
    }
  });
  it('reconoce el error de un enlace vencido sin confiar en su descripción ni aceptar una URL inválida', () => {
    expect(authCallbackFromUrl('https://cer.test/auth/callback#error=access_denied&error_description=untrusted')).toEqual({ flowType: 'pkce', recovery: false, isCallback: true });
    expect(authCallbackFromUrl('invalid')).toEqual({ flowType: 'pkce', recovery: false, isCallback: false });
  });
});
