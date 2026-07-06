# AI 使用揭露與倫理自檢工具

這是一套可離線執行、資料只留在瀏覽器本機的單頁式 Web 專案。它提供：

- 文件使用情境、AI 工具名稱與用途盤點
- 六項學術倫理／作者責任自檢與即時完整度
- 可編輯的繁體中文與英文 AI 使用揭露聲明
- 一鍵複製、Markdown 匯出、瀏覽器列印或儲存 PDF
- 內建「請 AI 複核揭露內容」提示詞
- localStorage 自動暫存；不需後端、不需登入、不會傳送資料

## 快速啟動

### 方式 A：直接開啟

以瀏覽器開啟 `index.html` 即可使用。

### 方式 B：用 VS Code Live Server

1. 安裝 VS Code 擴充功能 **Live Server**。
2. 開啟本資料夾。
3. 對 `index.html` 按右鍵，選擇 **Open with Live Server**。

### 方式 C：Python 本機伺服器

```powershell
cd ai-disclosure-tool
python -m http.server 8080
```

再以瀏覽器開啟：

```text
http://localhost:8080
```

## 專案結構

```text
ai-disclosure-tool/
├─ index.html      # 頁面結構與無障礙語意
├─ styles.css      # 響應式介面與列印樣式
├─ app.js          # 表單狀態、聲明生成、匯出、localStorage
└─ README.md       # 操作與部署說明
```

## 部署到 GitHub Pages

1. 建立新的 GitHub repository，例如 `ai-disclosure-tool`。
2. 將四個檔案上傳到 repository 根目錄。
3. 到 **Settings → Pages**。
4. Source 選擇 **Deploy from a branch**，Branch 選擇 `main`、資料夾選擇 `/ (root)`。
5. 儲存後，GitHub 會提供公開網址。

## 可自行擴充的方向

- 在 `app.js` 的 `useCases` 與 `ethics` 陣列中增加用途與倫理檢核條目。
- 串接學校或期刊規範資料庫，根據選擇的期刊產生更精準模板。
- 加入 JSON 匯入／匯出，讓使用者跨裝置帶走草稿。
- 加上後端與帳號系統時，需另行設計資料保護、權限與隱私政策。

## 注意事項

本工具產生的是可編輯草稿，而非任何期刊、學校或研究倫理委員會的正式政策。作者仍必須依其所屬單位與投稿目標的規範自行確認。

---

# 模型服務串接（雲端與落地部署）

> 此功能從 v2 起需要 Node.js 後端，請**不要再直接雙擊 `index.html`**。請透過 `npm start` 啟動，讓 API Key 不會暴露給瀏覽器。

## 新增的功能

- **雲端模型**：支援 OpenAI 相容 API 的 `/models` 與 `/chat/completions` 格式，例如 OpenAI 相容服務、OpenRouter，以及其他提供相同介面的模型平台。
- **落地／本機模型**：支援 Ollama 的 `/api/tags` 與 `/api/chat` 格式；也可新增 OpenAI 相容類型連到本機 LM Studio 伺服器。
- **模型清單自動偵測**：按下「偵測模型」後，系統會向服務端取得模型名稱與 ID，列入下拉選單。
- **模型複核**：選擇服務與模型後，可直接要求模型複核目前產生的 AI 使用揭露。
- **伺服器端金鑰儲存**：API Key 不會傳回前端；它只會寫入專案根目錄的 `config.json`。

## 安裝與啟動

先確認電腦已安裝 **Node.js 18 或更新版本**，再於專案資料夾執行：

```powershell
cd ai-disclosure-tool
npm install
npm start
```

開啟：

```text
http://localhost:8080
```

## `config.json` 設定範例

第一次啟動時，系統會自動建立 `config.json`。可用頁面「雲端／本機模型連線」區塊設定，也可以手動編輯：

```json
{
  "providers": [
    {
      "id": "ollama-local",
      "name": "Ollama（本機）",
      "type": "ollama",
      "baseUrl": "http://127.0.0.1:11434",
      "apiKey": "",
      "defaultModel": "qwen3:8b"
    },
    {
      "id": "cloud-provider",
      "name": "我的雲端模型服務",
      "type": "openai-compatible",
      "baseUrl": "https://服務網址/v1",
      "apiKey": "請填入你的金鑰",
      "defaultModel": "模型 ID"
    }
  ]
}
```

欄位說明：

- `type: "ollama"`：模型清單從 `http://主機:11434/api/tags` 取得。
- `type: "openai-compatible"`：模型清單從 `Base URL/models` 取得，對話從 `Base URL/chat/completions` 發送。
- `baseUrl`：OpenAI 相容服務通常要包含 `/v1`；Ollama 則不需要 `/v1`。
- `defaultModel`：可不填。填入後，偵測到該模型時會自動選取。

## 常見本機服務

### Ollama

先在另一個終端機執行：

```powershell
ollama serve
ollama pull qwen3:8b
```

頁面中新增或保留：

```text
服務類型：Ollama（本機）
Base URL：http://127.0.0.1:11434
API Key：留空
```

### LM Studio

在 LM Studio 啟動本機 API Server 後，通常設定為：

```text
服務類型：OpenAI 相容 API
Base URL：http://127.0.0.1:1234/v1
API Key：留空（除非您在 LM Studio 設定了金鑰）
```

## 金鑰安全注意事項

- `config.json` 是明文設定檔，因此已列入 `.gitignore`，**絕不可提交到 GitHub**。
- 瀏覽器畫面只會顯示「是否已儲存」與末四碼提示；後端不會把完整 API Key 回傳給前端。
- 目前此設計適合**個人電腦、內網或受控伺服器**。若部署到公開網站，請改用環境變數、金鑰保管服務、帳號權限、HTTPS、請求配額及伺服器端審計機制。
- 模型複核會把目前揭露聲明送到你選定的服務；雲端服務請遵守其資料與隱私條款。
