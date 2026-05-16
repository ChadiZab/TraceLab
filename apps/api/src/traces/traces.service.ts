import { Injectable, NotFoundException } from '@nestjs/common';
import { filter, map, Observable, Subject } from 'rxjs';

import { PrismaService } from '../prisma/prisma.service';

type DemoTraceInput = {
  method: string;
  route: string;
  statusCode: number;
  durationMs: number;
  errorMessage?: string;
  spans: Array<{ name: string; startMs: number; durationMs: number; status?: string }>;
  logs: Array<{ level: string; message: string; offsetMs: number }>;
};

@Injectable()
export class TracesService {
  private readonly traceEvents = new Subject<{ trace: object; userId: string }>();

  constructor(private readonly prisma: PrismaService) {}

  stream(userId: string): Observable<object> {
    return this.traceEvents.asObservable().pipe(
      filter((event) => event.userId === userId),
      map((event) => event.trace),
    );
  }

  async list(userId: string) {
    return this.prisma.trace.findMany({
      where: { userId },
      orderBy: { timestamp: 'desc' },
      take: 50,
      include: {
        spans: { orderBy: { startMs: 'asc' } },
        logs: { orderBy: { offsetMs: 'asc' } },
      },
    });
  }

  async stats(userId: string) {
    const traces = await this.prisma.trace.findMany({
      where: { userId },
      orderBy: { timestamp: 'desc' },
      take: 100,
      select: { durationMs: true, statusCode: true },
    });

    const totalRequests = traces.length;
    const errorCount = traces.filter((trace) => trace.statusCode >= 500).length;
    const avgLatency = totalRequests
      ? Math.round(traces.reduce((sum, trace) => sum + trace.durationMs, 0) / totalRequests)
      : 0;

    return {
      avgLatency,
      errorRate: totalRequests ? Math.round((errorCount / totalRequests) * 100) : 0,
      totalRequests,
    };
  }

  async get(userId: string, traceId: string) {
    const trace = await this.prisma.trace.findFirst({
      where: { id: traceId, userId },
      include: {
        spans: { orderBy: { startMs: 'asc' } },
        logs: { orderBy: { offsetMs: 'asc' } },
      },
    });

    if (!trace) {
      throw new NotFoundException('Trace not found.');
    }

    return trace;
  }

  async generateSuccessTrace(userId: string) {
    return this.createTrace(userId, {
      method: 'GET',
      route: '/api/demo/orders/:id',
      statusCode: 200,
      durationMs: 142,
      spans: [
        { name: 'request middleware', startMs: 0, durationMs: 8 },
        { name: 'auth guard', startMs: 8, durationMs: 12 },
        { name: 'orders controller', startMs: 20, durationMs: 28 },
        { name: 'postgres query: orders.findUnique', startMs: 48, durationMs: 61 },
        { name: 'external inventory check', startMs: 72, durationMs: 53 },
        { name: 'serialize response', startMs: 125, durationMs: 17 },
      ],
      logs: [
        { level: 'info', message: 'Incoming request GET /api/demo/orders/42', offsetMs: 0 },
        { level: 'debug', message: 'JWT validated for local developer session', offsetMs: 15 },
        { level: 'debug', message: 'Loaded order and inventory metadata', offsetMs: 109 },
        { level: 'info', message: 'Response completed with 200 in 142ms', offsetMs: 142 },
      ],
    });
  }

  async generateErrorTrace(userId: string) {
    return this.createTrace(userId, {
      method: 'POST',
      route: '/api/demo/payments',
      statusCode: 502,
      durationMs: 386,
      errorMessage: 'Payment provider timed out after retry.',
      spans: [
        { name: 'request middleware', startMs: 0, durationMs: 7 },
        { name: 'validation pipe', startMs: 7, durationMs: 18 },
        { name: 'payments controller', startMs: 25, durationMs: 34 },
        { name: 'postgres query: customers.findUnique', startMs: 59, durationMs: 42 },
        { name: 'external payment provider', startMs: 104, durationMs: 241, status: 'error' },
        { name: 'error filter', startMs: 345, durationMs: 41, status: 'error' },
      ],
      logs: [
        { level: 'info', message: 'Incoming request POST /api/demo/payments', offsetMs: 0 },
        { level: 'debug', message: 'Validated payment payload', offsetMs: 20 },
        { level: 'warn', message: 'Payment provider latency exceeded 200ms', offsetMs: 276 },
        { level: 'error', message: 'Provider timeout surfaced as 502', offsetMs: 345 },
      ],
    });
  }

  private async createTrace(userId: string, input: DemoTraceInput) {
    const trace = await this.prisma.trace.create({
      data: {
        userId,
        method: input.method,
        route: input.route,
        statusCode: input.statusCode,
        durationMs: input.durationMs,
        errorMessage: input.errorMessage,
        spans: {
          create: input.spans.map((span) => ({
            name: span.name,
            startMs: span.startMs,
            durationMs: span.durationMs,
            status: span.status ?? 'ok',
          })),
        },
        logs: {
          create: input.logs.map((log) => ({
            level: log.level,
            message: log.message,
            offsetMs: log.offsetMs,
          })),
        },
      },
      include: {
        spans: { orderBy: { startMs: 'asc' } },
        logs: { orderBy: { offsetMs: 'asc' } },
      },
    });

    this.traceEvents.next({ trace, userId });
    return trace;
  }
}
