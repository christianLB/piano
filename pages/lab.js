import { studyStorage, readyWorkspace, hasPendingEdits } from '../lib/workspace.mjs';

import { useEffect, useMemo, useRef, useState } from "react";
import { cursorBeat, parseMusicXML, sourcePosition, performancePosition } from "../lib/musicxml";
import { WebAudioTransport } from "../lib/playback";

import useTempo from '../components/piano/useTempo';
import { TempoBar, TempoDialog } from '../components/piano/Tempo';
import Practice from "../components/piano/Practice";
import Library from "../components/piano/Library";
import { audibleNotes, channelId, sessionKey } from "../lib/library.mjs";
import { restoreHands, mixHands, handByStaff } from '../lib/hands.mjs';
import StudioDialog from '../components/piano/StudioDialog';
import HandsPanel from '../components/piano/HandsPanel';
import VirtualKeyboard from '../components/piano/VirtualKeyboard';
import PracticeFeedback from '../components/piano/PracticeFeedback';
import PracticeProgress from '../components/piano/PracticeProgress';
import { startPractice, practiceInput, skipPractice, pitchName } from '../lib/practice-session.mjs';
import { musicSession, practicePlan, practiceScope, routeNote } from '../lib/music-session.mjs';
import { evidence, digest } from '../lib/learning.mjs';
import Lesson from '../components/piano/Lesson';
import { readProgress, saveProgress, practiceRecord, restorePractice, scopeKey } from '../lib/practice-progress.mjs';
import { measureRange, nextRound, passage } from '../lib/study.mjs';
import { practiceSummary } from '../lib/practice-progress.mjs';
import { playbackMarks } from '../lib/note-display.mjs';

const defaultOptions = { lead: false, echo: false, adaptive: false, expand: false };
const clampBpm = (value) => Math.max(30, Math.min(220, Number(value) || 80));

const revealCursor = (cursor) => {
  cursor.show();
  // Tailwind's img { height: auto } overrides OSMD's image height attribute.
  const element = cursor.cursorElement;
  if (!element) return;
  element.style.height = `${Number(element.getAttribute("height")) || 120}px`;
  element.style.width = `${Number(element.getAttribute("width")) || 5}px`;
  element.style.zIndex = "5";
  element.style.pointerEvents = "none";
};

export default function StudyGate(){
  const [ready,setReady]=useState(false);
  const [generation,setGeneration]=useState(0);
  const [error,setError]=useState('');
  useEffect(()=>{
    const update=()=>setGeneration(n=>n+1);
    window.addEventListener('piano-space-changed',update);
    readyWorkspace().then(()=>setReady(true)).catch(()=>setError('No se pudo acceder al almacenamiento. Revisá los permisos del navegador y volvé a intentar. Los originales se conservan.'));
    return ()=>window.removeEventListener('piano-space-changed',update);
  },[]);
  return ready?<PlaybackLab key={generation} switched={generation>0}/>:<main role={error?'alert':'status'} className="study-loading">{error||'Abriendo tu espacio de estudio…'}</main>;
}

