import { z } from 'zod';

const envSchema = z.object({
  VITE_API_BASE_URL: z.string().min(1).default('/api/v1'),
  VITE_APP_NAME: z.string().min(1).default('Knowmili Learning Platform'),
  VITE_GOOGLE_CLIENT_ID: z.string().optional().default(''),
});

const parsed = envSchema.safeParse({
  VITE_API_BASE_URL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  VITE_APP_NAME: import.meta.env.VITE_APP_NAME || 'Knowmili Learning Platform',
  VITE_GOOGLE_CLIENT_ID: import.meta.env.VITE_GOOGLE_CLIENT_ID || '',
});

if (!parsed.success) {
  throw new Error(`Invalid frontend environment configuration: ${parsed.error.message}`);
}

export const env = parsed.data;
