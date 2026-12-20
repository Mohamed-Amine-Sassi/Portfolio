import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import { loadEnv } from 'vite';

// On Vercel, files in api/ are server functions. This runs them on your computer too.
const AGENT = 8008;
const localApi = {
  name: 'local-api',
  enforce: 'pre',
  configureServer(server) {
    const { GROQ_API_KEY } = loadEnv('development', process.cwd(), '');
    if (!server.httpServer) return; // astro check
    if (existsSync('.venv/bin/python')) {
      let agent;
      const start = () => { agent?.kill(); agent = spawn('.venv/bin/python', ['-m', 'agent.dev', String(AGENT)], { stdio: ['pipe', 'inherit', 'inherit'], env: { ...process.env, GROQ_API_KEY } }); };
      const restart = (file) => { if (/\/content\/.*\.yaml$|\/agent\/.*\.py$/.test(file)) { agent.kill(); agent.once('exit', start); } };
      start();
      server.watcher.add(['agent', 'content']).on('change', restart);
      server.httpServer?.once('close', () => agent.kill());
    } else console.warn('The chatbot is off. Once: python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt');
  },
};

const address = process.env.VERCEL_PROJECT_PRODUCTION_URL; // set by Vercel

export default defineConfig({
  site: address && `https://${address}`,
  // Only scripts from this build may run. The rest of the headers are in vercel.json.
  security: {
    csp: {
      directives: ["default-src 'none'", "connect-src 'self'", "img-src 'self' blob: data:", "font-src 'self'", "base-uri 'none'", "form-action 'self'"],
      scriptDirective: { resources: ["'self'"] },
      styleDirective: { resources: ["'self'", "'unsafe-inline'"] },
    },
  },
  integrations: [react()],
  devToolbar: { enabled: false },
  vite: { plugins: [localApi], server: { proxy: { '/api/ask': `http://127.0.0.1:${AGENT}` } } },
});
