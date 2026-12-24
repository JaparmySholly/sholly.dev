import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  Bell,
  Bot,
  Check,
  CheckCheck,
  Clock,
  Eraser,
  Link2,
  Loader2,
  Mail,
  MessageSquare,
  MessageSquarePlus,
  Mic,
  MicOff,
  Pencil,
  Play,
  RefreshCw,
  Rocket,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  Unlink,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { adminExchangeShollyBridge } from '../lib/api';
import {
  ShollyApiError,
  isShollyBackendConfigured,
  shollyApproveApproval,
  shollyApproveMissionStep,
  shollyArchiveConversation,
  shollyCancelMission,
  shollyCheckSession,
  shollyClearConversation,
  shollyCompleteReminder,
  shollyConnectGoogle,
  shollyCreateConversation,
  shollyCreateMission,
  shollyCreateReminder,
  shollyDeleteConversation,
  shollyDisconnectGoogle,
  shollyDismissAlert,
  shollyGetGoogleStatus,
  shollyGetNotifications,
  shollyListApprovals,
  shollyListConversations,
  shollyListMessages,
  shollyListMissions,
  shollyListReminders,
  shollyMarkAlertRead,
  shollyMarkAllAlertsRead,
  shollyRedeemBridgeCode,
  shollyRejectApproval,
  shollyRejectMissionStep,
  shollyRestoreConversation,
  shollyResumeMission,
  shollySnoozeReminder,
  shollyStartMission,
  shollyStreamMessage,
  shollyUpdateConversation,
  type ShollyAlert,
  type ShollyApproval,
  type ShollyConversation,
  type ShollyGoogleStatus,
  type ShollyMessage,
  type ShollyMission,
  type ShollyReminder,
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

type ShollyView = 'chat' | 'missions' | 'approvals' | 'alerts' | 'google';

interface ToolBadge {
  name: string;
  ok?: boolean;
  running?: boolean;
}

interface RenderBlock {
  key: string;
  role: 'user' | 'assistant';
  content: string;
  tools: ToolBadge[];
  contextLabel?: string | null;
}

function displayConvTitle(conv: Pick<ShollyConversation, 'title'> | null | undefined): string {
  const raw = (conv?.title ?? '').trim();
  if (!raw || raw.toLowerCase() === 'admin chief of staff') {
    return 'New conversation';
  }
  return raw;
}

function formatContextLabel(meta?: Record<string, unknown>): string | null {
  const ctx = meta?.context_used as
    | { mode?: string; is_analytical?: boolean; counts?: Record<string, number> }
    | undefined;
  if (!ctx || !ctx.mode || ctx.mode === 'NONE') return null;
  const counts = ctx.counts ?? {};
  const parts: string[] = [];
  for (const [k, label] of [
    ['tasks', 'tasks'],
    ['projects', 'projects'],
    ['memories', 'memories'],
    ['commitments', 'commitments'],
  ] as const) {
    const n = counts[k] ?? 0;
    if (n > 0) parts.push(`${n} ${label}`);
  }
  const mode =
    ctx.mode === 'BRIEFING'
      ? ctx.is_analytical
        ? 'Briefing + AI'
        : 'Briefing'
      : ctx.mode === 'FOCUSED'
        ? 'Focused'
        : 'Minimal';
  return parts.length > 0 ? `Context: ${mode} · ${parts.join(', ')}` : `Context: ${mode}`;
}

function buildRenderBlocks(messages: ShollyMessage[]): RenderBlock[] {
  const blocks: RenderBlock[] = [];
  const toolOkById = new Map<string, boolean>();
  for (const m of messages) {
    if (m.role === 'tool') {
      const meta = m.metadata ?? m.extra_metadata ?? {};
      const id = String(meta.tool_call_id ?? '');
      if (id) {
        try {
          const parsed = JSON.parse(m.content) as { ok?: boolean };
          toolOkById.set(id, parsed.ok !== false);
        } catch {
          toolOkById.set(id, true);
        }
      }
    }
  }

  let pendingTools: ToolBadge[] = [];
  for (const m of messages) {
    const meta = m.metadata ?? m.extra_metadata ?? {};
    if (m.role === 'user') {
      blocks.push({ key: m.id, role: 'user', content: m.content, tools: [] });
    } else if (m.role === 'assistant') {
      const rawCalls = Array.isArray(meta.tool_calls)
        ? (meta.tool_calls as Array<{ id?: string; name?: string }>)
        : [];
      for (const tc of rawCalls) {
        if (tc?.name) {
          pendingTools.push({
            name: tc.name,
            ok: tc.id ? toolOkById.get(tc.id) : true,
          });
        }
      }
      if (m.content.trim()) {
        blocks.push({
          key: m.id,
          role: 'assistant',
          content: m.content,
          tools: pendingTools,
          contextLabel: formatContextLabel(meta),
        });
        pendingTools = [];
      }
    }
  }
  return blocks;
}

export default function AdminShollyPanel({ csrfToken }: AdminShollyPanelProps) {
  const [connecting, setConnecting] = useState(true);
  const [user, setUser] = useState<ShollyUser | null>(null);
  const [connError, setConnError] = useState<string | null>(null);
  const [view, setView] = useState<ShollyView>('chat');

  // Conversations & multi-chat state
  const [conversations, setConversations] = useState<ShollyConversation[]>([]);
  const [showArchived, setShowArchived] = useState(false);
  const [convSearch, setConvSearch] = useState('');
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [convBusyId, setConvBusyId] = useState<string | null>(null);

  // Messages & streaming state
  const [messages, setMessages] = useState<ShollyMessage[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [streamDraft, setStreamDraft] = useState('');
  const [liveTools, setLiveTools] = useState<ToolBadge[]>([]);
  const [chatError, setChatError] = useState<string | null>(null);
  const [failedPrompt, setFailedPrompt] = useState<string | null>(null);

  // Independent scroll state (NEVER uses scrollIntoView on document)
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const isNearBottomRef = useRef(true);
  const [showScrollToLatest, setShowScrollToLatest] = useState(false);

  // Missions, Approvals, Alerts & Reminders, Google
  const [missions, setMissions] = useState<ShollyMission[]>([]);
  const [missionInput, setMissionInput] = useState('');
  const [missionBusy, setMissionBusy] = useState(false);
  const [approvals, setApprovals] = useState<ShollyApproval[]>([]);
  const [alerts, setAlerts] = useState<ShollyAlert[]>([]);
  const [unreadAlerts, setUnreadAlerts] = useState(0);
  const [reminders, setReminders] = useState<ShollyReminder[]>([]);
  const [remTitle, setRemTitle] = useState('');
  const [remWhen, setRemWhen] = useState('');
  const [remRecurrence, setRemRecurrence] = useState<'none' | 'daily' | 'weekdays' | 'weekly'>('none');
  const [googleStatus, setGoogleStatus] = useState<ShollyGoogleStatus | null>(null);
  const [panelNotice, setPanelNotice] = useState<string | null>(null);
  const [panelBusy, setPanelBusy] = useState(false);

  // Voice controls
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [listening, setListening] = useState(false);
  const voiceRef = useRef<{ start: () => void; stop: () => void } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const backendConfigured = isShollyBackendConfigured();

  const scrollContainerToBottom = useCallback(() => {
    const el = messagesContainerRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
    isNearBottomRef.current = true;
    setShowScrollToLatest(false);
  }, []);

  const handleMessagesScroll = useCallback(() => {
    const el = messagesContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const near = distanceFromBottom < 80;
    isNearBottomRef.current = near;
    setShowScrollToLatest(!near && el.scrollHeight > el.clientHeight + 40);
  }, []);

  const refreshAuxiliaryData = useCallback(async () => {
    const [feed, miss, appr, rems, goog] = await Promise.all([
      shollyGetNotifications().catch(() => null),
      shollyListMissions().catch(() => null),
      shollyListApprovals().catch(() => null),
      shollyListReminders().catch(() => null),
      shollyGetGoogleStatus().catch(() => null),
    ]);
    if (feed) {
      setAlerts(feed.items);
      setUnreadAlerts(feed.unread_count);
    }
    if (miss) setMissions(miss);
    if (appr) setApprovals(appr);
    if (rems) setReminders(rems);
    if (goog) setGoogleStatus(goog);
  }, []);

  const loadWorkspaceData = useCallback(async () => {
    const [convs] = await Promise.all([
      shollyListConversations({ includeArchived: true, limit: 80 }),
      refreshAuxiliaryData(),
    ]);
    setConversations(convs);
    const activeOnly = convs.filter((c) => !c.is_archived);
    if (activeOnly.length > 0) {
      const firstId = activeOnly[0].id;
      setActiveConvId(firstId);
      setLoadingMsgs(true);
      try {
        const msgs = await shollyListMessages(firstId);
        setMessages(msgs);
      } finally {
        setLoadingMsgs(false);
      }
    } else {
      const created = await shollyCreateConversation();
      setConversations([created, ...convs]);
      setActiveConvId(created.id);
      setMessages([]);
    }
  }, [refreshAuxiliaryData]);

  const connectViaAdminBridge = useCallback(async () => {
    if (!backendConfigured) {
      setConnError('SHOLLY backend URL (VITE_SHOLLY_API_URL) is not configured for this build.');
      setConnecting(false);
      return;
    }
    setConnecting(true);
    setConnError(null);
    try {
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

  // Only auto-scroll the INNER message container during active streaming if user is already near bottom.
  // Never runs on initial load and never calls scrollIntoView (which scrolls the outer document).
  useEffect(() => {
    if (!streaming) return;
    if (isNearBottomRef.current) {
      const el = messagesContainerRef.current;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    }
  }, [streamDraft, liveTools, streaming]);

  const filteredConversations = useMemo(() => {
    const q = convSearch.trim().toLowerCase();
    return conversations.filter((c) => {
      if (Boolean(c.is_archived) !== showArchived) return false;
      if (!q) return true;
      return displayConvTitle(c).toLowerCase().includes(q);
    });
  }, [conversations, showArchived, convSearch]);

  const renderBlocks = useMemo(() => buildRenderBlocks(messages), [messages]);
  const pendingApprovalsCount = useMemo(
    () => approvals.filter((a) => a.status === 'pending').length,
    [approvals]
  );

  async function handleSelectConversation(id: string) {
    if (streaming) return;
    setActiveConvId(id);
    setView('chat');
    setChatError(null);
    setFailedPrompt(null);
    setLoadingMsgs(true);
    try {
      const msgs = await shollyListMessages(id);
      setMessages(msgs);
      // Reset inner message panel to top without touching outer window scroll
      requestAnimationFrame(() => {
        const el = messagesContainerRef.current;
        if (el) {
          el.scrollTop = 0;
          const near = el.scrollHeight - el.clientHeight < 80;
          isNearBottomRef.current = near;
          setShowScrollToLatest(!near && el.scrollHeight > el.clientHeight + 40);
        }
      });
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Failed to load conversation.');
    } finally {
      setLoadingMsgs(false);
    }
  }

  async function handleNewConversation() {
    if (streaming) return;
    setChatError(null);
    setFailedPrompt(null);
    try {
      // Omit title so SHOLLY auto-generates a meaningful title from the first user message
      const created = await shollyCreateConversation();
      setConversations((prev) => [created, ...prev]);
      setShowArchived(false);
      setActiveConvId(created.id);
      setMessages([]);
      setView('chat');
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Failed to create conversation.');
    }
  }

  async function handleSaveRename(id: string) {
    const cleaned = renameDraft.replace(/\s+/g, ' ').trim();
    if (!cleaned) {
      setRenamingId(null);
      return;
    }
    setConvBusyId(id);
    try {
      const updated = await shollyUpdateConversation(id, { title: cleaned });
      setConversations((prev) => prev.map((c) => (c.id === id ? updated : c)));
      setRenamingId(null);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Failed to rename conversation.');
    } finally {
      setConvBusyId(null);
    }
  }

  async function handleToggleArchive(conv: ShollyConversation) {
    setConvBusyId(conv.id);
    try {
      const updated = conv.is_archived
        ? await shollyRestoreConversation(conv.id)
        : await shollyArchiveConversation(conv.id);
      setConversations((prev) => prev.map((c) => (c.id === conv.id ? updated : c)));
      if (activeConvId === conv.id && !conv.is_archived) {
        const nextActive = conversations.find((c) => c.id !== conv.id && !c.is_archived);
        setActiveConvId(nextActive?.id ?? null);
        setMessages(nextActive ? await shollyListMessages(nextActive.id) : []);
      }
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Failed to update archive state.');
    } finally {
      setConvBusyId(null);
    }
  }

  async function handleClearActiveConversation() {
    if (!activeConvId || streaming) return;
    if (!window.confirm('Clear all messages in this conversation?')) return;
    setConvBusyId(activeConvId);
    try {
      await shollyClearConversation(activeConvId);
      setMessages([]);
      setChatError(null);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Failed to clear conversation.');
    } finally {
      setConvBusyId(null);
    }
  }

  async function handleDeleteConversation(id: string) {
    if (streaming) return;
    if (!window.confirm('Permanently delete this conversation and its messages?')) return;
    setConvBusyId(id);
    try {
      await shollyDeleteConversation(id);
      const remaining = conversations.filter((c) => c.id !== id);
      setConversations(remaining);
      if (activeConvId === id) {
        const nextActive = remaining.find((c) => !c.is_archived);
        setActiveConvId(nextActive?.id ?? null);
        setMessages(nextActive ? await shollyListMessages(nextActive.id) : []);
      }
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Failed to delete conversation.');
    } finally {
      setConvBusyId(null);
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

  async function submitPrompt(promptText: string) {
    const trimmed = promptText.trim();
    if (!trimmed || streaming || !user) return;

    let targetConvId = activeConvId;
    if (!targetConvId) {
      try {
        const created = await shollyCreateConversation();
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
    setLiveTools([]);
    setChatError(null);
    setFailedPrompt(null);

    // Scroll ONLY the inner message container when user explicitly sends a message
    requestAnimationFrame(() => scrollContainerToBottom());

    const controller = new AbortController();
    abortRef.current = controller;

    let accumulated = '';
    try {
      for await (const ev of shollyStreamMessage(targetConvId, trimmed, {
        clientMessageId: clientMsgId,
        signal: controller.signal,
      })) {
        if (ev.event === 'user_message' && typeof ev.data.conversation_title === 'string') {
          const newTitle = ev.data.conversation_title;
          setConversations((prev) =>
            prev.map((c) => (c.id === targetConvId ? { ...c, title: newTitle } : c))
          );
        } else if (ev.event === 'token' && typeof ev.data.delta === 'string') {
          accumulated += ev.data.delta;
          setStreamDraft(accumulated);
        } else if (ev.event === 'tool_start' && typeof ev.data.name === 'string') {
          const toolName = ev.data.name;
          setLiveTools((prev) => [...prev, { name: toolName, running: true }]);
        } else if (ev.event === 'tool_result' && typeof ev.data.name === 'string') {
          const toolName = ev.data.name;
          const ok = ev.data.ok !== false;
          setLiveTools((prev) => {
            const idx = [...prev].reverse().findIndex((t) => t.name === toolName && t.running);
            if (idx === -1) return prev;
            const realIdx = prev.length - 1 - idx;
            return prev.map((t, i) => (i === realIdx ? { name: t.name, ok, running: false } : t));
          });
        } else if (ev.event === 'done') {
          const finalText =
            typeof ev.data.content === 'string' && ev.data.content.trim()
              ? ev.data.content
              : accumulated;
          if (autoSpeak && finalText.trim() && isTtsSupported()) {
            speakReply(finalText);
          }
          // Reload persisted messages & conversation list so tool cards, context badges & auto-titles stay exact
          const [freshMsgs, freshConvs] = await Promise.all([
            shollyListMessages(targetConvId).catch(() => null),
            shollyListConversations({ includeArchived: true, limit: 80 }).catch(() => null),
          ]);
          if (freshMsgs) setMessages(freshMsgs);
          if (freshConvs) setConversations(freshConvs);
          setStreamDraft('');
          setLiveTools([]);
          if (isNearBottomRef.current) {
            requestAnimationFrame(() => scrollContainerToBottom());
          }
          void refreshAuxiliaryData();
        } else if (ev.event === 'error') {
          const msg = String(ev.data.detail || ev.data.message || 'Assistant error.');
          setChatError(msg);
          setFailedPrompt(trimmed);
        }
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        // stopped by user
      } else if (err instanceof ShollyApiError && err.status === 401) {
        setChatError('SHOLLY session expired. Click Reconnect to renew via your Admin session.');
        setFailedPrompt(trimmed);
        setUser(null);
      } else {
        setChatError(err instanceof Error ? err.message : 'Failed to stream response.');
        setFailedPrompt(trimmed);
      }
    } finally {
      setStreaming(false);
      setLiveTools([]);
      abortRef.current = null;
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    void submitPrompt(input);
  }

  // --- Mission & Approval & Reminder & Google actions ---
  async function handleCreateAndStartMission(e: React.FormEvent) {
    e.preventDefault();
    if (!missionInput.trim() || missionBusy) return;
    setMissionBusy(true);
    setPanelNotice(null);
    try {
      const created = await shollyCreateMission(missionInput.trim());
      setMissionInput('');
      setMissions((prev) => [created, ...prev]);
      const started = await shollyStartMission(created.id);
      setMissions((prev) => prev.map((m) => (m.id === started.id ? started : m)));
      setPanelNotice(`Mission "${started.title}" status: ${started.status}.`);
      void refreshAuxiliaryData();
    } catch (err) {
      setPanelNotice(err instanceof Error ? err.message : 'Mission execution failed.');
    } finally {
      setMissionBusy(false);
    }
  }

  async function handleMissionAction(
    id: string,
    action: 'start' | 'resume' | 'cancel'
  ) {
    setMissionBusy(true);
    setPanelNotice(null);
    try {
      const updated =
        action === 'start'
          ? await shollyStartMission(id)
          : action === 'resume'
            ? await shollyResumeMission(id)
            : await shollyCancelMission(id);
      setMissions((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      void refreshAuxiliaryData();
    } catch (err) {
      setPanelNotice(err instanceof Error ? err.message : `Mission ${action} failed.`);
    } finally {
      setMissionBusy(false);
    }
  }

  async function handleMissionStepDecision(
    runId: string,
    stepId: string,
    decision: 'approve' | 'reject'
  ) {
    setMissionBusy(true);
    setPanelNotice(null);
    try {
      const updated =
        decision === 'approve'
          ? await shollyApproveMissionStep(runId, stepId)
          : await shollyRejectMissionStep(runId, stepId);
      setMissions((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      void refreshAuxiliaryData();
    } catch (err) {
      setPanelNotice(err instanceof Error ? err.message : `Failed to ${decision} step.`);
    } finally {
      setMissionBusy(false);
    }
  }

  async function handleApprovalDecision(id: string, decision: 'approve' | 'reject') {
    setPanelBusy(true);
    setPanelNotice(null);
    try {
      const updated =
        decision === 'approve'
          ? await shollyApproveApproval(id)
          : await shollyRejectApproval(id);
      setApprovals((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      setPanelNotice(`Approval marked ${updated.status}.`);
    } catch (err) {
      setPanelNotice(err instanceof Error ? err.message : `Failed to ${decision} approval.`);
    } finally {
      setPanelBusy(false);
    }
  }

  async function handleCreateReminder(e: React.FormEvent) {
    e.preventDefault();
    if (!remTitle.trim() || !remWhen) return;
    setPanelBusy(true);
    setPanelNotice(null);
    try {
      const iso = new Date(remWhen).toISOString();
      const created = await shollyCreateReminder({
        title: remTitle.trim(),
        remind_at: iso,
        recurrence: remRecurrence,
      });
      setReminders((prev) => [created, ...prev]);
      setRemTitle('');
      setRemWhen('');
      setPanelNotice(`Reminder "${created.title}" scheduled.`);
    } catch (err) {
      setPanelNotice(err instanceof Error ? err.message : 'Failed to create reminder.');
    } finally {
      setPanelBusy(false);
    }
  }

  async function handleConnectGoogle() {
    setPanelBusy(true);
    setPanelNotice(null);
    try {
      const res = await shollyConnectGoogle();
      window.location.assign(res.authorization_url);
    } catch (err) {
      setPanelNotice(err instanceof Error ? err.message : 'Could not start Google OAuth flow.');
      setPanelBusy(false);
    }
  }

  async function handleDisconnectGoogle() {
    if (!window.confirm('Disconnect your Google account from SHOLLY AI?')) return;
    setPanelBusy(true);
    setPanelNotice(null);
    try {
      await shollyDisconnectGoogle();
      const st = await shollyGetGoogleStatus();
      setGoogleStatus(st);
      setPanelNotice('Google account disconnected.');
    } catch (err) {
      setPanelNotice(err instanceof Error ? err.message : 'Failed to disconnect Google.');
    } finally {
      setPanelBusy(false);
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
      {/* Left Sidebar: Multi-Chat Conversations */}
      <aside className="flex flex-col rounded-3xl border border-white/10 bg-obsidian-950 p-4 lg:col-span-4 xl:col-span-3 lg:h-[min(680px,calc(100dvh-220px))] lg:min-h-[460px]">
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3 shrink-0">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#873eff] text-white">
              <Bot className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-white">SHOLLY AI</p>
              <p className="text-[11px] text-emerald-400">Owner SSO Active</p>
            </div>
          </div>
          <button
            type="button"
            disabled={streaming}
            onClick={() => void handleNewConversation()}
            title="New conversation"
            className="inline-flex items-center gap-1 rounded-full bg-[#873eff]/25 px-2.5 py-1.5 text-[11px] font-semibold text-violet-100 hover:bg-[#873eff]/40 disabled:opacity-50"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            New
          </button>
        </div>

        {/* Search & Active/Archived Toggle */}
        <div className="mt-3 space-y-2 shrink-0">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-500" />
            <input
              type="text"
              value={convSearch}
              onChange={(e) => setConvSearch(e.target.value)}
              placeholder="Search chats…"
              className="w-full rounded-xl border border-white/10 bg-obsidian-900 py-1.5 pl-8 pr-2.5 text-xs text-zinc-200 outline-none focus:border-[#873eff]"
            />
          </div>
          <div className="flex gap-1.5 text-[11px]">
            <button
              type="button"
              onClick={() => setShowArchived(false)}
              className={`flex-1 rounded-lg py-1 font-medium ${
                !showArchived ? 'bg-white/10 text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Active ({conversations.filter((c) => !c.is_archived).length})
            </button>
            <button
              type="button"
              onClick={() => setShowArchived(true)}
              className={`flex-1 rounded-lg py-1 font-medium ${
                showArchived ? 'bg-white/10 text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Archived ({conversations.filter((c) => c.is_archived).length})
            </button>
          </div>
        </div>

        {/* Mobile Conversation Picker */}
        <div className="mt-3 lg:hidden">
          <select
            aria-label="Select conversation"
            value={activeConvId ?? ''}
            onChange={(e) => void handleSelectConversation(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-obsidian-900 px-3 py-2 text-xs text-zinc-200 outline-none focus:border-[#873eff]"
          >
            {filteredConversations.map((c) => (
              <option key={c.id} value={c.id}>
                {displayConvTitle(c)}
              </option>
            ))}
          </select>
        </div>

        {/* Desktop Conversation List */}
        <div className="mt-3 hidden lg:flex lg:flex-1 lg:min-h-0 lg:flex-col lg:gap-1.5 lg:overflow-y-auto overscroll-contain pr-0.5">
          {filteredConversations.length === 0 ? (
            <p className="py-6 text-center text-xs text-zinc-500">No conversations found.</p>
          ) : (
            filteredConversations.map((c) => {
              const isSelected = activeConvId === c.id && view === 'chat';
              const isRenaming = renamingId === c.id;
              return (
                <div
                  key={c.id}
                  className={`group flex items-center gap-1 rounded-xl border px-2.5 py-2 text-xs transition ${
                    isSelected
                      ? 'border-[#873eff]/50 bg-[#873eff]/20 text-white'
                      : 'border-transparent text-zinc-400 hover:bg-white/5 hover:text-zinc-200'
                  }`}
                >
                  {isRenaming ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleSaveRename(c.id);
                      }}
                      className="flex flex-1 items-center gap-1"
                    >
                      <input
                        type="text"
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') setRenamingId(null);
                        }}
                        className="w-full rounded-lg border border-[#873eff] bg-obsidian-900 px-2 py-0.5 text-xs text-white outline-none"
                      />
                      <button
                        type="submit"
                        disabled={convBusyId === c.id}
                        title="Save title"
                        className="rounded p-1 text-emerald-400 hover:bg-white/10"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setRenamingId(null)}
                        title="Cancel"
                        className="rounded p-1 text-zinc-400 hover:bg-white/10"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </form>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleSelectConversation(c.id)}
                        className="min-w-0 flex-1 truncate text-left font-medium"
                        title={displayConvTitle(c)}
                      >
                        {displayConvTitle(c)}
                      </button>
                      <div className="flex shrink-0 items-center gap-0.5 opacity-70 group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingId(c.id);
                            setRenameDraft(displayConvTitle(c));
                          }}
                          title="Rename conversation"
                          className="rounded p-1 hover:bg-white/10"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={convBusyId === c.id}
                          onClick={() => void handleToggleArchive(c)}
                          title={c.is_archived ? 'Restore' : 'Archive'}
                          className="rounded p-1 hover:bg-white/10"
                        >
                          {c.is_archived ? (
                            <ArchiveRestore className="h-3 w-3" />
                          ) : (
                            <Archive className="h-3 w-3" />
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={convBusyId === c.id}
                          onClick={() => void handleDeleteConversation(c.id)}
                          title="Delete conversation"
                          className="rounded p-1 text-rose-400 hover:bg-rose-500/20"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* Main Workspace Container: Constrained height flex layout so Composer is ALWAYS visible */}
      <section className="flex h-[min(680px,calc(100dvh-220px))] min-h-[460px] flex-col overflow-hidden rounded-3xl border border-white/10 bg-obsidian-950 lg:col-span-8 xl:col-span-9">
        {/* Sticky Header & Feature Mode Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-2.5 shrink-0">
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { id: 'chat', label: 'Chat', icon: MessageSquare },
                { id: 'missions', label: 'Missions', icon: Rocket, count: missions.length },
                {
                  id: 'approvals',
                  label: 'Approvals',
                  icon: ShieldCheck,
                  badge: pendingApprovalsCount,
                },
                { id: 'alerts', label: 'Reminders', icon: Bell, badge: unreadAlerts },
                { id: 'google', label: 'Google', icon: Mail },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setView(item.id);
                    setPanelNotice(null);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                    view === item.id
                      ? 'bg-[#873eff] text-white'
                      : 'text-zinc-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                  {'badge' in item && item.badge ? (
                    <span className="rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1">
            {view === 'chat' && activeConvId && messages.length > 0 && (
              <button
                type="button"
                disabled={streaming || convBusyId === activeConvId}
                onClick={() => void handleClearActiveConversation()}
                title="Clear conversation messages"
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/5 hover:text-white disabled:opacity-40"
              >
                <Eraser className="h-4 w-4" />
              </button>
            )}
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
              onClick={() => void refreshAuxiliaryData()}
              title="Refresh SHOLLY workspace"
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/5 hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {panelNotice && (
          <div className="mx-4 mt-3 rounded-xl border border-violet-500/30 bg-violet-500/10 px-3 py-2 text-xs text-violet-200 shrink-0">
            {panelNotice}
          </div>
        )}

        {/* VIEW 1: CHAT */}
        {view === 'chat' && (
          <>
            <div className="relative flex-1 min-h-0 flex flex-col">
              <div
                ref={messagesContainerRef}
                onScroll={handleMessagesScroll}
                className="flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-3 p-4"
              >
                {loadingMsgs ? (
                  <div className="py-12 text-center text-xs text-zinc-400">
                    <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-[#873eff]" />
                    Loading conversation…
                  </div>
                ) : renderBlocks.length === 0 && !streamDraft && liveTools.length === 0 ? (
                  <div className="py-10 text-center text-xs text-zinc-400">
                    <Sparkles className="mx-auto mb-2 h-6 w-6 text-[#873eff]" />
                    <p className="font-medium text-white">
                      SHOLLY AI is ready, {user.full_name}.
                    </p>
                    <p className="mt-1">
                      Ask about tasks, memory, calendar, Gmail, reminders, research, or missions.
                    </p>
                  </div>
                ) : null}

                {renderBlocks.map((b) => (
                  <div
                    key={b.key}
                    className={`flex flex-col ${b.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    {b.tools.length > 0 && (
                      <div className="mb-1.5 flex flex-wrap gap-1.5">
                        {b.tools.map((t, idx) => (
                          <span
                            key={`${b.key}-t-${idx}`}
                            className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-obsidian-900 px-2.5 py-0.5 font-mono text-[10px] text-violet-300"
                          >
                            <Wrench className="h-2.5 w-2.5" />
                            {t.name}
                          </span>
                        ))}
                      </div>
                    )}
                    <div
                      className={`max-w-[88%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                        b.role === 'user'
                          ? 'bg-[#873eff] text-white'
                          : 'border border-white/10 bg-obsidian-900 text-zinc-100'
                      }`}
                    >
                      {b.role === 'assistant' ? (
                        <div className="prose prose-sm prose-invert max-w-none">
                          <ReactMarkdown>{b.content}</ReactMarkdown>
                        </div>
                      ) : (
                        <p className="whitespace-pre-wrap">{b.content}</p>
                      )}
                    </div>
                    {b.role === 'assistant' && (
                      <div className="mt-1 flex items-center gap-3 px-1 text-[11px] text-zinc-500">
                        {b.contextLabel && <span>{b.contextLabel}</span>}
                        {isTtsSupported() && (
                          <button
                            type="button"
                            onClick={() => speakReply(b.content)}
                            className="inline-flex items-center gap-1 text-zinc-400 hover:text-violet-300"
                          >
                            <Volume2 className="h-3 w-3" /> Read aloud
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}

                {liveTools.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {liveTools.map((t, idx) => (
                      <span
                        key={`live-t-${idx}`}
                        className="inline-flex items-center gap-1 rounded-full border border-[#873eff]/40 bg-[#873eff]/15 px-2.5 py-0.5 font-mono text-[11px] text-violet-200"
                      >
                        {t.running ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Wrench className="h-3 w-3" />
                        )}
                        {t.name}
                      </span>
                    ))}
                  </div>
                )}

                {streamDraft && (
                  <div className="flex flex-col items-start">
                    <div className="max-w-[88%] rounded-2xl border border-white/10 bg-obsidian-900 px-4 py-2.5 text-sm leading-relaxed text-zinc-100">
                      <div className="prose prose-sm prose-invert max-w-none">
                        <ReactMarkdown>{streamDraft}</ReactMarkdown>
                      </div>
                    </div>
                  </div>
                )}

                {streaming && !streamDraft && liveTools.length === 0 && (
                  <div className="inline-flex items-center gap-2 text-xs text-zinc-400">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#873eff]" />
                    SHOLLY is thinking…
                  </div>
                )}

                {chatError && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                    <span>{chatError}</span>
                    {failedPrompt && !streaming && (
                      <button
                        type="button"
                        onClick={() => void submitPrompt(failedPrompt)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-rose-100 hover:bg-rose-500/30"
                      >
                        <RotateCcw className="h-3 w-3" /> Retry
                      </button>
                    )}
                  </div>
                )}
              </div>

              {showScrollToLatest && (
                <button
                  type="button"
                  onClick={scrollContainerToBottom}
                  className="absolute bottom-3 right-4 inline-flex items-center gap-1 rounded-full border border-white/15 bg-obsidian-900/95 px-3 py-1.5 text-xs font-medium text-zinc-200 shadow-lg hover:border-[#873eff] hover:text-white"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                  Latest
                </button>
              )}
            </div>

            {/* Permanent Bottom Message Composer (always outside scrolling list) */}
            <form
              onSubmit={handleFormSubmit}
              className="flex items-end gap-2 border-t border-white/10 bg-obsidian-900/80 p-3 shrink-0"
            >
              {isSttSupported() && (
                <button
                  type="button"
                  onClick={handleToggleVoiceInput}
                  disabled={streaming}
                  title={listening ? 'Stop voice input' : 'Voice input'}
                  className={`rounded-xl p-2.5 transition disabled:opacity-40 ${
                    listening
                      ? 'bg-rose-500 text-white'
                      : 'border border-white/10 bg-obsidian-950 text-zinc-400 hover:text-violet-300'
                  }`}
                >
                  {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </button>
              )}

              <textarea
                rows={1}
                value={input}
                disabled={streaming}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void submitPrompt(input);
                  }
                }}
                placeholder={
                  streaming
                    ? 'Generating response…'
                    : listening
                      ? 'Listening…'
                      : 'Message SHOLLY AI… (Enter to send, Shift+Enter for new line)'
                }
                aria-label="Message SHOLLY AI"
                className="max-h-32 min-h-[42px] flex-1 resize-none rounded-xl border border-white/15 bg-obsidian-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-[#873eff] disabled:opacity-60"
              />

              {streaming ? (
                <button
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  title="Stop generating"
                  className="inline-flex items-center gap-1 rounded-xl bg-rose-500 px-3 py-2.5 text-xs font-semibold text-white hover:bg-rose-600"
                >
                  <Square className="h-4 w-4" />
                  <span className="hidden sm:inline">Stop</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  title="Send message"
                  className="inline-flex items-center gap-1 rounded-xl bg-[#873eff] px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#772ef0] disabled:opacity-40"
                >
                  <Send className="h-4 w-4" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              )}
            </form>
          </>
        )}

        {/* VIEW 2: MISSIONS */}
        {view === 'missions' && (
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-4 p-4">
            <form onSubmit={(e) => void handleCreateAndStartMission(e)} className="flex gap-2">
              <input
                type="text"
                value={missionInput}
                disabled={missionBusy}
                onChange={(e) => setMissionInput(e.target.value)}
                placeholder="Launch an autonomous research or planning mission…"
                className="flex-1 rounded-xl border border-white/15 bg-obsidian-900 px-3.5 py-2 text-xs text-white outline-none focus:border-[#873eff]"
              />
              <button
                type="submit"
                disabled={missionBusy || !missionInput.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#873eff] px-4 py-2 text-xs font-semibold text-white hover:bg-[#772ef0] disabled:opacity-40"
              >
                {missionBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                Run Mission
              </button>
            </form>

            {missions.length === 0 ? (
              <p className="py-10 text-center text-xs text-zinc-400">No missions yet.</p>
            ) : (
              missions.map((m) => (
                <div key={m.id} className="rounded-2xl border border-white/10 bg-obsidian-900/70 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-white">{m.title}</p>
                      <p className="mt-0.5 text-zinc-400">
                        Status: <span className="text-violet-300">{m.status}</span> ·{' '}
                        {m.progress?.completed_steps ?? 0}/{m.progress?.total_steps ?? 0} steps (
                        {m.progress?.percent ?? 0}%)
                      </p>
                    </div>
                    <div className="flex gap-1.5">
                      {m.status === 'planned' && (
                        <button
                          type="button"
                          disabled={missionBusy}
                          onClick={() => void handleMissionAction(m.id, 'start')}
                          className="rounded-lg bg-[#873eff] px-2.5 py-1 text-[11px] font-semibold text-white"
                        >
                          Start
                        </button>
                      )}
                      {(m.status === 'interrupted' || m.status === 'failed' || m.status === 'partial_failure') && (
                        <button
                          type="button"
                          disabled={missionBusy}
                          onClick={() => void handleMissionAction(m.id, 'resume')}
                          className="rounded-lg bg-amber-500/20 px-2.5 py-1 text-[11px] font-semibold text-amber-200"
                        >
                          Resume
                        </button>
                      )}
                      {!['completed', 'cancelled'].includes(m.status) && (
                        <button
                          type="button"
                          disabled={missionBusy}
                          onClick={() => void handleMissionAction(m.id, 'cancel')}
                          className="rounded-lg bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-rose-200"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                  {m.final_summary && <p className="mt-2 text-zinc-300">{m.final_summary}</p>}
                  {m.steps?.some((s) => s.status === 'waiting_approval') && (
                    <div className="mt-2 space-y-1.5 border-t border-white/10 pt-2">
                      {m.steps
                        .filter((s) => s.status === 'waiting_approval')
                        .map((st) => (
                          <div key={st.id} className="flex items-center justify-between gap-2">
                            <span className="text-amber-300">Approval needed: {st.title}</span>
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                disabled={missionBusy}
                                onClick={() => void handleMissionStepDecision(m.id, st.id, 'approve')}
                                className="rounded bg-emerald-500/25 px-2 py-0.5 text-emerald-200"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                disabled={missionBusy}
                                onClick={() => void handleMissionStepDecision(m.id, st.id, 'reject')}
                                className="rounded bg-rose-500/25 px-2 py-0.5 text-rose-200"
                              >
                                Reject
                              </button>
                            </div>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* VIEW 3: APPROVALS */}
        {view === 'approvals' && (
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-3 p-4">
            {approvals.length === 0 ? (
              <p className="py-10 text-center text-xs text-zinc-400">No approval requests recorded.</p>
            ) : (
              approvals.map((a) => (
                <div key={a.id} className="rounded-2xl border border-white/10 bg-obsidian-900/70 p-4 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-white">{a.action_type}</p>
                      <p className="mt-1 text-zinc-300">{a.description}</p>
                      <p className="mt-1 text-[11px] text-zinc-500">Status: {a.status}</p>
                    </div>
                    {a.status === 'pending' && (
                      <div className="flex shrink-0 gap-1.5">
                        <button
                          type="button"
                          disabled={panelBusy}
                          onClick={() => void handleApprovalDecision(a.id, 'approve')}
                          className="rounded-lg bg-emerald-500/25 px-3 py-1 font-semibold text-emerald-200 hover:bg-emerald-500/35"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={panelBusy}
                          onClick={() => void handleApprovalDecision(a.id, 'reject')}
                          className="rounded-lg bg-rose-500/25 px-3 py-1 font-semibold text-rose-200 hover:bg-rose-500/35"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* VIEW 4: REMINDERS & ALERTS */}
        {view === 'alerts' && (
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-4 p-4">
            <form onSubmit={(e) => void handleCreateReminder(e)} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
              <input
                type="text"
                value={remTitle}
                onChange={(e) => setRemTitle(e.target.value)}
                placeholder="New reminder title…"
                className="sm:col-span-5 rounded-xl border border-white/15 bg-obsidian-900 px-3 py-2 text-xs text-white outline-none focus:border-[#873eff]"
              />
              <input
                type="datetime-local"
                value={remWhen}
                onChange={(e) => setRemWhen(e.target.value)}
                className="sm:col-span-4 rounded-xl border border-white/15 bg-obsidian-900 px-3 py-2 text-xs text-white outline-none focus:border-[#873eff]"
              />
              <select
                value={remRecurrence}
                onChange={(e) => setRemRecurrence(e.target.value as typeof remRecurrence)}
                className="sm:col-span-2 rounded-xl border border-white/15 bg-obsidian-900 px-2 py-2 text-xs text-white outline-none"
              >
                <option value="none">Once</option>
                <option value="daily">Daily</option>
                <option value="weekdays">Weekdays</option>
                <option value="weekly">Weekly</option>
              </select>
              <button
                type="submit"
                disabled={panelBusy || !remTitle.trim() || !remWhen}
                className="sm:col-span-1 rounded-xl bg-[#873eff] px-3 py-2 text-xs font-semibold text-white disabled:opacity-40"
              >
                Add
              </button>
            </form>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <h4 className="text-xs font-semibold text-white">Active Alerts ({alerts.length})</h4>
                {unreadAlerts > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      void shollyMarkAllAlertsRead().then(() => refreshAuxiliaryData())
                    }
                    className="inline-flex items-center gap-1 text-[11px] text-violet-300 hover:underline"
                  >
                    <CheckCheck className="h-3.5 w-3.5" /> Mark all read
                  </button>
                )}
              </div>
              {alerts.length === 0 ? (
                <p className="text-xs text-zinc-500">No active alerts.</p>
              ) : (
                <div className="space-y-2">
                  {alerts.map((a) => (
                    <div
                      key={a.id}
                      className={`rounded-2xl border p-3 text-xs ${
                        a.is_read
                          ? 'border-white/10 bg-obsidian-900/60'
                          : 'border-[#873eff]/40 bg-[#873eff]/10'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-white">{a.title}</span>
                        <div className="flex gap-2">
                          {!a.is_read && (
                            <button
                              type="button"
                              onClick={() =>
                                void shollyMarkAlertRead(a.id).then(() => refreshAuxiliaryData())
                              }
                              className="text-[11px] text-violet-300 hover:underline"
                            >
                              Read
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              void shollyDismissAlert(a.id).then(() => refreshAuxiliaryData())
                            }
                            className="text-[11px] text-zinc-400 hover:text-white"
                          >
                            Dismiss
                          </button>
                        </div>
                      </div>
                      {a.details && <p className="mt-1 text-zinc-300">{a.details}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="mb-2 text-xs font-semibold text-white">Scheduled Reminders ({reminders.length})</h4>
              {reminders.length === 0 ? (
                <p className="text-xs text-zinc-500">No reminders scheduled.</p>
              ) : (
                <div className="space-y-2">
                  {reminders.map((r) => (
                    <div key={r.id} className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-obsidian-900/60 p-3 text-xs">
                      <div>
                        <p className="font-semibold text-white">{r.title}</p>
                        <p className="text-[11px] text-zinc-400">
                          <Clock className="mr-1 inline h-3 w-3" />
                          {new Date(r.remind_at).toLocaleString()} · {r.recurrence} · {r.status}
                        </p>
                      </div>
                      {r.status !== 'completed' && (
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              void shollySnoozeReminder(r.id, 30).then(() => refreshAuxiliaryData())
                            }
                            className="rounded-lg border border-white/15 px-2 py-1 text-[11px] text-zinc-300 hover:bg-white/10"
                          >
                            Snooze 30m
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void shollyCompleteReminder(r.id).then(() => refreshAuxiliaryData())
                            }
                            className="rounded-lg bg-emerald-500/20 px-2 py-1 text-[11px] text-emerald-200 hover:bg-emerald-500/30"
                          >
                            Done
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* VIEW 5: GOOGLE READ-ONLY INTEGRATIONS */}
        {view === 'google' && (
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 text-xs">
            <div className="rounded-2xl border border-white/10 bg-obsidian-900/70 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-semibold text-white">
                  <Mail className="h-4 w-4 text-[#873eff]" />
                  <span>Google Calendar &amp; Gmail (Read-Only)</span>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    googleStatus?.connected
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {googleStatus?.connected ? 'Connected' : googleStatus?.status || 'Disconnected'}
                </span>
              </div>
              <p className="text-zinc-400">
                Account: <span className="text-zinc-200">{googleStatus?.google_email || 'Not connected'}</span>
              </p>
              <p className="text-zinc-400">
                Scopes: <span className="font-mono text-[11px] text-zinc-300">{googleStatus?.scopes?.join(', ') || 'gmail.readonly, calendar.readonly'}</span>
              </p>
              <div className="pt-1">
                {googleStatus?.connected ? (
                  <button
                    type="button"
                    disabled={panelBusy}
                    onClick={() => void handleDisconnectGoogle()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/20 px-3.5 py-2 font-semibold text-rose-200 hover:bg-rose-500/30"
                  >
                    <Unlink className="h-3.5 w-3.5" /> Disconnect Google
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={panelBusy || !googleStatus?.configured}
                    onClick={() => void handleConnectGoogle()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#873eff] px-3.5 py-2 font-semibold text-white hover:bg-[#772ef0] disabled:opacity-40"
                  >
                    <Link2 className="h-3.5 w-3.5" /> Connect Google Account
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
