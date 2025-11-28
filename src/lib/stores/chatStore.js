import { writable, get, derived } from 'svelte/store';
import { isAIAgent } from '../config/aiAgents.js';
import { processAIMessage, getOpenAIKey } from '../services/aiAgentService.js';

// Message status types
export const MessageStatus = {
	SENDING: 'sending',
	SENT: 'sent',
	DELIVERED: 'delivered',
	READ: 'read'
};

// Create initial mock data
const createMockContacts = () => [
	{ id: '1', name: 'Dr. Sarah Johnson', avatar: null, profilePicture: null, title: 'Senior Physician', isOnline: true },
	{ id: '2', name: 'Nurse Emily Chen', avatar: null, profilePicture: null, title: 'Registered Nurse', isOnline: true },
	{ id: '3', name: 'Dr. Michael Brown', avatar: null, profilePicture: null, title: 'Cardiologist', isOnline: false },
	{ id: '4', name: 'Nurse Lisa Anderson', avatar: null, profilePicture: null, title: 'Charge Nurse', isOnline: true },
	{ id: '5', name: 'Dr. James Wilson', avatar: null, profilePicture: null, title: 'Emergency Medicine', isOnline: false },
	{ id: '6', name: 'Phyllip Hall', avatar: null, profilePicture: null, title: 'Director', isOnline: true },
	{ id: '7', name: 'Nathan Ponder', avatar: null, profilePicture: null, title: 'Software Developer', isOnline: true },
	{ id: '8', name: 'David Grivas', avatar: null, profilePicture: null, title: 'Software Developer', isOnline: true },
	// AI Agents
	{ id: 'ai-hr', name: 'Human Resources AI', avatar: null, profilePicture: null, title: 'AI Agent', isOnline: true, isAI: true },
	{ id: 'ai-software', name: 'Software Support AI', avatar: null, profilePicture: null, title: 'AI Agent', isOnline: true, isAI: true },
	{ id: 'ai-scheduling', name: 'Scheduling & Payroll AI', avatar: null, profilePicture: null, title: 'AI Agent', isOnline: true, isAI: true }
];

const createMockMessages = () => {
	// Start with empty messages - they'll be created as users chat
	return {};
};

// Group conversations store
export const groupConversations = writable({}); // { conversationKey: { name, participants: [userId, ...] } }

// Deleted messages store - { messageId: { message, deletedAt, conversationKey } }
export const deletedMessages = writable({});

// Stores
export const contacts = writable(createMockContacts());
export const messages = writable(createMockMessages());
export const activeConversationId = writable(null);
export const activeConversationType = writable('direct'); // 'direct' or 'group'
export const typingUsers = writable({}); // { conversationId: [userId, ...] }
export const currentUserId = writable(null); // null means not logged in
export const showDeletedMessages = writable(false); // Toggle deleted messages view
export const replyingToMessage = writable(null); // { messageId, conversationKey, text, senderId } - Message being replied to
export const readReceiptsEnabled = writable({}); // { conversationKey: true/false } - Read receipts toggle per conversation
export const showProfileSetup = writable(false); // Toggle profile setup modal

// Update user profile
export function updateUserProfile(userId, updates) {
	if (typeof window === 'undefined') return; // Guard against SSR
	contacts.update(cts => {
		const index = cts.findIndex(c => c.id === userId);
		if (index !== -1) {
			cts[index] = { ...cts[index], ...updates };
		}
		return cts;
	});
}

// Helper functions
export function getConversationKey(userId1, userId2) {
	return [userId1, userId2].sort().join('-');
}

// Track recent message sends to prevent duplicates
const recentMessageIds = new Set();
const sendingInProgress = new Set(); // Track messages currently being sent
const addedMessageIds = new Set(); // Track messages that have been added to store
const recentContentHashes = new Map(); // Track content hashes with timestamps

