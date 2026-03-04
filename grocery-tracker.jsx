import { useState, useEffect, useCallback, useRef } from "react";

const STORAGE_KEY = "grocery-tracker-v2";

const CATEGORIES = [
  { emoji: "🥦", label: "Produce" },
  { emoji: "🥩", label: "Meat" },
  { emoji: "🧀", label: "Dairy" },
  { emoji: "🥫", label: "Pantry" },
  { emoji: "🧊", label: "Frozen" },
  { emoji: "🥤", label: "Drinks" },
  { emoji: "🍞", label: "Bakery" },
  { emoji: "🧹", label: "Household" },
];

const STATUS = { PANTRY: "pantry", TO_BUY: "to_buy", ARCHIVE: "archive" };

const TABS = [
  { key: STATUS.PANTRY,  icon: "🏠", label: "Pantry",   color: "#34c97a", glow: "rgba(52,201,122,0.3)" },
  { key: STATUS.TO_BUY,  icon: "🛒", label: "To Buy",   color: "#5b9cf6", glow: "rgba(91,156,246,0.3)" },
  { key: "expiring",     icon: "⏰", label: "Expiring",  color: "#f59e0b", glow: "rgba(245,158,11,0.3)" },
  { key: STATUS.ARCHIVE, icon: "✅", label: "Archive",   color: "#8b9eb0", glow: "rgba(139,158,176,0.2)" },
];

function getDaysUntilExpiry(d) {
  if (!d) return null;
  const t = new Date(); t.setHours(0,0,0,0);
  const e = new Date(d); e.setHours(0,0,0,0);
  return Math.ceil((e - t) / 86400000);
}

function expiryBadge(days) {
  if (days === null) return null;
  if (days < 0)  return { text: `Expired ${Math.abs(days)}d ago`, color: "#ff4d4d", bg: "rgba(255,77,77,0.12)",   border: "rgba(255,77,77,0.3)" };
  if (days === 0) return { text: "Expires today!",                color: "#ff7a00", bg: "rgba(255,122,0,0.12)",  border: "rgba(255,122,0,0.3)" };
  if (days <= 3)  return { text: `${days}d left`,                 color: "#f59e0b", bg: "rgba(245,158,11,0.12)", border: "rgba(245,158,11,0.3)" };
  if (days <= 7)  return { text: `${days}d left`,                 color: "#34c97a", bg: "rgba(52,201,122,0.1)",  border: "rgba(52,201,122,0.25)" };
  return                  { text: `${days}d left`,                color: "#6b8fa8", bg: "rgba(107,143,168,0.08)",border: "rgba(107,143,168,0.2)" };
}

function isExpiringSoon(item) {
  if (item.status !== STATUS.PANTRY) return false;
  const d = getDaysUntilExpiry(item.expiryDate);
  return d !== null && d <= 3;
}

const seed = () => {
  const ago = (n) => new Date(Date.now() - n*86400000).toISOString().split("T")[0];
  const fwd = (n) => new Date(Date.now() + n*86400000).toISOString().split("T")[0];
  return [
    { id:"s1", name:"Whole Milk",   category:"🧀 Dairy",   status:STATUS.PANTRY,  purchaseDate:ago(5), expiryDate:fwd(2),  quantity:"1 gallon", notes:"" },
    { id:"s2", name:"Spinach",      category:"🥦 Produce", status:STATUS.PANTRY,  purchaseDate:ago(3), expiryDate:fwd(1),  quantity:"1 bag",    notes:"" },
    { id:"s3", name:"Greek Yogurt", category:"🧀 Dairy",   status:STATUS.PANTRY,  purchaseDate:ago(1), expiryDate:fwd(10), quantity:"2 cups",   notes:"" },
    { id:"s4", name:"Coffee Beans", category:"🥤 Drinks",  status:STATUS.TO_BUY,  purchaseDate:"",     expiryDate:"",      quantity:"1 bag",    notes:"Dark roast" },
    { id:"s5", name:"Sourdough",    category:"🍞 Bakery",  status:STATUS.ARCHIVE, purchaseDate:ago(7), expiryDate:"",      quantity:"1 loaf",   notes:"Finished!" },
  ];
};

