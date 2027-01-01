'use client';
// The drawing editor is Excalidraw (MIT licence). This file loads one goal's board into it, saves every change, and merges with what another device saved.
import '@excalidraw/excalidraw/index.css';
import './board.css';
import { memo, useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { CaptureUpdateAction, convertToExcalidrawElements, Excalidraw, getCommonBounds, getDataURL, hashElementsVersion, MainMenu, newElementWith, reconcileElements, restoreElements, useHandleLibrary } from '@excalidraw/excalidraw';
import type { AppState, BinaryFileData, BinaryFiles, ExcalidrawImperativeAPI, LibraryItems } from '@excalidraw/excalidraw/types';
import type { OrderedExcalidrawElement as Shape } from '@excalidraw/excalidraw/element/types';
import type { PlanGoal, PlanStep, SaveState } from './plan.tsx';

(window as { EXCALIDRAW_ASSET_PATH?: string }).EXCALIDRAW_ASSET_PATH = '/excalidraw/'; // its fonts are served by this app
type Doc = { version: number; background: string | null; grid: boolean; elements: Shape[]; files: string[] };
type Scene = { shapes: readonly Shape[]; app: Pick<AppState, 'viewBackgroundColor' | 'gridModeEnabled'> & Partial<AppState>; files: BinaryFiles };
const ROOM = { top: 76, bottom: 64 }; // kept clear of drawing when the view is set, for the toolbars
/* The page has the colour of the chosen board. The editor darkens its canvas with a filter, so the two dark ones are what the filter turns into the right colour.
   A board can be opened on a device with another choice, so an untouched page is stored as PLAIN and never as one of these. */
const PAPERS = { green: '#c3dcd5', black: '#e9ebea', white: '#f5f6f1' }, PLAIN = '#f5faff', boardNow = () => (document.documentElement.dataset.board ?? 'green') as keyof typeof PAPERS;
const shown = (stored: string | null) => !stored || stored === PLAIN ? PAPERS[boardNow()] : stored, kept = (page: string) => page === PAPERS[boardNow()] ? PLAIN : page;
const keyOf = (s: Scene) => [hashElementsVersion(s.shapes), s.shapes.length, s.app.viewBackgroundColor, s.app.gridModeEnabled].join();
const picturesIn = (shapes: readonly Shape[]) => [...new Set(shapes.flatMap(s => s.type === 'image' && s.fileId && !s.isDeleted ? [s.fileId] : []))];
const reason = (status: number): SaveState => status === 401 ? 'signedout' : status === 413 ? 'toobig' : status === 422 || status === 404 ? 'refused' : 'retry';

/** Keeps the board and the server in step. The server only accepts a save made on top of its latest version; anything newer is merged here first. */
function connect(url: string, api: ExcalidrawImperativeAPI, doc: Doc, tell: (s: SaveState) => void) {
  let scene: Scene | null = null, saved = '', seen = '', version = doc.version, stored = new Set(doc.files), running: Promise<boolean> | null = null, timer: ReturnType<typeof setTimeout> | undefined, since = 0, wait = 0, open = true;
  const dirty = () => !!scene && !!saved && keyOf(scene) !== saved;
  const show = (s: SaveState) => { if (open) tell(s); };

  const pictures = () => Promise.all(picturesIn(api.getSceneElements() as Shape[]).filter(id => !api.getFiles()[id]).map(async id => {
    const r = await fetch(`${url}/files/${id}`); if (!r.ok) return;
    const b = await r.blob(); if (open) api.addFiles([{ id, mimeType: b.type, dataURL: await getDataURL(b), created: Date.now() } as BinaryFileData]);
  })).catch(() => {});

  const merge = (d: Doc) => {
    if (!scene || d.version <= version) return;
    const mine = dirty(), app = mine ? scene.app : { ...scene.app, viewBackgroundColor: shown(d.background), gridModeEnabled: d.grid };
    const shapes = reconcileElements(scene.shapes, restoreElements(d.elements, null) as unknown as Parameters<typeof reconcileElements>[1], scene.app as AppState);
    version = d.version; stored = new Set(d.files); scene = { ...scene, shapes, app };
    if (!mine) saved = keyOf(scene);
    if (open) { api.updateScene({ elements: shapes, appState: { viewBackgroundColor: app.viewBackgroundColor, gridModeEnabled: app.gridModeEnabled }, captureUpdate: CaptureUpdateAction.NEVER }); pictures(); }
  };
  /** Takes a picture the server refused off the board, so a board that says "Saved" has nothing missing on it. */
  const drop = (id: string, why: string) => {
    scene = { ...scene!, shapes: scene!.shapes.map(x => x.type === 'image' && x.fileId === id ? newElementWith(x, { isDeleted: true }) : x) };
    if (open) { api.updateScene({ elements: scene.shapes, captureUpdate: CaptureUpdateAction.NEVER }); api.setToast({ message: `${why} The picture was taken off the board.`, closable: true, duration: 12_000 }); }
  };
  /** One attempt: new pictures first, then the drawing, so a saved board never points at a missing picture. */
  const attempt = async (): Promise<SaveState> => {
    const s = scene!, key = keyOf(s), shapes = s.shapes.filter(x => !x.isDeleted || x.updated > Date.now() - 864e5); // deletions are kept for a day, so a merge does not bring them back
    for (const id of picturesIn(shapes)) if (!stored.has(id) && s.files[id]) {
      const r = await fetch(`${url}/files/${id}`, { method: 'PUT', body: await (await fetch(s.files[id].dataURL)).blob() });
      if (r.status === 422 || r.status === 413) { drop(id, (await r.json()).message); return 'saving'; }
      if (!r.ok) return reason(r.status);
      stored.add(id);
    }
    const body = JSON.stringify({ base: version, background: kept(s.app.viewBackgroundColor), grid: !!s.app.gridModeEnabled, elements: shapes });
    const r = await fetch(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body, keepalive: body.length < 20_000 });
    if (r.status === 409) { merge(await r.json()); return 'saving'; }
    if (!r.ok) return reason(r.status);
    const d = await r.json(); version = d.version; stored = new Set(d.files); saved = key; return 'saved';
  };
  const flush = (): Promise<boolean> => running ??= (async () => {
    clearTimeout(timer); since = 0;
    try { while (dirty()) { show('saving'); const s = await attempt(); if (s !== 'saving' && s !== 'saved') { show(s); again(); return false; } } }
    catch { show('retry'); again(); return false; }
    wait = 0; show(version ? 'saved' : 'new');
    return true;
  })().finally(() => { running = null; });
  const again = () => { if (!open) return; wait = Math.min(60, Math.max(3, wait * 2)); timer = setTimeout(flush, wait * 1000); };

  return {
    flush, dirty, pictures,
    /** Takes the scene as it is now as the starting point, with nothing to save. */
    start: (s: Scene) => { scene = s; saved = seen = keyOf(s); show(version ? 'saved' : 'new'); },
    change: (s: Scene) => {
      if (!saved) return;
      scene = s;
      const key = keyOf(s); if (key === seen) return; // the editor also reports when only the screen moved
      seen = key; if (key === saved) return;
      show('saving'); clearTimeout(timer); since ||= Date.now();
      timer = setTimeout(flush, Math.max(0, Math.min(1000, since + 6000 - Date.now()))); // a second after the last change, or every six while drawing
    },
    refresh: async () => {
      if (running) return;
      const r = await fetch(`${url}?since=${version}`, { cache: 'no-store' }).catch(() => null);
      if (r?.status === 200) merge(await r.json());
      if (dirty()) flush();
    },
    stop: () => { flush(); open = false; clearTimeout(timer); },
  };
}

