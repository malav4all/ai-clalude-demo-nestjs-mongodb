// src/chat/schemas/chat.schema.ts
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

// Define TokenUsage as a separate schema
@Schema({ _id: false })
export class TokenUsage {
  @Prop({ required: true })
  input: number;

  @Prop({ required: true })
  output: number;

  @Prop({ required: true })
  cost: number;
}

export const TokenUsageSchema = SchemaFactory.createForClass(TokenUsage);

@Schema({ timestamps: true })
export class Message {
  @Prop({ required: true })
  content: string;

  @Prop({ required: true, enum: ['user', 'assistant'] })
  role: 'user' | 'assistant';

  @Prop({ default: Date.now })
  timestamp: Date;

  @Prop({ required: false })
  model?: string;

  @Prop({ type: TokenUsageSchema, required: false })
  tokenUsage?: TokenUsage;
}

export const MessageSchema = SchemaFactory.createForClass(Message);

// Define ChatMetadata as a separate schema
@Schema({ _id: false })
export class ChatMetadata {
  @Prop({ default: 0 })
  totalMessages: number;

  @Prop({ default: 0 })
  totalTokens: number;

  @Prop({ default: 0 })
  totalCost: number;

  @Prop({ default: 0 })
  averageResponseTime: number;
}

export const ChatMetadataSchema = SchemaFactory.createForClass(ChatMetadata);

@Schema({ timestamps: true })
export class ChatSession extends Document {
  @Prop({ required: true })
  sessionId: string;

  @Prop({ default: 'Untitled Chat' })
  title: string;

  @Prop({ type: [MessageSchema], default: [] })
  messages: Message[];

  @Prop({ required: false })
  userId?: string;

  @Prop({ default: true })
  isActive: boolean;

  @Prop({ default: Date.now })
  lastActivity: Date;

  @Prop({ type: ChatMetadataSchema, required: false })
  metadata?: ChatMetadata;
}

export const ChatSessionSchema = SchemaFactory.createForClass(ChatSession);

// Index for faster queries
ChatSessionSchema.index({ sessionId: 1 });
ChatSessionSchema.index({ userId: 1, lastActivity: -1 });
ChatSessionSchema.index({ isActive: 1, lastActivity: -1 });
