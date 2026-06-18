/**
 * Retell AI adapter — voice agent provisioning + telephony (PRD §4.5).
 * Live calls the Retell REST API; mock returns deterministic ids so the call
 * lifecycle (webhooks → DB → notifications) is fully exercisable offline.
 *
 * Webhook verification (CR-10): HMAC-SHA256 of the raw request body keyed by
 * RETELL_WEBHOOK_SECRET, constant-time compared against `X-Retell-Signature`.
 */

import { env } from '../config/env.js';
import { hmacSha256Hex, safeEqual } from '../lib/crypto.js';
import { logger } from '../lib/logger.js';
import type { AgentConfigInput, TelephonyPort } from './types.js';

const BASE = 'https://api.retellai.com';

class RetellLive implements TelephonyPort {
  readonly mode = 'live' as const;

  private async post<T>(path: string, body: unknown): Promise<T> {
    const res = await fetch(`${BASE}${path}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RETELL_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`Retell ${path} ${res.status}: ${await res.text()}`);
    return (await res.json()) as T;
  }

  async configureAgent(input: AgentConfigInput): Promise<{ agentId: string }> {
    const payload = {
      agent_name: `${input.businessName} – Empfang`,
      voice_id: input.voiceId,
      language: 'de-DE',
      response_engine: {
        type: 'retell-llm',
        general_prompt: input.prompt,
      },
      webhook_url: `${env.PUBLIC_API_URL}/api/v1/webhooks/retell`,
      max_call_duration_ms: 8 * 60 * 1000,
      ...(input.warmTransferEnabled && input.warmTransferNumber
        ? { transfer_destination: input.warmTransferNumber }
        : {}),
    };
    const res = await this.post<{ agent_id: string }>('/create-agent', payload);
    return { agentId: res.agent_id };
  }

  async provisionNumber(input: { tenantId: string; areaCode?: string }): Promise<{ phoneNumber: string }> {
    const res = await this.post<{ phone_number: string }>('/create-phone-number', {
      area_code: input.areaCode ? Number(input.areaCode) : undefined,
      country_code: 'DE',
    });
    return { phoneNumber: res.phone_number };
  }

  verifyWebhook(rawBody: Buffer, signature: string | undefined): boolean {
    if (!env.RETELL_WEBHOOK_SECRET || !signature) return false;
    const expected = hmacSha256Hex(env.RETELL_WEBHOOK_SECRET, rawBody);
    return safeEqual(signature, expected);
  }

  async placeTestCall(input: { agentId: string; toNumber: string }): Promise<{ callId: string }> {
    const res = await this.post<{ call_id: string }>('/v2/create-phone-call', {
      from_number: env.TWILIO_FROM_NUMBER,
      to_number: input.toNumber,
      override_agent_id: input.agentId,
    });
    return { callId: res.call_id };
  }
}

class RetellMock implements TelephonyPort {
  readonly mode = 'mock' as const;

  async configureAgent(input: AgentConfigInput): Promise<{ agentId: string }> {
    const agentId = `agent_mock_${input.tenantId.slice(0, 8)}`;
    logger.info({ agentId, voice: input.voiceId }, '[mock retell] configured agent');
    return { agentId };
  }

  async provisionNumber(input: { tenantId: string; areaCode?: string }): Promise<{ phoneNumber: string }> {
    // Deterministic, valid-looking German number based on the tenant id.
    const digits = BigInt('0x' + input.tenantId.replace(/[^0-9a-f]/g, '').slice(0, 8)) % 9000000n;
    const area = input.areaCode ?? '040';
    const phoneNumber = `+49${area.replace(/^0/, '')}${(1000000n + digits).toString()}`;
    logger.info({ phoneNumber }, '[mock retell] provisioned number');
    return { phoneNumber };
  }

  verifyWebhook(rawBody: Buffer, signature: string | undefined): boolean {
    // In mock mode there is no secret; if one is configured, still enforce it.
    if (env.RETELL_WEBHOOK_SECRET) {
      if (!signature) return false;
      return safeEqual(signature, hmacSha256Hex(env.RETELL_WEBHOOK_SECRET, rawBody));
    }
    return true;
  }

  async placeTestCall(input: { agentId: string; toNumber: string }): Promise<{ callId: string }> {
    logger.info({ to: input.toNumber }, '[mock retell] would place test call');
    return { callId: `call_mock_${Date.now()}` };
  }
}

export function buildTelephony(): TelephonyPort {
  return env.RETELL_API_KEY ? new RetellLive() : new RetellMock();
}
