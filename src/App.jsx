import { useState, useEffect, useReducer } from "react";

const FONTS_LINK = "https://fonts.googleapis.com/css2?family=DM+Serif+Display&family=DM+Sans:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap";

// ─── State Management ───
const initialState = {
  monthlyIncome: 0,
  incomeInput: "",
  autoSaveRate: 10,
  totalSaved: 0,
  saveHistory: [],
  netWorthAssets: [],
  netWorthLiabilities: [],
  pendingPurchases: [],
  completedPurchases: [],
  habits: [
    { id: 1, name: "Review budget", icon: "📊", streak: 0, lastDone: null, frequency: "daily" },
    { id: 2, name: "No impulse buys", icon: "🛑", streak: 0, lastDone: null, frequency: "daily" },
    { id: 3, name: "Track expenses", icon: "📝", streak: 0, lastDone: null, frequency: "daily" },
    { id: 4, name: "Read finance article", icon: "📖", streak: 0, lastDone: null, frequency: "daily" },
    { id: 5, name: "Pack lunch", icon: "🥗", streak: 0, lastDone: null, frequency: "daily" },
  ],
  activeTab: "dashboard",
};

function reducer(state, action) {
  switch (action.type) {
    case "SET_INCOME_INPUT":
      return { ...state, incomeInput: action.value };
    case "SAVE_INCOME": {
      const income = parseFloat(state.incomeInput);
      if (isNaN(income) || income <= 0) return state;
      const saveAmount = (income * state.autoSaveRate) / 100;
      return {
        ...state,
        monthlyIncome: income,
        totalSaved: state.totalSaved + saveAmount,
        saveHistory: [
          { date: new Date().toISOString(), income, saved: saveAmount, rate: state.autoSaveRate },
          ...state.saveHistory,
        ].slice(0, 24),
        incomeInput: "",
      };
    }
    case "SET_SAVE_RATE":
      return { ...state, autoSaveRate: Math.min(50, Math.max(1, action.value)) };
    case "ADD_ASSET":
      return { ...state, netWorthAssets: [...state.netWorthAssets, action.item] };
    case "ADD_LIABILITY":
      return { ...state, netWorthLiabilities: [...state.netWorthLiabilities, action.item] };
    case "REMOVE_ASSET":
      return { ...state, netWorthAssets: state.netWorthAssets.filter((_, i) => i !== action.index) };
    case "REMOVE_LIABILITY":
      return { ...state, netWorthLiabilities: state.netWorthLiabilities.filter((_, i) => i !== action.index) };
    case "ADD_PENDING_PURCHASE":
      return {
        ...state,
        pendingPurchases: [
          { ...action.item, id: Date.now(), createdAt: new Date().toISOString() },
          ...state.pendingPurchases,
        ],
      };
    case "APPROVE_PURCHASE":
      return {
        ...state,
        pendingPurchases: state.pendingPurchases.filter((p) => p.id !== action.id),
        completedPurchases: [
          { ...state.pendingPurchases.find((p) => p.id === action.id), approvedAt: new Date().toISOString() },
          ...state.completedPurchases,
        ].slice(0, 20),
      };
    case "CANCEL_PURCHASE":
      return { ...state, pendingPurchases: state.pendingPurchases.filter((p) => p.id !== action.id) };
    case "TOGGLE_HABIT": {
      const today = new Date().toDateString();
      return {
        ...state,
        habits: state.habits.map((h) => {
          if (h.id !== action.id) return h;
          const wasToday = h.lastDone === today;
          if (wasToday) return { ...h, streak: Math.max(0, h.streak - 1), lastDone: null };
          return { ...h, streak: h.streak + 1, lastDone: today };
        }),
      };
    }
    case "SET_TAB":
      return { ...state, activeTab: action.tab };
    default:
      return state;
  }
}

// ─── Utility ───
const fmt = (n) => {
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
};

const fmtCurrency = (n) => `$${fmt(Math.abs(n))}${n < 0 ? " (deficit)" : ""}`;

