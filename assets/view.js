
'use strict';
// Loaded as a module so the viewer starts only after both JSON files arrive.
async function loadPitboxSnapshot(){
 const versions=document.querySelector('script[type="module"]').dataset;
 async function read(name){
  const response=await fetch('data/'+name+'.json?v='+versions[name],{credentials:'omit'});
  if(!response.ok)throw Error('HTTP '+response.status);
  return response.json()
 }
 try{
  const [collection,catalog]=await Promise.all([read('collection'),read('catalog')]);
  return {...collection,catalog}
 }catch(error){
  document.getElementById('main').textContent='车库数据暂时无法加载，请稍后刷新页面。';
  throw error
 }
}
const data=await loadPitboxSnapshot();

// Only the Pages module installs this preview. The offline viewer stays self-contained.
function installCaptureDemo(){
 ui.dockAction=B('captureDemo','<span>拍照录入</span><small>DEMO</small>','camera','primary demo-entry dock-capture');
 ui.mobileAction=B('captureDemo','<span>拍照录入</span>','camera','ghost demo-entry capture-action');
 ui.captureDemo=()=>preview(page==='sealed');

 function preview(sealed,enabled=true){
  const draft={sealed},empty=()=>'';
  const photos=renderShots({draft,images:{},capture:true,packagePhotos:true,personalView:empty,carPhoto:empty});
  showCapture({draft,photos,controls:renderApiControls(enabled),switchable:true,publicPics:true,
   park:B('parkDraft','暂存草稿','save','text park-button'),choices:''});
  // Keep both switches inside this preview. Never dispatch capture actions.
  $('#capture').addEventListener('click',event=>{
   const button=event.target.closest('button');
   if(!button)return;
   event.stopPropagation();
   if(button.dataset.a==='apiToggle'){
    enabled=!enabled;
    $('#captureApiControls').innerHTML=renderApiControls(enabled);
    $('#captureApiControls [data-a="apiToggle"]').focus({preventScroll:true});
    return
   }
   if(!button.closest('.capture-modes')||button.getAttribute('aria-pressed')==='true')return;
   preview(button.dataset.a==='captureMode:sealed',enabled);
   $('.capture-modes [aria-pressed="true"]').focus({preventScroll:true})
  })
 }
}

// Shared capture markup. The host supplies photos and handles all actions.
const carViews={body:'车身主图',side:'侧面',base:'底盘'};
const wrapperViews={packageFront:'包装正面',packageBack:'包装背面'};
const photoViews={...carViews,other:'其他角度'};
const packageViews={body:'包装正面',side:'包装背面'};
const listOf=(key,values)=>'<datalist id="'+key+'">'+distinct(values).map(v=>'<option value="'+E(v)+'"></option>').join('')+'</datalist>';
function brandSuggestions(){return distinct([...Object.keys(state.catalog?.makers||{}),...state.items.map(d=>d.maker),'Hot Wheels','Matchbox','Tomica','MINI GT','Tarmac Works','Pop Race','INNO64','Bburago','Maisto','Pink Slips','Majorette','Auto World','GreenLight','M2 Machines','Jada Toys','京商'])}
function photoLayout(photos,content,intro=''){
 if(!photos)return intro+content;
 return '<div class="photo-layout"><div class="photo-pane">'+photos+'</div><div class="entry-pane">'+
  (intro?'<div class="entry-intro">'+intro+'</div>':'')+'<div class="entry-content">'+content+'</div></div></div>'
}
function clues(draft){
 const brands=state.catalog?.makers||{},maker=draft.makerHint||'';
 const kinds=brands[maker]?.kinds||distinct(['Mystery Models','五连包','主线',...(state.catalog?.kinds||[])]);
 return '<div class="clues">'+escField('makerHint','厂牌线索（可手输）',maker,'自动判断厂牌','list="hintBrands" maxlength="140"')+listOf('hintBrands',brandSuggestions())+archiveChoices('kindHint','系列线索（可选）',[['','不限系列'],...kinds.map(k=>[k,catalogLine(k,maker)])],draft.kindHint||'')+
 '<label class="span2">补充线索<textarea id="promptHint" rows="5" maxlength="400" placeholder="例如 厂牌：POP RACE，初版，黑色轮毂，无行李架">'+E(draft.promptHint)+'</textarea></label>'+
 '<small>调用云端时会一并发送线索，请勿填写私人信息。</small>'+
 '<label class="check"><input id="noBaseName" type="checkbox" '+(draft.noBaseName?'checked':'')+'>底盘无车名，只读编号、产地和批次等信息</label></div>'
}
function rotationButtons(k,label,action='rotate'){
 return '<div class="photo-turns">'+
  iconBtn(action+':'+k+':-1',label+'逆时针旋转 90°','turnLeft')+
  iconBtn(action+':'+k+':1',label+'顺时针旋转 90°','turnRight')+'</div>'
}
function shotButtons(k,title,src,guide,caption=title){
 const preview=src?'<img src="'+E(src)+'" alt=""><span class="over">'+caption+'</span>':guide;
 return B('shoot:'+k,preview,'','','aria-label="拍摄'+title+'"')+
  B('slot:'+k,'相册','album','text wide album-view','aria-label="从相册添加'+title+'"')
}
function packageGuide(k,title){
 const side=k==='side'||k==='packageBack';
 return '<span class="package-guide '+(side?'guide-side':'guide-body')+'" aria-hidden="true"></span><span class="angle-label">'+I('camera')+title+'</span>'
}
function packagingSlots(views,{draft,images,personalView}){
 return '<div class="shot sealed-shots">'+Object.entries(views).map(([k,title])=>{
  const src=personalView(k);
  if(src&&images[k]===undefined&&(!draft.sealed||!draft.photos?.includes(k))){
   return '<div class="slot"><button type="button" disabled data-a="shoot:'+k+'"><img src="'+E(src)+'" alt="'+title+'"><span class="over">'+title+'</span></button><small>原包仓库</small></div>'
  }
  return '<div class="slot">'+shotButtons(k,title,src,packageGuide(k,title))+
   (src?iconBtn('drop:'+k,'移除'+title,'close','del')+rotationButtons(k,title):'')+'</div>'
 }).join('')+'</div>'
}
function renderShots(options){
 const {draft,images,capture,personalView,carPhoto,packagePhotos}=options;
 if(draft.sealed)return packagingSlots(packageViews,options);
 const car='<div class="shot car-shots">'+Object.entries(photoViews).map(([k,t])=>{
  const src=carPhoto(k);
  const guide='<span class="angle angle-'+k+'" aria-hidden="true"></span><span class="angle-label">'+I('camera')+t+'</span>';
  return '<div class="slot">'+shotButtons(k,t,src,guide,draft.illustration&&k==='body'?'示意图':t)+
   (src?iconBtn('drop:'+k,'移除'+t,'close','del')+(personalView(k)?rotationButtons(k,t):''):'')+'</div>'
 }).join('')+'</div>';
 if(!packagePhotos)return car;
 const count=Object.keys(wrapperViews).filter(k=>personalView(k)).length;
 const title='包装照片（可选）<span>'+(count?'已添加 '+count+' 张':'正面 / 背面')+'</span>';
 const content=(draft.transfer||draft.quick?'':'<small>包装照片用于识别，保存时归入原包仓库，不增加原包库存。已有照片请在仓库管理。</small>')+packagingSlots(wrapperViews,options);
 if(capture)return car+'<section id="optionalPackage"><h3>'+title+'</h3>'+content+'</section>';
 return car+'<details id="optionalPackage"'+($('#optionalPackage')?.open?' open':'')+'><summary>'+title+'</summary>'+content+'</details>'
}
function renderApiControls(enabled){
 const modes=[['identify','本机识别','car'],...(enabled?[['cloudPreview','云端识别','cloud'],['research','联网查找','search']]:[])];
 return '<div class="between banner"><span>OpenAI API · '+(enabled?'已启用':'已禁用')+
  (!enabled?'<small>已发出的请求可能仍会计费。</small>':'')+'</span>'+
  B('apiToggle',enabled?'禁用 API':'启用 API','','','aria-pressed="'+enabled+'"')+'</div>'+
  (enabled?B('autoScan','一键识别','scan','primary wide auto-main','aria-describedby="autoCost"'):'')+
  '<div class="manual-modes">'+modes.map(([a,title,icon])=>B(a,'<span>'+title+'</span>',icon,'manual-mode')).join('')+'</div>'+
  (enabled?'<small id="autoCost">一键识别先查本机。必要时发送所选照片至 OpenAI，最多 3 次付费请求，仅缺版时联网。</small>':'')
}
function captureModes(sealed,canCheck=false){
 const selected=sealed==='check'?'check':sealed?'sealed':'home';
 const modes=[['home','车库','garage'],['sealed','仓库','sealed']];
 if(canCheck||selected==='check')modes.push(['check','查重','scan']);
 return '<div class="capture-modes" role="group" aria-label="拍照模式">'+
  modes.map(([mode,label,icon])=>B('captureMode:'+mode,label,icon,'','aria-pressed="'+(mode===selected)+'"')).join('')+'</div>'
}
function showCapture({draft,photos,controls,publicPics,switchable,canCheck,park,choices}){
 const editing=draft.id?'<p class="rescan-note"><b>'+E(draft.model)+'</b><small>仅在保存修改后更新原档案。</small></p>':'';
 const note=draft.sealed?'请拍清包装正反面，保留完整车型名和货号。':'';
 const title=switchable&&canCheck?'录入|查重':draft.sealed?'原包收藏 · 拍照录入':draft.id?'重新识别':'拍照录入';
 modal(title,'<div id="capture">'+photoLayout('<div id="shots">'+photos+'</div>',
  '<div id="captureApiControls">'+controls+'</div>'+
  '<details class="scan-hints"><summary>识别线索与设置</summary>'+clues(draft)+
  (publicPics===null?'':'<label class="check"><input type="checkbox" id="publicPics" '+(publicPics?'checked':'')+'>自动加载公开参考图</label>'+
  '<small>按图鉴条目查图，不上传实拍，不调用识别 API。</small>')+
  '<small>资料核实后补入图鉴，收藏需手动保存。</small></details>'+
  '<div class="capture-foot">'+park+B('manualScan',draft.id?'返回编辑':'手动填写','edit','text')+'</div>'+choices,(switchable?captureModes(draft.sealed,canCheck):'')+editing+(note?'<p>'+note+'</p>':''))+'</div>');
}

