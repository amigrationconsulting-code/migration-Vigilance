import 'dotenv/config';
import { spawn } from 'child_process';
import crypto from 'crypto';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Mp3Encoder } from '@breezystack/lamejs';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { DEFAULT_TRAINING_MODULES } from './src/data/trainingCatalog.ts';
import { extractDeterministicEntities, mergeExtractedEntities } from './src/utils/entityExtractor.ts';
import { validateAnalysisRelevance } from './src/utils/relevanceValidator.ts';
import {
  inspectDomainRdap,
  inspectEmailDomainAndHeaders,
  inspectWebsiteTlsAndContent,
  runGoogleCloudVisionCheck,
  runGoogleFactCheckSearch,
  runGoogleSafeBrowsingCheck,
  runIndependentOpenAiAnalysis,
  runVirusTotalDomainCheck,
} from './src/server/verificationConnectors.ts';
import {
  createLearnerByAdmin,
  createOrUpdateSurvey,
  deleteLearnerByAdmin,
  deleteSurveyById,
  getApprovedCodeAdminByEmail,
  getApprovedCodeAdminById,
  getLearnerById,
  getPendingSurveysForLearner,
  listAdminAccessRequests,
  listAllLearners,
  listAllSurveys,
  listSurveyResponses,
  loginAdminWithCode,
  PortalStoreError,
  reconnectLearnerByName,
  recordLearnerProgress,
  registerOrRecognizeLearner,
  reviewAdminAccessRequest,
  submitAdminAccessRequest,
  submitLearnerSurveyResponse,
  toggleSurveyPublished,
  updateLearnerDetailsByAdmin,
  updateLearnerStatusByAdmin,
  verifyPortalToken,
} from './src/server/portalStore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8'));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const MANDATORY_AI_DISCLAIMER =
  'Analyse assistée par intelligence artificielle. Les résultats doivent être vérifiés et validés par un analyste habilité.';

function extractGeminiErrorInfo(err: unknown): {
  status: number;
  codeStr: string;
  message: string;
  isQuotaExhausted: boolean;
} {
  const rawMsg = err instanceof Error ? err.message : String(err || '');
  const statusProp = typeof err === 'object' && err !== null && 'status' in err ? Number((err as { status?: number }).status) : 0;
  let status = Number.isFinite(statusProp) && statusProp > 0 ? statusProp : 502;
  let codeStr = '';
  const message = rawMsg;

  if (rawMsg.includes('429') || rawMsg.includes('RESOURCE_EXHAUSTED')) {
    status = 429;
    codeStr = 'RESOURCE_EXHAUSTED';
  } else if (rawMsg.includes('403') || rawMsg.includes('PERMISSION_DENIED')) {
    status = 403;
    codeStr = 'PERMISSION_DENIED';
  } else if (rawMsg.includes('API_KEY_INVALID') || (rawMsg.includes('400') && rawMsg.toLowerCase().includes('api key'))) {
    status = 400;
    codeStr = 'API_KEY_INVALID';
  } else if (rawMsg.includes('404') || rawMsg.includes('NOT_FOUND')) {
    status = 404;
    codeStr = 'NOT_FOUND';
  } else if (rawMsg.includes('503') || rawMsg.includes('UNAVAILABLE')) {
    status = 503;
    codeStr = 'UNAVAILABLE';
  }

  const isQuotaExhausted =
    /limit:\s*0\b/i.test(rawMsg) ||
    /exceeded your current quota/i.test(rawMsg) ||
    /billing details/i.test(rawMsg);
  return { status, codeStr, message, isQuotaExhausted };
}

async function callGeminiWithBackoff<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (err) {
      const info = extractGeminiErrorInfo(err);
      const retryable = (info.status === 429 && !info.isQuotaExhausted) || info.status === 503;
      if (!retryable || attempt >= maxRetries) {
        throw err;
      }
      attempt += 1;
      const delayMs = 2000 * Math.pow(2, attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

function sendGeminiErrorResponse(res: Response, err: unknown, routeLabel: string) {
  const info = extractGeminiErrorInfo(err);
  if (info.status === 429) {
    console.warn(`[Gemini 429 RESOURCE_EXHAUSTED] sur ${routeLabel}`);
    res.status(429).json({
      error:
        'Quota de l’API Gemini dépassé (429 RESOURCE_EXHAUSTED). Patientez quelques instants ou sélectionnez une clé API avec facturation activée dans Settings > Secrets pour augmenter vos limites de requêtes et de recherche Internet.',
    });
    return;
  }
  if (info.status === 403 || info.codeStr === 'API_KEY_INVALID') {
    console.warn(`[Gemini ${info.status}] Clé API invalide ou refusée sur ${routeLabel}`);
    res.status(info.status === 400 ? 400 : 403).json({
      error:
        'Clé API Gemini invalide ou autorisation refusée. Vérifiez la clé sélectionnée dans le panneau Settings > Secrets.',
    });
    return;
  }
  if (info.status === 404) {
    console.warn(`[Gemini 404 NOT_FOUND] sur ${routeLabel}`);
    res.status(404).json({
      error: 'Modèle Gemini introuvable ou indisponible (404 NOT_FOUND).',
    });
    return;
  }
  console.error(`Erreur Gemini API (${routeLabel}):`, info.message);
  res.status(502).json({
    error: info.message || 'Erreur lors de la communication avec le service d’analyse Gemini.',
  });
}

const EXTRACTED_ENTITIES_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    emails: { type: Type.ARRAY, items: { type: Type.STRING } },
    phones: { type: Type.ARRAY, items: { type: Type.STRING } },
    websites: { type: Type.ARRAY, items: { type: Type.STRING } },
    socialNetworks: { type: Type.ARRAY, items: { type: Type.STRING } },
    addresses: { type: Type.ARRAY, items: { type: Type.STRING } },
    locations: { type: Type.ARRAY, items: { type: Type.STRING } },
    countries: { type: Type.ARRAY, items: { type: Type.STRING } },
    organizations: { type: Type.ARRAY, items: { type: Type.STRING } },
    personNames: { type: Type.ARRAY, items: { type: Type.STRING } },
    identifiers: { type: Type.ARRAY, items: { type: Type.STRING } },
    financialMentions: { type: Type.ARRAY, items: { type: Type.STRING } },
    datesAndDeadlines: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: [
    'emails',
    'phones',
    'websites',
    'socialNetworks',
    'addresses',
    'locations',
    'countries',
    'organizations',
    'personNames',
    'identifiers',
    'financialMentions',
    'datesAndDeadlines',
  ],
};

interface AuthedRequest extends Request {
  authUser?: {
    uid: string;
    email: string;
    emailVerified: boolean;
  };
}

// In-memory rate limiter for auth & AI endpoints
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || entry.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) {
    return false;
  }
  entry.count += 1;
  return true;
}

async function verifyFirebaseBearerToken(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentification requise (jeton manquant).' });
      return;
    }

    const idToken = authHeader.slice(7).trim();
    if (!idToken || idToken.length > 4096) {
      res.status(401).json({ error: 'Jeton d’authentification invalide.' });
      return;
    }

    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`auth:${clientIp}`, 120, 60_000)) {
      res.status(429).json({ error: 'Trop de requêtes. Veuillez patienter avant de réessayer.' });
      return;
    }

    const lookupResp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );

    if (!lookupResp.ok) {
      res.status(401).json({ error: 'Session expirée ou jeton Firebase invalide.' });
      return;
    }

    const data = (await lookupResp.json()) as {
      users?: Array<{
        localId: string;
        email?: string;
        emailVerified?: boolean;
        disabled?: boolean;
      }>;
    };

    const user = data.users?.[0];
    if (!user || user.disabled) {
      res.status(403).json({ error: 'Compte utilisateur désactivé ou introuvable.' });
      return;
    }

    if (!user.emailVerified) {
      res.status(403).json({ error: 'Adresse e-mail non vérifiée. Veuillez valider votre adresse e-mail.' });
      return;
    }

    req.authUser = {
      uid: user.localId,
      email: (user.email || '').toLowerCase(),
      emailVerified: Boolean(user.emailVerified),
    };
    next();
  } catch (err) {
    console.error('Firebase token verification error:', err);
    res.status(500).json({ error: 'Erreur lors de la vérification du jeton.' });
  }
}

interface PortalAuthedRequest extends AuthedRequest {
  portalAdmin?: {
    uid: string;
    email: string;
    name: string;
    role: 'super_admin' | 'director';
  };
  portalLearnerId?: string;
}

const BOOTSTRAPPED_ADMIN_EMAILS = new Set(['akabeugrejean@gmail.com', 'a.beugrejean@gmail.com']);

async function verifyFirebaseIdTokenString(idToken: string): Promise<{ uid: string; email: string; displayName?: string } | null> {
  if (!idToken || idToken.length > 4096 || idToken.startsWith('mvpt.')) return null;
  const lookupResp = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    }
  );
  if (!lookupResp.ok) return null;
  const data = (await lookupResp.json()) as {
    users?: Array<{
      localId: string;
      email?: string;
      displayName?: string;
      emailVerified?: boolean;
      disabled?: boolean;
    }>;
  };
  const user = data.users?.[0];
  if (!user || user.disabled || !user.emailVerified) return null;
  return {
    uid: user.localId,
    email: (user.email || '').toLowerCase(),
    displayName: user.displayName || user.email || 'Administrateur',
  };
}

