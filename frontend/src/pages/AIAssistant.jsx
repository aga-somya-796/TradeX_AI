import React, { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import Card from '../components/Card';
import Button from '../components/Button';
import Badge from '../components/common/Badge';
import {
  BotMessageSquare,
  Send,
  Trash2,
  Sparkles,
  User,
  Info,
  AlertCircle,
  Plus,
  MessageSquare,
  TrendingUp,
  TrendingDown,
  Activity,
  Wallet,
  Copy,
  Check,
  ChevronLeft,
  ChevronRight,
  Edit2,
  ExternalLink,
  ShieldAlert,
  RotateCcw
} from 'lucide-react';
import { aiService } from '../services/aiService';

const SUGGESTED_PROMPTS = [
  {
    title: 'Analyze my complete portfolio',
    prompt: 'Analyze my complete paper-trading portfolio, calculate my profit/loss, and suggest investment tips.',
    category: 'Portfolio',
    icon: Wallet,
  },
  {
    title: 'Show my most profitable stocks',
    prompt: 'Which stock in my portfolio is giving me the highest profit and should I hold or sell it?',
    category: 'Performance',
    icon: TrendingUp,
  },
  {
    title: 'Identify my biggest portfolio risks',
    prompt: 'Identify the biggest concentration and volatility risks in my current portfolio.',
    category: 'Risk',
    icon: ShieldAlert,
  },
  {
    title: 'Compare my holdings with AI predictions',
    prompt: 'Compare all my active stock holdings against current XGBoost, LSTM, and Hybrid predictions.',
    category: 'AI Models',
    icon: Sparkles,
  },
  {
    title: 'Suggest ways to improve diversification',
    prompt: 'Analyze my portfolio diversification and suggest concrete ways to balance my risk.',
    category: 'Strategy',
    icon: Activity,
  },
  {
    title: 'Find potential paper-trading opportunities',
    prompt: 'Based on available market research and ML signals, suggest potential paper-trading opportunities.',
    category: 'Opportunities',
    icon: Info,
  },
];

// Custom Markdown renderers for GitHub-Flavored Markdown tables, bold text, and math
const markdownComponents = {
  table: ({ node, ...props }) => (
    <div className="overflow-x-auto my-3 rounded-xl border border-slate-200 bg-white shadow-xs">
      <table className="min-w-full divide-y divide-slate-200 text-xs" {...props} />
    </div>
  ),
  thead: ({ node, ...props }) => (
    <thead className="bg-slate-100 text-slate-700 font-semibold text-xs border-b border-slate-200" {...props} />
  ),
  tbody: ({ node, ...props }) => (
    <tbody className="divide-y divide-slate-100 bg-white text-slate-800" {...props} />
  ),
  tr: ({ node, ...props }) => (
    <tr className="hover:bg-slate-50/70 transition-colors" {...props} />
  ),
  th: ({ node, ...props }) => (
    <th className="px-3 py-2 text-left font-semibold text-slate-700 uppercase tracking-wider text-[11px]" {...props} />
  ),
  td: ({ node, ...props }) => (
    <td className="px-3 py-2 whitespace-nowrap text-slate-800 text-xs" {...props} />
  ),
  strong: ({ node, ...props }) => <strong className="font-bold text-slate-900" {...props} />,
  em: ({ node, ...props }) => <em className="italic text-slate-800" {...props} />,
  h1: ({ node, ...props }) => (
    <h1 className="text-sm font-bold text-slate-900 mt-3.5 mb-1.5 pb-1 border-b border-slate-200 flex items-center gap-1.5" {...props} />
  ),
  h2: ({ node, ...props }) => (
    <h2 className="text-xs sm:text-sm font-bold text-emerald-800 mt-3 mb-1 flex items-center gap-1.5" {...props} />
  ),
  h3: ({ node, ...props }) => (
    <h3 className="text-xs font-bold text-slate-800 mt-2 mb-0.5" {...props} />
  ),
  p: ({ node, ...props }) => (
    <p className="mb-2 last:mb-0 leading-relaxed text-slate-800 text-xs sm:text-[13px]" {...props} />
  ),
  ul: ({ node, ...props }) => (
    <ul className="list-disc list-inside space-y-1 mb-2 pl-1 text-xs sm:text-[13px] text-slate-800" {...props} />
  ),
  ol: ({ node, ...props }) => (
    <ol className="list-decimal list-inside space-y-1 mb-2 pl-1 font-medium text-xs sm:text-[13px] text-slate-800" {...props} />
  ),
  li: ({ node, ...props }) => <li className="text-slate-800 font-normal" {...props} />,
  blockquote: ({ node, ...props }) => (
    <blockquote className="border-l-4 border-emerald-500 pl-3 py-1 my-2 bg-emerald-50/40 text-slate-700 italic rounded-r text-xs" {...props} />
  ),
  code: ({ node, inline, ...props }) =>
    inline ? (
      <code className="bg-slate-100 text-emerald-700 font-mono text-[11px] px-1 py-0.5 rounded border border-slate-200" {...props} />
    ) : (
      <pre className="bg-slate-900 text-emerald-300 font-mono text-xs p-3 rounded-xl overflow-x-auto my-2 border border-slate-800">
        <code {...props} />
      </pre>
    ),
};

export default function AIAssistant() {
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copiedMessageId, setCopiedMessageId] = useState(null);
  const [modelStatus, setModelStatus] = useState({
    checked: false,
    status: 'checking',
    label: 'Checking AI Engine...',
    variant: 'neutral',
  });

  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  // Load conversations and assistant health on mount
  useEffect(() => {
    let isMounted = true;

    const fetchHealthAndThreads = async () => {
      try {
        const health = await aiService.getAssistantHealth().catch(() => null);
        if (isMounted && health) {
          if (health.model_status === 'ready') {
            setModelStatus({
              checked: true,
              status: 'ready',
              label: 'Qwen2.5-3B Ready',
              variant: 'success',
            });
          } else if (health.model_status === 'model_missing') {
            setModelStatus({
              checked: true,
              status: 'model_missing',
              label: 'Model Missing (ollama pull qwen2.5:3b)',
              variant: 'warning',
            });
          } else if (health.model_status === 'ollama_unavailable') {
            setModelStatus({
              checked: true,
              status: 'ollama_unavailable',
              label: 'Ollama Standby',
              variant: 'warning',
            });
          } else {
            setModelStatus({
              checked: true,
              status: 'degraded',
              label: 'AI Service Degraded',
              variant: 'danger',
            });
          }
        }
      } catch (err) {
        if (isMounted) {
          setModelStatus({
            checked: true,
            status: 'offline',
            label: 'AI Assistant Offline',
            variant: 'danger',
          });
        }
      }

      // Fetch persistent conversation threads
      try {
        const res = await aiService.getConversations().catch(() => null);
        if (isMounted && res && res.status === 'success' && Array.isArray(res.data)) {
          setConversations(res.data);
          if (res.data.length > 0) {
            // Load the most recent conversation by default
            const latest = res.data[0];
            loadConversation(latest._id);
          } else {
            initDefaultGreeting();
          }
        } else {
          initDefaultGreeting();
        }
      } catch (e) {
        if (isMounted) initDefaultGreeting();
      }
    };

    fetchHealthAndThreads();

    return () => {
      isMounted = false;
    };
  }, []);

  const initDefaultGreeting = () => {
    setMessages([
      {
        id: 'init-1',
        sender: 'assistant',
        text: `Hello! I am your **Personal AI Investment Assistant**, powered by local **Qwen2.5-3B-Instruct**.

I can help you understand the stock market, analyze your paper-trading portfolio, interpret XGBoost and LSTM predictions, and learn investment concepts in English, Hindi, or Hinglish.

Click a suggested prompt below or type your question to get started!`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setActiveConversationId(null);
  };

  const loadConversation = async (convId) => {
    if (!convId) return;
    setIsLoading(true);
    try {
      const res = await aiService.getConversation(convId);
      if (res && res.status === 'success' && res.data) {
        setActiveConversationId(res.data._id);
        const mapped = (res.data.messages || []).map((m, idx) => ({
          id: m._id || `msg-${idx}`,
          sender: m.role,
          text: m.content,
          cards: m.cards,
          timestamp: new Date(m.timestamp || Date.now()).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        }));
        setMessages(mapped.length > 0 ? mapped : []);
      }
    } catch (err) {
      console.warn('Could not load conversation:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleNewChat = () => {
    setActiveConversationId(null);
    initDefaultGreeting();
    if (textareaRef.current) textareaRef.current.focus();
  };

  const handleDeleteConversation = async (e, convId) => {
    e.stopPropagation();
    if (!window.confirm('Delete this conversation?')) return;
    try {
      await aiService.deleteConversation(convId);
      setConversations((prev) => prev.filter((c) => c._id !== convId));
      if (activeConversationId === convId) {
        handleNewChat();
      }
    } catch (err) {
      console.error('Delete error:', err);
    }
  };

  const handleRenameConversation = async (e, convId, currentTitle) => {
    e.stopPropagation();
    const newTitle = window.prompt('Rename conversation:', currentTitle);
    if (!newTitle || !newTitle.trim() || newTitle.trim() === currentTitle) return;
    try {
      const res = await aiService.renameConversation(convId, newTitle.trim());
      if (res && res.status === 'success') {
        setConversations((prev) =>
          prev.map((c) => (c._id === convId ? { ...c, title: newTitle.trim() } : c))
        );
      }
    } catch (err) {
      console.error('Rename error:', err);
    }
  };

  const handleSend = async (overridePrompt) => {
    const textToSend = overridePrompt || input;
    if (!textToSend || !textToSend.trim() || isLoading) return;

    const userMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: textToSend.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const reply = await aiService.askAssistant(textToSend, {
        conversationId: activeConversationId,
      });

      let responseText = '';
      let isError = false;

      if (reply && typeof reply === 'object') {
        if (reply.status === 'service_unavailable') {
          responseText =
            reply.response ||
            '⚠️ AI model is currently in standby mode. Please verify that Ollama is running and qwen2.5:3b is pulled.';
          isError = true;
        } else if (reply.status === 'error') {
          responseText = `⚠️ ${reply.response || reply.error_details || 'Unexpected inference error'}`;
          isError = true;
        } else {
          responseText = reply.response || 'No response generated.';
        }
      } else if (typeof reply === 'string') {
        responseText = reply;
      }

      const botMessage = {
        id: `bot-${Date.now()}`,
        sender: 'assistant',
        text: responseText,
        cards: reply?.cards || null,
        isError,
        duration: reply?.generation_duration_sec,
        disclaimer: reply?.disclaimer,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, botMessage]);

      // If backend created/updated a conversation ID, update state and thread list
      if (reply?.conversation_id) {
        setActiveConversationId(reply.conversation_id);
        // Refresh conversation list in sidebar
        const threads = await aiService.getConversations().catch(() => null);
        if (threads && threads.status === 'success' && Array.isArray(threads.data)) {
          setConversations(threads.data);
        }
      }
    } catch (e) {
      console.error('[AI Assistant Error]', e);
      const errorMsg = e.formattedMessage || e.message || 'Cannot reach TradeX AI Assistant service.';
      const botError = {
        id: `err-${Date.now()}`,
        sender: 'assistant',
        text: `⚠️ **AI Model Unavailable**\n\n${errorMsg}\n\nPlease ensure the Express backend (port 5000), AI Assistant FastAPI microservice (port 8001), and Ollama (port 11434) are active.`,
        isError: true,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, botError]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedMessageId(id);
    setTimeout(() => setCopiedMessageId(null), 2000);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex h-[calc(100vh-5.5rem)] bg-slate-50 border border-slate-200 rounded-xl overflow-hidden shadow-sm">
      {/* ── Left Sidebar: Conversation Threads ────────────────────────────── */}
      <div
        className={`${
          sidebarOpen ? 'w-72' : 'w-0'
        } transition-all duration-300 ease-in-out bg-white border-r border-slate-200 flex flex-col shrink-0 overflow-hidden`}
      >
        {/* Sidebar Header */}
        <div className="p-3 border-b border-slate-200 flex items-center justify-between">
          <Button
            variant="primary"
            size="sm"
            className="w-full justify-center gap-1.5 text-xs font-semibold"
            icon={Plus}
            onClick={handleNewChat}
          >
            New Investment Chat
          </Button>
        </div>

        {/* Conversation List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          <div className="text-[11px] font-semibold text-slate-400 px-2.5 py-1 uppercase tracking-wider">
            Previous Conversations
          </div>

          {conversations.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-400 px-4">
              <MessageSquare className="w-6 h-6 mx-auto mb-2 text-slate-300 stroke-[1.5]" />
              No saved conversations yet. Start a new chat!
            </div>
          ) : (
            conversations.map((c) => {
              const isActive = c._id === activeConversationId;
              return (
                <div
                  key={c._id}
                  onClick={() => loadConversation(c._id)}
                  className={`group relative flex items-center justify-between px-3 py-2.5 rounded-lg text-xs cursor-pointer transition-all ${
                    isActive
                      ? 'bg-slate-900 text-white font-medium shadow-xs'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0 pr-12">
                    <MessageSquare className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-emerald-400' : 'text-slate-400'}`} />
                    <span className="truncate text-xs">{c.title || 'Conversation'}</span>
                  </div>

                  {/* Actions (Rename / Delete) */}
                  <div className={`absolute right-2 flex items-center gap-1 ${isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'} transition-opacity`}>
                    <button
                      onClick={(e) => handleRenameConversation(e, c._id, c.title)}
                      className={`p-1 rounded hover:bg-black/20 ${isActive ? 'text-slate-300 hover:text-white' : 'text-slate-400 hover:text-slate-700'}`}
                      title="Rename"
                    >
                      <Edit2 className="w-3 h-3" />
                    </button>
                    <button
                      onClick={(e) => handleDeleteConversation(e, c._id)}
                      className={`p-1 rounded hover:bg-red-500/20 text-red-400 hover:text-red-300`}
                      title="Delete"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Sidebar Footer info */}
        <div className="p-3 border-t border-slate-100 bg-slate-50 text-[11px] text-slate-500 flex items-center justify-between">
          <span>Local Qwen2.5-3B</span>
          <span className="font-mono text-emerald-600 font-medium">Port 8001</span>
        </div>
      </div>

      {/* ── Right Panel: Chat Thread & Workspace ───────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0 bg-slate-50">
        {/* Chat Header Bar */}
        <div className="px-4 py-3 bg-white border-b border-slate-200 flex items-center justify-between shrink-0 shadow-xs">
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 transition-colors"
              title={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
            >
              {sidebarOpen ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>

            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold text-slate-900 tracking-tight flex items-center gap-1.5">
                  <BotMessageSquare className="w-4 h-4 text-emerald-600" />
                  TradeX AI Assistant
                </h1>
                <Badge variant={modelStatus.variant} size="xs">
                  {modelStatus.label}
                </Badge>
              </div>
              <p className="text-[11px] text-slate-500">
                Personalized AI Investment & Portfolio Tutor • Multilingual (EN, HI, Hinglish)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={Plus}
              onClick={handleNewChat}
              className="text-xs"
            >
              New Chat
            </Button>
          </div>
        </div>

        {/* Messages Feed Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* Welcome Screen Cards if Conversation is Fresh */}
          {messages.length <= 1 && (
            <div className="max-w-2xl mx-auto my-4 space-y-4">
              <div className="text-center space-y-1.5 pb-2">
                <div className="w-12 h-12 bg-emerald-100 text-emerald-700 rounded-2xl flex items-center justify-center mx-auto shadow-xs">
                  <BotMessageSquare className="w-6 h-6" />
                </div>
                <h2 className="text-base font-bold text-slate-800">
                  How can I guide your investments today?
                </h2>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Ask me in <strong>English</strong>, <strong>Hindi</strong>, or <strong>Hinglish</strong> about stocks, technical indicators, machine learning forecasts, or your paper-trading portfolio.
                </p>
              </div>

              {/* 6 Clickable Suggested Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                {SUGGESTED_PROMPTS.map((item, idx) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={idx}
                      onClick={() => handleSend(item.prompt)}
                      className="p-3 bg-white hover:bg-emerald-50/50 border border-slate-200 hover:border-emerald-300 rounded-xl text-left transition-all group flex items-start gap-2.5 shadow-xs"
                    >
                      <div className="p-2 bg-slate-100 group-hover:bg-emerald-100 text-slate-600 group-hover:text-emerald-700 rounded-lg shrink-0 transition-colors">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-slate-800 group-hover:text-emerald-900 truncate">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                          {item.prompt}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Render Thread Messages */}
          {messages.map((m) => {
            const isUser = m.sender === 'user';
            return (
              <div
                key={m.id}
                className={`flex items-start gap-3 max-w-3xl mx-auto ${
                  isUser ? 'flex-row-reverse' : 'flex-row'
                }`}
              >
                {/* Avatar */}
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs shrink-0 font-bold shadow-xs ${
                    isUser
                      ? 'bg-slate-900 text-white'
                      : m.isError
                      ? 'bg-amber-100 text-amber-700 border border-amber-200'
                      : 'bg-emerald-600 text-white'
                  }`}
                >
                  {isUser ? (
                    <User className="w-4 h-4" />
                  ) : m.isError ? (
                    <AlertCircle className="w-4 h-4" />
                  ) : (
                    <BotMessageSquare className="w-4 h-4" />
                  )}
                </div>

                {/* Bubble Container */}
                <div className={`space-y-2 max-w-[85%] sm:max-w-[80%]`}>
                  {/* Financial Context Cards (Rendered above assistant explanation if available) */}
                  {!isUser && m.cards && (
                    <div className="space-y-2">
                      {/* 1. Real-Time Stock Card */}
                      {m.cards.stock && (
                        <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-xs text-xs space-y-1.5">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5 font-bold text-slate-900">
                              <span>{m.cards.stock.symbol}</span>
                              <span className="text-[11px] font-normal text-slate-500">
                                ({m.cards.stock.companyName})
                              </span>
                            </div>
                            <div className="font-mono text-sm font-bold text-slate-900">
                              ${m.cards.stock.price}
                            </div>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-slate-500 border-t border-slate-100 pt-1.5">
                            <span
                              className={`font-semibold flex items-center gap-0.5 ${
                                m.cards.stock.change >= 0 ? 'text-emerald-600' : 'text-rose-600'
                              }`}
                            >
                              {m.cards.stock.change >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                              {m.cards.stock.change >= 0 ? '+' : ''}
                              {m.cards.stock.change} ({m.cards.stock.pctChange}%)
                            </span>
                            <span>Day Range: ${m.cards.stock.low} - ${m.cards.stock.high}</span>
                          </div>
                        </div>
                      )}

                      {/* 2. ML Prediction Card */}
                      {m.cards.prediction && (
                        <div className="bg-gradient-to-r from-slate-900 to-indigo-950 text-white rounded-xl p-3 shadow-xs text-xs space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-indigo-200 flex items-center gap-1">
                              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                              TradeX Quantitative AI Forecast
                            </span>
                            <Badge
                              variant={
                                m.cards.prediction.direction === 'BULLISH'
                                  ? 'success'
                                  : m.cards.prediction.direction === 'BEARISH'
                                  ? 'danger'
                                  : 'neutral'
                              }
                              size="xs"
                            >
                              {m.cards.prediction.direction}
                            </Badge>
                          </div>
                          <div className="grid grid-cols-2 gap-2 text-[11px] bg-white/5 p-2 rounded-lg">
                            <div>
                              <div className="text-slate-400">Target Horizon:</div>
                              <div className="font-medium text-slate-200">{m.cards.prediction.targetDate}</div>
                            </div>
                            <div>
                              <div className="text-slate-400">Est. Return:</div>
                              <div className="font-mono font-bold text-emerald-400">
                                {m.cards.prediction.predictedReturnPct ? `${m.cards.prediction.predictedReturnPct}%` : 'N/A'}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* 3. User Portfolio Summary Card */}
                      {m.cards.portfolio && (
                        <div className="bg-white border border-emerald-200 bg-emerald-50/30 rounded-xl p-3 shadow-xs text-xs space-y-2">
                          <div className="flex items-center justify-between text-emerald-900 font-bold">
                            <span className="flex items-center gap-1.5">
                              <Wallet className="w-4 h-4 text-emerald-600" />
                              Paper Portfolio Summary
                            </span>
                            <span className="font-mono text-sm text-slate-900 font-extrabold">
                              ₹{m.cards.portfolio.totalValue?.toLocaleString('en-IN')}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] pt-1 border-t border-emerald-100">
                            <div>
                              <span className="text-slate-500 block">Virtual Cash:</span>
                              <span className="font-semibold text-slate-800">
                                ₹{m.cards.portfolio.virtualBalance?.toLocaleString('en-IN')}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-500 block">Total Invested:</span>
                              <span className="font-semibold text-slate-800">
                                ₹{m.cards.portfolio.totalInvested?.toLocaleString('en-IN')}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-500 block">Unrealized P&L:</span>
                              <span
                                className={`font-semibold font-mono ${
                                  (m.cards.portfolio.unrealizedPL || 0) >= 0
                                    ? 'text-emerald-600'
                                    : 'text-rose-600'
                                }`}
                              >
                                {(m.cards.portfolio.unrealizedPL || 0) >= 0 ? '+' : ''}
                                ₹{m.cards.portfolio.unrealizedPL?.toLocaleString('en-IN')} (
                                {m.cards.portfolio.unrealizedPLPct || 0}%)
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-500 block">Active Holdings:</span>
                              <span className="font-semibold text-slate-800">
                                {m.cards.portfolio.holdingsCount} Assets
                              </span>
                            </div>
                          </div>

                          {m.cards.portfolio.concentrationLevel && (
                            <div className="flex items-center gap-2 pt-1 text-[11px] text-slate-600">
                              <span className="text-slate-400">Risk Profile:</span>
                              <Badge
                                variant={
                                  m.cards.portfolio.concentrationLevel.includes('HIGH')
                                    ? 'warning'
                                    : m.cards.portfolio.concentrationLevel.includes('MODERATE')
                                    ? 'neutral'
                                    : 'success'
                                }
                                size="xs"
                              >
                                {m.cards.portfolio.concentrationLevel}
                              </Badge>
                              {m.cards.portfolio.topPerformer && (
                                <span className="ml-auto text-[10px] text-emerald-700 font-medium">
                                  Top: {m.cards.portfolio.topPerformer.symbol} (+
                                  {m.cards.portfolio.topPerformer.returnPct}%)
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Message Bubble */}
                  <div
                    className={`p-4 rounded-2xl text-xs sm:text-[13px] leading-relaxed shadow-xs relative group ${
                      isUser
                        ? 'bg-slate-900 text-white rounded-tr-none'
                        : m.isError
                        ? 'bg-amber-50 border border-amber-200 text-slate-800 rounded-tl-none'
                        : 'bg-white border border-slate-200 text-slate-800 rounded-tl-none'
                    }`}
                  >
                    {isUser ? (
                      <p className="whitespace-pre-wrap">{m.text}</p>
                    ) : (
                      <div className="space-y-1 overflow-hidden">
                        <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                          {m.text}
                        </ReactMarkdown>
                      </div>
                    )}

                    {/* Metadata Footer */}
                    {!isUser && (
                      <div className="mt-3 pt-2 border-t border-slate-100 text-[10px] text-slate-400 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span>Qwen2.5-3B • Paper-Trading</span>
                          {m.duration ? <span>({m.duration}s)</span> : null}
                          {m.isError && (
                            <button
                              onClick={() => {
                                const lastUserMsg = [...messages].reverse().find(msg => msg.sender === 'user');
                                if (lastUserMsg) handleSend(lastUserMsg.text);
                              }}
                              className="hover:text-emerald-700 flex items-center gap-1 p-0.5 text-amber-700 font-semibold"
                              title="Retry query"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Retry</span>
                            </button>
                          )}
                        </div>
                        <button
                          onClick={() => handleCopy(m.text, m.id)}
                          className="hover:text-slate-700 flex items-center gap-1 p-0.5"
                          title="Copy message"
                        >
                          {copiedMessageId === m.id ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-600" />
                              <span className="text-emerald-600">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>

                  <div
                    className={`text-[10px] text-slate-400 font-mono px-1 ${
                      isUser ? 'text-right' : 'text-left'
                    }`}
                  >
                    {m.timestamp}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Typing Indicator */}
          {isLoading && (
            <div className="flex items-start gap-3 max-w-3xl mx-auto">
              <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
                <BotMessageSquare className="w-4 h-4" />
              </div>
              <div className="p-3.5 bg-white border border-slate-200 rounded-2xl rounded-tl-none text-xs text-slate-600 flex items-center gap-2 shadow-xs">
                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce" />
                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce [animation-delay:0.2s]" />
                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce [animation-delay:0.4s]" />
                <span className="text-[11px] text-slate-500 ml-1">
                  Synthesizing verified market data & quantitative models with Qwen2.5-3B...
                </span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Dock */}
        <div className="p-4 bg-white border-t border-slate-200 shrink-0">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="max-w-3xl mx-auto flex items-end gap-2 bg-slate-50 border border-slate-300 focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-100 rounded-2xl p-1.5 transition-all shadow-xs"
          >
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask anything about stocks, your portfolio, indicators, or predictions in English, Hindi, Hinglish..."
              className="flex-1 text-xs sm:text-[13px] px-3 py-2 bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none resize-none max-h-32 leading-relaxed"
            />
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={!input.trim() || isLoading}
              icon={Send}
              className="rounded-xl px-4 py-2 shrink-0 font-semibold"
            >
              Send
            </Button>
          </form>

          <div className="text-[11px] text-slate-400 text-center mt-2 flex items-center justify-center gap-1">
            <Info className="w-3 h-3 text-slate-400" />
            <span>
              TradeX AI Assistant uses verified application data & Qwen2.5-3B. All trading is simulated paper trading.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