'use strict';
// Values and API fields stay canonical. Preferences belong to this browser and site.
const preferences=(()=>{
 let path='/';
 try{path=location.pathname.replace(/\/index\.html$/,'/')}catch{}
 const key=k=>'pitbox.ui.'+path+'.'+k;
 return {
  get(k){try{return localStorage.getItem(key(k))||''}catch{return ''}},
  set(k,v){try{if(v)localStorage.setItem(key(k),v);else localStorage.removeItem(key(k))}catch{}}
 }
})();
const locale=(()=>{
 const choices=['zh-CN','zh-TW','en'];
 const selector=document.querySelector('#language');
 let language=preferences.get('language');
 if(!choices.includes(language))language=choices[0];
 const letters={
 "与": "與",
 "专": "專",
 "丢": "丟",
 "两": "兩",
 "个": "個",
 "丰": "豐",
 "临": "臨",
 "为": "為",
 "产": "產",
 "仅": "僅",
 "从": "從",
 "仓": "倉",
 "价": "價",
 "众": "眾",
 "优": "優",
 "会": "會",
 "传": "傳",
 "伦": "倫",
 "体": "體",
 "侧": "側",
 "储": "儲",
 "兰": "蘭",
 "关": "關",
 "内": "內",
 "册": "冊",
 "写": "寫",
 "冲": "沖",
 "决": "決",
 "准": "準",
 "减": "減",
 "几": "幾",
 "凭": "憑",
 "凯": "凱",
 "击": "擊",
 "划": "劃",
 "创": "創",
 "删": "刪",
 "别": "別",
 "务": "務",
 "动": "動",
 "区": "區",
 "单": "單",
 "厂": "廠",
 "历": "歷",
 "参": "參",
 "双": "雙",
 "发": "發",
 "变": "變",
 "台": "臺",
 "号": "號",
 "启": "啟",
 "员": "員",
 "响": "響",
 "哑": "啞",
 "围": "圍",
 "图": "圖",
 "圆": "圓",
 "场": "場",
 "块": "塊",
 "声": "聲",
 "处": "處",
 "备": "備",
 "复": "復",
 "头": "頭",
 "夹": "夾",
 "奥": "奧",
 "宝": "寶",
 "实": "實",
 "宽": "寬",
 "对": "對",
 "导": "導",
 "将": "將",
 "尔": "爾",
 "属": "屬",
 "带": "帶",
 "库": "庫",
 "应": "應",
 "开": "開",
 "异": "異",
 "弃": "棄",
 "张": "張",
 "弹": "彈",
 "强": "強",
 "归": "歸",
 "当": "當",
 "录": "錄",
 "态": "態",
 "总": "總",
 "户": "戶",
 "执": "執",
 "扫": "掃",
 "护": "護",
 "报": "報",
 "择": "擇",
 "换": "換",
 "据": "據",
 "摄": "攝",
 "数": "數",
 "断": "斷",
 "无": "無",
 "旧": "舊",
 "时": "時",
 "显": "顯",
 "暂": "暫",
 "机": "機",
 "权": "權",
 "条": "條",
 "来": "來",
 "构": "構",
 "栅": "柵",
 "标": "標",
 "栏": "欄",
 "档": "檔",
 "检": "檢",
 "槟": "檳",
 "残": "殘",
 "毂": "轂",
 "没": "沒",
 "浅": "淺",
 "测": "測",
 "浏": "瀏",
 "湾": "灣",
 "满": "滿",
 "点": "點",
 "状": "狀",
 "独": "獨",
 "环": "環",
 "现": "現",
 "电": "電",
 "画": "畫",
 "盖": "蓋",
 "盘": "盤",
 "码": "碼",
 "确": "確",
 "离": "離",
 "积": "積",
 "称": "稱",
 "筛": "篩",
 "简": "簡",
 "类": "類",
 "红": "紅",
 "级": "級",
 "纳": "納",
 "纵": "縱",
 "纹": "紋",
 "线": "線",
 "组": "組",
 "细": "細",
 "经": "經",
 "绑": "綁",
 "结": "結",
 "给": "給",
 "络": "絡",
 "统": "統",
 "继": "繼",
 "绪": "緒",
 "续": "續",
 "维": "維",
 "绿": "綠",
 "编": "編",
 "缘": "緣",
 "缩": "縮",
 "网": "網",
 "联": "聯",
 "脑": "腦",
 "脚": "腳",
 "节": "節",
 "荐": "薦",
 "获": "獲",
 "萨": "薩",
 "蓝": "藍",
 "补": "補",
 "装": "裝",
 "见": "見",
 "观": "觀",
 "规": "規",
 "视": "視",
 "览": "覽",
 "觉": "覺",
 "计": "計",
 "订": "訂",
 "认": "認",
 "让": "讓",
 "议": "議",
 "记": "記",
 "许": "許",
 "设": "設",
 "访": "訪",
 "证": "證",
 "识": "識",
 "词": "詞",
 "试": "試",
 "询": "詢",
 "该": "該",
 "详": "詳",
 "语": "語",
 "误": "誤",
 "请": "請",
 "读": "讀",
 "调": "調",
 "败": "敗",
 "账": "賬",
 "货": "貨",
 "贴": "貼",
 "费": "費",
 "资": "資",
 "赛": "賽",
 "赞": "贊",
 "车": "車",
 "转": "轉",
 "轮": "輪",
 "载": "載",
 "较": "較",
 "辆": "輛",
 "辑": "輯",
 "输": "輸",
 "边": "邊",
 "达": "達",
 "过": "過",
 "迈": "邁",
 "运": "運",
 "还": "還",
 "这": "這",
 "进": "進",
 "远": "遠",
 "连": "連",
 "适": "適",
 "选": "選",
 "邻": "鄰",
 "鉴": "鑑",
 "钟": "鐘",
 "钥": "鑰",
 "铁": "鐵",
 "铃": "鈴",
 "铜": "銅",
 "铬": "鉻",
 "铲": "鏟",
 "银": "銀",
 "链": "鏈",
 "销": "銷",
 "锁": "鎖",
 "错": "錯",
 "键": "鍵",
 "镀": "鍍",
 "长": "長",
 "门": "門",
 "闭": "閉",
 "问": "問",
 "间": "間",
 "阅": "閱",
 "队": "隊",
 "际": "際",
 "随": "隨",
 "隐": "隱",
 "难": "難",
 "页": "頁",
 "顶": "頂",
 "项": "項",
 "顺": "順",
 "须": "須",
 "顿": "頓",
 "预": "預",
 "频": "頻",
 "颜": "顏",
 "额": "額",
 "风": "風",
 "饰": "飾",
 "马": "馬",
 "驰": "馳",
 "验": "驗",
 "鲁": "魯",
 "黄": "黃",
 "齐": "齊",
 "龙": "龍",
 "里": "裡",
 "制": "制",
 "系": "系",
 "只": "只",
 "采": "採",
 "云": "雲",
 "干": "乾",
 "于": "於",
 "新": "新",
 "表": "表",
 "国": "國",
 "后": "後",
 "并": "並"
};
 const reverse=Object.fromEntries(Object.entries(letters).map(([a,b])=>[b,a]));
 const han=/[一-鿿]/;
 const tw=s=>s.replace(/(?:配置OpenAI|安装识别模型|启动车库)\.cmd|[一-鿿]/g,c=>letters[c]||c)
  .replaceAll('圖鑒','圖鑑').replaceAll('搜索','搜尋').replaceAll('軟件','軟體').replaceAll('信息','資訊')
  .replaceAll('默認','預設').replaceAll('數據庫','資料庫').replaceAll('數據','資料').replaceAll('文件夾','資料夾')
  .replaceAll('文件','檔案').replaceAll('視頻','影片').replaceAll('網絡','網路').replaceAll('鏈接','連結')
  .replaceAll('服務器','伺服器').replaceAll('打印','列印').replaceAll('設置','設定')
  .replaceAll('復制','複製').replaceAll('後臺','背景').replaceAll('後台','背景').replaceAll('只讀','唯讀').replaceAll('聯系','聯繫')
  .replaceAll('粘貼','貼上').replaceAll('鼠標','滑鼠').replaceAll('彈窗','彈出視窗').replaceAll('內存','記憶體');
 const english=new Map(),src=new WeakMap();
 let phrase;
 function add(entries){
  for(const [k,v] of Object.entries(entries))english.set(k,v);
  phrase=null
 }
 function translate(value,lang=language){
  if(!value||lang==='zh-CN'||!han.test(value))return value;
  if(lang==='zh-TW')return tw(value);
  if(english.has(value))return english.get(value);
  if(!phrase){
   const patterns=Array.from(english.keys()).sort((a,b)=>b.length-a.length)
    .map(s=>s.replace(/[.*+?^{}$()|[\]\\]/g,'\\$&'));
   phrase=new RegExp('(?<![一-鿿])(?:'+patterns.join('|')+')(?![一-鿿])','gu')
  }
  let s=value.replace(/(\d{4}) 年(?=$|\s)/g,'$1').replace(/(\d+) 号(?= |$|、)/g,'#$1').replace(/(入库|增藏|编辑)成功，当前版本共/g,'Saved. Quantity now')
    .replace(phrase,w=>english.get(w));
  if(s===value)return value;
  return s.replace(/（/g,' (').replace(/）/g,')').replace(/[「」]/g,'"').replace(/[，、]/g,', ')
   .replace(/。/g,'. ').replace(/：/g,': ').replace(/？/g,'?').replace(/！/g,'!')
   .replace(/(\d)(cars|models|versions|entries|releases|groups|sets)\b/g,'$1 $2')
   .replace(/\s+([.,?!])/g,'$1').replace(/[ ]{2,}/g,' ').replace(/([.!?]) $/,'$1')
 }
 function search(s){
  return s.replaceAll('圖鑑','图鉴').replace(/[一-鿿]/g,c=>reverse[c]||c)
   .replace(/\b(?:without|no)\s+(?:roof\s+)?rack\b/gi,'无行李架').replace(/\bwith\s+(?:roof\s+)?rack\b/gi,'有行李架')
 }
 // Translate individual UI nodes without touching markup, form values or event handlers.
 const attrs=['aria-label','placeholder','title','alt'];
 function localize(node,key,raw){
  let cached=src.get(node);
  const before=cached?.[key];
  if(!raw||(!before&&!han.test(raw)))return;
  const original=before?.shown===raw?before.original:raw;
  const shown=translate(original);
  if(!cached){cached={};src.set(node,cached)}
  cached[key]={original,shown};
  if(shown===raw)return;
  if(key==='text'){
   const p=node.parentElement;
   if(p?.tagName==='OPTION'&&!p.hasAttribute('value'))p.setAttribute('value',p.textContent);
   node.nodeValue=shown
  }else node.setAttribute(key,shown)
 }
 const literal='script,style,svg,code,pre,datalist,[translate="no"],[contenteditable]';
 function visit(node){
  if(node.nodeType===3)return node.parentElement?.tagName!=='TEXTAREA'&&localize(node,'text',node.nodeValue);
  if(node.nodeType!==1||node.matches(literal))return;
  for(const k of attrs)if(node.hasAttribute(k))localize(node,k,node.getAttribute(k));
  for(let c=node.firstChild;c;c=c.nextSibling)visit(c)
 }
 const root=document.documentElement;
 let watcher;
 function observe(){
  if(root&&language!=='zh-CN'&&watcher)watcher.observe(root,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrs})
 }
 function apply(code,remember=true){
  if(!choices.includes(code))return;
  watcher?.disconnect();language=code;
  if(remember)preferences.set('language',code);
  if(selector)selector.value=language;
  if(root){root.lang=language;visit(root)}
  observe()
 }
 if(root&&typeof MutationObserver!=='undefined'){
  watcher=new MutationObserver(changes=>{
   watcher.disconnect();
   try{
    for(const change of changes){
     const target=change.target;
     if(!target.isConnected||(target.nodeType===1?target:target.parentElement)?.closest(literal))continue;
     if(change.type==='childList'){for(const child of change.addedNodes)visit(child)}
     else if(change.type==='attributes')localize(target,change.attributeName,target.getAttribute(change.attributeName));
     else visit(target)
    }
   }finally{observe()}
  })
 }
 if(selector)selector.onchange=()=>apply(selector.value);
 add({
 "五连包": "5-Pack",
 "其他厂牌五连包": "Other 5-Packs",
 "关闭": "Close",
 "搜索图鉴": "Search catalog",
  "搜索车库、原包、图鉴和记录": "Search all pages",
  "搜索车库和图鉴": "Search garage and catalog",
  "没有匹配的入库记录": "No matching inventory changes",
  "发行图鉴查询失败": "Catalog search failed",
 "搜索车库": "Search garage",
 "车型、系列、货号、颜色或 #主线号": "Model, series, SKU, color or #number",
 "搜索车型、涂装、货号": "Model, livery, SKU",
 "清空搜索": "Clear search",
 "查找": "Search",
 "筛选与排序": "Filter & sort",
 "输入以匹配选项": "Type to match options",
 "日期": "Date",
 "操作类型": "Action",
 "数量变化": "Quantity change",
 "减少": "Decrease",
 "不变": "Unchanged",
 "显示方式": "Layout",
 "卡片": "Cards",
 "内容缩放": "Zoom results",
 "放大": "Zoom in",
 "缩小": "Zoom out",
 "恢复默认大小": "Reset zoom",
 "列表": "List",
 "我的车库": "My Garage",
 "原包收藏": "Sealed Collection",
 "原包": "Sealed",
 "原包档案": "Sealed details",
 "从仓库转入车库？": "Transfer from sealed stock?",
 "直接新增": "Add as new",
 "从仓库转入": "Transfer from stock",
 "从仓库转入数量": "Quantity to transfer",
 "选择「直接新增」会保留仓库库存。": "Add as new leaves sealed stock unchanged.",
 "仓库库存已变化，请重新保存并核对。": "Sealed stock has changed. Save again to review.",
 "原包仓库": "Sealed collection",
 "在原包仓库管理包装照片": "Manage packaging photos in sealed collection",
 "编辑留档": "Edit archive",
 "仅保存档案和包装照片，不增加库存": "Save details and packaging photos without adding stock",
 "补充包装正面": "Additional front",
 "补充包装背面": "Additional back",
 "删除这张": "Delete photo",
 "删除补充照片": "Delete additional photo",
 "删除后，车库也不再显示这张照片。库存不变": "This photo will also disappear from the garage. Stock stays unchanged",
 "包装正面": "Pack front",
 "包装背面": "Pack back",
 "包装照片（可选）": "Packaging photos (optional)",
 "包装照片用于识别，保存时归入原包仓库，不增加原包库存。已有照片请在仓库管理。": "Packaging photos help identify the car. Save and manage them in the sealed collection without adding stock.",
 "将增加同版本原包库存，沿用仓库中的包装照片": "Increase sealed stock for this release and keep its packaging photos",
 "已有同版本原包档案时直接累加": "An existing sealed entry will be restocked directly",
 "新建档案需拍摄包装正反面": "Photograph both sides of the packaging to create a new entry",
 "车库照片会保留": "Garage photos will be kept",
 "查看原包档案": "View sealed details",
 "搜索原包": "Search sealed collection",
 "发行图鉴": "Catalog",
 "辆藏车": "cars",
 "款车型": "models",
 "个版本": "versions",
 "示意图": "Illustration",
 "最近更新": "Recently updated",
 "示例档案": "Sample car",
 "查看档案": "View car",
 "AI 示意图": "AI illustration",
 "无行李架": "No roof rack",
 "有行李架": "With roof rack",
 "行李架待确认": "Check roof rack",
 "更新时间": "Updated",
 "入库时间": "Date added",
 "车型名称": "Model",
 "发行年份": "Release year",
 "原车年款": "Model year",
 "收藏数量": "Quantity",
 "产品线": "Product line",
 "系列名称": "Series",
 "系列编号": "Series number",
 "主线编号": "Mainline number",
 "货号": "SKU",
 "车模厂牌": "Brand",
 "涂装家族": "Livery",
 "车身颜色": "Color",
 "轮毂": "Wheels",
 "年份与套装货号": "Year and set SKU",
 "运输套装编号": "Transport number",
 "匹配优先": "Best match",
 "排序字段": "Sort by",
 "降序": "Desc",
 "升序": "Asc",
 "切换升序和降序": "Reverse sort direction",
 "排序": "Sort",
 "末": "Last",
 "未编号": "Unnumbered",
 "运输车": "Transporter",
 "拖车": "Trailer",
 "被运输车辆": "Cargo car",
 "套装成员": "Set member",
 "多车套装": "Multi-car sets",
 "已收": "Owned",
 "套装车辆": "Set car",
 "快速定位": "Jump to",
 "未": "–",
 "未分类": "Uncategorized",
 "全部收藏": "All cars",
 "按品牌": "Brand",
 "启用 API": "Enable API",
 "禁用 API": "Disable API",
 "已启用": "Enabled",
 "已禁用": "Disabled",
 "已发出的请求可能仍会计费。": "Requests already sent may still incur charges.",
 "按车型": "Model",
 "按涂装": "Livery",
 "按系列": "Series",
 "组": "groups",
 "套": "sets",
 "辆": "cars",
 "没有符合条件的车模": "No cars match",
 "试试其他关键词或筛选条件": "Try another keyword or filter",
 "清除筛选": "Clear filters",
 "还没有藏车": "No cars yet",
 "这份快照还没有收藏": "This snapshot has no cars",
 "版本": "versions",
 "年份": "Year",
 "编号": "Number",
 "Matchbox 五连包 · 5-Pack": "Matchbox 5-Pack",
 "主线": "Mainline",
 "主线 · Mainline / Baseline": "Mainline / Baseline",
 "全部": "All",
 "具体系列": "Series",
 "比例": "Scale",
 "排序方向": "Direction",
 "从小到大": "Ascending",
 "从大到小": "Descending",
 "清除": "Clear",
 "应用筛选": "Apply",
 "积木套装": "Building set",
 "积木车": "Brick build",
 "合金小车": "Die-cast car",
 "同套成员": "Same box",
 "完整套装": "Complete sets",
 "在车库查看": "View in garage",
 "在原包查看": "View boxed",
 "积木": "Bricks",
 "车色待核": "Color unconfirmed",
 "本地收藏": "In garage",
 "箱号": "Case",
 "全部年份": "All years",
 "年": "year",
 "发行年待核": "Unknown year",
 "发行年": "Release year",
 "全部产品线": "All product lines",
 "全部厂牌": "All brands",
 "款": "releases",
 "套五连包": "5-packs",
 "含": "Includes",
 "主线 · Baseline": "Mainline",
 "本地编号": "Local ID",
 "包装码": "Package code",
 "套装货号待核": "Set SKU unverified",
 "Majorette 五连包": "Majorette 5-Pack",
 "Matchbox 五连包": "Matchbox 5-Pack",
 "盲袋": "Mystery",
 "条发行记录": "releases",
 "按车模厂牌筛选": "Filter by brand",
 "未读到离线目录，请检查 reference 文件夹": "Offline catalog unavailable. Check the reference folder",
 "特别系列": "Special series",
 "重置": "Reset",
 "待核对": "Unverified",
 "收藏照片": "Collection photo",
 "查看整包": "View pack",
 "条成员记录": "members",
 "上一页": "Previous",
 "下一页": "Next",
 "2027 年先行目录含预告款。箱号表示已列入对应箱单，各地到货时间不同。清单按现有资料统计": "The 2027 preview includes announced releases. Case codes reflect published lists. Availability varies by region",
 "没有找到对应版本": "No matching release",
 "试试英文车名、去掉年款，或放宽产品线筛选": "Try the English name, omit the model year or remove the product line filter",
 "资料来自 Wheel Wonderland、Hot Wheels Wiki 社区（CC BY-SA 3.0）、Hot Wheels Newsletter、wheel64、HotPeg、MBCollector、Matchbox Forum、Matchboyz、3000toys、scale64、tomica.wiki、Majorette Model Cars Wiki 及 Bburago、Maisto、Jada Toys Pink Slips、Majorette 产品目录。各厂牌收录范围不同，请对照实物确认": "Sources include Wheel Wonderland, Hot Wheels Wiki (CC BY-SA 3.0), Hot Wheels Newsletter, wheel64, HotPeg, MBCollector, Matchbox Forum, Matchboyz, 3000toys, scale64, tomica.wiki, Majorette Model Cars Wiki and the Bburago, Maisto, Jada Toys Pink Slips and Majorette catalogs. Coverage varies by brand. Check your car to confirm",
 "Chase 隐藏款 · 单独统计": "Chases counted separately",
 "本车": "This car",
 "未收": "Missing",
 "清单中的版本已全部入库": "You have every version on this list",
 "展开其余": "Show remaining",
 "年度目录": "Annual checklist",
 "套装进度": "Set progress",
 "编号进度": "Numbered slots",
 "系列进度": "Series progress",
 "已集齐": "Complete",
 "常规款": "regular releases",
 "还差": "Missing",
 "个编号": "numbers",
 "仅隐藏款": "Chases only",
 "同一编号的配色和变体只计一次": "Colors and variants sharing a number count once",
 "收藏完成度": "Completion",
 "仅看未收": "Missing only",
 "本机目录缺少": "Catalog missing",
 "个编号的资料": "numbers",
 "藏车档案": "Car details",
 "切换视角": "Change view",
 "AI 示意图 · 以实物照片为准": "AI illustration. Refer to the actual car",
 "积木套装货号": "Building set SKU",
 "积木比例": "Building scale",
 "套装版本": "Set edition",
 "目录模具号": "Catalog casting",
 "目录状态": "Catalog status",
 "发行系列": "Series",
 "图鉴配色": "Catalog color",
 "图案细节": "Deco",
 "细分版本": "Variant",
 "返回": "Back",
 "查看全部": "Show all",
 "PITBOX · 只读车库": "PITBOX · Read-only garage",
 "正在打开车库": "Opening garage",
 "只读车库": "Read-only garage",
 "同步于": "Synced",
 "无法显示该条目": "Unable to show this item",
 "黑": "Black",
 "白": "White",
 "红": "Red",
 "蓝": "Blue",
 "灰": "Gray",
 "银": "Silver",
 "橙": "Orange",
 "绿": "Green",
 "粉": "Pink",
 "紫": "Purple",
 "黄": "Yellow",
 "棕": "Brown",
 "金": "Gold",
 "色": "color",
 "厂牌": "Brand",
 "配色": "Color",
 "涂装": "Livery",
 "图案与车号": "Graphics and race number",
 "单车货号": "Item SKU",
 "套装货号": "Set SKU",
 "8格宽": "8 studs wide",
 "积木宽度": "Width in studs",
 "可搜索套装货号、车型或车手。Icons F1 按车手和赛车组合收藏。": "Search by set number, car or driver. Icons F1 pairs each driver with their car.",
 "双车套装": "Two-car set",
 "核对双车套装入库": "Review two-car set",
 "合集入库": "Add bundle",
 "合集": "Bundle",
 "双车套装按车型分别计数": "Each vehicle in a two-car set counts separately",
 "可查看 F1 合集": "to see the F1 bundles",
 "发售": "Release",
 "模具号": "Casting",
 "发行资料": "Release details",
 "查看藏车档案": "View car",
 "PITBOX · 我的车库": "PITBOX · My Garage",
 "车型": "Model",
 "黑色": "Black",
 "灰色": "Gray",
 "白色": "White",
 "红色": "Red",
 "橙色": "Orange",
 "黄色": "Yellow",
 "绿色": "Green",
 "蓝色": "Blue",
 "紫色": "Purple",
 "粉色": "Pink",
 "已核对": "Verified",
 "联网补录，待核对": "Web import, unverified",
 "梅赛德斯奔驰": "Mercedes-Benz",
 "宝马": "BMW",
 "宝马m三色": "BMW M tricolor",
 "bmwm三色": "BMW M tricolor",
 "bmwm条纹": "BMW M stripes",
 "海湾石油": "Gulf",
 "马天尼": "Martini",
 "嘉实多": "Castrol",
 "红牛": "Red Bull",
 "黑色 PR5 · 红色镀铬轮缘": "Black PR5 with red chrome rims",
 "引擎盖和车侧有浅蓝、深蓝、红色 BMW M 条纹，白框 2 号": "BMW M stripes on hood and sides, white-bordered #2",
 "珍珠白": "Pearl white",
 "引擎盖与车侧有浅蓝、深蓝和红色条纹及 Hot Wheels 标志": "Blue and red stripes and Hot Wheels logos on hood and sides",
 "黑红条纹，车侧和引擎盖标有 04": "Black and red stripes, #04 on hood and sides",
 "金属深蓝": "Metallic dark blue",
 "红蓝条纹，车侧和引擎盖有 BMW 标志和 44 号": "Red and blue stripes with BMW logos and #44",
 "Spectraflame 深蓝": "Spectraflame dark blue",
 "红蓝条纹，车侧和引擎盖有 BMW 标志和 44 号。Super Treasure Hunt": "Red and blue stripes, BMW logos and #44. Super Treasure Hunt",
 "引擎盖及车侧红蓝条纹，4 号，车侧印有 BMW Motorsport 网址": "Red and blue stripes, #4 and BMW Motorsport website on sides",
 "白色 AeroDisc": "White AeroDisc",
 "天蓝色": "Sky blue",
 "黑色（True Black": "True Black",
 "白色 PR5": "White PR5",
 "白色双纵纹，侧面白金条纹，车门和车顶为圆底 4 号": "Twin white stripes, white and gold side stripes and #4 roundels on doors and roof",
 "灰色 PR5": "Gray PR5",
 "蓝红赛车条纹，车侧与车顶有 4 号": "Blue and red racing stripes, #4 on sides and roof",
 "ZAMAC 原色": "Bare ZAMAC",
 "白红条纹，车侧与车顶有 4 号": "White and red stripes, #4 on sides and roof",
 "黑色 PR5": "Black PR5",
 "车顶黑色条纹": "Black roof stripe",
 "黑色 FAN5": "Black FAN5",
 "白色纵纹": "White stripes",
 "灰色 RR10SP": "Gray RR10SP",
 "Super Treasure Hunt，车尾有 TH 标志": "Super Treasure Hunt, TH on rear",
 "未知": "Unknown",
 "不详": "Unknown",
 "无法确定": "Uncertain",
 "金色": "Gold",
 "青绿": "Teal",
 "蓝绿": "Blue-green",
 "绿松石": "Turquoise",
 "湖蓝": "Aqua",
 "浅蓝": "Light blue",
 "淡蓝": "Pale blue",
 "天蓝": "Sky blue",
 "深蓝": "Dark blue",
 "藏蓝": "Navy",
 "车色": "Color",
 "车号": "Race number",
 "多美": "Tomica",
 "比美高": "Bburago",
 "美驰图": "Maisto",
 "美馳圖": "Maisto",
 "美驰图maisto": "Maisto",
 "美泰": "Mattel",
 "美泰公司": "Mattel",
 "法拉利": "Ferrari",
 "奔驰": "Mercedes-Benz",
 "福特": "Ford",
 "保时捷": "Porsche",
 "本田": "Honda",
 "现代": "Hyundai",
 "日产": "Nissan",
 "尼桑": "Nissan",
 "斯巴鲁": "Subaru",
 "丰田": "Toyota",
 "铃木": "Suzuki",
 "雪佛兰": "Chevrolet",
 "三菱": "Mitsubishi",
 "奥迪": "Audi",
 "马自达": "Mazda",
 "兰博基尼": "Lamborghini",
 "大众": "Volkswagen",
 "迈凯伦": "McLaren",
 "迈凯轮": "McLaren",
 "阿斯顿马丁": "Aston Martin",
 "布加迪": "Bugatti",
 "道奇": "Dodge",
 "科尔维特": "Corvette",
 "特斯拉": "Tesla",
 "雪铁龙": "Citroën",
 "雷克萨斯": "Lexus",
 "捷豹": "Jaguar",
 "路虎": "Land Rover",
 "沃尔沃": "Volvo",
 "帕加尼": "Pagani",
 "野马": "Mustang",
 "思域": "Civic",
 "蝙蝠车": "Batmobile",
 "5连包": "5-Pack",
 "五辆装": "5-Pack",
 "铜": "Copper",
 "青": "Cyan",
 "沙": "Sand",
 "米白": "Ivory",
 "米": "Beige",
 "香槟金": "Champagne",
 "原色金属": "Bare metal",
 "金属原色": "Bare metal",
 "哑光": "Matte",
 "金属": "Metallic",
 "珠光": "Pearl",
 "浅": "Light",
 "深": "Dark",
 "青色": "Cyan",
 "青绿色": "Teal",
 "绿松石色": "Turquoise",
 "湖蓝色": "Aqua",
 "迈阿密蓝": "Miami blue",
 "蓝绿色": "Teal",
 "青蓝色": "Cyan",
 "银色": "Silver",
 "金属银": "Metallic silver",
 "银灰": "Silver gray",
 "银灰色": "Silver gray",
 "迈阿密": "Miami",
 "场景套装": "Diorama",
 "展示套装": "Display set",
 "行李架": "Roof rack",
 "联网补录 · 已核对": "Web import · Verified",
 "联网补录 · 待核对": "Web import · Unverified",
 "其他发行": "Other releases",
 "未填写": "Not specified",
 "未记录": "Not recorded",
 "未核对": "Unverified",
 "目录": "Catalog",
 "隐藏款": "Chase",
 "该车": "This car",
 "目录年份": "Catalog year",
 "已收集": "Owned",
 "切换视图": "Change view",
 "车库": "Garage",
 "仓库": "Sealed stock",
 "拍照模式": "Capture mode",
 "录入|查重": "Add|Check",
 "查重": "Check",
 "图鉴": "Catalog",
 "系列": "Series",
 "记录": "History",
 "返回车库": "Back to garage",
 "发行": "Release",
 "搜索": "Search",
 "颜色": "Color",
 "车模": "Model",
 "未编号版": "Unnumbered edition",
 "往年精选": "Previous highlights",
 "初回特别规格": "First edition",
 "TH 宝藏": "Treasure Hunt",
 "STH 超级宝藏": "Super Treasure Hunt",
 "已集齐常规款": "All regular releases collected",
 "车型名称 *": "Model *",
 "已收 ×": "Owned ×",
 "套装": "Set",
 "全部系列": "All series",
 "本机目录": "Local catalog",
 "主线号": "Mainline number",
 "切换语言": "Language",
 "视觉": "Photo",
 "收藏": "Collection",
 "原色": "Natural",
 "米色": "Beige",
 "宝藏": "Treasure Hunt",
 "超级宝藏": "Super Treasure Hunt",
 "红色镀铬轮缘": "Red chrome rims",
 "引擎盖中央黑色分段条纹，车身两侧黑、红、橙色图案，Corvette 旗标与黑色 Hot Wheels 标志": "Segmented black hood stripe, black, red and orange side graphics, Corvette flags and black Hot Wheels logo",
 "车头深蓝黑色条纹": "Dark blue and black front stripes",
 "银色条纹与红黑细节": "Silver stripes with red and black details",
 "车顶行李架": "Roof rack",
 "蓝色中线": "Blue center stripe",
 "银色门把手": "Silver door handles",
 "黑色底盘": "Black base",
 "宽体": "Wide body",
 "赛车条纹": "Racing stripes",
 "车侧": "Side",
 "黑色前铲": "Black splitter",
 "红色内饰": "Red interior",
 "镀铬格栅": "Chrome grille",
 "低车身": "Lowered body",
 "黑色车顶": "Black roof",
 "尾翼": "Spoiler",
 "黑色前格栅": "Black grille",
 "标识": "Badge",
 "侧裙和尾翼": "Side skirts and spoiler",
 "黑色引擎盖和车顶": "Black hood and roof",
 "黑色条纹": "Black stripes",
 "黑色侧裙": "Black side skirts",
 "积木原型为": "Building set based on",
 "号": "No.",
 "仅凭黑色车身无法确定套装": "Black paint alone cannot identify the set",
 "周年": "anniversary",
 "日本发行": "Japan release",
 "标准版": "Standard",
 "请核对实物": "Check your car",
 "部分包装含此车": "Included in some packs",
 "黄色版": "Yellow edition",
 "主线编号待核": "Mainline number unconfirmed",
 "产品目录": "Product catalog",
 "先行目录": "Preview catalog",
 "先行资料": "Preview",
 "公布计划": "Announced",
 "发售待核": "Release unconfirmed",
 "已列入": "Listed in case",
 "年份待核": "Year unconfirmed",
 "有取消发行的报道": "Reported canceled",
 "未确认到货": "Arrival unconfirmed",
 "目录标注预订": "Preorder listing",
 "箱清单": "checklist",
 "组内编号待核": "Number unconfirmed",
 "货号待核": "SKU unconfirmed",
 "预告": "Preview",
 "收藏进度": "Collection progress",
 "哑光黑": "Matte black",
 "哑光深黑": "Matte dark black",
 "深黑": "Dark black",
 "浅黑": "Light black",
 "金属黑": "Metallic black",
 "金属浅黑": "Light metallic black",
 "金属深黑": "Dark metallic black",
 "珠光黑": "Pearl black",
 "珠光深黑": "Dark pearl black",
 "金属哑光黑": "Matte metallic black",
 "哑光白": "Matte white",
 "哑光深白": "Matte dark white",
 "深白": "Dark white",
 "浅白": "Off-white",
 "金属白": "Metallic white",
 "金属浅白": "Light metallic white",
 "金属深白": "Dark metallic white",
 "珠光白": "Pearl white",
 "珠光深白": "Dark pearl white",
 "金属哑光白": "Matte metallic white",
 "哑光红": "Matte red",
 "哑光深红": "Matte dark red",
 "深红": "Dark red",
 "浅红": "Light red",
 "金属红": "Metallic red",
 "金属浅红": "Light metallic red",
 "金属深红": "Dark metallic red",
 "珠光红": "Pearl red",
 "珠光深红": "Dark pearl red",
 "金属哑光红": "Matte metallic red",
 "哑光蓝": "Matte blue",
 "哑光深蓝": "Matte dark blue",
 "金属蓝": "Metallic blue",
 "金属浅蓝": "Light metallic blue",
 "珠光蓝": "Pearl blue",
 "珠光深蓝": "Dark pearl blue",
 "金属哑光蓝": "Matte metallic blue",
 "哑光黄": "Matte yellow",
 "哑光深黄": "Matte dark yellow",
 "深黄": "Dark yellow",
 "浅黄": "Light yellow",
 "金属黄": "Metallic yellow",
 "金属浅黄": "Light metallic yellow",
 "金属深黄": "Dark metallic yellow",
 "珠光黄": "Pearl yellow",
 "珠光深黄": "Dark pearl yellow",
 "金属哑光黄": "Matte metallic yellow",
 "哑光灰": "Matte gray",
 "哑光深灰": "Matte dark gray",
 "深灰": "Dark gray",
 "浅灰": "Light gray",
 "金属灰": "Metallic gray",
 "金属浅灰": "Light metallic gray",
 "金属深灰": "Dark metallic gray",
 "珠光灰": "Pearl gray",
 "珠光深灰": "Dark pearl gray",
 "金属哑光灰": "Matte metallic gray",
 "哑光紫": "Matte purple",
 "哑光深紫": "Matte dark purple",
 "深紫": "Dark purple",
 "浅紫": "Light purple",
 "金属紫": "Metallic purple",
 "金属浅紫": "Light metallic purple",
 "金属深紫": "Dark metallic purple",
 "珠光紫": "Pearl purple",
 "珠光深紫": "Dark pearl purple",
 "金属哑光紫": "Matte metallic purple",
 "哑光绿": "Matte green",
 "哑光深绿": "Matte dark green",
 "深绿": "Dark green",
 "浅绿": "Light green",
 "金属绿": "Metallic green",
 "金属浅绿": "Light metallic green",
 "金属深绿": "Dark metallic green",
 "珠光绿": "Pearl green",
 "珠光深绿": "Dark pearl green",
 "金属哑光绿": "Matte metallic green",
 "哑光橙": "Matte orange",
 "哑光深橙": "Matte dark orange",
 "深橙": "Dark orange",
 "浅橙": "Light orange",
 "金属橙": "Metallic orange",
 "金属浅橙": "Light metallic orange",
 "金属深橙": "Dark metallic orange",
 "珠光橙": "Pearl orange",
 "珠光深橙": "Dark pearl orange",
 "金属哑光橙": "Matte metallic orange",
 "哑光银": "Matte silver",
 "哑光深银": "Matte dark silver",
 "深银": "Dark silver",
 "浅银": "Light silver",
 "金属浅银": "Light metallic silver",
 "金属深银": "Dark metallic silver",
 "珠光银": "Pearl silver",
 "珠光深银": "Dark pearl silver",
 "金属哑光银": "Matte metallic silver",
 "哑光粉": "Matte pink",
 "哑光深粉": "Matte dark pink",
 "深粉": "Dark pink",
 "浅粉": "Light pink",
 "金属粉": "Metallic pink",
 "金属浅粉": "Light metallic pink",
 "金属深粉": "Dark metallic pink",
 "珠光粉": "Pearl pink",
 "珠光深粉": "Dark pearl pink",
 "金属哑光粉": "Matte metallic pink",
 "哑光棕": "Matte brown",
 "哑光深棕": "Matte dark brown",
 "深棕": "Dark brown",
 "浅棕": "Light brown",
 "金属棕": "Metallic brown",
 "金属浅棕": "Light metallic brown",
 "金属深棕": "Dark metallic brown",
 "珠光棕": "Pearl brown",
 "珠光深棕": "Dark pearl brown",
 "金属哑光棕": "Matte metallic brown",
 "哑光铜": "Matte copper",
 "哑光深铜": "Matte dark copper",
 "深铜": "Dark copper",
 "浅铜": "Light copper",
 "金属铜": "Metallic copper",
 "金属浅铜": "Light metallic copper",
 "金属深铜": "Dark metallic copper",
 "珠光铜": "Pearl copper",
 "珠光深铜": "Dark pearl copper",
 "金属哑光铜": "Matte metallic copper",
 "哑光青": "Matte cyan",
 "哑光深青": "Matte dark cyan",
 "深青": "Dark cyan",
 "浅青": "Light cyan",
 "金属青": "Metallic cyan",
 "金属浅青": "Light metallic cyan",
 "金属深青": "Dark metallic cyan",
 "珠光青": "Pearl cyan",
 "珠光深青": "Dark pearl cyan",
 "金属哑光青": "Matte metallic cyan",
 "哑光米": "Matte beige",
 "哑光深米": "Matte dark beige",
 "深米": "Dark beige",
 "浅米": "Light beige",
 "金属米": "Metallic beige",
 "金属浅米": "Light metallic beige",
 "金属深米": "Dark metallic beige",
 "珠光米": "Pearl beige",
 "珠光深米": "Dark pearl beige",
 "金属哑光米": "Matte metallic beige",
 "哑光金": "Matte gold",
 "哑光深金": "Matte dark gold",
 "深金": "Dark gold",
 "浅金": "Light gold",
 "金属金": "Metallic gold",
 "金属浅金": "Light metallic gold",
 "金属深金": "Dark metallic gold",
 "珠光金": "Pearl gold",
 "珠光深金": "Dark pearl gold",
 "金属哑光金": "Matte metallic gold",
 "哑光沙": "Matte sand",
 "哑光深沙": "Matte dark sand",
 "深沙": "Dark sand",
 "浅沙": "Light sand",
 "金属沙": "Metallic sand",
 "金属浅沙": "Light metallic sand",
 "金属深沙": "Dark metallic sand",
 "珠光沙": "Pearl sand",
 "珠光深沙": "Dark pearl sand",
 "金属哑光沙": "Matte metallic sand",
 "哑光米白": "Matte ivory",
 "金属香槟金": "Metallic champagne",
 "黑色（True Black）": "True Black"
});
 apply(language,false);
 return {add,apply,translate,search,current:()=>language}
})();
locale.add({
'返回上一步':'Back','厂牌线索（可手输）':'Brand hint (type or select)','补充线索':'Additional clues',
'例如 厂牌：POP RACE，初版，黑色轮毂，无行李架':'e.g. Brand: POP RACE, first edition, black wheels, no roof rack',
'调用云端时会一并发送线索，请勿填写私人信息。':'These clues are included in cloud requests. Omit private details.',
'自动加载公开参考图':'Load public reference images automatically','按图鉴条目查图，不上传实拍，不调用识别 API。':'Look up catalogue images without uploading your photos or calling a recognition API.',
 "一键识别": "Auto identify",
 "云端识别": "Cloud ID",
 "联网查找": "Web search",
 "一键识别先查本机。必要时发送所选照片至 OpenAI，最多 3 次付费请求，仅缺版时联网。": "Local first. As needed, the selected photos go to OpenAI for up to 3 paid requests. Web search runs only for missing releases.",
 "识别线索与设置": "Hints and options",
 "暂存草稿": "Save draft",
 "自动判断厂牌": "Detect brand",
 "不限系列": "Any series",
 "底盘无车名，只读编号、产地和批次等信息": "No model name on base. Read codes, origin and batch only",
 "车身主图": "Main photo",
 "其他角度": "Other angle",
 "侧面": "Side",
 "底盘": "Base",
 "拍照录入": "Scan car",
 "本机识别": "Local identification",
 "手动填写": "Enter manually",
 "从相册添加": "Add from photos",
 "相册": "Photos",
 "拍摄侧面": "Take side photo",
 "拍摄底盘": "Take base photo",
 "系列线索（可选）": "Series hint (optional)",
 "请拍清包装正反面，保留完整车型名和货号。": "Photograph both sides of the package, including the full model name and item number.",
 "正面 / 背面": "Front / back",
 "资料核实后补入图鉴，收藏需手动保存。": "Verified details update the catalog. Save your collection entry manually."
});

