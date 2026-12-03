import {
  Body,
  Controller,
  Logger,
  type MessageEvent,
  Post,
  Query,
  Sse,
} from '@nestjs/common';
import { catchError, concat, from, map, Observable, of } from 'rxjs';
import { AskQuestionUseCase } from '../../application/use-cases/ask-question.use-case.js';
import {
  type IngestDocumentResult,
  IngestDocumentUseCase,
} from '../../application/use-cases/ingest-document.use-case.js';
import {
  type IngestDocumentBody,
  ingestDocumentSchema,
  questionSchema,
} from './chat.schemas.js';

/**
 * HTTP adapter for the RAG use cases. The SSE stream sends:
 * - `token` events, `{ text }`, one per answer fragment
 * - one `done` event at the end, so the client can close (EventSource reconnects otherwise)
 * - a `failed` event, `{ message }`, instead of `done` if answering fails
 */
@Controller('chat')
export class ChatController {
  private readonly logger = new Logger(ChatController.name);

  constructor(
    private readonly ingestDocument: IngestDocumentUseCase,
    private readonly askQuestion: AskQuestionUseCase,
  ) {}

  @Post('ingest')
  ingest(
    @Body({ schema: ingestDocumentSchema }) body: IngestDocumentBody,
  ): Promise<IngestDocumentResult> {
    return this.ingestDocument.execute(body);
  }

  @Sse('stream')
  stream(
    @Query('q', { schema: questionSchema }) question: string,
  ): Observable<MessageEvent> {
    const tokens = from(this.askQuestion.execute(question)).pipe(
      map((text): MessageEvent => ({ type: 'token', data: { text } })),
    );
    return concat(tokens, of<MessageEvent>({ type: 'done', data: {} })).pipe(
      catchError((error: unknown) => {
        // Headers are already sent, so an HTTP error status is no longer possible: report it in-band.
        this.logger.error(
          'Answer stream failed',
          error instanceof Error ? error.stack : error,
        );
        return of<MessageEvent>({
          type: 'failed',
          data: { message: 'Something went wrong while answering.' },
        });
      }),
    );
  }
}
