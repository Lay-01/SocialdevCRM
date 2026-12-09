import { useEffect, useRef, useState } from "react";
import { Button, Input, useToast } from "@/components/ui";
import { loadInsights } from "@/lib/insights";
import { formatCurrency } from "@/lib/utils";
import { startCrmTour, destroyCrmTour, isTourActive } from "./crmTour";
import {
  Sparkles,
  Sparkle,
  X,
  Send,
  ArrowLeft,
  Lightbulb,
  Users,
  Wallet,
  FolderKanban,
  Map,
  Loader2,
} from "lucide-react";

/**
 * Floating CRM Assistant (read-only).
 * Live insights via existing services, predefined quick actions, a
 * deterministic command matcher (no LLM), a Driver.js guided tour, and a
 * draggable launcher the user can place anywhere on screen.
 */

const ICON = 52;
const GAP = 8;
const PANEL_W = 352;

const QUICK_ACTIONS = [
  { id: "insights", label: "Give Me CRM Insights", icon: Lightbulb },
  { id: "leads", label: "Show Lead Performance", icon: Users },
  { id: "revenue", label: "Show Revenue and Profit", icon: Wallet },
  { id: "projects", label: "Project Overview", icon: FolderKanban },
  { id: "tour", label: "Get CRM Tour", icon: Map },
];

const FALLBACK =
  "I can currently help you with CRM insights, lead performance, revenue and profit, project overview, and a guided CRM tour. Please select one of these actions.";

const WELCOME = {
  id: "welcome",
  role: "assistant",
  text: "Hi! I'm your CRM Assistant. I can show live insights from your CRM or guide you around. What would you like to do?",
  time: new Date(),
};

let messageId = 1;
const nextId = () => `m${messageId++}`;

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

function buildInsightsMessage(data) {
  const { leads, projects, finance } = data;
  return {
    text: [
      "Here is your current CRM overview.",
      "",
      `You currently have ${leads.total} leads and ${projects.active} active projects.`,
      "",
      `Your recorded revenue is ${formatCurrency(finance.revenue)} and your calculated profit is ${formatCurrency(finance.netProfit)}.`,
      "",
      `Your lead conversion rate is ${leads.conversionRate}%.`,
      "",
      "Consider reviewing pending leads to identify potential opportunities.",
    ].join("\n"),
    stats: [
      { label: "Total Leads", value: String(leads.total) },
      { label: "New Leads", value: String(leads.new) },
      { label: "Converted Leads", value: String(leads.won) },
      { label: "Pending Leads", value: String(leads.pending) },
      { label: "Active Projects", value: String(projects.active) },
      { label: "Completed Projects", value: String(projects.completed) },
      { label: "Total Revenue", value: formatCurrency(finance.revenue) },
      { label: "Total Expenses", value: formatCurrency(finance.expenses) },
      { label: "Net Profit", value: formatCurrency(finance.netProfit) },
      { label: "Conversion Rate", value: `${leads.conversionRate}%` },
    ],
  };
}

function buildLeadsMessage(data) {
  const { leads } = data;
  return {
    text: [
      "Here is your lead performance.",
      "",
      `You have ${leads.total} total leads. ${leads.new} are new, ${leads.won} converted, ${leads.pending} pending, and ${leads.lost} lost.`,
      "",
      `Your lead conversion rate is ${leads.conversionRate}%.`,
    ].join("\n"),
    stats: [
      { label: "Total Leads", value: String(leads.total) },
      { label: "New", value: String(leads.new) },
      { label: "Converted", value: String(leads.won) },
      { label: "Pending", value: String(leads.pending) },
      { label: "Lost", value: String(leads.lost) },
      { label: "Conversion", value: `${leads.conversionRate}%` },
    ],
    list: {
      title: "Distribution by status",
      items: leads.distribution.map((d) => ({ label: d.label, value: String(d.value) })),
    },
  };
}

function buildRevenueMessage(data) {
  const { finance, revenueOverTime } = data;
  return {
    text: [
      "Here is your revenue and profit.",
      "",
      `Recorded revenue (payments received) is ${formatCurrency(finance.revenue)} against a total project value of ${formatCurrency(finance.totalValue)}.`,
      "",
      `Outstanding (pending) amount is ${formatCurrency(finance.pending)}. Total expenses are ${formatCurrency(finance.expenses)}.`,
      "",
      `Net profit (received − expenses) is ${formatCurrency(finance.netProfit)}.`,
      "",
      "Note: project value, revenue, and profit are distinct metrics and are reported separately.",
    ].join("\n"),
    stats: [
      { label: "Total Project Value", value: formatCurrency(finance.totalValue) },
      { label: "Revenue (Received)", value: formatCurrency(finance.revenue) },
      { label: "Outstanding", value: formatCurrency(finance.pending) },
      { label: "Total Expenses", value: formatCurrency(finance.expenses) },
      { label: "Expected Profit", value: formatCurrency(finance.expectedProfit) },
      { label: "Net Profit", value: formatCurrency(finance.netProfit) },
    ],
    list: {
      title: "Revenue over time (last 6 months)",
      items: revenueOverTime.map((m) => ({ label: m.label, value: formatCurrency(m.revenue) })),
    },
  };
}

