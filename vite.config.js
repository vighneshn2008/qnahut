import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { createHub } from './server/hub.js';

function roomServerPlugin() {
  const hub = createHub();
  function install(server) {
    hub.attach(server.httpServer);
    server.middlewares.use(hub.middleware);
  }
  return {
    name: 'qnahut-room-server',
    configureServer: install,
    configurePreviewServer: install,
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  base: './',
  plugins: [react(), roomServerPlugin()],
  server: {
    host: true,
    port: 3000,
  },
  preview: {
    host: true,
    port: 3000,
  },
});
