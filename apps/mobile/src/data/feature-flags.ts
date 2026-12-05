/** Флаги сборки. Читаются напрямую из process.env, отсутствие переменной — выключено. */
export const socialLoginEnabled = ['1', 'true'].includes((process.env.EXPO_PUBLIC_ENABLE_SOCIAL_LOGIN ?? '').toLowerCase())
