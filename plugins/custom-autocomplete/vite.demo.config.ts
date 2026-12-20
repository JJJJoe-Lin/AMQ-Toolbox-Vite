import { defineConfig } from 'vite';

export default defineConfig({
    root: './demo',
    server: {
        host: '127.0.0.1',
        port: 5174,
        fs: {
            allow: ['..'],
        },
    },
    build: {
        outDir: './dist',
        emptyOutDir: true,
    },
});
