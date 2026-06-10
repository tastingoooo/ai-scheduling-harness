# FlexiSched AI：自主分群排班與請假調度系統設計報告
*(作業四：AI Harness 系統設計與分析報告)*

## 一、 問題定義與應用背景

在許多中小型團體（如：醫院護理小組、餐飲門市、學生社團、專案開發團隊等，約 15-20 人）中，排班與調度通常是一項高度繁瑣且頻繁變動的任務。現有的排班軟體大多面臨以下痛點：
1. **輸入門檻高**：成員需登入複雜的排班系統，手動點選日曆來回報空閒時間，流程繁瑣，且難以表達複雜或非規律的空閒情況（例如：「星期二下午可以代班，但若星期一已經有班，星期二就不行」）。
2. **缺乏彈性的「分群」邏輯**：許多團隊內部會區分不同的工作群體（例如：群體 A 負責早班/技術開發，群體 B 負責晚班/客戶服務），兩群體的專業技能與工作時段不可隨意替代，現有軟體難以將分群約束完美融入自動排班中。
3. **請假與調度流程冗長**：當某人因臨時有事請假時，管理員需手動比對所有人空閒時間，或讓成員在 Line 群組中自行洗版協調，效率低落且容易產生衝突。

**FlexiSched AI** 旨在利用 LLM 作為系統控制器，結合排班求解演算法與群體約束，建立一個**對話式排班與調度代理人 (Orchestrated Scheduling Agent)**。團體成員只需以自然語言說出自己的空閒時間或請假/調班訴求（例如：「我是群體 A 的小明，我下週三下午要請假，可以幫我找人代班嗎？」），AI 即可自動解析意圖、呼叫對應工具，在符合分群約束的前提下，自動完成排班優化與協商調度。

---

## 二、 AI Harness 系統架構 (AI System Architecture)

本系統的架構設計如下圖所示，包含三個核心層級：LLM 控制器、短期與長期記憶體、以及工具箱 (Tools)。

```mermaid
graph TD
    User([團體成員 / 管理員]) -->|自然語言指令| Controller[LLM 系統控制器 (Gemini 3.5 Flash)]
    Controller -->|讀寫短期記憶| Memory[(短期記憶 - 對話上下文)]
    Controller -->|Tool Calling| Gateway{工具閘道器}
    
    Gateway -->|update_member_availability| DB[(系統資料庫)]
    Gateway -->|resolve_schedule_conflicts| DB
    Gateway -->|propose_shift_swap| DB
    
    DB --> Solver[Constraint Solver 分群求解器]
    Solver -->|排班結果與衝突清單| Gateway
    
    Controller -->|回覆自然語言調度方案| User
```

1.  **LLM 系統控制器 (System Controller)**：
    *   作為整個系統的核心大腦。負責接收非結構化輸入，分析使用者意圖，決定執行步驟，並透過 Function Calling 機制呼叫底層工具。
    *   在工具執行完畢後，LLM 負責將結構化的排班結果、衝突報告或調班方案，重新包裝成富有人性、清晰易懂的自然語言回覆給使用者。
2.  **記憶體系統 (Memory)**：
    *   **短期記憶 (Short-term Memory)**：使用狀態管理儲存對話歷史（Chat History），保留用戶在對話中的上下文。這在處理「請假調度」等多輪協商任務時至關重要（例如：AI 提出方案後，用戶回覆「那如果換成小華代班呢？」）。
    *   **長期記憶/資料庫 (Long-term Memory & DB)**：持久化儲存組織架構資料，包含成員名單（含所屬群體 A/B）、排班週期設定、已產生的排班表、以及解析後的成員空閒時間規則。
3.  **工具箱 (Tools / Functions)**：
    *   LLM 本身不擅長進行嚴謹的邏輯計算與約束排班，因此系統將排班邏輯、資料庫讀寫及衝突檢測封裝為 API，供 LLM 呼叫。

---

## 三、 工具設計說明 (Tool / Function Calling Design)

為了讓 LLM 能夠操作排班系統，我們設計了 3 個核心工具，並為其定義了嚴格的 JSON 參數結構。

