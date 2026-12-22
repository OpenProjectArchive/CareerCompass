// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

// GitHub Pages: https://openprojectarchive.github.io/CareerCompass
// 커스텀 도메인을 붙이면 site 를 도메인으로 바꾸고 base 를 '/' 로 바꾸면 됩니다.
export default defineConfig({
  site: 'https://openprojectarchive.github.io',
  base: '/CareerCompass',
  trailingSlash: 'ignore',
  integrations: [react(), sitemap()],
  vite: {
    plugins: [tailwindcss()],
  },
});
