import { HttpException, HttpStatus, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { GoogleGenAI } from '@google/genai';
import { AiProvider } from './ai-provider.interface';

@Injectable()
export class GeminiProvider implements AiProvider {
  private readonly logger = new Logger(GeminiProvider.name);
  private client: GoogleGenAI | null;
  private readonly model: string;
  private readonly fallbackModels: string[];
  /** Modèles retirés (404) ignorés définitivement jusqu'au redémarrage */
  private readonly permanentlyUnavailable = new Set<string>();
  /** Modèles en surcharge temporaire (503/429) mis en pause quelques secondes */
  private readonly cooldownUntil = new Map<string, number>();

  constructor() {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    this.client = apiKey ? new GoogleGenAI({ apiKey }) : null;
    this.model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
    const envFallbacks = (process.env.GEMINI_FALLBACK_MODELS || '')
      .split(',')
      .map((m) => m.trim())
      .filter(Boolean);
    // Chaîne vérifiée de modèles Gemini réellement actifs et rapides
    const defaults = [
      'gemini-flash-lite-latest',
      'gemini-3.1-flash-lite',
      'gemini-3.5-flash',
      'gemini-2.5-flash',
      'gemini-3-flash-preview',
      'gemini-3.8-flash',
      'gemini-flash-latest',
    ];
    this.fallbackModels = Array.from(new Set([this.model, ...envFallbacks, ...defaults]));
  }

  private ensureClient(): GoogleGenAI {
    if (!this.client) {
      const apiKey = process.env.GEMINI_API_KEY?.trim();
      if (apiKey) {
        this.client = new GoogleGenAI({ apiKey });
      }
    }
    if (!this.client) {
      throw new ServiceUnavailableException(
        "GEMINI_API_KEY n'est pas configurée sur le serveur — fonctionnalité IA indisponible",
      );
    }
    return this.client;
  }

  private getThinkingConfigFor(modelName: string): Record<string, unknown> {
    // Sur gemini-2.5-flash, le mode thinking est activé par défaut et peut rallonger
    // les appels structurés à 30-45s (dépassant le timeout serverless).
    return /^gemini-2\.5-flash$/i.test(modelName) ? { thinkingConfig: { thinkingBudget: 0 } } : {};
  }

  private getErrorStatus(error: unknown): number | undefined {
    return (
      (error as { status?: number; statusCode?: number })?.status ??
      (error as { statusCode?: number })?.statusCode
    );
  }

  private isRetryableOrFallbackError(error: unknown): boolean {
    const status = this.getErrorStatus(error);
    const message = error instanceof Error ? error.message : String(error);
    if (status === 401 || status === 403 || /api.?key|permission|unauthorized/i.test(message)) {
      return false;
    }
    return (
      status === 503 ||
      status === 500 ||
      status === 502 ||
      status === 504 ||
      status === 429 ||
      status === 404 ||
      /high demand|unavailable|overloaded|rate.?limit|resource_exhausted|not found|no longer available|try again/i.test(
        message,
      )
    );
  }

  private async delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Construit l'ordre optimal des modèles : d'abord les modèles disponibles hors cooldown,
   * puis en dernier recours ceux en cooldown (sans jamais retenter un modèle 404).
   */
  private getOrderedCandidates(): string[] {
    const now = Date.now();
    const active: string[] = [];
    const cooling: string[] = [];

    for (const m of this.fallbackModels) {
      if (this.permanentlyUnavailable.has(m)) continue;
      const until = this.cooldownUntil.get(m) || 0;
      if (until > now) {
        cooling.push(m);
      } else {
        active.push(m);
      }
    }
    return [...active, ...cooling];
  }

  /**
   * Exécute un appel Gemini avec bascule automatique sur les modèles actifs de secours
   * et mise en pause intelligente (45s) des modèles momentanément surchargés.
   */
  private async callWithFallback<T>(fn: (modelName: string) => Promise<T>): Promise<T> {
    let lastError: unknown;
    const candidates = this.getOrderedCandidates();

    for (let idx = 0; idx < candidates.length; idx++) {
      const candidate = candidates[idx];
      try {
        const result = await fn(candidate);
        // Modèle sain : on efface tout éventuel cooldown
        this.cooldownUntil.delete(candidate);
        return result;
      } catch (error) {
        lastError = error;
        const status = this.getErrorStatus(error);
        const msg = error instanceof Error ? error.message : String(error);

        if (status === 404 || /not found|no longer available/i.test(msg)) {
          this.permanentlyUnavailable.add(candidate);
        } else if (status === 503 || status === 429 || /high demand|unavailable|overloaded|rate.?limit/i.test(msg)) {
          this.cooldownUntil.set(candidate, Date.now() + 45_000);
        }

        const canFallback = this.isRetryableOrFallbackError(error);
        if (!canFallback || idx === candidates.length - 1) {
          break;
        }
        this.logger.warn(
          `Modèle ${candidate} indisponible (status=${status ?? 'unknown'}), bascule automatique vers ${candidates[idx + 1]}...`,
        );
        await this.delay(250);
      }
    }
    this.handleGeminiError(lastError);
  }

  private parseJsonResponse<T>(rawText?: string): T {
    const cleaned = (rawText ?? '')
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    if (!cleaned) {
      throw new ServiceUnavailableException("L'IA a renvoyé une réponse vide. Veuillez réessayer.");
    }

    try {
      return JSON.parse(cleaned) as T;
    } catch {
      const firstBrace = cleaned.indexOf('{');
      const lastBrace = cleaned.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace > firstBrace) {
        try {
          return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
        } catch {
          // continue to error below
        }
      }
      this.logger.error(`Réponse JSON Gemini invalide: ${cleaned.slice(0, 300)}`);
      throw new ServiceUnavailableException("La réponse de l'IA n'est pas un JSON valide. Veuillez réessayer.");
    }
  }

  private handleGeminiError(error: unknown): never {
    if (error instanceof HttpException) {
      throw error;
    }
    const status = this.getErrorStatus(error);
    const message = error instanceof Error ? error.message : String(error);
    this.logger.error(`Erreur appel Gemini (${this.model}, status=${status ?? 'unknown'}): ${message}`);

    if (status === 429 || /quota|rate.?limit|resource_exhausted/i.test(message)) {
      throw new HttpException(
        "Quota de l'IA Gemini temporairement atteint. Veuillez patienter quelques instants puis réessayer.",
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    if (status === 401 || status === 403 || /api.?key|permission|unauthorized/i.test(message)) {
      throw new ServiceUnavailableException(
        "Clé API Gemini invalide ou expirée sur le serveur. Vérifiez GEMINI_API_KEY.",
      );
    }
    throw new ServiceUnavailableException(
      "Le service IA Gemini est temporairement surchargé. Veuillez réessayer dans quelques secondes.",
    );
  }

  async generateText(prompt: string, systemInstruction?: string): Promise<string> {
    const client = this.ensureClient();
    return this.callWithFallback(async (modelName) => {
      const response = await client.models.generateContent({
        model: modelName,
        contents: prompt,
        config: {
          ...this.getThinkingConfigFor(modelName),
          ...(systemInstruction ? { systemInstruction } : {}),
        } as any,
      });
      return response.text ?? '';
    });
  }

  async generateTextFromFile(
    prompt: string,
    fileBase64: string,
    mimeType: string,
    systemInstruction?: string,
  ): Promise<string> {
    const client = this.ensureClient();
    return this.callWithFallback(async (modelName) => {
      const response = await client.models.generateContent({
        model: modelName,
        contents: [{ role: 'user', parts: [{ text: prompt }, { inlineData: { data: fileBase64, mimeType } }] }],
        config: {
          ...this.getThinkingConfigFor(modelName),
          ...(systemInstruction ? { systemInstruction } : {}),
        } as any,
      });
      return response.text ?? '';
    });
  }

  async generateJson<T>(prompt: string, schema: Record<string, unknown>, systemInstruction?: string): Promise<T> {
    const client = this.ensureClient();
    return this.callWithFallback(async (modelName) => {
      const response = await client.models.generateContent({
        model: modelName,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: schema as any,
          ...this.getThinkingConfigFor(modelName),
          ...(systemInstruction ? { systemInstruction } : {}),
        } as any,
      });
      return this.parseJsonResponse<T>(response.text);
    });
  }

  async generateJsonFromFile<T>(
    prompt: string,
    fileBase64: string,
    mimeType: string,
    schema: Record<string, unknown>,
    systemInstruction?: string,
  ): Promise<T> {
    const client = this.ensureClient();
    return this.callWithFallback(async (modelName) => {
      const response = await client.models.generateContent({
        model: modelName,
        contents: [{ role: 'user', parts: [{ text: prompt }, { inlineData: { data: fileBase64, mimeType } }] }],
        config: {
          responseMimeType: 'application/json',
          responseSchema: schema as any,
          ...this.getThinkingConfigFor(modelName),
          ...(systemInstruction ? { systemInstruction } : {}),
        } as any,
      });
      return this.parseJsonResponse<T>(response.text);
    });
  }
}
