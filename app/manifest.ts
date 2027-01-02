import type { MetadataRoute } from 'next';
import { BOARDS } from '@/lib/labels.ts';
const icons = [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }];
export default (): MetadataRoute.Manifest => ({
  id: '/', name: 'ProofOS', short_name: 'ProofOS', description: 'Plan the day, attach the evidence, review it at night.', start_url: '/', display: 'standalone', background_color: BOARDS.green.color, theme_color: BOARDS.green.color,
  icons: [...icons, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '/icon-full-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
  share_target: { action: '/share', method: 'post', enctype: 'multipart/form-data', params: { title: 'title', text: 'text', url: 'url', files: [{ name: 'files', accept: ['image/*', 'application/pdf', 'text/plain', '.pdf', '.docx', '.xlsx', '.pptx', '.txt', '.md', '.csv'] }] } }, // ProofOS is in the share menu of the phone
  shortcuts: [{ name: 'Prove something', url: '/?add=prove', icons }, { name: 'Log a distraction', url: '/?add=slip', icons }, { name: 'Today’s missions', url: '/missions', icons }], // a long press on the app icon
});
