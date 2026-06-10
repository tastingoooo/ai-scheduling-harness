# FlexiSched AI：資訊圖表與視覺化架構說明
*(作業四：AI Harness 系統設計與分析 - 資訊圖表設計說明)*

本文件提供了 **FlexiSched AI** 系統的視覺化架構圖、工具鏈時序圖以及工作流管道圖的 Mermaid 原始碼，便於在 Markdown 檢視器中直接渲染，或作為繪製簡報、海報的基礎藍圖。

---

## 1. AI System Architecture (系統架構圖)
本圖展示了 LLM 系統控制器（LLM Controller）、短期記憶體（Short-term Memory）、長期記憶體/資料庫（Long-term DB/Memory）以及三個核心工具之間的資料流與互動關係。

```mermaid
graph TB
    %% 定義風格
    classDef llm fill:#4f46e5,stroke:#312e81,stroke-width:2px,color:#fff;
    classDef tool fill:#0d9488,stroke:#115e59,stroke-width:2px,color:#fff;
    classDef mem fill:#0284c7,stroke:#075985,stroke-width:2px,color:#fff;
    classDef user fill:#e11d48,stroke:#9f1239,stroke-width:2px,color:#fff;
    classDef engine fill:#d97706,stroke:#92400e,stroke-width:2px,color:#fff;

    %% 節點設計
    User([團體成員 / 管理員]):::user
    
    subgraph AI_Harness_Orchestrator [AI Harness 系統編排層]
        Controller[LLM Controller 系統控制器<br>Gemini 3.5 Flash]:::llm
        ChatHistory[(Short-term Memory<br>短期對話歷史記憶)]:::mem
    end

    subgraph Tools_APIs [API 工具層]
        Tool1[update_member_availability<br>更新空閒時間 API]:::tool
        Tool2[resolve_schedule_conflicts<br>約束排班優化 API]:::tool
        Tool3[propose_shift_swap<br>請假調班協商 API]:::tool
    end

    subgraph Storage_Engine [儲存與求解引擎層]
        DB[(System Database<br>成員/群體/排班資料庫)]:::mem
        Solver[Constraint Solver<br>分群約束滿足求解器]:::engine
    end

    %% 連線關係
    User -->|自然語言指令| Controller
    Controller <-->|讀寫對話上下文| ChatHistory
    Controller -->|Function Calling| Tool1
    Controller -->|Function Calling| Tool2
    Controller -->|Function Calling| Tool3

    Tool1 -->|寫入空閒資料| DB
    Tool2 -->|觸發求解與查詢班表| DB
    Tool3 -->|比對空閒與調班試算| DB

    DB <--> Solver
    
    Tool1 -.->|回傳結構化 JSON 結果| Controller
    Tool2 -.->|回傳衝突清單與班表| Controller
    Tool3 -.->|回傳推薦代班人名單| Controller

    Controller -->|自然語言排班回覆| User
```

---

## 2. Tool Chain / Function Calling Flow (工具鏈呼叫時序圖)
本圖展示了當一名成員（群體 A 的小明）提出請假調班需求時，系統內部的多步驟工具呼叫與資料傳遞時序。

