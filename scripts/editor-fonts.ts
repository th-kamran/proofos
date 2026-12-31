// Copies the drawing editor's fonts into public/, so a browser never has to fetch them from another website.
import { cp, rm } from 'node:fs/promises';
const to = 'public/excalidraw/fonts';
await rm(to, { recursive: true, force: true });
await cp('node_modules/@excalidraw/excalidraw/dist/prod/fonts', to, { recursive: true, filter: path => !path.includes('Xiaolai') }); // Xiaolai is 13 MB of Chinese characters
