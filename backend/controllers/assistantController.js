/**
 * TradeX AI - Assistant Controller
 * Gateways chat queries, conversation persistence, context injection, and health checks
 * between Express backend, MongoDB, and FastAPI AI Assistant (Port 8001).
 */

const http = require('http');
const Conversation = require('../models/Conversation');
const { buildUserContext } = require('../services/contextBuilderService');

const AI_SERVICE_HOST = process.env.AI_SERVICE_HOST || '127.0.0.1';
const AI_SERVICE_PORT = parseInt(process.env.AI_SERVICE_PORT || '8001', 10);
const AI_SERVICE_TIMEOUT_MS = 60000; // 60 seconds for LLM generation

/**
 * Helper to make HTTP JSON requests to FastAPI AI Assistant microservice
 */
function makeAiServiceRequest(options, body = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve({ statusCode: res.statusCode, data: parsed });
        } catch (e) {
          resolve({
            statusCode: res.statusCode,
            data: { error: 'Failed to parse AI service response', raw: data.substring(0, 200) },
          });
        }
      });
    });

    req.on('error', (err) => {
      reject(err);
    });

    req.setTimeout(AI_SERVICE_TIMEOUT_MS, () => {
      req.destroy(new Error('AI Assistant request timed out after 60s'));
    });

    if (body) {
      req.write(JSON.stringify(body));
    }
    req.end();
  });
}

/**
 * GET /api/assistant/health
 * Returns AI Assistant microservice operational state and model readiness.
 */
const getAssistantHealth = async (req, res) => {
  try {
    const options = {
      hostname: AI_SERVICE_HOST,
      port: AI_SERVICE_PORT,
      path: '/api/assistant/health',
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
    };

    const { statusCode, data } = await makeAiServiceRequest(options);
    return res.status(statusCode).json(data);
  } catch (err) {
    return res.status(200).json({
      status: 'offline',
      service_name: 'TradeX AI Investment Assistant',
      port: AI_SERVICE_PORT,
      model_name: 'qwen2.5:3b',
      model_status: 'ollama_unavailable',
      inference_provider: 'Ollama (Local HTTP API)',
      ollama_reachable: false,
      installed_models: [],
      gpu_info: {},
      last_checked: new Date().toISOString(),
      error_details: `Cannot connect to AI service on ${AI_SERVICE_HOST}:${AI_SERVICE_PORT}: ${err.message}`,
      setup_guidance: 'Start the AI assistant service with: cd ai-assistant && uvicorn app.main:app --port 8001',
    });
  }
};

/**
 * GET /api/assistant/conversations
 * Lists persistent chat sessions for the authenticated user.
 */
const getConversations = async (req, res) => {
  try {
    const userId = req.user._id;
    const conversations = await Conversation.find({ userId })
      .sort({ updatedAt: -1 })
      .select('title symbol updatedAt createdAt messages');

    const formatted = conversations.map((c) => {
      const lastMsg = c.messages && c.messages.length > 0 ? c.messages[c.messages.length - 1] : null;
      return {
        _id: c._id,
        title: c.title,
        symbol: c.symbol,
        updatedAt: c.updatedAt,
        messageCount: c.messages ? c.messages.length : 0,
        lastMessage: lastMsg ? { content: lastMsg.content.slice(0, 80), role: lastMsg.role } : null,
      };
    });

    return res.json({ status: 'success', data: formatted });
  } catch (err) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
};

/**
 * POST /api/assistant/conversations
 * Initializes a new conversation thread.
 */
const createConversation = async (req, res) => {
  try {
    const userId = req.user._id;
    const { title, symbol } = req.body;

    const conv = new Conversation({
      userId,
      title: title && title.trim() ? title.trim() : 'New Investment Chat',
      symbol: symbol ? symbol.trim().toUpperCase() : null,
      messages: [],
    });

    await conv.save();
    return res.status(201).json({ status: 'success', data: conv });
  } catch (err) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
};

/**
 * GET /api/assistant/conversations/:id
 * Retrieves full conversation thread with all historical turns.
 */
const getConversationById = async (req, res) => {
  try {
    const userId = req.user._id;
    const { id } = req.params;

    const conv = await Conversation.findOne({ _id: id, userId });
    if (!conv) {
      return res.status(404).json({ status: 'error', message: 'Conversation not found or access denied.' });
    }

    return res.json({ status: 'success', data: conv });
  } catch (err) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
};

/**
 * PATCH /api/assistant/conversations/:id
 * Renames a conversation title.
 */
const renameConversation = async (req, res) => {
  try {
    const userId = req.user._id;
    const { id } = req.params;
    const { title } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ status: 'error', message: 'Title is required.' });
    }

    const conv = await Conversation.findOneAndUpdate(
      { _id: id, userId },
      { $set: { title: title.trim() } },
      { new: true }
    );

    if (!conv) {
      return res.status(404).json({ status: 'error', message: 'Conversation not found or access denied.' });
    }

    return res.json({ status: 'success', data: conv });
  } catch (err) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
};

/**
 * DELETE /api/assistant/conversations/:id
 * Deletes a conversation thread.
 */
