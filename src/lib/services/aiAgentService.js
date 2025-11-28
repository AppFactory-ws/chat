/**
 * AI Agent Service
 * Handles AI agent message processing and OpenAI integration
 */

import { getAIResponse } from './openai.js';
import { getAgentPrompt, isAIAgent } from '../config/aiAgents.js';
import { messages } from '../stores/chatStore.js';
import { get } from 'svelte/store';

/**
 * Process a message sent to an AI agent
 * @param {string} agentId - The ID of the AI agent
 * @param {string} userMessage - The user's message
 * @param {string} conversationKey - The conversation key
 * @param {string} apiKey - OpenAI API key
 * @returns {Promise<string>} - The AI agent's response
 */
export async function processAIMessage(agentId, userMessage, conversationKey, apiKey) {
	if (!isAIAgent(agentId)) {
		throw new Error(`Invalid AI agent ID: ${agentId}`);
	}

	if (!apiKey) {
		throw new Error('OpenAI API key is required');
	}

	// Get the system prompt for this agent
	const systemPrompt = getAgentPrompt(agentId);

	// Get conversation history
	const conversationHistory = getConversationHistory(conversationKey);

	// Get AI response
	const aiResponse = await getAIResponse(apiKey, systemPrompt, userMessage, conversationHistory);

	return aiResponse;
}

/**
 * Get conversation history for context
 * @param {string} conversationKey - The conversation key
 * @returns {Array} - Array of previous messages
 */
function getConversationHistory(conversationKey) {
	const allMessages = get(messages);
	const conversation = allMessages[conversationKey] || [];
	
	// Return messages in format suitable for OpenAI
	return conversation
		.filter(msg => msg.text) // Only include text messages
		.map(msg => ({
			senderId: msg.senderId,
			text: msg.text,
			timestamp: msg.timestamp
		}));
}

/**
 * Get OpenAI API key from environment
 * @returns {string|null} - The API key or null if not set
 */
export function getOpenAIKey() {
	if (typeof window === 'undefined') return null;
	
	// Try to get from environment variable (for production)
	if (import.meta.env.VITE_OPENAI_API_KEY) {
		return import.meta.env.VITE_OPENAI_API_KEY;
	}
	
	// Try to get from localStorage (for development/testing)
	if (typeof localStorage !== 'undefined') {
		return localStorage.getItem('openai_api_key');
	}
	
	return null;
}

/**
 * Set OpenAI API key in localStorage
 * @param {string} apiKey - The API key to store
 */
export function setOpenAIKey(apiKey) {
	if (typeof localStorage !== 'undefined') {
		localStorage.setItem('openai_api_key', apiKey);
	}
}


