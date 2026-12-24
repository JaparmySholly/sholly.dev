import { useCallback, useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import {
  Bell,
  Bot,
  Lock,
  LogOut,
  MessageSquarePlus,
  Mic,
  MicOff,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  ShollyApiError,
  isShollyBackendConfigured,
  shollyCheckSession,
  shollyCreateConversation,
  shollyGetNotifications,
  shollyListConversations,
  shollyListMessages,
  shollyLogin,
  shollyLogout,
  shollyMarkAlertRead,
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

export default function ShollyAssistantWidget() {
  const [open, setOpen] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState<ShollyUser | null>(null);

  // Login form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Chat state
  const [conversations, setConversations] = useState<ShollyConversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ShollyMessage[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [streamDraft, setStreamDraft] = useState('');
  const [activeTool, setActiveTool] = useState<string | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);

  // Notifications state
  const [showAlerts, setShowAlerts] = useState(false);
  const [alerts, setAlerts] = useState<ShollyAlert[]>([]);
  const [unreadAlerts, setUnreadAlerts] = useState(0);

  // Voice state
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [listening, setListening] = useState(false);
  const voiceRef = useRef<{ start: () => void; stop: () => void } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const backendConfigured = isShollyBackendConfigured();

  const loadWorkspaceData = useCallback(async () => {
    try {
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
        const created = await shollyCreateConversation('Portfolio Assistant');
        setConversations([created]);
        setActiveConvId(created.id);
        setMessages([]);
      }
    } catch (err) {
      if (err instanceof ShollyApiError && err.status === 401) {
        setUser(null);
      } else {
        setChatError(err instanceof Error ? err.message : 'Failed to load SHOLLY conversations.');
      }
    }
  }, []);

  useEffect(() => {
    if (!open || authChecked) return;
    let active = true;
    void (async () => {
      const sessionUser = await shollyCheckSession();
      if (!active) return;
      setUser(sessionUser);
      setAuthChecked(true);
      if (sessionUser) {
        await loadWorkspaceData();
      }
    })();
    return () => {
      active = false;
    };
  }, [open, authChecked, loadWorkspaceData]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamDraft, activeTool]);

  useEffect(() => {
    return () => {
      cancelSpeech();
      voiceRef.current?.stop();
      abortRef.current?.abort();
    };
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setAuthBusy(true);
    setAuthError(null);
    try {
      const loggedIn = await shollyLogin(email.trim(), password);
      setUser(loggedIn);
      setPassword('');
      await loadWorkspaceData();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleLogout() {
    cancelSpeech();
    abortRef.current?.abort();
    await shollyLogout();
    setUser(null);
    setConversations([]);
    setActiveConvId(null);
    setMessages([]);
    setAlerts([]);
    setUnreadAlerts(0);
    setStreamDraft('');
    setChatError(null);
  }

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
      const created = await shollyCreateConversation('Portfolio Chat');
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
        if (isFinal) {
          setListening(false);
        }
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
        const created = await shollyCreateConversation('Portfolio Chat');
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
        : `pf-${Date.now()}`;

    const optimisticUserMsg: ShollyMessage = {
      id: clientMsgId,
      conversation_id: targetConvId,
      role: 'user',
      content: trimmed,
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, optimisticUserMsg]);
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
            const assistantMsg: ShollyMessage = {
              id: String(ev.data.message_id || `asst-${Date.now()}`),
              conversation_id: targetConvId,
              role: 'assistant',
              content: finalText,
              created_at: new Date().toISOString(),
            };
            setMessages((prev) => [...prev, assistantMsg]);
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
        setUser(null);
        setAuthError('Session expired. Please sign in again.');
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

  return (
    <>
      {/* Floating Launcher Orb */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open SHOLLY AI Chief of Staff (Owner Access)"
          title="SHOLLY AI — Private Owner Assistant"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-[#873eff] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-[#873eff]/30 transition-all hover:scale-105 hover:bg-[#772ef0] focus:outline-none focus:ring-2 focus:ring-[#873eff]/60"
        >
          <Sparkles className="h-4 w-4" />
          <span className="hidden sm:inline">SHOLLY AI</span>
          {user && unreadAlerts > 0 ? (
            <span className="ml-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[11px] font-bold">
              {unreadAlerts > 9 ? '9+' : unreadAlerts}
            </span>
          ) : (
            <Lock className="h-3.5 w-3.5 opacity-80" />
          )}
        </button>
      )}

      {/* Floating Assistant Panel */}
      {open && (
        <div
          role="dialog"
          aria-label="SHOLLY AI Chief of Staff"
          className="fixed inset-2 z-50 flex flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] shadow-2xl sm:inset-auto sm:bottom-5 sm:right-5 sm:h-[620px] sm:max-h-[84vh] sm:w-[420px]"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[#873eff]/10 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#873eff] text-white">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-sm font-semibold">
                  <span>SHOLLY AI</span>
                  <span className="rounded-full bg-[#873eff]/20 px-1.5 py-0.5 text-[10px] font-medium text-[#873eff]">
                    Private
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {user ? `Signed in as ${user.full_name}` : 'Owner authentication required'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {user && (
                <>
                  {isTtsSupported() && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = !autoSpeak;
                        if (!next) cancelSpeech();
                        setAutoSpeak(next);
                      }}
                      title={autoSpeak ? 'Disable spoken replies' : 'Enable spoken replies'}
                      className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
                    >
                      {autoSpeak ? <Volume2 className="h-4 w-4 text-[#873eff]" /> : <VolumeX className="h-4 w-4" />}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowAlerts((v) => !v)}
                    title="Notifications & Reminders"
                    className="relative rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
                  >
                    <Bell className="h-4 w-4" />
                    {unreadAlerts > 0 && (
                      <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                        {unreadAlerts}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleNewConversation()}
                    title="New conversation"
                    className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
                  >
                    <MessageSquarePlus className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    title="Sign out"
                    className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
                  >
                    <LogOut className="h-4 w-4" />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  cancelSpeech();
                  setOpen(false);
                }}
                aria-label="Close SHOLLY AI"
                className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Body: Unauthenticated Owner Gate */}
          {!user ? (
            <div className="flex flex-1 flex-col justify-center p-6">
              <div className="mb-4 flex items-center gap-2 text-xs font-medium text-[#873eff]">
                <ShieldCheck className="h-4 w-4" />
                <span>Restricted Chief of Staff Access</span>
              </div>
              <h3 className="text-base font-semibold">Sign in to SHOLLY AI</h3>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                This assistant connects to your private SHOLLY AI memory, calendar, tasks, and
                reminders. Public portfolio visitors cannot access it.
              </p>

              {!backendConfigured && (
                <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-600 dark:text-amber-300">
                  SHOLLY backend URL is not configured for this build. Set{' '}
                  <code className="font-mono">VITE_SHOLLY_API_URL</code> to your HTTPS SHOLLY API
                  origin and rebuild.
                </div>
              )}

              {authError && (
                <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-300">
                  {authError}
                </div>
              )}

              <form onSubmit={(e) => void handleLogin(e)} className="mt-5 space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    Owner Email
                  </label>
                  <input
                    type="email"
                    required
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@example.com"
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm outline-none focus:border-[#873eff]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm outline-none focus:border-[#873eff]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authBusy || !backendConfigured}
                  className="w-full rounded-xl bg-[#873eff] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#772ef0] disabled:opacity-50"
                >
                  {authBusy ? 'Authenticating…' : 'Sign In'}
                </button>
              </form>
            </div>
          ) : showAlerts ? (
            /* Notifications Drawer */
            <div className="flex flex-1 flex-col overflow-hidden">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-2.5 text-xs">
                <span className="font-semibold">Active Reminders &amp; Alerts</span>
                <button
                  type="button"
                  onClick={() => setShowAlerts(false)}
                  className="text-[#873eff] hover:underline"
                >
                  Back to chat
                </button>
              </div>
              <div className="flex-1 space-y-2 overflow-y-auto p-3">
                {alerts.length === 0 ? (
                  <p className="py-10 text-center text-xs text-[var(--text-muted)]">
                    All caught up — no active alerts or due reminders.
                  </p>
                ) : (
                  alerts.map((a) => (
                    <div
                      key={a.id}
                      className={`rounded-xl border p-3 text-xs ${
                        a.is_read
                          ? 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50'
                          : 'border-[#873eff]/40 bg-[#873eff]/5'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold">{a.title}</span>
                        <div className="flex items-center gap-1">
                          {isTtsSupported() && (
                            <button
                              type="button"
                              onClick={() =>
                                speakReply(a.details ? `${a.title}. ${a.details}` : a.title)
                              }
                              title="Read aloud"
                              className="rounded p-1 hover:bg-[var(--bg-elevated)]"
                            >
                              <Volume2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {!a.is_read && (
                            <button
                              type="button"
                              onClick={() => void handleMarkAlertRead(a.id)}
                              className="text-[11px] font-medium text-[#873eff] hover:underline"
                            >
                              Mark read
                            </button>
                          )}
                        </div>
                      </div>
                      {a.details && (
                        <p className="mt-1 text-[var(--text-secondary)]">{a.details}</p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : (
            /* Authenticated Chat Interface */
            <>
              {conversations.length > 1 && (
                <div className="border-b border-[var(--border-subtle)] px-3 py-2">
                  <select
                    aria-label="Select conversation"
                    value={activeConvId ?? ''}
                    onChange={(e) => void handleSelectConversation(e.target.value)}
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs outline-none focus:border-[#873eff]"
                  >
                    {conversations.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title || 'Untitled conversation'}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex-1 space-y-3 overflow-y-auto p-4">
                {messages.length === 0 && !streamDraft && (
                  <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                    <Sparkles className="mx-auto mb-2 h-6 w-6 text-[#873eff]" />
                    <p className="font-medium text-[var(--text-primary)]">
                      SHOLLY AI is ready, {user.full_name}.
                    </p>
                    <p className="mt-1">
                      Ask about your tasks, schedule, emails, reminders, or active missions.
                    </p>
                  </div>
                )}

                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                        m.role === 'user'
                          ? 'bg-[#873eff] text-white'
                          : 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      }`}
                    >
                      {m.role === 'assistant' ? (
                        <div className="prose prose-sm max-w-none dark:prose-invert">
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
                        className="mt-1 flex items-center gap-1 px-1 text-[11px] text-[var(--text-muted)] hover:text-[#873eff]"
                      >
                        <Volume2 className="h-3 w-3" /> Read aloud
                      </button>
                    )}
                  </div>
                ))}

                {activeTool && (
                  <div className="text-xs italic text-[#873eff]">
                    Running tool: <span className="font-mono">{activeTool}</span>…
                  </div>
                )}

                {streamDraft && (
                  <div className="flex flex-col items-start">
                    <div className="max-w-[88%] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm leading-relaxed">
                      <div className="prose prose-sm max-w-none dark:prose-invert">
                        <ReactMarkdown>{streamDraft}</ReactMarkdown>
                      </div>
                    </div>
                  </div>
                )}

                {chatError && (
                  <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-600 dark:text-rose-300">
                    {chatError}
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Input Bar */}
              <form
                onSubmit={(e) => void handleSend(e)}
                className="flex items-end gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-card)] p-3"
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
                        : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[#873eff]'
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
                  className="max-h-28 min-h-[40px] flex-1 resize-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm outline-none focus:border-[#873eff]"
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
        </div>
      )}
    </>
  );
}