async function verifyAnyAdminBearerToken(req: PortalAuthedRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentification administrateur requise.' });
      return;
    }
    const token = authHeader.slice(7).trim();
    if (token.startsWith('mvpt.')) {
      const payload = verifyPortalToken(token);
      if (!payload || payload.typ !== 'admin_code') {
        res.status(401).json({ error: 'Session administrateur invalide ou expirée.' });
        return;
      }
      const adminRow = getApprovedCodeAdminById(payload.sub);
      if (!adminRow) {
        res.status(403).json({ error: 'Accès administrateur révoqué ou non approuvé.' });
        return;
      }
      req.portalAdmin = {
        uid: adminRow.id,
        email: adminRow.email,
        name: adminRow.fullName,
        role: adminRow.role,
      };
      next();
      return;
    }

    const fbUser = await verifyFirebaseIdTokenString(token);
    if (!fbUser) {
      res.status(401).json({ error: 'Session Firebase invalide ou expirée.' });
      return;
    }
    const isBootstrap = BOOTSTRAPPED_ADMIN_EMAILS.has(fbUser.email);
    if (isBootstrap) {
      req.portalAdmin = {
        uid: fbUser.uid,
        email: fbUser.email,
        name: fbUser.displayName || fbUser.email,
        role: 'super_admin',
      };
      next();
      return;
    }

    const approvedByEmail = getApprovedCodeAdminByEmail(fbUser.email);
    if (approvedByEmail) {
      req.portalAdmin = {
        uid: fbUser.uid,
        email: fbUser.email,
        name: fbUser.displayName || approvedByEmail.fullName,
        role: approvedByEmail.role,
      };
      next();
      return;
    }

    // Verify active super_admin / director doc in Firestore using user's verified token
    try {
      const fsResp = await fetch(
        `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseConfig.projectId)}/databases/${encodeURIComponent(firebaseConfig.firestoreDatabaseId)}/documents/users/${encodeURIComponent(fbUser.uid)}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (fsResp.ok) {
        const fsDoc = (await fsResp.json()) as {
          fields?: {
            status?: { stringValue?: string };
            role?: { stringValue?: string };
            displayName?: { stringValue?: string };
          };
        };
        const st = fsDoc.fields?.status?.stringValue;
        const rl = fsDoc.fields?.role?.stringValue;
        if (st === 'active' && (rl === 'super_admin' || rl === 'director')) {
          req.portalAdmin = {
            uid: fbUser.uid,
            email: fbUser.email,
            name: fsDoc.fields?.displayName?.stringValue || fbUser.displayName || fbUser.email,
            role: rl,
          };
          next();
          return;
        }
      }
    } catch {
      // fall through to 403
    }

    res.status(403).json({ error: 'Accès administrateur refusé. Votre compte n’est pas approuvé comme administrateur.' });
  } catch (err) {
    console.error('Erreur vérification session admin:', err);
    res.status(500).json({ error: 'Erreur interne lors de la vérification administrateur.' });
  }
}

function verifyLearnerBearerToken(req: PortalAuthedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Connexion apprenant requise.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const payload = verifyPortalToken(token);
  if (!payload || payload.typ !== 'learner') {
    res.status(401).json({ error: 'Session apprenant expirée. Reconnectez-vous avec votre nom et prénom.' });
    return;
  }
  req.portalLearnerId = payload.sub;
  next();
}

function handlePortalError(res: Response, err: unknown) {
  if (err instanceof PortalStoreError) {
    res.status(err.status).json({ error: err.message, ...(err.extra || {}) });
    return;
  }
  console.error('Erreur portail:', err);
  res.status(500).json({ error: 'Erreur serveur inattendue.' });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'migration-vigilance', timestamp: new Date().toISOString() });
  });

  // Protected AI analysis endpoint (MIGRATION INTELLIGENCE ASSISTANT)
  app.post('/api/ai/analyze', verifyFirebaseBearerToken, async (req: AuthedRequest, res: Response) => {
    try {
      const uid = req.authUser!.uid;
      if (!checkRateLimit(`ai:${uid}`, 30, 60_000)) {
        res.status(429).json({ error: 'Limite de requêtes IA atteinte pour cette minute. Veuillez patienter.' });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({ error: 'Clé API Gemini non configurée côté serveur.' });
        return;
      }

      const { analysisType, content, officialContext, trendDataSummary } = req.body as {
        analysisType?:
          | 'offre'
          | 'contrat'
          | 'message'
          | 'comparatif'
          | 'redaction'
          | 'tendances'
          | 'question_experte';
        content?: string;
        officialContext?: string;
        trendDataSummary?: string;
      };

      const allowedTypes = ['offre', 'contrat', 'message', 'comparatif', 'redaction', 'tendances', 'question_experte'];
      if (!analysisType || !allowedTypes.includes(analysisType)) {
        res.status(400).json({ error: 'Type d’analyse invalide.' });
        return;
      }

      const textInput = (content || '').trim();
      if (textInput.length < 10 || textInput.length > 25000) {
        res.status(400).json({ error: 'Le contenu à analyser doit contenir entre 10 et 25 000 caractères.' });
        return;
      }

      if (analysisType !== 'tendances') {
        const relevanceCheck = validateAnalysisRelevance({
          title: analysisType,
          rawText: textInput,
          isExpertQuestion: analysisType === 'question_experte',
        });
        if (!relevanceCheck.valid) {
          res.status(422).json({ error: relevanceCheck.reason, rejectedOffTopic: true });
          return;
        }
      }

      const systemInstruction = `Tu es MIGRATION INTELLIGENCE ASSISTANT, l'assistant analytique interne de l'observatoire institutionnel MIGRATION VIGILANCE.
Domaines de spécialisation obligatoires :
- Migrations internationales et mobilité régulière
- Exploitation moderne (travail forcé, servitude pour dette, rétention documentaire)
- Traite des personnes (Protocole de Palerme, conventions OIT)
- Trafic illicite de migrants
- Migration irrégulière et risques associés
- Droit international et cadres juridiques nationaux/consulaires applicables
- Fact-checking et vérification documentaire (contrats, visas, lettres d'admission, e-mails, sites web)
- Analyse des risques et indicateurs de vigilance

RÈGLES IMPÉRATIVES ABSOLUES :
1. Ne déclare JAMAIS seule une personne coupable ou une organisation coupable de fraude.
2. N'accuse JAMAIS publiquement une entreprise ou une personne.
3. Distingue systématiquement les « Faits vérifiés », les « Affirmations non vérifiées » et les « Informations contradictoires / points de vigilance ».
4. N'invente JAMAIS de sources officielles, d'URLs, de lois, de tarifs consulaires ou de résultats de recherche.
5. Rédige en français institutionnel sobre, objectif, structuré et factuel.`;

      let userPrompt = '';
      switch (analysisType) {
        case 'offre':
          userPrompt = `Analyse cette offre ou annonce migratoire :\n\n${textInput}\n\nIdentifie : 1) Les promesses formulées, 2) Les conditions annoncées, 3) Les incohérences éventuelles, 4) Les demandes de paiement, 5) Les informations manquantes, 6) Les éléments prioritaires à vérifier par l'analyste.`;
          break;
        case 'contrat':
          userPrompt = `Analyse ce contrat ou projet de contrat :\n\n${textInput}\n\nExtrais les informations principales (parties, poste, durée, rémunération, frais) et signale les clauses inhabituelles, ambiguës, indicateurs d'exploitation moderne ou contradictions à vérifier.`;
          break;
        case 'message':
          userPrompt = `Analyse cette conversation ou ces messages transmis volontairement :\n\n${textInput}\n\nRepère avec prudence les indicateurs suivants : pressions financières, promesses irréalistes, demandes urgentes de paiement, contradictions internes, tentatives potentielles de manipulation.`;
          break;
        case 'comparatif':
          userPrompt = `Effectue une analyse comparative entre la proposition suivante et les informations officielles fournies :\n\n[PROPOSITION SOUMISE]\n${textInput}\n\n[RÉFÉRENTIEL OFFICIEL DISPONIBLE]\n${officialContext || 'Aucune fiche officielle jointe — signale les points nécessitant une confrontation avec les sources gouvernementales compétentes.'}\n\nDistingue strictement les divergences factuelles des points non couverts.`;
          break;
        case 'redaction':
          userPrompt = `Prépare un projet structuré (note d'analyse, résumé de dossier, recommandations ou projet de bulletin de vigilance) à partir des éléments vérifiés suivants :\n\n${textInput}\n\nNe rajoute aucune donnée non présente dans ces éléments.`;
          break;
        case 'tendances':
          userPrompt = `Analyse ces données agrégées anonymisées pour dégager les tendances et évolutions des risques migratoires :\n\n${trendDataSummary || textInput}\n\nPropose des axes de vigilance préventive et de priorisation pour l'observatoire.`;
          break;
        case 'question_experte':
          userPrompt = `Réponds avec rigueur juridique, méthodologique et factuelle à la question suivante d'un analyste MIGRATION VIGILANCE :\n\n${textInput}\n\nAppuie-toi sur les principes du droit international des migrations, de la lutte contre la traite et l'exploitation moderne, et du fact-checking documentaire.`;
          break;
      }

      const analyzeSchema = {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING, description: 'Synthèse neutre et factuelle en français.' },
          promisesOrKeyFacts: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Promesses formulées ou informations principales extraites du texte.',
          },
          anomaliesAndRiskIndicators: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Incohérences, demandes de paiement ou signaux de vigilance (sans conclure à une culpabilité).',
          },
          missingInformation: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Informations essentielles absentes du document ou de l’offre.',
          },
          verificationChecklist: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Actions de vérification recommandées pour l’analyste humain.',
          },
          draftDocument: {
            type: Type.STRING,
            description: 'Texte structuré complet ou projet de note si applicable.',
          },
        },
        required: ['summary', 'promisesOrKeyFacts', 'anomaliesAndRiskIndicators', 'missingInformation', 'verificationChecklist', 'draftDocument'],
      };

      let response;
      try {
        response = await callGeminiWithBackoff(() =>
          ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: userPrompt,
            config: {
              systemInstruction,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              responseMimeType: 'application/json',
              responseSchema: analyzeSchema,
            },
          })
        );
      } catch (primaryErr) {
        const errInfo = extractGeminiErrorInfo(primaryErr);
        if (errInfo.status === 429) {
          response = await callGeminiWithBackoff(() =>
            ai.models.generateContent({
              model: 'gemini-3.1-flash-lite',
              contents: userPrompt,
              config: {
                systemInstruction,
                responseMimeType: 'application/json',
                responseSchema: analyzeSchema,
              },
            })
          );
        } else {
          throw primaryErr;
        }
      }

      const parsed = JSON.parse((response.text || '{}').trim());

      res.json({
        analysisType,
        result: parsed,
        disclaimer: MANDATORY_AI_DISCLAIMER,
        generatedAt: new Date().toISOString(),
      });
    } catch (error) {
      sendGeminiErrorResponse(res, error, '/api/ai/analyze');
    }
  });

  // Protected authorized document OCR/extraction endpoint (ONLY if externalAnalysisAuthorized === true)
  app.post('/api/ai/document-extract', verifyFirebaseBearerToken, async (req: AuthedRequest, res: Response) => {
    try {
      const uid = req.authUser!.uid;
      if (!checkRateLimit(`ocr:${uid}`, 20, 60_000)) {
        res.status(429).json({ error: 'Limite de requêtes d’extraction atteinte.' });
        return;
      }

      const { base64Data, mimeType, externalAnalysisAuthorized, fileName } = req.body as {
        base64Data?: string;
        mimeType?: string;
        externalAnalysisAuthorized?: boolean;
        fileName?: string;
      };

      if (externalAnalysisAuthorized !== true) {
        res.status(403).json({
          error: 'Autorisation explicite requise : aucun document contenant des données personnelles ne peut être transmis au service externe sans autorisation appropriée.',
        });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({ error: 'Clé API Gemini non configurée côté serveur.' });
        return;
      }

      const allowedMimeTypes = ['image/jpeg', 'image/png', 'application/pdf'];
      if (!mimeType || !allowedMimeTypes.includes(mimeType) || !base64Data) {
        res.status(400).json({ error: 'Format non pris en charge pour extraction visuelle (JPEG, PNG, PDF uniquement).' });
        return;
      }

      const response = await callGeminiWithBackoff(() =>
        ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: base64Data,
                },
              },
              {
                text: `Effectue une transcription OCR fidèle et objective de ce document (${fileName || 'document'}) page par page sans inventer de texte. Pour les fichiers multi-pages, découpe le résultat dans le tableau pages (pageNumber, text). Extrais également de manière exhaustive toutes les données vérifiables présentes dans le fichier (adresses e-mail, numéros de téléphone/WhatsApp, sites web, réseaux sociaux, adresses physiques/postales, villes/localisations, pays, organisations/employeurs, noms de personnes/signataires, identifiants légaux/RCCM/SIRET/IBAN/références, montants/moyens de paiement et dates clés). Relève ensuite les éventuels indicateurs d'anomalie formelle.`,
              },
            ],
          },
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                extractedText: { type: Type.STRING },
                pages: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      pageNumber: { type: Type.INTEGER },
                      text: { type: Type.STRING },
                    },
                    required: ['pageNumber', 'text'],
                  },
                },
                anomalies: { type: Type.ARRAY, items: { type: Type.STRING } },
                extractedEntities: EXTRACTED_ENTITIES_SCHEMA,
              },
              required: ['extractedText', 'pages', 'anomalies', 'extractedEntities'],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text || '{}').trim());
      const extractedText = String(parsed.extractedText || '');
      const pages = Array.isArray(parsed.pages) && parsed.pages.length > 0
        ? parsed.pages.map((p: { pageNumber?: number; text?: string }, idx: number) => ({
            pageNumber: Number(p.pageNumber || idx + 1),
            text: String(p.text || ''),
          }))
        : extractedText
        ? [{ pageNumber: 1, text: extractedText }]
        : [];
      const mergedEntities = mergeExtractedEntities(
        extractDeterministicEntities(extractedText),
        parsed.extractedEntities
      );
      res.json({
        extractedText,
        pages,
        anomalies: Array.isArray(parsed.anomalies) ? parsed.anomalies : [],
        extractedEntities: mergedEntities,
        disclaimer: MANDATORY_AI_DISCLAIMER,
      });
    } catch (error) {
      sendGeminiErrorResponse(res, error, '/api/ai/document-extract');
    }
  });

  // Protected structured entity extraction endpoint for files, signals & text submissions
  app.post('/api/ai/extract-entities', verifyFirebaseBearerToken, async (req: AuthedRequest, res: Response) => {
    try {
      const uid = req.authUser!.uid;
      if (!checkRateLimit(`extract-ent:${uid}`, 30, 60_000)) {
        res.status(429).json({ error: 'Limite de requêtes d’extraction atteinte. Veuillez patienter.' });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({ error: 'Clé API Gemini non configurée côté serveur.' });
        return;
      }

      const body = req.body as {
        rawText?: string;
        fileName?: string;
        inlineFile?: { mimeType: string; base64Data: string };
        hints?: {
          websiteUrl?: string;
          contactEmail?: string;
          contactPhone?: string;
          organizationName?: string;
          originCountry?: string;
          destinationCountry?: string;
          socialLinks?: string;
        };
      };

      const rawText = (body.rawText || '').trim().slice(0, 22000);
      const hasInline = Boolean(
        body.inlineFile?.base64Data &&
          ['image/jpeg', 'image/png', 'application/pdf'].includes(body.inlineFile.mimeType)
      );

      if (rawText.length < 5 && !hasInline) {
        res.status(400).json({ error: 'Fournissez un texte ou un fichier (PDF/JPG/PNG) pour extraire les données.' });
        return;
      }

      const preCheck = validateAnalysisRelevance({
        title: body.fileName || body.hints?.organizationName || '',
        rawText,
        url: body.hints?.websiteUrl,
        organizationName: body.hints?.organizationName,
        destinationCountry: body.hints?.destinationCountry,
        originCountry: body.hints?.originCountry,
        hasBinaryAttachment: hasInline,
      });
      if (!preCheck.valid) {
        res.status(422).json({ error: preCheck.reason, rejectedOffTopic: true });
        return;
      }

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
      if (hasInline && body.inlineFile) {
        parts.push({
          inlineData: {
            mimeType: body.inlineFile.mimeType,
            data: body.inlineFile.base64Data,
          },
        });
      }
      parts.push({
        text: `Extrais de manière exhaustive et fidèle (sans rien inventer) toutes les données vérifiables présentes dans ce document ou cette soumission (${body.fileName || 'soumission'}) afin que l'équipe d'analystes puisse les contrôler :
- Adresses e-mail
- Numéros de téléphone / WhatsApp
- Sites web / URLs / noms de domaine
- Réseaux sociaux / comptes / groupes (Facebook, Telegram, WhatsApp, TikTok, Instagram, LinkedIn...)
- Adresses physiques / postales complètes (rue, quartier, BP, immeuble)
- Localisations / villes / régions
- Pays cités (origine, transit, destination, siège)
- Organisations / entreprises / agences / universités / administrations
- Noms de personnes (recruteurs, contacts, signataires, représentants)
- Identifiants légaux ou références (RCCM, SIRET, NIF, agréments, IBAN, références de contrat ou visa)
- Mentions financières (frais, salaires, devises, modes de transfert)
- Dates et échéances clés

Fournis aussi une transcription textuelle fidèle dans extractedText si un fichier visuel/PDF est joint.

Contenu textuel fourni :
${rawText || '(Voir document joint)'}`,
      });

      const response = await callGeminiWithBackoff(() =>
        ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: { parts },
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                extractedText: { type: Type.STRING },
                extractedEntities: EXTRACTED_ENTITIES_SCHEMA,
              },
              required: ['extractedText', 'extractedEntities'],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text || '{}').trim());
      const combinedText = `${rawText}\n${parsed.extractedText || ''}`.trim();

      const postCheck = validateAnalysisRelevance({
        title: body.fileName || body.hints?.organizationName || '',
        rawText: combinedText,
        url: body.hints?.websiteUrl,
        organizationName: body.hints?.organizationName,
        destinationCountry: body.hints?.destinationCountry,
        originCountry: body.hints?.originCountry,
        hasBinaryAttachment: false,
      });
      if (!postCheck.valid) {
        res.status(422).json({ error: postCheck.reason, rejectedOffTopic: true });
        return;
      }

      const mergedEntities = mergeExtractedEntities(
        extractDeterministicEntities(combinedText, body.hints),
        parsed.extractedEntities
      );

      res.json({
        extractedText: parsed.extractedText || rawText,
        extractedEntities: mergedEntities,
        disclaimer: MANDATORY_AI_DISCLAIMER,
      });
    } catch (error) {
      sendGeminiErrorResponse(res, error, '/api/ai/extract-entities');
    }
  });

  // Helper: Extract safe external http(s) URLs (prevent SSRF to private/local networks)
  function extractSafeUrls(inputText: string, explicitUrl?: string): string[] {
    const candidates = new Set<string>();
    const addIfSafe = (raw: string) => {
      try {
        const cleaned = raw.trim().replace(/[),.;]+$/, '');
        const u = new URL(cleaned.startsWith('http') ? cleaned : `https://${cleaned}`);
        if (u.protocol !== 'http:' && u.protocol !== 'https:') return;
        const host = u.hostname.toLowerCase();
        if (
          !host ||
          host === 'localhost' ||
          host.endsWith('.local') ||
          /^127\./.test(host) ||
          /^10\./.test(host) ||
          /^192\.168\./.test(host) ||
          /^169\.254\./.test(host) ||
          /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
          host === '::1'
        ) {
          return;
        }
        candidates.add(u.toString());
      } catch {
        // ignore invalid URL
      }
    };

    if (explicitUrl && explicitUrl.trim()) {
      addIfSafe(explicitUrl);
    }
    const urlMatches = inputText.match(/https?:\/\/[^\s"'<>]+/gi) || [];
    for (const m of urlMatches) {
      addIfSafe(m);
      if (candidates.size >= 5) break;
    }
    return Array.from(candidates).slice(0, 5);
  }

  // Helper: Deterministic technical & forensic anomaly scanner
  function runDeterministicForensics(params: {
    text: string;
    websiteUrl?: string;
    contactEmail?: string;
    organizationName?: string;
  }): string[] {
    const signals: string[] = [];
    const combined = `${params.text}\n${params.websiteUrl || ''}\n${params.contactEmail || ''}\n${params.organizationName || ''}`;
    const lower = combined.toLowerCase();

    if (/visa\s*(100%|garanti|assur[ée]|sans\s*refus|sans\s*entretien)/i.test(lower)) {
      signals.push('Promesse irréaliste : mention de « visa garanti », « sans refus » ou « sans entretien ».');
    }
    if (/(western union|moneygram|ria\b|wave|orange money|mtn|moov|crypto|usdt|bitcoin|paiement urgent|frais d['’]avance|frais de dossier avant)/i.test(lower)) {
      signals.push('Signal financier critique : demande de paiement anticipé ou par transfert rapide / mobile money.');
    }
    if (/(ne pas contacter l['’]ambassade|confidentiel absolu|sous 24h|places limit[ée]es aujourd['’]hui|départ immédiat)/i.test(lower)) {
      signals.push('Pression psychologique / contournement des autorités officielles.');
    }
    if (
      /(@gmail\.com|@yahoo\.|@hotmail\.|@outlook\.|@yandex\.|@proton\.|@mail\.ru)/i.test(lower) &&
      /(minist[èe]re|ambassade|consulat|immigration|gouvernement|hcr|oim|iom|unhcr|recrutement international|drh)/i.test(lower)
    ) {
      signals.push('Incohérence technique : messagerie grand public (Gmail/Yahoo/Hotmail...) associée à une prétendue autorité officielle ou recrutement institutionnel.');
    }
    if (/(bit\.ly|tinyurl\.com|cutt\.ly|t\.co|wixsite\.com|blogspot\.com|wordpress\.com|sites\.google\.com)/i.test(lower)) {
      signals.push('Lien web non institutionnel : usage de raccourcisseur d’URL ou d’hébergement gratuit.');
    }
    if (params.websiteUrl && /^http:\/\//i.test(params.websiteUrl.trim())) {
      signals.push('Site web non chiffré (protocole HTTP sans certificat HTTPS).');
    }
    const dates = combined.match(/\b\d{2}[\/\-]\d{2}[\/\-]\d{4}\b/g);
    if (dates && dates.length >= 2) {
      const years = dates.map((d) => Number(d.slice(-4))).filter((y) => y >= 1990 && y <= 2040);
      if (years.length >= 2 && Math.max(...years) - Math.min(...years) > 4) {
        signals.push('Écart chronologique suspect entre plusieurs dates relevées dans le document.');
      }
    }
    return signals;
  }

  // Protected multi-method web-grounded automated verification engine (Google Search + URL Context + Document Forensics)
  app.post('/api/ai/deep-verify', verifyFirebaseBearerToken, async (req: AuthedRequest, res: Response) => {
    try {
      const uid = req.authUser!.uid;
      if (!checkRateLimit(`deep-verify:${uid}`, 20, 60_000)) {
        res.status(429).json({ error: 'Limite d’analyses approfondies atteinte pour cette minute. Veuillez patienter.' });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({ error: 'Clé API Gemini non configurée côté serveur.' });
        return;
      }

      const body = req.body as {
        subjectType?: 'external_submission' | 'document' | 'offer';
        title?: string;
        proposalType?: string;
        organizationName?: string;
        originCountry?: string;
        destinationCountry?: string;
        websiteUrl?: string;
        contactEmail?: string;
        contactPhone?: string;
        amountRequested?: number;
        currency?: string;
        rawText?: string;
        officialProceduresContext?: string;
        knownRiskEntitiesContext?: string;
        inlineFile?: { mimeType: string; base64Data: string };
      };

      const rawText = (body.rawText || '').trim().slice(0, 20000);
      if (rawText.length < 10 && !body.inlineFile?.base64Data) {
        res.status(400).json({ error: 'Contenu insuffisant pour lancer la vérification automatisée.' });
        return;
      }

      const deepCheck = validateAnalysisRelevance({
        title: body.title,
        rawText,
        url: body.websiteUrl,
        organizationName: body.organizationName,
        destinationCountry: body.destinationCountry,
        originCountry: body.originCountry,
        hasBinaryAttachment: Boolean(body.inlineFile?.base64Data),
      });
      if (!deepCheck.valid) {
        res.status(422).json({ error: deepCheck.reason, rejectedOffTopic: true });
        return;
      }

      const safeUrls = extractSafeUrls(rawText, body.websiteUrl);
      const technicalSignals = runDeterministicForensics({
        text: rawText,
        websiteUrl: body.websiteUrl,
        contactEmail: body.contactEmail,
        organizationName: body.organizationName,
      });

      const investigationPrompt = `Tu es le moteur d'investigation OSINT et de vérification documentaire automatisée de l'observatoire institutionnel MIGRATION VIGILANCE.
Mission : Analyser en profondeur l'offre ou le document soumis ci-dessous en utilisant activement les moteurs de recherche Internet (Google Search) et l'inspection des URLs fournies afin d'évaluer sa cohérence et son authenticité.

[DOSSIER SOUMIS]
- Nature : ${body.subjectType || 'external_submission'}
- Titre / Type de proposition : ${body.title || 'Non précisé'} (${body.proposalType || 'Non précisé'})
- Organisation / Recruteur mentionné : ${body.organizationName || 'Non précisé'}
- Pays d'origine : ${body.originCountry || 'Côte d’Ivoire'} -> Pays de destination visé : ${body.destinationCountry || 'Non précisé'}
- URL / Site web déclaré : ${body.websiteUrl || 'Aucun'}
- URLs détectées : ${safeUrls.length > 0 ? safeUrls.join(', ') : 'Aucune URL valide'}
- Contact figurant dans l'offre : E-mail=${body.contactEmail || 'N/C'} | Téléphone=${body.contactPhone || 'N/C'}
- Montant / Frais demandés : ${body.amountRequested !== undefined ? `${body.amountRequested} ${body.currency || ''}` : 'Non précisé'}

[SIGNAUX TECHNIQUES DÉTECTÉS AUTOMATIQUEMENT]
${technicalSignals.length > 0 ? technicalSignals.map((s) => `- ${s}`).join('\n') : '- Aucun signal lexical automatique immédiat.'}

[RÉFÉRENTIEL INTERNE DES PROCÉDURES OFFICIELLES]
${body.officialProceduresContext || 'Aucune fiche locale attachée — recherche les sources gouvernementales officielles en ligne.'}

[ENTITÉS / OFFRES DÉJÀ RÉPERTORIÉES DANS L'OBSERVATOIRE]
${body.knownRiskEntitiesContext || 'Aucune correspondance préalable fournie.'}

[CONTENU DU DOCUMENT / DE L'OFFRE]
${rawText || '(Voir pièce jointe transmise)'}

CONSIGNES D'INVESTIGATION EN LIGNE ET D'EXTRACTION OBLIGATOIRES :
1. Extrais de manière exhaustive TOUTES les coordonnées et données vérifiables contenues dans le texte et/ou le document joint (e-mails, numéros de téléphone/WhatsApp, sites web, réseaux sociaux, adresses physiques/postales, localisations/villes, pays mentionnés, organisations/entreprises, noms de personnes/signataires, numéros d'enregistrement/RCCM/SIRET/IBAN/références de visa ou contrat, montants/moyens de paiement et dates).
2. Utilise Google Search pour vérifier l'existence réelle et légale de l'organisation, du cabinet de recrutement, de l'université ou du programme mentionné (registre officiel, site officiel, accréditations gouvernementales, avis d'alerte ou signalements publics d'escroquerie).
3. Compare le domaine du site web, les adresses e-mail, les adresses physiques et les numéros de téléphone avec les vrais registres et domaines officiels de l'entreprise ou des autorités d'immigration du pays de destination (${body.destinationCountry || 'pays cible'}).
4. Recherche les conditions et frais officiels réels de visa, permis de travail ou bourse pour le pays cible sur les portails gouvernementaux/ambassades et compare-les aux promesses/montants de l'offre.
5. Si une pièce jointe (image/PDF) est fournie, examine aussi les indices visuels/formels (cohérence des en-têtes, cachets, logos, adresses, grammaire, clauses juridiques, montants).
6. Reste objectif, factuel et rigoureux en français : cite uniquement les faits et URLs réellement trouvés lors de tes recherches.`;

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
      if (
        body.inlineFile?.base64Data &&
        ['image/jpeg', 'image/png', 'application/pdf'].includes(body.inlineFile.mimeType)
      ) {
        parts.push({
          inlineData: {
            mimeType: body.inlineFile.mimeType,
            data: body.inlineFile.base64Data,
          },
        });
      }
      parts.push({ text: investigationPrompt });

      const reportResponseSchema = {
        type: Type.OBJECT,
        properties: {
          isRelevantToMigrationAndTitle: { type: Type.BOOLEAN },
          offTopicRejectionReason: { type: Type.STRING },
          authenticityVerdict: {
            type: Type.STRING,
            enum: [
              'authentique_probable',
              'douteux_a_verifier',
              'haut_risque_suspect',
              'indicateurs_fraude_majeurs',
            ],
          },
          authenticityScore: { type: Type.INTEGER },
          verdictLabel: { type: Type.STRING },
          executiveSummary: { type: Type.STRING },
          webVerificationFindings: { type: Type.ARRAY, items: { type: Type.STRING } },
          organizationCheck: { type: Type.STRING },
          officialProcedureComparison: { type: Type.STRING },
          documentAndTechnicalAnomalies: { type: Type.ARRAY, items: { type: Type.STRING } },
          missingOrUnverifiedElements: { type: Type.ARRAY, items: { type: Type.STRING } },
          recommendedActionsForAgent: { type: Type.ARRAY, items: { type: Type.STRING } },
          responseMessageForCitizen: { type: Type.STRING },
          extractedEntities: EXTRACTED_ENTITIES_SCHEMA,
        },
        required: [
          'isRelevantToMigrationAndTitle',
          'authenticityVerdict',
          'authenticityScore',
          'verdictLabel',
          'executiveSummary',
          'webVerificationFindings',
          'organizationCheck',
          'officialProcedureComparison',
          'documentAndTechnicalAnomalies',
          'missingOrUnverifiedElements',
          'recommendedActionsForAgent',
          'responseMessageForCitizen',
          'extractedEntities',
        ],
      };

      // Pass 1: Web-grounded research using googleSearch (with real model fallback on 429 quota limits)
      let pass1Response: Awaited<ReturnType<typeof ai.models.generateContent>> | null = null;
      let directStructuredFallback: Record<string, unknown> | null = null;
      let webSearchUnavailableNotice = '';

      try {
        pass1Response = await callGeminiWithBackoff(() =>
          ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: { parts },
            config: {
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              tools: [{ googleSearch: {} }],
            },
          })
        );
      } catch (primaryErr) {
        const errInfo = extractGeminiErrorInfo(primaryErr);
        if (errInfo.status === 429 || errInfo.status === 404) {
          // Fallback A: Try Google Search grounding on gemini-3.1-flash-lite
          try {
            pass1Response = await callGeminiWithBackoff(() =>
              ai.models.generateContent({
                model: 'gemini-3.1-flash-lite',
                contents: { parts },
                config: {
                  tools: [{ googleSearch: {} }],
                },
              })
            );
          } catch {
            // Fallback B: Run real forensic & document analysis on gemini-3.1-flash-lite without Search grounding
            webSearchUnavailableNotice =
              'Recherche Internet en direct (Google Search) indisponible en raison du quota API actuel : analyse réalisée sur le contenu du document, les signaux techniques et le référentiel interne uniquement.';
            const directParts = [
              ...parts,
              {
                text: `\n\n[CONTRAINTE DE SORTIE JSON]\n${webSearchUnavailableNotice}\nProduis directement le rapport JSON structuré en français. Dans webVerificationFindings, indique en premier point que la vérification Web en direct n'a pas pu être exécutée faute de quota Google Search, et expose uniquement les vérifications documentaires, techniques et référentielles réalisées. N'invente aucune source web ni URL.`,
              },
            ];
            const directResp = await callGeminiWithBackoff(() =>
              ai.models.generateContent({
                model: 'gemini-3.1-flash-lite',
                contents: { parts: directParts },
                config: {
                  responseMimeType: 'application/json',
                  responseSchema: reportResponseSchema,
                },
              })
            );
            directStructuredFallback = JSON.parse((directResp.text || '{}').trim()) as Record<string, unknown>;
          }
        } else {
          throw primaryErr;
        }
      }

      let structured: Record<string, unknown>;
      let searchQueriesUsed: string[] = [];
      let webSources: Array<{ title: string; uri: string }> = [];

      if (directStructuredFallback) {
        structured = directStructuredFallback;
      } else {
        const webResearchNotes = (pass1Response?.text || '').trim();
        const groundingMeta = pass1Response?.candidates?.[0]?.groundingMetadata;
        searchQueriesUsed = Array.isArray(groundingMeta?.webSearchQueries)
          ? groundingMeta.webSearchQueries.slice(0, 10)
          : [];

        const webSourcesMap = new Map<string, { title: string; uri: string }>();
        const chunks = groundingMeta?.groundingChunks || [];
        for (const chunk of chunks) {
          if (chunk.web?.uri) {
            webSourcesMap.set(chunk.web.uri, {
              title: chunk.web.title || chunk.web.uri,
              uri: chunk.web.uri,
            });
          }
        }
        webSources = Array.from(webSourcesMap.values()).slice(0, 12);

        // Pass 2: Structured JSON institutional report based strictly on Pass 1 grounded findings (using flash-lite to conserve primary model quota)
        const synthesisPrompt = `Transforme les résultats d'investigation ci-dessous en un rapport structuré destiné aux agents de MIGRATION VIGILANCE et propose un message clair pour répondre au demandeur.

[RÉSULTATS DE L'INVESTIGATION INTERNET & DOCUMENTAIRE]
${webResearchNotes}

[SOURCES WEB TROUVÉES]
${webSources.map((s) => `- ${s.title}: ${s.uri}`).join('\n') || 'Aucune source web indexée.'}

[SIGNAUX TECHNIQUES AUTOMATIQUES]
${technicalSignals.join('\n') || 'Aucun signal technique automatique.'}

RÈGLES STRICTES :
- N'invente aucune source ni URL absente ci-dessus.
- Dans extractedEntities, recense uniquement les e-mails, téléphones, sites web, réseaux sociaux, adresses physiques, localisations, pays, organisations, personnes, identifiants, montants et dates réellement présents dans la soumission ou le document analysé (pas de données inventées).
- Attribution de score : 80-100 = authentique_probable (preuves officielles concordantes sans signal critique) ; 50-79 = douteux_a_verifier ; 25-49 = haut_risque_suspect ; 0-24 = indicateurs_fraude_majeurs.
- Le message destiné à l'usager (responseMessageForCitizen) doit être rédigé en français clair, respectueux, protecteur, sans accusation pénale directe, expliquant les constats objectifs et les précautions recommandées (ne pas payer avant vérification officielle, contacter l'ambassade ou le service public compétent).`;

        const pass2Response = await callGeminiWithBackoff(() =>
          ai.models.generateContent({
            model: 'gemini-3.1-flash-lite',
            contents: synthesisPrompt,
            config: {
              responseMimeType: 'application/json',
              responseSchema: reportResponseSchema,
            },
          })
        );

        structured = JSON.parse((pass2Response.text || '{}').trim()) as Record<string, unknown>;
      }

      if (structured.isRelevantToMigrationAndTitle === false) {
        res.status(422).json({
          error:
            String(structured.offTopicRejectionReason || '').trim() ||
            'Contenu rejeté automatiquement : la pièce ou le texte transmis n’a aucun rapport avec la vigilance migratoire, le titre ou les indicateurs sélectionnés.',
          rejectedOffTopic: true,
        });
        return;
      }

      const score = Math.max(0, Math.min(100, Number(structured.authenticityScore ?? 50)));
      const deterministicEntities = extractDeterministicEntities(rawText, {
        websiteUrl: body.websiteUrl,
        contactEmail: body.contactEmail,
        contactPhone: body.contactPhone,
        organizationName: body.organizationName,
        originCountry: body.originCountry,
        destinationCountry: body.destinationCountry,
      });
      const extractedEntities = mergeExtractedEntities(
        deterministicEntities,
        structured.extractedEntities as Record<string, unknown> | undefined
      );

      res.json({
        report: {
          ...structured,
          authenticityScore: score,
          extractedEntities,
          searchQueriesUsed,
          webSources,
          technicalSignals,
          disclaimer: MANDATORY_AI_DISCLAIMER,
          generatedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      sendGeminiErrorResponse(res, error, '/api/ai/deep-verify');
    }
  });

  // Protected Multichannel + Cross-Source + Dual-AI (Gemini vs OpenAI) + Real OSINT/DNS/RDAP/TLS Endpoint
  app.post('/api/verify/multichannel', verifyFirebaseBearerToken, async (req: AuthedRequest, res: Response) => {
    try {
      const uid = req.authUser!.uid;
      if (!checkRateLimit(`multichannel:${uid}`, 20, 60_000)) {
        res.status(429).json({ error: 'Limite d’analyses multicanales atteinte pour cette minute. Veuillez patienter.' });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({ error: 'Clé API Gemini non configurée côté serveur.' });
        return;
      }

      const body = req.body as {
        title?: string;
        category?: string;
        indicatorLabels?: string[];
        contentTypes?: string[];
        originCountry?: string;
        destinationCountry?: string;
        organizationName?: string;
        primaryUrl?: string;
        primaryEmail?: string;
        emailHeadersRaw?: string;
        primaryPhone?: string;
        socialProfiles?: string;
        rawText?: string;
        artifactsSummary?: string;
        qrDecodedValues?: string[];
        inlineFile?: { mimeType: string; base64Data: string };
      };

      const rawText = `${body.rawText || ''}\n${body.artifactsSummary || ''}`.trim().slice(0, 22000);
      if (rawText.length < 5 && !body.primaryUrl && !body.primaryEmail && !body.inlineFile?.base64Data) {
        res.status(400).json({ error: 'Fournissez un contenu, une URL, un email ou un document pour lancer l’analyse.' });
        return;
      }

      const multiRelevance = validateAnalysisRelevance({
        title: body.title,
        categoryLabel: body.category,
        indicatorLabels: body.indicatorLabels,
        rawText,
        url: body.primaryUrl,
        organizationName: body.organizationName,
        destinationCountry: body.destinationCountry,
        originCountry: body.originCountry,
        hasBinaryAttachment: Boolean(body.inlineFile?.base64Data),
      });
      if (!multiRelevance.valid) {
        res.status(422).json({ error: multiRelevance.reason, rejectedOffTopic: true });
        return;
      }

      const safeUrls = extractSafeUrls(
        `${rawText}\n${body.socialProfiles || ''}\n${(body.qrDecodedValues || []).join('\n')}`,
        body.primaryUrl
      );
      const technicalSignals = runDeterministicForensics({
        text: rawText,
        websiteUrl: body.primaryUrl || safeUrls[0],
        contactEmail: body.primaryEmail,
        organizationName: body.organizationName,
      });

      // Execute real live network/DNS/RDAP/API checks in parallel
      const targetUrl = body.primaryUrl || safeUrls[0];
      const factCheckQuery = [body.organizationName, body.title].filter(Boolean).join(' ').trim();

      const [
        dnsEmailResult,
        tlsHttpResult,
        rdapResult,
        safeBrowsingResult,
        factCheckResult,
        virusTotalResult,
        cloudVisionResult,
      ] = await Promise.all([
        inspectEmailDomainAndHeaders({
          emailAddress: body.primaryEmail,
          emailHeadersRaw: body.emailHeadersRaw,
        }),
        inspectWebsiteTlsAndContent(targetUrl),
        inspectDomainRdap(targetUrl, body.primaryEmail),
        runGoogleSafeBrowsingCheck(safeUrls),
        runGoogleFactCheckSearch(factCheckQuery),
        runVirusTotalDomainCheck(targetUrl),
        runGoogleCloudVisionCheck(body.inlineFile),
      ]);

      const technicalContextText = [
        dnsEmailResult,
        tlsHttpResult,
        rdapResult,
        safeBrowsingResult,
        factCheckResult,
        virusTotalResult,
        cloudVisionResult,
      ]
        .map((t) => `[${t.toolName} | Statut: ${t.status}] ${t.summary}\n${t.findings.map((f) => `  - ${f}`).join('\n')}`)
        .join('\n\n');

      const analysisBrief = `[DOSSIER MULTICANAL — MIGRATION VIGILANCE]
- Titre : ${body.title || 'Non précisé'}
- Catégorie analytique : ${body.category || 'Non précisée'}
- Indicateurs sélectionnés : ${(body.indicatorLabels || []).join(' ; ') || 'Aucun indicateur précisé'}
- Types de sources/contenus : ${(body.contentTypes || []).join(', ') || 'Document / Texte'}
- Pays d’origine : ${body.originCountry || 'Non précisé'} -> Pays de destination : ${body.destinationCountry || 'Non précisé'}
- Organisation mentionnée : ${body.organizationName || 'Non précisée'}
- URL principale : ${body.primaryUrl || 'Aucune'} | URLs détectées : ${safeUrls.join(', ') || 'Aucune'}
- Email : ${body.primaryEmail || 'Aucun'} | Téléphone : ${body.primaryPhone || 'Aucun'}
- Réseaux sociaux : ${body.socialProfiles || 'Aucun'}
- QR Codes décodés : ${(body.qrDecodedValues || []).join(', ') || 'Aucun'}

[RÉSULTATS RÉELS DES OUTILS TECHNIQUES & RÉSEAU]
${technicalContextText}

[SIGNAUX FORENSIQUES DÉTERMINISTES]
${technicalSignals.length ? technicalSignals.map((s) => `- ${s}`).join('\n') : '- Aucun signal lexical immédiat.'}

[CONTENU TEXTUEL ET MULTI-PAGES SOUMIS]
${rawText || '(Voir pièce jointe transmise)'}`;

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
      if (
        body.inlineFile?.base64Data &&
        ['image/jpeg', 'image/png', 'application/pdf'].includes(body.inlineFile.mimeType)
      ) {
        parts.push({
          inlineData: {
            mimeType: body.inlineFile.mimeType,
            data: body.inlineFile.base64Data,
          },
        });
      }
      parts.push({
        text: `${analysisBrief}

CONSIGNES MÉTHODOLOGIQUES STRICTES :
1. Effectue une analyse approfondie avec Google Search Grounding pour vérifier l'existence réelle de l'organisation, du domaine, de l'offre ou des procédures officielles associées.
2. Effectue un CROSS-SOURCE VERIFICATION entre les différentes pièces/sources (site web, profils sociaux, email, en-têtes, téléphone, texte, document joint, QR codes) : relève les concordances et contradictions.
3. Respecte les règles de prudence :
   - Ne jamais conclure automatiquement à une fraude sur une personne ou organisation.
   - Une adresse email grand public (Gmail, Outlook, Yahoo) n'est PAS frauduleuse en soi sans usurpation d'identité institutionnelle.
   - Un faible nombre d'abonnés ou un compte récent n'est jamais une preuve isolée.
   - Ne jamais affirmer qu'une image est générée par IA sur la base d'un détecteur.
   - Ne jamais inventer de source, d'URL ou de résultat d'outil.
4. Distingue strictement : Faits vérifiés, Affirmations non vérifiées, Informations contradictoires.
5. Propose une conclusion parmi les 7 libellés officiels, un Indice de conformité des informations (0-100) et un Indice de risque (0-100).`,
      });

      // Run Gemini Search Grounding and Independent OpenAI ChatGPT in parallel!
      const openAiPromise = runIndependentOpenAiAnalysis(analysisBrief);

      let geminiResearchResponse: Awaited<ReturnType<typeof ai.models.generateContent>> | null = null;
      let geminiGroundedOk = true;

      try {
        geminiResearchResponse = await callGeminiWithBackoff(() =>
          ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: { parts },
            config: {
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              tools: [{ googleSearch: {} }],
            },
          })
        );
      } catch (err) {
        const info = extractGeminiErrorInfo(err);
        if (info.status === 429 || info.status === 404) {
          try {
            geminiResearchResponse = await callGeminiWithBackoff(() =>
              ai.models.generateContent({
                model: 'gemini-3.1-flash-lite',
                contents: { parts },
                config: { tools: [{ googleSearch: {} }] },
              })
            );
          } catch {
            geminiGroundedOk = false;
          }
        } else {
          throw err;
        }
      }

      const openAiResult = await openAiPromise;

      const groundingMeta = geminiResearchResponse?.candidates?.[0]?.groundingMetadata;
      const searchQueriesUsed: string[] = Array.isArray(groundingMeta?.webSearchQueries)
        ? groundingMeta.webSearchQueries.slice(0, 12)
        : [];
      const webSourcesMap = new Map<string, { title: string; uri: string }>();
      for (const chunk of groundingMeta?.groundingChunks || []) {
        if (chunk.web?.uri) {
          webSourcesMap.set(chunk.web.uri, {
            title: chunk.web.title || chunk.web.uri,
            uri: chunk.web.uri,
          });
        }
      }
      const webSources = Array.from(webSourcesMap.values()).slice(0, 15);
      const geminiNotes = (geminiResearchResponse?.text || '').trim();

      const multichannelSchema = {
        type: Type.OBJECT,
        properties: {
          isRelevantToMigrationAndTitle: { type: Type.BOOLEAN },
          offTopicRejectionReason: { type: Type.STRING },
          officialConclusion: {
            type: Type.STRING,
            enum: [
              'Informations corroborées',
              'Crédibilité élevée',
              'Crédibilité partielle',
              'Informations insuffisantes',
              'Risque à examiner',
              'Risque élevé',
              'Suspicion nécessitant une vérification institutionnelle',
            ],
          },
          conformityIndex: { type: Type.INTEGER },
          riskIndex: { type: Type.INTEGER },
          scoreBreakdown: {
            type: Type.OBJECT,
            properties: {
              conformityFactors: { type: Type.ARRAY, items: { type: Type.STRING } },
              riskFactors: { type: Type.ARRAY, items: { type: Type.STRING } },
              neutralFactors: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['conformityFactors', 'riskFactors', 'neutralFactors'],
          },
          verifiedFacts: { type: Type.ARRAY, items: { type: Type.STRING } },
          unverifiedClaims: { type: Type.ARRAY, items: { type: Type.STRING } },
          contradictoryElements: { type: Type.ARRAY, items: { type: Type.STRING } },
          technicalAndDocumentaryAnomalies: { type: Type.ARRAY, items: { type: Type.STRING } },
          crossSourceCorrelations: { type: Type.ARRAY, items: { type: Type.STRING } },
          crossSourceContradictions: { type: Type.ARRAY, items: { type: Type.STRING } },
          organizationVerification: { type: Type.STRING },
          officialProcedureComparison: { type: Type.STRING },
          proposedFinalDecision: { type: Type.STRING },
          recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
          executiveSummary: { type: Type.STRING },
          geminiComparisonPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
          dualConcordances: { type: Type.ARRAY, items: { type: Type.STRING } },
          dualContradictions: { type: Type.ARRAY, items: { type: Type.STRING } },
          dualSynthesisNote: { type: Type.STRING },
          extractedEntities: EXTRACTED_ENTITIES_SCHEMA,
        },
        required: [
          'isRelevantToMigrationAndTitle',
          'officialConclusion',
          'conformityIndex',
          'riskIndex',
          'scoreBreakdown',
          'verifiedFacts',
          'unverifiedClaims',
          'contradictoryElements',
          'technicalAndDocumentaryAnomalies',
          'crossSourceCorrelations',
          'crossSourceContradictions',
          'organizationVerification',
          'officialProcedureComparison',
          'proposedFinalDecision',
          'recommendations',
          'executiveSummary',
          'geminiComparisonPoints',
          'dualConcordances',
          'dualContradictions',
          'dualSynthesisNote',
          'extractedEntities',
        ],
      };

      const synthesisInstruction = `Synthétise l'ensemble des éléments vérifiés en JSON strict pour les agents de MIGRATION VIGILANCE.

[NOTES D'INVESTIGATION GEMINI${geminiGroundedOk ? ' (AVEC GOOGLE SEARCH)' : ' (HORS RECHERCHE WEB EN DIRECT FAUTE DE QUOTA)'}]
${geminiNotes || 'Synthèse directe demandée sur les pièces et données techniques ci-dessous.'}

[ANALYSE INDÉPENDANTE CHATGPT / OPENAI]
${
  openAiResult.configured
    ? `Verdict OpenAI: ${openAiResult.verdict || 'N/C'} | Conformité: ${openAiResult.conformityScore ?? 'N/C'} | Risque: ${openAiResult.riskScore ?? 'N/C'}\nSynthèse: ${openAiResult.summary}\nPoints: ${openAiResult.keyPoints.join(' ; ')}`
    : openAiResult.summary
}

[SOURCES WEB INDEXÉES]
${webSources.map((s) => `- ${s.title}: ${s.uri}`).join('\n') || 'Aucune URL indexée.'}

[OUTILS TECHNIQUES RÉELS]
${technicalContextText}

[DONNÉES DU DOSSIER]
${rawText.slice(0, 8000)}

RÈGLE : Si OpenAI n'est pas connecté, indique explicitement dans dualSynthesisNote que seule l'analyse Gemini + outils réseau a été exécutée sans simuler ChatGPT. Compare fidèlement Gemini et OpenAI s'il est connecté.`;

      const synthParts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
      if (!geminiGroundedOk && parts.length > 1) {
        synthParts.push(parts[0]);
      }
      synthParts.push({ text: synthesisInstruction });

      const finalResp = await callGeminiWithBackoff(() =>
        ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: { parts: synthParts },
          config: {
            responseMimeType: 'application/json',
            responseSchema: multichannelSchema,
          },
        })
      );

      const structured = JSON.parse((finalResp.text || '{}').trim()) as Record<string, unknown>;
      if (structured.isRelevantToMigrationAndTitle === false) {
        res.status(422).json({
          error:
            String(structured.offTopicRejectionReason || '').trim() ||
            'Contenu rejeté automatiquement : les informations ou le document transmis ne correspondent pas au titre ou aux indicateurs de vigilance migratoire.',
          rejectedOffTopic: true,
        });
        return;
      }
      const conformityIndex = Math.max(0, Math.min(100, Number(structured.conformityIndex ?? 50)));
      const riskIndex = Math.max(0, Math.min(100, Number(structured.riskIndex ?? 50)));

      const deterministicEntities = extractDeterministicEntities(rawText, {
        websiteUrl: body.primaryUrl,
        contactEmail: body.primaryEmail,
        contactPhone: body.primaryPhone,
        organizationName: body.organizationName,
        originCountry: body.originCountry,
        destinationCountry: body.destinationCountry,
        socialLinks: body.socialProfiles,
      });

      const extractedEntities = mergeExtractedEntities(
        deterministicEntities,
        structured.extractedEntities as Record<string, unknown> | undefined
      );

      const geminiToolResult = {
        toolId: 'gemini_search' as const,
        toolName: 'Gemini API + Google Search Grounding',
        status: geminiGroundedOk ? ('connecte' as const) : ('erreur' as const),
        summary: geminiGroundedOk
          ? `Analyse Gemini exécutée avec ${webSources.length} source(s) web indexée(s).`
          : 'Quota Google Search temporairement saturé — analyse documentaire et technique exécutée sans recherche web.',
        findings: searchQueriesUsed.map((q) => `Requête exécutée : ${q}`),
        references: webSources,
      };

      const openAiToolResult = {
        toolId: 'openai_chatgpt' as const,
        toolName: 'OpenAI ChatGPT API (Analyse complémentaire)',
        status: !openAiResult.configured
          ? ('non_configure' as const)
          : openAiResult.error
          ? ('erreur' as const)
          : ('connecte' as const),
        summary: openAiResult.summary,
        findings: openAiResult.keyPoints,
        references: [],
      };

      const qrToolResult = {
        toolId: 'qr_decoder' as const,
        toolName: 'Décodeur QR Codes & Liens',
        status: (body.qrDecodedValues || []).length > 0 ? ('connecte' as const) : ('non_applicable' as const),
        summary:
          (body.qrDecodedValues || []).length > 0
            ? `${body.qrDecodedValues?.length} QR code(s) décodé(s) depuis les visuels soumis.`
            : 'Aucun QR code détecté dans les pièces soumises.',
        findings: body.qrDecodedValues || [],
        references: [],
      };

      res.json({
        analysis: {
          officialConclusion: structured.officialConclusion,
          conformityIndex,
          riskIndex,
          scoreBreakdown: structured.scoreBreakdown,
          verifiedFacts: Array.isArray(structured.verifiedFacts) ? structured.verifiedFacts : [],
          unverifiedClaims: Array.isArray(structured.unverifiedClaims) ? structured.unverifiedClaims : [],
          contradictoryElements: Array.isArray(structured.contradictoryElements) ? structured.contradictoryElements : [],
          technicalAndDocumentaryAnomalies: Array.isArray(structured.technicalAndDocumentaryAnomalies)
            ? structured.technicalAndDocumentaryAnomalies
            : technicalSignals,
          crossSourceCorrelations: Array.isArray(structured.crossSourceCorrelations) ? structured.crossSourceCorrelations : [],
          crossSourceContradictions: Array.isArray(structured.crossSourceContradictions) ? structured.crossSourceContradictions : [],
          organizationVerification: String(structured.organizationVerification || ''),
          officialProcedureComparison: String(structured.officialProcedureComparison || ''),
          proposedFinalDecision: String(structured.proposedFinalDecision || ''),
          recommendations: Array.isArray(structured.recommendations) ? structured.recommendations : [],
          executiveSummary: String(structured.executiveSummary || ''),
          dualAiComparison: {
            geminiSummary: String(structured.executiveSummary || ''),
            geminiVerdict: String(structured.officialConclusion || ''),
            geminiConformityScore: conformityIndex,
            geminiRiskScore: riskIndex,
            geminiPoints: Array.isArray(structured.geminiComparisonPoints) ? structured.geminiComparisonPoints : [],
            chatgptConfigured: openAiResult.configured && !openAiResult.error,
            chatgptSummary: openAiResult.summary,
            chatgptVerdict: openAiResult.verdict,
            chatgptConformityScore: openAiResult.conformityScore,
            chatgptRiskScore: openAiResult.riskScore,
            chatgptPoints: openAiResult.keyPoints,
            concordances: Array.isArray(structured.dualConcordances) ? structured.dualConcordances : [],
            contradictions: Array.isArray(structured.dualContradictions) ? structured.dualContradictions : [],
            synthesisNote: String(structured.dualSynthesisNote || ''),
          },
          toolResults: [
            geminiToolResult,
            openAiToolResult,
            dnsEmailResult,
            tlsHttpResult,
            rdapResult,
            safeBrowsingResult,
            factCheckResult,
            virusTotalResult,
            cloudVisionResult,
            qrToolResult,
          ],
          extractedEntities,
          webSources,
          searchQueriesUsed,
          disclaimer: MANDATORY_AI_DISCLAIMER,
          generatedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      sendGeminiErrorResponse(res, error, '/api/verify/multichannel');
    }
  });

  // Helper: Fetch and extract clean readable text from safe external http(s) resource URLs
  async function fetchSafeOnlinePageText(url: string): Promise<{ url: string; title: string; excerpt: string; ok: boolean }> {
    try {
      const resp = await fetch(url, {
        method: 'GET',
        redirect: 'follow',
        signal: AbortSignal.timeout(8000),
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; MigrationVigilanceTraining/1.0)',
          Accept: 'text/html,text/plain,application/xhtml+xml',
        },
      });
      if (!resp.ok) {
        return { url, title: url, excerpt: `Réponse HTTP ${resp.status}`, ok: false };
      }
      const contentType = (resp.headers.get('content-type') || '').toLowerCase();
      if (!contentType.includes('text/') && !contentType.includes('html') && !contentType.includes('xml') && !contentType.includes('json')) {
        return {
          url,
          title: url,
          excerpt: `Ressource en ligne détectée (${contentType || 'binaire'}). Consultable directement via le lien source.`,
          ok: true,
        };
      }
      const rawHtml = (await resp.text()).slice(0, 180000);
      const titleMatch = rawHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const cleanTitle = titleMatch
        ? titleMatch[1].replace(/\s+/g, ' ').trim().slice(0, 180)
        : url;
      const cleanBody = rawHtml
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 4500);
      return { url, title: cleanTitle || url, excerpt: cleanBody, ok: true };
    } catch {
      return { url, title: url, excerpt: 'Impossible de lire directement cette page (délai dépassé ou accès restreint).', ok: false };
    }
  }

  // Protected Training Content Extraction Endpoint (Internet Search + Online URLs + Uploaded Files -> Module 10 Sections)
  app.post('/api/training/extract-and-build', verifyAnyAdminBearerToken, async (req: PortalAuthedRequest, res: Response) => {
    try {
      const uid = req.portalAdmin!.uid;
      if (!checkRateLimit(`training-extract:${uid}`, 15, 60_000)) {
        res.status(429).json({ error: 'Limite d’extractions atteinte pour cette minute. Veuillez patienter.' });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({ error: 'Clé API Gemini non configurée côté serveur.' });
        return;
      }

      const body = req.body as {
        moduleNumber?: number;
        dayNumber?: number;
        moduleTitle?: string;
        axisName?: string;
        existingIntroduction?: string;
        searchQuery?: string;
        sourceUrls?: string[];
        pastedContent?: string;
        fileContents?: Array<{ fileName: string; extractedText: string }>;
        inlineFile?: { mimeType: string; base64Data: string; fileName?: string };
      };

      const moduleNumber = Number(body.moduleNumber || 1);
      const dayNumber = Number(body.dayNumber || 1);
      const moduleTitle = (body.moduleTitle || `Module ${moduleNumber}`).trim().slice(0, 240);
      const searchQuery = (body.searchQuery || '').trim().slice(0, 400);
      const pastedContent = (body.pastedContent || '').trim().slice(0, 20000);
      const fileContents = Array.isArray(body.fileContents)
        ? body.fileContents
            .filter((f) => f && f.fileName && f.extractedText)
            .slice(0, 8)
            .map((f) => ({
              fileName: String(f.fileName).slice(0, 180),
              extractedText: String(f.extractedText).slice(0, 12000),
            }))
        : [];

      const safeUrls = extractSafeUrls((body.sourceUrls || []).join('\n'));
      const hasInline = Boolean(
        body.inlineFile?.base64Data &&
          ['image/jpeg', 'image/png', 'application/pdf'].includes(body.inlineFile.mimeType)
      );

      if (!searchQuery && safeUrls.length === 0 && !pastedContent && fileContents.length === 0 && !hasInline) {
        res.status(400).json({
          error: 'Saisissez une requête de recherche Internet, des URLs en ligne, un texte ou importez au moins un fichier.',
        });
        return;
      }

      const fetchedPages = safeUrls.length > 0
        ? await Promise.all(safeUrls.map((u) => fetchSafeOnlinePageText(u)))
        : [];

      const fetchedPagesSummary = fetchedPages
        .map((p) => `[SOURCE URL : ${p.url} | Titre : ${p.title}]\n${p.excerpt}`)
        .join('\n\n');

      const filesSummary = fileContents
        .map((f) => `[FICHIER IMPORTÉ : ${f.fileName}]\n${f.extractedText}`)
        .join('\n\n');

      const researchPrompt = `Tu es l'ingénieur pédagogique de l'espace de formation communautaire MIGRATION VIGILANCE.
Objectif : Rechercher, extraire et rassembler des ressources fiables sur Internet (moteur de recherche Google, guides officiels OIT, OIM, UNODC/ONUDC, HCR, ministères, portails publics) et exploiter les pages en ligne et fichiers fournis pour construire le contenu complet du Module ${moduleNumber} (Jour ${dayNumber}) : "${moduleTitle}".

[REQUÊTE DE RECHERCHE INTERNET DEMANDÉE]
${searchQuery || `${moduleTitle} OIT OIM UNODC prévention exploitation moderne migration sûre guide pratique`}

[PAGES WEB ET RESSOURCES EN LIGNE RÉCUPÉRÉES]
${fetchedPagesSummary || 'Aucune URL directe fournie — utilise Google Search pour trouver des guides et pages officielles en ligne.'}

[TEXTES EXTRAITS DES FICHIERS IMPORTÉS]
${filesSummary || 'Aucun fichier texte joint.'}

[TEXTE / EXTRAITS COMPLÉMENTAIRES FOURNIS]
${pastedContent || 'Aucun texte additionnel collé.'}

RÈGLES PÉDAGOGIQUES IMPÉRATIVES :
1. Public cible : migrants de retour, jeunes, femmes, leaders communautaires et populations locales. Langage clair, humain, respectueux et facile à comprendre.
2. Outils numériques : mentionne UNIQUEMENT des outils 100 % gratuits, sans paiement et faciles sur smartphone ordinaire (Google Recherche, Google Lens, Google Maps, cadenas HTTPS, sites officiels, Gemini gratuit, ChatGPT gratuit). Retire tout outil payant ou technique complexe (RDAP, WHOIS, VirusTotal, en-têtes techniques, API).
3. Cite uniquement des faits, chiffres, cadres officiels et liens réellement issus des recherches Google ou des documents fournis.
4. Prépare une matière riche pour alimenter : objectifs pédagogiques, introduction, sections détaillées, définitions, exemples pratiques, étude de cas concrète, points clés à retenir et liste des ressources.`;

      const pass1Parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
      if (hasInline && body.inlineFile) {
        pass1Parts.push({
          inlineData: {
            mimeType: body.inlineFile.mimeType,
            data: body.inlineFile.base64Data,
          },
        });
      }
      pass1Parts.push({ text: researchPrompt });

      let pass1Response: Awaited<ReturnType<typeof ai.models.generateContent>> | null = null;
      let searchNotes = '';
      try {
        pass1Response = await callGeminiWithBackoff(() =>
          ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: { parts: pass1Parts },
            config: {
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              tools: [{ googleSearch: {} }],
            },
          })
        );
        searchNotes = (pass1Response.text || '').trim();
      } catch (err1) {
        const info1 = extractGeminiErrorInfo(err1);
        if (info1.status === 429 || info1.status === 404) {
          try {
            pass1Response = await callGeminiWithBackoff(() =>
              ai.models.generateContent({
                model: 'gemini-3.1-flash-lite',
                contents: { parts: pass1Parts },
                config: {
                  tools: [{ googleSearch: {} }],
                },
              })
            );
            searchNotes = (pass1Response.text || '').trim();
          } catch {
            const directContextOnly = [fetchedPagesSummary, filesSummary, pastedContent].filter(Boolean).join('\n\n');
            if (!directContextOnly && !hasInline) {
              throw err1;
            }
            searchNotes = `Ressources extraites directement depuis les fichiers et URLs fournis :\n${directContextOnly}`;
          }
        } else {
          throw err1;
        }
      }

      const groundingMeta = pass1Response?.candidates?.[0]?.groundingMetadata;
      const searchQueriesUsed = Array.isArray(groundingMeta?.webSearchQueries)
        ? groundingMeta.webSearchQueries.slice(0, 8)
        : [];

      const extractedSources: Array<{
        title: string;
        uri?: string;
        sourceType: 'moteur_recherche' | 'ressource_en_ligne' | 'fichier_importe';
        excerpt?: string;
      }> = [];

      const seenUris = new Set<string>();
      for (const page of fetchedPages) {
        if (page.ok && !seenUris.has(page.url)) {
          seenUris.add(page.url);
          extractedSources.push({
            title: page.title,
            uri: page.url,
            sourceType: 'ressource_en_ligne',
            excerpt: page.excerpt.slice(0, 220),
          });
        }
      }
      for (const chunk of groundingMeta?.groundingChunks || []) {
        if (chunk.web?.uri && !seenUris.has(chunk.web.uri)) {
          seenUris.add(chunk.web.uri);
          extractedSources.push({
            title: chunk.web.title || chunk.web.uri,
            uri: chunk.web.uri,
            sourceType: 'moteur_recherche',
          });
        }
      }
      for (const f of fileContents) {
        extractedSources.push({
          title: f.fileName,
          sourceType: 'fichier_importe',
          excerpt: f.extractedText.slice(0, 180),
        });
      }
      if (hasInline && body.inlineFile?.fileName) {
        extractedSources.push({
          title: body.inlineFile.fileName,
          sourceType: 'fichier_importe',
          excerpt: 'Document PDF ou image analysé par OCR.',
        });
      }

      const moduleBuildSchema = {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          introduction: { type: Type.STRING },
          objectives: { type: Type.ARRAY, items: { type: Type.STRING } },
          detailedContent: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                heading: { type: Type.STRING },
                paragraphs: { type: Type.ARRAY, items: { type: Type.STRING } },
                bullets: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['heading', 'paragraphs', 'bullets'],
            },
          },
          definitions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                term: { type: Type.STRING },
                definition: { type: Type.STRING },
              },
              required: ['term', 'definition'],
            },
          },
          practicalExamples: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                context: { type: Type.STRING },
                points: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['title', 'context', 'points'],
            },
          },
          caseStudies: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                caseCode: { type: Type.STRING },
                title: { type: Type.STRING },
                situation: { type: Type.STRING },
                questions: { type: Type.ARRAY, items: { type: Type.STRING } },
                analysisElements: { type: Type.ARRAY, items: { type: Type.STRING } },
                recommendedOrientation: { type: Type.STRING },
              },
              required: ['caseCode', 'title', 'situation', 'questions', 'analysisElements', 'recommendedOrientation'],
            },
          },
          keyTakeaways: { type: Type.ARRAY, items: { type: Type.STRING } },
          resourceLabels: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          'title',
          'introduction',
          'objectives',
          'detailedContent',
          'definitions',
          'practicalExamples',
          'caseStudies',
          'keyTakeaways',
          'resourceLabels',
        ],
      };

      const structurePrompt = `Construis la version complète et structurée du Module ${moduleNumber} (« ${moduleTitle} », Jour ${dayNumber}, ${body.axisName || ''}) en français clair, pédagogique et accessible aux apprenants communautaires, en exploitant strictement les contenus extraits ci-dessous.

[MATIÈRE EXTRAITE (RECHERCHE INTERNET, URLS ET FICHIERS)]
${searchNotes.slice(0, 22000)}

[FICHIERS ET URLS SOURCES]
${extractedSources.map((s) => `- ${s.title}${s.uri ? ` (${s.uri})` : ''}`).join('\n') || 'Aucun'}

CONSIGNES STRICTES :
- Reste fidèle au thème du Module ${moduleNumber} (« ${moduleTitle} »).
- Propose 3 à 4 sections détaillées bien structurées, 3 à 5 définitions simples, 2 exemples pratiques réalistes, 1 à 2 études de cas avec repères d'analyse et orientation vers des structures de protection, et 4 à 6 points essentiels à retenir.
- N'inclus AUCUN outil payant ni jargon technique compliqué pour les apprenants : privilégie uniquement les réflexes simples et les outils gratuits sur smartphone.`;

      const pass2Response = await callGeminiWithBackoff(() =>
        ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: structurePrompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: moduleBuildSchema,
          },
        })
      );

      const built = JSON.parse((pass2Response.text || '{}').trim()) as Record<string, unknown>;

      res.json({
        builtModule: {
          title: String(built.title || moduleTitle),
          introduction: String(built.introduction || body.existingIntroduction || ''),
          objectives: Array.isArray(built.objectives) ? built.objectives : [],
          detailedContent: Array.isArray(built.detailedContent) ? built.detailedContent : [],
          definitions: Array.isArray(built.definitions) ? built.definitions : [],
          practicalExamples: Array.isArray(built.practicalExamples) ? built.practicalExamples : [],
          caseStudies: Array.isArray(built.caseStudies) ? built.caseStudies : [],
          keyTakeaways: Array.isArray(built.keyTakeaways) ? built.keyTakeaways : [],
          resourceLabels: Array.isArray(built.resourceLabels) ? built.resourceLabels : [],
        },
        extractedSources: extractedSources.slice(0, 20),
        searchQueriesUsed,
        generatedAt: new Date().toISOString(),
      });
    } catch (error) {
      sendGeminiErrorResponse(res, error, '/api/training/extract-and-build');
    }
  });

  // Protected Journal d'actualités Auto-Draft Endpoint (URL, File or Text -> Migration Vigilance Journalistic Structure)
  app.post('/api/actualites/auto-draft', verifyFirebaseBearerToken, async (req: AuthedRequest, res: Response) => {
    try {
      const uid = req.authUser!.uid;
      if (!checkRateLimit(`actualites-draft:${uid}`, 20, 60_000)) {
        res.status(429).json({ error: 'Limite d’auto-rédaction atteinte pour cette minute. Veuillez patienter.' });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({ error: 'Clé API Gemini non configurée côté serveur.' });
        return;
      }

      const body = req.body as {
        mode?: 'url' | 'file' | 'text';
        sourceUrl?: string;
        fileName?: string;
        extractedText?: string;
        rawText?: string;
        inlineFile?: { mimeType: string; base64Data: string };
      };

      const mode = body.mode === 'url' || body.mode === 'file' || body.mode === 'text' ? body.mode : 'text';
      const rawUrlInput = (body.sourceUrl || '').trim();
      const fileName = (body.fileName || '').trim().slice(0, 180);
      const extractedText = (body.extractedText || '').trim().slice(0, 20000);
      const rawText = (body.rawText || '').trim().slice(0, 20000);
      const hasInline = Boolean(
        body.inlineFile?.base64Data &&
          ['image/jpeg', 'image/png', 'application/pdf'].includes(body.inlineFile.mimeType)
      );

      let safeUrl = '';
      let fetchedPage: { url: string; title: string; excerpt: string; ok: boolean } | null = null;
      if (mode === 'url') {
        const urls = extractSafeUrls('', rawUrlInput);
        if (urls.length === 0) {
          res.status(400).json({ error: 'Veuillez saisir un lien HTTP/HTTPS public valide.' });
          return;
        }
        safeUrl = urls[0];
        fetchedPage = await fetchSafeOnlinePageText(safeUrl);
      } else if (mode === 'file') {
        if (!extractedText && !hasInline) {
          res.status(400).json({ error: 'Aucun contenu exploitable trouvé dans le fichier importé.' });
          return;
        }
      } else {
        if (rawText.length < 15) {
          res.status(400).json({ error: 'Veuillez saisir au moins 15 caractères de texte source à rédiger.' });
          return;
        }
      }

      const additionalUrls = extractSafeUrls(`${extractedText}\n${rawText}`, safeUrl || undefined);
      let sourceContextBlock = '';
      if (mode === 'url' && fetchedPage) {
        sourceContextBlock = `[LIEN PUBLICATION FOURNI]\nURL : ${fetchedPage.url}\nTitre détecté : ${fetchedPage.title}\nStatut lecture directe : ${fetchedPage.ok ? 'OK' : 'Accès partiel'}\nContenu extrait :\n${fetchedPage.excerpt}`;
      } else if (mode === 'file') {
        sourceContextBlock = `[FICHIER IMPORTÉ]\nNom du fichier : ${fileName || 'Document importé'}\nContenu texte extrait :\n${extractedText || '(Voir document PDF/Image joint)'}`;
      } else {
        sourceContextBlock = `[TEXTE BRUT SAISI]\n${rawText}`;
      }

      const defaultSourceHint =
        mode === 'url'
          ? (() => {
              try {
                return `${fetchedPage?.title && fetchedPage.title !== safeUrl ? `${fetchedPage.title} — ` : ''}${new URL(safeUrl).hostname} (${safeUrl})`;
              } catch {
                return safeUrl;
              }
            })()
          : mode === 'file'
          ? `Document transmis : ${fileName || 'Fichier analysé'}`
          : additionalUrls.length > 0
          ? `Ressource textuelle et liens cités (${additionalUrls.join(', ')})`
          : 'Ressource documentaire / témoignage saisi par la rédaction';

      const prompt = `Tu es le rédacteur en chef du Journal d'actualités de l'observatoire MIGRATION VIGILANCE (prévention contre l'exploitation moderne, la traite des personnes, le trafic de migrants et les dangers de la migration irrégulière).

À partir STRICTEMENT de la ressource fournie ci-dessous (sans inventer de faits, dates ou sources absents ; en mode URL, tu peux utiliser Google Search pour vérifier les éléments publics authentiques de la page si son accès direct était partiel), rédige un article journalistique structuré spécifique à MIGRATION VIGILANCE.

${sourceContextBlock}

STRUCTURE JOURNALISTIQUE OBLIGATOIRE DU CHAMP "articleBody" (en français clair, professionnel et humain) :
1. Commence IMPÉRATIVEMENT par la rubrique en tête d'article :
SOURCES RÉELLES (DÉBUT D'ARTICLE) : [nom exact du média/organisme/document + URL réelle complète si existante]
2. CHAPEAU : Résumé accrocheur et factuel en 2 à 3 phrases (Qui ? Quoi ? Où ? Quand ?).
3. FAITS & CONTEXTE : Exposé rigoureux et vérifié des informations contenues dans la ressource fournie.
4. ANGLE MIGRATION VIGILANCE · SIGNAUX D'ALERTE & ANALYSE : Mise en perspective spécifique à l'observatoire (risques de fraude documentaire, promesses abusives, exploitation par le travail, filières irrégulières, cadres juridiques ou dispositifs d'alerte).
5. PRÉVENTION & RECOMMANDATIONS : Conseils concrets de prudence et d'orientation pour les citoyens, candidats à la mobilité et partenaires communautaires.
6. Termine IMPÉRATIVEMENT en pied d'article par la rubrique :
SOURCES RÉELLES & RÉFÉRENCES (FIN D'ARTICLE) : [rappel exact des sources réelles exploitées, URLs, auteurs ou documents].

CHAMPS MÉTADONNÉES ATTENDUS :
- topic : choisis EXCLUSIVEMENT une valeur parmi : "Exploitation moderne", "Traite des personnes", "Trafic de migrants", "Migration irrégulière", "Politiques migratoires", "Alerte documentaire".
- suggestedCategory : choisis EXCLUSIVEMENT une valeur parmi : "exploitation_moderne_tentative", "migration_irreguliere_tentative", "exploitation_moderne_victime", "migration_irreguliere_victime".
- publishedDate : format AAAA-MM-JJ (utilise la date du jour ${new Date().toISOString().slice(0, 10)} si non précisée dans la ressource).
- sourceName : nom court et réel de la source (max 150 caractères).
- sourceUrl : URL réelle de la publication si disponible (sinon "https://").
- country : pays ou zone principale concernée (max 75 caractères).`;

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
      if (hasInline && body.inlineFile) {
        parts.push({
          inlineData: {
            mimeType: body.inlineFile.mimeType,
            data: body.inlineFile.base64Data,
          },
        });
      }
      parts.push({ text: prompt });

      const draftSchema = {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          sourceName: { type: Type.STRING },
          sourceUrl: { type: Type.STRING },
          publishedDate: { type: Type.STRING },
          topic: { type: Type.STRING },
          country: { type: Type.STRING },
          suggestedCategory: { type: Type.STRING },
          articleBody: { type: Type.STRING },
        },
        required: [
          'title',
          'sourceName',
          'sourceUrl',
          'publishedDate',
          'topic',
          'country',
          'suggestedCategory',
          'articleBody',
        ],
      };

      let groundingNotes = '';
      const discoveredUrls = new Set<string>(additionalUrls);
      if (mode === 'url') {
        try {
          const searchResp = await callGeminiWithBackoff(() =>
            ai.models.generateContent({
              model: 'gemini-4-hydrogen',
              contents: `Consulte et résume fidèlement les faits, la date, l'organisme émetteur et les références exactes de cette publication : ${safeUrl}. Contexte déjà récupéré : ${fetchedPage?.excerpt?.slice(0, 1500) || 'aucun'}`,
              config: {
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
                tools: [{ googleSearch: {} }],
              },
            })
          );
          groundingNotes = (searchResp.text || '').trim().slice(0, 8000);
          const chunks = searchResp.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
          for (const ch of chunks) {
            if (ch.web?.uri) discoveredUrls.add(ch.web.uri);
          }
        } catch {
          // Proceed cleanly with fetchedPage / direct input
        }
      }

      if (groundingNotes) {
        parts.push({
          text: `\n[INFORMATIONS COMPLÉMENTAIRES EXTRAITES EN LIGNE]\n${groundingNotes}\nURLs réelles relevées : ${Array.from(discoveredUrls).join(', ')}`,
        });
      }

      const response = await callGeminiWithBackoff(() =>
        ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: { parts },
          config: {
            responseMimeType: 'application/json',
            responseSchema: draftSchema,
          },
        })
      );

      const rawParsed = JSON.parse((response.text || '{}').trim()) as Record<string, string>;

      const validTopics = [
        'Exploitation moderne',
        'Traite des personnes',
        'Trafic de migrants',
        'Migration irrégulière',
        'Politiques migratoires',
        'Alerte documentaire',
      ];
      const validCategories = [
        'exploitation_moderne_tentative',
        'migration_irreguliere_tentative',
        'exploitation_moderne_victime',
        'migration_irreguliere_victime',
      ];

      const chosenTopic = validTopics.includes(rawParsed.topic) ? rawParsed.topic : 'Exploitation moderne';
      const chosenCategory = validCategories.includes(rawParsed.suggestedCategory)
        ? rawParsed.suggestedCategory
        : 'exploitation_moderne_tentative';
      const resolvedUrl = (safeUrl || rawParsed.sourceUrl || additionalUrls[0] || 'https://').trim().slice(0, 490);
      const resolvedSourceName = (
        rawParsed.sourceName ||
        (mode === 'url' && safeUrl ? new URL(safeUrl).hostname : fileName || 'Source vérifiée')
      )
        .trim()
        .slice(0, 155);
      const resolvedDate = /^\d{4}-\d{2}-\d{2}$/.test((rawParsed.publishedDate || '').trim())
        ? rawParsed.publishedDate.trim()
        : new Date().toISOString().slice(0, 10);

      let articleBody = (rawParsed.articleBody || '').trim();
      const sourceSignature = `${resolvedSourceName}${resolvedUrl && resolvedUrl !== 'https://' ? ` (${resolvedUrl})` : ''}${
        discoveredUrls.size > 1 ? ` · Références associées : ${Array.from(discoveredUrls).slice(0, 4).join(' | ')}` : ''
      } — ${defaultSourceHint}`;

      if (!/^SOURCES?\s+R[ÉE]ELLES/i.test(articleBody)) {
        articleBody = `SOURCES RÉELLES (DÉBUT D’ARTICLE) : ${sourceSignature}\n\n${articleBody}`;
      }
      if (!/SOURCES?\s+R[ÉE]ELLES[\s\S]{0,120}(FIN|R[ÉE]F[ÉE]RENCES)/i.test(articleBody.slice(-500))) {
        articleBody = `${articleBody}\n\nSOURCES RÉELLES & RÉFÉRENCES (FIN D’ARTICLE) : ${sourceSignature}`;
      }

      res.json({
        draft: {
          title: (rawParsed.title || fetchedPage?.title || fileName || 'Actualité Migration Vigilance').trim().slice(0, 235),
          sourceName: resolvedSourceName,
          sourceUrl: resolvedUrl || 'https://',
          publishedDate: resolvedDate,
          topic: chosenTopic,
          country: (rawParsed.country || 'International').trim().slice(0, 75),
          suggestedCategory: chosenCategory,
          summary: articleBody.slice(0, 11800),
          realSourcesUsed: Array.from(discoveredUrls),
        },
        disclaimer: MANDATORY_AI_DISCLAIMER,
      });
    } catch (error) {
      sendGeminiErrorResponse(res, error, '/api/actualites/auto-draft');
    }
  });

  // Training Lab Proposal Analyzer (files, links, texts — clues across all categories + automatic off-topic rejection)
  app.post('/api/training/lab-analyze', async (req: Request, res: Response) => {
    try {
      const clientKey = req.ip || 'lab';
      if (!checkRateLimit(`lab-analyze:${clientKey}`, 25, 60_000)) {
        res.status(429).json({ error: 'Trop de requêtes dans le laboratoire. Patientez quelques instants.' });
        return;
      }

      const body = req.body as {
        title?: string;
        category?: string;
        indicatorLabels?: string[];
        rawText?: string;
        url?: string;
        fileName?: string;
        inlineFile?: { mimeType: string; base64Data: string };
      };

      const rawText = (body.rawText || '').trim().slice(0, 18000);
      const urlVal = (body.url || '').trim().slice(0, 500);
      const hasInline = Boolean(
        body.inlineFile?.base64Data &&
          ['image/jpeg', 'image/png', 'application/pdf'].includes(body.inlineFile.mimeType)
      );

      const preCheck = validateAnalysisRelevance({
        title: body.title || body.fileName || '',
        categoryLabel: body.category || '',
        indicatorLabels: body.indicatorLabels || [],
        rawText,
        url: urlVal,
        hasBinaryAttachment: hasInline,
      });

      if (!preCheck.valid) {
        res.status(422).json({ error: preCheck.reason, rejectedOffTopic: true });
        return;
      }

      const detEntities = extractDeterministicEntities(`${rawText}\n${urlVal}`, {
        websiteUrl: urlVal || undefined,
      });

      if (!process.env.GEMINI_API_KEY) {
        res.json({
          extractedText: rawText,
          extractedEntities: detEntities,
          warningSignals: [],
          simpleSummary: 'Analyse locale effectuée. Utilisez les touches de recherche directe devant chaque indice pour vérifier leur existence.',
        });
        return;
      }

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
      if (hasInline && body.inlineFile) {
        parts.push({
          inlineData: {
            mimeType: body.inlineFile.mimeType,
            data: body.inlineFile.base64Data,
          },
        });
      }

      parts.push({
        text: `Tu aides un apprenant dans le laboratoire pédagogique Migration Vigilance.
Titre de l'analyse : ${body.title || 'Proposition à vérifier'}
Catégorie : ${body.category || 'Toutes catégories'}
Indicateurs ciblés : ${(body.indicatorLabels || []).join(', ') || 'Tous indicateurs'}

1) Si le document/image/texte/lien n'a AUCUN rapport avec la migration, les visas, l'emploi, les études/bourses, les paiements de voyage ou les indicateurs/titre choisis (ex: recette de cuisine, sport, devoir de maths, divertissement, spam), mets isOffTopic=true et explique simplement pourquoi dans offTopicReason.
2) Sinon, extrais fidèlement (sans rien inventer) tous les éléments concrets à vérifier dans la proposition (organisations, noms de personnes, e-mails, téléphones, sites web, réseaux sociaux, adresses physiques, pays, identifiants/références, mentions financières/frais, dates/délais) et liste les signaux d'alerte concrets dans warningSignals (ex: demande d'argent anticipée, visa garanti, messagerie gratuite, urgence artificielle).
3) Rédige simpleSummary en français très simple et concret (2-3 phrases faciles à comprendre).

Contenu soumis :
${rawText || '(Voir pièce jointe)'}
${urlVal ? `\nLien fourni : ${urlVal}` : ''}`,
      });

      const response = await callGeminiWithBackoff(() =>
        ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: { parts },
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                isOffTopic: { type: Type.BOOLEAN },
                offTopicReason: { type: Type.STRING },
                extractedText: { type: Type.STRING },
                extractedEntities: EXTRACTED_ENTITIES_SCHEMA,
                warningSignals: { type: Type.ARRAY, items: { type: Type.STRING } },
                simpleSummary: { type: Type.STRING },
              },
              required: ['isOffTopic', 'extractedText', 'extractedEntities', 'warningSignals', 'simpleSummary'],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text || '{}').trim());
      const combinedText = `${rawText}\n${parsed.extractedText || ''}`.trim();

      if (parsed.isOffTopic) {
        res.status(422).json({
          error:
            parsed.offTopicReason ||
            'Contenu rejeté automatiquement : ce fichier, lien ou texte n’a aucun rapport avec le titre et les indicateurs de vigilance migratoire.',
          rejectedOffTopic: true,
        });
        return;
      }

      const postCheck = validateAnalysisRelevance({
        title: body.title || body.fileName || '',
        categoryLabel: body.category || '',
        indicatorLabels: body.indicatorLabels || [],
        rawText: combinedText,
        url: urlVal,
        hasBinaryAttachment: false,
      });

      if (!postCheck.valid) {
        res.status(422).json({ error: postCheck.reason, rejectedOffTopic: true });
        return;
      }

      const mergedEntities = mergeExtractedEntities(
        extractDeterministicEntities(`${combinedText}\n${urlVal}`, { websiteUrl: urlVal || undefined }),
        parsed.extractedEntities
      );

      res.json({
        extractedText: parsed.extractedText || rawText,
        extractedEntities: mergedEntities,
        warningSignals: Array.isArray(parsed.warningSignals) ? parsed.warningSignals.slice(0, 10) : [],
        simpleSummary: String(parsed.simpleSummary || ''),
      });
    } catch (error) {
      sendGeminiErrorResponse(res, error, '/api/training/lab-analyze');
    }
  });

  // Public Training Module Audio MP3 Synthesis (<= 4 min cached WAV -> MP3)
  // Custom Ivorian Female & Male TTS Voice Models (gemini-3.8-flash-tts + v1beta)
  const IVORIAN_SERVER_VOICES: Record<
    string,
    { id: string; label: string; prebuiltVoice: 'Kore' | 'Charon' | 'Zephyr' | 'Fenrir'; style: string }
  > = {
    'aya-f': {
      id: 'aya-f',
      label: 'Aya (Femme · Abidjan)',
      prebuiltVoice: 'Kore',
      style:
        'Natural, warm Ivorian French female voice from Abidjan, Côte d’Ivoire. Authentic West African Francophone accent, gentle melodic Abidjanese intonation, calm reassuring pedagogical pace, natural breathing pauses, human and never robotic.',
    },
    'koffi-m': {
      id: 'koffi-m',
      label: 'Koffi (Homme · Abidjan)',
      prebuiltVoice: 'Charon',
      style:
        'Natural, grounded Ivorian French male voice from Abidjan, Côte d’Ivoire. Rich warm baritone, authentic West African Francophone accent and prosody, steady trustworthy pedagogical tone, clear articulation, never stiff or synthetic.',
    },
    'affoue-f': {
      id: 'affoue-f',
      label: 'Affoué (Femme · Narration)',
      prebuiltVoice: 'Zephyr',
      style:
        'Articulate Ivorian French female narrator and journalist from Côte d’Ivoire. Luminous, poised West African Francophone accent, clear structured diction, warm empathy.',
    },
    'yao-m': {
      id: 'yao-m',
      label: 'Yao (Homme · Dynamique)',
      prebuiltVoice: 'Fenrir',
      style:
        'Expressive Ivorian French male speaker from Côte d’Ivoire. Engaging, friendly West African Francophone rhythm, natural conversational warmth, clear pronunciation.',
    },
  };

  const MAX_TTS_MEMORY_CACHE = 45;
  const ttsMemoryCache = new Map<string, { base64: string; durationSec: number }>();
  const getMemoryTts = (key: string) => {
    const hit = ttsMemoryCache.get(key);
    if (!hit) return undefined;
    ttsMemoryCache.delete(key);
    ttsMemoryCache.set(key, hit);
    return hit;
  };
  const setMemoryTts = (key: string, val: { base64: string; durationSec: number }) => {
    if (ttsMemoryCache.has(key)) ttsMemoryCache.delete(key);
    else if (ttsMemoryCache.size >= MAX_TTS_MEMORY_CACHE) {
      const oldest = ttsMemoryCache.keys().next().value;
      if (oldest) ttsMemoryCache.delete(oldest);
    }
    ttsMemoryCache.set(key, val);
  };

  const computeWavDurationSec = (base64Audio: string, textForFallback: string): number => {
    try {
      const buf = Buffer.from(base64Audio, 'base64');
      if (buf.length >= 44 && buf.toString('ascii', 0, 4) === 'RIFF') {
        const byteRate = buf.readUInt32LE(28);
        const dataSize = buf.readUInt32LE(40);
        if (byteRate > 0 && dataSize > 0) {
          return Math.max(0.5, Number((dataSize / byteRate).toFixed(2)));
        }
        return Math.max(0.5, Number(((buf.length - 44) / 48000).toFixed(2)));
      }
    } catch {
      // fallback below
    }
    const words = textForFallback.trim().split(/\s+/).filter(Boolean).length;
    return Math.max(1, Number((words / 2.4).toFixed(2)));
  };

  const synthesizeIvorianWav = async (scriptText: string, voiceId: string): Promise<string> => {
    const voice = IVORIAN_SERVER_VOICES[voiceId] ?? IVORIAN_SERVER_VOICES['aya-f'];
    const buildTtsRequest = (ttsModel: string) =>
      ttsAi.models.generateContent({
        model: ttsModel,
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: scriptText,
                speechMetadata: {
                  style: voice.style,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: voice.prebuiltVoice },
            },
          },
        },
      });

    let ttsRes;
    try {
      ttsRes = await callGeminiWithBackoff(() => buildTtsRequest('gemini-3.8-flash-tts'));
    } catch {
      ttsRes = await callGeminiWithBackoff(() => buildTtsRequest('gemini-3.8-flash-lite-tts'));
    }

    const base64Audio = ttsRes.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      throw new Error('Flux audio vide renvoyé par le synthétiseur.');
    }
    return base64Audio;
  };

  function convertWavBufferToMp3Buffer(wavBuf: Buffer): Buffer {
    if (wavBuf.length < 44 || wavBuf.toString('ascii', 0, 4) !== 'RIFF') {
      throw new Error('Flux audio WAV invalide renvoyé par le synthétiseur.');
    }

    let channels = 1;
    let sampleRate = 24000;
    let dataOffset = 44;
    let dataSize = wavBuf.length - 44;

    let offset = 12;
    while (offset + 8 <= wavBuf.length) {
      const chunkId = wavBuf.toString('ascii', offset, offset + 4);
      const chunkSize = wavBuf.readUInt32LE(offset + 4);
      const chunkDataStart = offset + 8;
      if (chunkId === 'fmt ' && chunkSize >= 16 && chunkDataStart + 16 <= wavBuf.length) {
        channels = wavBuf.readUInt16LE(chunkDataStart + 2) || 1;
        sampleRate = wavBuf.readUInt32LE(chunkDataStart + 4) || 24000;
      } else if (chunkId === 'data') {
        dataOffset = chunkDataStart;
        dataSize = Math.min(chunkSize, wavBuf.length - chunkDataStart);
        break;
      }
      offset = chunkDataStart + chunkSize + (chunkSize % 2);
    }

    const sampleCount = Math.floor(dataSize / 2);
    const alignedPcm = Buffer.from(wavBuf.subarray(dataOffset, dataOffset + sampleCount * 2));
    const samples = new Int16Array(alignedPcm.buffer, alignedPcm.byteOffset, sampleCount);

    const encoder = new Mp3Encoder(channels, sampleRate, 96);
    const mp3Chunks: Uint8Array[] = [];
    const blockSize = 1152 * channels;

    if (channels === 1) {
      for (let i = 0; i < samples.length; i += blockSize) {
        const slice = samples.subarray(i, i + blockSize);
        const mp3buf = encoder.encodeBuffer(slice);
        if (mp3buf.length > 0) mp3Chunks.push(mp3buf);
      }
    } else {
      const left = new Int16Array(1152);
      const right = new Int16Array(1152);
      for (let i = 0; i < samples.length; i += 1152 * 2) {
        const frames = Math.min(1152, Math.floor((samples.length - i) / 2));
        for (let f = 0; f < frames; f += 1) {
          left[f] = samples[i + f * 2];
          right[f] = samples[i + f * 2 + 1];
        }
        const mp3buf = encoder.encodeBuffer(left.subarray(0, frames), right.subarray(0, frames));
        if (mp3buf.length > 0) mp3Chunks.push(mp3buf);
      }
    }

    const endBuf = encoder.flush();
    if (endBuf.length > 0) mp3Chunks.push(endBuf);

    return Buffer.concat(mp3Chunks.map((c) => Buffer.from(c)));
  }

  // Public Training Module Audio Synthesis (Authentic Ivorian Voices -> Pure-JS Playable MP3, zero pop-up chime)
  const audioInFlight = new Map<string, Promise<string>>();

  async function ensureModuleMp3File(
    modNum: number,
    rawVoiceIdInput?: string
  ): Promise<{ mp3Path: string; voice: (typeof IVORIAN_SERVER_VOICES)[string] }> {
    const mod = DEFAULT_TRAINING_MODULES.find((m) => m.moduleNumber === modNum);
    if (!mod) {
      throw new PortalStoreError('Module de formation introuvable.', 404);
    }

    const defaultVoiceForMod = modNum % 2 === 1 ? 'aya-f' : 'koffi-m';
    const rawVoiceId =
      typeof rawVoiceIdInput === 'string' && IVORIAN_SERVER_VOICES[rawVoiceIdInput]
        ? rawVoiceIdInput
        : defaultVoiceForMod;
    const voice = IVORIAN_SERVER_VOICES[rawVoiceId] ?? IVORIAN_SERVER_VOICES[defaultVoiceForMod];

    const audioDir = '/tmp/mv_training_audio';
    fs.mkdirSync(audioDir, { recursive: true });
    const mp3FileName = `mod_${String(modNum).padStart(2, '0')}_v6_${voice.id}.mp3`;
    const mp3Path = path.join(audioDir, mp3FileName);

    if (fs.existsSync(mp3Path) && fs.statSync(mp3Path).size > 1000) {
      return { mp3Path, voice };
    }

    if (!process.env.GEMINI_API_KEY) {
      throw new PortalStoreError(
        'Clé API Gemini non configurée côté serveur pour la synthèse vocale.',
        503
      );
    }

    const flightKey = `${modNum}:${voice.id}:mp3v6`;
    let job = audioInFlight.get(flightKey);
    if (!job) {
      job = (async () => {
        const scriptText = (
          mod.audioScript ||
          `Module ${mod.moduleNumber} : ${mod.title}. ${mod.introduction} Points essentiels : ${mod.keyTakeaways.join('. ')}.`
        ).slice(0, 3200);

        const base64Audio = await synthesizeIvorianWav(scriptText, voice.id);
        const wavBuffer = Buffer.from(base64Audio, 'base64');
        const mp3Buffer = convertWavBufferToMp3Buffer(wavBuffer);
        const tmpMp3Path = path.join(audioDir, `tmp_mod_${modNum}_${voice.id}_${Date.now()}.mp3`);
        fs.writeFileSync(tmpMp3Path, mp3Buffer);
        fs.renameSync(tmpMp3Path, mp3Path);
        return mp3Path;
      })();
      audioInFlight.set(flightKey, job);
    }

    try {
      const finalPath = await job;
      return { mp3Path: finalPath, voice };
    } finally {
      audioInFlight.delete(flightKey);
    }
  }

  app.get('/api/training/module-audio/:moduleNumber', async (req: Request, res: Response) => {
    try {
      const modNum = Number(req.params.moduleNumber);
      if (!Number.isInteger(modNum) || modNum < 1 || modNum > 18) {
        res.status(400).json({ error: 'Numéro de module invalide (attendu : 1 à 18).' });
        return;
      }

      const rawVoiceId = typeof req.query.voiceId === 'string' ? req.query.voiceId : undefined;
      const isDownload = req.query.download === '1';

      const { mp3Path } = await ensureModuleMp3File(modNum, rawVoiceId);
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      if (isDownload) {
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="Migration_Vigilance_Module_${modNum}.mp3"`
        );
      }
      res.sendFile(mp3Path);
    } catch (error) {
      if (error instanceof PortalStoreError) {
        res.status(error.status).json({ error: error.message });
        return;
      }
      sendGeminiErrorResponse(res, error, '/api/training/module-audio');
    }
  });

  // Training Module Synchronized Video MP4 Export (H.264 + AAC playable offline)
  app.post('/api/training/module-video/:moduleNumber', async (req: Request, res: Response) => {
    const modNum = Number(req.params.moduleNumber);
    if (!Number.isInteger(modNum) || modNum < 1 || modNum > 18) {
      res.status(400).json({ error: 'Numéro de module invalide (attendu : 1 à 18).' });
      return;
    }

    const body = (req.body || {}) as {
      orientation?: string;
      voiceId?: string;
      slides?: Array<{ jpegBase64?: string; durationSec?: number }>;
    };
    const orientation = body.orientation === 'portrait' ? 'portrait' : 'landscape';
    const slides = Array.isArray(body.slides) ? body.slides : [];
    if (slides.length === 0 || slides.length > 200) {
      res.status(400).json({ error: 'Nombre de diapositives vidéo invalide (1 à 200).' });
      return;
    }

    let tempDir = '';
    const cleanupDir = () => {
      if (tempDir && fs.existsSync(tempDir)) {
        try {
          fs.rmSync(tempDir, { recursive: true, force: true });
        } catch {
          // ignore cleanup failure
        }
      }
    };

    try {
      const { mp3Path } = await ensureModuleMp3File(
        modNum,
        typeof body.voiceId === 'string' ? body.voiceId : undefined
      );

      const baseVideoDir = '/tmp/mv_training_video';
      fs.mkdirSync(baseVideoDir, { recursive: true });
      tempDir = path.join(baseVideoDir, `job_${modNum}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`);
      fs.mkdirSync(tempDir, { recursive: true });

      const concatLines: string[] = [];
      let lastSlideFilename = '';
      for (let i = 0; i < slides.length; i += 1) {
        const s = slides[i];
        const rawB64 = String(s?.jpegBase64 || '').replace(/^data:image\/\w+;base64,/, '');
        if (!rawB64) {
          throw new PortalStoreError(`Image manquante pour la séquence ${i + 1}.`, 400);
        }
        const dur = Math.max(0.8, Math.min(180, Number(s?.durationSec) || 4));
        const filename = `s${String(i).padStart(3, '0')}.jpg`;
        fs.writeFileSync(path.join(tempDir, filename), Buffer.from(rawB64, 'base64'));
        concatLines.push(`file '${filename}'`);
        concatLines.push(`duration ${dur.toFixed(2)}`);
        lastSlideFilename = filename;
      }
      // FFmpeg concat demuxer requires repeating the final file line so the last slide holds cleanly
      if (lastSlideFilename) {
        concatLines.push(`file '${lastSlideFilename}'`);
      }

      const concatPath = path.join(tempDir, 'concat.txt');
      fs.writeFileSync(concatPath, concatLines.join('\n'), 'utf-8');

      const outMp4Path = path.join(tempDir, 'out.mp4');
      await new Promise<void>((resolve, reject) => {
        const ff = spawn('ffmpeg', [
          '-y',
          '-f',
          'concat',
          '-safe',
          '0',
          '-i',
          concatPath,
          '-i',
          mp3Path,
          '-vf',
          'scale=trunc(iw/2)*2:trunc(ih/2)*2,fps=12,format=yuv420p',
          '-c:v',
          'libx264',
          '-preset',
          'veryfast',
          '-tune',
          'stillimage',
          '-vsync',
          'cfr',
          '-c:a',
          'aac',
          '-b:a',
          '128k',
          '-movflags',
          '+faststart',
          '-shortest',
          outMp4Path,
        ]);

        let stderrLog = '';
        ff.stderr.on('data', (chunk) => {
          stderrLog += String(chunk);
        });
        ff.on('error', (err) => reject(err));
        ff.on('close', (code) => {
          if (code === 0 && fs.existsSync(outMp4Path) && fs.statSync(outMp4Path).size > 1000) {
            resolve();
          } else {
            reject(new Error(`FFmpeg exit code ${code}: ${stderrLog.slice(-400)}`));
          }
        });
      });

      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="Migration_Vigilance_Module_${modNum}_${orientation}.mp4"`
      );
      res.on('close', cleanupDir);
      res.sendFile(outMp4Path, (err) => {
        if (err) cleanupDir();
        else cleanupDir();
      });
    } catch (error) {
      cleanupDir();
      if (error instanceof PortalStoreError) {
        res.status(error.status).json({ error: error.message });
        return;
      }
      sendGeminiErrorResponse(res, error, '/api/training/module-video');
    }
  });

  // Custom Ivorian Voice TTS Endpoint for reading any text/fiche/dossier with locked voice
  app.post('/api/tts/ivorian', async (req: Request, res: Response) => {
    try {
      const body = req.body as { text?: string; voiceId?: string };
      const text = typeof body.text === 'string' ? body.text.trim() : '';
      const rawVoiceId = typeof body.voiceId === 'string' ? body.voiceId : 'aya-f';
      const voice = IVORIAN_SERVER_VOICES[rawVoiceId] ?? IVORIAN_SERVER_VOICES['aya-f'];

      if (!text) {
        res.status(400).json({ error: 'Veuillez fournir un texte à lire.' });
        return;
      }
      if (text.length > 3200) {
        res.status(400).json({ error: 'Le texte dépasse la limite de 3 200 caractères.' });
        return;
      }

      const cacheKey = crypto.createHash('sha256').update(`${voice.id}|${text}`).digest('hex');
      const cached = getMemoryTts(cacheKey);
      if (cached) {
        res.json({
          audioBase64: cached.base64,
          mimeType: 'audio/wav',
          voiceId: voice.id,
          voiceName: voice.label,
          durationSec: cached.durationSec,
          cached: true,
        });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error: 'Clé API Gemini non configurée côté serveur pour la synthèse vocale.',
        });
        return;
      }

      const base64Audio = await synthesizeIvorianWav(text, voice.id);
      const durationSec = computeWavDurationSec(base64Audio, text);
      setMemoryTts(cacheKey, { base64: base64Audio, durationSec });

      res.json({
        audioBase64: base64Audio,
        mimeType: 'audio/wav',
        voiceId: voice.id,
        voiceName: voice.label,
        durationSec,
        cached: false,
      });
    } catch (error) {
      sendGeminiErrorResponse(res, error, '/api/tts/ivorian');
    }
  });

  // Protected email notification dispatch route (requires configured NOTIFICATION_WEBHOOK_URL)
  app.post('/api/notifications/email', verifyFirebaseBearerToken, async (req: AuthedRequest, res: Response) => {
    try {
      const webhookUrl = process.env.NOTIFICATION_WEBHOOK_URL?.trim();
      if (!webhookUrl) {
        res.status(200).json({
          dispatched: false,
          reason: 'Relais e-mail externe non configuré (variable NOTIFICATION_WEBHOOK_URL absente). La notification interne Firestore a été enregistrée.',
        });
        return;
      }

      // Validate webhook URL to prevent SSRF
      let parsedUrl: URL;
      try {
        parsedUrl = new URL(webhookUrl);
      } catch {
        res.status(400).json({ error: 'URL de relais de notification invalide.' });
        return;
      }
      if (parsedUrl.protocol !== 'https:') {
        res.status(400).json({ error: 'Le relais de notification doit utiliser HTTPS.' });
        return;
      }

      const { title, message, targetRole, priority } = req.body as {
        title?: string;
        message?: string;
        targetRole?: string;
        priority?: string;
      };

      const relayRes = await fetch(parsedUrl.toString(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'MIGRATION_VIGILANCE',
          title,
          message,
          targetRole,
          priority,
          triggeredBy: req.authUser?.email,
          timestamp: new Date().toISOString(),
        }),
      });

      res.json({ dispatched: relayRes.ok, status: relayRes.status });
    } catch (error) {
      console.error('Erreur relais email:', error);
      res.status(502).json({ error: 'Échec de l’envoi au relais e-mail externe.' });
    }
  });

  // =========================================================
  // API PORTAIL APPRENANTS, ADMIN PAR CODE 6 CHIFFRES & SONDAGES
  // =========================================================

  app.post('/api/portal/learners/register', (req: Request, res: Response) => {
    try {
      const clientIp = req.ip || 'unknown';
      if (!checkRateLimit(`lrn-reg:${clientIp}`, 30, 60_000)) {
        res.status(429).json({ error: 'Trop de tentatives. Patientez quelques instants.' });
        return;
      }
      const result = registerOrRecognizeLearner(req.body || {});
      res.json(result);
    } catch (err) {
      handlePortalError(res, err);
    }
  });

  app.post('/api/portal/learners/reconnect', (req: Request, res: Response) => {
    try {
      const clientIp = req.ip || 'unknown';
      if (!checkRateLimit(`lrn-rec:${clientIp}`, 40, 60_000)) {
        res.status(429).json({ error: 'Trop de tentatives. Patientez quelques instants.' });
        return;
      }
      const result = reconnectLearnerByName(req.body || {});
      res.json(result);
    } catch (err) {
      handlePortalError(res, err);
    }
  });

  app.get('/api/portal/learners/me', verifyLearnerBearerToken, (req: PortalAuthedRequest, res: Response) => {
    const learner = getLearnerById(req.portalLearnerId!);
    if (!learner) {
      res.status(404).json({ error: 'Compte apprenant introuvable.' });
      return;
    }
    res.json({ learner });
  });

  app.post('/api/portal/learners/progress', verifyLearnerBearerToken, (req: PortalAuthedRequest, res: Response) => {
    try {
      const modNum = Number((req.body as { moduleNumber?: number })?.moduleNumber);
      if (!Number.isInteger(modNum) || modNum < 1 || modNum > 18) {
        res.status(400).json({ error: 'Numéro de module invalide.' });
        return;
      }
      const learner = recordLearnerProgress(req.portalLearnerId!, modNum);
      res.json({ learner });
    } catch (err) {
      handlePortalError(res, err);
    }
  });

  app.get('/api/portal/learners/surveys/pending', verifyLearnerBearerToken, (req: PortalAuthedRequest, res: Response) => {
    try {
      const surveys = getPendingSurveysForLearner(req.portalLearnerId!);
      res.json({ surveys });
    } catch (err) {
      handlePortalError(res, err);
    }
  });

  app.post('/api/portal/surveys/:surveyId/respond', verifyLearnerBearerToken, (req: PortalAuthedRequest, res: Response) => {
    try {
      const answers = (req.body as { answers?: Array<{ questionId: string; answer: string }> })?.answers || [];
      const response = submitLearnerSurveyResponse(req.params.surveyId, req.portalLearnerId!, answers);
      res.json({ response });
    } catch (err) {
      handlePortalError(res, err);
    }
  });

  app.post('/api/portal/admins/request', (req: Request, res: Response) => {
    try {
      const clientIp = req.ip || 'unknown';
      if (!checkRateLimit(`adm-req:${clientIp}`, 20, 60_000)) {
        res.status(429).json({ error: 'Trop de demandes. Veuillez patienter.' });
        return;
      }
      const request = submitAdminAccessRequest(req.body || {});
      res.json({ request });
    } catch (err) {
      handlePortalError(res, err);
    }
  });

  app.post('/api/portal/admins/login-code', (req: Request, res: Response) => {
    try {
      const clientIp = req.ip || 'unknown';
      if (!checkRateLimit(`adm-code:${clientIp}`, 20, 60_000)) {
        res.status(429).json({ error: 'Trop de tentatives de connexion. Patientez une minute.' });
        return;
      }
      const result = loginAdminWithCode(req.body || {});
      res.json(result);
    } catch (err) {
      handlePortalError(res, err);
    }
  });

  app.get('/api/portal/admins/me', verifyAnyAdminBearerToken, (req: PortalAuthedRequest, res: Response) => {
    res.json({ admin: req.portalAdmin });
  });

  app.get('/api/portal/admin/learners', verifyAnyAdminBearerToken, (_req: PortalAuthedRequest, res: Response) => {
    try {
      const learners = listAllLearners();
      res.json({ learners });
    } catch (err) {
      handlePortalError(res, err);
    }
  });

  app.post('/api/portal/admin/learners', verifyAnyAdminBearerToken, (req: PortalAuthedRequest, res: Response) => {
    try {
      const learner = createLearnerByAdmin(req.body || {}, {
        uid: req.portalAdmin!.uid,
        name: req.portalAdmin!.name,
      });
      res.json({ learner });
    } catch (err) {
      handlePortalError(res, err);
    }
  });

  app.post('/api/portal/admin/learners/:id/status', verifyAnyAdminBearerToken, (req: PortalAuthedRequest, res: Response) => {
    try {
      const body = req.body as {
        status?: 'pending' | 'approved' | 'rejected' | 'suspended' | 'removed';
        removalReason?: string;
        adminNotes?: string;
      };
      if (!body.status || !['pending', 'approved', 'rejected', 'suspended', 'removed'].includes(body.status)) {
        res.status(400).json({ error: 'Statut invalide.' });
        return;
      }
      const learner = updateLearnerStatusByAdmin(
        req.params.id,
        body.status,
        { removalReason: body.removalReason, adminNotes: body.adminNotes },
        { uid: req.portalAdmin!.uid, name: req.portalAdmin!.name }
      );
      res.json({ learner });
    } catch (err) {
      handlePortalError(res, err);
    }
  });

  app.patch('/api/portal/admin/learners/:id', verifyAnyAdminBearerToken, (req: PortalAuthedRequest, res: Response) => {
    try {
      const learner = updateLearnerDetailsByAdmin(req.params.id, req.body || {});
      res.json({ learner });
    } catch (err) {
      handlePortalError(res, err);
    }
  });

  app.delete('/api/portal/admin/learners/:id', verifyAnyAdminBearerToken, (req: PortalAuthedRequest, res: Response) => {
    try {
      deleteLearnerByAdmin(req.params.id);
      res.json({ ok: true });
    } catch (err) {
      handlePortalError(res, err);
    }
  });

  app.get('/api/portal/admin/requests', verifyAnyAdminBearerToken, (_req: PortalAuthedRequest, res: Response) => {
    try {
      const requests = listAdminAccessRequests();
      res.json({ requests });
    } catch (err) {
      handlePortalError(res, err);
    }
  });

  app.post('/api/portal/admin/requests/:id/review', verifyAnyAdminBearerToken, (req: PortalAuthedRequest, res: Response) => {
    try {
      const body = req.body as {
        decision?: 'approved' | 'rejected' | 'regenerate_code';
        role?: 'super_admin' | 'director';
      };
      if (!body.decision || !['approved', 'rejected', 'regenerate_code'].includes(body.decision)) {
        res.status(400).json({ error: 'Décision invalide.' });
        return;
      }
      const request = reviewAdminAccessRequest(
        req.params.id,
        body.decision,
        { uid: req.portalAdmin!.uid, name: req.portalAdmin!.name },
        body.role === 'super_admin' ? 'super_admin' : 'director'
      );
      res.json({ request });
    } catch (err) {
      handlePortalError(res, err);
    }
  });

  app.get('/api/portal/admin/surveys', verifyAnyAdminBearerToken, (_req: PortalAuthedRequest, res: Response) => {
    try {
      const surveys = listAllSurveys();
      const responses = listSurveyResponses();
      res.json({ surveys, responses });
    } catch (err) {
      handlePortalError(res, err);
    }
  });

  app.post('/api/portal/admin/surveys', verifyAnyAdminBearerToken, (req: PortalAuthedRequest, res: Response) => {
    try {
      const survey = createOrUpdateSurvey(req.body || {}, {
        uid: req.portalAdmin!.uid,
        name: req.portalAdmin!.name,
      });
      res.json({ survey });
    } catch (err) {
      handlePortalError(res, err);
    }
  });

  app.post('/api/portal/admin/surveys/:id/publish', verifyAnyAdminBearerToken, (req: PortalAuthedRequest, res: Response) => {
    try {
      const published = Boolean((req.body as { published?: boolean })?.published);
      const survey = toggleSurveyPublished(req.params.id, published);
      res.json({ survey });
    } catch (err) {
      handlePortalError(res, err);
    }
  });

  app.delete('/api/portal/admin/surveys/:id', verifyAnyAdminBearerToken, (req: PortalAuthedRequest, res: Response) => {
    try {
      deleteSurveyById(req.params.id);
      res.json({ ok: true });
    } catch (err) {
      handlePortalError(res, err);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use('/src/assets/images', express.static(path.resolve(__dirname, 'src/assets/images')));
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`MIGRATION VIGILANCE server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
