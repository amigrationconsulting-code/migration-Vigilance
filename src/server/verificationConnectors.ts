import dns from 'node:dns/promises';
import net from 'node:net';
import tls from 'node:tls';
import type { VerificationToolResult } from '../types/domain.ts';

function isPrivateIpAddress(ip: string): boolean {
  if (!ip) return true;
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const low = ip.toLowerCase();
    if (low === '::1' || low === '::' || low.startsWith('fe80:') || low.startsWith('fc') || low.startsWith('fd')) {
      return true;
    }
    if (low.startsWith('::ffff:')) {
      return isPrivateIpAddress(low.slice(7));
    }
    return false;
  }
  return true;
}

export async function validatePublicHost(hostname: string): Promise<{ safe: boolean; reason?: string; resolvedIp?: string }> {
  const host = hostname.trim().toLowerCase().replace(/\.$/, '');
  if (!host || host.length > 253) {
    return { safe: false, reason: 'Nom d’hôte vide ou invalide.' };
  }
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal') || host.endsWith('.localhost')) {
    return { safe: false, reason: 'Hôte interne non autorisé.' };
  }
  if (net.isIP(host)) {
    return isPrivateIpAddress(host)
      ? { safe: false, reason: 'Adresse IP privée ou réservée bloquée.' }
      : { safe: true, resolvedIp: host };
  }
  try {
    const lookup = await dns.lookup(host, { all: true });
    if (!lookup.length) {
      return { safe: false, reason: 'Domaine non résolu par DNS.' };
    }
    for (const entry of lookup) {
      if (isPrivateIpAddress(entry.address)) {
        return { safe: false, reason: `Résolution vers une IP privée bloquée (${entry.address}).` };
      }
    }
    return { safe: true, resolvedIp: lookup[0].address };
  } catch {
    return { safe: false, reason: 'Échec de résolution DNS pour ce domaine.' };
  }
}

export function extractApexDomain(host: string): string {
  const clean = host.toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
  const parts = clean.split('.');
  if (parts.length <= 2) return clean;
  // Simple two-level public suffix awareness (e.g. co.uk, com.ci, gouv.ci, org.uk)
  const lastTwo = `${parts[parts.length - 2]}.${parts[parts.length - 1]}`;
  if (/^(co|com|org|gouv|gov|edu|ac|net)\.[a-z]{2}$/i.test(lastTwo) && parts.length >= 3) {
    return parts.slice(-3).join('.');
  }
  return parts.slice(-2).join('.');
}