### 1. `update_member_availability`
*   **功能描述**：將成員以自然語言描述的空閒時間或請假時間解析，並寫入/更新至資料庫。
*   **參數結構 (JSON Schema)**：
```json
{
  "name": "update_member_availability",
  "description": "更新成員的空閒或請假時間規則。將自然語言時間描述解析為結構化欄位寫入資料庫。",
  "parameters": {
    "type": "object",
    "properties": {
      "member_id": { "type": "string", "description": "成員的唯一 ID，例如: mem_001" },
      "action_type": { 
        "type": "string", 
        "enum": ["set_available", "set_unavailable"], 
        "description": "設定為可用時間(空閒)或不可用時間(請假)" 
      },
      "time_slots": {
        "type": "array",
        "description": "解析後的具體時間段列表",
        "items": {
          "type": "object",
          "properties": {
            "day_of_week": { "type": "integer", "description": "星期幾 (1-7，週一至週日)。若是特定日期，此欄位可省略。" },
            "date": { "type": "string", "format": "date", "description": "特定日期 (YYYY-MM-DD)，用於單次請假或臨時空閒。若為規律性時段，此欄位可省略。" },
            "period": { "type": "string", "enum": ["morning", "afternoon", "night", "full_day"], "description": "時段名稱" }
          },
          "required": ["period"]
        }
      }
    },
    "required": ["member_id", "action_type", "time_slots"]
  }
}
```

### 2. `resolve_schedule_conflicts`
*   **功能描述**：針對特定排班週期，執行約束滿足求解，檢測排班衝突（如：同時間重複排班、跨群體排班錯誤、未排滿時段等），並自動優化排班結果。
*   **參數結構 (JSON Schema)**：
```json
{
  "name": "resolve_schedule_conflicts",
  "description": "對指定排班週期執行分群約束排班求解。會自動比對群體限制與成員空閒時間，檢測衝突並重新分配最佳班表。",
  "parameters": {
    "type": "object",
    "properties": {
      "schedule_period_id": { "type": "string", "description": "排班週期 ID，如: cycle_2026_w24" },
      "target_group_ids": {
        "type": "array",
        "items": { "type": "string" },
        "description": "要進行排班求解的群體 ID 列表 (如 ['GroupA', 'GroupB'])。若為空，則預設求解所有群體。"
      },
      "allow_cross_group_backup": {
        "type": "boolean",
        "description": "當本群體成員不足以填滿班表時，是否允許跨群體調用成員支援。預設為 false。"
      }
    },
    "required": ["schedule_period_id"]
  }
}
```

### 3. `propose_shift_swap`
*   **功能描述**：針對某成員的請假或臨時調班申請，計算並推薦最佳的代班人選與調換路徑（支持多向調班）。
*   **參數結構 (JSON Schema)**：
```json
{
  "name": "propose_shift_swap",
  "description": "為指定成員在特定時段的請假或調班尋找最適合的代班人選，優先尋找同群體且無排班衝突的成員。",
  "parameters": {
    "type": "object",
    "properties": {
      "requesting_member_id": { "type": "string", "description": "申請請假或調班的成員 ID" },
      "shift_id": { "type": "string", "description": "要調出的排班時段 ID" },
      "target_group_id": { "type": "string", "description": "該班表時段所屬的群體（確保代班人具備對應技能/屬性）" },
      "preferred_swap_type": { 
        "type": "string", 
        "enum": ["direct_replace", "three_way_swap", "any"],
        "description": "偏好的調度方式：direct_replace (找一個有空的人直接代班)；three_way_swap (A調給B，B調給C，C調給A的三向交換)；any (任意合規方案)" 
      }
    },
    "required": ["requesting_member_id", "shift_id", "target_group_id"]
  }
}
```

---

## 四、 Agent 工作流程說明 (Agent Workflow & Orchestration)

FlexiSched AI 採用了基於 ReAct (Reasoning and Acting) 與狀態機的 Orchestration 流程。當成員提出「請假調度」需求時，Agent 的內部執行邏輯如下：