```mermaid
sequenceDiagram
    autonumber
    actor User as 成員/管理員
    participant Controller as LLM Controller
    participant DB as 系統資料庫 (DB)
    participant Tool as swap_tool (propose_shift_swap)
    participant Solver as Constraint Solver

    User->>Controller: 「我是群體A的小明，我下週三下午要請假，幫我找人代班」
    Note over Controller: 意圖識別：請假調度需求<br/>解析參數：name=小明, time=下週三下午
    
    Controller->>DB: 查詢小明 ID 與其在該時段的排班 ID
    DB-->>Controller: 回傳: ID=mem_xiaoming, Group=GroupA, ShiftID=shift_102
    
    Note over Controller: 決策：呼叫調班工具尋找同群體代班人
    Controller->>Tool: propose_shift_swap(mem_xiaoming, shift_102, target_group="GroupA")
    
    Tool->>DB: 讀取所有 Group A 成員名單及其空閒時間矩陣
    DB-->>Tool: 回傳 Group A 成員資料與可用時段
    
    Tool->>Solver: 執行代班約束檢測（無重班、未達工時上限）
    Solver-->>Tool: 回傳可用且符合約束的名單（如：mem_xiaohua）
    
    Tool-->>Controller: 回傳代班方案 JSON: { "status": "success", "candidates": [{"id": "mem_xiaohua", "name": "小華"}] }
    
    Note over Controller: 決策：向用戶反饋方案，等待確認
    Controller-->>User: 「已經為您找到群體 A 的小華代班，他該時段有空且無衝突。您是否同意此調整？」
    
    User->>Controller: 「同意，請幫我更新」
    
    Note over Controller: 意圖識別：確認調整班表
    Controller->>DB: 更新排班表 (將 shift_102 負責人改為 mem_xiaohua)
    DB-->>Controller: 更新成功
    
    Controller-->>User: 「班表已更新完成！小華將在下週三下午幫您代班。」
```

---

## 3. Agent Workflow Pipeline (工作流決策管道圖)
本圖展示了 AI 系統編排（AI Harness）內部的核心狀態決策流。當接收到任何使用者訊息時，系統如何進行狀態遷移、意圖分流與錯誤處理。

```mermaid
graph TD
    classDef startEnd fill:#f43f5e,stroke:#be123c,stroke-width:2px,color:#fff;
    classDef process fill:#3b82f6,stroke:#1d4ed8,stroke-width:2px,color:#fff;
    classDef decision fill:#eab308,stroke:#a16207,stroke-width:2px,color:#fff;

    Start([接收使用者輸入]):::startEnd --> Route{意圖識別 / Intent Routing}:::decision
    
    %% 意圖分流 1
    Route -->|1. 回報空閒時間| UpdateAvail[呼叫 update_member_availability]:::process
    UpdateAvail --> DBUpdate1[(更新 DB 中的空閒時間)]:::process
    DBUpdate1 --> RenderSchedule[重新渲染並計算排班]:::process
    RenderSchedule --> GenerateReply1[生成排班更新確認訊息]:::process
    
    %% 意圖分流 2
    Route -->|2. 申請請假與調班| CheckShift[查詢該成員該時段是否有班]:::process
    CheckShift --> ShiftExists{是否有班? }:::decision
    ShiftExists -->|No| RejectRequest[回覆: 您該時段本來就沒有值班]:::process
    ShiftExists -->|Yes| RunSwapTool[呼叫 propose_shift_swap 尋找代班人]:::process
    
    RunSwapTool --> CheckCandidates{是否有合適代班人? }:::decision
    CheckCandidates -->|No| AskCrossGroup[詢問管理員是否開啟跨群體代班]:::process
    AskCrossGroup --> CrossAllowed{是否允許跨群體? }:::decision
    CrossAllowed -->|Yes| RunSwapTool2[重新尋找跨群體代班人]:::process
    CrossAllowed -->|No| FailReply[回覆: 當前無人可代班，需人工協調]:::process
    
    CheckCandidates -->|Yes| ProposeSwap[生成自然語言代班方案並請求確認]:::process
    ProposeSwap --> UserConfirm{使用者確認同意? }:::decision
    UserConfirm -->|Yes| UpdateDBShift[(更新 DB 班表負責人)]:::process
    UserConfirm -->|No| CancelSwap[取消調班，保留原班表]:::process
    
    UpdateDBShift --> SuccessReply[回覆: 調班成功，發送通知]:::process
    
    %% 匯總輸出
    GenerateReply1 --> End([發送回覆並結束本輪對話]):::startEnd
    RejectRequest --> End
    FailReply --> End
    SuccessReply --> End
    CancelSwap --> End
```