export async function inspectEmailDomainAndHeaders(params: {
  emailAddress?: string;
  emailHeadersRaw?: string;
}): Promise<VerificationToolResult> {
  const findings: string[] = [];
  const rawEmail = (params.emailAddress || '').trim().toLowerCase();
  const rawHeaders = (params.emailHeadersRaw || '').trim();

  if (!rawEmail && !rawHeaders) {
    return {
      toolId: 'dns_email',
      toolName: 'Inspection DNS Mail & En-têtes (MX / SPF / DKIM / DMARC)',
      status: 'non_applicable',
      summary: 'Aucune adresse e-mail ni en-tête SMTP soumis.',
      findings: [],
      references: [],
    };
  }

  let domain = '';
  if (rawEmail.includes('@')) {
    domain = rawEmail.split('@').pop() || '';
  }

  // Parse headers if provided
  if (rawHeaders) {
    const fromMatch = rawHeaders.match(/^From:\s*(.+)$/im);
    const returnPathMatch = rawHeaders.match(/^Return-Path:\s*(.+)$/im);
    const replyToMatch = rawHeaders.match(/^Reply-To:\s*(.+)$/im);
    const authResMatch = rawHeaders.match(/^Authentication-Results:\s*([\s\S]{1,400}?)(?=\r?\n[A-Za-z-]+:|$)/im);
    const dkimSigMatch = rawHeaders.match(/^DKIM-Signature:/im);
    const receivedMatches = rawHeaders.match(/^Received:/gim);

    const extractDom = (line?: string) => {
      const m = line?.match(/@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
      return m ? m[1].toLowerCase() : '';
    };

    const fromDom = extractDom(fromMatch?.[1]);
    const rpDom = extractDom(returnPathMatch?.[1]);
    const rtDom = extractDom(replyToMatch?.[1]);
    if (!domain && fromDom) domain = fromDom;

    if (fromDom) findings.push(`Domaine d’expéditeur déclaré (From) : ${fromDom}`);
    if (rpDom) findings.push(`Domaine Return-Path : ${rpDom}`);
    if (rtDom) findings.push(`Domaine Reply-To : ${rtDom}`);
    if (fromDom && rpDom && fromDom !== rpDom) {
      findings.push(`Attention : divergence entre le domaine From (${fromDom}) et Return-Path (${rpDom}).`);
    }
    if (fromDom && rtDom && fromDom !== rtDom) {
      findings.push(`Attention : adresse de réponse Reply-To (${rtDom}) différente de l’expéditeur (${fromDom}).`);
    }
    if (receivedMatches) {
      findings.push(`Nombre de sauts SMTP (Received) détectés dans les en-têtes : ${receivedMatches.length}`);
    }
    if (dkimSigMatch) {
      findings.push('Signature DKIM-Signature présente dans les en-têtes fournis.');
    }
    if (authResMatch) {
      findings.push(`Authentication-Results : ${authResMatch[1].replace(/\s+/g, ' ').trim().slice(0, 220)}`);
    }
  }

  if (!domain) {
    return {
      toolId: 'dns_email',
      toolName: 'Inspection DNS Mail & En-têtes (MX / SPF / DKIM / DMARC)',
      status: 'erreur',
      summary: 'Impossible d’extraire un domaine de messagerie valide.',
      findings,
      references: [],
    };
  }

  const freeMailProviders = [
    'gmail.com',
    'yahoo.com',
    'yahoo.fr',
    'outlook.com',
    'hotmail.com',
    'live.com',
    'icloud.com',
    'proton.me',
    'protonmail.com',
  ];
  if (freeMailProviders.includes(domain)) {
    findings.push(
      `Domaine grand public identifié (${domain}) : non frauduleux en soi, mais doit être confronté à l’identité officielle déclarée s’il prétend représenter une administration ou un grand groupe.`
    );
  }

  try {
    const mxRecords = await dns.resolveMx(domain).catch(() => []);
    if (mxRecords.length > 0) {
      findings.push(`Enregistrements MX actifs (${mxRecords.length}) : ${mxRecords.slice(0, 3).map((m) => m.exchange).join(', ')}`);
    } else {
      findings.push(`Aucun enregistrement MX public détecté sur ${domain}.`);
    }

    const txtRecords = await dns.resolveTxt(domain).catch(() => []);
    const flatTxt = txtRecords.map((arr) => arr.join(''));
    const spf = flatTxt.find((t) => t.toLowerCase().startsWith('v=spf1'));
    findings.push(spf ? `SPF configuré : ${spf.slice(0, 160)}` : `Aucun enregistrement SPF (v=spf1) détecté sur ${domain}.`);

    const dmarcRecords = await dns.resolveTxt(`_dmarc.${domain}`).catch(() => []);
    const dmarc = dmarcRecords.map((a) => a.join('')).find((t) => t.toLowerCase().startsWith('v=dmarc1'));
    findings.push(dmarc ? `DMARC configuré : ${dmarc.slice(0, 160)}` : `Aucune politique DMARC (_dmarc.${domain}) publiée.`);

    const selectors = ['default', 'google', 'selector1', 'selector2', 'k1'];
    const foundDkim: string[] = [];
    await Promise.all(
      selectors.map(async (sel) => {
        const recs = await dns.resolveTxt(`${sel}._domainkey.${domain}`).catch(() => []);
        if (recs.length > 0) foundDkim.push(sel);
      })
    );
    findings.push(
      foundDkim.length > 0
        ? `Sélecteurs DKIM publics détectés : ${foundDkim.join(', ')}`
        : 'Aucun sélecteur DKIM standard public détecté (sélecteur personnalisé ou absent).'
    );

    return {
      toolId: 'dns_email',
      toolName: 'Inspection DNS Mail & En-têtes (MX / SPF / DKIM / DMARC)',
      status: 'connecte',
      summary: `Vérification DNS effectuée en direct sur ${domain} (${mxRecords.length} MX).`,
      findings,
      references: [],
    };
  } catch (err) {
    return {
      toolId: 'dns_email',
      toolName: 'Inspection DNS Mail & En-têtes (MX / SPF / DKIM / DMARC)',
      status: 'erreur',
      summary: `Erreur DNS sur ${domain}: ${err instanceof Error ? err.message : 'inconnu'}`,
      findings,
      references: [],
    };
  }
}

export async function inspectWebsiteTlsAndContent(urlStr?: string): Promise<VerificationToolResult> {
  if (!urlStr || !urlStr.trim()) {
    return {
      toolId: 'tls_http',
      toolName: 'Inspection HTTPS/TLS & Mentions du site',
      status: 'non_applicable',
      summary: 'Aucune URL de site web fournie.',
      findings: [],
      references: [],
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(urlStr.trim().startsWith('http') ? urlStr.trim() : `https://${urlStr.trim()}`);
  } catch {
    return {
      toolId: 'tls_http',
      toolName: 'Inspection HTTPS/TLS & Mentions du site',
      status: 'erreur',
      summary: 'URL syntaxiquement invalide.',
      findings: [],
      references: [],
    };
  }

  const hostCheck = await validatePublicHost(parsed.hostname);
  if (!hostCheck.safe) {
    return {
      toolId: 'tls_http',
      toolName: 'Inspection HTTPS/TLS & Mentions du site',
      status: 'erreur',
      summary: hostCheck.reason || 'Hôte non autorisé.',
      findings: [],
      references: [],
    };
  }

  const findings: string[] = [];
  if (parsed.protocol === 'http:') {
    findings.push('Le lien fourni utilise HTTP non chiffré (absence de HTTPS explicite).');
  }

  // TLS Certificate check
  await new Promise<void>((resolve) => {
    const socket = tls.connect(
      {
        host: parsed.hostname,
        port: Number(parsed.port) || 443,
        servername: parsed.hostname,
        timeout: 4500,
        rejectUnauthorized: false,
      },
      () => {
        try {
          const cert = socket.getPeerCertificate();
          const proto = socket.getProtocol();
          if (cert && cert.subject) {
            findings.push(
              `Certificat TLS (${proto || 'TLS'}) — Émetteur : ${cert.issuer?.O || cert.issuer?.CN || 'N/C'} | Valide du ${cert.valid_from || '?'} au ${cert.valid_to || '?'} | Autorisé par chaîne : ${socket.authorized ? 'Oui' : 'Non / Auto-signé'}`
            );
          }
        } catch {
          // ignore
        } finally {
          socket.destroy();
          resolve();
        }
      }
    );
    socket.on('error', () => {
      findings.push('Connexion TLS sur port 443 impossible ou expirée.');
      resolve();
    });
    socket.on('timeout', () => {
      findings.push('Délai dépassé lors de l’inspection TLS.');
      socket.destroy();
      resolve();
    });
  });

  // Safe HTTP GET check
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const resp = await fetch(parsed.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'User-Agent': 'MigrationVigilanceInspector/1.0' },
    });
    clearTimeout(timer);

    findings.push(`Réponse HTTP : ${resp.status} ${resp.statusText} (URL finale : ${resp.url})`);
    const ctype = resp.headers.get('content-type') || '';
    if (ctype.includes('text/html')) {
      const html = (await resp.text()).slice(0, 120000);
      const titleMatch = html.match(/<title[^>]*>([^<]{1,200})<\/title>/i);
      if (titleMatch) {
        findings.push(`Titre de la page : ${titleMatch[1].trim()}`);
      }
      const lower = html.toLowerCase();
      const hasLegal = /(mentions l[ée]gales|legal notice|imprint|conditions g[ée]n[ée]rales|terms of service)/i.test(lower);
      const hasPrivacy = /(politique de confidentialit[ée]|privacy policy|rgpd|gdpr)/i.test(lower);
      findings.push(`Mentions légales / CGU détectées : ${hasLegal ? 'Oui' : 'Non détectées dans l’accueil'}`);
      findings.push(`Politique de confidentialité détectée : ${hasPrivacy ? 'Oui' : 'Non détectée dans l’accueil'}`);
    }
  } catch (err) {
    findings.push(`Requête HTTP directe indisponible : ${err instanceof Error ? err.message : 'timeout/blocage'}`);
  }

  return {
    toolId: 'tls_http',
    toolName: 'Inspection HTTPS/TLS & Mentions du site',
    status: 'connecte',
    summary: `Inspection réseau et certificat exécutée sur ${parsed.hostname} (IP : ${hostCheck.resolvedIp}).`,
    findings,
    references: [{ title: parsed.hostname, uri: parsed.toString() }],
  };
}

