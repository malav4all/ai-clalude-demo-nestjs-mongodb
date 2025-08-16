// src/chat/chat.service.ts
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import Anthropic from '@anthropic-ai/sdk';
import { v4 as uuidv4 } from 'uuid';
import {
  ChatSession,
  Message,
  TokenUsage,
  ChatMetadata,
} from './schemas/chat.schema';
import {
  CreateChatDto,
  CreateSessionDto,
  GetChatHistoryDto,
  UpdateSessionDto,
  ChatResponse,
  ChatSessionResponse,
} from './dto/chat.dto';

type ClaudeModel =
  | 'claude-opus-4-1-20250805'
  | 'claude-opus-4-20250514'
  | 'claude-sonnet-4-20250514';

@Injectable()
export class ChatService {
  private readonly anthropic: Anthropic;
  private readonly defaultModel: ClaudeModel = 'claude-opus-4-1-20250805';

  // Pricing per million tokens (input/output)
  private readonly modelPricing = {
    'claude-opus-4-1-20250805': { input: 15, output: 75 },
    'claude-opus-4-20250514': { input: 15, output: 75 },
    'claude-sonnet-4-20250514': { input: 3, output: 15 },
  };

  constructor(
    @InjectModel(ChatSession.name) private chatSessionModel: Model<ChatSession>,
  ) {
    this.anthropic = new Anthropic({
      apiKey: process.env.CLAUDE_API_KEY,
    });
  }

  async createSession(
    createSessionDto: CreateSessionDto,
  ): Promise<ChatSessionResponse> {
    const sessionId = uuidv4();

    const initialMetadata: ChatMetadata = {
      totalMessages: 0,
      totalTokens: 0,
      totalCost: 0,
      averageResponseTime: 0,
    };

    const session = new this.chatSessionModel({
      sessionId,
      title: createSessionDto.title || 'New Chat',
      userId: createSessionDto.userId,
      messages: [],
      isActive: true,
      lastActivity: new Date(),
      metadata: initialMetadata,
    });

    const savedSession = await session.save();
    return this.formatSessionResponse(savedSession);
  }

  async chat(createChatDto: CreateChatDto): Promise<ChatResponse> {
    const startTime = Date.now();
    let session: any;

    // Get or create session
    if (createChatDto.sessionId) {
      session = await this.chatSessionModel.findOne({
        sessionId: createChatDto.sessionId,
      });
      if (!session) {
        throw new NotFoundException('Chat session not found');
      }
    } else {
      // Create new session
      const newSession = await this.createSession({
        title: this.generateTitle(createChatDto.message),
        userId: createChatDto.userId,
      });
      session = await this.chatSessionModel.findOne({
        sessionId: newSession.sessionId,
      });
    }

    // Add user message to session
    const userMessage: Message = {
      content: createChatDto.message,
      role: 'user',
      timestamp: new Date(),
    };

    session.messages.push(userMessage);

    // Prepare conversation history for Claude
    const conversationHistory = session.messages.map((msg) => ({
      role: msg.role,
      content: msg.content,
    }));

    try {
      // Call Claude API
      const model = createChatDto.model || this.defaultModel;
      const response: any = await this.anthropic.messages.create({
        model,
        max_tokens: 1000,
        messages: conversationHistory,
      });

      const aiReply = response.content[0].text;
      const responseTime = Date.now() - startTime;

      // Calculate token usage and cost
      const inputTokens = response.usage.input_tokens;
      const outputTokens = response.usage.output_tokens;
      const cost = this.calculateCost(model, inputTokens, outputTokens);

      // Add AI response to session
      const tokenUsage: TokenUsage = {
        input: inputTokens,
        output: outputTokens,
        cost,
      };

      const aiMessage: Message = {
        content: aiReply,
        role: 'assistant',
        timestamp: new Date(),
        model,
        tokenUsage,
      };

      session.messages.push(aiMessage);

      // Update session metadata
      session.lastActivity = new Date();
      session.metadata = this.updateMetadata(session.metadata, {
        inputTokens,
        outputTokens,
        cost,
        responseTime,
      });

      // Save session
      await session.save();

      return {
        reply: aiReply,
        sessionId: session.sessionId,
        messageId: aiMessage.timestamp.getTime().toString(),
        timestamp: aiMessage.timestamp,
        model,
        tokenUsage: {
          input: inputTokens,
          output: outputTokens,
          cost,
        },
      };
    } catch (error) {
      console.error('AI Service Error:', error);
      throw new Error('Failed to process AI request');
    }
  }

