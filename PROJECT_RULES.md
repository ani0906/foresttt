# PROJECT_RULES.md

本專案（Rainforest Canopy · 雨林生態探索）開發與 Agent 協作守則：

- **核心範圍**：僅修改 `source/src/` 底下的檔案與入口 UI HTML/CSS（如 `source/template.html`），嚴禁讀取或修改 `node_modules/` 與已打包的 HTML（如 `dev.html`、`index.html`）。
- **WebGPU 防爆原則**：不要刪除 pipeline 已綁定的 texture/sampler 資源（未使用者以 `* 0.` 保留引用），也不要讓任何實例 buffer 變成空陣列（需隱藏物件時改用 1 筆 dummy 資料或縮放設為 `0.001` 並移至 `y = -999` 視線外），避免 `Invalid BindGroup` 或繪製錯誤。
- **地形與物件貼合**：所有新增或修改的植物、石頭與建築，`y` 座標必須取樣最新（含河床下挖與平地混合後）的地形高度函式（`gy` / `gyMin` / `floorsAt`），並略微往下嵌入土中，避免浮空或斜坡底面懸空。
- **河床與水體原則**：挖深河床的 smoothstep 偏移須放在所有地形雜訊計算的最後一步（並搭配高度遮罩避免誤削高處岩壁與拱門腳座）；水流著色需搭配河道距離遮罩（`gm.g`）與表面法向量（`normal.y`）過濾，避免水色爬上垂直岩壁或因高程差斷水。
- **驗證流程**：每次修改程式碼後，必須執行 `npm run build:dev`（PowerShell 若擋 `npm.ps1` 可用 `npm.cmd run build:dev`）確認無編譯錯誤。
- **場景現況紀錄**：主河道中央段、陽光光影、小地圖與鹿群／飛鳥視覺已穩定，後續調整以局部擴充為主，不要大幅重寫。