function hoursRemaining(createdAt) {
  const diff = 24 * 60 * 60 * 1000 - (Date.now() - new Date(createdAt).getTime());
  if (diff <= 0) return 0;
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  return `${h}h ${m}m`;
}

function isUnlocked(createdAt) {
  return Date.now() - new Date(createdAt).getTime() >= 24 * 60 * 60 * 1000;
}

// ─── Components ───

function StatCard({ label, value, sub, accent = false, icon }) {
  return (
    <div style={{
      background: accent ? "linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)" : "rgba(255,255,255,0.02)",
      border: accent ? "1px solid rgba(212,175,55,0.3)" : "1px solid rgba(255,255,255,0.06)",
      borderRadius: 16,
      padding: "24px 28px",
      position: "relative",
      overflow: "hidden",
      transition: "all 0.3s ease",
    }}>
      {accent && <div style={{
        position: "absolute", top: 0, left: 0, right: 0, height: 2,
        background: "linear-gradient(90deg, transparent, #D4AF37, transparent)",
      }} />}
      <div style={{ fontSize: 13, color: "rgba(255,255,255,0.45)", fontWeight: 500, letterSpacing: "0.05em", textTransform: "uppercase", marginBottom: 8, display: "flex", alignItems: "center", gap: 8 }}>
        {icon && <span style={{ fontSize: 16 }}>{icon}</span>}
        {label}
      </div>
      <div style={{ fontFamily: "'DM Serif Display', serif", fontSize: 32, color: accent ? "#D4AF37" : "#fff", lineHeight: 1.1 }}>
        {value}
      </div>
      {sub && <div style={{ fontSize: 13, color: "rgba(255,255,255,0.35)", marginTop: 6 }}>{sub}</div>}
    </div>
  );
}

function ProgressRing({ percent, size = 80, strokeWidth = 6, color = "#D4AF37" }) {
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (percent / 100) * circ;
  return (
    <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={strokeWidth} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={strokeWidth}
        strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round"
        style={{ transition: "stroke-dashoffset 0.6s ease" }} />
      <text x={size / 2} y={size / 2} textAnchor="middle" dominantBaseline="central"
        style={{ transform: "rotate(90deg)", transformOrigin: "center", fontSize: 14, fontFamily: "'JetBrains Mono'", fill: "#fff", fontWeight: 500 }}>
        {Math.round(percent)}%
      </text>
    </svg>
  );
}

function TabButton({ active, onClick, children, icon }) {
  return (
    <button onClick={onClick} style={{
      background: active ? "rgba(212,175,55,0.12)" : "transparent",
      border: active ? "1px solid rgba(212,175,55,0.25)" : "1px solid transparent",
      borderRadius: 10, padding: "10px 18px", color: active ? "#D4AF37" : "rgba(255,255,255,0.45)",
      fontSize: 14, fontFamily: "'DM Sans'", fontWeight: 500, cursor: "pointer",
      transition: "all 0.25s ease", display: "flex", alignItems: "center", gap: 8,
    }}>
      <span style={{ fontSize: 16 }}>{icon}</span>
      <span style={{ display: "inline" }}>{children}</span>
    </button>
  );
}

function InputField({ value, onChange, placeholder, type = "text", style: s = {} }) {
  return (
    <input type={type} value={value} onChange={onChange} placeholder={placeholder}
      style={{
        background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)",
        borderRadius: 10, padding: "12px 16px", color: "#fff", fontSize: 15,
        fontFamily: "'DM Sans'", outline: "none", width: "100%", boxSizing: "border-box",
        transition: "border-color 0.2s", ...s,
      }}
      onFocus={(e) => (e.target.style.borderColor = "rgba(212,175,55,0.4)")}
      onBlur={(e) => (e.target.style.borderColor = "rgba(255,255,255,0.08)")}
    />
  );
}

