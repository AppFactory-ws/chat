/**
 * OpenAI API Service
 * Handles communication with OpenAI API for AI agents
 */

const OPENAI_API_URL = 'https://api.openai.com/v1/chat/completions';

/**
 * Send a message to OpenAI and get a response
 * @param {string} apiKey - OpenAI API key
 * @param {string} systemPrompt - System prompt defining the agent's role
 * @param {string} userMessage - User's message
 * @param {Array} conversationHistory - Previous messages in the conversation
 * @returns {Promise<string>} - AI response text
 */
export async function getAIResponse(apiKey, systemPrompt, userMessage, conversationHistory = []) {
	if (!apiKey) {
		throw new Error('OpenAI API key is required');
	}

	if (!userMessage || !userMessage.trim()) {
		return 'I\'m here to help! Please ask me a question.';
	}

	// Build messages array for OpenAI
	const messages = [
		{
			role: 'system',
			content: systemPrompt
		},
		// Add conversation history (last 10 messages to keep context manageable)
		...conversationHistory.slice(-10).map(msg => ({
			role: msg.senderId === 'ai' ? 'assistant' : 'user',
			content: msg.text || ''
		})),
		// Add current user message
		{
			role: 'user',
			content: userMessage
		}
	];

	try {
		const response = await fetch(OPENAI_API_URL, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'Authorization': `Bearer ${apiKey}`
			},
			body: JSON.stringify({
				model: 'gpt-4o-mini', // Using gpt-4o-mini for cost efficiency, can be changed to gpt-4 or gpt-3.5-turbo
				messages: messages,
				temperature: 0.7,
				max_tokens: 500
			})
		});

		if (!response.ok) {
			const errorData = await response.json().catch(() => ({}));
			throw new Error(errorData.error?.message || `OpenAI API error: ${response.statusText}`);
		}

		const data = await response.json();
		return data.choices[0]?.message?.content || 'I apologize, but I couldn\'t generate a response. Please try again.';
	} catch (error) {
		console.error('OpenAI API Error:', error);
		throw error;
	}
}