  async getChatHistory(
    getChatHistoryDto: GetChatHistoryDto,
  ): Promise<ChatSessionResponse[]> {
    const { sessionId, userId, page = 1, limit = 50 } = getChatHistoryDto;

    const query: any = { isActive: true };

    if (sessionId) {
      query.sessionId = sessionId;
    }
    if (userId) {
      query.userId = userId;
    }

    const sessions = await this.chatSessionModel
      .find(query)
      .sort({ lastActivity: -1 })
      .limit(limit)
      .skip((page - 1) * limit)
      .exec();

    return sessions.map((session) => this.formatSessionResponse(session));
  }

  async getSession(sessionId: string): Promise<ChatSessionResponse> {
    const session = await this.chatSessionModel.findOne({ sessionId });
    if (!session) {
      throw new NotFoundException('Chat session not found');
    }
    return this.formatSessionResponse(session);
  }

  async updateSession(
    updateSessionDto: UpdateSessionDto,
  ): Promise<ChatSessionResponse> {
    const session = await this.chatSessionModel.findOneAndUpdate(
      { sessionId: updateSessionDto.sessionId },
      {
        title: updateSessionDto.title,
        lastActivity: new Date(),
      },
      { new: true },
    );

    if (!session) {
      throw new NotFoundException('Chat session not found');
    }

    return this.formatSessionResponse(session);
  }

  async deleteSession(sessionId: string): Promise<void> {
    const result = await this.chatSessionModel.findOneAndUpdate(
      { sessionId },
      { isActive: false },
      { new: true },
    );

    if (!result) {
      throw new NotFoundException('Chat session not found');
    }
  }

  async getUserSessions(userId: string): Promise<ChatSessionResponse[]> {
    const sessions = await this.chatSessionModel
      .find({ userId, isActive: true })
      .sort({ lastActivity: -1 })
      .exec();

    return sessions.map((session) => this.formatSessionResponse(session));
  }

  private formatSessionResponse(session: ChatSession): ChatSessionResponse {
    return {
      sessionId: session.sessionId,
      title: session.title,
      messages: session.messages.map((msg) => ({
        id: msg.timestamp.getTime().toString(),
        content: msg.content,
        role: msg.role,
        timestamp: msg.timestamp,
        model: msg.model,
        tokenUsage: msg.tokenUsage,
      })),
      isActive: session.isActive,
      lastActivity: session.lastActivity,
      metadata: session.metadata,
    };
  }

  private calculateCost(
    model: any,
    inputTokens: number,
    outputTokens: number,
  ): number {
    const pricing = this.modelPricing[model];
    const inputCost = (inputTokens / 1000000) * pricing.input;
    const outputCost = (outputTokens / 1000000) * pricing.output;
    return Number((inputCost + outputCost).toFixed(6));
  }

  private updateMetadata(
    currentMetadata: ChatMetadata | undefined,
    usage: any,
  ): ChatMetadata {
    const current = currentMetadata || {
      totalMessages: 0,
      totalTokens: 0,
      totalCost: 0,
      averageResponseTime: 0,
    };

    const totalMessages = current.totalMessages + 2; // user + assistant
    const totalTokens =
      current.totalTokens + usage.inputTokens + usage.outputTokens;
    const totalCost = current.totalCost + usage.cost;
    const averageResponseTime =
      (current.averageResponseTime + usage.responseTime) / 2;

    return {
      totalMessages,
      totalTokens,
      totalCost: Number(totalCost.toFixed(6)),
      averageResponseTime: Math.round(averageResponseTime),
    };
  }

  private generateTitle(message: string): string {
    const words = message.split(' ').slice(0, 4).join(' ');
    return words.length > 30 ? words.substring(0, 30) + '...' : words;
  }
}
