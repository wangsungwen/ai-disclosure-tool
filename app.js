const useCases = [
  ['language', '語言潤飾與翻譯', '協助改善語句、文法、可讀性或初步翻譯。'],
  ['outline', '大綱與結構建議', '協助規劃章節、段落順序或論述架構。'],
  ['brainstorm', '研究發想與腦力激盪', '協助提出關鍵字、問題意識、檢索方向或反例。'],
  ['code', '程式碼與除錯協助', '協助理解、撰寫、重構或除錯程式碼；結果仍由作者測試。'],
  ['summary', '資料／文獻摘要整理', '協助將作者已閱讀或提供的材料進行初步整理。'],
  ['visual', '圖表或視覺素材草稿', '協助產生視覺草稿、圖說或簡報初稿；作者負責審查與標註。'],
  ['other', '其他輔助性工作', '使用者可在下方補充具體內容。']
];
const ethics = [
  ['authorship', '作者保有實質判斷與責任', '我已對所有研究問題、方法、論證、結論與最終文字進行實質審查，並由作者承擔責任。'],
  ['verification', '已核對事實、數據與引文', '我沒有把 AI 輸出直接當作事實或引用；所有資料、數值、文獻與 DOI 均已自行查證。'],
  ['noFabrication', '未以 AI 捏造研究材料', '我未使用 AI 虛構實驗數據、受試者資料、研究結果、訪談內容或不存在的文獻。'],
  ['privacy', '已處理個資與機密資訊', '我未將未授權的個資、機密資料、尚未公開的研究資料或受保護內容直接輸入公開 AI 服務。'],
  ['policy', '已查閱適用規範', '我已確認學校、指導教授、研究倫理審查、資助單位及目標期刊／會議的相關政策。'],
  ['transparency', '揭露內容如實且足夠', '我已如實描述 AI 的角色、範圍與人工審核方式，未刻意淡化可能影響評估的使用情形。']
];
const labels = { journal:'期刊投稿論文', thesis:'學位論文（碩士／博士）', conference:'研討會論文', coursework:'課程作業／報告', other:'其他研究或學術文件' };
const useClauseZh = {
  language:'用於語言潤飾、文法檢查與初步翻譯', outline:'用於提供章節結構與論述組織建議', brainstorm:'用於研究發想、關鍵字與檢索方向的腦力激盪', code:'用於程式碼撰寫、理解與除錯建議', summary:'用於協助整理作者已提供或已閱讀之資料與文獻摘要', visual:'用於圖表、圖說或視覺素材的初步草稿'
};
const useClauseEn = {
  language:'language polishing, grammar review, and preliminary translation', outline:'suggestions on document structure and argument organization', brainstorm:'brainstorming research ideas, keywords, and search directions', code:'code drafting, explanation, and debugging suggestions', summary:'organizing summaries of materials and literature already provided or reviewed by the author', visual:'preliminary drafts of figures, captions, or visual materials'
};
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const storageKey = 'ai-disclosure-tool-v1';

