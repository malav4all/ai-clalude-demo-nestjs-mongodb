// src/chat/chat.controller.ts
import {
  Controller,
  Post,
  Get,
  Put,
  Delete,
  Body,
  Param,
  Query,
  HttpException,
  HttpStatus,
} from '@nestjs/common';

import {
  CreateChatDto,
  CreateSessionDto,
  GetChatHistoryDto,
  UpdateSessionDto,
  ChatResponse,
  ChatSessionResponse,
} from './dto/chat.dto';
import { ChatService } from './ai.service';

@Controller('chat')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post('message')
  async sendMessage(
    @Body() createChatDto: CreateChatDto,
  ): Promise<ChatResponse> {
    try {
      return await this.chatService.chat(createChatDto);
    } catch (error) {
      throw new HttpException(
        'Failed to process chat message',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Post('session')
  async createSession(
    @Body() createSessionDto: CreateSessionDto,
  ): Promise<ChatSessionResponse> {
    try {
      return await this.chatService.createSession(createSessionDto);
    } catch (error) {
      throw new HttpException(
        'Failed to create chat session',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get('sessions')
  async getChatHistory(
    @Query() getChatHistoryDto: GetChatHistoryDto,
  ): Promise<ChatSessionResponse[]> {
    try {
      return await this.chatService.getChatHistory(getChatHistoryDto);
    } catch (error) {
      throw new HttpException(
        'Failed to retrieve chat history',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get('session/:sessionId')
  async getSession(
    @Param('sessionId') sessionId: string,
  ): Promise<ChatSessionResponse> {
    try {
      return await this.chatService.getSession(sessionId);
    } catch (error) {
      throw new HttpException('Session not found', HttpStatus.NOT_FOUND);
    }
  }

  @Put('session')
  async updateSession(
    @Body() updateSessionDto: UpdateSessionDto,
  ): Promise<ChatSessionResponse> {
    try {
      return await this.chatService.updateSession(updateSessionDto);
    } catch (error) {
      throw new HttpException(
        'Failed to update session',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Delete('session/:sessionId')
  async deleteSession(
    @Param('sessionId') sessionId: string,
  ): Promise<{ message: string }> {
    try {
      await this.chatService.deleteSession(sessionId);
      return { message: 'Session deleted successfully' };
    } catch (error) {
      throw new HttpException(
        'Failed to delete session',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get('user/:userId/sessions')
  async getUserSessions(
    @Param('userId') userId: string,
  ): Promise<ChatSessionResponse[]> {
    try {
      return await this.chatService.getUserSessions(userId);
    } catch (error) {
      throw new HttpException(
        'Failed to retrieve user sessions',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  // Legacy endpoint for backward compatibility
  @Post()
  async legacyChat(
    @Body() body: { message: string },
  ): Promise<{ reply: string; timestamp: Date }> {
    try {
      const result = await this.chatService.chat({ message: body.message });
      return {
        reply: result.reply,
        timestamp: result.timestamp,
      };
    } catch (error) {
      throw new HttpException(
        'Failed to process chat request',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