export function sendMessage(otherUserId, text, senderId = null, image = null, conversationKeyOverride = null, replyToMessageId = null) {
	// Get current user ID from store
	const userId = senderId || get(currentUserId);
	
	if (!userId) {
		console.error('Cannot send message: no user logged in');
		return;
	}
	
	const conversationKey = conversationKeyOverride || getConversationKey(userId, otherUserId);
	
	// Create content-based hash to detect true duplicates (same content sent twice)
	const contentHash = `${conversationKey}-${userId}-${text || ''}-${image ? 'img' : ''}`;
	const now = Date.now();
	
	// Check if same content was sent very recently (within 2 seconds)
	if (recentContentHashes.has(contentHash)) {
		const lastSent = recentContentHashes.get(contentHash);
		if (now - lastSent < 2000) {
			// Same content sent within 2 seconds - this is a duplicate
			return;
		}
	}
	
	// Record this content hash
	recentContentHashes.set(contentHash, now);
	
	// Clean up old hashes (older than 5 seconds)
	for (const [hash, timestamp] of recentContentHashes.entries()) {
		if (now - timestamp > 5000) {
			recentContentHashes.delete(hash);
		}
	}
	
	// Create unique message ID with timestamp and random component
	const timestamp = now;
	const random = Math.random().toString(36).substring(2, 15); // Longer random string
	const messageId = `${conversationKey}-${timestamp}-${random}-${userId}`;
	
	// Check if this message ID was already created (prevent duplicate sends)
	if (recentMessageIds.has(messageId) || sendingInProgress.has(messageId)) {
		return;
	}
	
	// Mark as sending
	sendingInProgress.add(messageId);
	
	// Add to recent IDs and clean up old ones
	recentMessageIds.add(messageId);
	if (recentMessageIds.size > 1000) {
		const firstId = recentMessageIds.values().next().value;
		recentMessageIds.delete(firstId);
	}
	
	// Clear from sending after a delay
	setTimeout(() => {
		sendingInProgress.delete(messageId);
	}, 1000);
	
	// Parse @mentions from message text
	const mentions = [];
	if (text) {
		const currentContacts = get(contacts);
		// Match @ followed by any text (words, spaces, periods, etc.)
		// This allows matching "@Sarah", "@Dr. Sarah Johnson", "@Sarah Johnson", etc.
		const mentionRegex = /@([^\s@]+(?:\s+[^\s@]+)*)/g;
		let match;
		while ((match = mentionRegex.exec(text)) !== null) {
			const mentionedText = match[1].trim();
			if (!mentionedText) continue;
			
			// Find contact by matching the mention text to any part of their name
			const mentionedContact = currentContacts.find(c => {
				const contactNameLower = c.name.toLowerCase();
				const contactNameNoPunct = contactNameLower.replace(/[^\w\s]/g, '');
				const mentionLower = mentionedText.toLowerCase();
				const mentionNoPunct = mentionLower.replace(/[^\w\s]/g, '');
				
				// Check if mention matches full name, first name, last name, or any significant part
				// Split names into words for better matching
				const contactWords = contactNameNoPunct.split(/\s+/);
				const mentionWords = mentionNoPunct.split(/\s+/);
				
				// Check if all mention words appear in contact name (in order)
				if (contactNameLower.includes(mentionLower) || contactNameNoPunct.includes(mentionNoPunct)) {
					return true;
				}
				
				// Check if mention words match contact words (handles "Sarah" matching "Dr. Sarah Johnson")
				if (mentionWords.every(word => contactWords.some(cw => cw.includes(word) || word.includes(cw)))) {
					return true;
				}
				
				return false;
			});
			
			if (mentionedContact && !mentions.includes(mentionedContact.id)) {
				mentions.push(mentionedContact.id);
			}
		}
	}
	
	const message = {
		id: messageId,
		text: text || '',
		image: image || null,
		senderId: userId,
		timestamp: new Date(timestamp),
		status: MessageStatus.SENDING,
		reactions: {}, // { reactionType: [userId1, userId2, ...] }
		replyTo: replyToMessageId || null, // messageId of the message this is replying to
		readAt: null, // Timestamp when message was read
		mentions: mentions // Array of userIds mentioned in the message
	};
	
	// Check if this message ID has already been added
	if (addedMessageIds.has(message.id)) {
		console.log('Duplicate message prevented by ID check:', message.id);
		return message; // Already added, don't add again
	}
	
	// Mark as added
	addedMessageIds.add(message.id);
	console.log('Adding message:', message.id, 'to conversation:', conversationKey);
	
	// Clean up old IDs periodically
	if (addedMessageIds.size > 10000) {
		const firstId = addedMessageIds.values().next().value;
		addedMessageIds.delete(firstId);
	}
	
	// Check synchronously if message already exists before updating
	const currentMessages = get(messages);
	const existingConversation = currentMessages[conversationKey] || [];
	if (existingConversation.some(m => m.id === message.id)) {
		return message; // Already exists, don't add again
	}
	
	// Use update with a check inside
	messages.update(msgs => {
		if (!msgs[conversationKey]) {
			msgs[conversationKey] = [];
		}
		
		// Final check if message already exists (prevent duplicates)
		const conversation = msgs[conversationKey] || [];
		const exists = conversation.some(m => m.id === message.id);
		if (exists) {
			console.log('Duplicate message prevented in update:', message.id);
			return msgs; // Message already exists, don't add again
		}
		
		// Create a new array to ensure reactivity
		const newConversation = [...conversation, message];
		return {
			...msgs,
			[conversationKey]: newConversation
		};
	});
	
	// Simulate message sending
	setTimeout(() => {
		messages.update(msgs => {
			const conversation = msgs[conversationKey] || [];
			const updatedMessage = conversation.find(m => m.id === message.id);
			if (updatedMessage) {
				updatedMessage.status = MessageStatus.SENT;
			}
			return { ...msgs };
		});
	}, 500);
	
	// Simulate delivery
	setTimeout(() => {
		messages.update(msgs => {
			const conversation = msgs[conversationKey] || [];
			const updatedMessage = conversation.find(m => m.id === message.id);
			if (updatedMessage) {
				updatedMessage.status = MessageStatus.DELIVERED;
			}
			return { ...msgs };
		});
	}, 1000);
	
	// Simulate read receipt - status becomes READ automatically
	// Note: readAt timestamp is set by markMessagesAsRead() when conversation is viewed
	setTimeout(() => {
		messages.update(msgs => {
			const conversation = msgs[conversationKey] || [];
			const updatedMessage = conversation.find(m => m.id === message.id);
			if (updatedMessage) {
				updatedMessage.status = MessageStatus.READ;
			}
			return { ...msgs };
		});
	}, 2000);
	
	// If message is sent to an AI agent, get AI response
	if (isAIAgent(otherUserId) && text && !image) {
		handleAIResponse(otherUserId, text, conversationKey, message.id);
	}
	
	return message;
}

