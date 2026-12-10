import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  build: {
    target: 'es2020',
    rolldownOptions: {
      output: {
        codeSplitting: {
          minSize: 15000,
          groups: [
            {
              name: 'react-vendor',
              test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)/,
              priority: 20,
            },
            {
              name: 'neon-vendor',
              test: /node_modules[\\/]@neon[\\/]/,
              priority: 15,
            },
            {
              name: 'store-core',
              test: /src[\\/](context|lib|utils)[\\/]/,
              priority: 12,
            },
            {
              name: 'ui-icons',
              test: /node_modules[\\/]lucide-react/,
              priority: 10,
            },
          ],
        },
      },
    },
  },
})
