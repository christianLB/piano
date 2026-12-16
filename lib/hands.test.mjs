import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inferHands, restoreHands, mixHands, handByStaff } from './hands.mjs';
import { createPlaybackSchedule } from './playback.js';

const piano = [{id:'P/1',name:'Piano',staff:1,staffCount:2,visualIndex:0},{id:'P/2',name:'Piano',staff:2,staffCount:2,visualIndex:1}];
test('hand assignment supports a grand staff and explicitly named separate parts', () => {
  assert.deepEqual(inferHands(piano),{'P/1':'right','P/2':'left'});
  assert.deepEqual(inferHands([{id:'bass/1',name:'Piano (left)',staff:1,staffCount:1},{id:'treble/1',name:'Piano (right)',staff:1,staffCount:1}]),{'bass/1':'left','treble/1':'right'});
  assert.deepEqual(inferHands([{id:'single/1',name:'Piano',staff:1,staffCount:1}]),{'single/1':'other'});
});
test('voice and piano keep the vocal staff separate from the two hands', () => {
  const channels=[{id:'V/1',name:'Voice',staff:1,staffCount:1,visualIndex:0},...piano.map(c=>({...c,visualIndex:c.visualIndex+1}))];
  const mapping=inferHands(channels);
  assert.deepEqual(handByStaff(channels,mapping),{0:'other',1:'right',2:'left'});
});
test('a chosen hand and accompaniment have independent gain without pitch-based splitting', () => {
  const notes=[{part:'P',staff:1,pitch:40,startBeat:0,durationBeats:8},{part:'P',staff:2,pitch:80,startBeat:0,durationBeats:4}];
  const hands={...restoreHands(piano),mode:'right',guide:100,accompaniment:25};
  assert.deepEqual(mixHands(notes,hands).map(n=>[n.pitch,n.gain]),[[40,1],[80,.25]]);
  const schedule=createPlaybackSchedule(mixHands(notes,hands),60,2,4);
  assert.deepEqual(schedule.map(n=>[n.gain,n.startSeconds,n.endSeconds]),[[1,0,2],[.25,0,2]]);
  assert.deepEqual(mixHands(notes,{...hands,guide:0,accompaniment:100}).map(n=>n.pitch),[80]);
  assert.deepEqual(mixHands(notes,{...hands,guide:0,accompaniment:0}),[]);
});
test('restoring validates saved mapping and volumes and discards stale channels', () => {
  const settings=restoreHands(piano,{mapping:{'P/1':'left','P/2':'bad','deleted':'right'},mode:'right',guide:-1,accompaniment:200,other:30,dim:false});
  assert.deepEqual(settings,{mapping:{'P/1':'left','P/2':'left'},mode:'both',guide:100,accompaniment:0,other:30,dim:false});
});
