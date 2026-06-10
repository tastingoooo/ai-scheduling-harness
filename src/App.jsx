import React, { useState, useEffect } from 'react';
import { 
  Bot, 
  Calendar, 
  Users, 
  CheckCircle, 
  AlertTriangle, 
  RefreshCw, 
  Send, 
  FileText, 
  Copy, 
  Network, 
  Plus, 
  Trash2, 
  Info,
  Clock,
  ArrowRight,
  Database,
  Sliders,
  ChevronRight,
  Sparkles,
  Layers
} from 'lucide-react';

// Default initial groups
const DEFAULT_GROUPS = [
  { id: 'GroupA', name: '群體 A' },
  { id: 'GroupB', name: '群體 B' }
];

// Pre-populated default team members
const DEFAULT_MEMBERS = [
  { id: 'mem_1', name: '小明', group: 'GroupA', availability: '週二下午, 週五上午', slots: [{day: 2, period: 'afternoon'}, {day: 5, period: 'morning'}] },
  { id: 'mem_2', name: '小華', group: 'GroupA', availability: '週三下午, 週五下午, 週六全天', slots: [{day: 3, period: 'afternoon'}, {day: 5, period: 'afternoon'}, {day: 6, period: 'morning'}, {day: 6, period: 'afternoon'}, {day: 6, period: 'night'}] },
  { id: 'mem_3', name: '小紅', group: 'GroupA', availability: '週一上午, 週四下午', slots: [{day: 1, period: 'morning'}, {day: 4, period: 'afternoon'}] },
  { id: 'mem_4', name: '小強', group: 'GroupA', availability: '週二上午, 週四上午', slots: [{day: 2, period: 'morning'}, {day: 4, period: 'morning'}] },
  
  { id: 'mem_5', name: '大華', group: 'GroupB', availability: '週一下午, 週三上午', slots: [{day: 1, period: 'afternoon'}, {day: 3, period: 'morning'}] },
  { id: 'mem_6', name: '大白', group: 'GroupB', availability: '週二下午, 週四下午', slots: [{day: 2, period: 'afternoon'}, {day: 4, period: 'afternoon'}] },
  { id: 'mem_7', name: '大黑', group: 'GroupB', availability: '週三下午, 週五晚上', slots: [{day: 3, period: 'afternoon'}, {day: 5, period: 'night'}] },
  { id: 'mem_8', name: '大綠', group: 'GroupB', availability: '週四晚上, 週六下午', slots: [{day: 4, period: 'night'}, {day: 6, period: 'afternoon'}] }
];

// Weekly Shifts Template (Monday-Sunday, 3 periods: Morning, Afternoon, Night)
const DAYS = ['週一', '週二', '週三', '週四', '週五', '週六', '週日'];
const PERIODS = [
  { id: 'morning', name: '上午班 (09:00 - 13:00)' },
  { id: 'afternoon', name: '下午班 (13:00 - 17:00)' },
  { id: 'night', name: '晚上班 (17:00 - 21:00)' }
];

