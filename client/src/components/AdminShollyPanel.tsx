import { useCallback, useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import {
  Bell,
  Bot,
  Loader2,
  MessageSquarePlus,
  Mic,
  MicOff,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { adminExchangeShollyBridge } from '../lib/api';
import {
  ShollyApiError,
  isShollyBackendConfigured,
  shollyCheckSession,
  shollyCreateConversation,
  shollyGetNotifications,
  shollyListConversations,
  shollyListMessages,
  shollyMarkAlertRead,
  shollyRedeemBridgeCode,
  shollyStreamMessage,
  type ShollyAlert,
  type ShollyConversation,
  type ShollyMessage,
  type ShollyUser,
} from '../lib/shollyApi';
import {
  cancelSpeech,
  createVoiceInput,
  isSttSupported,
  isTtsSupported,
  speakReply,
} from '../lib/shollySpeech';

interface AdminShollyPanelProps {
  csrfToken: string;
}

export default function AdminShollyPanel({ csrfToken }: AdminShollyPanelProps) {
  const [connecting, setConnecting] = useState(true);
  const [user, setUser] = useState<ShollyUser | null>(null);
  const [connError, setConnError] = useState<string | null>(null);

  // Conversations & chat state
  const [conversations, setConversations] = useState<ShollyConversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ShollyMessage[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [streamDraft, setStreamDraft] = useState('');
  const [activeTool, setActiveTool] = useState<string | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);

  // Alerts drawer
  const [showAlerts, setShowAlerts] = useState(false);
  const [alerts, setAlerts] = useState<ShollyAlert[]>([]);
  const [unreadAlerts, setUnreadAlerts] = useState(0);

  // Voice controls
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [listening, setListening] = useState(false);
  const voiceRef = useRef<{ start: () => void; stop: () => void } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const backendConfigured = isShollyBackendConfigured();

  const loadWorkspaceData = useCallback(async () => {
    const [convs, feed] = await Promise.all([
      shollyListConversations(),
      shollyGetNotifications().catch(() => null),
    ]);
    setConversations(convs);
    if (feed) {
      setAlerts(feed.items);
      setUnreadAlerts(feed.unread_count);
    }
    if (convs.length > 0) {
      const firstId = convs[0].id;
      setActiveConvId(firstId);
      const msgs = await shollyListMessages(firstId);
      setMessages(msgs);
    } else {
      const created = await shollyCreateConversation('Admin Chief of Staff');
      setConversations([created]);
      setActiveConvId(created.id);
      setMessages([]);
    }
  }, []);

  const connectViaAdminBridge = useCallback(async () => {
    if (!backendConfigured) {
      setConnError('SHOLLY backend URL (VITE_SHOLLY_API_URL) is not configured for this build.');
      setConnecting(false);
      return;
    }
    setConnecting(true);
    setConnError(null);
    try {
      // Reuse existing in-memory SHOLLY session if still valid
      let authedUser = await shollyCheckSession();
      if (!authedUser) {
        const { exchangeCode } = await adminExchangeShollyBridge(csrfToken);
        authedUser = await shollyRedeemBridgeCode(exchangeCode);
      }
      setUser(authedUser);
      await loadWorkspaceData();
    } catch (err) {
      setUser(null);
      setConnError(
        err instanceof Error ? err.message : 'Unable to establish SHOLLY AI SSO session.'
      );
    } finally {
      setConnecting(false);
    }
  }, [backendConfigured, csrfToken, loadWorkspaceData]);

  useEffect(() => {
    void connectViaAdminBridge();
    return () => {
      cancelSpeech();
      voiceRef.current?.stop();
      abortRef.current?.abort();
    };
  }, [connectViaAdminBridge]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamDraft, activeTool]);

  async function handleSelectConversation(id: string) {
    setActiveConvId(id);
    setShowAlerts(false);
    setChatError(null);
    try {
      const msgs = await shollyListMessages(id);
      setMessages(msgs);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Failed to load conversation.');
    }
  }

  async function handleNewConversation() {
    setChatError(null);
    try {
      const created = await shollyCreateConversation('Admin Chief of Staff');
      setConversations((prev) => [created, ...prev]);
      setActiveConvId(created.id);
      setMessages([]);
      setShowAlerts(false);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Failed to create conversation.');
    }
  }

  function handleToggleVoiceInput() {
    if (listening) {
      voiceRef.current?.stop();
      setListening(false);
      return;
    }
    const rec = createVoiceInput({
      onTranscript: (text, isFinal) => {
        setInput(text);
        if (isFinal) setListening(false);
      },
      onError: (reason) => {
        setListening(false);
        if (reason !== 'aborted' && reason !== 'no-speech') {
          setChatError(`Voice input error: ${reason}`);
        }
      },
      onEnd: () => setListening(false),
    });
    if (!rec) {
      setChatError('Voice input is not supported in this browser.');
      return;
    }
    voiceRef.current = rec;
    setChatError(null);
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  }

  async function handleSend(e?: React.FormEvent) {
    e?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || streaming || !user) return;

    let targetConvId = activeConvId;
    if (!targetConvId) {
      try {
        const created = await shollyCreateConversation('Admin Chief of Staff');
        setConversations((prev) => [created, ...prev]);
        setActiveConvId(created.id);
        targetConvId = created.id;
      } catch (err) {
        setChatError(err instanceof Error ? err.message : 'Could not start conversation.');
        return;
      }
    }

    const clientMsgId =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `admin-${Date.now()}`;

    setMessages((prev) => [
      ...prev,
      {
        id: clientMsgId,
        conversation_id: targetConvId,
        role: 'user',
        content: trimmed,
        created_at: new Date().toISOString(),
      },
    ]);
    setInput('');
    setStreaming(true);
    setStreamDraft('');
    setActiveTool(null);
    setChatError(null);

    const controller = new AbortController();
    abortRef.current = controller;

    let accumulated = '';
    try {
      for await (const ev of shollyStreamMessage(targetConvId, trimmed, {
        clientMessageId: clientMsgId,
        signal: controller.signal,
      })) {
        if (ev.event === 'token' && typeof ev.data.delta === 'string') {
          accumulated += ev.data.delta;
          setStreamDraft(accumulated);
        } else if (ev.event === 'tool_start' && typeof ev.data.name === 'string') {
          setActiveTool(ev.data.name);
        } else if (ev.event === 'tool_result') {
          setActiveTool(null);
        } else if (ev.event === 'done') {
          const finalText =
            typeof ev.data.content === 'string' && ev.data.content.trim()
              ? ev.data.content
              : accumulated;
          if (finalText.trim()) {
            setMessages((prev) => [
              ...prev,
              {
                id: String(ev.data.message_id || `asst-${Date.now()}`),
                conversation_id: targetConvId,
                role: 'assistant',
                content: finalText,
                created_at: new Date().toISOString(),
              },
            ]);
            if (autoSpeak && isTtsSupported()) {
              speakReply(finalText);
            }
          }
          setStreamDraft('');
          setActiveTool(null);
        } else if (ev.event === 'error') {
          setChatError(String(ev.data.detail || ev.data.message || 'Assistant error.'));
        }
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        // stopped by user
      } else if (err instanceof ShollyApiError && err.status === 401) {
        setChatError('SHOLLY session expired. Click Reconnect to renew via your Admin session.');
        setUser(null);
      } else {
        setChatError(err instanceof Error ? err.message : 'Failed to stream response.');
      }
    } finally {
      setStreaming(false);
      setActiveTool(null);
      abortRef.current = null;
    }
  }

  async function handleMarkAlertRead(alertId: string) {
    try {
      await shollyMarkAlertRead(alertId);
      setAlerts((prev) => prev.map((a) => (a.id === alertId ? { ...a, is_read: true } : a)));
      setUnreadAlerts((c) => Math.max(0, c - 1));
    } catch {
      // ignore
    }
  }

  if (connecting) {
    return (
      <div className="rounded-3xl border border-white/10 bg-obsidian-950 p-10 text-center">
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#873eff]" />
        <p className="mt-3 text-sm font-medium text-zinc-200">
          Connecting to SHOLLY AI via secure Admin SSO…
        </p>
        <p className="mt-1 text-xs text-zinc-400">
          Validating your authenticated owner session automatically.
        </p>
      </div>
    );
  }

  if (connError || !user) {
    return (
      <div className="rounded-3xl border border-rose-500/30 bg-rose-500/5 p-6">
        <div className="flex items-center gap-2 text-sm font-semibold text-rose-300">
          <ShieldCheck className="h-4 w-4" />
          <span>SHOLLY AI Connection Unavailable</span>
        </div>
        <p className="mt-2 text-xs text-zinc-300">
          {connError || 'Your SHOLLY AI owner session is not active.'}
        </p>
        <button
          type="button"
          onClick={() => void connectViaAdminBridge()}
          className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#873eff] px-4 py-2 text-xs font-semibold text-white hover:bg-[#772ef0]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Reconnect SHOLLY AI
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Conversations Sidebar (Desktop) & Dropdown (Mobile) */}
      <aside className="rounded-3xl border border-white/10 bg-obsidian-950 p-4 lg:col-span-4 xl:col-span-3 flex flex-col">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#873eff] text-white">
              <Bot className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-white">SHOLLY AI</p>
              <p className="text-[11px] text-zinc-400">Owner SSO Active</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleNewConversation()}
            title="New conversation"
            className="inline-flex items-center gap-1 rounded-full bg-[#873eff]/20 px-2.5 py-1.5 text-[11px] font-semibold text-violet-200 hover:bg-[#873eff]/30"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            New
          </button>
        </div>

        {/* Mobile select */}
        <div className="mt-3 lg:hidden">
          <select
            aria-label="Select conversation"
            value={activeConvId ?? ''}
            onChange={(e) => void handleSelectConversation(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-obsidian-900 px-3 py-2 text-xs text-zinc-200 outline-none focus:border-[#873eff]"
          >
            {conversations.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title || 'Untitled conversation'}
              </option>
            ))}
          </select>
        </div>

        {/* Desktop conversation list */}
        <div className="mt-3 hidden lg:flex lg:flex-1 lg:flex-col lg:gap-1.5 lg:overflow-y-auto lg:max-h-[540px]">
          {conversations.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => void handleSelectConversation(c.id)}
              className={`w-full rounded-xl px-3 py-2 text-left text-xs transition ${
                activeConvId === c.id && !showAlerts
                  ? 'bg-[#873eff]/25 text-white border border-[#873eff]/50'
                  : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-200 border border-transparent'
              }`}
            >
              <div className="truncate font-medium">{c.title || 'Untitled conversation'}</div>
            </button>
          ))}
        </div>
      </aside>

      {/* Main Chat / Alerts Workspace */}
      <section className="flex h-[640px] max-h-[75vh] flex-col overflow-hidden rounded-3xl border border-white/10 bg-obsidian-950 lg:col-span-8 xl:col-span-9">
        {/* Toolbar */}
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div className="flex items-center gap-2 text-xs text-zinc-300">
            <Sparkles className="h-4 w-4 text-[#873eff]" />
            <span className="font-semibold text-white">
              {showAlerts ? 'Active Reminders & Alerts' : 'Chief of Staff Workspace'}
            </span>
            <span className="hidden sm:inline text-zinc-500">· {user.email}</span>
          </div>
          <div className="flex items-center gap-1.5">
            {isTtsSupported() && (
              <button
                type="button"
                onClick={() => {
                  const next = !autoSpeak;
                  if (!next) cancelSpeech();
                  setAutoSpeak(next);
                }}
                title={autoSpeak ? 'Disable spoken replies' : 'Enable spoken replies'}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/5 hover:text-white"
              >
                {autoSpeak ? (
                  <Volume2 className="h-4 w-4 text-[#873eff]" />
                ) : (
                  <VolumeX className="h-4 w-4" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowAlerts((v) => !v)}
              title="Reminders & Alerts"
              className="relative rounded-lg p-1.5 text-zinc-400 hover:bg-white/5 hover:text-white"
            >
              <Bell className="h-4 w-4" />
              {unreadAlerts > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                  {unreadAlerts}
                </span>
              )}
            </button>
          </div>
        </div>

        {showAlerts ? (
          <div className="flex-1 space-y-2 overflow-y-auto p-4">
            {alerts.length === 0 ? (
              <p className="py-12 text-center text-xs text-zinc-400">
                All caught up — no active alerts or due reminders.
              </p>
            ) : (
              alerts.map((a) => (
                <div
                  key={a.id}
                  className={`rounded-2xl border p-3.5 text-xs ${
                    a.is_read
                      ? 'border-white/10 bg-obsidian-900/60'
                      : 'border-[#873eff]/40 bg-[#873eff]/10'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-white">{a.title}</span>
                    {!a.is_read && (
                      <button
                        type="button"
                        onClick={() => void handleMarkAlertRead(a.id)}
                        className="text-[11px] font-medium text-violet-300 hover:underline"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                  {a.details && <p className="mt-1 text-zinc-300">{a.details}</p>}
                </div>
              ))
            )}
          </div>
        ) : (
          <>
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {messages.length === 0 && !streamDraft && (
                <div className="py-12 text-center text-xs text-zinc-400">
                  <Sparkles className="mx-auto mb-2 h-6 w-6 text-[#873eff]" />
                  <p className="font-medium text-white">
                    SHOLLY AI is ready, {user.full_name}.
                  </p>
                  <p className="mt-1">
                    Full access to your memory, tasks, calendar, Gmail, reminders, and missions.
                  </p>
                </div>
              )}

              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-[#873eff] text-white'
                        : 'border border-white/10 bg-obsidian-900 text-zinc-100'
                    }`}
                  >
                    {m.role === 'assistant' ? (
                      <div className="prose prose-sm prose-invert max-w-none">
                        <ReactMarkdown>{m.content}</ReactMarkdown>
                      </div>
                    ) : (
                      <p className="whitespace-pre-wrap">{m.content}</p>
                    )}
                  </div>
                  {m.role === 'assistant' && isTtsSupported() && (
                    <button
                      type="button"
                      onClick={() => speakReply(m.content)}
                      className="mt-1 flex items-center gap-1 px-1 text-[11px] text-zinc-400 hover:text-violet-300"
                    >
                      <Volume2 className="h-3 w-3" /> Read aloud
                    </button>
                  )}
                </div>
              ))}

              {activeTool && (
                <div className="text-xs italic text-violet-300">
                  Running tool: <span className="font-mono">{activeTool}</span>…
                </div>
              )}

              {streamDraft && (
                <div className="flex flex-col items-start">
                  <div className="max-w-[85%] rounded-2xl border border-white/10 bg-obsidian-900 px-4 py-2.5 text-sm leading-relaxed text-zinc-100">
                    <div className="prose prose-sm prose-invert max-w-none">
                      <ReactMarkdown>{streamDraft}</ReactMarkdown>
                    </div>
                  </div>
                </div>
              )}

              {chatError && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                  {chatError}
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            <form
              onSubmit={(e) => void handleSend(e)}
              className="flex items-end gap-2 border-t border-white/10 bg-obsidian-900/60 p-3"
            >
              {isSttSupported() && (
                <button
                  type="button"
                  onClick={handleToggleVoiceInput}
                  disabled={streaming}
                  title={listening ? 'Stop listening' : 'Voice input'}
                  className={`rounded-xl p-2.5 transition ${
                    listening
                      ? 'bg-rose-500 text-white'
                      : 'bg-obsidian-950 text-zinc-400 hover:text-violet-300 border border-white/10'
                  }`}
                >
                  {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </button>
              )}

              <textarea
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                placeholder={listening ? 'Listening…' : 'Message SHOLLY AI…'}
                className="max-h-28 min-h-[42px] flex-1 resize-none rounded-xl border border-white/10 bg-obsidian-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#873eff]"
              />

              {streaming ? (
                <button
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  title="Stop generating"
                  className="rounded-xl bg-rose-500 p-2.5 text-white hover:bg-rose-600"
                >
                  <Square className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  title="Send message"
                  className="rounded-xl bg-[#873eff] p-2.5 text-white transition hover:bg-[#772ef0] disabled:opacity-40"
                >
                  <Send className="h-4 w-4" />
                </button>
              )}
            </form>
          </>
        )}
      </section>
    </div>
  );
}
