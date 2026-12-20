import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// 앱 코드와 라이브러리를 나눠 담아요. 앱만 다시 배포하면 라이브러리 파일은 브라우저에 남아 있던 걸 그대로 써요.
const VENDOR_CHUNKS = {
  react: ['react', 'react-dom', 'react-router', 'react-router-dom', 'scheduler', '@remix-run'],
  supabase: ['@supabase'],
};
const vendorChunk = (id) => {
  const match = id.match(/node_modules\/((?:@[^/]+\/)?[^/]+)/);
  if (!match) return undefined;
  const name = match[1];
  return Object.keys(VENDOR_CHUNKS).find((chunk) => VENDOR_CHUNKS[chunk].some((pkg) => name === pkg || name.startsWith(`${pkg}/`)));
};

// Supabase 서버와 미리 연결해 둬요. 로그인 확인·데이터 요청이 연결 준비를 기다리지 않아요.
const preconnectSupabase = (url) => ({
  name: 'preconnect-supabase',
  transformIndexHtml: () => {
    if (!url) return [];
    let origin;
    try { origin = new URL(url).origin; } catch { return []; }
    return [{ tag: 'link', attrs: { rel: 'preconnect', href: origin, crossorigin: '' }, injectTo: 'head' }];
  },
});

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    plugins: [react(), preconnectSupabase(env.VITE_SUPABASE_URL?.trim())],
    build: {
      rollupOptions: {
        output: { manualChunks: vendorChunk },
      },
    },
  };
});
