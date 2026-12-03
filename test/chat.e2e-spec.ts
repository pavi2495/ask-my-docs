import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { LLM_PORT } from '../src/modules/rag/application/ports/llm.port.js';
import { NO_ANSWER_MESSAGE } from '../src/modules/rag/application/use-cases/ask-question.use-case.js';
import {
  MOCK_LLM_ANSWER,
  MockLlmAdapter,
} from '../src/modules/rag/infrastructure/adapters/mock-llm.adapter.js';

interface SseEvent {
  event: string;
  data: unknown;
}

/** Parses an SSE body ("event: x\ndata: {...}\n\n" blocks) into events. */
function parseSse(body: string): SseEvent[] {
  return body
    .split('\n\n')
    .filter((block) => block.trim())
    .map((block) => {
      const fields = Object.fromEntries(
        block
          .split('\n')
          .map((line) => [
            line.slice(0, line.indexOf(':')),
            line.slice(line.indexOf(':') + 1).trim(),
          ]),
      );
      return {
        event: fields.event ?? 'message',
        data: JSON.parse(fields.data),
      };
    });
}

const answerText = (events: SseEvent[]) =>
  events
    .filter((e) => e.event === 'token')
    .map((e) => (e.data as { text: string }).text)
    .join('');

describe('Chat (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      // Pin the mock, whatever LLM_PROVIDER says, so tests never call a real model.
      .overrideProvider(LLM_PORT)
      .useValue(new MockLlmAdapter())
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('ingests a document, then streams an answer as token events ending with done', async () => {
    await request(app.getHttpServer())
      .post('/chat/ingest')
      .send({
        documentId: 'handbook',
        text: 'Refunds take 30 days.\n\nShipping takes a week.',
      })
      .expect(201)
      .expect({ documentId: 'handbook', chunkCount: 2 });

    const res = await request(app.getHttpServer())
      .get('/chat/stream')
      .query({ q: 'How long do refunds take?' })
      .expect(200)
      .expect('Content-Type', /text\/event-stream/);

    const events = parseSse(res.text);
    expect(events.filter((e) => e.event === 'token').length).toBeGreaterThan(1);
    expect(answerText(events)).toBe(MOCK_LLM_ANSWER);
    expect(events.at(-1)).toEqual({ event: 'done', data: {} });
  });

  it('streams the no-answer message when nothing has been ingested', async () => {
    const res = await request(app.getHttpServer())
      .get('/chat/stream')
      .query({ q: 'Anything?' })
      .expect(200);

    expect(answerText(parseSse(res.text))).toBe(NO_ANSWER_MESSAGE);
  });

  it('sends a failed event instead of done when answering throws', async () => {
    const llm = app.get<MockLlmAdapter>(LLM_PORT);
    vi.spyOn(llm, 'stream').mockImplementation(async function* () {
      yield 'Partial';
      throw new Error('upstream exploded');
    });
    await request(app.getHttpServer())
      .post('/chat/ingest')
      .send({ text: 'Refunds take 30 days.' })
      .expect(201);

    const res = await request(app.getHttpServer())
      .get('/chat/stream')
      .query({ q: 'refunds' })
      .expect(200);

    const events = parseSse(res.text);
    expect(events.at(-1)).toEqual({
      event: 'failed',
      data: { message: 'Something went wrong while answering.' },
    });
    expect(res.text).not.toContain('upstream exploded');
  });

  it('answers 400 for a missing or blank question', async () => {
    await request(app.getHttpServer()).get('/chat/stream').expect(400);
    await request(app.getHttpServer())
      .get('/chat/stream')
      .query({ q: '   ' })
      .expect(400);
  });

  it('answers 400 for an ingest body without text', async () => {
    await request(app.getHttpServer())
      .post('/chat/ingest')
      .send({ text: '' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/chat/ingest')
      .send({ documentId: 'x' })
      .expect(400);
  });
});
