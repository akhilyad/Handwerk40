/**
 * ElevenLabs voice mapping. We don't synthesize directly — Retell uses the
 * voice id as its TTS provider config (PRD §4.5). This adapter resolves a
 * tenant's chosen persona to a configured ElevenLabs voice id.
 */

import { env } from '../config/env.js';
import type { VoicePersona } from '@handwerk40/shared';
import type { VoicePort } from './types.js';

const FALLBACK: Record<VoicePersona, string> = {
  DE_MALE_FRIENDLY: 'mock-voice-de-male',
  DE_FEMALE_FRIENDLY: 'mock-voice-de-female',
  DE_BAVARIAN_MALE: 'mock-voice-de-bavarian',
  DE_FEMALE_NEUTRAL: 'mock-voice-de-neutral',
};

class ElevenLabsVoice implements VoicePort {
  readonly mode: 'live' | 'mock';
  constructor(live: boolean) {
    this.mode = live ? 'live' : 'mock';
  }
  resolveVoiceId(persona: VoicePersona): string {
    const configured: Record<VoicePersona, string | undefined> = {
      DE_MALE_FRIENDLY: env.ELEVENLABS_VOICE_MALE_DE,
      DE_FEMALE_FRIENDLY: env.ELEVENLABS_VOICE_FEMALE_DE,
      DE_BAVARIAN_MALE: env.ELEVENLABS_VOICE_BAVARIAN,
      DE_FEMALE_NEUTRAL: env.ELEVENLABS_VOICE_FEMALE_NEUTRAL,
    };
    return configured[persona] ?? FALLBACK[persona];
  }
}

export function buildVoice(): VoicePort {
  return new ElevenLabsVoice(Boolean(env.ELEVENLABS_API_KEY));
}