function buildProjectsMessage(data) {
  const { projects } = data;
  return {
    text: [
      "Here is your project overview.",
      "",
      `You have ${projects.total} projects: ${projects.active} active, ${projects.completed} completed, and ${projects.pendingApproval} pending approval.`,
      "",
      `Additionally, ${projects.rejected} were rejected and ${projects.cancelled} cancelled.`,
    ].join("\n"),
    stats: [
      { label: "Total Projects", value: String(projects.total) },
      { label: "Active", value: String(projects.active) },
      { label: "Completed", value: String(projects.completed) },
      { label: "Pending Approval", value: String(projects.pendingApproval) },
    ],
    list: {
      title: "Project status distribution",
      items: projects.distribution.map((d) => ({ label: d.label, value: String(d.value) })),
    },
  };
}

const BUILDERS = {
  insights: buildInsightsMessage,
  leads: buildLeadsMessage,
  revenue: buildRevenueMessage,
  projects: buildProjectsMessage,
};

const COMMANDS = [
  { test: /tour|guide|walkthrough/i, action: "tour" },
  { test: /insight|overview|summary/i, action: "insights" },
  { test: /lead/i, action: "leads" },
  { test: /revenue|profit|finance|money|payment/i, action: "revenue" },
  { test: /project/i, action: "projects" },
];