function PlaybackLab({switched}) {
  const [writeError,setWriteError]=useState(()=>hasPendingEdits()?'Hay una anotación interrumpida. Abrí Biblioteca y exportá un respaldo para conservar las dos versiones.':'');
  useEffect(()=>{
    const warn=event=>setWriteError(event.detail);
    window.addEventListener('piano-write-error',warn);
    return ()=>window.removeEventListener('piano-write-error',warn);
  },[]);
  const mapRef = useRef(null);
  const passageRef = useRef(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [options, setOptions] = useState(defaultOptions);
  const [streak, setStreak] = useState(0);
  const [silent, setSilent] = useState(false);
  const pausedAt = useRef(null);
  const notebookRef = useRef(null);
  const containerRef = useRef(null);
  const osmdRef = useRef(null);
  const transportRef = useRef(null);
  const cursorPositionsRef = useRef([]);
  const cursorIndexRef = useRef(-1);
  const activeTimeline = useRef(null);
  const performanceBeat = useRef(0);
  const [pass, setPass] = useState(1);
  const [sourceXml, setSourceXml] = useState("");
  const [loop, setLoop] = useState(false);
  const [starting, setStarting] = useState(false);
  const [region, setRegion] = useState(null);
  const loadVersion = useRef(0);
  const loadQueue = useRef(Promise.resolve());
  const [score, setScore] = useState(null);
  const [bpm, setBpm] = useState(80);
  const [zoom, setZoom] = useState(100);
  const [position, setPosition] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentEntry, setCurrentEntry] = useState(null);
  useEffect(()=>{document.title=(currentEntry?.title||'Piano')+' · Playback Lab';},[currentEntry]);
  const [channel, setChannel] = useState('all');
  const [sessionError, setSessionError] = useState('');
  const sessionSnapshot = useRef(null);
  const lastSaved = useRef('');
  const viewportRef = useRef(null);
  const positionRef = useRef(0);
  const followRef = useRef(true);
  const [notebookOpen, setNotebookOpen] = useState(false);
  const [focus, setFocus] = useState(false);
  const [handsOpen, setHandsOpen] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [keyboardFolded, setKeyboardFolded] = useState(false);
  const [progressOpen, setProgressOpen] = useState(false);
  const [lesson,setLesson]=useState(null);
  const [locations,setLocations]=useState(new Map());
  const [progress, setProgress] = useState([]);
  const [progressError, setProgressError] = useState('');
  const [session, setSession] = useState(null);
  const sessionRef = useRef(null);
  const practiceContext = useRef(null);
  const practiceEpoch = useRef(0);
  const storePractice = (state, status = 'paused') => {
    const saved = practiceContext.current;
    if (!saved || !state) return;
    try {
      setProgress(saveProgress(studyStorage, saved.hash, practiceRecord(state, saved.context, status)));
      setProgressError('');
    } catch { setProgressError('No se pudo guardar el progreso. El almacenamiento está lleno, bloqueado o contiene datos que no se pudieron leer. Los datos anteriores se conservan.'); }
  };
  const finishPractice = (status = 'paused', keepInput = false) => {
    tempo.stop(keepInput);
    storePractice(sessionRef.current, status);
    sessionRef.current = null; setSession(null);
  };
  const updatePractice = next => {
    const previous = sessionRef.current;
    sessionRef.current = next;
    setSession(next);
    if (previous?.outcomes !== next.outcomes) storePractice(next);
    const group = next.groups[next.index];
    if (group && (previous?.groups !== next.groups || previous?.index !== next.index)) {
      performanceBeat.current = group.beat;
      setPosition(group.notes[0].sourceBeat);
    }
  };
  const launchPractice = (context, record = null, microphone = false) => {
    finishPractice('paused',microphone);
    pause();
    pausedAt.current = null;
    setSilent(false);
    setStreak(0);
    if (window.innerWidth <= 1050) setPanelOpen(false);
    const {groups}=practicePlan(score,context);
    if (!groups.length) { tempo.disconnect(); setProgressError('Este pasaje no tiene ataques para la mano elegida. Probá otra mano o región.'); return; }
    const next = record ? restorePractice(groups, record) : startPractice(groups);
    if (!next) { setProgressError('Ese intento no coincide con el pasaje actual. Podés repetirlo desde el principio; su resumen se conserva.'); return; }
    practiceContext.current = { hash: currentEntry.hash, context };
    setRegion(context.region);
    setHands(previous => ({ ...previous, mode: context.mode, mapping: context.mapping }));
    setChannel('all');
    practiceEpoch.current += 1;
    setKeyboardOpen(!microphone); setKeyboardFolded(false); setProgressOpen(false);
    updatePractice(next);
  };
  // Keep the completed attempt visible briefly, then start a fresh record.
  useEffect(() => {
    if (lesson || progressOpen || !session || session.index < session.groups.length || !region || !(options.adaptive || options.expand)) return;
    const context = practiceContext.current.context;
    const timer = setTimeout(() => {
      const next = nextRound(practiceSummary(session), streak, bpm, options.expand, score.measures, region);
      launchPractice({ ...context, region: next.region }, null, !!tempo.mic);
      if (options.adaptive) setBpm(next.bpm);
      setStreak(next.streak);
    }, 1100);
    return () => clearTimeout(timer);
  }, [session, region, options, streak, bpm, score, lesson, progressOpen]);

  const beginPractice = () => launchPractice(context);
  const restartPractice = () => {
    const context = practiceContext.current.context;
    finishPractice('ended',!!tempo.mic);
    launchPractice(context,null,!!tempo.mic);
  };
  const practiceNote = event => {
    if (sessionRef.current) {
      const next=practiceInput(sessionRef.current,event);
      updatePractice(next);
      if (event.source==='mic' && next.index===next.groups.length && !(region && (options.adaptive||options.expand))) tempo.disconnect();
    }
  };
  const [follow, setFollow] = useState(true);
  const [hands, setHands] = useState(() => restoreHands([], null));
  const [digits,setDigits] = useState({});
  const snapshot = selection=>musicSession({hash:currentEntry?.hash,selection,hands,region,pass,zoom,bpm,position});
  const context = practiceScope(snapshot()) || {mode:hands.mode,mapping:hands.mapping,region};
  const receiveNote=event=>routeNote(event,{
    activity:lesson?'learn':'practice',source:tempo.live?.take.source || (tempo.mic?'mic':'virtual'),
    timed:tempo.live?tempo.input:null, practice:practiceNote
  });
  const tempo = useTempo({
    score,hash:currentEntry?.hash,context,bpm,setBpm,container:containerRef.current,fail:setProgressError,
    prepare:(ctx,speed,clear,keys)=>{
      finishPractice('paused',true); pause(); pausedAt.current=null; setSilent(false);
      setChannel('all'); setRegion(ctx.region); setBpm(speed);
      setHands(old=>({...old,mode:ctx.mode,mapping:ctx.mapping}));
      practiceEpoch.current++;
      setKeyboardOpen(keys); setKeyboardFolded(false);
      if (clear) setFocus(true);
      return ()=>{setFocus(focus);setKeyboardOpen(keyboardOpen);setKeyboardFolded(keyboardFolded);};
    },
    move:(beat,source)=>{
      performanceBeat.current=beat; setPosition(source.beat); setPass(source.pass); syncCursor(source.beat);
    },
  });
  tempo.receive.current=receiveNote;
  const setupTempo=()=>{
    if (!score || loading || starting || tempo.live) return;
    finishPractice(); pause(); setProgressOpen(false); tempo.setPanel('setup');
  };
  const attempts = useMemo(()=>[...progress,...tempo.takes],[progress,tempo.takes]);
  const analysis=useMemo(()=>({plans:new Map(),
    cursorBeats:new Set(cursorPositionsRef.current.map(p=>p.beat.toFixed(5)))}),[score]);
  const data=useMemo(()=>score&&!loading ? evidence(score,attempts,locations,analysis) : {rows:[],unresolved:0},
    [score,loading,attempts,locations,analysis]);
  const overview=useMemo(()=>digest(data,hands.mode,null,'all',hands.mapping),[data,hands.mode,hands.mapping]);
  const canLearn=!tempo.live && !tempo.mic && !loading && !starting;
  const learn=(selection,settings={})=>{
    if(!canLearn) return;
    if(playing) pause();
    if(sessionRef.current?.held.length) updatePractice({...sessionRef.current,held:[]});
    setLesson({...snapshot(selection),...settings});
  };
  const activeGroup=tempo.live?.group || session?.groups[session.index];
  const hints=Object.fromEntries((activeGroup?.notes || []).map(n=>[n.pitch,digits[n.locations[0]]]));
  const pendingPitches = tempo.live ? tempo.live.group.notes.map(n=>n.pitch) : session?.groups[session.index]?.notes.filter(note => !session.accepted.includes(note.pitch)).map(note => note.pitch) || [];
  const resumable = progress.find(item => item.status === 'paused'
    && scopeKey(item.context) === scopeKey({ mode: hands.mode, mapping: hands.mapping, region }));
  const staffHands = useMemo(() => handByStaff(score?.staffChannels || [], hands.mapping), [score, hands.mapping]);
  const timeline = region ? score?.written : score?.performance;
  const soundingNotes = useMemo(() => {
    const notes = timeline?.notes || [];
    return channel !== 'all' ? audibleNotes(notes, channel) : mixHands(notes, hands);
  }, [timeline, channel, hands]);
  const noteMarks = useMemo(() => playbackMarks(soundingNotes, score?.staffChannels || []), [soundingNotes, score]);
  useEffect(() => { positionRef.current = position; }, [position]);
  useEffect(() => { followRef.current = follow; }, [follow]);
  useEffect(() => {
    const narrow = window.matchMedia('(max-width: 1050px)');
    const hideDrawer = () => { if (narrow.matches) setPanelOpen(false); };
    setPanelOpen(!narrow.matches);
    try { setNotebookOpen(studyStorage.getItem('piano-ui:notebook') === 'open'); } catch {}
    narrow.addEventListener('change', hideDrawer);
    return () => narrow.removeEventListener('change', hideDrawer);
  }, []);
  const toggleNotebook = open => {
    setNotebookOpen(open);
    if (open) {
      setFocus(false);
      if (window.innerWidth <= 1050) setPanelOpen(false);
    }
    try { studyStorage.setItem('piano-ui:notebook', open ? 'open' : 'closed'); } catch {}
  };

  const persistSession = () => {
    const snapshot = sessionSnapshot.current;
    if (!snapshot) return;
    const serialized = JSON.stringify(snapshot.data);
    if (lastSaved.current === snapshot.hash + serialized) return;
    try {
      studyStorage.setItem(sessionKey(snapshot.hash), serialized);
      lastSaved.current = snapshot.hash + serialized;
      setSessionError('');
    } catch { setSessionError('No se pudo guardar la posición. El almacenamiento del navegador está bloqueado o lleno.'); }
  };
  useEffect(() => {
    if (loading || !currentEntry) return;
    sessionSnapshot.current = { hash: currentEntry.hash, data: { position, bpm, zoom, channel, region, loop, hands, performanceBeat: performanceBeat.current } };
    if (!playing && !tempo.live) persistSession();
  }, [position, bpm, zoom, channel, region, loop, hands, currentEntry, loading, playing]);
  useEffect(() => {
    const timer = setInterval(persistSession, 1000);
    window.addEventListener('pagehide', persistSession);
    return () => { clearInterval(timer); window.removeEventListener('pagehide', persistSession); transportRef.current?.dispose(); };
  }, []);

  const syncCursor = (beat) => {
    const cursor = osmdRef.current?.cursor;
    const positions = cursorPositionsRef.current;
    if (!cursor || !positions.length) return;

    let index = positions.findLastIndex(item => item.beat <= beat + 0.0001);
    index = Math.max(0, index);
    if (index !== cursorIndexRef.current) {
      cursor.iterator = positions[index].iterator.clone();
      cursorIndexRef.current = index;
    }
    cursor.update();
    revealCursor(cursor);
    if (!sessionRef.current && followRef.current && viewportRef.current && cursor.cursorElement) {
      const viewport = viewportRef.current;
      const bounds = viewport.getBoundingClientRect(), marker = cursor.cursorElement.getBoundingClientRect();
      if (marker.top < bounds.top + 24 || marker.bottom > bounds.bottom - 24)
        viewport.scrollTop += marker.top - bounds.top - Math.min(100, bounds.height / 4);
    }
  };

  const loadScore = async (xml, entry, saved = {}) => {
    finishPractice();
    persistSession();
    sessionSnapshot.current = null;
    const version = ++loadVersion.current;
    setLoading(true);
    setRegion(null);
    setOptions(defaultOptions);
    setSilent(false);
    pausedAt.current = null;
    setError("");
    setPlaying(false);
    transportRef.current?.stop();

    const previous = loadQueue.current;
    let release;
    loadQueue.current = new Promise(resolve => { release = resolve; });
    await previous;
    if (version !== loadVersion.current) { release(); return; }
    try {
      const timeline = parseMusicXML(xml);
      const { OpenSheetMusicDisplay } = (await import("opensheetmusicdisplay")).default;
      const osmd = osmdRef.current || new OpenSheetMusicDisplay(containerRef.current, {
        backend: "svg",
        // A single observer below also handles side panels and restores the cursor.
        autoResize: false,
        drawTitle: false,
        drawComposer: false,
        drawFingerings: true,
        cursorsOptions: [{ type: 1, color: "#347d83", alpha: 0.45, follow: false }],
      });
      osmdRef.current = osmd;
      osmd.Zoom = (saved.zoom || 100) / 100;
      await osmd.load(xml);
      if (version !== loadVersion.current) return;
      const readingIssues = Object.entries(osmd.Sheet.SheetErrors?.measureErrors || {}).filter(([, errors]) => errors.length);
      const brokenMeasures = readingIssues.filter(([, errors]) => errors.some(message => message !== "Given Notes don't correspond to measure duration.")).map(([reference]) => reference);
      if (brokenMeasures.length) throw new Error(`El lector no pudo representar todos los símbolos de esta partitura (referencias: ${brokenMeasures.join(', ')}). Probá otra edición del MusicXML. El archivo original se conserva sin cambios.`);
      if (readingIssues.length) timeline.warnings.push('Esta edición contiene compases de duración irregular, como anacrusas. La reproducción sigue las duraciones del archivo.');
      osmd.render();

      const cursor = osmd.cursor;
      cursor.reset();
      revealCursor(cursor);
      const positions = [];
      const indexed = new Set();
      for (let i = 0; i < 10000 && !cursor.iterator.EndReached; i += 1) {
        const beat = cursorBeat(cursor.iterator,timeline.measures);
        const key = beat.toFixed(7);
        if (!indexed.has(key)) {
          indexed.add(key);
          positions.push({ beat, iterator: cursor.iterator.clone() });
        }
        cursor.next();
      }
      if (!cursor.iterator.EndReached) throw new Error("La partitura supera el límite de 10000 posiciones de navegación.");
      cursor.reset();
      revealCursor(cursor);
      cursorIndexRef.current = -1;
      cursorPositionsRef.current = positions.sort((a,b) => a.beat-b.beat);
      const restoredPosition = Math.min(saved.position || 0, timeline.totalBeats);
      const restoredRegion = saved.region && saved.region.end <= timeline.totalBeats ? saved.region : null;
      const restoredPerformance = Math.min(saved.performanceBeat || 0, timeline.performance.totalBeats);
      performanceBeat.current = Math.abs(sourcePosition(timeline.performance, restoredPerformance).beat - restoredPosition) < .01
        ? restoredPerformance : performancePosition(timeline.performance, restoredPosition);
      activeTimeline.current = timeline.performance;
      setBpm(clampBpm(saved.bpm || timeline.initialBpm));
      setZoom(saved.zoom || 100);
      setHands(restoreHands(timeline.staffChannels, saved.hands));
      setChannel(saved.channel === 'all' || timeline.notes.some(note => channelId(note) === saved.channel) ? saved.channel : 'all');
      setRegion(restoredRegion); setLoop(saved.loop || false);
      setPass(restoredRegion ? 1 : sourcePosition(timeline.performance, performanceBeat.current).pass);

      setPosition(restoredPosition);
      setScore(timeline);
      setSourceXml(xml);
      setCurrentEntry(entry);
      practiceContext.current = null;
      try { setProgress(readProgress(studyStorage, entry.hash)); setProgressError(''); }
      catch { setProgress([]); setProgressError('No se pudo leer el progreso guardado. Tus datos se conservaron sin cambios.'); }
      syncCursor(restoredPosition);
      positionRef.current = restoredPosition;
      return true;
    } catch (cause) {
      if (version !== loadVersion.current) return;
      setScore(null);
      setSourceXml(''); setCurrentEntry(null);
      containerRef.current?.replaceChildren();
      osmdRef.current = null;
      setError(cause instanceof Error ? cause.message : String(cause));
      return false;
    } finally {
      release();
      if (version === loadVersion.current) setLoading(false);
    }
  };

  const play = async () => {
    if (!score || playing || starting) return;
    finishPractice();
    if (window.innerWidth <= 1050) setPanelOpen(false);
    setStarting(true);
    setError("");
    try {
      const first = region ? measureRange(score.measures, region)[0] : 0;
      const entryBeat = options.lead && first ? score.measures[first - 1].startBeat : region?.start;
      const resume = pausedAt.current;
      transportRef.current ||= new WebAudioTransport(
        (beat) => {
          performanceBeat.current = beat;
          const source = activeTimeline.current ? sourcePosition(activeTimeline.current, beat) : {beat,pass:1};
          setSilent(transportRef.current.silent);
          setPosition(source.beat);
          setPass(source.pass);
          syncCursor(source.beat);
        },
        () => { setPlaying(false); setSilent(false); pausedAt.current = null; }
      );
      activeTimeline.current = timeline;
      const fromBeat = region
        ? (resume && resume.beat >= entryBeat && resume.beat < region.end ? resume.beat : entryBeat)
        : performanceBeat.current >= timeline.totalBeats ? 0 : performanceBeat.current;
      const started = await transportRef.current.play(
        soundingNotes,
        timeline.totalBeats,
        clampBpm(bpm),
        fromBeat,
        { endBeat: region?.end, loopStart: loop ? entryBeat : undefined, tempos: timeline.tempos,
          echo: region && options.echo, echoStart: entryBeat, silent: resume?.silent }
      );
      setPlaying(started);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setStarting(false);
    }
  };

  const pause = () => {
    const transport = transportRef.current;
    if (transport?.playing) {
      const beat = transport.pause();
      pausedAt.current = { beat, silent: transport.silent };
    } else transport?.pause();
    setPlaying(false);
  };

  const stop = () => {
    finishPractice();
    transportRef.current?.stop();
    pausedAt.current = null;
    setSilent(false);
    setPlaying(false);
    setPosition(0);
    performanceBeat.current = 0;
    setPass(1);
    syncCursor(0);
  };

  const navigate = beat => {
    finishPractice();
    pause();
    pausedAt.current = null;
    setSilent(false);
    setRegion(null);
    setOptions(defaultOptions);
    performanceBeat.current = performancePosition(score.performance, beat);
    setPosition(beat);
    setPass(1);
    syncCursor(beat);
  };

  const selectRegion = (start, end, targetBpm, label, hand) => {
    navigate(start);
    if (targetBpm) setBpm(clampBpm(targetBpm));
    if (hand && (hand === 'both' || Object.values(hands.mapping).includes(hand))) {
      setHands(previous => ({ ...previous, mode: hand }));
      setChannel('all');
    }
    setRegion({ start, end: end ?? score.totalBeats, label });
    setOptions({ ...options, lead: options.lead && start >= score.measures[1]?.startBeat });
  };
  const clearRegion = () => navigate(position);
  const currentMeasure = score ? Math.max(0, score.measures.findLastIndex(measure => measure.startBeat <= position + 1e-7)) : 0;
  const jumpInput = useRef(null);
  useEffect(() => {
    const input = jumpInput.current;
    if (input && document.activeElement !== input) input.value = String(currentMeasure + 1);
  }, [currentMeasure, currentEntry]);
  const audio = transportRef.current;
  const beat = performanceBeat.current;
  const soundingMarks = playing && !silent && audio?.playing && audio.context.currentTime >= audio.startedAt
    ? (noteMarks.get(currentMeasure) || []).filter(mark => mark.startBeat <= beat && beat < mark.endBeat)
    : [];
  const jumpMeasure = index => {
    const measure = score?.measures[index];
    if (measure) {
      navigate(measure.startBeat);
      osmdRef.current?.cursor?.cursorElement?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  };

  const chooseHand = mode => {
    finishPractice(); pause(); setChannel('all'); setHands(previous => ({...previous, mode}));
  };
  const reviewMeasure = (record, index) => {
    const measure = score.measures[index];
    if (!measure) return;
    const start = Math.max(measure.startBeat, record.context.region?.start ?? 0);
    const end = Math.min(measure.startBeat + measure.length, record.context.region?.end ?? score.totalBeats);
    if (end <= start) return;
    launchPractice({ ...record.context, region: { start, end, label: `Compás ${index + 1}` } });
  };
  const exportProgress = () => {
    const blob = new Blob([JSON.stringify({ format: 'piano-progress', version: 1, scoreHash: currentEntry.hash,
      title: currentEntry.title, attempts: progress, timed: tempo.takes }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = 'progreso-piano.json'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const changeZoom = value => {
    setZoom(value); osmdRef.current.Zoom = value / 100; osmdRef.current.render();
    cursorIndexRef.current = -1; syncCursor(position);
  };
  useEffect(() => {
    if (!score || !viewportRef.current) return;
    // Compare the same box on both reads. The viewport includes padding,
    // which otherwise causes a second render immediately after every load.
    const display = containerRef.current;
    let width = display.getBoundingClientRect().width, timer;
    const observer = new ResizeObserver(entries => {
      const next = entries[0].contentRect.width;
      if (Math.abs(next - width) < 2) return;
      width = next; clearTimeout(timer);
      containerRef.current?.setAttribute('aria-busy', 'true');
      timer = setTimeout(() => {
        if (!osmdRef.current) return;
        osmdRef.current.render(); cursorIndexRef.current = -1; syncCursor(positionRef.current);
        containerRef.current?.setAttribute('aria-busy', 'false');
      }, 90);
    });
    observer.observe(display);
    return () => { observer.disconnect(); clearTimeout(timer); };
  }, [score]);
  useEffect(() => {
    const keyboard = event => {
      if (!event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey && !document.querySelector('dialog[open]') &&
        !event.target.closest?.('input, textarea, select, [contenteditable]')) {
        if (tempo.live && [tempo.settings.stopKey,'escape'].includes(event.key.toLowerCase())) { tempo.stop(); return; }
        if (!tempo.live && event.key.toLowerCase()===tempo.settings.shortcut) { setupTempo(); return; }
      }
      if (tempo.live) return;
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) setFocus(false);
      if (event.key !== ' ' || event.repeat || event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open]') || event.target.isContentEditable || ['INPUT','TEXTAREA','SELECT','BUTTON','SUMMARY'].includes(event.target.tagName)) return;
      event.preventDefault(); if (playing) pause(); else play();
    };
    window.addEventListener('keydown', keyboard);
    return () => window.removeEventListener('keydown', keyboard);
  });

  return (
    <div className={`piano-studio ${focus ? 'is-focus' : ''} ${session || tempo.live ? 'is-practicing' : ''} ${tempo.live ? 'timed-live' : ''}`}>
      <main className="studio-shell">
        <header className="appbar">
          <a className="studio-brand" href="/" aria-label="Piano Playback Lab"><svg width="32" height="32" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><path d="M1 30V8h4v11h3v11zm10 0V19h2V5h5v14h2v11zm12 0V19h3V2h5v28z" /></svg><span>piano</span></a>
          <Library switched={switched} beforeBackup={()=>{finishPractice();pause();persistSession();}} onOpen={loadScore} busy={starting || !!tempo.live} current={currentEntry} onFailure={() => setLoading(false)} />
          <div className="work-title"><h1>{currentEntry?.title || 'Preparando tu partitura'}</h1><p>{currentEntry?.composer || 'Tu espacio de práctica'}</p></div>
          <div className="app-actions">
            {!score && !loading && <button onClick={()=>learn([])}>Aprender</button>}
            <button aria-label="Pasaje" className="passage-toggle" disabled={!score} aria-pressed={panelOpen && !notebookOpen && !focus}
              onClick={() => { setPanelOpen(!panelOpen || notebookOpen || focus); toggleNotebook(false); setFocus(false); }}>Pasaje</button>
            <button aria-label="Cuaderno" aria-expanded={notebookOpen && !focus} onClick={() => toggleNotebook(!notebookOpen || focus)}>▧ <span>Cuaderno</span></button>
            <button className="icon-button" aria-label={focus ? 'Salir de modo enfoque' : 'Modo enfoque'} aria-pressed={focus} onClick={() => setFocus(!focus)}>{focus ? '↙' : '⛶'}</button>
          </div>
        </header>

        <div className="reading-tools"><div className="score-controls">
          <div className="measure-navigation" aria-label="Navegación por compás">
            <span className="section-label">PARTITURA</span>
            <button aria-label="Compás anterior" disabled={!score || loading || currentMeasure === 0} onClick={() => jumpMeasure(currentMeasure-1)}>‹</button>
            <form onSubmit={event => { event.preventDefault(); jumpMeasure(Number(new FormData(event.currentTarget).get('measure'))-1); }}>
              <label>Compás <input ref={jumpInput} key={currentEntry?.id} name="measure" aria-label="Ir al compás" type="number" min="1" max={score?.totalMeasures || 1} defaultValue="1" required /></label><button disabled={!score || loading}>Ir</button>
            </form><span className="measure-total">de {score?.totalMeasures || '—'}</span>
            <button aria-label="Compás siguiente" disabled={!score || loading || currentMeasure >= score.totalMeasures-1} onClick={() => jumpMeasure(currentMeasure+1)}>›</button>
          </div>
          <div className="view-controls"><label className="check-line"><input type="checkbox" checked={follow} onChange={event => setFollow(event.target.checked)} /> Seguir cursor</label>
            <label>Zoom <select aria-label="Zoom" value={zoom} disabled={!score || loading} onChange={event => changeZoom(Number(event.target.value))}>
              {[70,85,100,115,130].map(value => <option key={value} value={value}>{value}%</option>)}
            </select></label>
            {!!score?.warnings.length && <details className="edition-notes"><summary>Notas de la edición · {score.warnings.length}</summary><div>{score.warnings.map(warning => <p key={warning}>{warning}</p>)}</div></details>}
          </div>
        </div>

        {error && <p role="alert" className="studio-error">{error}</p>}
        {writeError && <p role="alert" className="studio-error">{writeError}</p>}
        {sessionError && <p role="alert" className="studio-error">{sessionError}</p>}
        {progressError && <p role="alert" className="studio-error">{progressError}</p>}
        {score && !loading && <Practice onFingers={setDigits} notebook={notebookRef.current} osmd={osmdRef.current} container={containerRef.current} xml={sourceXml}
          measures={score.measures} staffHands={staffHands} activeHand={hands.mode} dimHands={hands.dim} soundingMarks={soundingMarks}
          onNotebook={() => toggleNotebook(true)} onNavigate={navigate}
          onRegion={selectRegion} study={{ panel: passageRef.current, map: mapRef.current, region, current: currentMeasure,
            bpm, trouble:overview.trouble, onIndex:setLocations, score, learn, canLearn, options, hands: Object.values(hands.mapping), onHand: chooseHand, busy: playing || starting || !!session || !!tempo.live, onClear: clearRegion,
            setOptions: updater => { pausedAt.current = null; setSilent(false); setOptions(updater); },
            onClose: () => setPanelOpen(false),
            onReview: index => launchPractice({ mode: hands.mode, mapping: hands.mapping, region: passage(score.measures, index, index) }) }} />}
        </div>
        {session && <PracticeFeedback session={session} container={containerRef.current} zoom={zoom} follow={follow} />}
        {tempo.live?.ghost && <PracticeFeedback session={{wrong:tempo.live.ghost, groups:[], correct:[], accepted:[]}} container={containerRef.current} zoom={zoom} follow={false}/>}
        {region && !tempo.live && <div className="region-strip"><span>{region.label || 'Región preparada'} · {region.start}–{region.end} pulsos</span>
          <label className="check-line"><input type="checkbox" checked={loop} disabled={playing} onChange={event => setLoop(event.target.checked)} /> Repetir en bucle</label>
          <button onClick={clearRegion}>Salir de región</button></div>}

        <div className="workbench">
          {!!tempo.live?.count && <div className="count-over" aria-label="Cuenta de entrada">{tempo.live.count}</div>}
          <div className="score-viewport" ref={viewportRef} aria-label="Área de lectura">
            <section className="score-paper" aria-label="Atril">
              <div className="paper-heading"><span>{currentEntry?.title || 'Tu próxima sesión empieza aquí'}</span><span>{currentEntry?.composer}</span></div>
              {loading && <p className="score-loading" role="status">Preparando partitura…</p>}
              <div id="score-display" tabIndex={0} ref={containerRef} aria-busy={loading} aria-label="Partitura MusicXML" />
              {!loading && !score && <div className="score-empty"><span aria-hidden="true">𝄞</span><h2>Abrí una partitura para empezar</h2><p>Encontrá una obra en Biblioteca o abrí tu propio MusicXML.</p></div>}
              <footer className="paper-footer"><span data-testid="score-info">{score ? `${score.title} · ${score.totalMeasures} compases · ${score.notes.length} notas` : ''}</span><span>PLAYBACK LAB</span></footer>
            </section>
          </div>
          <aside ref={passageRef} aria-label="Panel de pasaje" className="passage-drawer" hidden={focus || !panelOpen || notebookOpen} />
          <aside className="notebook-drawer" aria-label="Cuaderno de práctica" hidden={!notebookOpen || focus}>
            <div className="notebook-heading"><span className="section-label">MIS PASAJES</span><button className="icon-button" aria-label="Cerrar cuaderno" onClick={() => toggleNotebook(false)}>✕</button></div>
            <div ref={notebookRef} />
          </aside>
        </div>

        <div ref={mapRef} hidden={focus || !score} className="map-host" />
        <footer className="transport-dock" aria-label="Reproducción">
          <div className="playback-progress"><span style={{width:score ? `${100 * position / score.totalBeats}%` : '0%'}} /></div>
          {tempo.live && <TempoBar t={tempo} measure={currentMeasure} folded={keyboardFolded} unfold={()=>setKeyboardFolded(false)}/>}
          {session && <div className="pace-status">
            <div role="status" aria-label="Estado de práctica">
              <strong>{session.index >= session.groups.length ? 'Pasaje terminado' : 'A mi ritmo'}</strong>
              {tempo.mic && <span>● Micrófono · {tempo.mic.peaks.map(p=>pitchName(p.pitch)).join(' ')}</span>}
              <span>{session.index} / {session.groups.length} posiciones · {session.skipped} omitidas</span>
              {session.groups[session.index] && <span>
                Esperado: {[...new Set(session.groups[session.index].notes.filter(note => !session.accepted.includes(note.pitch)).map(note => pitchName(note.pitch)))].join(' · ')}
              </span>}
              {region && (options.adaptive || options.expand) && <span>Racha {streak}/3 · Guía {bpm} BPM</span>}
              {session.wrong && <span className="wrong-note">Tocaste {pitchName(session.wrong.pitch)}</span>}
            </div>
            <button disabled={session.index >= session.groups.length} onClick={() => updatePractice(skipPractice(sessionRef.current))}>Omitir posición</button>
            <button onClick={restartPractice}>Reiniciar práctica</button>
            <button onClick={() => finishPractice('ended')}>Terminar práctica</button>
            {session.index >= session.groups.length && <button onClick={() => setProgressOpen(true)}>Ver resumen</button>}
          </div>}
          {!session && !tempo.live && resumable && <div className="resume-practice"><span>Práctica guardada · {resumable.index} / {resumable.summary.total} posiciones</span>
            <button onClick={() => launchPractice(resumable.context, resumable)}>Retomar práctica</button></div>}
          {keyboardOpen && <VirtualKeyboard suspended={!!lesson} hints={hints} key={practiceEpoch.current} onNote={receiveNote} pendingPitches={pendingPitches}
            folded={keyboardFolded} practicing={!!session} onClose={() => { if (session || tempo.live) setKeyboardFolded(true); else setKeyboardOpen(false); }} />}
          {!tempo.live && <><div className="transport-main">
            {playing && region && options.echo && <strong className="echo-state">{silent ? 'Tu turno' : 'Guía'}</strong>}
            <div className="play-controls"><button className="play-button" onClick={playing ? pause : play} disabled={!score || loading || starting}>{playing ? 'Pausar' : '▶ Reproducir'}</button>
              <button className="stop-button" onClick={stop} disabled={!score} title="Volver al inicio">Detener</button></div>
            <div className="tempo-control"><span className="section-label">TEMPO</span><div><button aria-label="Bajar tempo" disabled={playing || starting} onClick={() => setBpm(clampBpm(bpm-5))}>−</button>
              <input aria-label="Tempo" type="number" min="30" max="220" value={bpm} disabled={playing || starting} onChange={event => setBpm(clampBpm(event.target.value))} />
              <span>BPM</span><button aria-label="Subir tempo" disabled={playing || starting} onClick={() => setBpm(clampBpm(bpm+5))}>+</button></div></div>
            <div className="hands-control"><span className="section-label">PRACTICAR</span><div className="hand-segments" role="group" aria-label="Manos para practicar">
              {[['both','Ambas'],['right','Derecha'],['left','Izquierda']].map(([mode,label]) => <button key={mode} className={`hand-${mode}`} aria-label={mode === 'both' ? 'Ambas manos' : `Mano ${label.toLowerCase()}`}
                aria-pressed={hands.mode === mode} disabled={!score || loading || starting || (mode !== 'both' && !Object.values(hands.mapping).includes(mode))} onClick={() => chooseHand(mode)}>{label}</button>)}
            </div></div>
            <button className="mix-button" aria-haspopup="dialog" onClick={() => setHandsOpen(true)} disabled={!score}>☷ <span>Sonido y manos</span></button>
            <button className="keyboard-toggle" aria-expanded={keyboardOpen && !keyboardFolded} onClick={() => {
              if (keyboardFolded) { setKeyboardOpen(true); setKeyboardFolded(false); }
              else if (session) setKeyboardFolded(true);
              else setKeyboardOpen(!keyboardOpen);
            }}>Teclado virtual</button>
            <button className="practice-start" disabled={!score || loading || starting} onClick={beginPractice}>Practicar a mi ritmo</button>
            <button className="tempo-toggle" disabled={!score || loading || starting} title={'Práctica a tempo y micrófono · '+tempo.settings.shortcut.toUpperCase()} onClick={setupTempo}>A tempo</button>
            <button className="progress-toggle" disabled={!score || loading} onClick={() => setProgressOpen(true)}>Mi progreso</button>
            <div className="transport-position"><strong>Compás {currentMeasure+1} <span>/ {score?.totalMeasures || '—'}</span></strong>
              <span aria-label="Posición de reproducción">{score ? `${position.toFixed(1)} / ${score.totalBeats} pulsos` : 'Sin partitura'}</span></div>
          </div>
          <div className="transport-status"><span><i className={playing ? 'playing-dot' : ''} />{playing ? (silent ? 'Tu turno · sin sonido' : region && options.echo ? 'Guía · eco' : 'Reproduciendo') : 'Listo para practicar'}{pass > 1 && <> · <span aria-label="Pasada">Pasada {pass}</span></>}</span>
            <span>{channel !== 'all' ? 'Escucha individual de pentagrama' : hands.mode === 'both' ? 'Ambas manos' : `Mano ${hands.mode === 'right' ? 'derecha' : 'izquierda'}${hands.accompaniment > 0 ? ' · con acompañamiento' : ' · sola'}`}</span>
            <span className="save-caption">{progressError || sessionError || writeError ? 'Guardado pendiente' : 'Guardado en este navegador'}</span></div></>}
        </footer>
        <TempoDialog t={tempo} bpm={bpm} setBpm={setBpm} context={context} measures={score?.measures}
          free={()=>{tempo.setPanel(null);launchPractice(context,null,true);}}/>
        <Lesson session={lesson} score={score} onClose={()=>setLesson(null)} />
        <PracticeProgress open={progressOpen} onClose={() => setProgressOpen(false)} records={progress} timed={tempo.takes} onTimed={item=>{finishPractice();pause();setProgressOpen(false);tempo.setPanel(item);}} title={currentEntry?.title}
          insight={{hash:currentEntry?.hash,data,context,bpm,measures:score?.measures,onApply:(range,mode,speed)=>{
            setProgressOpen(false);selectRegion(range.start,range.end,speed,range.label,mode);
            setChannel('all');setLoop(false);setOptions(defaultOptions);
          }}}
          onResume={record => launchPractice(record.context, record)} onRepeat={record => launchPractice(record.context)}
          onReview={reviewMeasure} onExport={exportProgress} />
        <StudioDialog open={handsOpen} onClose={() => setHandsOpen(false)} title="Sonido y manos">
          <HandsPanel channels={score?.staffChannels || []} settings={hands} disabled={playing || starting || !!session} onChange={next => {setHands(next); setChannel('all');}}
            legacyChannel={channel} onLegacyChannel={setChannel} />
        </StudioDialog>
      </main>
    </div>
  );
}
