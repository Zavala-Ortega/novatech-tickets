import { useState, useEffect } from "react";

const PRIORITIES = {
  critica: { label: "🔴 Crítica", color: "bg-red-100 text-red-700 border-red-300", sla: "2h" },
  alta:    { label: "🟠 Alta",    color: "bg-orange-100 text-orange-700 border-orange-300", sla: "4h" },
  media:   { label: "🟡 Media",   color: "bg-yellow-100 text-yellow-700 border-yellow-300", sla: "8h" },
  baja:    { label: "🟢 Baja",    color: "bg-green-100 text-green-700 border-green-300", sla: "20h" },
};

const CATEGORIES = ["Accesos y credenciales","Conectividad","Software","Infraestructura","Soporte general","RRHH (Sensible)"];
const STATUS_LABELS = { abierto:"Abierto", en_proceso:"En proceso", resuelto:"Resuelto", escalado:"Escalado" };
const STATUS_COLORS = { abierto:"bg-blue-100 text-blue-700", en_proceso:"bg-purple-100 text-purple-700", resuelto:"bg-green-100 text-green-700", escalado:"bg-red-100 text-red-700" };

const DEMO_TICKETS = [
  { id:"TK-001", subject:"No puedo acceder a mi cuenta de correo", body:"Buenos días, desde esta mañana no puedo entrar a mi cuenta. Me pide contraseña pero no acepta ninguna.", from:"ana.lopez@novatech.com", area:"Ventas", location:"Monterrey", category:"Accesos y credenciales", priority:"alta", status:"abierto", sensitive:false, suggestion:"Guiar al usuario para reset de contraseña vía portal de AD o solicitar verificación de identidad.", history:[], createdAt:"2026-04-09T08:15:00" },
  { id:"TK-002", subject:"VPN no conecta desde home office", body:"Hola, llevo 2 horas intentando conectarme por VPN y no logro acceder. Tengo reunión importante en 30 min.", from:"carlos.ruiz@novatech.com", area:"Desarrollo", location:"Guadalajara", category:"Conectividad", priority:"critica", status:"en_proceso", sensitive:false, suggestion:"Verificar estado del servidor VPN. Revisar logs de Cisco AnyConnect o Fortinet. Posible solución: reinstalar cliente VPN.", history:[{role:"agent",text:"Hola Carlos, estamos revisando el servidor VPN. Te informamos en 10 min.",time:"08:45"}], createdAt:"2026-04-09T08:30:00" },
  { id:"TK-003", subject:"Situación incómoda con mi supervisor", body:"Necesito reportar una situación personal con mi jefe que me está afectando. Prefiero hablar con RRHH directamente.", from:"maria.garcia@novatech.com", area:"Administración", location:"Monterrey", category:"RRHH (Sensible)", priority:"alta", status:"escalado", sensitive:true, suggestion:"Ticket enrutado a RRHH. Manejo confidencial activado.", history:[], createdAt:"2026-04-09T09:00:00" },
  { id:"TK-004", subject:"Excel no abre archivos .xlsx", body:"Al intentar abrir archivos de Excel me aparece un error: 'El archivo está dañado'. Esto me pasa con varios archivos.", from:"jose.mendez@novatech.com", area:"Contabilidad", location:"Guadalajara", category:"Software", priority:"media", status:"resuelto", sensitive:false, suggestion:"Reparar instalación de Office vía Panel de Control > Programas > Microsoft Office > Reparar.", history:[{role:"agent",text:"Se aplicó reparación de Office. ¿El problema fue resuelto?",time:"10:20"},{role:"user",text:"Sí, ya funciona. Gracias.",time:"10:35"}], createdAt:"2026-04-09T09:45:00" },
];

