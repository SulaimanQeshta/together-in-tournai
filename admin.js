const sb=window.supabase?.createClient(window.SUPABASE_URL,window.SUPABASE_PUBLISHABLE_KEY);
const $=id=>document.getElementById(id);
const status=$('status');
const fileRules={
  gallery:{accept:'image/*',help:'Choose an image (JPG, PNG, WebP) or paste an image URL.',types:['image/']},
  videos:{accept:'video/mp4,video/webm,video/quicktime',help:'Choose a video (MP4, WebM, MOV) or paste a video URL.',types:['video/']},
  music:{accept:'audio/mpeg,audio/mp3,audio/wav,audio/mp4,audio/x-m4a,audio/aac,audio/ogg',help:'Choose music (MP3, WAV, M4A, AAC, OGG) or paste an audio URL.',types:['audio/']}
};
let currentItems=[];
let draggedId=null;

if(!sb||!window.SUPABASE_URL||window.SUPABASE_URL.includes('YOUR_')){
  status.textContent='Create a new Supabase project, then add its Project URL and Publishable key in config.js.';
}else init();

async function init(){
  const {data:{session}}=await sb.auth.getSession();
  show(session);
  sb.auth.onAuthStateChange((_e,s)=>show(s));
  $('loginBtn').onclick=async()=>{
    const {error}=await sb.auth.signInWithPassword({email:$('email').value,password:$('password').value});
    status.textContent=error?.message||'Signed in.';
  };
  $('logoutBtn').onclick=()=>sb.auth.signOut();
  $('saveBtn').onclick=saveItem;
  $('aboutBtn').onclick=saveAbout;
  $('kind').addEventListener('change',()=>{
    updateUploadHelp();
    if(!$('panel').hidden)refresh();
  });
  updateUploadHelp();
}

function show(session){
  $('login').hidden=!!session;
  $('panel').hidden=!session;
  if(session){
    status.textContent='Signed in. Only authorized administrator accounts should have write access.';
    refresh();
  }
}

function updateUploadHelp(){
  const rule=fileRules[$('kind').value];
  $('upload').accept=rule.accept;
  $('uploadHelp').textContent=rule.help;
  $('url').placeholder=$('kind').value==='gallery'
    ?'Optional image URL (or upload an image below)'
    :$('kind').value==='videos'
      ?'Optional video URL (or upload a video below)'
      :'Optional audio URL (or upload music below)';
  $('reorderHelp').hidden=$('kind').value!=='gallery';
}

async function saveItem(){
  const table=$('kind').value;
  const file=$('upload').files[0];
  let mediaUrl=$('url').value.trim();
  const row={is_published:true,sort_order:Date.now()};
  for(const lang of ['en','fr']){
    row['title_'+lang]=$('title_'+lang).value.trim();
    row['description_'+lang]=$('description_'+lang).value.trim();
  }
  if(table==='music'&&!row.title_en&&!row.title_fr){
    status.textContent='Enter a title in at least one language for music.';
    return;
  }
  if(file){
    const rule=fileRules[table];
    if(!rule.types.some(t=>file.type.startsWith(t))){
      status.textContent='The selected file type does not match the selected content type.';
      return;
    }
    if(file.size>50*1024*1024){
      status.textContent='This file is larger than 50 MB. Reduce its size or adjust the Storage file-size limit in Supabase.';
      return;
    }
    const safeName=file.name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]/g,'_');
    const path=`${table}/${Date.now()}-${safeName}`;
    $('saveBtn').disabled=true;
    status.textContent='Uploading file… please wait.';
    const {error:uploadError}=await sb.storage.from('media').upload(path,file,{upsert:false,contentType:file.type||undefined});
    if(uploadError){
      status.textContent='Upload failed: '+uploadError.message;
      $('saveBtn').disabled=false;
      return;
    }
    mediaUrl=sb.storage.from('media').getPublicUrl(path).data.publicUrl;
  }
  if(!mediaUrl){
    status.textContent='Choose a file or enter a media URL.';
    $('saveBtn').disabled=false;
    return;
  }
  if(table==='gallery')row.public_url=mediaUrl;
  else row.url=mediaUrl;
  const {error}=await sb.from(table).insert(row);
  status.textContent=error?.message||'Content uploaded and saved successfully.';
  $('saveBtn').disabled=false;
  if(!error){
    ['en','fr'].forEach(l=>{
      $('title_'+l).value='';
      $('description_'+l).value='';
    });
    $('url').value='';
    $('upload').value='';
    refresh();
  }
}

