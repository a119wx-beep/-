import type { UserSessionProfile } from '../types/heritage';

/**
 * Auth provider contract designed for modular future integration with Firebase Auth
 * and Artisan Dashboards without restructuring existing application views.
 */
export interface AuthProviderContract {
  readonly providerId: 'demo' | 'firebase';
  getCurrentSession(): UserSessionProfile;
  isAuthenticationRequired(): boolean;
}

export class DemoAuthProvider implements AuthProviderContract {
  readonly providerId = 'demo' as const;

  getCurrentSession(): UserSessionProfile {
    return {
      id: 'demo-visitor-alahsa',
      displayName: 'زائر في وضع العرض التجريبي',
      role: 'demo_learner',
      isDemoMode: true,
      persistenceMode: 'local_storage',
    };
  }

  isAuthenticationRequired(): boolean {
    return false;
  }
}

export const activeAuthProvider: AuthProviderContract = new DemoAuthProvider();