// Handle AI agent response
async function handleAIResponse(agentId, userMessage, conversationKey, userMessageId) {
	try {
		const apiKey = getOpenAIKey();
		if (!apiKey) {
			// If no API key, send a placeholder message
			const placeholderMessage = {
				id: `${conversationKey}-${Date.now()}-ai-placeholder`,
				text: 'AI Agent is not configured. Please add your OpenAI API key. See OPENAI_SETUP.md for instructions.',
				senderId: agentId,
				timestamp: new Date(),
				status: MessageStatus.DELIVERED,
				reactions: {},
				replyTo: null,
				readAt: null,
				mentions: []
			};
			
			messages.update(msgs => {
				if (!msgs[conversationKey]) {
					msgs[conversationKey] = [];
				}
				msgs[conversationKey] = [...msgs[conversationKey], placeholderMessage];
				return { ...msgs };
			});
			return;
		}
		
		// Get AI response
		const aiResponseText = await processAIMessage(agentId, userMessage, conversationKey, apiKey);
		
		// Create AI response message
		const aiMessage = {
			id: `${conversationKey}-${Date.now()}-ai-${Math.random().toString(36).substring(2, 15)}`,
			text: aiResponseText,
			image: null,
			senderId: agentId,
			timestamp: new Date(),
			status: MessageStatus.DELIVERED,
			reactions: {},
			replyTo: null,
			readAt: null,
			mentions: []
		};
		
		// Add AI response to messages
		messages.update(msgs => {
			if (!msgs[conversationKey]) {
				msgs[conversationKey] = [];
			}
			msgs[conversationKey] = [...msgs[conversationKey], aiMessage];
			return { ...msgs };
		});
		
		// Mark as read immediately
		setTimeout(() => {
			messages.update(msgs => {
				const conversation = msgs[conversationKey] || [];
				const updatedMessage = conversation.find(m => m.id === aiMessage.id);
				if (updatedMessage) {
					updatedMessage.status = MessageStatus.READ;
				}
				return { ...msgs };
			});
		}, 500);
		
	} catch (error) {
		console.error('Error getting AI response:', error);
		
		// Send error message to user
		const errorMessage = {
			id: `${conversationKey}-${Date.now()}-ai-error`,
			text: `I apologize, but I encountered an error: ${error.message}. Please try again.`,
			senderId: agentId,
			timestamp: new Date(),
			status: MessageStatus.DELIVERED,
			reactions: {},
			replyTo: null,
			readAt: null,
			mentions: []
		};
		
		messages.update(msgs => {
			if (!msgs[conversationKey]) {
				msgs[conversationKey] = [];
			}
			msgs[conversationKey] = [...msgs[conversationKey], errorMessage];
			return { ...msgs };
		});
	}
}

