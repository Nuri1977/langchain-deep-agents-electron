import { resolve } from 'path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  main: {
    build: {
      // Lesson 14: @langchain/quickjs pulls in ESM-only packages. The main bundle is
      // CommonJS, so Vite bundles them in instead of leaving them to require().
      externalizeDeps: {
        exclude: [
          '@langchain/quickjs',
          'estree-walker',
          'magic-string',
          'p-queue',
          '@sveltejs/acorn-typescript'
        ]
      }
    }
  },
  preload: {},
  renderer: {
    resolve: {
      alias: {
        '@renderer': resolve('src/renderer/src')
      }
    },
    plugins: [react(), tailwindcss()]
  }
})
