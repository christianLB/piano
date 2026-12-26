import imported from 'markov-chains';
const Chain=imported.default??imported;

// This engine lacks target constraints. Budget at most 32 attempts, never
// substitute the destination by hand, never call the unbounded walk().
export class Fixed {
  constructor(rows){this.rows=rows.slice();this.build()}
  build(){this.chain=new Chain(this.rows,{stateSize:2})}
  learn(row){this.rows.push(row);this.build()}
  generate({prefix,target},length=8){
    for(let i=0;i<32;i++){
      const route=prefix.slice(-2);
      for(let j=0;j<length;j++){
        const next=this.chain.move(route.slice(-2));
        if(!Number.isInteger(next))break;
        route.push(next);
      }
      if(route.length===length+2&&route.at(-1)===target)return route.slice(-length);
    }
    return null;
  }
}
