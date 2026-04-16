import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';
import removeConsole from 'vite-plugin-remove-console';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],

  zip: {
    artifactTemplate: 'leadq-{{version}}.zip',
  },

  vite: (env) => ({
    plugins: [
      tailwindcss(),
      ...(env.mode === 'production' ? [removeConsole()] : []),
    ],
    build: {
      sourcemap: env.mode !== 'production',
    },
  }),

  manifest: {
    name: 'LeadQ',
    version: '1.0.0',
    manifest_version: 3,
    description: 'Capture, enrich and stage leads directly from the web.',
    permissions: ['activeTab', 'scripting', 'storage', 'identity', 'notifications'],
    host_permissions: ['https://www.linkedin.com/*', '*://*/*'],
    icons: {
      '16': 'icons/icon16.svg',
      '32': 'icons/icon32.svg',
      '48': 'icons/icon48.svg',
      '128': 'icons/icon128.svg',
    },
    action: {
      default_popup: 'popup.html',
      default_icon: { '48': 'icons/icon48.svg' },
    },
  },
});