'use strict';
// Browser-independent display logic. Each host supplies its own data and actions.
const ui={};
const MB_PACK='Matchbox 5-Pack',MAJ_PACK='Majorette 5-Pack',isPackKind=k=>k==='五连包'||k===MB_PACK||k===MAJ_PACK||k==='其他厂牌五连包';
const $=(s,root=document)=>root.querySelector(s), $$=(s,root=document)=>Array.from(root.querySelectorAll(s));
const E=x=>String(x??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const icons={
toTop:'M5 4h14M5 14l7-7 7 7M12 7v14',
cloud:'M6 18a5 5 0 0 1-.6-10A7 7 0 0 1 19 10a4 4 0 0 1 0 8Z',
grid:'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z',
rows:'M3 4h4v4H3ZM11 6h10M3 10h4v4H3ZM11 12h10M3 16h4v4H3ZM11 18h10',
camera:'M4 7h3l2-3h6l2 3h3q2 0 2 2v9q0 2-2 2H4q-2 0-2-2V9q0-2 2-2ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
phone:'M7 2h10a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1ZM11 18h2',
gear:'M10 2h4l.6 2.5 2.2 1.2 2.5-.7 2 3.5-1.9 1.9v3.1l1.9 2-2 3.5-2.6-.7-2 1.2L14 22h-4l-.7-2.5-2-1.2-2.6.7-2-3.5 1.9-2v-3L2.7 8.5l2-3.5 2.6.7L9.4 4.5ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0Z',
plus:'M5 12h14M12 5v14',minus:'M5 12h14',close:'M5 5l14 14M5 19 19 5',search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6',
filter:'M3 7h3M10 7h11M3 17h10M17 17h4M10 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
book:'M12 6q-4-3-10-1v14q5-2 10 1 5-3 10-1V5q-6-2-10 1v14',
history:'M3 4v6h6M4 9a9 9 0 1 1 1 9m7-11v5l3 2',
album:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM3 17l5-5 4 4 4-5 5 5M11 8a1.6 1.6 0 1 1-3.2 0A1.6 1.6 0 1 1 11 8Z',
garage:'M2 21V8l10-5 10 5v13M6 21V10h12v11M6 14h12M6 18h12',
car:'M3 11l2-5q.4-1 2-1h10q1.6 0 2 1l2 5M3 11l-1 2v5h20v-5l-1-2ZM3 18v2h3v-2m12 0v2h3v-2M5 14h2m10 0h2M1 9h2m18 0h2',
box:'M3 7l9-5 9 5v10l-9 5-9-5ZM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5v4',
edit:'M15 5l4 4M4 16L17 3q1-1 2 0l2 2q1 1 0 2L8 20l-5 1ZM13 21h8',
save:'M5 3h12l4 4v14H3V3h2Zm2 0v6h10V3M7 21v-8h10v8',
check:'M4 12l5 5L20 6',trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
list:'M6 3h12v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm2 0v18m3-13h4m-4 4h4',
refresh:'M21 4v6h-6M3 20v-6h6M4 9a8 8 0 0 1 15-2l2 3M3 14l2 3a8 8 0 0 0 15-2',
scan:'M8 3H5q-2 0-2 2v3m0 8v3q0 2 2 2h3m8 0h3q2 0 2-2v-3m0-8V5q0-2-2-2h-3M2 12h20M8 8v8m4-8v8m4-8v8'};
const I=k=>k?'<svg aria-hidden="true" class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+icons[k]+'"/></svg>':'';
const B=(a,t='',i='',cls='',extra='')=>'<button type="button" data-a="'+a+'" class="'+cls+'" '+extra+'>'+I(i)+t+'</button>';
const iconBtn=(a,t,i,cls='ghost')=>B(a,'',i,'sqr '+cls,'aria-label="'+t+'" title="'+t+'"');
const link=(url,t)=>/^https?:\/\/\S+$/i.test(url||'')?'<a href="'+E(url)+'" rel="noopener noreferrer" target="_blank">'+t+'</a>':'';
const distinct=a=>[...new Set(a.filter(Boolean))],qty=a=>a.reduce((s,x)=>s+x.qty,0),join=(...s)=>s.filter(Boolean).map(E).join(' · ');
const norm=v=>String(v||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const escField=(key,label,value='',hint='',attr='')=>'<label '+(attr.includes('span2')?'class="span2"':'')+'>'+label+'<input id="'+key+'" value="'+E(value)+'" placeholder="'+E(hint)+'" '+attr.replace('span2','')+'></label>';
let state={items:[]},page='home',query=preferences.get('garage-search'),filters={},draft={},toastTimer,
 layoutMode=(preferences.get('layout')||preferences.get('garage-layout'))==='list'?'list':'grid';
const layoutGroup='<div id="layoutButtons" class="layout-buttons" role="group" aria-label="显示方式"></div>';
const drawer=$('#drawer'),main=$('#main');
const pageRoot=$('#pageScroll'),bottomNav=$('#bottomNav');
const pageScroller=pageRoot&&matchMedia('(display-mode: standalone)').matches?pageRoot:window;
const backToTop=document.createElement('button');
backToTop.id='backToTop';
backToTop.type='button';
backToTop.title='回到顶部';
backToTop.setAttribute('aria-label','回到顶部');
backToTop.innerHTML=I('toTop');
main.after(backToTop);
let updateRail;
// If a fold leaves the sticky row above its current inset, correct only the
// missing distance. Drop the correction when native positioning catches up.
function fitSearchDock(dock,scroller){
 let box=dock.getBoundingClientRect();
 if(!box.height)return null;
 const win=dock.ownerDocument.defaultView,top=parseFloat(win.getComputedStyle(dock).top);
 if(scroller!==win){
  const previous=parseFloat(dock.style.getPropertyValue('--dock-shift'))||0;
  const shift=Math.max(0,top-(box.top-previous));
  if(Math.abs(shift-previous)>=1||(previous&&!shift)){
   if(shift)dock.style.setProperty('--dock-shift',shift+'px');
   else dock.style.removeProperty('--dock-shift');
   box=dock.getBoundingClientRect()
  }
 }
 return Math.abs(box.top-top)<1?box:null
}
function updateScrollControls(){
 const dock=$('.search-dock',main);
 const box=dock&&fitSearchDock(dock,pageScroller),pinned=!!box;
 if(backToTop.hidden===pinned)backToTop.hidden=!pinned;
 updateRail?.(pinned?box.bottom:null)
}
backToTop.onclick=()=>{
 pageScroller.scrollTo(0,0);
 updateScrollControls()
};
function watchPageScroll(content,scroller,update){
 const win=content.ownerDocument.defaultView;
 const observeEdge=scroller!==win&&win.IntersectionObserver;
 let dock,edge,inset;
 function refresh(){
  update();
  if(!observeEdge)return;
  const next=$('.search-dock',content);
  const top=next&&Math.floor(parseFloat(win.getComputedStyle(next).top)||0);
  if(next===dock&&top===inset)return;
  edge?.disconnect();
  dock=next;inset=top;
  if(!dock)return;
  // Clip one pixel at the sticky boundary. Crossing it changes the visible
  // fraction, while scrolling a long list beneath a pinned row does not.
  edge=new win.IntersectionObserver(update,{
   root:scroller,rootMargin:-(top+1)+'px 0px 0px',threshold:[0,.95,1]
  });
  edge.observe(dock)
 }
 if(observeEdge){
  new win.MutationObserver(refresh).observe(content,{childList:true});
  // A broken native sticky constraint needs correction until it recovers.
  scroller.addEventListener('scroll',()=>{
   if(dock?.style.getPropertyValue('--dock-shift'))update()
  },{passive:true})
 }else scroller.addEventListener('scroll',update,{passive:true});
 win.addEventListener('resize',refresh);
 win.addEventListener('pageshow',refresh);
 content.addEventListener('transitionend',e=>{
  if(e.propertyName==='top'&&e.target.matches('.search-dock'))refresh()
 });
 const sizes=new win.ResizeObserver(refresh);
 sizes.observe(content);
 if(scroller!==win){
  sizes.observe(scroller);
  win.visualViewport?.addEventListener('resize',refresh)
 }
 refresh()
}
watchPageScroll(main,pageScroller,updateScrollControls);
const zoomLevels=[50,75,100];
let resultZoom=Number(preferences.get('result-zoom'));
if(!zoomLevels.includes(resultZoom))resultZoom=100;
function zoomControls(area){
 area.dataset.zoom=resultZoom;
 return '<div class="result-zoom" role="group" aria-label="内容缩放">'+
  B('zoom:out','−','','','aria-label="缩小" title="缩小" '+(resultZoom===zoomLevels[0]?'disabled':''))+
  B('zoom:reset',resultZoom+'%','','','aria-label="恢复默认大小" title="恢复默认大小"')+
  B('zoom:in','+','','','aria-label="放大" title="放大" '+(resultZoom===zoomLevels.at(-1)?'disabled':''))+'</div>'
}
function changeZoom(action,anchor){
 const controls=$('.result-zoom'),area=controls?.closest('[data-zoom]');
 if(!area)return;
 const index=zoomLevels.indexOf(resultZoom);
 const next=action==='reset'?100:zoomLevels[index+(action==='in'?1:-1)];
 if(!next||next===resultZoom)return;
 const before=anchor?.getBoundingClientRect().top;
 resultZoom=next;preferences.set('result-zoom',String(next));
 area.dataset.zoom=next;
 $('[data-a="zoom:reset"]',controls).textContent=next+'%';
 $('[data-a="zoom:out"]',controls).disabled=next===zoomLevels[0];
 $('[data-a="zoom:in"]',controls).disabled=next===zoomLevels.at(-1);
 if(anchor)pageScroller.scrollBy(0,anchor.getBoundingClientRect().top-before)
}
// Keep page zoom available outside the results. Each pinch moves one step.
let pinch=null;
function fingerDistance([a,b]){return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)}
function endPinch(){
 if(!pinch)return;
 pinch=null;
 main.removeEventListener('touchmove',movePinch)
}
main.addEventListener('touchstart',e=>{
 endPinch();
 if(e.touches.length!==2||!e.cancelable)return;
 const [a,b]=e.touches,area=a.target.closest('[data-zoom]');
 if(!area||!area.contains(b.target)||!a.target.closest('.grid,.transport-grid,.release-grid'))return;
 e.preventDefault();
 pinch={distance:fingerDistance(e.touches),anchor:a.target.closest('.card,.cat-card,.pack-card')};
 main.addEventListener('touchmove',movePinch,{passive:false})
},{passive:false});
function movePinch(e){
 if(!pinch||e.touches.length!==2)return;
 if(e.cancelable)e.preventDefault();
 const delta=fingerDistance(e.touches)-pinch.distance;
 if(Math.abs(delta)<Math.max(24,pinch.distance*.15))return;
 changeZoom(delta>0?'in':'out',pinch.anchor);
 endPinch()
}
for(const event of ['touchend','touchcancel'])main.addEventListener(event,endPinch,{passive:true});
function toast(msg){if(drawer.open){$('#err').hidden=false;$('#err').textContent=msg;return}
const t=$('#toast');t.textContent=msg;t.className='show';clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.className='',3200)}
function modal(title,body,foot=''){
 drawer.innerHTML='<aside id="insideFinding" aria-live="polite" hidden></aside><div class="dhead"><h2 id="drawerTitle">'+title+'</h2>'+iconBtn('close','关闭','close')+'</div><div id="err" class="notice" role="alert" hidden></div><div class="dbody">'+body+'</div>'+(foot?'<div class="dfoot">'+foot+'</div>':'');
 if(!drawer.open)drawer.showModal();$('.dbody').scrollTop=0;ui.afterModal?.();
}
function clearSearchButton(action,text){
 return B(action,'','close','clear-search','aria-label="清空搜索" title="清空搜索" '+(text?'':'hidden'))
}
const searchId=()=>page==='catalog'?'cmodel':page==='sealed'?'sealedSearch':'query';
function searchDock(book=false){
 const text=query,id=searchId();
 const name=state.offline?'搜索车库、原包和记录':ui.historyRows?'搜索车库、原包、图鉴和记录':'搜索车库和图鉴';
 return '<div class="search-dock"><div class="search">'+I('search')+'<input type="search" autocomplete="off" enterkeyhint="search" id="'+id+'" value="'+E(text)+'" aria-label="'+name+'" placeholder="'+name+'">'+
  clearSearchButton('clearSearch:'+(book?'catalog':'garage'),text)+'</div>'+
  B(book?'lookupCatalog':'submitSearch','查找','','primary search-submit')+filterButton()+
  layoutGroup+(page==='history'?'':ui.dockAction||'')+'</div>'
}
function layoutButtons(){
 const mode=layoutMode;
 $('#layoutButtons').innerHTML=[['grid','卡片','grid'],['list','列表','rows']].map(([id,title,icon])=>
  B('layout:'+id,'<span>'+title+'</span>',icon,id===mode?'active':'','aria-label="'+title+'" title="'+title+'" aria-pressed="'+(id===mode)+'"')).join('')
}
let searchTimer;
function setSearch(book,text){
 if(query!==text)catalogView.page=0;
 query=catalogView.q=text;
 preferences.set('garage-search',text);
 const button=$('.clear-search');if(button)button.hidden=!text
}
function firstResults(book){
 const results=$(book?'#catResults':page==='sealed'?'#sealedList':'#collection'),dock=$('.search-dock');
 if(!results?.getBoundingClientRect||!dock?.getBoundingClientRect)return;
 const box=results.getBoundingClientRect();
 if(box.top<dock.getBoundingClientRect().bottom-1||book&&box.top>window.innerHeight*.65)results.scrollIntoView({block:'start'})
}
function bindSearch(book){
 queueMicrotask(updateScrollControls);
 const field=$('#'+searchId());
 const submit=()=>run(book?'lookupCatalog':'submitSearch').catch(err);
 const update=e=>{
  // Interim IME events must not cancel the last committed search.
  if(e.isComposing||!field.isConnected)return;
  setSearch(book,field.value);
  if(!book){draw();firstResults(false)}
  else{
   clearTimeout(searchTimer);catalogToken++;
   $('#otherResults').innerHTML='';
   if(!query.trim())lookupCatalog().catch(err);
   else searchTimer=setTimeout(()=>lookupCatalog().catch(err),250)
  }
 };
 field.addEventListener('input',update);
 field.addEventListener('compositionend',update);
 field.onchange=()=>{if(field.isConnected&&field.value!==query)submit()};
 field.addEventListener('search',()=>{if(field.isConnected&&(field.value||query))submit()});
 field.onkeydown=e=>{
  if(e.isComposing||e.keyCode===229)return;
  if(e.key==='Enter'){e.preventDefault();submit()}
  if(e.key==='Escape'&&field.value){e.preventDefault();run(book?'clearSearch:catalog':'clearSearch:garage').catch(err)}
 };
}
const collectionTabs={home:'all',sealed:'all'};
function collectionSections(){
 return '<div class="filterbar"><div class="tabs" id="tabs"></div></div><section id="'+(page==='sealed'?'sealedList':'collection')+'"></section>'
}
function collectionHero(items){
 const sealed=page==='sealed';
 // Both snapshots and local records arrive newest first, independent of display order.
 let feat,src;
 for(const item of items){
  if(!item.qty)continue;
  src=photo(item)||(sealed&&photo(item,'side'));
  if(src){feat=item;break}
 }
 if(!feat&&!sealed&&!items.length&&!state.archived?.length&&state.sample){
  feat=state.sample;src=photo(feat)
 }
 if(!feat)return '';
 return '<section class="hero '+(sealed?'package-hero ':'')+(feat.illustration?'':'real')+'"><img class="heroimg" src="'+src+'" alt="'+E(feat.model)+(feat.illustration?' 示意图':'')+'"><div class="copy"><div class="mark">'+(feat.id?'最近更新':'示例档案')+'</div><h2>'+(!feat.id&&feat.model===state.sample?.model?'BMW Z4 M <br>Motorsport':E(feat.model))+'</h2><div class="sub features">'+[brandedSeries(feat)||feat.maker,feat.year,feat.number].filter(Boolean).map(s=>'<span>'+E(s)+'</span>').join('')+'</div>'+B((feat.sealed?'sealedDetail:':'detail:')+(feat.id||0),'查看档案','list')+'</div>'+(feat.illustration?'<span class="caption">AI 示意图</span>':'')+'</section>';
}
function render(){
 document.body.classList.toggle('collection-offline',!!state.offline);
 clearTimeout(searchTimer);catalogToken++;
 railCleanup();
 const nav=state.offline?ui.nav.filter(([key])=>key!=='catalog'):ui.nav||[['home','我的车库','garage'],['catalog','发行图鉴','book']];
 $('#nav').innerHTML=nav.map(([k,t])=>B(k,t,'',page===k?'active':'')).join('');
 renderTools();
 const buttons=nav.map(([k,t,i,short],j)=>(j===2?(ui.mobileAction||''):'')+B(k,short||(k==='sealed'?'原包':t.slice(-2)),i,'ghost '+(page===k?'active':''))).join('');
 if(bottomNav)bottomNav.innerHTML=buttons;
 const mnav=otherResults+(bottomNav?'':'<div class="mnav">'+buttons+'</div>');
 const tools=ui.tools||'';
 if(page==='catalog'){
  catalogScreen(tools,mnav);return
 }
 if(ui.section?.(tools,mnav))return;
 const items=state.items;
 let stats='<div class="stats">'+[[qty(items),'辆藏车'],[distinct(items.map(x=>x.modelKey)).length,'款车型'],[items.length,'个版本']].map(([n,t])=>'<span><b>'+n+'</b>'+t+'</span>').join('')+(ui.syncTime?.()||'')+'</div>';
  main.innerHTML='<div class="heading"><div><h1>'+(page==='sealed'?'原包收藏':'我的车库')+'</h1>'+stats+'</div>'+tools+'</div>'+(ui.banner?.()||'')+collectionHero(items)+searchDock()+collectionSections()+mnav;
 bindSearch(false);draw()
}
function empty(i,title,sub,actions=''){return '<div class="empty">'+I(i)+'<h3>'+title+'</h3><p>'+sub+'</p>'+actions+'</div>'}
const rackQuery=s=>s.replace(/\b(?:without|no)\s+(?:roof\s+)?rack\b|(?:没有|不带|不含|没|无)(?:车顶)?行李架/gi,'无行李架').replace(/\bwith\s+(?:roof\s+)?rack\b|(?:带有|带|有)(?:车顶)?行李架/gi,'有行李架');
const variantText=x=>x.rackPending?[x.variant,'行李架待确认'].filter(Boolean).join(' · '):x.variant;
function archiveSection(rows,expand){
 if(!rows.length)return '';
 const open=expand||$('.garage-archive')?.open;
 return '<details class="garage-archive"'+(open?' open':'')+'><summary>已清零 · 保留照片（'+rows.length+'）</summary><div class="grid">'+rows.map(card).join('')+'</div></details>'
}
function card(x){
 let p=photo(x,'thumb')||photo(x)||(x.sealed&&photo(x,'side'));
 const variant=variantText(x),meta=join(x.series?'':x.maker,x.year,x.color||x.theme);
 const release=join(variant,brandedSeries(x),x.number);
 const row=layoutMode==='list';
 const line1=row?join(x.year,x.color,variant):meta;
 const line2=row?join(brandedSeries(x)||x.maker,x.series?'':lineLabel(x.productLine),x.number,extraScale(x),x.wheels):release;
 return B((x.sealed?'sealedDetail:':'detail:')+x.id,'<div class="visual">'+(p?'<img loading="lazy" decoding="async" alt="" src="'+p+'">':I('car'))+'<b>× '+x.qty+'</b></div>'+
  '<div class="info"><h3 translate="no">'+E(x.model)+'</h3>'+releaseCodes(x)+'<small>'+line1+'</small><small>'+line2+'</small></div>',
  '','card'+(ui.highlight?.(x.id)?' found-car':''))
}
const orderingLabels={updated:'更新时间',created:'入库时间',model:'车型名称',year:'发行年份',carYear:'原车年款',qty:'收藏数量',productLine:'产品线',kind:'产品线',series:'系列名称',number:'系列编号',mainline:'主线编号',sku:'货号',maker:'车模厂牌',theme:'涂装家族',color:'车身颜色',wheels:'轮毂',display:'年份与套装货号',transport:'运输套装编号',relevance:'匹配优先'};
const homeFields=['updated','created','model','year','carYear','qty','productLine','series','number','mainline','sku','maker','theme','color'];
const bookFields=['relevance','model','year','carYear','series','kind','mainline','number','sku','color','wheels'];
const collator=new Intl.Collator('zh-CN',{numeric:true,sensitivity:'base'});
const homeOrder={field:'updated',dir:'desc'},bookOrder={field:'relevance',dir:'asc'};
const collectionOrder=()=>page==='sealed'&&ui.sealedOrder?ui.sealedOrder:homeOrder;
let transportDir='asc';
const transportOnly=filters=>filters.productLine==='Team Transport'||/^(?:Car Culture: )?Team Transport$/i.test(filters.series||'');
function effectiveOrder(book=false){
 if(!book&&page==='sealed'&&ui.sealedOrder)return ui.sealedOrder;
 if(book&&catalogView.kind==='Team Transport')return {field:'transport',dir:transportDir};
 if(book&&catalogView.kind===DISPLAY&&!['year','series','sku'].includes(bookOrder.field))return {field:'year',dir:bookOrder.dir};
 if(book&&isPackKind(catalogView.kind)&&!['relevance','year','series','sku'].includes(bookOrder.field))return {field:'series',dir:bookOrder.dir};
 return book?bookOrder:homeOrder
}
function orderControls(book=false){
 const {field,dir}=effectiveOrder(book),scope=book?'book':'home';
 const choices=field==='display'?['display']:field==='transport'?['transport']:!book?homeFields:catalogView.kind===DISPLAY?['year','series','sku']:isPackKind(catalogView.kind)?['relevance','year','series','sku']:bookFields;
 const sel='<select aria-label="排序字段" id="'+scope+'Order" '+(choices.length===1?'disabled':'')+'>'+choices.map(v=>'<option value="'+v+'" '+(v===field?'selected':'')+'>'+orderingLabels[v]+'</option>').join('')+'</select>';
 const direction=field==='relevance'?'':B('flip:'+scope,dir==='desc'?'↓ 降序':'↑ 升序','','flip','aria-label="切换升序和降序"');
 return '<div class="ordering"><span>排序</span>'+sel+direction+'</div>'
}
function normalizeValue(s,field){
 let v=String(s??'').normalize('NFKC').trim();
 if(/^(?:未分类|未知|未填写|未记录|其他发行|unknown|n\/a|—|-|\/)$/i.test(v))return '';
 if(field==='model')v=v.replace(/^(?:['‘’]?\d\d|(?:19|20)\d\d)\s+(?=\D)/,'').replace(/^['"‘’]+/,'');
 if(['mainline','number'].includes(field))v=v.split('/')[0].replace(/^#/,'');
 return v
}
function compareOrder(a,b,order){
 const f=order.field,x=normalizeValue(displayValue(a,f),f),y=normalizeValue(displayValue(b,f),f);
 if(!x||!y)return Number(!x)-Number(!y);
 const diff=['created','updated'].includes(f)?(typeof a[f]==='number'?a[f]-b[f]:Date.parse(x)-Date.parse(y)):collator.compare(x,y);
 return (order.dir==='desc'?-1:1)*diff||collator.compare(a.model||'',b.model||'')||Number(a.id||0)-Number(b.id||0)
}
function bucket(x,field,sameDay){
 const v=normalizeValue(displayValue(x,field),field);
 if(!v)return '末';
 if(field==='updated'||field==='created')return typeof x[field]==='number'?String(x[field]):sameDay?v.slice(11,16):v.slice(5,10);
 if(['year','carYear','mainline','number','qty','transportNo'].includes(field))return v;
 if(/^\d/.test(v))return '0–9';
 return Array.from(v)[0].toUpperCase()
}
function transportBundles(list,dir){
 const groups=new Map();
 for(const x of list){
  const raw=String(x.number||'').replace(/^#/,'');
  const n=/^\d{1,4}$/.test(raw)&&+raw?+raw:(x.transportNo||null);
  const group=n?'num'+n:'un'+(x.transportSet||x.sku||x.id);
  if(!groups.has(group))groups.set(group,{n,group,items:[]});
  groups.get(group).items.push(x)
 }
 const arr=[...groups.values()];
 for(const g of arr)g.items.sort((a,b)=>(a.transportRole??3)-(b.transportRole??3)||collator.compare(a.model,b.model));
 return arr.sort((a,b)=>a.n&&b.n?(dir==='asc'?a.n-b.n:b.n-a.n):Number(!a.n)-Number(!b.n)||collator.compare(a.group,b.group))
}
function lineup(group,book=false){
 const {n,items}=group,d=items[0];
 const title=book?E(withMaker(d.maker,'Team Transport'))+' ':'';
 return '<section class="transport-set"><div class="between"><h3>'+title+'<em>'+(n?'#'+n:'未编号')+'</em></h3><small>'+join(d.year,d.transportSet||d.sku)+'</small></div><div class="transport-grid">'+items.map(x=>{
  const label=['运输车','拖车','被运输车辆'][x.transportRole]||'套装成员';
  return '<div class="member"><small>'+label+'</small>'+(book?catCard(x,catalogMatches.indexOf(x)):card(x))+'</div>'
 }).join('')+'</div></section>'
}
function garageSets(candidates,hits){
 const selected=new Set(hits.map(x=>x.setGroup).filter(Boolean)),groups=new Map();
 for(const x of candidates){
  if(!selected.has(x.setGroup))continue;
  if(!groups.has(x.setGroup))groups.set(x.setGroup,[]);
  groups.get(x.setGroup).push(x)
 }
 return Array.from(groups.values(),items=>({items:items.sort((a,b)=>a.setPosition-b.setPosition)}))
}
function garageSetLine(group){
 const {items,lead}=group;
 const d=items[0];
 if(d.productLine==='Team Transport')return lineup(group);
 if(d.productLine===DISPLAY)return displayLine(group);
 return '<section class="transport-set display-set"><div class="between"><div><small>'+join(lineLabel(d.productLine),d.year,d.setCode)+'</small>'+
  '<h3>'+E(brandedSeries(d)||d.maker)+'</h3></div><span class="tag">'+lead.qty+' 辆</span></div>'+
  '<div class="transport-grid">'+items.map(x=>'<div class="member"><small>套装成员</small>'+card(x)+'</div>').join('')+'</div></section>'
}
function garageSetCategory(d){
 if(['Team Transport',DISPLAY,'Mattel Brick Shop'].includes(d.productLine))return d.productLine;
 const stated=String(d.series||'').match(/(?:^|[^0-9])(\d+)\s*[-‐‑– ]?\s*(?:packs?\b|car collector set)/i);
 const size=isPackKind(d.productLine)?5:stated?Number(stated[1]):d.setSize;
 return size?size+'-pack':lineLabel(d.productLine)
}
// Sort whole sets within each series without changing the order of their members.
function garageSetSeries(bundles,order){
 const groups=new Map();
 for(const bundle of bundles){
  const {items}=bundle,d=items[0],series=garageSetCategory(d);
  const key=norm(d.maker)+'|'+norm(series);
  if(!groups.has(key))groups.set(key,{series,sets:[]});
  const first=items.reduce((a,b)=>compareOrder(a,b,order)<=0?a:b);
  groups.get(key).sets.push({...bundle,lead:{...first,qty:qty(items)}})
 }
 return Array.from(groups.values(),({series,sets})=>{
  sets.sort((a,b)=>compareOrder(a.lead,b.lead,order));
  const lead={...sets[0].lead,series,qty:qty(sets.map(s=>s.lead))};
  return {sets,lead}
 })
}
let displayDir='asc';
function displayBundles(list,dir){
 const groups=new Map();
 for(const d of list){
  const y=d.displayYear||d.year, k=(y||'')+'|'+(d.sku||d.refId||d.id);
  if(!groups.has(k))groups.set(k,{year:y,sku:d.sku,items:[]});
  groups.get(k).items.push(d)
 }
 const out=Array.from(groups.values());
 for(const g of out)g.items.sort((a,b)=>(a.displayRole??3)-(b.displayRole??3)||(a.releaseRef??a.refId??a.id)-(b.releaseRef??b.refId??b.id));
 if(dir)out.sort((a,b)=>Number(!a.year)-Number(!b.year)||Number(!a.sku)-Number(!b.sku)||
          (dir==='desc'?-1:1)*(collator.compare(a.year,b.year)||collator.compare(a.sku,b.sku)));
 return out
}
function displayLine(group,book=false){
 const d=group.items[0],s=book?null:shelfOf(d);
 const count=book?group.items.filter(m=>state.items.some(i=>i.releaseRef===m.refId)).length:0;
 const score=book?count+'/'+group.items.length:s?shelfFraction(s):'';
 return '<section class="transport-set display-set"><div class="between"><div><small>'+join(book?DISPLAY:'',group.year,group.sku)+'</small>'+
   '<h3>'+E(brandedSeries({...d,series:d.displayTitle||d.series}))+'</h3></div>'+(score?'<span class="tag">已收 '+score+'</span>':'')+'</div>'+
   '<div class="transport-grid">'+group.items.map(x=>'<div class="member"><small>'+(['运输车','拖车','套装车辆'][x.displayRole]||'套装成员')+'</small>'+
    (book?catCard(x,catalogMatches.indexOf(x)):card(x))+'</div>').join('')+'</div></section>'
}

let railCleanup=()=>{};
function jumpTarget(el){
 if(!el)return;
 el.scrollIntoView({behavior:'instant',block:'start'});
 el.classList?.remove('jumped');void el.offsetWidth;el.classList?.add('jumped')
}
function collectionRail(area,entries){
 const archive=$('.garage-archive',area);
 if(archive){
  if(!entries.length)entries.push({label:'顶部',target:area});
  entries.push({label:'清零',target:archive})
 }
 attachRail(area,entries,item=>{
  if(archive&&item.target===archive)archive.open=true;
  jumpTarget(item.target||$('#'+item.id))
 },true)
}
function attachRail(area,entries,go,live=false){
 railCleanup();
 if(entries.length<2||!area?.getBoundingClientRect||!document.body)return;
 const rail=document.createElement('div'),bubble=document.createElement('output');
 rail.className='jumprail';bubble.className='jumptip';bubble.hidden=true;
 rail.setAttribute('role','slider');rail.tabIndex=0;rail.setAttribute('aria-label','快速定位');rail.setAttribute('aria-orientation','vertical');
 document.body.append(rail,bubble);area.classList.add('indexed');
 let active=-1,drag=false,timer,shown=[];
 function size(){
  const limit=Math.max(6,Math.floor((window.innerHeight-210)/21));
  const n=Math.min(entries.length,limit);
  shown=Array.from({length:n},(_,i)=>entries[Math.round(i*(entries.length-1)/(n-1))]);
  rail.setAttribute('aria-valuemin','1');rail.setAttribute('aria-valuemax',String(n));rail.setAttribute('aria-valuenow','1');
  rail.innerHTML=shown.map(x=>'<span>'+E(x.label==='末'?'未':x.label)+'</span>').join('');
  rail.classList.toggle('wide-index',shown.some(x=>x.label.length>2));
  active=-1;updateScrollControls()
 }
 updateRail=bottom=>{
  const hidden=bottom===null;
  if(rail.hidden!==hidden)rail.hidden=hidden;
  if(hidden){bubble.hidden=true;drag=false;return}
  const top=Math.ceil(bottom+8)+'px';
  if(rail.style.getPropertyValue('--rail-top')!==top)rail.style.setProperty('--rail-top',top)
 }
 function show(i,jump){
  i=Math.min(shown.length-1,Math.max(0,i));const item=shown[i];
  active=i;const t=item.label==='末'?'未分类':item.label;
  Array.from(rail.children).forEach((n,p)=>n.classList.toggle('active',p===i));
  rail.setAttribute('aria-valuenow',String(i+1));rail.setAttribute('aria-valuetext',t);
  bubble.textContent=t;bubble.hidden=false;clearTimeout(timer);timer=setTimeout(()=>bubble.hidden=true,750);
  if(jump)Promise.resolve(go(item)).catch(err)
 }
 function pick(e){
  const rect=rail.getBoundingClientRect();
  return Math.max(0,Math.min(shown.length-1,Math.floor((e.clientY-rect.top)*shown.length/rect.height)))
 }
 rail.onpointerdown=e=>{e.preventDefault();drag=true;rail.setPointerCapture?.(e.pointerId);show(pick(e),live)};
 rail.onpointermove=e=>{if(drag&&pick(e)!==active)show(pick(e),live)};
 rail.onpointerup=e=>{if(drag){drag=false;show(pick(e),true)}};
 rail.onpointercancel=()=>{drag=false};
 rail.onkeydown=e=>{
  const i={ArrowDown:active+1,ArrowUp:active-1,Home:0,End:shown.length-1}[e.key];
  if(i!==undefined){e.preventDefault();show(i,true)}
 };
 size();window.addEventListener('resize',size);
 railCleanup=()=>{clearTimeout(timer);window.removeEventListener('resize',size);updateRail=null;rail.remove();bubble.remove();area.classList.remove('indexed');railCleanup=()=>{}}
}
const castingQuery=s=>rackQuery(s).replace(/\bBatur\s+Coup[eé](?=\s|$)/gi,'Batur');
const collectionKey=s=>norm(s).replaceAll('advanture','adventure').replaceAll('grey','gray');
function legoSearchTerms(d){
 if(d.maker!=='LEGO')return '';
 const line=d.kind||d.productLine;
 const label={'Speed Champions':'超级赛车 8wide 8stud',Technic:'机械组',Icons:'经典系列 标志系列'}[line]||'';
 return ['乐高',label,d.sku==='42156'?'标致 勒芒':'',d.theme?.includes('Furious')?'速度与激情':''].join(' ')
}
function collectionTerm(d,q,text){
 if(/^1[:/]\d{1,3}$/.test(q))return (d.scale||'').replace('/',':')===q.replace('/',':');
 if(d.maker==='LEGO'){
  if(/^(icons|technic|speedchampions)$/i.test(q))return norm(d.productLine)===norm(q);
  if(/^f1$/i.test(q))return /\b(?:F1|Formula 1)\b/i.test([d.theme,d.model,d.series].join(' '))
 }
 return text.includes(collectionKey(q))
}
// Raw names and product-line values remain intact for editing, catalogue IDs and exports.
function seriesLabel(d){
 let s=(d.series||'').trim().replace(/\s+/g,' '),maker=d.maker||'';
 while(maker&&s.toLowerCase().startsWith(maker.toLowerCase())){
  const rest=s.slice(maker.length);
  if(!/^[\s:·–—-]/.test(rest))break;
  const short=rest.replace(/^[\s:·–—-]+/,'');if(!short)break;s=short
 }
 s=s.replace(/\bmulti[\s‐‑–-]*packs?\b/gi,m=>/s$/i.test(m)?'Multipacks':'Multipack');
 const key=norm(s);
 if(maker==='Matchbox'&&key==='mbxoffroad')return 'MBX Offroad';
 if(maker!=='Hot Wheels')return s;
 if(['multipackexclusive','multipackexclusives','multipackexlcusive','exclusivedecorationvehicles'].includes(key))return 'Multipack Exclusives';
 return ({tracksets:'Track Sets',themed2packs:'Themed 2-Packs',hwmtbacktobasics:'HWMT Back to Basics',bilstein:'Bilstein',sandiegocomicconexclusive:'San Diego Comic-Con Exclusive',
  scoobydoo:'Scooby-Doo',ultimatechaos12pack:'Ultimate Chaos 12-Pack',batmanclassictvseries:'Batman Classic TV Series',racerversejurassicworld4pack:'RacerVerse Jurassic World 4-Pack',disneycharactercarsseries5:'Disney Character Cars Series 5'})[key]||s.replace(/^Monster Trucks:\s*/i,'Monster Trucks ').replace(/Glow in the Dark/gi,'Glow in the Dark')
}
// Keep the maker prefix out of editable fields, IDs and saved series names.
function withMaker(maker,name){
 maker=(maker||'').trim();
 if(!name||!maker||name.toLowerCase()===maker.toLowerCase())return name;
 return maker+' - '+name
}
const displaySeriesName=d=>seriesLabel(d).replace(/(\b1:\d+)\s+\1$/,'$1');
const brandedSeries=d=>withMaker(d.maker,displaySeriesName(d));
const extraScale=d=>displaySeriesName(d).split(' ').includes(d.scale)?'':d.scale;
const seriesText=d=>withMaker(d.maker,distinct([displaySeriesName(d),d.seriesAlias&&displaySeriesName({...d,series:d.seriesAlias})]).join(' / '));
const displayValue=(d,f)=>f==='series'?brandedSeries(d):f==='productLine'||f==='kind'?lineLabel(d[f]):d[f];
function garageMatcher(terms){
 return x=>{
  if(!terms.length)return true;
  const fields=Object.entries(x).filter(([k,v])=>typeof v==='string'&&!['thumb','source','cross','wiki'].includes(k)).map(([,v])=>v);
  if(x.productLine==='Matchbox Basic'&&['2025','2026'].includes(x.year)&&/^\d+$/.test(x.number))fields.push('MB'+x.number+'/125');
  const text=collectionKey(seriesLabel(x)+' '+fields.join(' ')+legoSearchTerms(x)+(ui.extraSearch?.(x)||''));
  return terms.every(q=>/^#\d+$/.test(q)&&x.productLine==='Team Transport'?Number(q.slice(1))===x.transportNo:collectionTerm(x,q,text))
 };
}
const otherResults='<div id="otherResults" aria-live="polite"></div>';
function historyHits(){
 const terms=locale.search(query).trim().split(/\s+/).filter(Boolean).map(collectionKey);
 return state.events.filter(e=>{
  const text=collectionKey([e.title,e.action,e.stamp,e.delta].join(' '));
  return terms.every(t=>text.includes(t))
 })
}
function drawOthers(immediate=false){
 const root=$('#otherResults'),q=query.trim(),seq=catalogToken;
 root.classList.toggle('compact-list',layoutMode==='list');
 clearTimeout(searchTimer);root.innerHTML='';
 if(!q)return;
 const limit=6;
 const group=(key,title,count,body)=>count?'<section class="other-group"><div class="between"><h3>'+title+' · '+count+'</h3>'+B('allHits:'+key,'查看全部','','text')+'</div>'+body+'</section>':'';
 if(page!=='home'){
  const cars=[...state.items,...(state.archived||[])].filter(garageMatcher(castingQuery(locale.search(query)).trim().split(/\s+/).filter(Boolean))).sort((a,b)=>compareOrder(a,b,homeOrder));
  root.innerHTML=group('home','我的车库',cars.length,'<div class="grid">'+cars.slice(0,limit).map(card).join('')+'</div>')
 }
 if(page!=='sealed'&&ui.sealedHits&&Array.isArray(state.sealed)){
  const rows=ui.sealedHits();
  root.insertAdjacentHTML('beforeend',group('sealed','原包收藏',rows.length,'<div class="grid">'+rows.slice(0,limit).map(card).join('')+'</div>'))
 }
 if(page!=='catalog'&&!state.offline){
  const slot=document.createElement('div');root.append(slot);
  const fetchPreview=async()=>{
   try{
    const out=await ui.lookup({query:locale.search(q),kind:'',year:'',maker:'',page:0,sort:'relevance',direction:'asc'},false);
    if(seq!==catalogToken||!slot.isConnected)return;
    catalogMatches=out.candidates.slice(0,limit);
    slot.innerHTML=group('catalog','发行图鉴',out.count??catalogMatches.length,'<div class="release-grid">'+catalogMatches.map(catCard).join('')+'</div>')
   }catch(e){if(seq===catalogToken&&slot.isConnected)slot.innerHTML='<p class="meta">发行图鉴查询失败</p>'}
  };
  if(immediate)fetchPreview();else searchTimer=setTimeout(fetchPreview,250)
 }
 if(ui.historyRows&&page!=='history'){
  const events=historyHits();
  root.insertAdjacentHTML('beforeend',group('history','入库记录',events.length,ui.historyRows(events.slice(0,limit))))
 }
}
function draw(immediate=false){
 railCleanup();catalogToken++;drawOthers(immediate);layoutButtons();
 if(page==='history'){
  const {date,action,change}=historyFilters,{field,dir}=historyOrder;
  const events=historyHits().filter(e=>(!date||e.stamp.startsWith(date))&&(!action||e.action===action)&&(!change||String(Math.sign(e.delta))===change));
  events.sort((a,b)=>(dir==='asc'?1:-1)*(field==='delta'?a.delta-b.delta:collator.compare(a[field],b[field])));
  $('#collection').innerHTML=events.length?ui.historyRows(events):query.trim()||hasFilters()?'<p class="meta">没有匹配的入库记录</p>':empty('history','暂无记录','确认入库后，这里会显示数量变动。');return
 }

 const sealed=page==='sealed',tab=collectionTabs[page],filters=currentFilters();
 const warehouse=sealed&&state.sealed;
 const stock=warehouse?warehouse.filter(x=>x.qty):state.items;
 const archived=warehouse?warehouse.filter(x=>!x.qty):state.archived||[];
 const hero=$('.hero');if(hero)hero.hidden=!!query.trim()||Object.values(filters).some(Boolean);
 $('#tabs').innerHTML=Object.entries({all:'全部收藏',maker:'按品牌',modelKey:'按车型',themeKey:'按涂装',series:'按系列'}).map(([k,t])=>B('tab:'+k,t,'',k===tab?'active':'')).join('');
 const terms=castingQuery(locale.search(query)).trim().split(/\s+/).filter(Boolean);
 const matchesFilters=x=>matchesCar(x,filters);
 const candidates=stock.filter(matchesFilters);
 const hit=warehouse?ui.sealedMatcher():garageMatcher(terms);
 let list=candidates.filter(hit);
 const dest=$(sealed?'#sealedList':'#collection'),bySeries=tab==='series',justTT=bySeries&&transportOnly(filters);
 const order=collectionOrder();
 const groupField={maker:'maker',modelKey:'model',themeKey:'theme',series:'series'}[tab];
 const filterText=join(filters.productLine==='__empty'?'未分类':lineLabel(filters.productLine),filters.series,filters.maker,filters.year,filters.color,filters.scale);
 const ttKey=x=>x.transportNo||x.transportSet||x.sku||x.id;
 const ttIds=new Set(list.filter(x=>x.productLine==='Team Transport').map(ttKey));
 const pairs=bySeries?transportBundles(candidates.filter(x=>x.productLine==='Team Transport'&&ttIds.has(ttKey(x))),transportDir):[];
 const displayId=x=>x.shelfId||x.sku||x.id;
 const selectedSets=new Set(list.filter(x=>x.productLine===DISPLAY).map(displayId));
 const boxes=bySeries?displayBundles(candidates.filter(x=>x.productLine===DISPLAY&&selectedSets.has(displayId(x))),displayDir):[];
 const setGroups=bySeries?garageSetSeries([...garageSets(candidates,list),...boxes,...pairs],order):[];
 if(bySeries)list=list.filter(x=>!x.setGroup&&x.productLine!=='Team Transport'&&x.productLine!==DISPLAY);
 const count=qty(list)+qty(setGroups.map(g=>g.lead));
 const caption='<div class="sortbar"><small>'+(filterText?filterText+' · ':'')+(justTT?pairs.length+' 组 · ':bySeries&&filters.productLine===DISPLAY?boxes.length+' 套 · ':'')+count+' 辆</small>'+zoomControls(dest)+'<div class="view-options">'+orderControls()+'</div></div>';
 dest.className=layoutMode==='list'?'compact-list':'';
 const archive=archiveSection(archived.filter(matchesFilters).filter(hit).sort((a,b)=>compareOrder(a,b,order)),!count||!!terms.length||sealed&&hasFilters());
 if(!count){
  const placeholder=warehouse?empty('sealed',query||hasFilters()?'没有匹配的在库原包':'暂无在库原包',hasFilters()?'试试其他关键词或筛选条件。':state.offline?'上次同步时没有在库原包。':'拍下未拆包装的正反两面，核对车型后保存。'):
   stock.length?empty('search','没有符合条件的车模','试试其他关键词或筛选条件。',B('clear','清除筛选','refresh','text')):empty('box','还没有藏车',state.offline?'上次同步时没有在库藏车。':ui.emptyHint||'这份快照还没有收藏。',state.offline?'':ui.emptyAction||'');
  dest.innerHTML=caption+placeholder+archive;
  collectionRail(dest,[]);return
 }
 list.sort((a,b)=>compareOrder(a,b,order));
 const groups=new Map();
 for(const x of list){
  const key=tab==='all'?String(x.id):!normalizeValue(x[groupField],groupField)?'':tab==='series'?norm(x.maker)+'|'+norm(seriesLabel(x)):x[tab]||norm(x[groupField]);
  if(!groups.has(key))groups.set(key,[]);groups.get(key).push(x)
 }
 const parts=Array.from(groups.values(),items=>({items,lead:{...items[0],qty:qty(items)}}));
 parts.push(...setGroups);
 for(const p of parts){
  p.unknown=tab!=='all'&&!normalizeValue(p.lead[groupField],groupField);
  p.missing=p.unknown||!normalizeValue(p.lead[order.field],order.field)
 }
 parts.sort((a,b)=>Number(a.unknown)-Number(b.unknown)||Number(a.missing)-Number(b.missing)||compareOrder(a.lead,b.lead,order));
 const html=parts.map(p=>{
  const id='carrow'+p.lead.id;
  if(tab==='all')return '<div class="cardSlot" id="'+id+'">'+card(p.lead)+'</div>';
  const title=p.unknown?'未分类':displayValue(p.lead,groupField);
  const summary=p.sets?p.sets.length+' 套':p.items.length+' 版本';
  const content=p.sets?p.sets.map(garageSetLine).join(''):'<div class="grid">'+p.items.map(card).join('')+'</div>';
  return '<section class="group" id="'+id+'"><div class="between"><h3>'+E(title)+'</h3><span class="tag">'+summary+' · '+p.lead.qty+' 辆</span></div>'+content+'</section>'
 }).join('');
 const body=tab==='all'?'<div class="grid group">'+html+'</div>':html;
 dest.innerHTML=caption+body+archive;
 // With a single set category in view, keep quick navigation between its sets.
 const rows=parts.length===1&&parts[0].sets||parts;
 const targets=rows!==parts?$$('.transport-set',dest):null;
 const sameDay=distinct(rows.map(p=>String(p.lead[order.field]||'').slice(0,10))).length===1;
 const anchor=i=>targets&&i>0?{target:targets[i]}:{id:'carrow'+rows[i].lead.id};
 const anchors=new Map();
 rows.forEach((p,i)=>{
  const mark=p.missing?'末':bucket(p.lead,order.field,sameDay);
  if(!anchors.has(mark))anchors.set(mark,{label:mark,...anchor(i)})
 });
 let links=[...anchors.values()];
 if(links.length<2&&rows.length>8){
  links=[];
  for(let i=0;i<rows.length;i+=5)links.push({label:String(i+1),...anchor(i)})
 }
 collectionRail(dest,links)
}

const lineLabel=k=>k===MAJ_PACK?'Majorette 五连包':k===MB_PACK?'五连包 · 5-Pack':k==='主线'?'主线 · Mainline / Baseline':(k||'').replace(/^(?:Hot Wheels|Matchbox|Maisto|Tomica|Bburago|MINI GT)\s+(?=\S)/i,'');
function catalogLine(k,selected=''){
 const owners=Object.keys(state.catalog?.makers||{}).filter(m=>state.catalog.makers[m].kinds?.includes(k));
 const maker=owners.includes(selected)?selected:owners.length===1?owners[0]:'';
 return withMaker(maker,lineLabel(k))
}
function productLines(){
 return distinct(['主线','Car Culture','Team Transport',DISPLAY,'Premium Fast & Furious','Fast & Furious','Mystery Models','五连包',...(state.catalog?.kinds||[]),...state.items.map(x=>x.productLine)])
}
let sealedFilters={},historyFilters={},bookFilters={};
const historyOrder={field:'stamp',dir:'desc'},catalogFacets=['series','color','scale'];
const historyLabels={stamp:'入库时间',title:'车型名称',action:'操作类型',delta:'数量变化'};
function currentFilters(){
 if(page==='catalog')return {...bookFilters,maker:catalogView.maker,kind:catalogView.kind,year:catalogView.year};
 return page==='history'?historyFilters:page==='sealed'?sealedFilters:filters
}
const hasFilters=()=>Object.values(currentFilters()).some(Boolean);
const filterButton=()=>iconBtn('filter','筛选与排序','filter',hasFilters()?'active':'');
const colorAliases={White:['bianco','bianca','blanc','blanche','weiss','weiß'],Black:['nero','nera','noir','noire','schwarz'],Red:['rosso','rossa','rouge','rot'],Yellow:['giallo','gialla','jaune','gelb'],Green:['verde','vert','verte','grün'],Blue:['blu','bleu','bleue','blau'],Gray:['grigio','grigia','gris','grise','grau'],Silver:['argento','argent','silber'],Gold:['oro'],Orange:['arancione'],Brown:['marrone'],Purple:['viola']};
const colorMatches=(value,selected)=>value===selected||(colorAliases[selected]||[]).some(word=>new RegExp('(?:^|[^\\p{L}\\p{N}_])'+word+'(?=$|[^\\p{L}\\p{N}_])','iu').test(value||''));
const colorOptions=values=>{const list=distinct(values);return distinct([...list,...Object.keys(colorAliases).filter(name=>list.some(v=>colorMatches(v,name)))])};
const matchesCar=(x,criteria)=>Object.entries(criteria).every(([k,v])=>!v||(v==='__empty'||k==='year'&&v==='none'?!x[k]:k==='series'?(x.series===v||brandedSeries(x)===v||seriesLabel(x)===v):k==='color'?colorMatches(x.color,v):x[k]===v));
function shareFilters(values,book=false){
 const maker=values.maker||'';
 let series=values.series||'';
 if(!book&&series){
  const car=[...state.items,...(state.sealed||[]),...(state.archived||[])].find(x=>brandedSeries(x)===series);
  if(car)series=car.series;
  else if(maker&&series.startsWith(maker+' - '))series=series.slice(maker.length+3)
 }
 const shared={maker,productLine:book?(values.kind||''):(values.productLine||''),year:values.year||'',
  series,color:values.color||'',scale:values.scale||''};
 filters={...shared};sealedFilters={...shared};
 bookFilters={series:shared.series,color:shared.color,scale:shared.scale};
 Object.assign(catalogView,{maker:shared.maker,kind:shared.productLine,year:shared.year,page:0})
}
function clearFilters(key){
 if(key==='history')historyFilters={};
 else shareFilters({})
}
function filter(){
 const active={...currentFilters()},book=page==='catalog',log=page==='history';
 const order=log?historyOrder:book?effectiveOrder(true):collectionOrder();
 const pairs=values=>distinct(values).sort(collator.compare).map(v=>[v,v]);
 const select=(k,t,options)=>{
  const value=active[k]||'';
  if(value&&!options.some(([v])=>v===value))active[k]='';
  const chosen=active[k]||'',items=[['','全部'],...options],selected=items.find(([v])=>v===chosen)?.[1]||'';
  return '<label>'+t+'<span class="filter-option-wrap"><input class="filter-option-search" type="text" data-filter="'+k+'" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="flist'+k+'" value="'+E(chosen?selected:'')+'" placeholder="输入以匹配选项" autocomplete="off"><button type="button" class="filter-option-clear" aria-label="清空'+E(t)+'" title="清空'+E(t)+'">'+I('close')+'</button><span id="flist'+k+'" class="filter-option-list" role="listbox" hidden></span></span><select id="f'+k+'" style="display:none" tabindex="-1" aria-hidden="true">'+items.map(([v,name])=>'<option value="'+E(v)+'" '+(chosen===v?'selected':'')+'>'+E(name)+'</option>').join('')+'</select></label>'
 };
 let fields='';
 if(log){
  fields=select('date','日期',pairs(state.events.map(e=>e.stamp.slice(0,10))).reverse())+select('action','操作类型',pairs(state.events.map(e=>e.action)))+select('change','数量变化',[['1','增加'],['-1','减少'],['0','不变']])
 }else if(book){
  fields=select('maker','车模厂牌',pairs(Object.keys(state.catalog.makers||{})))+'<div id="bookCriteria"></div>'
 }else{
  fields='<div id="collectionCriteria" class="span2 fields"></div>'
 }
 const sortFields=log?Object.keys(historyLabels):book?bookFields:homeFields;
 modal('筛选与排序','<div class="fields">'+fields+archiveChoices('sortField','排序字段',sortFields.map(k=>[k,(log?historyLabels:orderingLabels)[k]]),order.field)+archiveChoices('sortDirection','排序方向',[['asc','从小到大 ↑'],['desc','从大到小 ↓']],order.dir)+'</div>',B('clear','清除筛选')+B('apply','应用筛选','check','primary'));
 const filterBody=$('.dbody',drawer);
 function chooseFilter(input,commit=false){
  const select=input.closest('label').querySelector('select');
  const match=Array.from(select.options).find(o=>locale.search(o.textContent).toLocaleLowerCase()===locale.search(input.value.trim()).toLocaleLowerCase());
  if(!match&&input.value.trim()&&!commit)return;
  const value=match?.value||'';
  if(commit&&!match)input.value='';
  if(select.value!==value){select.value=value;select.dispatchEvent(new Event('change',{bubbles:true}))}
 }
 function closeOptions(input){
  const list=input.parentElement.querySelector('.filter-option-list');list.hidden=true;input.setAttribute('aria-expanded','false')
 }
 function showOptions(input){
  for(const other of $$('.filter-option-search',filterBody))if(other!==input)closeOptions(other);
  const list=input.parentElement.querySelector('.filter-option-list'),select=input.closest('label').querySelector('select');
  const term=locale.search(input.value).trim().toLocaleLowerCase();
  const options=Array.from(select.options).filter(o=>!term||locale.search(o.textContent).toLocaleLowerCase().includes(term));
  list.innerHTML=options.map((o,i)=>'<button type="button" role="option" data-option="'+E(o.value)+'" aria-selected="'+(o.value===select.value)+'">'+E(o.textContent)+'</button>').join('');
  list.hidden=!options.length;input.setAttribute('aria-expanded',String(!!options.length))
 }
 filterBody.addEventListener('focusin',e=>{if(e.target.matches('.filter-option-search'))showOptions(e.target)});
 filterBody.addEventListener('input',e=>{if(e.target.matches('.filter-option-search'))showOptions(e.target)});
 filterBody.addEventListener('focusout',e=>{
  const input=e.target;if(!input.matches('.filter-option-search'))return;
  if(e.relatedTarget?.closest('.filter-option-wrap')===input.parentElement)return;
  closeOptions(input);chooseFilter(input,true)
 });
 filterBody.addEventListener('pointerdown',e=>{if(e.target.closest('.filter-option-list button'))e.preventDefault()});
 filterBody.addEventListener('keydown',e=>{
  const input=e.target;if(!input.matches('.filter-option-search'))return;
  const list=input.parentElement.querySelector('.filter-option-list');
  if(e.key==='Escape'){closeOptions(input);e.preventDefault()}
  else if(e.key==='ArrowDown'){if(list.hidden)showOptions(input);list.querySelector('button')?.focus();e.preventDefault()}
  else if(e.key==='Enter'&&!list.hidden){const first=list.querySelector('button');if(first){first.click();e.preventDefault()}}
 });
 filterBody.addEventListener('click',e=>{
  const option=e.target.closest('.filter-option-list button');
  if(option){
   const wrap=option.closest('.filter-option-wrap'),input=wrap.querySelector('input'),select=input.closest('label').querySelector('select');
   input.value=option.textContent;closeOptions(input);
   if(select.value!==option.dataset.option){select.value=option.dataset.option;select.dispatchEvent(new Event('change',{bubbles:true}))}
   return
  }
  const button=e.target.closest('.filter-option-clear');if(!button)return;
  const input=button.parentElement.querySelector('input'),id=input.dataset.filter;
  input.value='';chooseFilter(input,true);
  const next=filterBody.querySelector('input[data-filter="'+id+'"]');if(next){next.focus();showOptions(next)}
 });
 if(!book){
  if(log)return;
  // The read-only viewer puts the active collection in items. The desktop keeps both lists.
  const cars=page==='sealed'?(state.sealed??state.items):[...state.items,...(state.archived||[])],panel=$('#collectionCriteria');
  function refreshCollection(){
   // A shared catalog filter is still active when this collection has no matches.
   const makers=pairs([active.maker,...cars.map(x=>x.maker)]);
   const makerField=select('maker','车模厂牌',makers);
   const byMaker=cars.filter(x=>!active.maker||x.maker===active.maker);
   const lines=distinct(byMaker.map(x=>x.productLine));
   const lineOptions=lines.map(k=>[k,lineLabel(k)]);
   if(byMaker.some(x=>!x.productLine))lineOptions.push(['__empty','未分类']);
   const lineField=select('productLine','产品线',lineOptions);
   const matching=byMaker.filter(x=>!active.productLine||(active.productLine==='__empty'?!x.productLine:x.productLine===active.productLine));
   const seriesOptions=distinct(matching.map(x=>x.series)).sort(collator.compare).map(s=>[s,brandedSeries(matching.find(x=>x.series===s))]);
   panel.innerHTML=makerField+lineField+select('series','具体系列',seriesOptions)+
    Object.entries({year:'发行年份',color:'车身颜色',scale:'比例'}).map(([k,t])=>select(k,t,pairs(k==='color'?colorOptions(cars.map(x=>x[k])):cars.map(x=>x[k])))).join('')
  }
  panel.addEventListener('change',e=>{
   if(e.target.tagName!=='SELECT')return;
   active[e.target.id.slice(1)]=e.target.value;
   if(e.target.id==='fmaker'||e.target.id==='fproductLine')refreshCollection()
  });
  refreshCollection();return
 }
 const panel=$('#bookCriteria'),maker=$('#fmaker'),apply=$('[data-a="apply"]',drawer);
 let request=0;
 async function loadFacets(){
  const seq=++request,kind=catalogKindFor(maker.value),year=$('#fyear').value;
  const dest=$('#bookFacets');apply.disabled=true;
  dest.innerHTML='<div class="spin"></div>';
  const choices=kind==='Team Transport'?['transport']:kind===DISPLAY?['year','series','sku']:isPackKind(kind)?['relevance','year','series','sku']:bookFields;
  const sort=$('#sortField'),selected=sort.value;
  sort.replaceChildren(...choices.map(k=>new Option(orderingLabels[k],k,false,k===selected)));
  sort.disabled=choices.length===1;
  try{
   const data=await ui.lookup({filterOptions:true,maker:maker.value,kind,year},false);
   if(!dest.isConnected||request!==seq)return;
   dest.innerHTML=catalogFacets.map(k=>select(k,k==='series'?'具体系列':orderingLabels[k]||'比例',data[k].map(v=>[v,v]))).join('');
   apply.disabled=false
  }catch(e){if(dest.isConnected&&seq===request)dest.textContent='发行图鉴查询失败'}
 }
 function loadBrand(){
  const all=state.catalog.makers||{},brand=all[maker.value];
  const years=brand?Object.keys(brand.years):Object.values(all).flatMap(b=>Object.keys(b.years));
  const dates=pairs(years).reverse();if(years.includes(''))dates.push(['none','发行年待核']);
  panel.innerHTML=select('year','发行年份',dates)+'<div id="bookFacets"></div>';
  $('#fyear').onchange=e=>{active[e.target.id.slice(1)]=e.target.value;loadFacets()};loadFacets()
 }
 panel.onchange=e=>{if(e.target.id.startsWith('f'))active[e.target.id.slice(1)]=e.target.value};
 maker.onchange=()=>{active.maker=maker.value;loadBrand()};loadBrand()
}
function setSku(d){
 const kind=d.kind||d.productLine;
 if(kind===MAJ_PACK&&!d.sku)return '';
 return d.setSku||d.transportSet||d.pack||((d.pairMold||isPackKind(kind)||kind===DISPLAY||kind==='Team Transport'||
  /(?:^|[^0-9])(?:[2-9]|[1-9]\d+)\s*[-‐‑–]?\s*packs?\b/i.test(d.series||'')||/Themed Multipack/i.test(d.series||''))?d.sku:'')
}
function setMold(d){
 const sku=setSku(d),valid=code=>code&&norm(code)!==norm(sku)&&norm(code)!==norm(d.sku);
 const own=[d.pairMold,d.casting,d.catalogCasting].find(valid);
 const ref=d.refId||d.releaseRef;
 if(own||!ref)return own;
 // Only reuse a base reading from the exact same catalog entry, never a sibling SKU.
 const codes=new Set();
 for(const entries of [state.items,state.sealed])for(const item of entries||[]){
  if(item.releaseRef===ref&&valid(item.casting))codes.add(item.casting.trim().toUpperCase())
 }
 return codes.size===1?[...codes][0]:''
}
const brickLabel=d=>d.brickRole==='build'?'积木车':d.brickRole==='diecast'?'合金小车':'';
function brickStats(items){
 const boxes=new Map();let builds=0,cars=0;
 for(const d of items){
  if(!d.brickRole||!d.box||!d.qty)continue;
  const pair=boxes.get(d.box)||{build:0,diecast:0};
  pair[d.brickRole]+=d.qty;boxes.set(d.box,pair);
  if(d.brickRole==='build')builds+=d.qty;else cars+=d.qty
 }
 if(!boxes.size)return '';
 const complete=[...boxes.values()].reduce((n,p)=>n+Math.min(p.build,p.diecast),0);
 return '<small class="meta">Mattel Brick Shop · <span>积木车</span> '+builds+' · <span>合金小车</span> '+cars+' · <span>完整套装</span> '+complete+'</small>'
}
function releaseCodes(d){
 const bundle=setSku(d),sku=bundle||d.sku;
 const value=code=>code?'<b translate="no">'+E(code)+'</b>':'<em>待核对</em>';
 if(d.brickRole)return '<span class="pair-codes"><span>'+brickLabel(d)+' '+E(d.scale)+' · '+value(d.sku)+'</span>'+
  (d.brickRole==='diecast'?'<span class="mold-code">套装货号 '+value(d.box)+'</span>':'')+'</span>';
 if(d.maker==='LEGO')return '<span class="pair-codes"><span>套装货号 '+value(sku)+'</span></span>';
 return '<span class="pair-codes"><span>'+(bundle||(d.kind||d.productLine)===MAJ_PACK?'套装货号':'单车货号')+' '+value(sku)+'</span>'+
  (bundle?'<span class="mold-code">底盘编号 '+value(setMold(d))+'</span>':'')+'</span>'
}
function releaseMeta(d){
 const meta=join(d.box&&'积木套装 '+d.box,d.buildScale&&'积木 '+d.buildScale,d.edition,d.releaseStatus);
 return meta?'<small>'+meta+'</small>':''
}
function paintBadge(d){
 if(!d.color)return '<small class="mb-paint pending">车色待核</small>';
 const chip=d.colorTone?'<i aria-hidden="true" data-paint="'+E(d.colorTone)+'"></i>':'';
 const label=d.colorLabel&&d.colorLabel!==d.color?E(d.colorLabel)+' · ':'';
 return '<small class="mb-paint">'+chip+'<strong>车身颜色</strong> '+label+E(d.color)+'</small>'
}
function option(d,i,action=ui.pick){
 const mb=d.maker==='Matchbox'||(d.maker==='Maisto'&&!!d.color);
 return B(action+':'+i,'<div class="between"><b>'+E(d.model)+'</b><span class="tag">'+E(d.origin||'本地收藏')+'</span></div>'+releaseCodes(d)+'<div>'+join(seriesText(d)||d.maker,extraScale(d),d.year,d.number!==d.sku?d.number:'',setSku(d)||norm(d.casting)===norm(d.sku)?'':d.casting)+'</div>'+(mb?paintBadge(d):'')+releaseMeta(d)+'<small>'+join(d.mainline&&('主线 '+d.mainline),mb?'':d.color,d.wheels,d.variant,d.caseCode&&('箱号 '+d.caseCode))+'</small><small>'+E(d.deco)+'</small>','','option')
}
let catalogView={q:query,year:'',kind:'',maker:'',page:0}, catalogToken=0,packView=null,catalogMatches=[];
const archiveChoices=(id,title,items,value)=>'<label>'+title+'<select id="'+id+'">'+items.map(([val,name])=>'<option value="'+E(val)+'" '+(value===val?'selected':'')+'>'+E(name)+'</option>').join('')+'</select></label>';
function catalogKindFor(maker){
 return !maker||state.catalog.makers[maker]?.kinds.includes(catalogView.kind)?catalogView.kind:''
}
function catalogScreen(tools,mnav){
 const db=state.catalog||{total:0},all=db.makers||{};
 const {maker,kind}=catalogView,selected=all[maker];
 const brands=['',...Object.keys(all)].map(brand=>B('catMaker:'+E(brand),'<b>'+E(brand||'全部厂牌')+'</b><small>'+(all[brand]?.total??db.total).toLocaleString()+'</small>','','maker-tab'+(brand===maker?' chosen':''),'aria-pressed="'+(brand===maker)+'"')).join('');
 // Avoid presenting every brand's product lines together. A collection filter
 // can still bring a single active line into the all-brands view.
 const kinds=selected?.kinds||(kind?[kind]:[]);
 const lines=kinds.length?'<div class="catalog-lines" role="group" aria-label="产品线">'+
  ['',...kinds].map(k=>{
   const label=!k?'全部产品线':k==='__empty'?'未分类':maker&&k.startsWith(maker+' ')?k.slice(maker.length+1):lineLabel(k);
   return B('catKind:'+E(k),E(label),'',k===kind?'chosen':'','aria-pressed="'+(k===kind)+'"')
  }).join('')+'</div>':'';
 main.innerHTML='<div class="heading"><div><h1>发行图鉴</h1><div class="stats"><span>'+E(maker||'全部厂牌')+'</span><span>'+(selected?.total??db.total).toLocaleString()+' 条发行记录</span></div></div>'+tools+(ui.catalogTools?.()||'')+'</div>'+
  searchDock(true)+'<section class="block cat-filter"><div class="maker-tabs" role="group" aria-label="按车模厂牌筛选">'+brands+'</div>'+lines+
  (!db.total?'<p class="banner warn">未读到离线目录，请检查 reference 文件夹。</p>':'')+'</section>'+
  '<div id="catResults" aria-live="polite"></div>'+mnav;
 bindSearch(true);
 lookupCatalog(catalogView.page).catch(err);
}
function catalogPicture(d,items=state.items){
 const matches=x=>(d.refId&&x.releaseRef===d.refId)||!d.paintVariant&&!d.rackVariant&&
  (d.kind!==MAJ_PACK||norm(x.variant)===norm(d.variant))&&(!x.releaseRef||!d.refId)&&d.sku&&
  (norm(x.sku)===norm(d.sku)||(d.transportSet&&x.transportSet===d.transportSet))&&
  norm(d.model)===norm(x.model)&&norm(x.maker)===norm(d.maker);
 const cars=items.filter(matches),owned=cars[0];
 for(const car of cars){
  const src=photo(car,'thumb')||(!car.illustration&&photo(car,'body'))||photo(car,'side');
  if(src)return {owned,src}
 }
 const boxes=ui.catalogPackages?.()??state.sealed??[];
 for(const box of boxes){
  if(!matches(box)&&!(d.refId&&!box.releaseRef&&box.catalogRef===d.refId))continue;
  const src=photo(box,'thumb')||photo(box,'body');
  if(src)return {owned,src,packaged:true}
 }
 return {owned}
}
function catalogImage({src,packaged},style=''){
 return src?'<img class="'+style+(packaged?' package-photo':'')+'" loading="lazy" alt="'+(packaged?'原包正面':'收藏照片')+'" src="'+E(src)+'">':''
}
function packCard(list){
 const d=list[0],sku=d.pack,mb=d.kind!=='五连包';
 const count=list.filter(x=>state.items.some(i=>(x.refId&&i.releaseRef===x.refId)||norm(i.sku)===norm(sku)&&norm(i.model)===norm(x.model)&&norm(i.maker)===norm(x.maker)&&(x.kind!==MAJ_PACK||norm(i.variant)===norm(x.variant)))).length;
 return '<article class="pack-card"><div class="between"><small>'+join(d.year,d.kind===MAJ_PACK&&!d.sku?'本地编号 '+sku:'套装货号 '+sku,d.kind===MAJ_PACK&&d.aliases?'包装码 '+d.aliases:mb?'':d.aliases)+'</small><span class="tag">已收 '+count+'/5</span></div><h3>'+E(brandedSeries(d)||d.maker)+'</h3><div class="pack-list">'+list.map(x=>B(ui.pick+':'+catalogMatches.indexOf(x),'<span>'+catalogImage(catalogPicture(x),'pack-photo')+E(x.number||'·')+'</span><b>'+E(x.model)+'</b><small>'+E((mb&&x.colorLabel)||x.color||'待核对')+(x.kind===MAJ_PACK&&x.variant&&x.variant!==x.color?' · '+E(x.variant):'')+'</small>'+releaseCodes(x))).join('')+'</div>'+(ui.packExtras?.(d,mb)||'')+'</article>'
}
function catCard(d,i){
 const picture=catalogPicture(d),{owned}=picture;
 const extras=page==='catalog'?(d.pack?B('seePack:'+E(d.pack),'查看整包','book','text'):'')+(ui.rowExtras?.(d)||''):'';
 if(layoutMode==='list'){
  const image=catalogImage(picture)||I('car');
  const label=owned?'已收 × '+owned.qty:lineLabel(d.kind)||d.origin;
  return '<article class="cat-card">'+B(ui.pick+':'+i,'<div class="visual">'+image+'</div><div class="info"><h3 translate="no">'+E(d.model)+'</h3>'+releaseCodes(d)+'<small>'+join(d.year,d.color,d.variant)+'</small><small>'+join(seriesText(d)||d.maker,d.number,d.wheels,label)+'</small>'+(d.maker==='LEGO'?releaseMeta(d):'')+'</div>','','book-line')+
   extras+'</article>'
 }
 return '<article class="cat-card">'+catalogImage(picture,'cat-photo')+option({...d,origin:owned?'已收 × '+owned.qty:(lineLabel(d.kind)||d.origin)},i)+
  extras+'</article>'
}
async function lookupCatalog(pg=0){
 const seq=++catalogToken,target=$('#catResults'),q=$('#cmodel').value.trim();
 const {kind,year}=catalogView;
 clearTimeout(searchTimer);setSearch(true,$('#cmodel').value);drawOthers();
 catalogView={q,kind,year,maker:catalogView.maker||'',page:pg};
 shareFilters({...bookFilters,maker:catalogView.maker,kind,year},true);
 catalogView.page=pg;
 $('.search-dock [data-a="filter"]').classList.toggle('active',hasFilters());
 layoutButtons();
 target.className=layoutMode==='list'?'compact-list':'';
 railCleanup();const order=effectiveOrder(true);
 $$('.catalog-lines button').forEach(button=>{
  const active=button.dataset.a==='catKind:'+kind;
  button.classList.toggle('chosen',active);button.setAttribute('aria-pressed',String(active))
 });
 target.innerHTML='<div class="spin"></div>';
 let out;
 try{out=await ui.lookup({query:locale.search(q),kind,year,maker:catalogView.maker,page:pg,sort:order.field,direction:order.dir,...bookFilters})}
 catch(e){if(seq!==catalogToken)return;target.innerHTML='';throw e}
 if(seq!==catalogToken||!target.isConnected)return;
 catalogMatches=out.candidates;const matches=catalogMatches,group=isPackKind(kind);
 catalogView.page=out.page||0;
 const tt=kind==='Team Transport',display=kind===DISPLAY;
 const tally=display?out.sets+' 套 · '+out.count+' 条成员记录':tt?out.sets+' 组 · '+out.count+' 条成员记录':group?out.count/5+' 套 · '+out.count+' 辆':(out.count??matches.length)+' 条发行记录';
 const pages=out.pages>1?'<div class="row cat-pages">'+B('catPage:'+(out.page-1),'上一页','','',out.page?'':'disabled')+'<small>'+(out.page+1)+' / '+out.pages+'</small>'+B('catPage:'+(out.page+1),'下一页','','',out.page+1<out.pages?'':'disabled')+'</div>':'';
 const sets=new Map();if(group)for(const d of matches){if(!sets.has(d.pack))sets.set(d.pack,[]);sets.get(d.pack).push(d)}
 const detail=join(year==='none'?'发行年待核':year,bookFilters.series,bookFilters.color,bookFilters.scale);
 target.innerHTML='<div class="between cat-summary"><div><h3>'+tally+'</h3>'+(detail?'<small>'+detail+'</small>':'')+'</div>'+zoomControls(target)+orderControls(true)+'</div>'+
 (catalogView.maker!=='LEGO'&&kind!=='Speed Champions'&&(year==='2027'||matches.some(d=>d.year==='2027'))?'<p class="meta">2027 年先行目录含预告款。箱号表示已列入对应箱单，各地到货时间不同。清单按现有资料统计。</p>':'')+
 (display&&matches.length?'<div class="transport-list">'+displayBundles(matches).map(t=>displayLine(t,true)).join('')+'</div>':tt&&matches.length?'<div class="transport-list">'+transportBundles(matches,transportDir).map(t=>lineup(t,true)).join('')+'</div>':matches.length?'<div class="release-grid">'+(group?[...sets.values()].map(packCard):matches.map(catCard)).join('')+'</div>':empty('book','没有找到对应版本','试试英文车名、去掉年款，或放宽产品线筛选。',ui.noResult||''))+pages+
 '<p class="meta">资料来自 Wheel Wonderland、Hot Wheels Wiki 社区（CC BY-SA 3.0）、Hot Wheels Newsletter、wheel64、HotPeg、MBCollector、Matchbox Forum、Matchboyz、3000toys、scale64、tomica.wiki、Majorette Model Cars Wiki 及 Bburago、Maisto、Jada Toys Pink Slips、Majorette 产品目录。各厂牌收录范围不同，请对照实物确认。</p>';
 if(!matches.length)return;
 const perPage=tt?8:group||display?6:24;
 const entries=out.anchors?.length>1?out.anchors:Array.from({length:out.pages||1},(_,i)=>({label:String(i+1),pos:i*perPage}));
 attachRail(target,entries,async item=>{
  const pg=Math.floor(item.pos/perPage);
  if(pg!==catalogView.page)await lookupCatalog(pg);
  if(page!=='catalog'||catalogView.page!==pg)return;
  const cards=$$(tt||display?'.transport-list > .transport-set':'.release-grid > *',target);
  jumpTarget(cards[item.pos%perPage]||target)
 })
}
const info=(k,v,literal=false)=>v?'<div class="between"><span>'+E(k)+'</span><span'+(literal?' translate="no"':'')+'>'+E(v)+'</span></div>':'';
// The server groups public releases once and recomputes ownership on every refresh.
const DISPLAY='Premium Display Sets';
function collectionOf(car){return car?.sealed?state.sealed:state.items}
function shelfOf(car){return (car?.sealed?state.sealedShelves:state.shelves)?.[car?.shelfId]}
function shelfFraction(s){return s.done+'/'+s.total}
function shelfRows(car,missing=false,all=false){
 const s=shelfOf(car),byId=new Map(collectionOf(car).map(x=>[x.id,x]));
 const rows=s.members.filter(m=>!missing||!m.owned.length);
 if(car.brickRole)rows.sort((a,b)=>Number(b.box===car.box)-Number(a.box===car.box)||collator.compare(a.box,b.box));
 const limit=!all&&rows.length>12?6:rows.length;
 let bonus=false;
 const result=rows.slice(0,limit).map(m=>{
  const mine=m.owned.map(id=>byId.get(id)).filter(Boolean),here=m.owned.includes(car.id);
  const pic=mine.map(x=>photo(x,'thumb')||photo(x)).find(Boolean);
  const role=['运输车','拖车','被运输车辆'][m.displayRole??m.transportRole];
  const heading=m.bonus&&!bonus?'<h4>Chase 隐藏款 · 单独统计</h4>':'';
  bonus=m.bonus;
  const status=here?'本车':mine.length?'已收':'未收';
  const label=m.brickRole&&m.box===car.box?'同套成员':role||(m.number||'');
  const button=mine.length?B('shelfCar:'+(here?car.id:mine[0].id),status+' ×'+qty(mine),'check','have',here?'disabled':''):
   (ui.missing?.(m)||'<span class="tag">未收</span>');
  const other=m.brickRole&&!mine.length&&(car.sealed?state.items:state.sealed)?.find(x=>x.qty&&x.releaseRef===m.refId);
  const link=other?B((car.sealed?'detail:':'sealedDetail:')+other.id,car.sealed?'在车库查看':'在原包查看','','text'):'';
  return heading+'<div class="shelf-row '+(here?'here':mine.length?'owned':'wanted')+'">'+
    (pic?'<img loading="lazy" alt="" src="'+pic+'">':'<span class="blank-car">'+I('car')+'</span>')+
    '<div class="member-copy"><small>'+join(label,(!mine.length?'未收':''),s.year?'':m.year,m.scale)+'</small><b>'+E(m.model)+'</b>'+releaseCodes(m)+'<small>'+
    join(seriesLabel(m)!==seriesLabel({maker:car.maker,series:s.title})&&!role?brandedSeries(m):'',m.color,m.bonus?'':m.variant)+'</small>'+releaseMeta(m)+link+(ui.memberTools?.(m.refId)||'')+'</div>'+button+'</div>'
 }).join('');
 return (result||'<p class="meta">清单中的版本已全部入库。</p>')+
 (limit<rows.length?B('shelfMore','展开其余 '+(rows.length-limit)+' 款','','wide'):'')
}
function shelfPanel(d){
 const s=shelfOf(d);
 if(!s)return ui.noShelf?.(d)||'';
 const pct=s.total?Math.round(100*s.done/s.total):0;
 const label=s.annual?'年度目录':s.sku?'套装进度':s.numbered?'编号进度':'系列进度';
 const variants=s.members.length-s.chase>s.known;
 const lines=[s.total===s.done&&s.total?'已集齐'+(s.chase?'常规款':''):s.total?'还差 '+(s.total-s.done)+(s.numbered?' 个编号':' 款'):'仅隐藏款',
  s.chase?'Chase '+s.chaseDone+'/'+s.chase:'',variants?'同一编号的配色和变体只计一次':''];
 return '<section id="shelf" class="shelf"><div class="shelf-top"><div><small>'+join(label,s.year,lineLabel(s.kind)===s.title?'':lineLabel(s.kind),s.sku)+'</small><h3>'+E(brandedSeries({maker:d.maker,series:s.title}))+'</h3></div>'+
  '<strong>'+shelfFraction(s)+'</strong></div><div class="meter" role="progressbar" aria-label="收藏完成度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+pct+'"><i style="width:'+pct+'%"></i></div>'+
  (s.setsTotal?'<p class="meta"><span>完整套装</span> '+s.setsDone+'/'+s.setsTotal+' · <span>积木车</span> '+s.members.filter(m=>m.brickRole==='build'&&m.owned.length).length+'/'+s.setsTotal+' · <span>合金小车</span> '+s.members.filter(m=>m.brickRole==='diecast'&&m.owned.length).length+'/'+s.setsTotal+'</p>':'')+
  '<div class="shelf-controls"><small>'+join(...lines)+'</small>'+B('shelfFilter','仅看未收','','text','aria-pressed="false"')+'</div>'+
  (s.known<s.total?'<small>本机目录缺少 '+(s.total-s.known)+' 个编号的资料。</small>':'')+
  '<div id="shelfRows">'+shelfRows(d)+'</div></section>'
}
function openShelf(id){
 if(state.sealed?.some(x=>x.id===id))ui.sealedDetail(id);
 else detail(String(id));
 $('#shelf')?.scrollIntoView({block:'start'})
}
function detail(id){
 const d=state.items.find(x=>x.id===+id)||state.archived?.find(x=>x.id===+id)||state.sample;if(!d)return;
 draft=structuredClone(d);ui.onDetail?.(d);
 const others=ui.pictures(d);
 modal(id==='0'?'示例档案':d.sealed||page==='sealed'?'原包档案':'藏车档案',
 (others.length?'<img class="preview" id="large" src="'+E(others[0].src)+'" alt="'+E(d.model)+'">':'')+
 (others.length>1?'<div class="thumbs detail-views">'+others.map(({src,label})=>
  B('enlarge','<img src="'+E(src)+'" alt=""><span>'+E(label)+'</span>')).join('')+'</div>':
  others[0]?.label?'<small>'+E(others[0].label)+'</small>':'')+(d.illustration?'<p class="meta">AI 示意图 · 以实物照片为准</p>':'')+
 '<h3>'+E(d.model)+'</h3>'+releaseCodes(d)+'<p>'+join(d.maker,d.scale,d.year,d.qty&&'已收 '+d.qty+' 辆')+'</p>'+(d.id&&d.qty===0?'':shelfPanel(d))+
 '<div class="sheet">'+[['产品线',lineLabel(d.productLine)],['积木套装货号',d.box],['积木比例',d.buildScale],['套装版本',d.edition],['目录模具号',d.brickCasting],['目录状态',d.releaseStatus],['原车年款',d.carYear],['发行系列',seriesText(d)],['系列编号',d.number],['主线编号',d.mainline],['车身颜色',d.color],['图鉴配色',d.catalogColor&&d.catalogColor!==d.color?d.catalogColor:''],['涂装家族',d.theme],['图案细节',d.deco],['轮毂',d.wheels],['细分版本',variantText(d)],...(ui.extraFields?.(d)||[])].map(([k,v,literal])=>info(k,v,literal)).join('')+'</div>'+(ui.extraDetail?.(d)||''),
 ui.detailFooter?.(d)||B('close','返回','close'))
}

// Both hosts dispatch exactly this set of browsing actions.
const browseActions=new Set(['allHits','submitSearch','clearSearch','zoom','layout','home','catalog','close','tab','filter','clear','apply','flip','shelfFilter','shelfMore','shelfCar','detail','enlarge','lookupCatalog','catPage','catMaker','catKind','seePack']);
async function browse(a,b){
 let [act,k]=a.split(':');
 switch(act){
 case 'zoom':changeZoom(k);break;
 case 'layout':{
  if(!['grid','list'].includes(k)||layoutMode===k)break;
  layoutMode=k;preferences.set('layout',k);
  if(page==='catalog')await lookupCatalog(catalogView.page);
  else draw();
  break
 }
 case 'submitSearch':{
  const field=$('#'+searchId());
  setSearch(false,field.value);draw(true);
  field.blur();firstResults(false);break
 }
 case 'clearSearch':{
  const book=k==='catalog',field=$('#'+searchId());
  field.value='';setSearch(book,'');field.focus({preventScroll:true});
  if(book)await lookupCatalog();else draw();
  firstResults(book);break
 }
  case 'allHits':
   clearFilters(k);if(k==='home'||k==='sealed')collectionTabs[k]='all';
   page=k;render();$(page==='catalog'?'#catResults':page==='sealed'?'#sealedList':'#collection').scrollIntoView({block:'start'});break;
  case 'home':case 'catalog':page=act;render();pageScroller.scrollTo(0,0);break;
 case 'close':closeModal();break;
 case 'tab':collectionTabs[page]=k;draw();break;
 case 'filter':filter();break;
 case 'clear':clearFilters(page);closeModal();render();break;
 case 'apply':{
 const field=$('#sortField').value,dir=$('#sortDirection').value;
 const values=Object.fromEntries($$('.dbody select').filter(el=>el.id.startsWith('f')).map(el=>[el.id.slice(1),el.value]));
 if(page==='catalog'){
  shareFilters({...values,kind:catalogKindFor(values.maker)},true);
  if(field==='transport')transportDir=dir;else Object.assign(bookOrder,{field,dir})
 }else if(page==='history'){
  historyFilters=values;Object.assign(historyOrder,{field,dir})
 }else{
  shareFilters(values);
  Object.assign(collectionOrder(),{field,dir})
 }
 closeModal();render();break
 }
 case 'flip':{
 const book=k==='book',order=effectiveOrder(book);
 const next=order.dir==='asc'?'desc':'asc';
 if(k==='display'||order.field==='display')displayDir=displayDir==='asc'?'desc':'asc';
 else if(k==='tt'||order.field==='transport')transportDir=transportDir==='asc'?'desc':'asc';
 else if(book)Object.assign(bookOrder,{...order,dir:next});
 else collectionOrder().dir=next;
 if(book)await lookupCatalog();else draw();break
 }
 case 'shelfFilter':{
  const missing=b.getAttribute('aria-pressed')!=='true';
  b.setAttribute('aria-pressed',String(missing));b.textContent=missing?'查看全部':'仅看未收';
  $('#shelfRows').innerHTML=shelfRows(draft,missing);break
 }
 case 'shelfMore':$('#shelfRows').innerHTML=shelfRows(draft,$('[data-a="shelfFilter"]').getAttribute('aria-pressed')==='true',true);break;
 case 'shelfCar':openShelf(+k);break;
 case 'detail':detail(k);break;
 case 'enlarge':$('#large').src=$('img',b).src;break;
 case 'lookupCatalog':await lookupCatalog();firstResults(true);break;
 case 'catPage':await lookupCatalog(+k);$('#catResults').scrollIntoView({block:'start'});break;
 case 'catMaker':{
  k=a.slice('catMaker:'.length);
  const {year}=catalogView,selected=state.catalog.makers[k];
  shareFilters({...bookFilters,maker:k,kind:k?catalogKindFor(k):'',year:!k||selected?.years[year==='none'?'':year]?year:''},true);
  render();break
 }
 case 'catKind':
  catalogView.kind=a.slice('catKind:'.length);
  if(!catalogView.maker&&!catalogView.kind)$('.catalog-lines')?.remove();
  await lookupCatalog();break;
 case 'seePack':{
  const member=catalogMatches.find(d=>d.pack===k);
  shareFilters({maker:member?.maker||catalogView.maker,kind:member?.kind||'五连包'},true);
  setSearch(true,k);render();$('#catResults').scrollIntoView({block:'start'});break
 }
 }
}
document.addEventListener('click',e=>{let b=e.target.closest('[data-a]');if(!b||b.disabled)return;run(b.dataset.a,b).catch(err)});
document.addEventListener('change',e=>{
 if(e.target.id==='homeOrder'||e.target.id==='bookOrder'){
  const field=e.target.value,book=e.target.id==='bookOrder';
  const dir=['year','carYear','qty','created','updated'].includes(field)?'desc':'asc';
  Object.assign(book?bookOrder:collectionOrder(),{field,dir});
  if(book)lookupCatalog().catch(err);else draw();
  return
 }
});

// This adapter reads only the public snapshot.
function renderTools(){
 $('#tools').innerHTML='<b>只读车库</b><time>同步于 '+E(data.date)+'</time>'
}
// A thumbnail may appear in a card, a shelf and the catalogue. Use one
// document-local URL so filtering never copies all image bytes into HTML.
const thumbs=new WeakMap();
function photo(x){
 if(x?.thumbRef)x=data.sealed[x.thumbRef-1];
 if(!x?.thumb)return '';
 if(/^images\/[a-f0-9]{64}\.jpg$/.test(x.thumb))return x.thumb;
 if(!thumbs.has(x)){
  const raw=atob(x.thumb),bytes=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
  thumbs.set(x,URL.createObjectURL(new Blob([bytes],{type:'image/jpeg'})))
 }
 return thumbs.get(x)
}
function closeModal(){drawer.close();drawer.innerHTML=''}
function err(e){toast(e.message||'无法显示该条目。')}
function record(id){
 const row=data.catalog.rows[id-1];
 if(!row)return {};
 const d={refId:id};
 row.forEach((value,i)=>{if(value!==''&&value!==null)d[data.catalog.columns[i]]=value});
 return d
}
function snapshotState(rows,groups){
 const items=rows.map((d,i)=>({...d,id:i+1,modelKey:d.modelKey||norm(d.model),themeKey:d.themeKey||norm(d.theme),
  created:d.addedRank,updated:d.changedRank,releaseRef:d.release,shelfId:d.group===undefined?'':'s'+d.group}));
 const shelves={};
 groups.forEach((s,i)=>{
  shelves['s'+i]={...s,members:s.members.map(m=>({...record(m.release),...m,owned:m.cards||[]}))}
 });
 const catalog=data.catalog.summary;
 const brands=['Hot Wheels','Matchbox','MINI GT','Tomica','Bburago','Maisto',...Object.keys(catalog.makers)];
 catalog.makers=Object.fromEntries(distinct(brands).filter(b=>Object.hasOwn(catalog.makers,b)).map(b=>[b,catalog.makers[b]]));
 return {items,shelves,catalog}
}
const searchAlias=new Map(Object.entries(data.catalog.aliases));
function searchKey(s){
 let raw=norm(String(s||'').normalize('NFKD').replace(/\p{M}/gu,''));
 for(const [text,expansion] of searchAlias)if(raw.includes(text))raw=raw.replaceAll(text,expansion);
 return raw.replaceAll('gray','grey').replaceAll('metallic','met').replaceAll('autobhan','autobahn').replaceAll('advanture','adventure')
}
const colors=[['black','黑'],['white','白'],['red','红'],['blue','蓝'],['grey','灰'],['gray','灰'],['silver','银'],['orange','橙'],['green','绿'],['pink','粉'],['purple','紫'],['yellow','黄'],['brown','棕'],['gold','金']];
let catalogueIndex;
function indexedRows(){
 if(catalogueIndex)return catalogueIndex;
 catalogueIndex=data.catalog.rows.map((row,i)=>{
  const d=record(i+1),base=String(d.color||'').toLowerCase();
  const tones=colors.filter(([word])=>base.includes(word)).map(([,color])=>color+'色');
  const aliases=d.sku==='JPY66'?'white and red':d.maker==='Maisto'&&d.sku==='15707'?(d.color==='Miami Blue'?'turquoise teal aqua 绿松石 湖蓝 青绿':'silver 银色 银灰'):'';
  const terms=[d.maker,d.model,d.year,d.kind,d.series,d.seriesAlias,d.modelAlias,d.color,d.colorLabel,d.number,d.sku,d.aliases,d.casting,d.carYear,d.wheels,d.mainline,d.theme,d.variant,d.rackVariant&&'roofrack',d.deco,d.edition,d.scale,d.box,d.caseCode,d.pack,d.pack&&'5pack 五连包',d.kind==='RLC'&&'redlineclub',aliases,...tones];
  if(d.maker==='LEGO')terms.push(legoSearchTerms(d));
  d.indexText=searchKey(terms.filter(Boolean).join(' '));
  return d
 });
 return catalogueIndex
}
function staticLookup({query='',kind,year,maker,page,sort,direction,filterOptions,...facets}){
 const tt=kind==='Team Transport',display=kind===DISPLAY,pack=isPackKind(kind),size=tt?8:pack||display?6:24;
 const rows=indexedRows();
 query=query.trim().replace(/^(lego|乐高|樂高)(?=#?\d{3,6}|超级赛车|超級賽車|speedchampions|icons|technic|机械组|機械組)/i,'$1 ');
 const tokens=castingQuery(query).replace(/^[‘’＇'′]\s*(\d\d)/,"$1").trim().split(/\s+/).filter(Boolean);
 for(let n=Math.min(3,tokens.length);n>0;n--){
  const b=data.catalog.brands[norm(tokens.slice(0,n).join(' '))];
  if(typeof b!=='string')continue;
  if(maker&&b!==maker)return {count:0,sets:0,pages:1,page:0,candidates:[]};
  maker=b;tokens.splice(0,n);break
 }
 const lego=maker==='LEGO'||['Speed Champions','Icons','Technic'].includes(kind);
 const terms=tokens.map(t=>{
  if(/^1[:/]\d{1,3}$/.test(t))return {scale:t.replace('/',':')};
  if(lego&&/^(icons|technic|speedchampions)$/i.test(t))return {line:norm(t)};
  if(lego&&/^f1$/i.test(t))return {f1:true};
  if(lego&&/^(?:(?:#\d{3,6}|\d{5,6})(?:-1)?|\d{3,4}-1)$/.test(t))return {sku:t.replace(/^#/,'').replace(/-1$/,'')};
  const basic=t.match(/^(?:mb|#)?(\d{1,3})\/125$/i);
  if(basic)return {basic:Number(basic[1])};
  return /^#\d+$/.test(t)?{number:Number(t.slice(1))}:{word:searchKey(t.replace(/^MGT(\d+)$/i,(_,n)=>'MGT'+n.padStart(5,'0')))}
 });
 const matches=d=>catalogFacets.every(k=>!facets[k]||(k==='color'?colorMatches(d[k],facets[k]):d[k]===facets[k]))&&terms.every(t=>{
  if(t.scale)return (d.scale||'').replace('/',':')===t.scale;
  if(t.sku)return d.sku===t.sku||d.aliases===t.sku;
  if(t.line)return norm(d.kind)===t.line;
  if(t.f1)return /\b(?:F1|Formula 1)\b/i.test([d.theme,d.model].join(' '));
  if(/\b(?:MBX|Delivery)\s+Service\s+Truck\b/i.test(query)&&d.casting!=='MB993'&&!norm(d.model).includes('servicetruck'))return false;
  if(t.basic!==undefined)return d.maker==='Matchbox'&&d.kind==='Matchbox Basic'&&['2025','2026'].includes(d.year)&&Number(d.number)===t.basic;
  if(t.number!==undefined){
   if(d.kind==='Team Transport')return d.transportNo===t.number;
   if(t.number===27&&d.sku==='JPY66'&&/acura|integra|hrc|mb1561/i.test(query))return true;
   const number=d.maker==='Hot Wheels'?d.mainline:d.number;
   return Number((number||'').split('/')[0])===t.number||d.casting==='MB'+t.number
  }
  return d.indexText.includes(t.word)
 });
 const base=rows.filter(d=>(!kind||(kind==='__empty'?!d.kind:d.kind===kind))&&(!maker||maker===d.maker)&&(!year||(year==='none'?!d.year:d.year===year)));
 if(filterOptions)return Object.fromEntries(catalogFacets.map(k=>[k,(k==='color'?colorOptions(base.map(d=>d[k])):distinct(base.map(d=>d[k]))).sort(collator.compare)]));
 const dir=direction==='desc'?'desc':'asc',lookup=searchKey(query);
 let groups;
 if(tt||display||pack){
  const bySet=new Map();
  for(const d of base){
   const key=tt?(d.transportSet||d.sku||d.refId):JSON.stringify([d.maker,d.year,pack?d.pack:d.sku]);
   if(!bySet.has(key))bySet.set(key,{match:false,items:[]});
   const g=bySet.get(key);if(matches(d))g.match=true;
   if(!tt||!d.alternate)g.items.push(d)
  }
  groups=Array.from(bySet.values()).filter(g=>g.match&&g.items.length).map(g=>g.items);
  if(pack)for(const g of groups)g.sort((a,b)=>parseInt(a.number)-parseInt(b.number)||a.refId-b.refId)
 }else groups=base.filter(matches).map(d=>[d]);
 const field=tt?'transportNo':sort;
 const head=group=>group[0];
 if(field&&field!=='relevance')groups.sort((a,b)=>compareOrder(head(a),head(b),{field,dir}));
 else{
  const score=d=>lookup&&norm(d.sku)===lookup?0:lookup&&norm(d.model)===lookup?1:d.kind==='主线'?2:d.kind==='五连包'?3:4;
  groups.sort((a,b)=>{
   const x=head(a),y=head(b);
   return score(x)-score(y)||collator.compare(y.year||'',x.year||'')||collator.compare(x.mainline||'',y.mainline||'')||
    collator.compare(x.series||'',y.series||'')||((x.maker==='Maisto'&&y.maker==='Maisto'||x.rackVariant&&y.rackVariant)?collator.compare(x.sku||'',y.sku||''):0)||x.refId-y.refId
  })
 }
 const anchors=new Map();
 if(field&&field!=='relevance')groups.forEach((g,i)=>{const k=bucket(head(g),field,false);if(!anchors.has(k))anchors.set(k,i)});
 const pages=Math.max(1,Math.ceil(groups.length/size)),pg=Math.min(Math.max(0,page),pages-1);
 return {count:groups.reduce((n,g)=>n+g.length,0),sets:groups.length,page:pg,pages,
  candidates:groups.slice(pg*size,(pg+1)*size).flat(),anchors:Array.from(anchors,([label,pos])=>({label,pos}))}
}
function releaseView(d){
 if(!d)return;
 const cars=garage.items.filter(x=>x.releaseRef===d.refId);
 const packs=packages.items.filter(x=>x.releaseRef===d.refId);
 const group=Object.values(state.shelves).find(s=>s.members.some(m=>m.release===d.refId));
 const progress=group?'<p>'+join(brandedSeries({maker:d.maker,series:group.title}),'已收 '+shelfFraction(group))+'</p>':'';
 const details=[['厂牌',d.maker],['产品线',d.kind],['发行年份',d.year],['发行系列',seriesText(d)],['比例',d.scale],['原车年款',d.carYear],['货号',d.sku],['系列编号',d.number],['主线编号',d.mainline],['配色',d.color],['涂装',d.theme],['图案与车号',d.deco],['轮毂',d.wheels],['版本',d.variant],['套装货号',d.box],['模具号',d.casting]];
 modal('发行资料','<h3>'+E(d.model)+'</h3><span class="tag">'+join(cars.length?'车库 × '+qty(cars):'',packs.length?'原包 × '+qty(packs):'',!cars.length&&!packs.length?'未收':'')+'</span>'+progress+
  catalogImage(catalogPicture(d,garage.items),'preview')+releaseMeta(d)+'<div class="sheet">'+details.map(([k,v])=>info(k,v)).join('')+'</div>'+
  cars.map(x=>B('visit:home:'+x.id,'查看藏车档案','car','wide')).join('')+
  packs.map(x=>B('visit:sealed:'+x.id,'查看原包档案','sealed','wide')).join(''),B('close','返回','close'))
}
function switchCollection(target){
 const sealed=target==='sealed';
 if((page==='sealed')!==sealed){
  query=preferences.get(sealed?'sealed-search':'garage-search')
 }
 state=sealed?packages:garage;page=target;
 document.body.classList.toggle('show-sealed',sealed);
 render();window.scrollTo(0,0)
}
async function run(a,b){
 const [act,k,id]=a.split(':');
 if(act==='captureDemo')return ui.captureDemo?.();
 if(['home','sealed','catalog'].includes(act))return switchCollection(act);
 if(act==='visit'){
  if((page==='sealed')!==(k==='sealed'))switchCollection(k);
  return detail(id)
 }
 if(browseActions.has(act))return browse(a,b);
 if(act==='release')releaseView(catalogMatches[Number(k)]);
 if(act==='member')releaseView(record(Number(k)))
}
Object.assign(ui,{pick:'release',lookup:staticLookup,pictures:d=>[photo(d)].filter(Boolean).map(src=>({src,label:''})),
 missing:m=>m.release?B('member:'+m.release,'未收','book','text'):'<span class="tag">未收</span>'});
icons.sealed='M3 3h18v18H3zM8 3v5h8V3M7 15h10M7 18h6';
ui.nav=[['home','我的车库','garage'],['sealed','原包收藏','sealed'],['catalog','发行图鉴','book']];
const garage=snapshotState(data.items,data.groups),packages=snapshotState(data.sealed||[],data.sealedGroups||[]);
ui.catalogPackages=()=>packages.items;
if(typeof installCaptureDemo==='function')installCaptureDemo();
state=garage;
Object.assign(homeOrder,{field:'model',dir:'asc'});
ui.sealedOrder={...homeOrder};
drawer.addEventListener('cancel',e=>{e.preventDefault();closeModal()});
render();