function ActionButton({ onClick, children, variant = "primary", style: s = {} }) {
  const styles = {
    primary: { background: "linear-gradient(135deg, #D4AF37, #B8962E)", color: "#0a0a0f", fontWeight: 600 },
    secondary: { background: "rgba(255,255,255,0.06)", color: "#fff", fontWeight: 500 },
    danger: { background: "rgba(220,50,50,0.15)", color: "#e74c3c", fontWeight: 500 },
    success: { background: "rgba(46,204,113,0.15)", color: "#2ecc71", fontWeight: 500 },
  };
  return (
    <button onClick={onClick} style={{
      border: "none", borderRadius: 10, padding: "12px 20px", fontSize: 14,
      fontFamily: "'DM Sans'", cursor: "pointer", transition: "all 0.25s ease",
      ...styles[variant], ...s,
    }}>
      {children}
    </button>
  );
}

// ─── Tab Panels ───

function DashboardTab({ state, dispatch }) {
  const totalAssets = state.netWorthAssets.reduce((s, a) => s + a.value, 0);
  const totalLiabilities = state.netWorthLiabilities.reduce((s, a) => s + a.value, 0);
  const netWorth = totalAssets - totalLiabilities;
  const habitsToday = state.habits.filter((h) => h.lastDone === new Date().toDateString()).length;
  const habitPercent = (habitsToday / state.habits.length) * 100;
  const pendingCount = state.pendingPurchases.length;
  const savedFromWaiting = state.completedPurchases.length > 0
    ? state.pendingPurchases.reduce((s, p) => s + p.amount, 0) : 0;

  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16, marginBottom: 32 }}>
        <StatCard label="Total Saved" value={fmtCurrency(state.totalSaved)} sub={`${state.autoSaveRate}% auto-save rate`} accent icon="💰" />
        <StatCard label="Net Worth" value={fmtCurrency(netWorth)} sub={`${fmt(totalAssets)} assets · ${fmt(totalLiabilities)} debt`} icon="📈" />
        <StatCard label="Pending Buys" value={pendingCount} sub={pendingCount > 0 ? "Waiting 24h..." : "No impulse buys!"} icon="⏳" />
        <StatCard label="Habits Today" value={`${habitsToday}/${state.habits.length}`} sub={habitPercent === 100 ? "Perfect day! 🔥" : "Keep going!"} icon="✅" />
      </div>

      {/* Quick Auto-Save */}
      <div style={{
        background: "linear-gradient(135deg, rgba(212,175,55,0.08) 0%, rgba(26,26,46,0.5) 100%)",
        border: "1px solid rgba(212,175,55,0.15)", borderRadius: 16, padding: 28, marginBottom: 28,
      }}>
        <div style={{ fontSize: 18, fontFamily: "'DM Serif Display'", color: "#fff", marginBottom: 16 }}>
          Quick Auto-Save
        </div>
        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <InputField value={state.incomeInput} onChange={(e) => dispatch({ type: "SET_INCOME_INPUT", value: e.target.value })}
            placeholder="Enter income amount" type="number" style={{ flex: 1, minWidth: 180 }} />
          <div style={{
            display: "flex", alignItems: "center", gap: 8, background: "rgba(255,255,255,0.04)",
            borderRadius: 10, padding: "8px 14px", border: "1px solid rgba(255,255,255,0.08)",
          }}>
            <button onClick={() => dispatch({ type: "SET_SAVE_RATE", value: state.autoSaveRate - 1 })}
              style={{ background: "none", border: "none", color: "#D4AF37", fontSize: 18, cursor: "pointer", padding: "2px 6px" }}>−</button>
            <span style={{ fontFamily: "'JetBrains Mono'", color: "#D4AF37", fontSize: 16, minWidth: 40, textAlign: "center" }}>
              {state.autoSaveRate}%
            </span>
            <button onClick={() => dispatch({ type: "SET_SAVE_RATE", value: state.autoSaveRate + 1 })}
              style={{ background: "none", border: "none", color: "#D4AF37", fontSize: 18, cursor: "pointer", padding: "2px 6px" }}>+</button>
          </div>
          <ActionButton onClick={() => dispatch({ type: "SAVE_INCOME" })}>
            Save {state.incomeInput ? fmtCurrency(parseFloat(state.incomeInput) * state.autoSaveRate / 100) : "$0"}
          </ActionButton>
        </div>
        {state.incomeInput && parseFloat(state.incomeInput) > 0 && (
          <div style={{ marginTop: 14, fontSize: 13, color: "rgba(255,255,255,0.4)" }}>
            💡 You keep ${fmt(parseFloat(state.incomeInput) * (100 - state.autoSaveRate) / 100)} · Save ${fmt(parseFloat(state.incomeInput) * state.autoSaveRate / 100)} automatically
          </div>
        )}
      </div>

      {/* Habits Quick View */}
      <div style={{ fontSize: 18, fontFamily: "'DM Serif Display'", color: "#fff", marginBottom: 14 }}>Today's Habits</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10, marginBottom: 28 }}>
        {state.habits.map((h) => {
          const done = h.lastDone === new Date().toDateString();
          return (
            <button key={h.id} onClick={() => dispatch({ type: "TOGGLE_HABIT", id: h.id })} style={{
              background: done ? "rgba(46,204,113,0.1)" : "rgba(255,255,255,0.02)",
              border: done ? "1px solid rgba(46,204,113,0.25)" : "1px solid rgba(255,255,255,0.06)",
              borderRadius: 12, padding: "16px 14px", cursor: "pointer", textAlign: "center",
              transition: "all 0.25s ease",
            }}>
              <div style={{ fontSize: 24, marginBottom: 6 }}>{h.icon}</div>
              <div style={{ fontSize: 13, color: done ? "#2ecc71" : "rgba(255,255,255,0.5)", fontFamily: "'DM Sans'", fontWeight: 500 }}>
                {h.name}
              </div>
              <div style={{ fontSize: 11, color: "rgba(255,255,255,0.3)", marginTop: 4, fontFamily: "'JetBrains Mono'" }}>
                🔥 {h.streak}
              </div>
            </button>
          );
        })}
      </div>

      {/* Save History */}
      {state.saveHistory.length > 0 && (
        <>
          <div style={{ fontSize: 18, fontFamily: "'DM Serif Display'", color: "#fff", marginBottom: 14 }}>Recent Saves</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {state.saveHistory.slice(0, 5).map((s, i) => (
              <div key={i} style={{
                display: "flex", justifyContent: "space-between", alignItems: "center",
                padding: "14px 18px", background: "rgba(255,255,255,0.02)", borderRadius: 10,
                border: "1px solid rgba(255,255,255,0.04)",
              }}>
                <div>
                  <span style={{ color: "rgba(255,255,255,0.7)", fontSize: 14 }}>
                    Income: ${fmt(s.income)}
                  </span>
                  <span style={{ color: "rgba(255,255,255,0.25)", fontSize: 12, marginLeft: 12 }}>
                    {new Date(s.date).toLocaleDateString()}
                  </span>
                </div>
                <span style={{ color: "#2ecc71", fontFamily: "'JetBrains Mono'", fontSize: 14, fontWeight: 500 }}>
                  +${fmt(s.saved)}
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function NetWorthTab({ state, dispatch }) {
  const [assetName, setAssetName] = useState("");
  const [assetValue, setAssetValue] = useState("");
  const [liabName, setLiabName] = useState("");
  const [liabValue, setLiabValue] = useState("");

  const totalAssets = state.netWorthAssets.reduce((s, a) => s + a.value, 0);
  const totalLiabilities = state.netWorthLiabilities.reduce((s, a) => s + a.value, 0);
  const netWorth = totalAssets - totalLiabilities;
  const ratio = totalAssets > 0 ? ((totalAssets - totalLiabilities) / totalAssets) * 100 : 0;

  const addAsset = () => {
    const v = parseFloat(assetValue);
    if (!assetName.trim() || isNaN(v) || v <= 0) return;
    dispatch({ type: "ADD_ASSET", item: { name: assetName.trim(), value: v } });
    setAssetName(""); setAssetValue("");
  };
  const addLiab = () => {
    const v = parseFloat(liabValue);
    if (!liabName.trim() || isNaN(v) || v <= 0) return;
    dispatch({ type: "ADD_LIABILITY", item: { name: liabName.trim(), value: v } });
    setLiabName(""); setLiabValue("");
  };

  return (
    <div>
      {/* Net Worth Summary */}
      <div style={{
        display: "flex", alignItems: "center", gap: 32, padding: 32, marginBottom: 28,
        background: "linear-gradient(135deg, rgba(26,26,46,0.8) 0%, rgba(22,33,62,0.6) 100%)",
        border: "1px solid rgba(212,175,55,0.2)", borderRadius: 16, flexWrap: "wrap",
      }}>
        <ProgressRing percent={Math.max(0, Math.min(100, ratio))} size={100} strokeWidth={8} />
        <div>
          <div style={{ fontSize: 14, color: "rgba(255,255,255,0.4)", marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.05em" }}>Net Worth</div>
          <div style={{ fontFamily: "'DM Serif Display'", fontSize: 40, color: netWorth >= 0 ? "#D4AF37" : "#e74c3c" }}>
            {netWorth < 0 ? "−" : ""}${fmt(Math.abs(netWorth))}
          </div>
          <div style={{ fontSize: 13, color: "rgba(255,255,255,0.35)", marginTop: 4 }}>
            Equity ratio: {ratio.toFixed(1)}%
          </div>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
        {/* Assets */}
        <div>
          <div style={{ fontSize: 18, fontFamily: "'DM Serif Display'", color: "#2ecc71", marginBottom: 14 }}>
            Assets — ${fmt(totalAssets)}
          </div>
          <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
            <InputField value={assetName} onChange={(e) => setAssetName(e.target.value)} placeholder="Asset name" style={{ flex: 1, minWidth: 100 }} />
            <InputField value={assetValue} onChange={(e) => setAssetValue(e.target.value)} placeholder="Value" type="number" style={{ width: 110 }} />
            <ActionButton onClick={addAsset} variant="success" style={{ padding: "12px 16px" }}>+</ActionButton>
          </div>
          {state.netWorthAssets.map((a, i) => (
            <div key={i} style={{
              display: "flex", justifyContent: "space-between", alignItems: "center",
              padding: "12px 16px", background: "rgba(46,204,113,0.05)", borderRadius: 10,
              border: "1px solid rgba(46,204,113,0.1)", marginBottom: 8,
            }}>
              <span style={{ color: "rgba(255,255,255,0.7)", fontSize: 14 }}>{a.name}</span>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <span style={{ color: "#2ecc71", fontFamily: "'JetBrains Mono'", fontSize: 14 }}>${fmt(a.value)}</span>
                <button onClick={() => dispatch({ type: "REMOVE_ASSET", index: i })}
                  style={{ background: "none", border: "none", color: "rgba(255,255,255,0.2)", cursor: "pointer", fontSize: 16 }}>×</button>
              </div>
            </div>
          ))}
          {state.netWorthAssets.length === 0 && (
            <div style={{ padding: 24, textAlign: "center", color: "rgba(255,255,255,0.2)", fontSize: 13 }}>
              Add your first asset to start tracking
            </div>
          )}
        </div>

        {/* Liabilities */}
        <div>
          <div style={{ fontSize: 18, fontFamily: "'DM Serif Display'", color: "#e74c3c", marginBottom: 14 }}>
            Liabilities — ${fmt(totalLiabilities)}
          </div>
          <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
            <InputField value={liabName} onChange={(e) => setLiabName(e.target.value)} placeholder="Liability name" style={{ flex: 1, minWidth: 100 }} />
            <InputField value={liabValue} onChange={(e) => setLiabValue(e.target.value)} placeholder="Value" type="number" style={{ width: 110 }} />
            <ActionButton onClick={addLiab} variant="danger" style={{ padding: "12px 16px" }}>+</ActionButton>
          </div>
          {state.netWorthLiabilities.map((l, i) => (
            <div key={i} style={{
              display: "flex", justifyContent: "space-between", alignItems: "center",
              padding: "12px 16px", background: "rgba(220,50,50,0.05)", borderRadius: 10,
              border: "1px solid rgba(220,50,50,0.1)", marginBottom: 8,
            }}>
              <span style={{ color: "rgba(255,255,255,0.7)", fontSize: 14 }}>{l.name}</span>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <span style={{ color: "#e74c3c", fontFamily: "'JetBrains Mono'", fontSize: 14 }}>${fmt(l.value)}</span>
                <button onClick={() => dispatch({ type: "REMOVE_LIABILITY", index: i })}
                  style={{ background: "none", border: "none", color: "rgba(255,255,255,0.2)", cursor: "pointer", fontSize: 16 }}>×</button>
              </div>
            </div>
          ))}
          {state.netWorthLiabilities.length === 0 && (
            <div style={{ padding: 24, textAlign: "center", color: "rgba(255,255,255,0.2)", fontSize: 13 }}>
              No liabilities tracked yet
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function PurchaseWaitTab({ state, dispatch }) {
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 60000);
    return () => clearInterval(timer);
  }, []);

  const addPurchase = () => {
    const v = parseFloat(amount);
    if (!name.trim() || isNaN(v) || v <= 0) return;
    dispatch({ type: "ADD_PENDING_PURCHASE", item: { name: name.trim(), amount: v, reason: reason.trim() } });
    setName(""); setAmount(""); setReason("");
  };

  return (
    <div>
      <div style={{
        background: "linear-gradient(135deg, rgba(255,165,0,0.08) 0%, rgba(26,26,46,0.5) 100%)",
        border: "1px solid rgba(255,165,0,0.15)", borderRadius: 16, padding: 28, marginBottom: 28,
      }}>
        <div style={{ fontSize: 18, fontFamily: "'DM Serif Display'", color: "#fff", marginBottom: 6 }}>
          24-Hour Purchase Rule
        </div>
        <div style={{ fontSize: 14, color: "rgba(255,255,255,0.4)", marginBottom: 20, lineHeight: 1.6 }}>
          Before any significant purchase, log it here. You can only approve it after 24 hours — giving you time to decide if you truly need it.
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
          <InputField value={name} onChange={(e) => setName(e.target.value)} placeholder="What do you want to buy?" style={{ flex: 2, minWidth: 160 }} />
          <InputField value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount" type="number" style={{ width: 120 }} />
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <InputField value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why do you want this? (optional)" style={{ flex: 1 }} />
          <ActionButton onClick={addPurchase}>Start 24h Timer</ActionButton>
        </div>
      </div>

      {/* Pending */}
      <div style={{ fontSize: 18, fontFamily: "'DM Serif Display'", color: "#fff", marginBottom: 14 }}>
        Pending Purchases ({state.pendingPurchases.length})
      </div>
      {state.pendingPurchases.length === 0 ? (
        <div style={{
          padding: 40, textAlign: "center", color: "rgba(255,255,255,0.2)", fontSize: 14,
          background: "rgba(255,255,255,0.02)", borderRadius: 16, border: "1px solid rgba(255,255,255,0.04)",
        }}>
          No pending purchases — great discipline! 💪
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {state.pendingPurchases.map((p) => {
            const unlocked = isUnlocked(p.createdAt);
            const remaining = hoursRemaining(p.createdAt);
            return (
              <div key={p.id} style={{
                padding: "20px 24px", borderRadius: 14,
                background: unlocked ? "rgba(46,204,113,0.06)" : "rgba(255,255,255,0.02)",
                border: unlocked ? "1px solid rgba(46,204,113,0.2)" : "1px solid rgba(255,255,255,0.06)",
              }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12 }}>
                  <div>
                    <div style={{ fontSize: 16, color: "#fff", fontWeight: 500, marginBottom: 4 }}>{p.name}</div>
                    <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 20, color: "#D4AF37" }}>${fmt(p.amount)}</div>
                    {p.reason && <div style={{ fontSize: 13, color: "rgba(255,255,255,0.35)", marginTop: 6, fontStyle: "italic" }}>"{p.reason}"</div>}
                  </div>
                  <div style={{ textAlign: "right" }}>
                    {unlocked ? (
                      <div style={{ marginBottom: 8 }}>
                        <span style={{ fontSize: 12, color: "#2ecc71", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em" }}>
                          ✓ Unlocked — Still want it?
                        </span>
                      </div>
                    ) : (
                      <div style={{ marginBottom: 8 }}>
                        <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 14, color: "rgba(255,165,0,0.8)" }}>
                          ⏳ {remaining} left
                        </span>
                      </div>
                    )}
                    <div style={{ display: "flex", gap: 8 }}>
                      {unlocked && (
                        <ActionButton onClick={() => dispatch({ type: "APPROVE_PURCHASE", id: p.id })} variant="success" style={{ padding: "8px 14px", fontSize: 13 }}>
                          Buy It
                        </ActionButton>
                      )}
                      <ActionButton onClick={() => dispatch({ type: "CANCEL_PURCHASE", id: p.id })} variant="danger" style={{ padding: "8px 14px", fontSize: 13 }}>
                        Cancel
                      </ActionButton>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Completed */}
      {state.completedPurchases.length > 0 && (
        <div style={{ marginTop: 32 }}>
          <div style={{ fontSize: 16, fontFamily: "'DM Serif Display'", color: "rgba(255,255,255,0.5)", marginBottom: 12 }}>
            Approved Purchases
          </div>
          {state.completedPurchases.slice(0, 5).map((p, i) => (
            <div key={i} style={{
              display: "flex", justifyContent: "space-between", padding: "10px 16px",
              borderBottom: "1px solid rgba(255,255,255,0.04)", fontSize: 14,
            }}>
              <span style={{ color: "rgba(255,255,255,0.5)" }}>{p.name}</span>
              <span style={{ fontFamily: "'JetBrains Mono'", color: "rgba(255,255,255,0.3)" }}>${fmt(p.amount)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function HabitsTab({ state, dispatch }) {
  const today = new Date().toDateString();
  const completedToday = state.habits.filter((h) => h.lastDone === today).length;
  const totalStreak = state.habits.reduce((s, h) => s + h.streak, 0);

  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16, marginBottom: 28 }}>
        <StatCard label="Today" value={`${completedToday}/${state.habits.length}`} icon="📅" />
        <StatCard label="Total Streak" value={totalStreak} sub="across all habits" icon="🔥" />
        <StatCard label="Completion" value={`${Math.round((completedToday / state.habits.length) * 100)}%`} icon="🎯" />
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {state.habits.map((h) => {
          const done = h.lastDone === today;
          return (
            <button key={h.id} onClick={() => dispatch({ type: "TOGGLE_HABIT", id: h.id })} style={{
              display: "flex", alignItems: "center", gap: 18, padding: "20px 24px",
              background: done ? "rgba(46,204,113,0.08)" : "rgba(255,255,255,0.02)",
              border: done ? "1px solid rgba(46,204,113,0.2)" : "1px solid rgba(255,255,255,0.06)",
              borderRadius: 14, cursor: "pointer", transition: "all 0.25s ease", width: "100%",
              textAlign: "left",
            }}>
              <div style={{
                width: 44, height: 44, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center",
                background: done ? "rgba(46,204,113,0.2)" : "rgba(255,255,255,0.04)", fontSize: 22,
                transition: "all 0.25s ease",
              }}>
                {done ? "✅" : h.icon}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{
                  fontSize: 16, color: done ? "#2ecc71" : "#fff", fontFamily: "'DM Sans'", fontWeight: 500,
                  textDecoration: done ? "line-through" : "none", opacity: done ? 0.7 : 1,
                }}>
                  {h.name}
                </div>
                <div style={{ fontSize: 12, color: "rgba(255,255,255,0.3)", marginTop: 2 }}>
                  {h.frequency} · tap to {done ? "undo" : "complete"}
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 20, color: h.streak > 0 ? "#D4AF37" : "rgba(255,255,255,0.15)" }}>
                  {h.streak}
                </div>
                <div style={{ fontSize: 11, color: "rgba(255,255,255,0.25)" }}>streak</div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ─── Main App ───
export default function FinancialHabitTracker() {
  const [state, dispatch] = useReducer(reducer, initialState);

  const tabs = [
    { id: "dashboard", label: "Dashboard", icon: "🏠" },
    { id: "networth", label: "Net Worth", icon: "📊" },
    { id: "purchases", label: "24h Rule", icon: "⏳" },
    { id: "habits", label: "Habits", icon: "🎯" },
  ];

  return (
    <>
      <link href={FONTS_LINK} rel="stylesheet" />
      <div style={{
        minHeight: "100vh", background: "#0a0a0f", color: "#fff", fontFamily: "'DM Sans', sans-serif",
        position: "relative", overflow: "hidden",
      }}>
        {/* Ambient glow */}
        <div style={{
          position: "fixed", top: -200, right: -200, width: 500, height: 500,
          background: "radial-gradient(circle, rgba(212,175,55,0.04) 0%, transparent 70%)",
          pointerEvents: "none",
        }} />
        <div style={{
          position: "fixed", bottom: -200, left: -200, width: 500, height: 500,
          background: "radial-gradient(circle, rgba(46,204,113,0.03) 0%, transparent 70%)",
          pointerEvents: "none",
        }} />

        {/* Header */}
        <div style={{
          padding: "32px 40px 0", maxWidth: 960, margin: "0 auto",
        }}>
          <div style={{ marginBottom: 8, display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{
              width: 36, height: 36, borderRadius: 10,
              background: "linear-gradient(135deg, #D4AF37, #B8962E)",
              display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18,
            }}>
              ₿
            </div>
            <span style={{ fontFamily: "'DM Serif Display'", fontSize: 24, color: "#fff" }}>
              WealthBuilder
            </span>
          </div>
          <div style={{ fontSize: 14, color: "rgba(255,255,255,0.3)", marginBottom: 28 }}>
            Small habits. Massive wealth. One day at a time.
          </div>

          {/* Tabs */}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 32 }}>
            {tabs.map((t) => (
              <TabButton key={t.id} active={state.activeTab === t.id}
                onClick={() => dispatch({ type: "SET_TAB", tab: t.id })} icon={t.icon}>
                {t.label}
              </TabButton>
            ))}
          </div>
        </div>

        {/* Content */}
        <div style={{ padding: "0 40px 60px", maxWidth: 960, margin: "0 auto" }}>
          {state.activeTab === "dashboard" && <DashboardTab state={state} dispatch={dispatch} />}
          {state.activeTab === "networth" && <NetWorthTab state={state} dispatch={dispatch} />}
          {state.activeTab === "purchases" && <PurchaseWaitTab state={state} dispatch={dispatch} />}
          {state.activeTab === "habits" && <HabitsTab state={state} dispatch={dispatch} />}
        </div>

        {/* Footer */}
        <div style={{
          textAlign: "center", padding: "24px 40px", fontSize: 12, color: "rgba(255,255,255,0.15)",
          borderTop: "1px solid rgba(255,255,255,0.04)",
        }}>
          Systems beat motivation · Compound small wins daily
        </div>
      </div>
    </>
  );
}