type Skeleton = NonNullable<Parameters<typeof convertToExcalidrawElements>[0]>;
const box = (id: string, x: number, y: number, width: number, text: string, strokeWidth = 2) => ({ type: 'rectangle', id, x, y, width, height: 70, strokeWidth, roundness: { type: 3 }, label: { text, fontSize: 20 }, customData: { from: id } });
const stepBox = (s: PlanStep, x: number, y: number) => box(s.id, x, y, 260, `${s.title}\n${s.note}`);

/** A new board opens with the goal and the steps it already has, so planning does not start from an empty page. */
function firstDrawing(goal: PlanGoal, steps: PlanStep[]) {
  const top = box('goal', -230, 0, 460, `${goal.title}\n\nAchieved when: ${goal.done}\nDue ${goal.due}`, 4);
  const height = convertToExcalidrawElements([top] as Skeleton)[0].height, y = height + 130, left = -(steps.length * 260 + (steps.length - 1) * 50) / 2;
  return convertToExcalidrawElements([top, ...steps.flatMap((s, i) => {
    const x = left + i * 310, from = Math.max(-200, Math.min(200, x + 130));
    return [stepBox(s, x, y), { type: 'arrow', x: from, y: height + 8, points: [[0, 0], [x + 130 - from, y - height - 16]], start: { id: 'goal' }, end: { id: s.id } }];
  })] as Skeleton);
}

const library = {
  load: async () => ({ libraryItems: await fetch('/api/plans/library', { cache: 'no-store' }).then(r => r.ok ? r.json() : Promise.reject(new Error('The library could not be loaded.'))) as LibraryItems }),
  save: async ({ libraryItems }: { libraryItems: LibraryItems }) => { const r = await fetch('/api/plans/library', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(libraryItems) }); if (!r.ok) throw new Error('The library could not be saved.'); },
};

