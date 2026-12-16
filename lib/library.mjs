import { storageKey } from './score-practice.mjs';

export const osmdScores = 'https://raw.githubusercontent.com/opensheetmusicdisplay/opensheetmusicdisplay/3344d0ba3f8f810cd0dee1979b80279d88c5012b/test/data/';

function noctave(slug, credit, license) {
  return {
    url: `/scores/${slug}.musicxml`,
    edition: `https://noctavepiano.com/partitions/${slug}/`,
    credit, license,
  };
}

export const catalog = [
  { id: 'demo', title: 'Primeros pasos', composer: 'Playback Lab', detail: '4 compases · selección y práctica', url: '/demo.musicxml' },
  { id: 'alkan', title: '20 ans', composer: 'Charles-Valentin Alkan', detail: 'Grande sonate « Les quatre âges » · Op. 33, I', url: '/alkan/opening.musicxml',
    practiceTitle: '20 ans · Primer sistema', pdf: '/alkan/20-ans.pdf', pages: 13 },
  { id: 'clementi', title: 'Sonatina Op. 36 n.º 1 · I', composer: 'Muzio Clementi', detail: '38 compases · repeticiones', file: 'MuzioClementi_SonatinaOpus36No1_Part1.xml', sha: 'fb2b3feff9e6e26357a30de4a507651023e77c5cc545f5e22effba51b06d56c0' },
  { id: 'bach', title: 'Preludio en Do mayor · BWV 846', composer: 'J. S. Bach', detail: '35 compases · ligaduras', file: 'JohannSebastianBach_PraeludiumInCDur_BWV846_1.xml', sha: '8681e72dc9712a8ea4555135d5752d10ebfb44e84d2f7046434626be10ba43a4' },
  { id: 'mozart-k545', title: 'Sonata en Do mayor · K. 545, I', composer: 'W. A. Mozart',
    detail: '73 compases · escalas y bajo de Alberti',
    ...noctave('mozart-sonate-k545-1', 'Alejandro Sierra / Mutopia Project, CC BY-SA 3.0', 'CC BY-SA 4.0') },
  { id: 'moonlight', title: 'Claro de luna · Op. 27 n.º 2, I', composer: 'Ludwig van Beethoven',
    detail: '69 compases · tresillos y voces simultáneas',
    ...noctave('beethoven-sonate-op27-2-1', 'Stewart Holmes / Mutopia Project, CC BY-SA 2.5', 'CC BY-SA 4.0') },
  { id: 'chopin', title: 'Preludio en Mi menor · Op. 28 n.º 4', composer: 'Frédéric Chopin',
    detail: '26 compases · anacrusa y acordes cromáticos',
    ...noctave('chopin-prelude-op28-4', 'Magnus Lewis-Smith / Mutopia Project', 'CC0 1.0') },
  { id: 'melodie', title: 'Melodía · Op. 68 n.º 1', composer: 'Robert Schumann',
    detail: '20 compases · independencia de manos',
    ...noctave('schumann-melodie-op68-1', 'Philippe Hézaine / Mutopia Project, CC BY-SA 2.5', 'CC BY-SA 4.0') },
  { id: 'arabesque', title: 'Arabesque · Op. 100 n.º 2', composer: 'Friedrich Burgmüller',
    detail: '33 compases · coordinación y velocidad',
    ...noctave('burgmuller-op100-2', 'Bas Wassink / Mutopia Project', 'CC0 1.0') },
  { id: 'satie', title: 'Gymnopédie n.º 1', composer: 'Erik Satie',
    detail: '47 compases · saltos y acompañamiento',
    ...noctave('satie-gymnopedie-1', 'Evin Robertson / Mutopia Project', 'CC0 1.0') },
  { id: 'clementi-3', title: 'Sonatina Op. 36 n.º 3 · I', composer: 'Muzio Clementi',
    detail: '64 compases · Spiritoso · dos manos en partes separadas',
    file: 'MuzioClementi_SonatinaOpus36No3_Part1.xml', sha: 'bd1996900c51eabc484724ce226fc62c13e43a8074245e08c8d6766fd83e6143' },
  { id: 'mozart', title: 'An Chloe · K. 524', composer: 'W. A. Mozart', detail: '18 compases · fragmento para voz y piano', file: 'Mozart_AnChloe.xml', sha: '937e753a4b194aec204d6b52f87f092b19b87c6d52375ef314af2fd3535f5168' },
  { id: 'schumann', title: 'Im wunderschönen Monat Mai', composer: 'Robert Schumann', detail: '27 compases · anacrusa · voz y piano', file: 'Dichterliebe01.xml', sha: '614ce3126f63791bea526af71e24fb8ee3e64e8807d0f5fdcfd4184d581d9825' },
  { id: 'saltarello', title: 'Saltarello', composer: 'Anónimo', detail: '22 compases · primera y segunda casilla', file: 'Saltarello.xml', sha: '3a6ebc2dca0359e1d6ece0f2c8b742d8fdd766f3f5cec2009e7962f652168acd' },
  { id: 'repeat-study', title: 'Laboratorio de repeticiones', composer: 'Playback Lab', detail: '4 compases · anacrusa, ligaduras y cambios de tempo', url: '/repeat-tempo.musicxml' },
].map(entry => ({ ...entry, url: entry.url || osmdScores + entry.file }));

