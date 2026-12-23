import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

export default defineConfig({
  site: 'https://sandeshjung.com.np',
  trailingSlash: 'always',
  integrations: [react()],
});