/* ── Slide-up Sheet Modal ── */
function Sheet({ open, onClose, title, children }) {
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);
  useEffect(() => {
    const h = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  return (
    <div style={{ position:"fixed", inset:0, zIndex:200, display:"flex", alignItems:"flex-end", justifyContent:"center", pointerEvents: open ? "all" : "none" }}>
      <div onClick={onClose} style={{ position:"absolute", inset:0, background:"rgba(0,0,0,0.65)", backdropFilter:"blur(8px)", opacity: open ? 1 : 0, transition:"opacity 0.3s" }} />
      <div style={{
        position:"relative", zIndex:1,
        background:"#161b24", border:"1px solid #222b3a",
        borderRadius:"22px 22px 0 0",
        width:"100%", maxWidth:600,
        maxHeight:"92dvh", overflowY:"auto",
        transform: open ? "translateY(0)" : "translateY(105%)",
        transition:"transform 0.35s cubic-bezier(0.32,0.72,0,1)",
        boxShadow:"0 -20px 60px rgba(0,0,0,0.55)",
        paddingBottom:"env(safe-area-inset-bottom, 16px)",
      }}>
        <div style={{ display:"flex", justifyContent:"center", padding:"12px 0 2px" }}>
          <div style={{ width:38, height:4, borderRadius:2, background:"#2e3a4e" }} />
        </div>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"10px 20px 14px" }}>
          <h2 style={{ margin:0, fontFamily:"'DM Serif Display',Georgia,serif", fontSize:20, color:"#e2e8f0" }}>{title}</h2>
          <button onClick={onClose} style={{ background:"#1e2535", border:"none", borderRadius:10, color:"#6b7a91", width:34, height:34, cursor:"pointer", fontSize:16, display:"flex", alignItems:"center", justifyContent:"center" }}>✕</button>
        </div>
        <div style={{ padding:"0 20px 20px" }}>{children}</div>
      </div>
    </div>
  );
}