export async function inspectDomainRdap(urlStr?: string, emailStr?: string): Promise<VerificationToolResult> {
  let host = '';
  if (urlStr && urlStr.trim()) {
    try {
      host = new URL(urlStr.trim().startsWith('http') ? urlStr.trim() : `https://${urlStr.trim()}`).hostname;
    } catch {
      // ignore
    }
  }
  if (!host && emailStr && emailStr.includes('@')) {
    host = emailStr.split('@').pop()?.trim() || '';
  }

  if (!host) {
    return {
      toolId: 'rdap_whois',
      toolName: 'RDAP / WHOIS Public',
      status: 'non_applicable',
      summary: 'Aucun nom de domaine exploitable pour une requête RDAP.',
      findings: [],
      references: [],
    };
  }

  const apex = extractApexDomain(host);
  const hostCheck = await validatePublicHost(apex);
  if (!hostCheck.safe) {
    return {
      toolId: 'rdap_whois',
      toolName: 'RDAP / WHOIS Public',
      status: 'erreur',
      summary: hostCheck.reason || 'Domaine non public.',
      findings: [],
      references: [],
    };
  }

  const rdapUrl = `https://rdap.org/domain/${encodeURIComponent(apex)}`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const resp = await fetch(rdapUrl, { signal: controller.signal, headers: { Accept: 'application/rdap+json' } });
    clearTimeout(timer);

    if (!resp.ok) {
      return {
        toolId: 'rdap_whois',
        toolName: 'RDAP / WHOIS Public',
        status: 'erreur',
        summary: `Serveur RDAP indisponible ou domaine non listé (HTTP ${resp.status}) pour ${apex}.`,
        findings: [],
        references: [{ title: `RDAP ${apex}`, uri: rdapUrl }],
      };
    }

    const data = (await resp.json()) as {
      ldhName?: string;
      status?: string[];
      events?: Array<{ eventAction?: string; eventDate?: string }>;
      entities?: Array<{ roles?: string[]; vcardArray?: unknown[] }>;
      nameservers?: Array<{ ldhName?: string }>;
    };

    const findings: string[] = [];
    findings.push(`Domaine RDAP : ${data.ldhName || apex}`);
    const regEvent = data.events?.find((e) => e.eventAction === 'registration');
    const chgEvent = data.events?.find((e) => e.eventAction === 'last changed');
    const expEvent = data.events?.find((e) => e.eventAction === 'expiration');
    if (regEvent?.eventDate) findings.push(`Date de création du domaine : ${regEvent.eventDate.slice(0, 10)}`);
    if (chgEvent?.eventDate) findings.push(`Dernière modification : ${chgEvent.eventDate.slice(0, 10)}`);
    if (expEvent?.eventDate) findings.push(`Expiration : ${expEvent.eventDate.slice(0, 10)}`);
    if (Array.isArray(data.status) && data.status.length) {
      findings.push(`Statuts registre : ${data.status.slice(0, 4).join(', ')}`);
    }
    if (Array.isArray(data.nameservers) && data.nameservers.length) {
      findings.push(`Serveurs DNS : ${data.nameservers.map((n) => n.ldhName).filter(Boolean).slice(0, 4).join(', ')}`);
    }
    const registrar = data.entities?.find((e) => e.roles?.includes('registrar'));
    if (registrar?.vcardArray && Array.isArray(registrar.vcardArray[1])) {
      const fn = (registrar.vcardArray[1] as Array<unknown[]>).find((x) => x[0] === 'fn');
      if (fn && typeof fn[3] === 'string') {
        findings.push(`Registrar : ${fn[3]}`);
      }
    }

    return {
      toolId: 'rdap_whois',
      toolName: 'RDAP / WHOIS Public',
      status: 'connecte',
      summary: `Données publiques RDAP récupérées pour ${apex}.`,
      findings,
      references: [{ title: `RDAP ${apex}`, uri: rdapUrl }],
    };
  } catch (err) {
    return {
      toolId: 'rdap_whois',
      toolName: 'RDAP / WHOIS Public',
      status: 'erreur',
      summary: `Requête RDAP échouée : ${err instanceof Error ? err.message : 'timeout'}`,
      findings: [],
      references: [{ title: `RDAP ${apex}`, uri: rdapUrl }],
    };
  }
}