export function setTyping(conversationId, userId, isTyping) {
	typingUsers.update(typing => {
		if (!typing[conversationId]) {
			typing[conversationId] = [];
		}
		
		if (isTyping) {
			if (!typing[conversationId].includes(userId)) {
				typing[conversationId] = [...typing[conversationId], userId];
			}
		} else {
			typing[conversationId] = typing[conversationId].filter(id => id !== userId);
		}
		
		return { ...typing };
	});
}

export function getLastMessage(conversationKey) {
	let lastMsg = null;
	messages.subscribe(msgs => {
		const conversation = msgs[conversationKey] || [];
		lastMsg = conversation[conversation.length - 1] || null;
	})();
	return lastMsg;
}

export function getConversationMessages(userId, otherUserId) {
	const conversationKey = getConversationKey(userId, otherUserId);
	let msgs = [];
	messages.subscribe(m => {
		msgs = m[conversationKey] || [];
	})();
	return msgs;
}

export function getUnreadCount(conversationId) {
	// In a real app, this would track unread messages
	// For now, return 0
	return 0;
}

export function deleteMessage(conversationKey, messageId) {
	// Find the message before deleting
	let messageToDelete = null;
	messages.subscribe(msgs => {
		const conversation = msgs[conversationKey] || [];
		messageToDelete = conversation.find(m => m.id === messageId);
	})();
	
	if (!messageToDelete) return;
	
	// Remove from active messages
	messages.update(msgs => {
		const conversation = msgs[conversationKey] || [];
		const filtered = conversation.filter(m => m.id !== messageId);
		return {
			...msgs,
			[conversationKey]: filtered
		};
	});
	
	// Move to deleted messages with timestamp
	deletedMessages.update(deleted => {
		return {
			...deleted,
			[messageId]: {
				message: messageToDelete,
				deletedAt: new Date(),
				conversationKey: conversationKey
			}
		};
	});
}

export function restoreMessage(messageId) {
	let deletedMsg = null;
	deletedMessages.subscribe(deleted => {
		deletedMsg = deleted[messageId] || null;
	})();
	
	if (!deletedMsg) return;
	
	const { message, conversationKey } = deletedMsg;
	
	// Restore to active messages
	messages.update(msgs => {
		if (!msgs[conversationKey]) {
			msgs[conversationKey] = [];
		}
		// Insert message back in chronological order
		const conversation = msgs[conversationKey];
		const insertIndex = conversation.findIndex(m => m.timestamp > message.timestamp);
		if (insertIndex === -1) {
			conversation.push(message);
		} else {
			conversation.splice(insertIndex, 0, message);
		}
		return { ...msgs };
	});
	
	// Remove from deleted messages
	deletedMessages.update(deleted => {
		const updated = { ...deleted };
		delete updated[messageId];
		return updated;
	});
}

export function permanentlyDeleteMessage(messageId) {
	deletedMessages.update(deleted => {
		const updated = { ...deleted };
		delete updated[messageId];
		return updated;
	});
}