/* ── Item Card ── */
function ItemCard({ item, onStatusChange, onEdit, onDelete }) {
  const days = getDaysUntilExpiry(item.expiryDate);
  const badge = expiryBadge(days);
  const urgent = days !== null && days <= 3 && item.status === STATUS.PANTRY;

  return (
    <div style={{
      background: urgent ? "linear-gradient(135deg,#1c1810,#201910)" : "#141920",
      border:`1px solid ${urgent ? "#4a3000" : "#1e2838"}`,
      borderRadius:16, padding:"13px 13px 13px 16px",
      marginBottom:8, position:"relative", overflow:"hidden",
    }}>
      {urgent && <div style={{ position:"absolute", left:0, top:0, bottom:0, width:3, background:"linear-gradient(180deg,#ff6b00,#f59e0b)" }} />}
      <div style={{ display:"flex", alignItems:"flex-start", gap:10 }}>
        <div style={{ flex:1, minWidth:0 }}>
          <div style={{ display:"flex", alignItems:"center", gap:6, flexWrap:"wrap", marginBottom:3 }}>
            <span style={{ fontSize:15, fontWeight:700, color:"#e2e8f0", fontFamily:"'DM Serif Display',Georgia,serif", lineHeight:1.3 }}>{item.name}</span>
            {badge && (
              <span style={{ fontSize:11, fontWeight:600, padding:"2px 8px", borderRadius:20, background:badge.bg, color:badge.color, border:`1px solid ${badge.border}`, whiteSpace:"nowrap" }}>
                {badge.text}
              </span>
            )}
          </div>
          <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
            <span style={{ fontSize:12, color:"#5a6880" }}>{item.category}</span>
            {item.quantity && <span style={{ fontSize:12, color:"#424f62" }}>· {item.quantity}</span>}
            {item.purchaseDate && <span style={{ fontSize:12, color:"#424f62" }}>· {item.purchaseDate}</span>}
          </div>
          {item.notes && <div style={{ marginTop:4, fontSize:12, color:"#4a5870", fontStyle:"italic" }}>{item.notes}</div>}
        </div>
        {/* action buttons */}
        <div style={{ display:"flex", flexDirection:"column", gap:5, flexShrink:0, alignItems:"flex-end" }}>
          <div style={{ display:"flex", gap:5 }}>
            <button onClick={() => onEdit(item)} style={{ background:"#1e2838", border:"none", borderRadius:8, color:"#6b7a91", width:34, height:34, cursor:"pointer", fontSize:14, display:"flex", alignItems:"center", justifyContent:"center" }}>✏️</button>
            <button onClick={() => onDelete(item.id)} style={{ background:"#1e1414", border:"none", borderRadius:8, color:"#6a3535", width:34, height:34, cursor:"pointer", fontSize:14, display:"flex", alignItems:"center", justifyContent:"center" }}>🗑</button>
          </div>
          {item.status === STATUS.PANTRY && (
            <button onClick={() => onStatusChange(item.id, STATUS.ARCHIVE)}
              style={{ background:"#0d1f14", border:"1px solid #1a4a2a", borderRadius:8, color:"#34c97a", padding:"5px 10px", cursor:"pointer", fontSize:11, fontWeight:700, whiteSpace:"nowrap" }}>
              Eaten ✓
            </button>
          )}
          {item.status === STATUS.TO_BUY && (
            <button onClick={() => onStatusChange(item.id, STATUS.PANTRY)}
              style={{ background:"#0d1622", border:"1px solid #1a3560", borderRadius:8, color:"#5b9cf6", padding:"5px 10px", cursor:"pointer", fontSize:11, fontWeight:700, whiteSpace:"nowrap" }}>
              Got it ✓
            </button>
          )}
          {item.status === STATUS.ARCHIVE && (
            <button onClick={() => onStatusChange(item.id, STATUS.PANTRY)}
              style={{ background:"#161e2c", border:"1px solid #253048", borderRadius:8, color:"#6b8fa8", padding:"5px 10px", cursor:"pointer", fontSize:11, fontWeight:700, whiteSpace:"nowrap" }}>
              ↩ Undo
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── Item Form ── */
function ItemForm({ initial, onSave }) {
  const today = new Date().toISOString().split("T")[0];
  const [form, setForm] = useState({
    name:"", category:"🥦 Produce", status:STATUS.PANTRY,
    purchaseDate:today, expiryDate:"", quantity:"", notes:"",
    ...initial,
  });
  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  const inp = {
    width:"100%", background:"#0d1118", border:"1px solid #222b3a",
    borderRadius:12, padding:"12px 14px", color:"#e2e8f0", fontSize:16,
    outline:"none", WebkitAppearance:"none", boxSizing:"border-box",
  };
  const lbl = { display:"block", fontSize:11, color:"#5a6880", marginBottom:5, textTransform:"uppercase", letterSpacing:"0.07em", fontWeight:600 };

  return (
    <div>
      <div style={{ marginBottom:14 }}>
        <label style={lbl}>Item Name *</label>
        <input type="text" value={form.name} onChange={set("name")} placeholder="e.g. Organic Eggs" style={inp} autoFocus />
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:14 }}>
        <div>
          <label style={lbl}>Quantity</label>
          <input type="text" value={form.quantity} onChange={set("quantity")} placeholder="e.g. 1 dozen" style={inp} />
        </div>
        <div>
          <label style={lbl}>Category</label>
          <select value={form.category} onChange={set("category")} style={{ ...inp, paddingRight:6 }}>
            {CATEGORIES.map(c => <option key={c.label} value={`${c.emoji} ${c.label}`}>{c.emoji} {c.label}</option>)}
          </select>
        </div>
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:14 }}>
        <div>
          <label style={lbl}>Bought On</label>
          <input type="date" value={form.purchaseDate} onChange={set("purchaseDate")} style={inp} />
        </div>
        <div>
          <label style={lbl}>Expires On</label>
          <input type="date" value={form.expiryDate} onChange={set("expiryDate")} style={inp} />
        </div>
      </div>

      <div style={{ marginBottom:16 }}>
        <label style={lbl}>Notes</label>
        <input type="text" value={form.notes} onChange={set("notes")} placeholder="Optional…" style={inp} />
      </div>

      <div style={{ marginBottom:18 }}>
        <label style={lbl}>Add to section</label>
        <div style={{ display:"flex", gap:8 }}>
          {[{ v:STATUS.PANTRY, label:"🏠 Pantry" }, { v:STATUS.TO_BUY, label:"🛒 To Buy" }].map(({ v, label }) => (
            <button key={v} onClick={() => setForm(f => ({ ...f, status:v }))}
              style={{
                flex:1, padding:"13px", borderRadius:12, cursor:"pointer", fontSize:14, fontWeight:600,
                border:`2px solid ${form.status === v ? "#5b9cf6" : "#222b3a"}`,
                background: form.status === v ? "rgba(91,156,246,0.1)" : "#0d1118",
                color: form.status === v ? "#5b9cf6" : "#4a5870",
                transition:"all 0.15s",
              }}>{label}</button>
          ))}
        </div>
      </div>

      <button onClick={() => { if (!form.name.trim()) return; onSave(form); }}
        style={{
          width:"100%", padding:"15px", borderRadius:14, border:"none",
          background:"linear-gradient(135deg,#3a6bdf,#5a4bcf)", color:"#fff",
          cursor:"pointer", fontSize:16, fontWeight:700,
          boxShadow:"0 4px 20px rgba(90,75,207,0.45)",
        }}>
        {initial?.id ? "Save Changes" : "Add Item ✓"}
      </button>
    </div>
  );
}