export async function runGoogleSafeBrowsingCheck(urls: string[]): Promise<VerificationToolResult> {
  const apiKey = process.env.GOOGLE_SAFE_BROWSING_API_KEY?.trim();
  if (!apiKey) {
    return {
      toolId: 'google_safe_browsing',
      toolName: 'Google Safe Browsing',
      status: 'non_configure',
      summary: 'Non connecté (clé GOOGLE_SAFE_BROWSING_API_KEY non configurée).',
      findings: [],
      references: [],
    };
  }
  if (!urls.length) {
    return {
      toolId: 'google_safe_browsing',
      toolName: 'Google Safe Browsing',
      status: 'non_applicable',
      summary: 'Aucune URL soumise à tester.',
      findings: [],
      references: [],
    };
  }
  try {
    const resp = await fetch(`https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client: { clientId: 'migration-vigilance', clientVersion: '2.0' },
        threatInfo: {
          threatTypes: ['MALWARE', 'SOCIAL_ENGINEERING', 'UNWANTED_SOFTWARE', 'POTENTIALLY_HARMFUL_APPLICATION'],
          platformTypes: ['ANY_PLATFORM'],
          threatEntryTypes: ['URL'],
          threatEntries: urls.slice(0, 10).map((url) => ({ url })),
        },
      }),
    });
    const data = (await resp.json()) as { matches?: Array<{ threatType?: string; threat?: { url?: string } }> };
    if (!resp.ok) {
      return {
        toolId: 'google_safe_browsing',
        toolName: 'Google Safe Browsing',
        status: 'erreur',
        summary: `Erreur API Safe Browsing (${resp.status}).`,
        findings: [],
        references: [],
      };
    }
    const matches = data.matches || [];
    return {
      toolId: 'google_safe_browsing',
      toolName: 'Google Safe Browsing',
      status: 'connecte',
      summary:
        matches.length > 0
          ? `${matches.length} alerte(s) Safe Browsing détectée(s) !`
          : `Aucune menace Safe Browsing signalée sur ${urls.length} URL(s).`,
      findings: matches.map((m) => `Menace ${m.threatType} détectée sur ${m.threat?.url}`),
      references: [],
    };
  } catch (err) {
    return {
      toolId: 'google_safe_browsing',
      toolName: 'Google Safe Browsing',
      status: 'erreur',
      summary: `Erreur réseau Safe Browsing: ${err instanceof Error ? err.message : 'erreur'}`,
      findings: [],
      references: [],
    };
  }
}

export async function runGoogleFactCheckSearch(queryText: string): Promise<VerificationToolResult> {
  const apiKey = process.env.GOOGLE_FACT_CHECK_API_KEY?.trim();
  if (!apiKey) {
    return {
      toolId: 'google_fact_check',
      toolName: 'Google Fact Check Tools',
      status: 'non_configure',
      summary: 'Non connecté (clé GOOGLE_FACT_CHECK_API_KEY non configurée).',
      findings: [],
      references: [],
    };
  }
  const cleanQ = queryText.trim().slice(0, 180);
  if (!cleanQ) {
    return {
      toolId: 'google_fact_check',
      toolName: 'Google Fact Check Tools',
      status: 'non_applicable',
      summary: 'Aucun mot-clé exploitable pour Fact Check Tools.',
      findings: [],
      references: [],
    };
  }
  try {
    const resp = await fetch(
      `https://factchecktools.googleapis.com/v1alpha1/claims:search?query=${encodeURIComponent(cleanQ)}&pageSize=5&key=${encodeURIComponent(apiKey)}`
    );
    const data = (await resp.json()) as {
      claims?: Array<{
        text?: string;
        claimant?: string;
        claimReview?: Array<{ publisher?: { name?: string }; url?: string; textualRating?: string; title?: string }>;
      }>;
    };
    if (!resp.ok) {
      return {
        toolId: 'google_fact_check',
        toolName: 'Google Fact Check Tools',
        status: 'erreur',
        summary: `Erreur API Fact Check (${resp.status}).`,
        findings: [],
        references: [],
      };
    }
    const claims = data.claims || [];
    const findings: string[] = [];
    const references: Array<{ title: string; uri: string }> = [];
    for (const c of claims.slice(0, 5)) {
      const review = c.claimReview?.[0];
      findings.push(
        `Affirmation vérifiée : « ${c.text || 'N/C'} » — Évaluation : ${review?.textualRating || 'N/C'} (${review?.publisher?.name || 'Source'})`
      );
      if (review?.url) {
        references.push({ title: review.title || review.publisher?.name || 'Fact Check', uri: review.url });
      }
    }
    return {
      toolId: 'google_fact_check',
      toolName: 'Google Fact Check Tools',
      status: 'connecte',
      summary: claims.length > 0 ? `${claims.length} vérification(s) indexée(s) trouvée(s).` : 'Aucune fiche Fact Check existante trouvée pour cette requête.',
      findings,
      references,
    };
  } catch (err) {
    return {
      toolId: 'google_fact_check',
      toolName: 'Google Fact Check Tools',
      status: 'erreur',
      summary: `Erreur Fact Check Tools: ${err instanceof Error ? err.message : 'erreur'}`,
      findings: [],
      references: [],
    };
  }
}