function callClaude(prompt) {
  return fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1000,
      messages: [{ role: "user", content: prompt }],
      system: `Eres el motor de IA del sistema de tickets de NovaTech Solutions. 
Analizas tickets de soporte TI y respondes SOLO con JSON válido, sin texto extra.
Reglas:
- sensitive=true si el mensaje contiene temas de RRHH, acoso, discriminación, salud, quejas personales
- priority: "critica" si afecta a múltiples usuarios o producción, "alta" si afecta un usuario con urgencia, "media" si es parcial, "baja" si es rutinario
- category: "Accesos y credenciales" | "Conectividad" | "Software" | "Infraestructura" | "Soporte general" | "RRHH (Sensible)"
- suggestion: solución técnica concisa en español (1-2 oraciones)`,
    }),
  })
    .then(r => r.json())
    .then(d => {
      const text = d.content?.map(i => i.text || "").join("") || "{}";
      return JSON.parse(text.replace(/```json|```/g, "").trim());
    });
}

export default function App() {
  const [view, setView] = useState("dashboard");
  const [tickets, setTickets] = useState(DEMO_TICKETS);
  const [selected, setSelected] = useState(null);
  const [newTicket, setNewTicket] = useState({ from:"", subject:"", body:"", area:"", location:"Monterrey" });
  const [analyzing, setAnalyzing] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterPriority, setFilterPriority] = useState("all");
  const [notification, setNotification] = useState(null);

  const showNotif = (msg, type="success") => {
    setNotification({ msg, type });
    setTimeout(() => setNotification(null), 3500);
  };

  const stats = {
    total: tickets.length,
    abiertos: tickets.filter(t => t.status === "abierto").length,
    criticos: tickets.filter(t => t.priority === "critica" && t.status !== "resuelto").length,
    resueltos: tickets.filter(t => t.status === "resuelto").length,
    sensibles: tickets.filter(t => t.sensitive).length,
  };

  const filtered = tickets.filter(t =>
    (filterStatus === "all" || t.status === filterStatus) &&
    (filterPriority === "all" || t.priority === filterPriority)
  );

  const createTicket = async () => {
    if (!newTicket.from || !newTicket.subject || !newTicket.body) return;
    setAnalyzing(true);
    const id = `TK-${String(tickets.length + 1).padStart(3, "0")}`;
    let ai = { category: "Soporte general", priority: "media", sensitive: false, suggestion: "Revisar con el agente de TI asignado." };
    try {
      ai = await callClaude(`Analiza este ticket de soporte TI:\nAsunto: ${newTicket.subject}\nMensaje: ${newTicket.body}\nUsuario: ${newTicket.from}\nÁrea: ${newTicket.area}\n\nResponde SOLO con JSON: {"category":"...","priority":"...","sensitive":true/false,"suggestion":"..."}`);
    } catch (e) { console.error(e); }
    const t = {
      id, ...newTicket,
      category: ai.category || "Soporte general",
      priority: ai.priority || "media",
      sensitive: ai.sensitive || false,
      suggestion: ai.suggestion || "",
      status: ai.sensitive ? "escalado" : "abierto",
      history: [],
      createdAt: new Date().toISOString(),
    };
    setTickets(prev => [t, ...prev]);
    setNewTicket({ from:"", subject:"", body:"", area:"", location:"Monterrey" });
    setAnalyzing(false);
    setView("tickets");
    showNotif(`Ticket ${id} creado y clasificado por IA${ai.sensitive ? " — Enrutado a RRHH 🔒" : ""}`);
  };

  const updateStatus = (id, status) => {
    setTickets(prev => prev.map(t => t.id === id ? { ...t, status } : t));
    if (selected?.id === id) setSelected(prev => ({ ...prev, status }));
    showNotif(`Estado actualizado a: ${STATUS_LABELS[status]}`);
  };

  const sendReply = (id) => {
    if (!replyText.trim()) return;
    const msg = { role: "agent", text: replyText, time: new Date().toLocaleTimeString("es-MX", { hour:"2-digit", minute:"2-digit" }) };
    setTickets(prev => prev.map(t => t.id === id ? { ...t, history: [...t.history, msg] } : t));
    setSelected(prev => ({ ...prev, history: [...prev.history, msg] }));
    setReplyText("");
    showNotif("Respuesta enviada");
  };

  const openTicket = (t) => { setSelected(t); setView("detail"); };

  return (
    <div className="min-h-screen bg-gray-50 font-sans">
      {/* Notification */}
      {notification && (
        <div className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-lg shadow-lg text-sm font-medium ${notification.type === "success" ? "bg-green-600 text-white" : "bg-red-600 text-white"}`}>
          {notification.msg}
        </div>
      )}

      {/* Sidebar */}
      <div className="flex h-screen overflow-hidden">
        <aside className="w-56 bg-gray-900 text-white flex flex-col shrink-0">
          <div className="px-5 py-5 border-b border-gray-700">
            <div className="text-xs text-gray-400 uppercase tracking-widest mb-1">NovaTech</div>
            <div className="text-lg font-bold">Soporte TI</div>
          </div>
          <nav className="flex-1 px-3 py-4 space-y-1">
            {[
              { id:"dashboard", icon:"📊", label:"Dashboard" },
              { id:"tickets",   icon:"🎫", label:"Tickets", badge: stats.abiertos },
              { id:"new",       icon:"✉️",  label:"Nuevo Ticket" },
            ].map(item => (
              <button key={item.id} onClick={() => setView(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition ${view === item.id || (view === "detail" && item.id === "tickets") ? "bg-indigo-600 text-white" : "text-gray-300 hover:bg-gray-700"}`}>
                <span>{item.icon} {item.label}</span>
                {item.badge > 0 && <span className="bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">{item.badge}</span>}
              </button>
            ))}
          </nav>
          <div className="px-4 py-4 border-t border-gray-700 text-xs text-gray-500">
            <div className="font-medium text-gray-300">Marcos (Agente TI)</div>
            <div>v0.1 MVP · IA activa</div>
          </div>
        </aside>

        {/* Main */}
        <main className="flex-1 overflow-auto">
          {/* Header */}
          <header className="bg-white border-b px-6 py-4 flex items-center gap-2">
            {view === "detail" && (
              <button onClick={() => setView("tickets")} className="text-gray-400 hover:text-gray-700 mr-2 text-lg">←</button>
            )}
            <h1 className="text-xl font-semibold text-gray-800">
              {{ dashboard:"Dashboard", tickets:"Tickets", new:"Nuevo Ticket", detail: selected ? `${selected.id} — ${selected.subject}` : "" }[view]}
            </h1>
          </header>

          <div className="p-6">
            {/* DASHBOARD */}
            {view === "dashboard" && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                  {[
                    { label:"Total Tickets", value:stats.total, color:"bg-indigo-50 border-indigo-200 text-indigo-700" },
                    { label:"Abiertos", value:stats.abiertos, color:"bg-blue-50 border-blue-200 text-blue-700" },
                    { label:"🔴 Críticos", value:stats.criticos, color:"bg-red-50 border-red-200 text-red-700" },
                    { label:"Resueltos", value:stats.resueltos, color:"bg-green-50 border-green-200 text-green-700" },
                  ].map(c => (
                    <div key={c.label} className={`rounded-xl border p-4 ${c.color}`}>
                      <div className="text-3xl font-bold">{c.value}</div>
                      <div className="text-sm mt-1">{c.label}</div>
                    </div>
                  ))}
                </div>

                {stats.sensibles > 0 && (
                  <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center gap-3">
                    <span className="text-2xl">🔒</span>
                    <div>
                      <div className="font-semibold text-red-700">Tickets Sensibles (RRHH)</div>
                      <div className="text-sm text-red-600">{stats.sensibles} ticket(s) enrutados a RRHH — manejo confidencial activo</div>
                    </div>
                  </div>
                )}

                <div className="bg-white rounded-xl border p-4">
                  <h2 className="font-semibold text-gray-700 mb-3">Tickets Recientes</h2>
                  <div className="space-y-2">
                    {tickets.slice(0, 5).map(t => (
                      <div key={t.id} onClick={() => openTicket(t)}
                        className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 cursor-pointer border border-transparent hover:border-gray-200">
                        <div className="flex items-center gap-3">
                          <span className="text-xs font-mono text-gray-400">{t.id}</span>
                          <span className="text-sm font-medium text-gray-700 truncate max-w-xs">{t.subject}</span>
                          {t.sensitive && <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full">🔒 RRHH</span>}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className={`text-xs px-2 py-0.5 rounded-full border ${PRIORITIES[t.priority]?.color}`}>{PRIORITIES[t.priority]?.label}</span>
                          <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COLORS[t.status]}`}>{STATUS_LABELS[t.status]}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-white rounded-xl border p-4">
                    <h2 className="font-semibold text-gray-700 mb-3">Por Categoría</h2>
                    {CATEGORIES.map(cat => {
                      const count = tickets.filter(t => t.category === cat).length;
                      return count > 0 ? (
                        <div key={cat} className="flex items-center gap-2 mb-2">
                          <div className="text-xs text-gray-600 w-40 truncate">{cat}</div>
                          <div className="flex-1 bg-gray-100 rounded-full h-2">
                            <div className="bg-indigo-500 h-2 rounded-full" style={{ width:`${(count/tickets.length)*100}%` }} />
                          </div>
                          <div className="text-xs text-gray-500 w-4">{count}</div>
                        </div>
                      ) : null;
                    })}
                  </div>
                  <div className="bg-white rounded-xl border p-4">
                    <h2 className="font-semibold text-gray-700 mb-3">KPIs del MVP</h2>
                    <div className="space-y-3 text-sm">
                      <div className="flex justify-between"><span className="text-gray-600">Tasa automatización</span><span className="font-semibold text-green-600">{Math.round((stats.resueltos/Math.max(stats.total,1))*100)}%</span></div>
                      <div className="flex justify-between"><span className="text-gray-600">Tickets con sugerencia IA</span><span className="font-semibold text-indigo-600">{tickets.filter(t=>t.suggestion).length}</span></div>
                      <div className="flex justify-between"><span className="text-gray-600">Sensibles enrutados</span><span className="font-semibold text-red-600">{stats.sensibles}</span></div>
                      <div className="flex justify-between"><span className="text-gray-600">Meta satisfacción</span><span className="font-semibold text-gray-500">85–95%</span></div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TICKETS LIST */}
            {view === "tickets" && (
              <div className="space-y-4">
                <div className="flex gap-3">
                  <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="border rounded-lg px-3 py-2 text-sm">
                    <option value="all">Todos los estados</option>
                    {Object.entries(STATUS_LABELS).map(([v,l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                  <select value={filterPriority} onChange={e => setFilterPriority(e.target.value)} className="border rounded-lg px-3 py-2 text-sm">
                    <option value="all">Todas las prioridades</option>
                    {Object.entries(PRIORITIES).map(([v,p]) => <option key={v} value={v}>{p.label}</option>)}
                  </select>
                  <span className="ml-auto text-sm text-gray-500 self-center">{filtered.length} ticket(s)</span>
                </div>
                <div className="bg-white rounded-xl border divide-y">
                  {filtered.length === 0 && <div className="p-6 text-center text-gray-400">No hay tickets con esos filtros</div>}
                  {filtered.map(t => (
                    <div key={t.id} onClick={() => openTicket(t)} className="flex items-center justify-between p-4 hover:bg-gray-50 cursor-pointer">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="text-xs font-mono text-gray-400 shrink-0">{t.id}</span>
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-gray-800 truncate flex items-center gap-2">
                            {t.subject}
                            {t.sensitive && <span className="text-xs bg-red-100 text-red-600 px-1.5 rounded-full shrink-0">🔒</span>}
                          </div>
                          <div className="text-xs text-gray-400">{t.from} · {t.area} · {t.location}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 ml-4">
                        <span className={`text-xs px-2 py-0.5 rounded-full border ${PRIORITIES[t.priority]?.color}`}>{PRIORITIES[t.priority]?.label}</span>
                        <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COLORS[t.status]}`}>{STATUS_LABELS[t.status]}</span>
                        <span className="text-xs text-gray-400">SLA: {PRIORITIES[t.priority]?.sla}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* DETAIL */}
            {view === "detail" && selected && (
              <div className="grid grid-cols-3 gap-5">
                {/* Left: info + history */}
                <div className="col-span-2 space-y-4">
                  <div className="bg-white rounded-xl border p-5">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h2 className="text-lg font-semibold text-gray-800">{selected.subject}</h2>
                        <p className="text-sm text-gray-500">{selected.from} · {selected.area} · {selected.location}</p>
                      </div>
                      {selected.sensitive && <span className="bg-red-100 text-red-700 text-xs px-2 py-1 rounded-full font-medium">🔒 RRHH Confidencial</span>}
                    </div>
                    <div className="bg-gray-50 rounded-lg p-4 text-sm text-gray-700 leading-relaxed">{selected.body}</div>
                  </div>

                  {selected.history.length > 0 && (
                    <div className="bg-white rounded-xl border p-5">
                      <h3 className="font-semibold text-gray-700 mb-3">Historial de conversación</h3>
                      <div className="space-y-3">
                        {selected.history.map((m, i) => (
                          <div key={i} className={`flex ${m.role === "agent" ? "justify-end" : "justify-start"}`}>
                            <div className={`max-w-sm px-4 py-2.5 rounded-2xl text-sm ${m.role === "agent" ? "bg-indigo-600 text-white" : "bg-gray-100 text-gray-700"}`}>
                              <div>{m.text}</div>
                              <div className={`text-xs mt-1 ${m.role === "agent" ? "text-indigo-200" : "text-gray-400"}`}>{m.role === "agent" ? "Agente" : "Usuario"} · {m.time}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {selected.status !== "resuelto" && !selected.sensitive && (
                    <div className="bg-white rounded-xl border p-5">
                      <h3 className="font-semibold text-gray-700 mb-3">Responder al usuario</h3>
                      <textarea value={replyText} onChange={e => setReplyText(e.target.value)}
                        rows={3} placeholder="Escribe una respuesta..."
                        className="w-full border rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-300" />
                      <div className="flex gap-2 mt-2">
                        <button onClick={() => sendReply(selected.id)} className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700">Enviar respuesta</button>
                        <button onClick={() => { setReplyText(selected.suggestion || ""); }} className="border px-4 py-2 rounded-lg text-sm hover:bg-gray-50 text-gray-600">
                          💡 Usar sugerencia IA
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Right: metadata + actions */}
                <div className="space-y-4">
                  <div className="bg-white rounded-xl border p-4 space-y-3">
                    <h3 className="font-semibold text-gray-700 text-sm">Detalles del Ticket</h3>
                    <div><span className="text-xs text-gray-400">Estado</span>
                      <div className={`text-xs px-2 py-1 rounded-full inline-block mt-1 ${STATUS_COLORS[selected.status]}`}>{STATUS_LABELS[selected.status]}</div>
                    </div>
                    <div><span className="text-xs text-gray-400">Prioridad</span>
                      <div className={`text-xs px-2 py-1 rounded-full border inline-block mt-1 ${PRIORITIES[selected.priority]?.color}`}>{PRIORITIES[selected.priority]?.label}</div>
                    </div>
                    <div><span className="text-xs text-gray-400">Categoría</span><p className="text-sm text-gray-700 mt-0.5">{selected.category}</p></div>
                    <div><span className="text-xs text-gray-400">SLA</span><p className="text-sm text-gray-700 mt-0.5">{PRIORITIES[selected.priority]?.sla}</p></div>
                    <div><span className="text-xs text-gray-400">Creado</span><p className="text-sm text-gray-700 mt-0.5">{new Date(selected.createdAt).toLocaleString("es-MX")}</p></div>
                  </div>

                  {selected.suggestion && (
                    <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4">
                      <div className="text-xs font-semibold text-indigo-700 mb-2">🤖 Sugerencia IA</div>
                      <p className="text-sm text-indigo-800 leading-relaxed">{selected.suggestion}</p>
                    </div>
                  )}

                  {!selected.sensitive && (
                    <div className="bg-white rounded-xl border p-4">
                      <h3 className="font-semibold text-gray-700 text-sm mb-3">Acciones</h3>
                      <div className="space-y-2">
                        {selected.status !== "en_proceso" && selected.status !== "resuelto" &&
                          <button onClick={() => updateStatus(selected.id, "en_proceso")} className="w-full text-left px-3 py-2 rounded-lg border text-sm hover:bg-purple-50 text-purple-700 border-purple-200">▶ Tomar ticket</button>}
                        {selected.status !== "escalado" && selected.status !== "resuelto" &&
                          <button onClick={() => updateStatus(selected.id, "escalado")} className="w-full text-left px-3 py-2 rounded-lg border text-sm hover:bg-red-50 text-red-700 border-red-200">⬆ Escalar ticket</button>}
                        {selected.status !== "resuelto" &&
                          <button onClick={() => updateStatus(selected.id, "resuelto")} className="w-full text-left px-3 py-2 rounded-lg border text-sm hover:bg-green-50 text-green-700 border-green-200">✅ Marcar resuelto</button>}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* NEW TICKET */}
            {view === "new" && (
              <div className="max-w-2xl mx-auto">
                <div className="bg-white rounded-xl border p-6 space-y-4">
                  <p className="text-sm text-gray-500">La IA clasificará y priorizará el ticket automáticamente al enviarlo.</p>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium text-gray-700">Email del usuario</label>
                      <input value={newTicket.from} onChange={e => setNewTicket(p=>({...p,from:e.target.value}))}
                        placeholder="usuario@novatech.com" className="w-full border rounded-lg px-3 py-2 text-sm mt-1 focus:outline-none focus:ring-2 focus:ring-indigo-300" />
                    </div>
                    <div>
                      <label className="text-sm font-medium text-gray-700">Área / Departamento</label>
                      <input value={newTicket.area} onChange={e => setNewTicket(p=>({...p,area:e.target.value}))}
                        placeholder="Ej: Ventas, Contabilidad" className="w-full border rounded-lg px-3 py-2 text-sm mt-1 focus:outline-none focus:ring-2 focus:ring-indigo-300" />
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700">Ubicación</label>
                    <select value={newTicket.location} onChange={e => setNewTicket(p=>({...p,location:e.target.value}))}
                      className="w-full border rounded-lg px-3 py-2 text-sm mt-1">
                      <option>Monterrey</option>
                      <option>Guadalajara</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700">Asunto</label>
                    <input value={newTicket.subject} onChange={e => setNewTicket(p=>({...p,subject:e.target.value}))}
                      placeholder="Describe brevemente el problema" className="w-full border rounded-lg px-3 py-2 text-sm mt-1 focus:outline-none focus:ring-2 focus:ring-indigo-300" />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700">Descripción del problema</label>
                    <textarea value={newTicket.body} onChange={e => setNewTicket(p=>({...p,body:e.target.value}))}
                      rows={5} placeholder="Describe el problema con detalle. Incluye: cuándo ocurrió, qué estabas haciendo, mensajes de error, etc."
                      className="w-full border rounded-lg px-3 py-2 text-sm mt-1 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-300" />
                  </div>
                  <button onClick={createTicket} disabled={analyzing || !newTicket.from || !newTicket.subject || !newTicket.body}
                    className="w-full bg-indigo-600 text-white py-2.5 rounded-lg font-medium hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition">
                    {analyzing ? "🤖 Analizando con IA..." : "Crear y clasificar ticket"}
                  </button>
                  <div className="text-xs text-gray-400 text-center">
                    Prueba con: "Mi jefe me está acosando, necesito hablar con alguien" → detección RRHH<br/>
                    "El servidor de producción cayó, afecta a todos" → Crítica automática
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
