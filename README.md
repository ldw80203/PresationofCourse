# 歸零

企業倫理期末報告的互動網頁。影片、簡報、QR 投票和即時結果都在同一頁。角色與情節皆為虛構。

- `docs/`：網頁畫面，由 GitHub Pages 發布。
- `server.js`：收票程式。放在 Cloud Run，或雙擊 `啟動.cmd` 在本機執行（需要 Node.js 24）。
- `qa/`：測試。

投票不收集姓名或個人資料，票數只存在記憶體，關閉程式就會清除。

## 素材來源

- 人物與背景：OpenAI imagegen 生成。
- 配音與音效：ElevenLabs（elevenlabs.io）生成。
- QR 產生程式：`QRCode/`，授權見該資料夾的 LICENSE。
- 程式與文字協助：OpenAI Codex、Anthropic Claude，由組員選定與檢查。
