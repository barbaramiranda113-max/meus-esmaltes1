var V='esmaltes-v4';
var SHELL=['./','index.html','shim.js','manifest.webmanifest','icons/icon-192.png','icons/apple-touch-icon.png','icons/icon-512.png','icons/icon-maskable-512.png',
 'fonts/kaushan-script-latin-400-normal.woff2','fonts/caveat-latin-400-normal.woff2','fonts/caveat-latin-700-normal.woff2','fonts/cinzel-latin-400-normal.woff2','fonts/cinzel-latin-600-normal.woff2',
 'fonts/instrument-sans-latin-400-normal.woff2','fonts/instrument-sans-latin-500-normal.woff2','fonts/instrument-sans-latin-600-normal.woff2','fonts/instrument-sans-latin-700-normal.woff2'];
self.addEventListener('install',function(e){e.waitUntil(caches.open(V).then(function(c){return c.addAll(SHELL)}).then(function(){return self.skipWaiting()}))});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k!==V}).map(function(k){return caches.delete(k)}))}).then(function(){return self.clients.claim()}))});
function blobFromIDB(id){
  return new Promise(function(res){
    var r=indexedDB.open('meus-esmaltes-pwa',1);
    r.onerror=function(){res(null)};
    r.onsuccess=function(){
      try{var g=r.result.transaction('blobs','readonly').objectStore('blobs').get(id);g.onsuccess=function(){res(g.result||null)};g.onerror=function(){res(null)}}catch(e){res(null)}
    };
  });
}
self.addEventListener('fetch',function(e){
  var u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return;
  var i=u.pathname.indexOf('/_blob/');
  if(i>=0){
    var id=decodeURIComponent(u.pathname.slice(i+7));
    e.respondWith(blobFromIDB(id).then(function(b){
      if(!b)return new Response('',{status:404});
      var type=b.type||'image/jpeg',size=b.size,rg=e.request.headers.get('range');
      var m=rg&&/bytes=(\d*)-(\d*)/.exec(rg);
      if(m){
        var st=m[1]===''?Math.max(0,size-Number(m[2])):Number(m[1]);
        var en=(m[1]===''||m[2]==='')?size-1:Math.min(Number(m[2]),size-1);
        if(st>en||st>=size)return new Response('',{status:416,headers:{'Content-Range':'bytes */'+size}});
        return new Response(b.slice(st,en+1,type),{status:206,headers:{'Content-Type':type,'Content-Range':'bytes '+st+'-'+en+'/'+size,'Content-Length':String(en-st+1),'Accept-Ranges':'bytes'}});
      }
      return new Response(b,{headers:{'Content-Type':type,'Content-Length':String(size),'Accept-Ranges':'bytes','Cache-Control':'max-age=31536000'}});
    }));
    return;
  }
  if(e.request.mode==='navigate'){
    e.respondWith(fetch(e.request).then(function(r){var c=r.clone();caches.open(V).then(function(ch){ch.put('index.html',c)});return r}).catch(function(){return caches.match('index.html')}));
    return;
  }
  e.respondWith(caches.match(e.request).then(function(h){return h||fetch(e.request).then(function(r){var c=r.clone();caches.open(V).then(function(ch){ch.put(e.request,c)});return r})}));
});
