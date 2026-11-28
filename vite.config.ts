import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import vue from '@vitejs/plugin-vue'
import { defineConfig, loadEnv, type ViteDevServer } from 'vite'
import { serveTutor } from './server/tutor.ts'

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env }
  const installTutor = (server: Pick<ViteDevServer, 'middlewares'>) => {
    server.middlewares.use((req, res, next) => {
      if (req.url?.split('?')[0] !== '/api/chat') return next()
      void serveTutor(req, res, env)
    })
  }
  return {
    plugins: [react(), vue(), tailwindcss(), {
      name: 'risse-tutor',
      configureServer: installTutor,
      configurePreviewServer: installTutor,
    }],
  }
})