async function refresh(){
  const table=$('kind').value;
  const {data,error}=await sb.from(table).select('*').order('sort_order',{ascending:true});
  const box=$('items');
  box.innerHTML='';
  if(error){
    status.textContent=error.message;
    return;
  }
  currentItems=data||[];
  $('reorderHelp').hidden=table!=='gallery';
  currentItems.forEach(item=>{
    const d=document.createElement('article');
    d.className='item admin-item-row';
    d.dataset.itemId=String(item.id);

    if(table==='gallery'){
      d.draggable=true;
      const handle=document.createElement('span');
      handle.className='drag-handle';
      handle.textContent='⠿';
      handle.title='Drag to reorder';
      handle.setAttribute('aria-label','Drag to reorder photo');
      d.append(handle);
    }

    const h=document.createElement('h3');
    h.className='admin-item-title';
    h.textContent=item.title_en||item.title_fr||'Untitled';

    const b=document.createElement('button');
    b.type='button';
    b.textContent='Delete';
    b.onclick=async()=>{
      if(!confirm('Delete this item from the website?'))return;
      b.disabled=true;
      const {error}=await sb.from(table).delete().eq('id',item.id);
      status.textContent=error?.message||'Deleted.';
      refresh();
    };
    d.append(h,b);
    if(table==='gallery')attachDragHandlers(d);
    box.append(d);
  });
}

function attachDragHandlers(element){
  element.addEventListener('dragstart',event=>{
    draggedId=element.dataset.itemId;
    element.classList.add('is-dragging');
    event.dataTransfer.effectAllowed='move';
    event.dataTransfer.setData('text/plain',draggedId);
  });
  element.addEventListener('dragend',()=>{
    element.classList.remove('is-dragging');
    document.querySelectorAll('.admin-item-row.drag-over').forEach(el=>el.classList.remove('drag-over'));
    draggedId=null;
  });
  element.addEventListener('dragover',event=>{
    event.preventDefault();
    if(element.dataset.itemId!==draggedId)element.classList.add('drag-over');
    event.dataTransfer.dropEffect='move';
  });
  element.addEventListener('dragleave',event=>{
    if(!element.contains(event.relatedTarget))element.classList.remove('drag-over');
  });
  element.addEventListener('drop',async event=>{
    event.preventDefault();
    element.classList.remove('drag-over');
    const fromId=draggedId||event.dataTransfer.getData('text/plain');
    const toId=element.dataset.itemId;
    if(!fromId||fromId===toId)return;
    const reordered=[...currentItems];
    const fromIndex=reordered.findIndex(item=>String(item.id)===String(fromId));
    const toIndex=reordered.findIndex(item=>String(item.id)===String(toId));
    if(fromIndex<0||toIndex<0)return;
    const [moved]=reordered.splice(fromIndex,1);
    reordered.splice(toIndex,0,moved);
    await saveGalleryOrder(reordered);
  });
}

async function saveGalleryOrder(items){
  status.textContent='Saving photo order…';
  document.querySelectorAll('.admin-item-row button').forEach(button=>button.disabled=true);
  const results=await Promise.all(items.map((item,index)=>
    sb.from('gallery').update({sort_order:index+1}).eq('id',item.id)
  ));
  const failed=results.find(result=>result.error);
  if(failed){
    status.textContent='Could not save the new order: '+failed.error.message;
  }else{
    status.textContent='Photo order saved successfully.';
  }
  await refresh();
}

async function saveAbout(){
  const row={content_key:'about'};
  for(const l of ['en','fr'])row['content_'+l]=$('about_'+l).value.trim();
  const {error}=await sb.from('site_content').upsert(row,{onConflict:'content_key'});
  status.textContent=error?.message||'About text saved in all languages.';
}
