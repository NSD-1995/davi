import { PHASE_DEVELOPMENT_SERVER } from 'next/constants.js';

/** @type {import('next').NextConfig} */
export default (phase) => ({
  reactStrictMode: true,
  async redirects(){return [
    {source:'/davi',destination:'/davi/dashboard',permanent:false},
    {source:'/davi/reports',destination:'/davi/dashboard?tab=reports',permanent:false},
    {source:'/davi/users',destination:'/davi/settings?tab=Account%20and%20Security',permanent:false},
    {source:'/davi/usage',destination:'/davi/curriculum-studio?tab=usage',permanent:false},
    ...['billing','payments','invoices','pricing'].map(module=>({source:'/davi/'+module,destination:'/davi/dashboard',permanent:false})),
  ];},
  async headers(){return [{source:'/sw.js',headers:[{key:'Cache-Control',value:'no-cache, no-store, must-revalidate'},{key:'Service-Worker-Allowed',value:'/'}]}];},
  // Keep dev chunks separate from production builds. Running `next build`
  // while the dev server is active otherwise corrupts its Webpack module cache.
  distDir: phase === PHASE_DEVELOPMENT_SERVER ? '.next-dev' : '.next',
});
