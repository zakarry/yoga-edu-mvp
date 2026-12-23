import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';

export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    include: ['@line/liff'],
  },
  build: {
    rollupOptions: {
      output: {
        /*
          2026-12-23（第5段階）: 本体のJSが1つで657KB（圧縮後206KB）あり、
          最初の表示が重かった。外部ライブラリを別のファイルに分ける。
          やっていることは「同じ中身を別ファイルに置く」だけで、
          動きは何も変わらない。版を上げない限り中身が変わらないので、
          2回目以降の読み込みでは使い回される。
        */
        manualChunks: {
          react: ['react', 'react-dom'],
          supabase: ['@supabase/supabase-js'],
          liff: ['@line/liff'],
        },
      },
    },
  },
});
