const runtimeApiUrl =
  typeof window !== 'undefined' ? ((window as any).__API_URL__ as string | undefined) : undefined;

export const environment = {
  production: true,
  apiBaseUrl: (runtimeApiUrl || 'https://centerlogeen-api.onrender.com').replace(/\/+$/, '')
};