export async function runVirusTotalDomainCheck(urlStr?: string): Promise<VerificationToolResult> {
  const apiKey = process.env.VIRUSTOTAL_API_KEY?.trim();
  if (!apiKey) {
    return {
      toolId: 'virustotal',
      toolName: 'VirusTotal',
      status: 'non_configure',
      summary: 'Non connecté (clé VIRUSTOTAL_API_KEY non configurée).',
      findings: [],
      references: [],
    };
  }
  if (!urlStr || !urlStr.trim()) {
    return {
      toolId: 'virustotal',
      toolName: 'VirusTotal',
      status: 'non_applicable',
      summary: 'Aucun domaine fourni pour interrogation VirusTotal.',
      findings: [],
      references: [],
    };
  }
  let host = '';
  try {
    host = new URL(urlStr.trim().startsWith('http') ? urlStr.trim() : `https://${urlStr.trim()}`).hostname;
  } catch {
    return {
      toolId: 'virustotal',
      toolName: 'VirusTotal',
      status: 'erreur',
      summary: 'URL invalide pour VirusTotal.',
      findings: [],
      references: [],
    };
  }

  try {
    const resp = await fetch(`https://www.virustotal.com/api/v3/domains/${encodeURIComponent(host)}`, {
      headers: { 'x-apikey': apiKey },
    });
    if (!resp.ok) {
      return {
        toolId: 'virustotal',
        toolName: 'VirusTotal',
        status: 'erreur',
        summary: `Erreur VirusTotal HTTP ${resp.status}.`,
        findings: [],
        references: [],
      };
    }
    const json = (await resp.json()) as {
      data?: { attributes?: { last_analysis_stats?: Record<string, number>; reputation?: number } };
    };
    const stats = json.data?.attributes?.last_analysis_stats || {};
    const malicious = Number(stats.malicious || 0);
    const suspicious = Number(stats.suspicious || 0);
    const harmless = Number(stats.harmless || 0);
    return {
      toolId: 'virustotal',
      toolName: 'VirusTotal',
      status: 'connecte',
      summary: `Analyse VirusTotal sur ${host} : ${malicious} malveillant(s), ${suspicious} suspect(s), ${harmless} sain(s).`,
      findings: [
        `Score de réputation VirusTotal : ${json.data?.attributes?.reputation ?? 'N/C'}`,
        `Moteurs détectant une anomalie : ${malicious + suspicious}`,
      ],
      references: [{ title: `VirusTotal ${host}`, uri: `https://www.virustotal.com/gui/domain/${host}` }],
    };
  } catch (err) {
    return {
      toolId: 'virustotal',
      toolName: 'VirusTotal',
      status: 'erreur',
      summary: `Erreur VirusTotal: ${err instanceof Error ? err.message : 'erreur'}`,
      findings: [],
      references: [],
    };
  }
}