/* ── Main App ── */
export default function App() {
  const [items, setItems] = useState(() => {
    try { const s = localStorage.getItem(STORAGE_KEY); return s ? JSON.parse(s) : seed(); }
    catch { return seed(); }
  });
  const [activeTab, setActiveTab] = useState(STATUS.PANTRY);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [search, setSearch] = useState("");
  const [alertDismissed, setAlertDismissed] = useState(false);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); } catch {}
  }, [items]);

  const saveItem = useCallback((form) => {
    setItems(prev => form.id ? prev.map(i => i.id === form.id ? { ...form } : i) : [...prev, { ...form, id: Date.now().toString() }]);
    setSheetOpen(false); setEditItem(null);
  }, []);

  const deleteItem = useCallback((id) => setItems(p => p.filter(i => i.id !== id)), []);

  const changeStatus = useCallback((id, status) => {
    setItems(p => p.map(i => i.id === id
      ? { ...i, status, ...(status === STATUS.PANTRY && !i.purchaseDate ? { purchaseDate: new Date().toISOString().split("T")[0] } : {}) }
      : i));
  }, []);

  const openAdd = (defaultStatus) => {
    const s = (defaultStatus === "expiring" || defaultStatus === STATUS.ARCHIVE) ? STATUS.PANTRY : (defaultStatus || STATUS.PANTRY);
    setEditItem({ status: s });
    setSheetOpen(true);
  };

  const expiringItems = items.filter(isExpiringSoon);

  const counts = {
    [STATUS.PANTRY]: items.filter(i => i.status === STATUS.PANTRY).length,
    [STATUS.TO_BUY]: items.filter(i => i.status === STATUS.TO_BUY).length,
    expiring: expiringItems.length,
    [STATUS.ARCHIVE]: items.filter(i => i.status === STATUS.ARCHIVE).length,
  };

  const currentItems = (() => {
    let list = activeTab === "expiring" ? expiringItems : items.filter(i => i.status === activeTab);
    if (search.trim()) list = list.filter(i =>
      i.name.toLowerCase().includes(search.toLowerCase()) ||
      i.category.toLowerCase().includes(search.toLowerCase())
    );
    return list;
  })();

  const tabMeta = TABS.find(t => t.key === activeTab);

  return (
    <div style={{ minHeight:"100dvh", background:"#0a0d12", fontFamily:"'DM Sans','Helvetica Neue',sans-serif", color:"#e2e8f0", display:"flex", flexDirection:"column" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Serif+Display&family=DM+Sans:ital,wght@0,400;0,500;0,600;0,700;1,400&display=swap');
        *, *::before, *::after { box-sizing:border-box; -webkit-tap-highlight-color:transparent; }
        input, select, textarea, button { font-family:inherit; }
        ::-webkit-scrollbar { width:3px; }
        ::-webkit-scrollbar-thumb { background:#1e2838; border-radius:3px; }
        input[type=date]::-webkit-calendar-picker-indicator { filter:invert(0.4); cursor:pointer; }
        select option { background:#161b24; }
        @media (hover:hover) { button:hover { opacity:0.82 !important; } }
      `}</style>

      {/* ─── STICKY HEADER ─── */}
      <header style={{
        background:"#0a0d12",
        borderBottom:"1px solid #141c28",
        paddingTop:"max(14px, env(safe-area-inset-top))",
        position:"sticky", top:0, zIndex:50, flexShrink:0,
      }}>
        <div style={{ maxWidth:600, margin:"0 auto", padding:"0 16px" }}>
          {/* Title + Add */}
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", paddingBottom:12 }}>
            <div>
              <div style={{ fontSize:11, color:"#374151", letterSpacing:"0.08em", textTransform:"uppercase", marginBottom:1 }}>
                {new Date().toLocaleDateString("en-US", { weekday:"long", month:"short", day:"numeric" })}
              </div>
              <h1 style={{ margin:0, fontFamily:"'DM Serif Display',Georgia,serif", fontSize:22, lineHeight:1.15, background:"linear-gradient(135deg,#c9d8f0 20%,#7aabef)", WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent" }}>
                🌿 FreshTrack
              </h1>
            </div>
            <button onClick={() => openAdd(activeTab)}
              style={{
                background:"linear-gradient(135deg,#3a6bdf,#5a4bcf)",
                border:"none", borderRadius:14, color:"#fff",
                height:44, padding:"0 20px", cursor:"pointer", fontSize:15, fontWeight:700,
                boxShadow:"0 4px 18px rgba(80,65,200,0.5)",
                display:"flex", alignItems:"center", gap:5, flexShrink:0,
                minWidth:44,
              }}>
              <span style={{ fontSize:20, lineHeight:1, marginTop:-1 }}>+</span>
              <span>Add</span>
            </button>
          </div>

          {/* Search */}
          <div style={{ position:"relative", marginBottom:12 }}>
            <span style={{ position:"absolute", left:12, top:"50%", transform:"translateY(-50%)", fontSize:15, color:"#374151", pointerEvents:"none" }}>🔍</span>
            <input
              value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search groceries…"
              style={{ width:"100%", background:"#111820", border:"1px solid #1e2838", borderRadius:12, padding:"11px 38px", color:"#e2e8f0", fontSize:15, outline:"none" }}
            />
            {search && (
              <button onClick={() => setSearch("")} style={{ position:"absolute", right:10, top:"50%", transform:"translateY(-50%)", background:"none", border:"none", color:"#4a5870", cursor:"pointer", fontSize:17, padding:"4px 6px" }}>✕</button>
            )}
          </div>

          {/* Tabs */}
          <div style={{ display:"flex", overflowX:"auto", scrollbarWidth:"none", gap:0 }}>
            {TABS.map(tab => {
              const active = activeTab === tab.key;
              return (
                <button key={tab.key} onClick={() => setActiveTab(tab.key)}
                  style={{
                    flex:1, minWidth:0, padding:"8px 2px 11px", border:"none", background:"transparent",
                    cursor:"pointer", borderBottom:`2.5px solid ${active ? tab.color : "transparent"}`,
                    transition:"border-color 0.2s",
                    display:"flex", flexDirection:"column", alignItems:"center", gap:2,
                  }}>
                  <span style={{ fontSize:18 }}>{tab.icon}</span>
                  <span style={{ fontSize:9, fontWeight:800, color: active ? tab.color : "#2e3a4e", letterSpacing:"0.05em", textTransform:"uppercase", whiteSpace:"nowrap" }}>
                    {tab.label}
                  </span>
                  <span style={{
                    minWidth:18, height:18, lineHeight:"18px", textAlign:"center",
                    borderRadius:20, padding:"0 6px", fontSize:10, fontWeight:800,
                    background: active ? tab.color : (counts[tab.key] > 0 ? "#1a2030" : "transparent"),
                    color: active ? "#fff" : (counts[tab.key] > 0 ? "#3a4a5e" : "transparent"),
                  }}>{counts[tab.key]}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* ─── ALERT BANNER ─── */}
      {!alertDismissed && expiringItems.length > 0 && (
        <div style={{ background:"linear-gradient(90deg,#1e1200,#2a1800,#1e1200)", borderBottom:"1px solid #3a2400", padding:"10px 16px", flexShrink:0 }}>
          <div style={{ maxWidth:600, margin:"0 auto", display:"flex", alignItems:"center", gap:10 }}>
            <span style={{ fontSize:18, flexShrink:0 }}>🚨</span>
            <div style={{ flex:1, minWidth:0, fontSize:13 }}>
              <span style={{ fontWeight:700, color:"#f59e0b" }}>{expiringItems.length} item{expiringItems.length > 1 ? "s" : ""} expiring soon — </span>
              <span style={{ color:"#7a5a20" }}>{expiringItems.map(i => i.name).join(", ")}</span>
            </div>
            <button onClick={() => setAlertDismissed(true)} style={{ background:"none", border:"none", color:"#5a4010", cursor:"pointer", fontSize:18, padding:"2px 4px", flexShrink:0 }}>✕</button>
          </div>
        </div>
      )}

      {/* ─── SCROLLABLE CONTENT ─── */}
      <main style={{ flex:1, overflowY:"auto", padding:"16px 16px 110px" }}>
        <div style={{ maxWidth:600, margin:"0 auto" }}>

          {/* Stats row — pantry tab only */}
          {activeTab === STATUS.PANTRY && counts[STATUS.PANTRY] > 0 && (
            <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:8, marginBottom:16 }}>
              {[
                { label:"In Pantry",  value:counts[STATUS.PANTRY], color:"#34c97a", icon:"🏠" },
                { label:"Expiring",   value:counts.expiring,        color:"#f59e0b", icon:"⏰" },
                { label:"To Buy",     value:counts[STATUS.TO_BUY],  color:"#5b9cf6", icon:"🛒" },
              ].map(s => (
                <div key={s.label} style={{
                  background:"#111820", borderRadius:14,
                  border:`1px solid ${s.value > 0 ? s.color+"28" : "#1a2030"}`,
                  padding:"12px 8px", textAlign:"center",
                }}>
                  <div style={{ fontSize:18, marginBottom:2 }}>{s.icon}</div>
                  <div style={{ fontSize:24, fontWeight:800, color:s.color, fontFamily:"'DM Serif Display',Georgia,serif", lineHeight:1 }}>{s.value}</div>
                  <div style={{ fontSize:10, color:"#374151", marginTop:3, textTransform:"uppercase", letterSpacing:"0.05em" }}>{s.label}</div>
                </div>
              ))}
            </div>
          )}

          {/* Section title */}
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:12 }}>
            <div style={{ display:"flex", alignItems:"center", gap:8 }}>
              <div style={{ width:7, height:7, borderRadius:"50%", background:tabMeta.color, boxShadow:`0 0 8px ${tabMeta.glow}` }} />
              <span style={{ fontFamily:"'DM Serif Display',Georgia,serif", fontSize:17, color:"#c9d8f0" }}>{tabMeta.label}</span>
              <span style={{ fontSize:13, color:"#2e3a4e" }}>{currentItems.length}</span>
            </div>
            {activeTab === STATUS.TO_BUY && (
              <button onClick={() => openAdd(STATUS.TO_BUY)}
                style={{ background:"rgba(91,156,246,0.08)", border:"1px solid rgba(91,156,246,0.2)", borderRadius:10, color:"#5b9cf6", padding:"7px 14px", cursor:"pointer", fontSize:13, fontWeight:600 }}>
                + Add item
              </button>
            )}
          </div>

          {/* Empty state */}
          {currentItems.length === 0 ? (
            <div style={{ textAlign:"center", padding:"56px 20px" }}>
              <div style={{ fontSize:50, marginBottom:12 }}>{tabMeta.icon}</div>
              <div style={{ fontSize:16, fontWeight:600, color:"#2e3a4e" }}>
                {search ? "No items match your search"
                  : activeTab === STATUS.TO_BUY ? "Shopping list is empty"
                  : activeTab === "expiring" ? "Nothing expiring soon 🎉"
                  : "Nothing here yet"}
              </div>
              {!search && activeTab !== "expiring" && (
                <div style={{ fontSize:13, color:"#1e2838", marginTop:6 }}>Tap + Add to get started</div>
              )}
            </div>
          ) : (
            currentItems.map(item => (
              <ItemCard key={item.id} item={item}
                onStatusChange={changeStatus}
                onEdit={i => { setEditItem(i); setSheetOpen(true); }}
                onDelete={deleteItem}
              />
            ))
          )}
        </div>
      </main>

      {/* ─── FLOATING ADD BUTTON (bottom) ─── */}
      <div style={{
        position:"fixed", bottom:0, left:0, right:0, zIndex:40,
        paddingBottom:"max(16px, env(safe-area-inset-bottom))",
        background:"linear-gradient(0deg,#0a0d12 40%,transparent)",
        display:"flex", justifyContent:"center", paddingTop:20,
        pointerEvents:"none",
      }}>
        <button onClick={() => openAdd(activeTab)}
          style={{
            pointerEvents:"all",
            background:"linear-gradient(135deg,#3a6bdf,#5a4bcf)",
            border:"none", borderRadius:22, color:"#fff",
            padding:"14px 30px", cursor:"pointer", fontSize:15, fontWeight:700,
            boxShadow:"0 6px 28px rgba(80,65,200,0.55), 0 2px 8px rgba(0,0,0,0.4)",
            display:"flex", alignItems:"center", gap:8,
            letterSpacing:"0.02em",
          }}>
          <span style={{ fontSize:20, lineHeight:1 }}>+</span> Add Grocery
        </button>
      </div>

      {/* ─── SHEET MODAL ─── */}
      <Sheet open={sheetOpen} onClose={() => { setSheetOpen(false); setEditItem(null); }} title={editItem?.id ? "Edit Item" : "Add Grocery"}>
        <ItemForm initial={editItem} onSave={saveItem} />
      </Sheet>
    </div>
  );
}