export default memo(function Board({ goal, steps, save, tell }: { goal: PlanGoal; steps: PlanStep[]; save: RefObject<() => Promise<boolean>>; tell: (s: SaveState) => void }) {
  const url = `/api/plans/${goal.id}`, [doc, setDoc] = useState<Doc | 'failed' | null>(null), [api, setApi] = useState<ExcalidrawImperativeAPI | null>(null);
  const link = useRef<ReturnType<typeof connect> | null>(null), latest = useRef<Scene | null>(null), first = useRef({ goal, steps });
  const load = useCallback(() => { setDoc(null); latest.current = null; fetch(url, { cache: 'no-store' }).then(r => r.ok ? r.json() : Promise.reject()).then(setDoc).catch(() => setDoc('failed')); }, [url]);
  useEffect(load, [load]);
  useHandleLibrary({ excalidrawAPI: api, adapter: library });

  useEffect(() => {
    if (!api || !doc || doc === 'failed') return;
    const fit = () => {
      const all = api.getSceneElements(); // a new board on a phone starts at the goal, because every step at once would be too small to read
      if (all.length) api.scrollToContent(!doc.version && innerWidth < 730 ? all.slice(0, 2) : all, { fitToContent: true, animate: false, canvasOffsets: ROOM });
    };
    if (goal.closed) { tell('view'); const l = connect(url, api, doc, () => {}), t = setTimeout(() => { fit(); l.pictures(); }, 300); return () => clearTimeout(t); }
    let gone = false;
    const l = link.current = connect(url, api, doc, tell), scene = () => ({ shapes: api.getSceneElementsIncludingDeleted() as readonly Shape[], app: api.getAppState(), files: api.getFiles() });
    const until = async (ok: () => boolean) => { while (!ok() && !gone) await new Promise(r => setTimeout(r, 30)); };
    (async () => {
      await until(() => !!latest.current); // the editor has finished opening what was loaded
      if (!doc.version && !doc.elements.length) {
        await Promise.race([document.fonts.load('20px Excalifont', goal.title), new Promise(r => setTimeout(r, 2500))]).catch(() => {}); // text is measured with the real font
        if (gone) return;
        if (!api.getSceneElements().length) api.updateScene({ elements: firstDrawing(first.current.goal, first.current.steps), captureUpdate: CaptureUpdateAction.NEVER });
      }
      if (gone) return;
      fit(); l.start(scene()); l.pictures();
    })();
    const seen = () => { document.hidden ? l.flush() : l.refresh(); }, online = () => { l.flush(); }, warn = (e: BeforeUnloadEvent) => { if (l.dirty()) e.preventDefault(); };
    document.addEventListener('visibilitychange', seen); window.addEventListener('online', online); window.addEventListener('beforeunload', warn);
    save.current = l.flush;
    return () => { gone = true; document.removeEventListener('visibilitychange', seen); window.removeEventListener('online', online); window.removeEventListener('beforeunload', warn); save.current = async () => true; link.current = null; l.stop(); };
  }, [api, doc, url, goal.closed, goal.title, save, tell]);

  // A step added from this screen also goes on the drawing, below everything else.
  const known = useRef(new Set(steps.map(s => s.id)));
  useEffect(() => {
    const added = steps.filter(s => !known.current.has(s.id)); if (!api || !added.length) return;
    added.forEach(s => known.current.add(s.id));
    const all = api.getSceneElementsIncludingDeleted(), shown = api.getSceneElements(), drawn = new Set(all.map(x => x.customData?.from)), missing = added.filter(s => !drawn.has(s.id)); if (!missing.length) return;
    const [left, , right, bottom] = shown.length ? getCommonBounds(shown) : [0, 0, 0, -60], x = (left + right - missing.length * 310 + 50) / 2;
    const boxes = convertToExcalidrawElements(missing.map((s, i) => stepBox(s, x + i * 310, bottom + 60)) as Skeleton);
    api.updateScene({ elements: [...all, ...boxes], captureUpdate: CaptureUpdateAction.IMMEDIATELY }); api.scrollToContent(boxes, { animate: true, canvasOffsets: ROOM });
  }, [steps, api]);

  if (doc === 'failed') return <div role="alert" className="grid h-full place-content-center justify-items-start gap-4 p-6"><p>The board could not be loaded. Nothing on it has changed.</p><button type="button" className="btn btn-now" onClick={load}>Try again</button></div>;
  if (!doc) return <p role="status" className="grid h-full place-content-center text-soft">Opening the board</p>;
  return <Excalidraw excalidrawAPI={setApi} theme={boardNow() === 'white' ? 'light' : 'dark'} name={goal.title} aiEnabled={false} autoFocus viewModeEnabled={goal.closed || undefined}
    initialData={{ elements: doc.elements, appState: { viewBackgroundColor: shown(doc.background), gridModeEnabled: doc.grid }, scrollToContent: true }}
    onChange={(shapes, app, files) => { latest.current = { shapes, app, files }; link.current?.change(latest.current); }}>
    <MainMenu>
      <MainMenu.DefaultItems.SaveAsImage /><MainMenu.DefaultItems.Export /><MainMenu.DefaultItems.LoadScene /><MainMenu.DefaultItems.SearchMenu /><MainMenu.DefaultItems.Help /><MainMenu.DefaultItems.ClearCanvas />
      <MainMenu.Separator /><MainMenu.DefaultItems.ChangeCanvasBackground />
    </MainMenu>
  </Excalidraw>;
});
