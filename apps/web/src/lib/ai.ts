/**
 * AI Support Agent Integration
 * 
 * Uses OpenAI-compatible API for:
 * - Auto-reply when operators are offline
 * - Reply suggestions for operators
 * - Conversation summarization
 * - Escalation detection
 */

import OpenAI from 'openai';
import { AIResponse } from '@packages/shared';

const AI_API_KEY = process.env.AI_API_KEY;
const AI_API_URL = process.env.AI_API_URL || 'https://api.openai.com/v1';
const AI_MODEL = process.env.AI_MODEL || 'gpt-4-turbo-preview';
const AI_MAX_TOKENS = parseInt(process.env.AI_MAX_TOKENS || '500', 10);
const AI_TEMPERATURE = parseFloat(process.env.AI_TEMPERATURE || '0.7');

// Initialize OpenAI client (supports OpenAI and compatible APIs)
const openai = AI_API_KEY
  ? new OpenAI({
      apiKey: AI_API_KEY,
      baseURL: AI_API_URL,
    })
  : null;

/**
 * Generate an AI response for a conversation
 * 
 * @param conversationHistory - Array of messages in the conversation
 * @param siteSettings - Site-specific settings (welcome message, etc.)
 * @param isOffline - Whether operators are currently offline
 * @returns AI response with confidence score
 */
export async function generateAIResponse(
  conversationHistory: Array<{ senderType: string; content: string }>,
  siteSettings: {
    welcomeMessage?: string;
    offlineMessage?: string;
  },
  isOffline: boolean = false
): Promise<AIResponse> {
  if (!openai) {
    return {
      confidence: 0,
      reply: 'AI service is not configured.',
      requiresHuman: true,
    };
  }

  try {
    // Build conversation context
    const messages = conversationHistory.map((msg) => ({
      role: msg.senderType === 'visitor' ? 'user' : 'assistant',
      content: msg.content,
    }));

    // Add system prompt
    const systemPrompt = `You are a helpful customer support agent for a live chat system.
${isOffline ? 'Operators are currently offline. ' : ''}
${siteSettings.welcomeMessage ? `Welcome message: "${siteSettings.welcomeMessage}"` : ''}
${siteSettings.offlineMessage ? `Offline message: "${siteSettings.offlineMessage}"` : ''}

Provide helpful, concise responses. If the query requires human intervention or is too complex, indicate that escalation is needed.
Keep responses under 200 words.`;

    const response = await openai.chat.completions.create({
      model: AI_MODEL,
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages,
      ],
      max_tokens: AI_MAX_TOKENS,
      temperature: AI_TEMPERATURE,
    });

    const reply = response.choices[0]?.message?.content || '';
    
    // Calculate confidence based on response length and completeness
    // In production, you might use a separate model for confidence scoring
    const confidence = calculateConfidence(reply, response.choices[0]?.finish_reason);

    // Determine if human escalation is needed
    const requiresHuman = 
      confidence < 0.5 ||
      reply.toLowerCase().includes('escalate') ||
      reply.toLowerCase().includes('human') ||
      reply.toLowerCase().includes('operator');

    return {
      confidence,
      reply,
      requiresHuman,
      reasoning: `Generated with ${AI_MODEL}, finish_reason: ${response.choices[0]?.finish_reason}`,
    };
  } catch (error) {
    console.error('AI response generation error:', error);
    return {
      confidence: 0,
      reply: 'I apologize, but I encountered an error. Please wait for a human operator.',
      requiresHuman: true,
    };
  }
}

/**
 * Generate reply suggestions for operators
 * 
 * @param conversationHistory - Recent conversation messages
 * @param count - Number of suggestions to generate
 */
export async function generateSuggestions(
  conversationHistory: Array<{ senderType: string; content: string }>,
  count: number = 3
): Promise<string[]> {
  if (!openai) {
    return [];
  }

  try {
    const messages = conversationHistory.map((msg) => ({
      role: msg.senderType === 'visitor' ? 'user' : 'assistant',
      content: msg.content,
    }));

    const response = await openai.chat.completions.create({
      model: AI_MODEL,
      messages: [
        {
          role: 'system',
          content: `Generate ${count} short, helpful reply suggestions for a customer support agent. 
Each suggestion should be a complete sentence, professional, and under 50 words.
Return only the suggestions, one per line, without numbering.`,
        },
        ...messages,
      ],
      max_tokens: 200,
      temperature: 0.8,
    });

    const suggestions = response.choices[0]?.message?.content
      ?.split('\n')
      .filter((line) => line.trim().length > 0)
      .slice(0, count) || [];

    return suggestions;
  } catch (error) {
    console.error('AI suggestion generation error:', error);
    return [];
  }
}

/**
 * Calculate confidence score for an AI response
 * This is a simple heuristic - in production, use a dedicated confidence model
 */
function calculateConfidence(
  reply: string,
  finishReason?: string
): number {
  if (!reply || reply.length < 10) {
    return 0.3;
  }

  if (finishReason === 'length') {
    return 0.6; // Response was truncated
  }

  if (finishReason === 'stop') {
    return 0.8; // Complete response
  }

  // Base confidence on reply length and completeness
  const lengthScore = Math.min(reply.length / 100, 1);
  const hasQuestionMark = reply.includes('?');
  const hasPeriod = reply.includes('.');

  return Math.min(0.7 + lengthScore * 0.2 + (hasPeriod ? 0.05 : 0) - (hasQuestionMark ? 0.1 : 0), 1);
}