// Clean up messages older than 30 days
export function cleanupOldDeletedMessages() {
	const thirtyDaysAgo = new Date();
	thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
	
	deletedMessages.update(deleted => {
		const updated = {};
		Object.entries(deleted).forEach(([id, data]) => {
			if (data.deletedAt > thirtyDaysAgo) {
				updated[id] = data;
			}
		});
		return updated;
	});
}

// Reaction types
export const ReactionTypes = {
	LOVE: '❤️',
	LIKE: '👍',
	DISLIKE: '👎',
	HAHA: '😂',
	EXCITED: '!!',
	QUESTION: '?'
};

// Toggle reaction on a message
export function toggleReaction(conversationKey, messageId, reactionType) {
	const userId = get(currentUserId);
	if (!userId) return;
	
	messages.update(msgs => {
		const conversation = msgs[conversationKey] || [];
		const message = conversation.find(m => m.id === messageId);
		if (!message) return msgs;
		
		// Initialize reactions if not present
		if (!message.reactions) {
			message.reactions = {};
		}
		
		// Initialize reaction type array if not present
		if (!message.reactions[reactionType]) {
			message.reactions[reactionType] = [];
		}
		
		// Toggle: if user already reacted, remove it; otherwise add it
		const userIndex = message.reactions[reactionType].indexOf(userId);
		if (userIndex > -1) {
			// Remove reaction
			message.reactions[reactionType].splice(userIndex, 1);
			// Clean up empty reaction arrays
			if (message.reactions[reactionType].length === 0) {
				delete message.reactions[reactionType];
			}
		} else {
			// Add reaction
			message.reactions[reactionType].push(userId);
		}
		
		return { ...msgs };
	});
}

// Edit a message
export function editMessage(conversationKey, messageId, newText) {
	const userId = get(currentUserId);
	if (!userId || !newText?.trim()) return;
	
	messages.update(msgs => {
		const conversation = msgs[conversationKey] || [];
		const message = conversation.find(m => m.id === messageId);
		if (!message) return msgs;
		
		// Only allow editing own messages
		if (message.senderId !== userId) return msgs;
		
		// Update message text and mark as edited
		message.text = newText.trim();
		message.editedAt = new Date();
		message.isEdited = true;
		
		return { ...msgs };
	});
}

// Run cleanup on initialization and set up periodic cleanup
if (typeof window !== 'undefined') {
	// Run cleanup immediately
	cleanupOldDeletedMessages();
	
	// Run cleanup every hour
	setInterval(() => {
		cleanupOldDeletedMessages();
	}, 3600000); // 1 hour
}

export function createGroupConversation(name, participantIds) {
	const sortedIds = [...participantIds].sort();
	const conversationKey = `group-${sortedIds.join('-')}`;
	
	groupConversations.update(groups => {
		return {
			...groups,
			[conversationKey]: {
				name,
				participants: participantIds,
				createdAt: new Date()
			}
		};
	});
	
	return conversationKey;
}

export function isGroupConversation(conversationKey) {
	return conversationKey && conversationKey.startsWith('group-');
}

export function getGroupConversation(conversationKey) {
	let group = null;
	groupConversations.subscribe(groups => {
		group = groups[conversationKey] || null;
	})();
	return group;
}

// Mark messages as read when viewed (if read receipts enabled)
export function markMessagesAsRead(conversationKey, userId) {
	const receiptsEnabled = get(readReceiptsEnabled)[conversationKey];
	if (!receiptsEnabled) return;
	
	const now = new Date();
	messages.update(msgs => {
		if (!msgs[conversationKey]) return msgs;
		
		const conversation = msgs[conversationKey] || [];
		let updated = false;
		
		conversation.forEach(msg => {
			// Only mark messages sent by others as read (received messages)
			if (msg.senderId !== userId && !msg.readAt) {
				msg.status = MessageStatus.READ;
				msg.readAt = now;
				updated = true;
			}
		});
		
		if (updated) {
			return { ...msgs, [conversationKey]: [...conversation] };
		}
		return msgs;
	});
}

