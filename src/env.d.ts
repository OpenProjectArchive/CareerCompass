/// <reference types="astro/client" />

/**
 * pdf.js 워커는 번들러에게 URL 로만 요청합니다. 이력서 PDF 를 올릴 때만
 * 동적으로 불러오므로 첫 화면 용량에는 들어가지 않습니다.
 */
declare module 'pdfjs-dist/build/pdf.worker.min.mjs?url' {
  const url: string;
  export default url;
}
