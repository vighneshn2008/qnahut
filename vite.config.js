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
  // Fail loudly if the port is busy: moving to another one would hide the saved
  // quizzes (they belong to the address) and break links already shared.
  server: {
    host: true,
    port: 3000,
    strictPort: true,
  },
  preview: {
    host: true,
    port: 3000,
    strictPort: true,
  },
});
