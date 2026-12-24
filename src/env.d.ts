/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string;
  readonly VITE_SUPABASE_PROJECT_ID: string;
  readonly VITE_WALLET_CONNECT_PROJECT_ID?: string;
  readonly VITE_TREASURY_ADDRESS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
