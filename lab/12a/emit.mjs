import {cases} from './cases.mjs';
import {writeFileSync,mkdirSync} from 'node:fs';
mkdirSync('raw',{recursive:true});
writeFileSync('raw/input.json',JSON.stringify(cases));
