const a=[]; for(let i=0;i<139555;i++) a.push([i%480,(i>>9)%48,i%480]);
const t0=Date.now();
try{require('assert').deepStrictEqual(a,[],'msg')}catch(e){console.log('threw', e.name, 'msglen', e.message.length, 'ms', Date.now()-t0, 'rssMB', Math.round(process.memoryUsage().rss/1048576)); process.exit(0)}
