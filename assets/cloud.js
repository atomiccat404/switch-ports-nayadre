// Единственная точка обмена данными с Supabase.
const Cloud = (() => {
  let db;
  const bucket='covers';
  const checked = (r) => { if(r.error) throw Error(r.error.message); return r.data; };
  const http = s => {try {const u=new URL(s); return u.protocol==='https:'?u.href:''}catch{return ''}};
  const github = s => {try {const u=new URL(s);return u.protocol==='https:'&&u.hostname==='github.com'&&u.pathname.split('/').filter(Boolean).length>=2?u.href:''}catch{return ''}};
  function init(){if(db)return;if(!SITE.supabaseUrl||!SITE.supabaseKey)throw Error('База данных ещё не настроена. Заполни config.js по инструкции из архива.');if(!window.supabase)throw Error('Не удалось загрузить библиотеку Supabase. Проверь интернет.');db=window.supabase.createClient(SITE.supabaseUrl,SITE.supabaseKey,{auth:{detectSessionInUrl:false}})}
  async function admin(){const s=checked(await db.auth.getSession());if(!s.session||s.session.user?.is_anonymous===true)return false;return checked(await db.rpc('is_admin'))===true;}
  async function login(email,password){checked(await db.auth.signInWithPassword({email,password}));if(!await admin()){await db.auth.signOut();throw Error('Нет прав администратора')}}
  async function logout(){checked(await db.auth.signOut())}
  function onChange(cb){db.auth.onAuthStateChange((event)=>setTimeout(()=>cb(event),0))}
  // Только поля, необходимые каталогу. Полные тексты запрашиваются отдельно.
  const publicFields='id,title,author,platform,genre,repo,status,type,cover_path,cover_url,date,published,featured,views,likes,dislikes';
  const proxyBase=(()=>{try{const u=new URL(SITE.publicCacheUrl);return u.protocol==='https:'&&!u.username&&!u.password?u.origin:''}catch{return ''}})();
  const cacheKey='porthub-public-catalog-v1:'+SITE.supabaseUrl+':'+proxyBase;
  const cacheTTL=15*60*1000;
  let pendingPublic=null, cacheGeneration=0;
  function normalize(p,publicRead=false){let cover=p.cover_path?db.storage.from(bucket).getPublicUrl(p.cover_path).data.publicUrl:p.cover_url||'';
    if(publicRead&&proxyBase){let path=p.cover_path?.split('/');if(!path&&cover){try{const u=new URL(cover);const prefix='/storage/v1/object/public/covers/';if(u.origin===new URL(SITE.supabaseUrl).origin&&u.pathname.startsWith(prefix)&&!u.search)path=u.pathname.slice(prefix.length).split('/').map(decodeURIComponent);}catch{}}if(path?.length&&path.every(x=>x&&x!=='.'&&x!=='..'&&!/[\\/]/.test(x)))cover=proxyBase+'/cover/'+path.map(encodeURIComponent).join('/');}
    return {...p,cover,views:Number(p.views||0)};}
  async function fetchPublicRows(){if(!proxyBase)return fetchRows(false);const response=await fetch(proxyBase+'/catalog',{credentials:'omit',signal:AbortSignal.timeout(20000)});if(!response.ok)throw Error('Публичный кеш каталога временно недоступен.');const rows=await response.json();if(!Array.isArray(rows)||!rows.every(p=>p&&p.published===true&&typeof p.id==='string'&&typeof p.date==='string'))throw Error('Некорректный ответ публичного кеша.');return rows;}
  function readCache(){try{const c=JSON.parse(localStorage.getItem(cacheKey)||'null');if(c&&Number.isFinite(c.time)&&Array.isArray(c.rows)&&c.rows.every(p=>p&&p.published===true&&typeof p.id==='string'&&typeof p.date==='string'))return c;}catch{}return null;}
  function invalidateCatalog(){cacheGeneration++;pendingPublic=null;try{localStorage.removeItem(cacheKey)}catch{}}
  async function fetchRows(isAdmin){let rows=[];const size=500;for(let start=0;;start+=size){let q=db.from('ports').select(isAdmin?'*':publicFields).order('date',{ascending:false}).order('id').range(start,start+size-1);if(!isAdmin)q=q.eq('published',true);const page=checked(await q);rows.push(...page);if(page.length<size)break}return rows;}
  async function list(isAdmin){
    if(isAdmin)return (await fetchRows(true)).map(p=>normalize(p,false));
    const cached=readCache();const age=cached?Date.now()-cached.time:Infinity;
    if(age>=0&&age<cacheTTL)return cached.rows.map(p=>normalize(p,true));
    if(!pendingPublic){const generation=cacheGeneration;const request=fetchPublicRows().then(rows=>{if(generation===cacheGeneration){try{localStorage.setItem(cacheKey,JSON.stringify({time:Date.now(),rows}))}catch{}}return rows;});pendingPublic=request;request.finally(()=>{if(pendingPublic===request)pendingPublic=null}).catch(()=>{});}
    return (await pendingPublic).map(p=>normalize(p,true));
  }
  async function detail(id){const row=checked(await db.from('ports').select('*').eq('id',id).eq('published',true).maybeSingle());return row?normalize(row,true):null;}
  function validateImport(p){if(!p||typeof p!=='object')throw Error('Некорректная запись');const text=(k,max)=>String(p[k]??'').trim().slice(0,max);const title=text('title',140),platform=text('platform',100),genre=text('genre',100);if(!title||!platform||!genre)throw Error('У записи отсутствует название, платформа или жанр');const repo=github(text('repo',2000));if(p.repo&&!repo)throw Error('Некорректный GitHub у '+title);return {id:crypto.randomUUID(),title,platform,genre,repo,author:text('author',120)||'Не указан',status:statuses.includes(p.status)?p.status:'В разработке',type:types.includes(p.type)?p.type:'Фанатский порт',description:text('description',30000),install:text('install',30000),cover:http(p.cover)||'',date:new Date().toISOString(),published:false,featured:!!p.featured};}
  async function write(p,previous){
    let cover_path=previous?.cover_path||null,cover_url=previous?.cover_url||'',uploaded=null;
    if(/^data:image\/(webp|png|jpeg);base64,/i.test(p.cover||'')){
      const blob=await (await fetch(p.cover)).blob();if(blob.type!=='image/webp'||blob.size>20000)throw Error('Обложка должна быть WebP до 20 КБ');
      const ext=blob.type==='image/webp'?'webp':blob.type==='image/png'?'png':'jpg';uploaded=`${p.id}/${crypto.randomUUID()}.${ext}`;checked(await db.storage.from(bucket).upload(uploaded,blob,{contentType:blob.type,cacheControl:'2592000'}));cover_path=uploaded;cover_url='';
    } else if(p.cover!==previous?.cover){cover_path=null;cover_url=http(p.cover)||'';}
    const row={id:p.id,title:p.title,author:p.author,repo:p.repo,platform:p.platform,genre:p.genre,type:p.type,status:p.status,description:p.description,install:p.install,cover_path,cover_url,date:p.date,published:p.published,featured:!!p.featured};
    try{if(previous){const r=checked(await db.from('ports').update(row).eq('id',p.id).select('id'));if(r.length!==1)throw Error('Запись не найдена или нет прав')}else checked(await db.from('ports').insert(row));}catch(e){if(uploaded)await db.storage.from(bucket).remove([uploaded]);throw e;}
    invalidateCatalog();
    if(previous?.cover_path&&previous.cover_path!==cover_path){const r=await db.storage.from(bucket).remove([previous.cover_path]);if(r.error)console.warn('Не удалось убрать старую обложку',r.error)}
  }
  async function readStoredCover(path){
    const url=db.storage.from(bucket).getPublicUrl(path).data.publicUrl;
    const response=await fetch(url,{credentials:'omit',signal:AbortSignal.timeout(20000)});
    if(!response.ok)throw Error('Не удалось получить обложку: HTTP '+response.status);
    const blob=await response.blob();if(!blob.size||blob.size>20*1024*1024)throw Error('Некорректный размер обложки');return blob;
  }
  async function replaceStoredCover(p,blob){
    if(!p?.cover_path||blob.type!=='image/webp'||!blob.size||blob.size>20000)throw Error('Некорректная обложка');
    const path=`${p.id}/${crypto.randomUUID()}.webp`;
    checked(await db.storage.from(bucket).upload(path,blob,{contentType:'image/webp',cacheControl:'2592000'}));
    // Update only cover fields, and only if nobody has replaced the old cover meanwhile.
    // On uncertain network errors retain both objects: the update could have been committed.
    const result=await db.from('ports').update({cover_path:path,cover_url:''}).eq('id',p.id).eq('cover_path',p.cover_path).select('id');
    if(result.error)throw Error(result.error.message);
    if(result.data.length!==1){await db.storage.from(bucket).remove([path]);throw Error('Обложка уже изменилась или запись недоступна');}
    invalidateCatalog();
    return {cover_path:path,cover_url:'',cover:db.storage.from(bucket).getPublicUrl(path).data.publicUrl};
  }
  async function remove(p){const r=checked(await db.from('ports').delete().eq('id',p.id).select('id'));if(r.length!==1)throw Error('Нет прав или запись не найдена');invalidateCatalog();if(p.cover_path){const result=await db.storage.from(bucket).remove([p.cover_path]);if(result.error)console.warn('Обложка не удалена',result.error)}}
  async function view(id){let visitor;try{visitor=localStorage.getItem('nayadre-visitor');if(!visitor){visitor=crypto.randomUUID();localStorage.setItem('nayadre-visitor',visitor)}}catch{return null}const n=checked(await db.rpc('count_port_view',{p_id:id,p_visitor:visitor}));return n===null?null:Number(n);}
  let guestPending;
  async function communitySession(){
    const s=checked(await db.auth.getSession());if(s.session)return;
    if(!guestPending)guestPending=(async()=>{const again=checked(await db.auth.getSession());if(!again.session)checked(await db.auth.signInAnonymously())})().finally(()=>{guestPending=null});
    return guestPending;
  }
  async function reactions(id){return checked(await db.rpc('port_reactions_v04',{p_id:id}))}
  async function vote(id,v){return checked(await db.rpc('set_port_vote_v04',{p_id:id,p_vote:v}))}
  async function comments(id,offset=0){return checked(await db.rpc('list_port_comments_v04',{p_id:id,p_offset:offset}))||[]}
  async function addComment(id,nick,body){return checked(await db.rpc('add_port_comment_v04',{p_id:id,p_nickname:nick,p_body:body}))}
  async function hideComment(id){return checked(await db.rpc('hide_port_comment_v04',{p_id:id}))}
  async function sendMessage(kind,port,nick,contact,body){return checked(await db.rpc('send_port_message_v06',{p_kind:kind,p_port:port,p_nickname:nick,p_contact:contact,p_body:body}))}
  async function allComments(cursor){return checked(await db.rpc('admin_comments_v06',{p_before:cursor?.created_at||null,p_cursor:cursor?.id||null}))||[]}
  async function messages(cursor){return checked(await db.rpc('admin_messages_v06',{p_before:cursor?.created_at||null,p_cursor:cursor?.id||null}))||[]}
  async function unread(){return Number(checked(await db.rpc('admin_unread_v06'))||0)}
  async function readMessage(id,read){return checked(await db.rpc('admin_read_message_v06',{p_id:id,p_read:read}))}
  return {init,admin,login,logout,onChange,list,detail,write,readStoredCover,replaceStoredCover,remove,view,validateImport,communitySession,reactions,vote,comments,addComment,hideComment,sendMessage,allComments,messages,unread,readMessage};
})();
