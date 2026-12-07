import createClient from 'openapi-fetch';
import type { paths } from '@/api/generated/schema';
import { env } from '@/config/env';

export const apiClient = createClient<paths>({
  baseUrl: env.VITE_API_BASE_URL,
});
