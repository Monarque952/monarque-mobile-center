import { Injectable } from '@nestjs/common';

interface RequestMetric {
  count: number;
  errors: number;
  totalDurationMs: number;
}

@Injectable()
export class RequestMetricsService {
  private readonly metrics = new Map<string, RequestMetric>();

  observe(method: string, route: string, statusCode: number, durationMs: number): void {
    const key = `${method.toUpperCase()} ${route}`;
    const current = this.metrics.get(key) ?? { count: 0, errors: 0, totalDurationMs: 0 };
    current.count += 1;
    current.errors += statusCode >= 500 ? 1 : 0;
    current.totalDurationMs += durationMs;
    this.metrics.set(key, current);
  }

  toPrometheus(): string {
    const lines = [
      '# HELP mmc_http_requests_total Total HTTP requests observed by route.',
      '# TYPE mmc_http_requests_total counter',
      '# HELP mmc_http_request_errors_total Total HTTP 5xx responses by route.',
      '# TYPE mmc_http_request_errors_total counter',
      '# HELP mmc_http_request_duration_ms_total Total request duration in milliseconds by route.',
      '# TYPE mmc_http_request_duration_ms_total counter',
    ];
    for (const [key, metric] of this.metrics) {
      const [method = 'UNKNOWN', ...routeParts] = key.split(' ');
      const route = routeParts.join(' ');
      const escapeLabel = (value: string) => value.replaceAll('\\', '\\\\').replaceAll('"', '\\"').replaceAll('\n', '\\n');
      const labels = `method="${escapeLabel(method)}",route="${escapeLabel(route)}"`;
      lines.push(`mmc_http_requests_total{${labels}} ${metric.count}`);
      lines.push(`mmc_http_request_errors_total{${labels}} ${metric.errors}`);
      lines.push(`mmc_http_request_duration_ms_total{${labels}} ${metric.totalDurationMs}`);
    }
    return `${lines.join('\n')}\n`;
  }
}