export async function runGoogleCloudVisionCheck(inlineFile?: { mimeType: string; base64Data: string }): Promise<VerificationToolResult> {
  const apiKey = process.env.GOOGLE_CLOUD_VISION_API_KEY?.trim();
  if (!apiKey) {
    return {
      toolId: 'google_cloud_vision',
      toolName: 'Google Cloud Vision',
      status: 'non_configure',
      summary: 'Non connecté (clé GOOGLE_CLOUD_VISION_API_KEY non configurée).',
      findings: [],
      references: [],
    };
  }
  if (!inlineFile?.base64Data || !inlineFile.mimeType.startsWith('image/')) {
    return {
      toolId: 'google_cloud_vision',
      toolName: 'Google Cloud Vision',
      status: 'non_applicable',
      summary: 'Aucune image fournie pour annotation Cloud Vision.',
      findings: [],
      references: [],
    };
  }
  try {
    const resp = await fetch(`https://vision.googleapis.com/v1/images:annotate?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requests: [
          {
            image: { content: inlineFile.base64Data },
            features: [
              { type: 'TEXT_DETECTION' },
              { type: 'WEB_DETECTION', maxResults: 5 },
              { type: 'LOGO_DETECTION', maxResults: 5 },
            ],
          },
        ],
      }),
    });
    const data = (await resp.json()) as {
      responses?: Array<{
        fullTextAnnotation?: { text?: string };
        logoAnnotations?: Array<{ description?: string; score?: number }>;
        webDetection?: { pagesWithMatchingImages?: Array<{ url?: string; pageTitle?: string }> };
      }>;
    };
    const r = data.responses?.[0];
    if (!resp.ok || !r) {
      return {
        toolId: 'google_cloud_vision',
        toolName: 'Google Cloud Vision',
        status: 'erreur',
        summary: `Erreur API Cloud Vision (${resp.status}).`,
        findings: [],
        references: [],
      };
    }
    const findings: string[] = [];
    const references: Array<{ title: string; uri: string }> = [];
    if (r.logoAnnotations?.length) {
      findings.push(`Logos détectés : ${r.logoAnnotations.map((l) => l.description).filter(Boolean).join(', ')}`);
    }
    if (r.webDetection?.pagesWithMatchingImages?.length) {
      findings.push(`${r.webDetection.pagesWithMatchingImages.length} correspondance(s) visuelle(s) trouvée(s) sur le web.`);
      r.webDetection.pagesWithMatchingImages.forEach((p) => {
        if (p.url) references.push({ title: p.pageTitle || p.url, uri: p.url });
      });
    }
    return {
      toolId: 'google_cloud_vision',
      toolName: 'Google Cloud Vision',
      status: 'connecte',
      summary: 'Analyse visuelle Google Cloud Vision exécutée.',
      findings,
      references,
    };
  } catch (err) {
    return {
      toolId: 'google_cloud_vision',
      toolName: 'Google Cloud Vision',
      status: 'erreur',
      summary: `Erreur Cloud Vision: ${err instanceof Error ? err.message : 'erreur'}`,
      findings: [],
      references: [],
    };
  }
}

export interface OpenAiIndependentResult {
  configured: boolean;
  summary: string;
  verdict?: string;
  conformityScore?: number;
  riskScore?: number;
  keyPoints: string[];
  contradictionsWithClaims: string[];
  error?: string;
}

export async function runIndependentOpenAiAnalysis(promptText: string): Promise<OpenAiIndependentResult> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    return {
      configured: false,
      summary: 'Non connecté (variable OPENAI_API_KEY non configurée côté serveur).',
      keyPoints: [],
      contradictionsWithClaims: [],
    };
  }

  try {
    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        temperature: 0.1,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'Tu es un analyste indépendant de fact-checking migratoire. Tu ne déclares jamais une culpabilité pénale et n’inventes aucune source. Retourne uniquement un JSON strict avec : { "summary": string, "verdict": string (un des 7 libellés officiels), "conformityScore": number (0-100), "riskScore": number (0-100), "keyPoints": string[], "contradictionsWithClaims": string[] }.',
          },
          { role: 'user', content: promptText.slice(0, 14000) },
        ],
      }),
    });

    if (!resp.ok) {
      return {
        configured: true,
        summary: `Erreur API OpenAI HTTP ${resp.status}`,
        keyPoints: [],
        contradictionsWithClaims: [],
        error: `HTTP ${resp.status}`,
      };
    }

    const data = (await resp.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const content = data.choices?.[0]?.message?.content || '{}';
    const parsed = JSON.parse(content) as Record<string, unknown>;
    return {
      configured: true,
      summary: String(parsed.summary || 'Analyse OpenAI complétée.'),
      verdict: typeof parsed.verdict === 'string' ? parsed.verdict : undefined,
      conformityScore: typeof parsed.conformityScore === 'number' ? Math.max(0, Math.min(100, Math.round(parsed.conformityScore))) : undefined,
      riskScore: typeof parsed.riskScore === 'number' ? Math.max(0, Math.min(100, Math.round(parsed.riskScore))) : undefined,
      keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints.map(String) : [],
      contradictionsWithClaims: Array.isArray(parsed.contradictionsWithClaims)
        ? parsed.contradictionsWithClaims.map(String)
        : [],
    };
  } catch (err) {
    return {
      configured: true,
      summary: `Erreur OpenAI : ${err instanceof Error ? err.message : 'inconnu'}`,
      keyPoints: [],
      contradictionsWithClaims: [],
    };
  }
}
