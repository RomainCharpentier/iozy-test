import { apiRequest } from '@/api/client'

/** La version en ligne : `1.0.N` (N = rang du commit sur main) et le commit ; null si inconnus */
export interface SiteVersion {
  version: string | null
  commit: string | null
}

export const versionApi = {
  // `no-store` : c'est la version du serveur à cet instant, jamais une copie du navigateur
  current: (): Promise<SiteVersion> =>
    apiRequest<SiteVersion>('/api/health', { cache: 'no-store' }),
}
