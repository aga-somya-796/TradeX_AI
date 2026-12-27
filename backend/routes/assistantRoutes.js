/**
 * TradeX AI – Assistant Routes
 * API Gateway routing chat queries, conversation persistence, and health status to FastAPI AI Assistant.
 */

const express = require('express');
const router = express.Router();
const {
  getAssistantHealth,
  getConversations,
  createConversation,
  getConversationById,
  renameConversation,
  deleteConversation,
  chatWithAssistant,
} = require('../controllers/assistantController');
const { protect, optionalProtect } = require('../middleware/authMiddleware');

// Public: Health status of AI Assistant microservice and Ollama LLM
router.get('/health', getAssistantHealth);

// Protected: Conversation History & Management
router.get('/conversations', protect, getConversations);
router.post('/conversations', protect, createConversation);
router.get('/conversations/:id', protect, getConversationById);
router.patch('/conversations/:id', protect, renameConversation);
router.delete('/conversations/:id', protect, deleteConversation);

// Optional Auth: Conversational Query (supports personalized context when signed in)
router.post('/chat', optionalProtect, chatWithAssistant);

module.exports = router;
