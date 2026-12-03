/* Meus Esmaltes (PWA): armazenamento local no aparelho.
   Imita a interface window.claude usada pelo app (db, user, assets, downloads),
   guardando tudo em IndexedDB. Sem IA: 'sample' fica indisponível. */
(function(){
  var DB='meus-esmaltes-pwa',VER=1,dbp=null;
  function open(){
    if(dbp)return dbp;
    dbp=new Promise(function(res,rej){
      var r=indexedDB.open(DB,VER);
      r.onupgradeneeded=function(){var d=r.result;if(!d.objectStoreNames.contains('docs'))d.createObjectStore('docs');if(!d.objectStoreNames.contains('blobs'))d.createObjectStore('blobs')};
      r.onsuccess=function(){res(r.result)};r.onerror=function(){rej(r.error)};
    });
    return dbp;
  }
  function tx(store,mode,fn){
    return open().then(function(d){return new Promise(function(res,rej){
      var t=d.transaction(store,mode),s=t.objectStore(store),out=fn(s);
      t.oncomplete=function(){res(out&&out.result!==undefined?out.result:undefined)};t.onerror=function(){rej(t.error)};t.onabort=function(){rej(t.error)};
    })});
  }
  var cache=null,listeners=[];
  function load(){
    if(cache)return Promise.resolve(cache);
    return open().then(function(d){return new Promise(function(res,rej){
      var m={},r=d.transaction('docs','readonly').objectStore('docs').openCursor();
      r.onsuccess=function(){var c=r.result;if(c){m[c.key]=c.value;c.continue()}else{cache=m;res(m)}};
      r.onerror=function(){rej(r.error)};
    })});
  }
  function notify(){listeners.forEach(function(l){l()})}
  function parent(p){var i=p.lastIndexOf('/');return i<0?'':p.slice(0,i)}
  function snapOf(path){
    var docs=Object.keys(cache).filter(function(k){return parent(k)===path}).map(function(k){
      return {id:k.slice(path.length+1),data:function(){return JSON.parse(JSON.stringify(cache[k]))}};
    });
    return {docs:docs};
  }
  function put(path,val){cache[path]=val;return tx('docs','readwrite',function(s){s.put(val,path)}).then(notify)}
  function del(path){delete cache[path];return tx('docs','readwrite',function(s){s.delete(path)}).then(notify)}
  function collection(path){
    return {
      doc:function(id){return docRef(path+'/'+id)},
      onSnapshot:function(ok,err){
        var l=function(){try{ok(snapOf(path))}catch(e){}};
        listeners.push(l);
        load().then(l,function(e){if(err)err(e)});
        return function(){listeners=listeners.filter(function(x){return x!==l})};
      }
    };
  }
  function docRef(path){
    return {
      collection:function(name){return collection(path+'/'+name)},
      set:function(v){return load().then(function(){return put(path,JSON.parse(JSON.stringify(v)))})},
      update:function(v){return load().then(function(){var cur=cache[path]||{};for(var k in v)cur[k]=v[k];return put(path,JSON.parse(JSON.stringify(cur)))})},
      delete:function(){return load().then(function(){return del(path)})}
    };
  }
  var db={collection:collection,doc:docRef};
  var assets={
    upload:function(blob){
      var id='a'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
      return tx('blobs','readwrite',function(s){s.put(blob,id)}).then(function(){return {id:id}});
    },
    delete:function(id){return tx('blobs','readwrite',function(s){s.delete(id)})},
    list:function(){
      var bytes=0;
      return open().then(function(d){return new Promise(function(res){
        var r=d.transaction('blobs','readonly').objectStore('blobs').openCursor();
        r.onsuccess=function(){var c=r.result;if(c){bytes+=(c.value&&c.value.size)||0;c.continue()}else res({items:[],usage:{bytes:bytes,maxBytes:0}})};
        r.onerror=function(){res({items:[],usage:{bytes:0,maxBytes:0}})};
      })});
    }
  };
  var downloads={
    save:function(o){
      return new Promise(function(res,rej){
        try{
          var b=new Blob([o.data],{type:'application/json'}),u=URL.createObjectURL(b),a=document.createElement('a');
          a.href=u;a.download=o.filename||'backup.json';document.body.appendChild(a);a.click();
          setTimeout(function(){URL.revokeObjectURL(u);a.remove()},4000);res();
        }catch(e){rej({code:'unavailable'})}
      });
    }
  };
  var user={id:function(){return Promise.resolve('local')}};
  window.claude={use:function(name){
    if(name==='db')return Promise.resolve(db);
    if(name==='user')return Promise.resolve(user);
    if(name==='assets')return Promise.resolve(assets);
    if(name==='downloads')return Promise.resolve(downloads);
    return Promise.reject({code:'unavailable'});
  }};
  try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(e){}
})();