const DEFAULT_SHIFTS = {
  '0-morning': { memberId: 'mem_3', group: 'GroupA' },
  '0-afternoon': { memberId: 'mem_5', group: 'GroupB' },
  '1-morning': { memberId: 'mem_4', group: 'GroupA' },
  '1-afternoon': { memberId: 'mem_1', group: 'GroupA' },
  '2-morning': { memberId: 'mem_5', group: 'GroupB' },
  '2-afternoon': { memberId: 'mem_2', group: 'GroupA' }, 
  '3-morning': { memberId: 'mem_4', group: 'GroupA' },
  '3-afternoon': { memberId: 'mem_6', group: 'GroupB' },
  '4-morning': { memberId: 'mem_1', group: 'GroupA' },
  '4-afternoon': null, 
  '5-afternoon': { memberId: 'mem_8', group: 'GroupB' }
};

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard'); // dashboard, architecture, documents
  
  // LocalStorage-backed state initialization
  const [groups, setGroups] = useState(() => {
    const saved = localStorage.getItem('flexi_groups');
    return saved ? JSON.parse(saved) : DEFAULT_GROUPS;
  });

  const [members, setMembers] = useState(() => {
    const saved = localStorage.getItem('flexi_members');
    return saved ? JSON.parse(saved) : DEFAULT_MEMBERS;
  });

  const [shifts, setShifts] = useState(() => {
    const saved = localStorage.getItem('flexi_shifts');
    return saved ? JSON.parse(saved) : DEFAULT_SHIFTS;
  });

  const [activeGroup, setActiveGroup] = useState('All'); // All or specific group ID
  
  // Group Form State
  const [newGroupName, setNewGroupName] = useState('');

  // Member Form State
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberGroup, setNewMemberGroup] = useState('GroupA');
  const [newMemberAvail, setNewMemberAvail] = useState('');

  // AI Console State
  const [chatInput, setChatInput] = useState('');
  const [chatLog, setChatLog] = useState([
    { 
      sender: 'ai', 
      text: '您好！我是 FlexiSched AI 排班助理。\n\n💡【資料儲存說明】：本網頁原型的資料已綁定於您的瀏覽器 **localStorage**（本機快取）。您新增/刪除的群體、成員與班表更新都會持久保存，重新整理網頁亦不會遺失！\n\n您可以向我輸入空閒時間，或者提交請假調度請求！例如點選下方推薦指令進行模擬：',
      isWelcome: true 
    }
  ]);
  const [harnessStep, setHarnessStep] = useState(null); // idle, parsing, tool_call, tool_response, final_reply
  const [currentScenario, setCurrentScenario] = useState(null); // active simulated scenario state
  const [isProcessing, setIsProcessing] = useState(false);

  // Markdown Document state
  const [docType, setDocType] = useState('report'); // report, infographic, log
  const [copiedText, setCopiedText] = useState(false);

  // Sync state to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem('flexi_groups', JSON.stringify(groups));
  }, [groups]);

  useEffect(() => {
    localStorage.setItem('flexi_members', JSON.stringify(members));
  }, [members]);

  useEffect(() => {
    localStorage.setItem('flexi_shifts', JSON.stringify(shifts));
  }, [shifts]);

  // Adjust newMemberGroup default value if groups list changes
  useEffect(() => {
    if (groups.length > 0 && !groups.some(g => g.id === newMemberGroup)) {
      setNewMemberGroup(groups[0].id);
    }
  }, [groups]);

  // Pre-set Scenarios for AI simulation
  const SCENARIOS = [
    {
      id: 'avail_update',
      title: '🙋‍♂️ 回報空閒時間 (小華)',
      prompt: '我是群體 A 的小華，我星期五下午及星期六整天有空，幫我登記一下。',
      steps: [
        {
          type: 'thought',
          text: '使用者身分識別：mem_2 (小華)，群體：GroupA。\n意圖識別：回報空閒時間 (Update Availability)。\n策略：解析時間段，並呼叫 update_member_availability 工具寫入資料庫。'
        },
        {
          type: 'tool_call',
          name: 'update_member_availability',
          args: {
            member_id: 'mem_2',
            action_type: 'set_available',
            time_slots: [
              { day_of_week: 5, period: 'afternoon' },
              { day_of_week: 6, period: 'morning' },
              { day_of_week: 6, period: 'afternoon' },
              { day_of_week: 6, period: 'night' }
            ]
          }
        },
        {
          type: 'tool_response',
          data: { status: 'success', member_name: '小華', slots_added: 4 }
        },
        {
          type: 'thought',
          text: '工具執行成功。已在資料庫中為小華新增星期五下午、星期六全天的空閒規則。產生自然語言確認訊息給使用者。'
        },
        {
          type: 'ai',
          text: '小華你好！已成功為您更新空閒時間。我已將您在 **星期五下午** 及 **星期六全天** 的狀態註記為「有空」。排班求解器在進行後續排班優化時，將會優先分派您在這些時段值班！'
        }
      ],
      effects: () => {
        setMembers(prev => prev.map(m => {
          if (m.id === 'mem_2') {
            return {
              ...m,
              availability: '週三下午, 週五下午, 週六全天 (已更新)',
              slots: [...m.slots, { day: 5, period: 'afternoon' }, { day: 6, period: 'morning' }, { day: 6, period: 'afternoon' }, { day: 6, period: 'night' }]
            };
          }
          return m;
        }));
      }
    },
    {
      id: 'leave_request',
      title: '🤕 申請請假調班 (小明)',
      prompt: '我是群體 A 的小明，我星期二下午臨時要請假，幫我看看能不能找人代班。',
      steps: [
        {
          type: 'thought',
          text: '使用者識別：mem_1 (小明)，群體：GroupA。\n意圖識別：請假與代班調度 (Request Leave & Find Swap)。\n策略：\n1. 查詢資料庫確認小明在週二下午是否有值班。\n2. 呼叫 propose_shift_swap 尋找同群體 A 的合規代班人。'
        },
        {
          type: 'tool_call',
          name: 'propose_shift_swap',
          args: {
            requesting_member_id: 'mem_1',
            shift_id: '1-afternoon', 
            target_group_id: 'GroupA'
          }
        },
        {
          type: 'tool_response',
          data: { 
            status: 'success', 
            candidates: [
              { id: 'mem_2', name: '小華', group: 'GroupA', reason: '週二下午有空，且該週值班數未達上限，無排班衝突' }
            ] 
          }
        },
        {
          type: 'thought',
          text: '尋找到合適代班人：小華 (同屬 Group A)。\n產生排班調度建議並呈報，等待確認。'
        },
        {
          type: 'ai',
          text: '小明你好！經查詢您在 **週二下午 (13:00 - 17:00)** 有排班。系統分析同屬 **群體 A** 的成員後，發現 **小華** 在週二下午有空，且他代班後符合每週工時上限與無衝突原則。\n\n您是否同意由小華代班並更新班表？',
          actionRequired: 'confirm_swap',
          actionArgs: { shiftId: '1-afternoon', oldMemberId: 'mem_1', newMemberId: 'mem_2', newMemberName: '小華' }
        }
      ]
    },
    {
      id: 'cross_group_alert',
      title: '⚠️ 跨群體調班警告 (大華)',
      prompt: '我是群體 B 的大華，我星期三上午要請假，請幫我排其他人代班。',
      steps: [
        {
          type: 'thought',
          text: '使用者識別：mem_5 (大華)，群體：GroupB。\n意圖識別：請假與代班調度。\n策略：\n1. 確認大華週三上午值班 (2-morning)。\n2. 呼叫 propose_shift_swap 優先在群體 B 尋找代班人。'
        },
        {
          type: 'tool_call',
          name: 'propose_shift_swap',
          args: {
            requesting_member_id: 'mem_5',
            shift_id: '2-morning',
            target_group_id: 'GroupB'
          }
        },
        {
          type: 'tool_response',
          data: { 
            status: 'no_candidates', 
            message: '群體 B 內所有在此時段有空的成員皆已排班，無符合約束之同群體代班人。' 
          }
        },
        {
          type: 'thought',
          text: '群體 B 內無合適代班人。擴大搜索範圍至跨群體支援。\n發現群體 A 的小紅在週三上午有空。\n決策：向使用者（管理員）發出跨群體調班警告，並請求授權是否開啟跨群體備援機制。'
        },
        {
          type: 'ai',
          text: '⚠️ **調度警告**：大華您好，您週三上午有班。但系統檢測到 **群體 B 在該時段無任何人有空代班**！\n\n不過，系統發現 **群體 A 的小紅** 在該時段有空且無衝突。由於這涉及跨群體支援，需要管理員特別授權。是否同意允許跨群體調度，由小紅前來代班？',
          actionRequired: 'confirm_cross_swap',
          actionArgs: { shiftId: '2-morning', oldMemberId: 'mem_5', newMemberId: 'mem_3', newMemberName: '小紅(支援)' }
        }
      ]
    },
    {
      id: 'solver_run',
      title: '⚙️ 運行分群排班演算法',
      prompt: '請幫我跑一次分群排班求解器，自動填滿這週的空缺班次。',
      steps: [
        {
          type: 'thought',
          text: '使用者意圖：自動排班優化 (Trigger CSP Scheduler)。\n策略：呼叫 resolve_schedule_conflicts 工具，對目前排班週期內的所有群體進行分群約束求解。'
        },
        {
          type: 'tool_call',
          name: 'resolve_schedule_conflicts',
          args: {
            schedule_period_id: 'current_week',
            target_group_ids: ['GroupA', 'GroupB'],
            allow_cross_group_backup: false
          }
        },
        {
          type: 'tool_response',
          data: { 
            status: 'success', 
            resolved_shifts: [
              { id: '2-morning', memberId: 'mem_5', group: 'GroupB' },
              { id: '4-afternoon', memberId: 'mem_2', group: 'GroupA' },
              { id: '5-afternoon', memberId: 'mem_8', group: 'GroupB' },
              { id: '1-morning', memberId: 'mem_4', group: 'GroupA' }
            ],
            conflicts_resolved: 2,
            unfilled_slots: 0
          }
        },
        {
          type: 'thought',
          text: '求解成功。系統已完成週排班的最佳化配置，無任何空班或群體約束違規。將結果報告給使用者。'
        },
        {
          type: 'ai',
          text: '✨ **排班演算法執行完成**！\n排班求解器已依據「成員空閒時間」及「群體隔離約束」完成排班優化：\n1. 自動填補了 **週五下午** 等空缺班次。\n2. 排班過程中解決了 2 處潛在的重班衝突。\n3. 所有班次已排滿，無空班。您可以查看左側排班表獲取最新班表！'
        }
      ],
      effects: () => {
        setShifts(prev => ({
          ...prev,
          '4-afternoon': { memberId: 'mem_2', group: 'GroupA' }, 
        }));
      }
    }
  ];

  // Run Simulated Scenario Steps
  const handleScenarioSelect = (scenario) => {
    if (isProcessing) return;
    setIsProcessing(true);
    setChatLog([{ sender: 'user', text: scenario.prompt }]);
    setCurrentScenario(scenario);
    setHarnessStep('parsing');
    
    let stepIdx = 0;
    
    const runNextStep = () => {
      if (stepIdx >= scenario.steps.length) {
        setIsProcessing(false);
        if (scenario.effects) {
          scenario.effects();
        }
        return;
      }
      
      const step = scenario.steps[stepIdx];
      setHarnessStep(step.type);
      
      setChatLog(prev => [...prev, step]);
      stepIdx++;
      
      setTimeout(runNextStep, 1500); 
    };
    
    setTimeout(runNextStep, 800);
  };

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!chatInput.trim() || isProcessing) return;
    
    const text = chatInput;
    setChatLog(prev => [...prev, { sender: 'user', text }]);
    setChatInput('');
    setIsProcessing(true);
    setHarnessStep('parsing');

    setTimeout(() => {
      setHarnessStep('thought');
      setChatLog(prev => [...prev, { 
        type: 'thought', 
        text: '解析自訂輸入意圖...\n偵測到未知或模糊的排班請求。決定向使用者發送詢問以澄清具體時間或群體身分。' 
      }]);
      
      setTimeout(() => {
        setHarnessStep('ai');
        setChatLog(prev => [...prev, { 
          sender: 'ai', 
          text: `收到您的訊息：「${text}」\n\n（原型模擬說明：由於這是自訂輸入，您可以選擇右側的「推薦指令情境」來體驗完整的 Function Calling、分群約束檢查以及排班表的即時變更！）` 
        }]);
        setIsProcessing(false);
        setHarnessStep(null);
      }, 1000);
    }, 1000);
  };

  const handleConfirmAction = (args) => {
    setShifts(prev => ({
      ...prev,
      [args.shiftId]: { memberId: args.newMemberId, group: members.find(m => m.id === args.newMemberId)?.group || 'GroupA' }
    }));
    
    setChatLog(prev => [...prev, {
      sender: 'ai',
      text: `✅ **調班確認成功**！資料庫已更新。**${args.newMemberName}** 將代替原有值班人員負責該時段。排班表已同步更新。`
    }]);
    
    setCurrentScenario(null);
  };

  // Group Management: Add Group
  const handleAddGroup = (e) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    
    const newGroupId = `Group_${Date.now()}`;
    const newG = {
      id: newGroupId,
      name: newGroupName.trim()
    };
    
    setGroups(prev => [...prev, newG]);
    setNewGroupName('');
  };

  // Group Management: Delete Group with Confirm
  const handleDeleteGroup = (id) => {
    const groupName = groups.find(g => g.id === id)?.name || id;
    const isConfirmed = window.confirm(`⚠️ 確定要刪除群體「${groupName}」嗎？\n\n注意：屬於此群體的成員將會失去群體關聯！`);
    
    if (isConfirmed) {
      setGroups(prev => prev.filter(g => g.id !== id));
      
      setMembers(prev => prev.map(m => {
        if (m.group === id) {
          return { ...m, group: '' };
        }
        return m;
      }));
      
      setShifts(prev => {
        const updated = { ...prev };
        Object.keys(updated).forEach(key => {
          if (updated[key] && updated[key].group === id) {
            updated[key] = null; 
          }
        });
        return updated;
      });

      if (activeGroup === id) {
        setActiveGroup('All');
      }
    }
  };

  // Add Member
  const handleAddMember = (e) => {
    e.preventDefault();
    if (!newMemberName.trim()) return;
    const newId = `mem_${Date.now()}`;
    const newM = {
      id: newId,
      name: newMemberName,
      group: newMemberGroup,
      availability: newMemberAvail || '未設定',
      slots: []
    };
    setMembers(prev => [...prev, newM]);
    setNewMemberName('');
    setNewMemberAvail('');
  };

  // Delete Member
  const handleDeleteMember = (id) => {
    setMembers(prev => prev.filter(m => m.id !== id));
    setShifts(prev => {
      const updated = { ...prev };
      Object.keys(updated).forEach(key => {
        if (updated[key] && updated[key].memberId === id) {
          updated[key] = null;
        }
      });
      return updated;
    });
  };

  const getShiftForSlot = (dayIndex, periodId) => {
    const key = `${dayIndex}-${periodId}`;
    const shift = shifts[key];
    if (!shift) return null;
    const member = members.find(m => m.id === shift.memberId);
    return member ? { ...shift, memberName: member.name } : null;
  };

  return (
    <div className="container" style={{ fontFamily: 'var(--font-sans)', height: '100vh', display: 'flex', flexDirection: 'column', gap: '1rem', padding: '1rem', overflow: 'hidden' }}>
      
      {/* Decorative Top Navbar */}
      <header className="glass glass-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem 1.5rem', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{ background: 'linear-gradient(135deg, var(--primary) 0%, var(--accent) 100%)', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '38px', height: '38px' }}>
            <Bot size={20} color="#fff" />
          </div>
          <div>
            <h1 className="title-gradient" style={{ fontSize: '1.25rem', margin: 0, fontWeight: 700, lineHeight: 1.2 }}>FlexiSched AI</h1>
            <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', margin: 0 }}>自主分群排班與請假調度系統 (作業四專用)</p>
          </div>
        </div>

        <nav style={{ display: 'flex', gap: '0.5rem' }}>
          <button 
            className={`btn-secondary ${activeTab === 'dashboard' ? 'glass-active' : ''}`}
            onClick={() => setActiveTab('dashboard')}
            style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}
          >
            <Calendar size={14} /> 排班與 Agent 模擬
          </button>
          <button 
            className={`btn-secondary ${activeTab === 'architecture' ? 'glass-active' : ''}`}
            onClick={() => setActiveTab('architecture')}
            style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}
          >
            <Network size={14} /> 系統架構與工具鏈
          </button>
          <button 
            className={`btn-secondary ${activeTab === 'documents' ? 'glass-active' : ''}`}
            onClick={() => setActiveTab('documents')}
            style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}
          >
            <FileText size={14} /> 書面報告與日誌
          </button>
        </nav>
      </header>

      {/* Main Content Area - Full screen height distribution */}
      <main style={{ flex: 1, overflow: 'hidden' }}>
        
        {/* TAB 1: DASHBOARD & SIMULATOR */}
        {activeTab === 'dashboard' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 2.15fr 1.5fr', gap: '1rem', height: '100%', alignItems: 'stretch' }}>
            
            {/* Left Column: Group & Member Management */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', height: '100%', overflow: 'hidden' }}>
              
              {/* Group Management */}
              <div className="glass glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', flexShrink: 0, padding: '1rem' }}>
                <h2 style={{ fontSize: '1rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0 }}>
                  <Layers size={16} color="var(--accent)" /> 群體管理 ({groups.length})
                </h2>

                <form onSubmit={handleAddGroup} style={{ display: 'flex', gap: '0.4rem' }}>
                  <input 
                    type="text" 
                    placeholder="輸入新群體名稱" 
                    value={newGroupName} 
                    onChange={e => setNewGroupName(e.target.value)}
                    style={{ padding: '0.35rem 0.5rem', fontSize: '0.75rem', flex: 1 }}
                  />
                  <button type="submit" style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem', whiteSpace: 'nowrap' }}>
                    新增
                  </button>
                </form>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', maxHeight: '75px', overflowY: 'auto' }}>
                  {groups.map(g => (
                    <div 
                      key={g.id} 
                      style={{ 
                        display: 'inline-flex', 
                        alignItems: 'center', 
                        gap: '0.35rem', 
                        background: 'rgba(255,255,255,0.04)', 
                        border: '1px solid var(--border-glass)', 
                        padding: '0.2rem 0.4rem', 
                        borderRadius: '4px',
                        fontSize: '0.7rem'
                      }}
                    >
                      <span>{g.name}</span>
                      <button 
                        type="button" 
                        onClick={() => handleDeleteGroup(g.id)}
                        style={{ background: 'transparent', border: 'none', padding: 0, cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                      >
                        <Trash2 size={11} color="var(--danger)" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Members Management */}
              <div className="glass glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', flex: 1, overflow: 'hidden', padding: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h2 style={{ fontSize: '1rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0 }}>
                    <Users size={16} color="var(--primary)" /> 成員管理 ({members.length}人)
                  </h2>
                  
                  <select 
                    value={activeGroup} 
                    onChange={e => setActiveGroup(e.target.value)}
                    style={{ width: 'auto', padding: '0.15rem 0.35rem', fontSize: '0.7rem', borderRadius: '4px' }}
                  >
                    <option value="All">全部群體</option>
                    {groups.map(g => (
                      <option key={g.id} value={g.id}>{g.name}</option>
                    ))}
                    <option value="">無群體</option>
                  </select>
                </div>

                <form onSubmit={handleAddMember} style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', padding: '0.5rem', border: '1px solid var(--border-glass)', borderRadius: '6px', background: 'rgba(0,0,0,0.15)' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '0.4rem' }}>
                    <input 
                      type="text" 
                      placeholder="姓名" 
                      value={newMemberName} 
                      onChange={e => setNewMemberName(e.target.value)} 
                      style={{ padding: '0.35rem 0.5rem', fontSize: '0.75rem' }}
                    />
                    <select 
                      value={newMemberGroup} 
                      onChange={e => setNewMemberGroup(e.target.value)}
                      style={{ padding: '0.35rem 0.5rem', fontSize: '0.75rem' }}
                    >
                      {groups.map(g => (
                        <option key={g.id} value={g.id}>{g.name}</option>
                      ))}
                      <option value="">無所屬</option>
                    </select>
                  </div>
                  <input 
                    type="text" 
                    placeholder="空閒描述 (例如: 週三下午)" 
                    value={newMemberAvail} 
                    onChange={e => setNewMemberAvail(e.target.value)}
                    style={{ padding: '0.35rem 0.5rem', fontSize: '0.75rem' }}
                  />
                  <button type="submit" style={{ padding: '0.35rem', fontSize: '0.75rem', width: '100%' }}>
                    <Plus size={12} /> 新增成員
                  </button>
                </form>

                {/* Members List - Auto scrolls inside Card */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', flex: 1, overflowY: 'auto', paddingRight: '0.2rem' }}>
                  {members
                    .filter(m => activeGroup === 'All' || m.group === activeGroup)
                    .map(m => {
                      const groupName = groups.find(g => g.id === m.group)?.name || '無群體';
                      return (
                        <div 
                          key={m.id} 
                          className="glass" 
                          style={{ 
                            padding: '0.5rem 0.6rem', 
                            display: 'flex', 
                            justifyContent: 'space-between', 
                            alignItems: 'center', 
                            background: m.group === 'GroupA' ? 'rgba(99,102,241,0.03)' : m.group === 'GroupB' ? 'rgba(16,185,129,0.03)' : 'rgba(255,255,255,0.01)', 
                            borderColor: 'rgba(255,255,255,0.03)' 
                          }}
                        >
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                              <span style={{ fontWeight: 600, fontSize: '0.8rem' }}>{m.name}</span>
                              <span className={`badge ${m.group === 'GroupA' ? 'badge-primary' : m.group === 'GroupB' ? 'badge-secondary' : 'badge-accent'}`} style={{ fontSize: '0.55rem', padding: '0.05rem 0.25rem' }}>
                                {groupName}
                              </span>
                            </div>
                            <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: '0.1rem' }}>
                              空閒: {m.availability}
                            </div>
                          </div>
                          <button 
                            className="btn-danger" 
                            onClick={() => handleDeleteMember(m.id)}
                            style={{ padding: '0.2rem', borderRadius: '4px', background: 'transparent' }}
                          >
                            <Trash2 size={12} color="var(--text-muted)" />
                          </button>
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>

            {/* Center Column: Interactive Shift Grid */}
            <div className="glass glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', height: '100%', overflow: 'hidden', padding: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
                <h2 style={{ fontSize: '1rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0 }}>
                  <Calendar size={16} color="var(--primary)" /> 本週排班表 (分群約束)
                </h2>
                <button 
                  className="btn-secondary"
                  onClick={() => {
                    if (window.confirm("確定要重置排班表與成員資料嗎？這將會恢復到預設範例。")) {
                      localStorage.clear();
                      setGroups(DEFAULT_GROUPS);
                      setMembers(DEFAULT_MEMBERS);
                      setShifts(DEFAULT_SHIFTS);
                      setChatLog([{ 
                        sender: 'ai', 
                        text: '資料已成功重置為範例設定！' 
                      }]);
                    }
                  }}
                  style={{ padding: '0.25rem 0.5rem', fontSize: '0.7rem' }}
                >
                  還原範例
                </button>
              </div>

              {/* Schedule Grid Parent Container - Scrolls on overflow */}
              <div style={{ flex: 1, overflow: 'auto', border: '1px solid var(--border-glass)', borderRadius: '10px' }}>
                <div className="schedule-grid" style={{ minWidth: '650px', background: 'rgba(0,0,0,0.2)' }}>
                  {/* Header Row */}
                  <div className="schedule-header" style={{ background: '#0a0f1d', padding: '0.75rem 0.5rem', fontSize: '0.8rem' }}>時段</div>
                  {DAYS.map((day, i) => (
                    <div key={i} className="schedule-header" style={{ background: '#0a0f1d', padding: '0.75rem 0.5rem', fontSize: '0.8rem' }}>{day}</div>
                  ))}

                  {/* Grid Rows */}
                  {PERIODS.map((period) => (
                    <React.Fragment key={period.id}>
                      {/* Left Header Cell */}
                      <div className="schedule-member-col" style={{ fontSize: '0.7rem', borderBottom: '1px solid var(--border-glass)', background: 'rgba(10,15,29,0.9)', padding: '0.5rem' }}>
                        <div>
                          <div style={{ fontWeight: 600 }}>{period.name.split(' ')[0]}</div>
                          <div style={{ fontSize: '0.6rem', color: 'var(--text-muted)' }}>{period.name.split(' ')[1]}</div>
                        </div>
                      </div>

                      {/* Day Cells */}
                      {DAYS.map((day, dayIndex) => {
                        const shift = getShiftForSlot(dayIndex, period.id);
                        const groupObj = shift ? groups.find(g => g.id === shift.group) : null;
                        const groupLabel = groupObj ? groupObj.name : 'A';
                        
                        return (
                          <div key={dayIndex} className="schedule-cell" style={{ padding: '0.5rem' }}>
                            {shift ? (
                              <div className={`shift-slot`} style={{
                                margin: 0,
                                padding: '0.35rem 0.4rem',
                                background: shift.group === 'GroupA' ? 'rgba(14, 165, 233, 0.15)' : shift.group === 'GroupB' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(139, 92, 246, 0.15)',
                                color: shift.group === 'GroupA' ? '#7dd3fc' : shift.group === 'GroupB' ? '#6ee7b7' : '#c4b5fd',
                                border: shift.group === 'GroupA' ? '1px solid rgba(14, 165, 233, 0.25)' : shift.group === 'GroupB' ? '1px solid rgba(16, 185, 129, 0.25)' : '1px solid rgba(139, 92, 246, 0.25)'
                              }}>
                                <div style={{ fontWeight: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem' }}>
                                  <span>{shift.memberName}</span>
                                  <span style={{ fontSize: '0.55rem', opacity: 0.8 }}>
                                    {groupLabel.replace('群體 ', '')}
                                  </span>
                                </div>
                                <div style={{ fontSize: '0.6rem', opacity: 0.7 }}>
                                  {period.id === 'morning' ? '早班' : period.id === 'afternoon' ? '午班' : '晚班'}
                                </div>
                              </div>
                            ) : (
                              <div className="shift-slot shift-empty" style={{ height: '42px', margin: 0, fontSize: '0.7rem' }}>
                                <span>空缺</span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Column: AI Console & Orchestrator - Fits Page Height */}
            <div className="glass glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', height: '100%', overflow: 'hidden', padding: '1rem' }}>
              <h2 style={{ fontSize: '1rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0, flexShrink: 0 }}>
                <Bot size={16} color="var(--primary)" className="animate-pulse-slow" /> AI Harness 控制器
              </h2>

              {/* Preset Scenarios Buttons */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', flexShrink: 0 }}>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>推薦測試指令 (點擊模擬)：</span>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '0.3rem' }}>
                  {SCENARIOS.map(sc => (
                    <button
                      key={sc.id}
                      className="btn-secondary"
                      onClick={() => handleScenarioSelect(sc)}
                      disabled={isProcessing}
                      style={{ 
                        justifyContent: 'flex-start', 
                        fontSize: '0.7rem', 
                        padding: '0.4rem 0.6rem', 
                        textAlign: 'left',
                        background: 'rgba(255, 255, 255, 0.02)',
                        borderColor: currentScenario?.id === sc.id ? 'var(--primary)' : 'var(--border-glass)'
                      }}
                    >
                      {sc.title}
                    </button>
                  ))}
                </div>
              </div>

              {/* Chat Output Area - Auto scrolls to fit 100% remaining height */}
              <div 
                style={{ 
                  flex: 1, 
                  border: '1px solid var(--border-glass)', 
                  borderRadius: '10px', 
                  background: 'rgba(10, 15, 30, 0.45)', 
                  padding: '0.75rem', 
                  overflowY: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.6rem',
                  fontSize: '0.75rem'
                }}
              >
                {chatLog.map((msg, i) => (
                  <div 
                    key={i} 
                    style={{ 
                      display: 'flex', 
                      flexDirection: 'column',
                      alignItems: msg.sender === 'user' ? 'flex-end' : 'flex-start',
                      width: '100%'
                    }}
                  >
                    {msg.type === 'thought' && (
                      <div style={{ width: '100%', background: 'rgba(139, 92, 246, 0.06)', borderLeft: '3px solid var(--accent)', padding: '0.4rem 0.6rem', borderRadius: '4px', color: '#c4b5fd', margin: '0.2rem 0', fontFamily: 'monospace', fontSize: '0.7rem', whiteSpace: 'pre-line' }}>
                        <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.25rem', marginBottom: '0.25rem' }}>
                          <Sparkles size={11} /> Agent Thought (推理步驟)
                        </div>
                        {msg.text}
                      </div>
                    )}

                    {msg.type === 'tool_call' && (
                      <div style={{ width: '100%', background: 'rgba(245, 158, 11, 0.06)', borderLeft: '3px solid var(--warning)', padding: '0.4rem 0.6rem', borderRadius: '4px', color: '#fde047', margin: '0.2rem 0', fontFamily: 'monospace', fontSize: '0.7rem' }}>
                        <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.25rem', marginBottom: '0.25rem' }}>
                          <Sliders size={11} /> Tool Call (工具呼叫)
                        </div>
                        <strong>{msg.name}</strong>({JSON.stringify(msg.args, null, 2)})
                      </div>
                    )}

                    {msg.type === 'tool_response' && (
                      <div style={{ width: '100%', background: 'rgba(16, 185, 129, 0.06)', borderLeft: '3px solid var(--secondary)', padding: '0.4rem 0.6rem', borderRadius: '4px', color: '#6ee7b7', margin: '0.2rem 0', fontFamily: 'monospace', fontSize: '0.7rem' }}>
                        <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.25rem', marginBottom: '0.25rem' }}>
                          <Database size={11} /> Tool Response (工具回傳)
                        </div>
                        {JSON.stringify(msg.data, null, 2)}
                      </div>
                    )}

                    {msg.sender === 'user' && (
                      <div style={{ background: 'var(--primary)', color: '#fff', padding: '0.5rem 0.7rem', borderRadius: '10px 10px 2px 10px', maxWidth: '85%' }}>
                        {msg.text}
                      </div>
                    )}

                    {msg.sender === 'ai' && (
                      <div style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.02)', color: '#fff', padding: '0.5rem 0.7rem', borderRadius: '10px 10px 10px 2px', maxWidth: '85%', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                        <div style={{ whiteSpace: 'pre-line' }}>{msg.text}</div>
                        
                        {msg.actionRequired && (
                          <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.35rem' }}>
                            <button 
                              onClick={() => handleConfirmAction(msg.actionArgs)}
                              style={{ padding: '0.25rem 0.5rem', fontSize: '0.65rem' }}
                            >
                              同意並更新班表
                            </button>
                            <button 
                              className="btn-secondary"
                              onClick={() => {
                                setChatLog(prev => [...prev, { sender: 'ai', text: '已取消該次代班調整。原班表保持不變。' }]);
                                setCurrentScenario(null);
                              }}
                              style={{ padding: '0.25rem 0.5rem', fontSize: '0.65rem' }}
                            >
                              拒絕
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Execution Pipeline Status */}
              <div 
                style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'space-between', 
                  padding: '0.4rem 0.6rem', 
                  background: 'rgba(0,0,0,0.25)', 
                  border: '1px solid var(--border-glass)', 
                  borderRadius: '6px',
                  fontSize: '0.65rem',
                  flexShrink: 0
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.2rem', color: 'var(--text-secondary)' }}>
                  <Clock size={11} /> Pipeline:
                </span>
                <div style={{ display: 'flex', gap: '0.2rem', alignItems: 'center' }}>
                  <span style={{ color: harnessStep === 'parsing' ? 'var(--primary)' : 'var(--text-muted)', fontWeight: harnessStep === 'parsing' ? '600' : '400' }}>解析中</span>
                  <ChevronRight size={8} color="var(--text-muted)" />
                  <span style={{ color: harnessStep === 'tool_call' ? 'var(--warning)' : 'var(--text-muted)', fontWeight: harnessStep === 'tool_call' ? '600' : '400' }}>工具</span>
                  <ChevronRight size={8} color="var(--text-muted)" />
                  <span style={{ color: harnessStep === 'tool_response' ? 'var(--secondary)' : 'var(--text-muted)', fontWeight: harnessStep === 'tool_response' ? '600' : '400' }}>寫入</span>
                  <ChevronRight size={8} color="var(--text-muted)" />
                  <span style={{ color: harnessStep === 'ai' ? '#fff' : 'var(--text-muted)', fontWeight: harnessStep === 'ai' ? '600' : '400' }}>回覆</span>
                </div>
              </div>

              {/* Manual Input form */}
              <form onSubmit={handleSendMessage} style={{ display: 'flex', gap: '0.4rem', flexShrink: 0 }}>
                <input 
                  type="text" 
                  placeholder={isProcessing ? 'AI 正在推理中...' : '輸入指令...'}
                  value={chatInput}
                  onChange={e => setChatInput(e.target.value)}
                  disabled={isProcessing}
                  style={{ flex: 1, fontSize: '0.8rem', padding: '0.5rem 0.75rem' }}
                />
                <button type="submit" disabled={isProcessing} style={{ padding: '0.5rem 0.75rem' }}>
                  <Send size={12} />
                </button>
              </form>
            </div>
          </div>
        )}

        {/* TAB 2: SYSTEM ARCHITECTURE VISUALIZATION */}
        {activeTab === 'architecture' && (
          <div style={{ display: 'grid', gridTemplateColumns: '3fr 2fr', gap: '1rem', height: '100%', alignItems: 'stretch' }}>
            
            {/* Visual Orchestration Flow */}
            <div className="glass glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', height: '100%', overflow: 'hidden' }}>
              <h2 style={{ fontSize: '1.1rem', color: 'var(--text-primary)', margin: 0, flexShrink: 0 }}>AI Harness 系統架構與資料流 (Interactive Infographic)</h2>
              
              <div 
                style={{ 
                  flex: 1,
                  display: 'flex', 
                  flexDirection: 'column', 
                  gap: '1rem', 
                  padding: '1.5rem', 
                  background: 'rgba(15,23,42,0.4)', 
                  border: '1px solid var(--border-glass)',
                  borderRadius: '12px',
                  alignItems: 'center',
                  position: 'relative',
                  overflowY: 'auto'
                }}
              >
                {/* Layer 1: User */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.25rem', width: '100%' }}>
                  <div style={{ background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: '10px', padding: '0.5rem 1rem', textAlign: 'center', width: '180px' }}>
                    <div style={{ fontSize: '0.6rem', color: '#fca5a5', fontWeight: 600 }}>USER LAYER</div>
                    <div style={{ fontSize: '0.8rem', fontWeight: 600 }}>成員與管理員</div>
                  </div>
                  <div style={{ height: '20px', width: '2px', background: 'linear-gradient(to bottom, rgba(239,68,68,0.5), var(--primary))' }}></div>
                </div>

                {/* Layer 2: LLM System Controller */}
                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', position: 'relative' }}>
                  
                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    <div style={{ background: 'rgba(2, 132, 199, 0.12)', border: '1px solid rgba(2, 132, 199, 0.3)', borderRadius: '10px', padding: '0.5rem 0.75rem', width: '130px', textAlign: 'center' }}>
                      <div style={{ fontSize: '0.6rem', color: '#7dd3fc', fontWeight: 600 }}>SHORT-TERM MEMORY</div>
                      <div style={{ fontSize: '0.75rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.2rem', justifyContent: 'center' }}>
                        <Database size={11} /> 對話歷史記憶
                      </div>
                    </div>
                    <div style={{ width: '15px', height: '2px', background: 'var(--primary)', opacity: 0.5 }}></div>
                  </div>

                  <div style={{ background: 'rgba(79, 70, 229, 0.15)', border: '2px solid var(--primary)', borderRadius: '12px', padding: '0.75rem 1.5rem', textAlign: 'center', width: '200px', boxShadow: '0 0 15px rgba(99, 102, 241, 0.2)' }}>
                    <div style={{ fontSize: '0.65rem', color: '#c7d2fe', fontWeight: 600 }}>SYSTEM CONTROLLER</div>
                    <div style={{ fontSize: '0.9rem', fontWeight: 700, margin: '0.1rem 0', display: 'flex', alignItems: 'center', gap: '0.4rem', justifyContent: 'center' }}>
                      <Bot size={18} className="animate-pulse-slow" /> LLM Orchestrator
                    </div>
                    <div style={{ fontSize: '0.65rem', color: 'var(--text-secondary)' }}>(Gemini 3.5 Flash)</div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    <div style={{ width: '15px', height: '2px', background: 'var(--primary)', opacity: 0.5 }}></div>
                    <div style={{ background: 'rgba(16, 185, 129, 0.12)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: '10px', padding: '0.5rem 0.75rem', width: '130px', textAlign: 'center' }}>
                      <div style={{ fontSize: '0.65rem', color: '#6ee7b7', fontWeight: 600 }}>LONG-TERM DATABASE</div>
                      <div style={{ fontSize: '0.75rem', fontWeight: 600 }}>成員與排班規則</div>
                    </div>
                  </div>

                </div>

                <div style={{ height: '20px', width: '2px', background: 'linear-gradient(to bottom, var(--primary), var(--secondary))' }}></div>

                {/* Layer 3: Function Calling Gateway */}
                <div style={{ border: '1px dashed var(--border-glass)', borderRadius: '10px', padding: '0.75rem', width: '100%', background: 'rgba(0,0,0,0.1)' }}>
                  <div style={{ textAlign: 'center', fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: '0.5rem', fontWeight: 600 }}>
                    FUNCTION CALLING / API GATEWAY
                  </div>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem' }}>
                    <div style={{ background: 'rgba(13, 148, 136, 0.12)', border: '1px solid rgba(13, 148, 136, 0.3)', borderRadius: '6px', padding: '0.5rem', textAlign: 'center' }}>
                      <div style={{ fontSize: '0.7rem', fontWeight: 600, color: '#2dd4bf', marginBottom: '0.1rem' }}>1. 空閒更新工具</div>
                      <div style={{ fontSize: '0.6rem', color: 'var(--text-secondary)', fontFamily: 'monospace' }}>update_member_availability</div>
                    </div>

                    <div style={{ background: 'rgba(217, 119, 6, 0.12)', border: '1px solid rgba(217, 119, 6, 0.3)', borderRadius: '6px', padding: '0.5rem', textAlign: 'center' }}>
                      <div style={{ fontSize: '0.7rem', fontWeight: 600, color: '#fbbf24', marginBottom: '0.1rem' }}>2. 分群排班求解器</div>
                      <div style={{ fontSize: '0.6rem', color: 'var(--text-secondary)', fontFamily: 'monospace' }}>resolve_schedule_conflicts</div>
                    </div>

                    <div style={{ background: 'rgba(139, 92, 246, 0.12)', border: '1px solid rgba(139, 92, 246, 0.3)', borderRadius: '6px', padding: '0.5rem', textAlign: 'center' }}>
                      <div style={{ fontSize: '0.7rem', fontWeight: 600, color: '#c4b5fd', marginBottom: '0.1rem' }}>3. 請假協商調班</div>
                      <div style={{ fontSize: '0.6rem', color: 'var(--text-secondary)', fontFamily: 'monospace' }}>propose_shift_swap</div>
                    </div>
                  </div>
                </div>

                <div style={{ height: '20px', width: '2px', background: 'linear-gradient(to bottom, var(--secondary), var(--accent))' }}></div>

                {/* Layer 4: Constraint Solver */}
                <div style={{ background: 'rgba(217, 119, 6, 0.15)', border: '2px dashed #fbbf24', borderRadius: '10px', padding: '0.5rem 1.5rem', textAlign: 'center', width: '240px' }}>
                  <div style={{ fontSize: '0.6rem', color: '#fcd34d', fontWeight: 600 }}>CONSTRAINT SOLVER ENGINE</div>
                  <div style={{ fontSize: '0.8rem', fontWeight: 700 }}>分群排班約束滿足求解器 (CSP Solver)</div>
                </div>

              </div>
            </div>

            {/* Right Column: API Schemas / Tools Specification */}
            <div className="glass glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', height: '100%', overflow: 'hidden' }}>
              <h2 style={{ fontSize: '1.1rem', color: 'var(--text-primary)', margin: 0, flexShrink: 0 }}>核心 API 工具設計說明</h2>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', flex: 1, overflowY: 'auto' }}>
                <div style={{ border: '1px solid var(--border-glass)', borderRadius: '8px', padding: '0.6rem', background: 'rgba(0,0,0,0.1)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <span className="badge badge-accent" style={{ fontSize: '0.55rem', padding: '0.05rem 0.2rem' }}>Tool 1</span>
                    <strong style={{ fontSize: '0.8rem' }}>update_member_availability</strong>
                  </div>
                  <p style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                    負責將 LLM 解析非結構化自然語言獲得的時間段規則，寫入資料庫對應成員的可用/不可用時間。
                  </p>
                  <pre style={{ fontSize: '0.6rem', marginTop: '0.4rem', padding: '0.4rem' }}>
{`// 參數範例
{
  "member_id": "mem_xiaoming",
  "action_type": "set_unavailable",
  "time_slots": [
    { "date": "2026-06-17", "period": "afternoon" }
  ]
}`}
                  </pre>
                </div>

                <div style={{ border: '1px solid var(--border-glass)', borderRadius: '8px', padding: '0.6rem', background: 'rgba(0,0,0,0.1)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <span className="badge badge-accent" style={{ fontSize: '0.55rem', padding: '0.05rem 0.2rem' }}>Tool 2</span>
                    <strong style={{ fontSize: '0.8rem' }}>resolve_schedule_conflicts</strong>
                  </div>
                  <p style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                    觸發排班求解。會依據指定群體 ID 過濾成員，比對工時限制、重複班次等硬性約束，自動解出無衝突班表。
                  </p>
                  <pre style={{ fontSize: '0.6rem', marginTop: '0.4rem', padding: '0.4rem' }}>
{`// 參數範例
{
  "schedule_period_id": "cycle_w24",
  "target_group_ids": ["GroupA", "GroupB"],
  "allow_cross_group_backup": false
}`}
                  </pre>
                </div>

                <div style={{ border: '1px solid var(--border-glass)', borderRadius: '8px', padding: '0.6rem', background: 'rgba(0,0,0,0.1)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <span className="badge badge-accent" style={{ fontSize: '0.55rem', padding: '0.05rem 0.2rem' }}>Tool 3</span>
                    <strong style={{ fontSize: '0.8rem' }}>propose_shift_swap</strong>
                  </div>
                  <p style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                    為請假人尋找代班方案。優先篩選同群體且在該時段無班且有空的成員；若同群體無解則根據設定拋出跨群體調用提示。
                  </p>
                  <pre style={{ fontSize: '0.6rem', marginTop: '0.4rem', padding: '0.4rem' }}>
{`// 參數範例
{
  "requesting_member_id": "mem_xiaoming",
  "shift_id": "shift_102",
  "target_group_id": "GroupA"
}`}
                  </pre>
                </div>
              </div>
            </div>

          </div>
        )}

        {/* TAB 3: DOCUMENT HUB */}
        {activeTab === 'documents' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 3.8fr', gap: '1rem', height: '100%', alignItems: 'stretch' }}>
            
            {/* File List / Navigation */}
            <div className="glass glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', height: '100%', padding: '1rem' }}>
              <h2 style={{ fontSize: '1rem', color: 'var(--text-primary)', marginBottom: '0.25rem' }}>作業必交檔案清單</h2>
              
              <button 
                className={`btn-secondary ${docType === 'report' ? 'glass-active' : ''}`}
                onClick={() => setDocType('report')}
                style={{ justifyContent: 'flex-start', fontSize: '0.8rem', padding: '0.5rem' }}
              >
                <FileText size={14} /> 1. 書面報告 (report.md)
              </button>
              <button 
                className={`btn-secondary ${docType === 'infographic' ? 'glass-active' : ''}`}
                onClick={() => setDocType('infographic')}
                style={{ justifyContent: 'flex-start', fontSize: '0.8rem', padding: '0.5rem' }}
              >
                <Network size={14} /> 2. 資訊圖表碼 (infographic.md)
              </button>
              <button 
                className={`btn-secondary ${docType === 'log' ? 'glass-active' : ''}`}
                onClick={() => setDocType('log')}
                style={{ justifyContent: 'flex-start', fontSize: '0.8rem', padding: '0.5rem' }}
              >
                <Clock size={14} /> 3. 開發日誌 (log.md)
              </button>

              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', borderTop: '1px solid var(--border-glass)', paddingTop: '0.5rem', marginTop: 'auto', lineHeight: '1.3' }}>
                <p>💡 **繳交提示**：</p>
                <p style={{ marginTop: '0.2rem' }}>這些檔案已同步生成於本機的 `C:\\Users\\user\\.gemini\\antigravity\\brain\\...` 目錄下。</p>
                <p style={{ marginTop: '0.2rem' }}>您可以點擊右側的「複製檔案內容」按鈕，快速貼上至您的書面報告 Word 或上傳系統中。</p>
              </div>
            </div>

            {/* Document Preview & Copy Area */}
            <div className="glass glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', height: '100%', padding: '1rem', overflow: 'hidden' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
                <h3 style={{ fontSize: '1rem', color: 'var(--text-primary)' }}>
                  {docType === 'report' ? '書面報告 (2-5頁)' : docType === 'infographic' ? '資訊圖表 (Mermaid 原始碼)' : '開發與設計日誌 (log.md)'}
                </h3>
                <button 
                  onClick={() => handleCopyToClipboard(docType === 'report' ? REPORT_CONTENT : docType === 'infographic' ? INFOGRAPHIC_CONTENT : LOG_CONTENT)}
                  style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem' }}
                >
                  <Copy size={12} /> {copiedText ? '已複製！' : '複製檔案內容'}
                </button>
              </div>

              <div 
                style={{ 
                  flex: 1, 
                  overflowY: 'auto', 
                  background: 'rgba(15,23,42,0.5)', 
                  border: '1px solid var(--border-glass)', 
                  borderRadius: '10px', 
                  padding: '1.25rem',
                  fontSize: '0.8rem',
                  lineHeight: '1.5',
                  fontFamily: 'monospace',
                  whiteSpace: 'pre-wrap',
                  color: '#e2e8f0'
                }}
              >
                {docType === 'report' ? REPORT_CONTENT : docType === 'infographic' ? INFOGRAPHIC_CONTENT : LOG_CONTENT}
              </div>
            </div>

          </div>
        )}

      </main>

      {/* Footer */}
      <footer style={{ textAlign: 'center', padding: '0.25rem 0', color: 'var(--text-muted)', fontSize: '0.7rem', borderTop: '1px solid var(--border-glass)', flexShrink: 0 }}>
        FlexiSched AI - AI Harness Scheduling System Controller © 2026. Designed for Homework 4.
      </footer>
    </div>
  );
}

// Inline Markdown Constants for direct copy
const REPORT_CONTENT = `# FlexiSched AI：自主分群排班與請假調度系統設計報告
*(作業四：AI Harness 系統設計與分析報告)*

## 一、 問題定義與應用背景
在許多中小型團體（如醫院護理組、餐飲店面、學生社團、專案小組，約 15-20 人）中，排班與請假調度是高頻且繁雜的任務。現有軟體在「非結構化空閒時間回報」、「分群調度邏輯」及「自動請假協商」上缺乏彈性。
FlexiSched AI 透過 LLM 控制器，結合 CSP 約束求解器，提供人性化對話介面，在符合分群約束（群體 A、B 技能隔離）的前提下，自動進行排班優化與協商調度。

## 二、 AI Harness 系統架構
本系統包含三層：
1. LLM System Controller (Gemini 3.5 Flash)
2. Memory (對話上下文短期記憶與組織成員/排班長期資料庫)
3. Tool Box (提供 update_member_availability, resolve_schedule_conflicts, propose_shift_swap 工具)

## 三、 三個核心 API / 工具設計
1. update_member_availability(member_id, action_type, time_slots): 解析自然語言並寫入空閒資料。
2. resolve_schedule_conflicts(schedule_period_id, target_group_ids, allow_cross_group_backup): 分群排班演算法。
3. propose_shift_swap(requesting_member_id, shift_id, target_group_id): 尋找合規的代班候選人。

## 四、 Agent 工作流程
採用 ReAct (Reasoning and Acting) 模式，將請假需求解析並路由至 propose_shift_swap 工具，並在同群體無解時，提示決策是否允許跨群體調班。

## 五、 系統評估方法
針對 LLM 語意解析、排班演算法、調班協商效果與端到端延遲等指標設定量化基準 (Benchmark)。`;

const INFOGRAPHIC_CONTENT = `# FlexiSched AI：視覺化架構與時序 Mermaid 原始碼

## 1. 系統架構圖 (Mermaid Code)
\`\`\`mermaid
graph TB
    User([團體成員 / 管理員]) -->|自然語言指令| Controller[LLM Controller 系統控制器]
    Controller -->|讀寫對話上下文| Memory[(短期對話歷史記憶)]
    Controller -->|Function Calling| Tools{工具箱}
    Tools -->|update_member_availability| DB[(成員與排班資料庫)]
    Tools -->|resolve_schedule_conflicts| DB
    Tools -->|propose_shift_swap| DB
    DB <--> Solver[Constraint Solver 分群求解器]
    Controller -->|自然語言回覆| User
\`\`\`

## 2. 工具鏈時序圖 (Mermaid Code)
\`\`\`mermaid
sequenceDiagram
    User->>Controller: 「我是群體A的小明，週二下午請假，幫我代班」
    Controller->>DB: 查詢小明排班 (1-afternoon)
    Controller->>Tools: propose_shift_swap(mem_1, 1-afternoon, GroupA)
    Tools->>DB: 查詢 Group A 成員空閒
    Tools->>Solver: 執行代班約束檢測
    Solver-->>Tools: 回傳小華合規
    Tools-->>Controller: 回傳小華代班方案
    Controller-->>User: 「小華可以在週二下午代班，是否確認？」
\`\`\`

## 3. 工作流決策管道圖
\`\`\`mermaid
graph TD
    Start([接收輸入]) --> Route{意圖識別}
    Route -->|請假| CheckShift[查詢值班狀態]
    CheckShift --> RunSwap[呼叫 propose_shift_swap]
    RunSwap --> Candidates{代班人? }
    Candidates -->|有| Propose[提示確認]
    Candidates -->|無| CrossGroup{跨群體支援? }
    CrossGroup -->|是| Propose
    CrossGroup -->|否| Fail[人工處理]
\`\`\`
`;

const LOG_CONTENT = `# FlexiSched AI：開發與設計歷程日誌 (log.md)

## 1. 系統設計迭代過程
- v1.0 基礎對話排班：LLM 直接排班，但因邏輯缺陷容易重班（幻覺問題）。
- v1.5 引進工具呼叫與 CSP 求解：LLM 轉為 Controller，將時間解析後交由後端演算法排班。
- v2.0 分群約束與多輪協商：引入群體隔離屬性 (Group A/B)，並在無代班人時，LLM 提示是否開啟跨群體支援。

## 2. 架構調整與設計決策
- 決策：排班計算交由專用工具 (Tool) 而非 LLM 直接生成，確保零硬性衝突。
- 決策：將時間解析為標準 JSON 格式（day_of_week, date, period）以便資料庫與演算法讀取。
- 決策：跨群體支援預設關閉，由 LLM 提示決策權，增強安全性。

## 3. 問題分析與修正
- 修正：LLM 在解析「下週三請假」時無法判斷具體日期。解決方案：在系統提示詞中動態注入「當前系統時間」，要求 LLM 計算具體 YYYY-MM-DD 日期寫入欄位。
`;