function renderOptions(){
  $('#useCases').innerHTML = useCases.map(([id,title,desc]) => `<label class="choice"><input type="checkbox" name="use" value="${id}"><span><strong>${title}</strong><span>${desc}</span></span></label>`).join('');
  $('#ethicsChecks').innerHTML = ethics.map(([id,title,desc]) => `<label class="ethics-check"><input type="checkbox" name="ethics" value="${id}"><span><strong>${title}</strong><span>${desc}</span></span></label>`).join('');
}
function getData(){
  return { context:$('#context').value, tools:$('#tools').value.trim(), uses:$$('input[name="use"]:checked').map(x=>x.value), customToggle:$('#customUseToggle').checked, customUse:$('#customUse').value.trim(), notes:$('#notes').value.trim(), ethics:$$('input[name="ethics"]:checked').map(x=>x.value), activeTab:$('.tab.active')?.dataset.tab || 'zh' };
}
function save(){ localStorage.setItem(storageKey, JSON.stringify(getData())); }
function restore(){
  const raw=localStorage.getItem(storageKey); if(!raw) return; let d; try{d=JSON.parse(raw)}catch{return}
  $('#context').value=d.context||''; $('#tools').value=d.tools||''; $('#notes').value=d.notes||''; $('#customUseToggle').checked=!!d.customToggle; $('#customUse').disabled=!d.customToggle; $('#customUse').value=d.customUse||'';
  (d.uses||[]).forEach(v=>{const el=$(`input[name="use"][value="${v}"]`); if(el)el.checked=true});
  (d.ethics||[]).forEach(v=>{const el=$(`input[name="ethics"][value="${v}"]`); if(el)el.checked=true});
  updateMeter(); generate(false); switchTab(d.activeTab||'zh');
}
function selectedUsePhrases(lang){
  const d=getData(); const source=lang==='zh'?useClauseZh:useClauseEn;
  const phrases=d.uses.filter(x=>x!=='other').map(x=>source[x]).filter(Boolean);
  if(d.customToggle && d.customUse) phrases.push(lang==='zh'?`其他輔助用途：${d.customUse}`:`other support purpose: ${d.customUse}`);
  return phrases;
}
function joinZh(arr){ if(!arr.length)return '一般性輔助工作'; if(arr.length===1)return arr[0]; return `${arr.slice(0,-1).join('、')}及${arr.at(-1)}`; }
function joinEn(arr){ if(!arr.length)return 'general support tasks'; if(arr.length===1)return arr[0]; if(arr.length===2)return arr.join(' and '); return `${arr.slice(0,-1).join(', ')}, and ${arr.at(-1)}`; }
function statementZh(){
  const d=getData(), tools=d.tools||'生成式 AI 工具', situation=labels[d.context]||'本研究文件', tasks=joinZh(selectedUsePhrases('zh'));
  const note=d.notes?`\n\n補充說明：${d.notes}`:'';
  return `【AI 使用揭露聲明】\n\n於本${situation}之準備過程中，作者使用${tools}協助${tasks}。AI 所產生的內容僅作為輔助性建議與初步草稿，作者已對相關輸出進行審查、查證、修改與最終決定。作者對本文之研究設計、資料處理、分析、引文正確性、論證與結論承擔完全責任；AI 未列為作者，亦未取代作者的學術判斷。${note}`;
}
function statementEn(){
  const d=getData(), tools=d.tools||'generative AI tools', context=labels[d.context]||'academic document', tasks=joinEn(selectedUsePhrases('en'));
  const note=d.notes?`\n\nAdditional note: ${d.notes}`:'';
  return `【AI Use Disclosure】\n\nDuring the preparation of this ${context}, the author used ${tools} to assist with ${tasks}. Any AI-generated output was used only as supporting suggestions or preliminary drafts and was reviewed, verified, revised, and finalized by the author. The author remains fully responsible for the research design, data handling, analysis, accuracy of citations, arguments, and conclusions. AI was not listed as an author and did not replace the author's scholarly judgment.${note}`;
}
function reviewPrompt(){
  const d=getData();
  return `請你擔任「學術誠信與 AI 使用揭露」複核助理。\n\n我的文件類型：${labels[d.context]||'尚未選擇'}\n使用的工具：${d.tools||'生成式 AI 工具'}\n\n以下是我的中文揭露聲明：\n---\n${$('#statementZh').innerText || statementZh()}\n---\n\n請以繁體中文協助：\n1. 檢查是否清楚交代 AI 的角色、使用範圍與人類作者的最終責任。\n2. 指出可能遺漏的用途、過於籠統或容易被審稿人／口委質疑的措辭。\n3. 檢查是否可能涉及未查證引用、捏造資料、機密資訊、作者責任或機構政策等風險。\n4. 提供「建議修正版」，但不要替我虛構任何使用情形或期刊政策。\n5. 明確列出我仍應向學校、指導教授或目標期刊查證的事項。`;
}
function updateResult(){ $('#statementZh').innerText=statementZh(); $('#statementEn').innerText=statementEn(); $('#reviewPrompt').textContent=reviewPrompt(); }
function updateMeter(){
  const count=$$('input[name="ethics"]:checked').length, total=ethics.length, pct=Math.round(count/total*100);
  $('#meterBar').style.width=pct+'%'; $('.meter').setAttribute('aria-valuenow',pct); $('#meterPercent').textContent=pct+'%';
  const remaining=total-count; const box=$('#warningBox');
  box.innerHTML=remaining===0?'<strong style="color:var(--good)">六項倫理自檢均已確認</strong><p>仍請依目標學校、期刊或會議的規範進行最後核對。</p>':`<strong>尚有 ${remaining} 項待確認</strong><p>未確認不一定代表違規；但請在送出或投稿前釐清這些項目。</p>`;
}
function generate(scroll=true){
  const d=getData(); const missing=[]; if(!d.context)missing.push('使用情境'); if(!d.uses.length && !(d.customToggle&&d.customUse))missing.push('至少一項 AI 協助工作');
  const msg=$('#validationMessage'); if(missing.length){msg.hidden=false;msg.textContent=`建議補上：${missing.join('、')}。系統仍會提供可編輯的草稿。`;}else{msg.hidden=true;}
  updateResult(); save(); if(scroll) $('#result').scrollIntoView({behavior:'smooth',block:'start'});
}
function switchTab(tab){
  $$('.tab').forEach(x=>{const selected=x.dataset.tab===tab;x.classList.toggle('active',selected);x.setAttribute('aria-selected',selected)});
  $('#statementZh').hidden=tab!=='zh';$('#statementEn').hidden=tab!=='en';save();
}
function toast(text){const t=$('#toast');t.textContent=text;t.classList.add('show');clearTimeout(window.__toastTimer);window.__toastTimer=setTimeout(()=>t.classList.remove('show'),2200)}
async function copyText(text, success='已複製到剪貼簿'){ try{await navigator.clipboard.writeText(text);toast(success)}catch{const area=document.createElement('textarea');area.value=text;document.body.append(area);area.select();document.execCommand('copy');area.remove();toast(success)} }
function markdown(){const d=getData();return `# AI 使用揭露與倫理自檢\n\n- 文件情境：${labels[d.context]||'未填寫'}\n- AI 工具：${d.tools||'生成式 AI 工具'}\n- 產生日期：${new Date().toLocaleDateString('zh-TW')}\n\n## 中文揭露聲明\n\n${$('#statementZh').innerText}\n\n## English Disclosure\n\n${$('#statementEn').innerText}\n\n## 倫理自檢\n\n${ethics.map(([id,title])=>`- [${d.ethics.includes(id)?'x':' '}] ${title}`).join('\n')}\n\n> 本文件由本機瀏覽器工具產生；使用者需依所屬學校、期刊、會議與研究倫理規範自行確認。\n`;}
function download(){const blob=new Blob([markdown()],{type:'text/markdown;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`AI_使用揭露_${new Date().toISOString().slice(0,10)}.md`;a.click();URL.revokeObjectURL(url);toast('Markdown 已下載')}
function reset(){if(!confirm('確定要清除目前表單與本機草稿嗎？'))return;localStorage.removeItem(storageKey);location.reload()}
function loadExample(){
  $('#context').value='thesis';$('#tools').value='ChatGPT（GPT-4.1）、Claude'; $('#notes').value='所有建議均由作者重新撰寫、測試或查證；未將未公開研究資料輸入外部 AI 服務。';
  ['language','outline','code','summary'].forEach(v=>{$(`input[name="use"][value="${v}"]`).checked=true}); ethics.forEach(([id])=>{$(`input[name="ethics"][value="${id}"]`).checked=true}); updateMeter();generate(false);toast('已載入示範內容');
}
renderOptions();
$('#customUseToggle').addEventListener('change',e=>{$('#customUse').disabled=!e.target.checked;if(!e.target.checked)$('#customUse').value='';save()});
$('#generateBtn').addEventListener('click',()=>generate(true)); $('#resetBtn').addEventListener('click',reset); $('#loadExampleBtn').addEventListener('click',loadExample);
$('#copyBtn').addEventListener('click',()=>copyText(($('.tab.active').dataset.tab==='zh'?$('#statementZh'):$('#statementEn')).innerText)); $('#copyPromptBtn').addEventListener('click',()=>copyText($('#reviewPrompt').textContent,'複核提示詞已複製')); $('#downloadBtn').addEventListener('click',download); $('#printBtn').addEventListener('click',()=>window.print());
$$('.tab').forEach(x=>x.addEventListener('click',()=>switchTab(x.dataset.tab)));
['context','tools','notes','customUse'].forEach(id=>$('#'+id).addEventListener('input',()=>{updateResult();save()}));
document.addEventListener('change',e=>{if(e.target.matches('input[name="use"],input[name="ethics"]')){updateMeter();updateResult();save()}});
restore(); if(!$('#statementZh').innerText) generate(false);

// ===== Model provider integration (requires server.js) =====
let providerState = [];
const modelStorageKey = 'ai-disclosure-tool-active-model-v1';
const providerTypes = [
  { value: 'openai-compatible', label: 'OpenAI 相容 API（雲端／LM Studio）' },
  { value: 'ollama', label: 'Ollama（本機）' }
];
function providerCard(p = {}) {
  const id = p.id || `provider-${Date.now()}`;
  const esc = (v='') => String(v).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
  return `<article class="provider-card" data-provider-id="${esc(id)}">
    <div class="provider-head"><h3>模型服務</h3><button type="button" class="button text danger remove-provider">移除</button></div>
    <div class="provider-grid">
      <div class="field-group"><label>識別 ID</label><input class="p-id" value="${esc(id)}" placeholder="例如 openrouter" /></div>
      <div class="field-group"><label>顯示名稱</label><input class="p-name" value="${esc(p.name || '')}" placeholder="例如 OpenRouter（雲端）" /></div>
      <div class="field-group"><label>服務類型</label><select class="p-type">${providerTypes.map(x=>`<option value="${x.value}" ${p.type===x.value?'selected':''}>${x.label}</option>`).join('')}</select></div>
      <div class="field-group"><label>預設模型（可留空）</label><input class="p-default-model" value="${esc(p.defaultModel || '')}" placeholder="例如 qwen/qwen3-32b" /></div>
      <div class="field-group full"><label>Base URL</label><input class="p-base-url" value="${esc(p.baseUrl || '')}" placeholder="https://api.example.com/v1 或 http://127.0.0.1:11434" /></div>
      <div class="field-group full"><label>API Key</label><input class="p-key" type="password" autocomplete="new-password" placeholder="${esc(p.apiKeyHint || '僅留在伺服器 config.json；Ollama 通常不需填寫')}" /><small>${p.hasApiKey ? esc(p.apiKeyHint) : '未設定金鑰。空白儲存會保留原本已儲存的金鑰。'}</small></div>
    </div>
  </article>`;
}
function renderProviders() {
  const host = $('#providerList'); if (!host) return;
  host.innerHTML = providerState.map(providerCard).join('') || '<p class="muted">尚未設定模型服務。可新增 Ollama、本機 LM Studio，或雲端 OpenAI 相容 API。</p>';
  updateActiveProviderOptions();
}
function collectProviders() {
  return $$('#providerList .provider-card').map(card => ({
    id: card.querySelector('.p-id').value.trim(),
    name: card.querySelector('.p-name').value.trim(),
    type: card.querySelector('.p-type').value,
    baseUrl: card.querySelector('.p-base-url').value.trim(),
    apiKey: card.querySelector('.p-key').value,
    defaultModel: card.querySelector('.p-default-model').value.trim()
  }));
}
async function api(url, options = {}) {
  const r = await fetch(url, { headers: { 'Content-Type': 'application/json', ...(options.headers||{}) }, ...options });
  const data = await r.json().catch(()=>({}));
  if (!r.ok) throw new Error(data.error || `請求失敗（HTTP ${r.status}）`);
  return data;
}
function updateActiveProviderOptions() {
  const select = $('#activeProvider'); if (!select) return;
  const previous = select.value || JSON.parse(localStorage.getItem(modelStorageKey)||'{}').providerId || '';
  select.innerHTML = '<option value="">請選擇模型服務</option>' + providerState.map(p=>`<option value="${p.id}">${p.name || p.id} · ${p.type}</option>`).join('');
  if (providerState.some(p=>p.id===previous)) select.value = previous;
}
async function loadProviders() {
  try { const data = await api('/api/providers'); providerState = data.providers || []; renderProviders(); }
  catch (err) { $('#modelStatus').textContent = `無法連接本機後端：${err.message}。請使用 npm start 從 http://localhost:8080 開啟。`; }
}
async function saveProviders() {
  try {
    const providers = collectProviders();
    if (providers.some(p=>!p.id || !p.name || !p.baseUrl)) throw new Error('每個服務都必須填寫識別 ID、顯示名稱與 Base URL。');
    const data = await api('/api/providers', { method:'PUT', body: JSON.stringify({ providers }) });
    providerState = data.providers || []; renderProviders(); toast('模型服務設定已寫入 config.json');
  } catch (err) { toast(`儲存失敗：${err.message}`); }
}
async function detectModels() {
  const providerId = $('#activeProvider').value;
  if (!providerId) return toast('請先選擇模型服務。');
  $('#modelStatus').textContent = '正在連線並取得模型清單…';
  try {
    const data = await api(`/api/providers/${encodeURIComponent(providerId)}/models`, { method:'POST', body:'{}' });
    const select = $('#activeModel'); const stored = JSON.parse(localStorage.getItem(modelStorageKey)||'{}');
    select.innerHTML = '<option value="">請選擇模型</option>' + data.models.map(m=>`<option value="${m.id}">${m.name} 〔${m.id}〕</option>`).join('');
    const preferred = stored.providerId===providerId ? stored.model : (providerState.find(p=>p.id===providerId)?.defaultModel || '');
    if (preferred && [...select.options].some(x=>x.value===preferred)) select.value=preferred;
    $('#modelStatus').textContent = `偵測完成：共 ${data.models.length} 個可用模型。模型名稱與 ID 已列在下拉選單。`;
  } catch (err) { $('#modelStatus').textContent = `偵測失敗：${err.message}`; }
}
function saveActiveModel() {
  const config = { providerId: $('#activeProvider').value, model: $('#activeModel').value };
  localStorage.setItem(modelStorageKey, JSON.stringify(config));
}
async function runModelReview() {
  const providerId = $('#activeProvider').value, model = $('#activeModel').value;
  if (!providerId || !model) return toast('請先選擇服務、按「偵測模型」並選取模型。');
  const output = $('#modelReviewOutput'); output.hidden=false; output.textContent='模型複核中…';
  try {
    const system = '你是學術誠信與 AI 使用揭露複核助理。請用繁體中文回答。不可自行編造學校、期刊政策、文獻、資料或使用情境；只能根據使用者提供文字提出風險與修訂建議。';
    const user = `${reviewPrompt()}\n\n請直接輸出：\nA. 發現的揭露缺口或風險\nB. 建議修正版（僅根據既有資訊）\nC. 仍需由作者自行確認的事項`;
    const data = await api('/api/chat', { method:'POST', body: JSON.stringify({ providerId, model, temperature:0.2, messages:[{role:'system',content:system},{role:'user',content:user}] }) });
    output.textContent = data.content;
  } catch (err) { output.textContent = `複核失敗：${err.message}`; }
}
function initModelUi() {
  if (!$('#providerList')) return;
  $('#addProviderBtn').addEventListener('click',()=>{ providerState.push({ id:`provider-${providerState.length+1}`, name:'', type:'openai-compatible', baseUrl:'', apiKey:'', defaultModel:'' }); renderProviders(); });
  $('#saveProvidersBtn').addEventListener('click',saveProviders);
  $('#providerList').addEventListener('click', e=>{ if(e.target.matches('.remove-provider')) { const card=e.target.closest('.provider-card'); const id=card.dataset.providerId; providerState=providerState.filter(x=>x.id!==id); card.remove(); updateActiveProviderOptions(); } });
  $('#activeProvider').addEventListener('change',()=>{ saveActiveModel(); $('#activeModel').innerHTML='<option value="">請先偵測模型</option>'; });
  $('#activeModel').addEventListener('change',saveActiveModel);
  $('#detectModelsBtn').addEventListener('click',detectModels);
  $('#runReviewBtn').addEventListener('click',runModelReview);
  loadProviders();
}
initModelUi();
