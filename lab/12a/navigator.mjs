export {Navigator,Explorer} from '../../lib/explorer.mjs';

// Keep input independent from output. On uncertainty, continue only the
// approved harmony. A suggestion is silent until the role permits a hand.
export function dispatch({id,epoch,role,phrase,backing,now,deadline}){
  if(id!==epoch || role==='listen')return {left:[],right:[]};
  const left=['left','auto'].includes(role)?backing:[];
  const right=['right','auto'].includes(role)&&now<=deadline&&phrase?phrase:[];
  return {left,right};
}