export const MAX_XML_BYTES = 5 * 1024 * 1024;
export async function hashXml(xml) { return (await storageKey(xml)).split(':').at(-1); }
export const sessionKey = hash => `piano-session:v1:${hash}`;
export function readSession(storage, hash) {
  try {
    const data = JSON.parse(storage.getItem(sessionKey(hash)) || '{}');
    return {
      position: Number.isFinite(data.position) && data.position >= 0 ? data.position : 0,
      performanceBeat: Number.isFinite(data.performanceBeat) && data.performanceBeat >= 0 ? data.performanceBeat : 0,
      bpm: Number.isFinite(data.bpm) && data.bpm >= 30 && data.bpm <= 220 ? data.bpm : undefined,
      zoom: [70, 85, 100, 115, 130].includes(data.zoom) ? data.zoom : 100,
      channel: typeof data.channel === 'string' ? data.channel : 'all',
      region: data.region && Number.isFinite(data.region.start) && Number.isFinite(data.region.end)
        && data.region.start >= 0 && data.region.end > data.region.start ? data.region : null,
      loop: data.loop === true,
      ...(data.hands && typeof data.hands === 'object' ? {hands:data.hands} : {}),
    };
  } catch { return {}; }
}

// One transaction per operation. XML never shares a storage record with annotations.
export function scoreCache(operation, value) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('piano-library-v1', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('scores', { keyPath: 'id' });
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('La biblioteca está abierta en otra versión. Cerrá las otras pestañas y volvé a intentar.'));
    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction('scores', operation === 'put' || operation === 'delete' ? 'readwrite' : 'readonly');
      const objectStore = transaction.objectStore('scores');
      const result = operation === 'all' ? objectStore.getAll() : objectStore[operation](value);
      transaction.oncomplete = () => { db.close(); resolve(result.result); };
      transaction.onabort = () => { db.close(); reject(transaction.error || new Error('No se pudo guardar la biblioteca.')); };
      transaction.onerror = () => { db.close(); reject(transaction.error); };
    };
  });
}

export async function fetchScore(entry) {
  const response = await fetch(entry.url, { signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error('La fuente no respondió. Volvé a intentar con conexión.');
  const data = await response.arrayBuffer();
  if (data.byteLength > MAX_XML_BYTES) throw new Error('La partitura supera el límite de 5 MB.');
  if (entry.sha) {
    const digest = await crypto.subtle.digest('SHA-256', data);
    const actual = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    if (actual !== entry.sha) throw new Error('La fuente cambió. No se cargó una versión distinta de la verificada.');
  }
  return new TextDecoder().decode(data);
}

export const channelId = note => `${note.part}/${note.staff}`;
export function audibleNotes(notes, channel) {
  return channel === 'all' ? notes : notes.filter(note => channelId(note) === channel);
}
