// src/chat/dto/chat.dto.ts
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsUUID,
  IsEnum,
  IsNumber,
} from 'class-validator';

// Import types from schema
export interface TokenUsageDto {
  input: number;
  output: number;
  cost: number;
}

export interface ChatMetadataDto {
  totalMessages: number;
  totalTokens: number;
  totalCost: number;
  averageResponseTime: number;
}

export class CreateChatDto {
  @IsString()
  @IsNotEmpty()
  message: string;

  @IsOptional()
  @IsString()
  sessionId?: string;

  @IsOptional()
  @IsString()
  userId?: string;

  @IsOptional()
  @IsEnum([
    'claude-opus-4-1-20250805',
    'claude-opus-4-20250514',
    'claude-sonnet-4-20250514',
  ])
  model?: string;
}

export class CreateSessionDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  userId?: string;
}

export class GetChatHistoryDto {
  @IsOptional()
  @IsString()
  sessionId?: string;

  @IsOptional()
  @IsString()
  userId?: string;

  @IsOptional()
  @IsNumber()
  page?: number = 1;

  @IsOptional()
  @IsNumber()
  limit?: number = 50;
}

export class UpdateSessionDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  sessionId: string;
}

// Response DTOs
export interface ChatMessageResponse {
  id: string;
  content: string;
  role: 'user' | 'assistant';
  timestamp: Date;
  model?: string;
  tokenUsage?: TokenUsageDto;
}

export interface ChatSessionResponse {
  sessionId: string;
  title: string;
  messages: ChatMessageResponse[];
  isActive: boolean;
  lastActivity: Date;
  metadata?: ChatMetadataDto;
}

export interface ChatResponse {
  reply: string;
  sessionId: string;
  messageId: string;
  timestamp: Date;
  model: string;
  tokenUsage?: TokenUsageDto;
}
