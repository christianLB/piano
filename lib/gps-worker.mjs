import {phrase} from './gps-phrase.mjs';
self.onmessage=({data:{id,frame}})=>self.postMessage({id,notes:phrase(frame)});