export default function CrmAssistant() {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [showActions, setShowActions] = useState(true);
  const [messages, setMessages] = useState([WELCOME]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [pos, setPos] = useState(() => ({
    x: Math.max(8, window.innerWidth - ICON - 16),
    y: Math.max(8, window.innerHeight - ICON - 16),
  }));
  const scrollRef = useRef(null);
  const dragRef = useRef(null);
  const movedRef = useRef(false);
  const lastFetchRef = useRef(0);

  useEffect(() => {
    const node = scrollRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages, loading, open, showActions]);

  useEffect(() => () => destroyCrmTour(), []);

  function pushMessage(message) {
    setMessages((current) => [...current, { id: nextId(), time: new Date(), ...message }]);
  }

  async function runAction(actionId, label) {
    if (loading) return;
    setShowActions(false);
    if (label) pushMessage({ role: "user", text: label });
    setLoading(true);

    try {
      if (actionId === "tour") {
        if (isTourActive()) {
          pushMessage({ role: "assistant", text: "The CRM tour is already running." });
        } else {
          const started = startCrmTour();
          pushMessage({
            role: "assistant",
            text: started
              ? "Starting your guided CRM tour. Use Next / Previous to navigate, or Skip to exit."
              : "I couldn't find the navigation targets for the tour on this screen.",
          });
        }
      } else {
        const now = Date.now();
        if (now - lastFetchRef.current < 1_000) return; // client-side cooldown
        lastFetchRef.current = now;
        const data = await loadInsights();
        pushMessage({ role: "assistant", ...BUILDERS[actionId](data) });
      }
    } catch {
      // Never surface raw server/DB error details to the user.
      pushMessage({
        role: "assistant",
        text: "I couldn't load live CRM data right now. Please try again.",
      });
      toast.error("Couldn't load live CRM data.");
    } finally {
      setLoading(false);
    }
  }

  function handleSend(event) {
    event.preventDefault();
    const value = input.trim();
    if (!value || loading) return;
    setInput("");
    setShowActions(false);
    const command = COMMANDS.find((entry) => entry.test.test(value));
    if (!command) {
      pushMessage({ role: "user", text: value });
      pushMessage({ role: "assistant", text: FALLBACK });
      return;
    }
    runAction(command.action, value);
  }

  /* ----------------------------- Drag to move ----------------------------- */
  function onPointerDown(event) {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { dx: event.clientX - pos.x, dy: event.clientY - pos.y };
    movedRef.current = false;
  }

  function onPointerMove(event) {
    if (!dragRef.current) return;
    const x = clamp(event.clientX - dragRef.current.dx, 8, window.innerWidth - ICON - 8);
    const y = clamp(event.clientY - dragRef.current.dy, 8, window.innerHeight - ICON - 8);
    if (Math.abs(x - pos.x) > 2 || Math.abs(y - pos.y) > 2) movedRef.current = true;
    setPos({ x, y });
  }

  function onPointerUp(event) {
    if (dragRef.current) {
      dragRef.current = null;
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function toggleOpen() {
    if (movedRef.current) return; // was a drag, not a click
    setOpen((value) => !value);
  }

  /* --------------------------- Panel placement ---------------------------- */
  const above = pos.y > window.innerHeight / 2;
  let panelLeft = pos.x;
  if (panelLeft + PANEL_W > window.innerWidth - 8) panelLeft = window.innerWidth - PANEL_W - 8;
  if (panelLeft < 8) panelLeft = 8;
  const panelStyle = {
    left: panelLeft,
    width: `min(${PANEL_W}px, calc(100vw - 16px))`,
    maxHeight: Math.min(window.innerHeight * 0.7, 560),
    ...(above ? { bottom: window.innerHeight - pos.y + GAP } : { top: pos.y + ICON + GAP }),
  };

  return (
    <>
      {open ? (
        <div
          className="fixed z-40 flex flex-col overflow-hidden rounded-card bg-surface shadow-card ring-1 ring-slate-200/60"
          style={panelStyle}
          role="dialog"
          aria-label="CRM Assistant"
        >
          <header className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div className="flex items-center gap-2">
              {!showActions ? (
                <button
                  type="button"
                  onClick={() => setShowActions(true)}
                  aria-label="Back to quick actions"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <ArrowLeft size={16} aria-hidden="true" />
                </button>
              ) : null}
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-white text-black">
                <Sparkles size={16} aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900">CRM Assistant</p>
                <p className="text-[11px] text-slate-400">Live insights · read-only</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close assistant"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </header>

          <div ref={scrollRef} className="scrollbar-thin flex-1 space-y-3 overflow-y-auto p-4">
            {showActions ? (
              <div className="space-y-1.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Quick actions
                </p>
                {QUICK_ACTIONS.map((action) => {
                  const Icon = action.icon;
                  return (
                    <button
                      key={action.id}
                      type="button"
                      onClick={() => runAction(action.id)}
                      className="flex w-full items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-200 hover:text-slate-900"
                    >
                      <Icon size={14} aria-hidden="true" />
                      {action.label}
                    </button>
                  );
                })}
                <p className="pt-1 text-[10px] text-slate-400">
                  Tip: drag the floating icon to move it anywhere.
                </p>
              </div>
            ) : null}

            {messages.map((message) => (
              <div
                key={message.id}
                className={message.role === "user" ? "flex justify-end" : "flex justify-start"}
              >
                <div
                  className={
                    message.role === "user"
                      ? "max-w-[85%] rounded-xl bg-white px-3 py-2 text-xs text-black"
                      : "max-w-[92%] space-y-2 rounded-xl bg-elevated px-3 py-2 text-xs text-slate-700 ring-1 ring-slate-200/60"
                  }
                >
                  <p className="whitespace-pre-line leading-relaxed">{message.text}</p>

                  {message.stats ? (
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      {message.stats.map((stat) => (
                        <div key={stat.label} className="rounded-lg bg-slate-100 px-2 py-1.5">
                          <p className="text-[10px] text-slate-400">{stat.label}</p>
                          <p className="tabular-nums text-xs font-semibold text-slate-900">{stat.value}</p>
                        </div>
                      ))}
                    </div>
                  ) : null}

                  {message.list ? (
                    <div className="pt-1">
                      <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        {message.list.title}
                      </p>
                      <ul className="space-y-0.5">
                        {message.list.items.map((item) => (
                          <li key={item.label} className="flex justify-between gap-2">
                            <span className="text-slate-500">{item.label}</span>
                            <span className="tabular-nums font-medium text-slate-700">{item.value}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  <p className="pt-0.5 text-[10px] text-slate-400">
                    {message.time.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
              </div>
            ))}

            {loading ? (
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                <span>Loading live CRM data…</span>
              </div>
            ) : null}
          </div>

          <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-slate-100 p-3">
            <Input
              hideLabel
              label="Ask the CRM Assistant"
              placeholder="Ask about leads, revenue, projects…"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              className="text-xs"
            />
            <Button type="submit" size="sm" disabled={loading || !input.trim()} aria-label="Send message">
              {loading ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
            </Button>
          </form>
        </div>
      ) : null}

      <button
        type="button"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onClick={toggleOpen}
        data-tour="/assistant"
        data-tour-label="CRM Assistant"
        aria-label={open ? "Close CRM Assistant" : "Open CRM Assistant"}
        aria-expanded={open}
        style={{ left: pos.x, top: pos.y, touchAction: "none" }}
        className="fixed z-40 grid cursor-move place-items-center rounded-full bg-black text-white ring-1 ring-white/30 transition duration-200 ease-out hover:scale-105 hover:brightness-110 active:scale-95"
      >
        <span className="grid place-items-center" style={{ width: ICON, height: ICON }}>
          {open ? (
            <X size={20} strokeWidth={1.5} aria-hidden="true" />
          ) : (
            <Sparkle size={22} strokeWidth={1.5} aria-hidden="true" />
          )}
        </span>
      </button>
    </>
  );
}