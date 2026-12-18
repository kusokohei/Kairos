import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

export const config = {
  port: Number(process.env.PORT || 8787),
  publicBaseUrl: process.env.PUBLIC_BASE_URL || `http://localhost:${process.env.PORT || 8787}`,
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  dbPath: process.env.KAIROS_DB_PATH || path.resolve(__dirname, '../data/kairos.db'),
  encryptionKey: process.env.KAIROS_ENCRYPTION_KEY || '',
  anilist: {
    clientId: process.env.ANILIST_CLIENT_ID || '',
    clientSecret: process.env.ANILIST_CLIENT_SECRET || '',
    redirectUri:
      process.env.ANILIST_REDIRECT_URI ||
      `http://localhost:${process.env.PORT || 8787}/api/auth/anilist/callback`,
  },
  mal: {
    clientId: process.env.MAL_CLIENT_ID || '',
    clientSecret: process.env.MAL_CLIENT_SECRET || '',
    redirectUri:
      process.env.MAL_REDIRECT_URI ||
      `http://localhost:${process.env.PORT || 8787}/api/auth/mal/callback`,
  },
  kitsu: {
    clientId: process.env.KITSU_CLIENT_ID || '',
    clientSecret: process.env.KITSU_CLIENT_SECRET || '',
  },
  tmdb: {
    apiKey: process.env.TMDB_API_KEY || '',
  },
};
