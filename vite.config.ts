/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { configDefaults } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/',
  plugins: [react()],
  server: {
    proxy: {
      // Ikuti PORT yang sama dengan server Mode Kelas (default 8787).
      '/api': {
        target: `http://127.0.0.1:${process.env.PORT ?? 8787}`,
        changeOrigin: true,
        ws: true,
      },
    },
  },
  test: {
    passWithNoTests: true,
    // Worktree builder ada di .claude/worktrees; jangan ikut dites dari root.
    exclude: [...configDefaults.exclude, '.claude/**'],
  },
});