```mermaid
sequenceDiagram
    autonumber
    actor User as 成員/管理員
    participant Agent as LLM 控制器
    participant DB as 系統資料庫
    participant Tool as 調班工具 (propose_shift_swap)

    User->>Agent: 「我是群體A的小明，我下週三下午要請假，可以幫我調班嗎？」
    Note over Agent: 步驟 1: 意圖識別<br/>辨識出「請假調度」意圖
    Agent->>DB: 查詢小明的 member_id 與下週三(shift_id)的班表資訊
    DB-->>Agent: 回傳小明為 Group A, 週三下午有班 (shift_102)
    Note over Agent: 步驟 2: 決策與工具選擇<br/>選擇調用 propose_shift_swap 工具
    Agent->>Tool: propose_shift_swap(requesting_member_id: "mem_xiaoming", shift_id: "shift_102", target_group_id: "GroupA")
    Note over Tool: 步驟 3: 工具內部邏輯<br/>1. 篩選 Group A 成員<br/>2. 排除週三下午已排班的人<br/>3. 比對其他人的空閒矩陣<br/>4. 計算得出最優代班人 (小華)
    Tool-->>Agent: 回傳推薦方案: [小華 (Group A, 週三下午有空且無班)]
    Note over Agent: 步驟 4: 生成回覆與確認<br/>將結構化方案轉為自然語言
    Agent-->>User: 「小明你好，已經為您尋找代班方案。群體 A 的小華在下週三下午剛好有空，且代班後不會超過他的最高工時。您是否同意此代班調整？」
```

### 系統狀態遷移與決策點
1.  **意圖路由 (Intent Routing)**：
    *   若輸入包含「有空/可以值班/空閒」，路由至 **更新空閒時間流**。
    *   若輸入包含「請假/要出國/無法值班/幫我找人」，路由至 **請假調度流**。
2.  **約束驗證決策 (Constraint Checking Decision)**：
    *   在調度階段，工具會進行硬性約束檢測（同群體、每日不重班、不連班）與軟性約束檢測（週工時上限、代班意願）。
    *   若滿足所有約束，LLM 直接輸出方案並請求確認。
    *   若**無同群體成員可代班**，LLM 控制器會進入決策分歧點：詢問管理員是否開啟 `allow_cross_group_backup` 允許跨群體（例如調用群體 B 成員）代班，或是維持空缺。

---

## 五、 系統評估方法 (Evaluation Methodology)

為了確保 AI Harness 系統的穩定性與準確性，我們設計了三維度的評估架構，分別針對 LLM 解析能力、排班引擎效果與系統整體性能進行量化：

| 評估維度 | 評估指標 (Metrics) | 評估方法與資料來源 | 目標基準 (Benchmark) |
| :--- | :--- | :--- | :--- |
| **LLM 語意解析** | **意圖識別準確率 (Intent Accuracy)**<br>**時間實體解析率 (NER F1-Score)** | 使用一組人工標記的自然語言輸入測試集（如 100 句包含不同方言與口語的空閒表達），評估 LLM 解析出 JSON 的正確率。 | 意圖識別 > 98%<br>時間實體解析 > 95% |
| **排班演算法** | **班表覆蓋率 (Shift Coverage Rate)**<br>**衝突發生次數 (Conflict Count)** | 模擬 20 人在極端稀缺空閒下的排班場景，計算空班率，並檢測是否出現「跨群體排班」或「重複排班」等硬性衝突。 | 班表覆蓋率 > 90%<br>硬性衝突 = 0 |
| **調班協商效果** | **調度成功率 (Swap Success Rate)**<br>**平均對話輪數 (Average Turns)** | 設計模擬請假場景，評估 AI 是否能在 2 輪對話內提出合規的調度方案並完成資料庫更新。 | 調度成功率 > 85%<br>平均對話輪數 $\le$ 3 輪 |
| **系統效能** | **端到端延遲 (End-to-End Latency)** | 測量從使用者發送對話到 AI 回傳結果的總時間（含 LLM 兩次調用與資料庫查詢）。 | 平均延遲 < 2.5 秒 |
