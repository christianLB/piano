export const categories={
  'piano-practice':'annotations', 'piano-attempts':'attempts', 'piano-tempo':'takes', 'piano-session':'resume'
};
export const ideas='piano-ideas:v1';
export const favorites='piano-library:favorites', lists='piano-library:collections:v1', last='piano-library:last';
export const isHash=h=>typeof h==='string' && /^[a-f0-9]{64}$/.test(h);
export const studyKey=key=>{
  const match=/^(piano-practice|piano-attempts|piano-tempo|piano-session):v1:([a-f0-9]{64})$/.exec(key);
  return match && {type:categories[match[1]],hash:match[2]};
};
export const allowedKey=key=>!!studyKey(key) ||
  [ideas,favorites,lists,last,'finger-profiles:v2','piano-ui:notebook','tempo-options:v1'].includes(key) ||
  /^piano-reading:v1:[\w-]{1,120}$/.test(key);