const deleteConversation = async (req, res) => {
  try {
    const userId = req.user._id;
    const { id } = req.params;

    const conv = await Conversation.findOneAndDelete({ _id: id, userId });
    if (!conv) {
      return res.status(404).json({ status: 'error', message: 'Conversation not found or access denied.' });
    }

    return res.json({ status: 'success', message: 'Conversation deleted successfully.' });
  } catch (err) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
};

/**
 * POST /api/assistant/chat
 * Context-aware intelligent conversational handler:
 * 1. Resolves active symbol and user portfolio/transactions.
 * 2. Injects verified real-time financial telemetry & ML model outputs.
 * 3. Appends multi-turn conversation memory.
 * 4. Calls FastAPI Qwen2.5-3B microservice.
 * 5. Persists turn into MongoDB conversation thread.
 */
const chatWithAssistant = async (req, res) => {
  const { message, conversation_id, symbol } = req.body;

  if (!message || typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({
      status: 'error',
      message: 'Message is required and must not be empty.',
    });
  }

  const userId = req.user ? req.user._id : null;
  let activeConv = null;
  let activeSymbol = symbol ? symbol.trim().toUpperCase() : null;
  const historyForLLM = [];

  // Load existing conversation if authenticated and id provided
  if (userId && conversation_id) {
    try {
      activeConv = await Conversation.findOne({ _id: conversation_id, userId });
      if (activeConv) {
        if (!activeSymbol && activeConv.symbol) {
          activeSymbol = activeConv.symbol;
        }

        // Format recent messages for LLM context window (last 6 turns)
        const recentMsgs = activeConv.messages.slice(-6);
        for (const m of recentMsgs) {
          if (m.role === 'user' || m.role === 'assistant') {
            historyForLLM.push({
              role: m.role,
              content: m.content,
            });
          }
        }
      }
    } catch (e) {
      console.warn('[AssistantController] Conversation lookup error:', e.message);
    }
  }

  // Build verified domain context
  const contextResult = await buildUserContext({
    userId,
    user: req.user,
    message: message.trim(),
    activeSymbol,
  });

  const finalSymbol = contextResult.symbol || activeSymbol || null;

  const payload = {
    message: message.trim(),
    conversation_id: conversation_id || (activeConv ? activeConv._id.toString() : null),
    symbol: finalSymbol,
    verified_context: contextResult.verifiedContextText || null,
    history: historyForLLM,
  };

  try {
    const options = {
      hostname: AI_SERVICE_HOST,
      port: AI_SERVICE_PORT,
      path: '/api/assistant/chat',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
    };

    const { statusCode, data } = await makeAiServiceRequest(options, payload);

    // If chat succeeded and user is authenticated, persist to MongoDB
    if (userId && statusCode >= 200 && statusCode < 300 && data.status === 'success') {
      try {
        if (!activeConv) {
          // Auto-generate title from first 30 chars or symbol
          let autoTitle = finalSymbol ? `${finalSymbol} Analysis` : message.trim().slice(0, 32);
          if (autoTitle.length === 32) autoTitle += '...';

          activeConv = new Conversation({
            userId,
            title: autoTitle,
            symbol: finalSymbol,
            messages: [],
          });
        }

        // Update active symbol if discovered
        if (finalSymbol && !activeConv.symbol) {
          activeConv.symbol = finalSymbol;
        }

        // Push User Message
        activeConv.messages.push({
          role: 'user',
          content: message.trim(),
          timestamp: new Date(),
        });

        // Push Assistant Message with structured cards
        activeConv.messages.push({
          role: 'assistant',
          content: data.response || '',
          contextUsed: contextResult.contextData,
          cards: contextResult.cards,
          timestamp: new Date(),
        });

        await activeConv.save();
        data.conversation_id = activeConv._id.toString();
        data.conversation_title = activeConv.title;
      } catch (saveErr) {
        console.warn('[AssistantController] Could not persist message:', saveErr.message);
      }
    }

    // Attach generated financial cards for immediate frontend rendering
    data.cards = contextResult.cards;
    data.symbol = finalSymbol;

    return res.status(statusCode).json(data);
  } catch (err) {
    return res.status(503).json({
      status: 'service_unavailable',
      response:
        '⚠️ TradeX AI Assistant microservice is currently unreachable on port 8001. Please ensure the AI assistant service is running.',
      model_name: 'qwen2.5:3b',
      model_status: 'ollama_unavailable',
      conversation_id: conversation_id || null,
      symbol: finalSymbol,
      generation_duration_sec: 0.0,
      context_sources_used: [],
      cards: contextResult.cards,
      disclaimer: 'Disclaimer: TradeX AI provides educational market analytics and simulated paper trading.',
      error_details: err.message,
      setup_guidance: 'cd ai-assistant && uvicorn app.main:app --host 127.0.0.1 --port 8001',
    });
  }
};

module.exports = {
  getAssistantHealth,
  getConversations,
  createConversation,
  getConversationById,
  renameConversation,
  deleteConversation,
  chatWithAssistant,
};
