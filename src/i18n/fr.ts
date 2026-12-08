export type SupportedLanguage = 'fr';

export const TRANSLATIONS: Record<SupportedLanguage, Record<string, string>> = {
  fr: {
    appName: 'MIGRATION VIGILANCE',
    appSubtitle: 'Observatoire de vigilance, de vérification et de prévention des risques migratoires',
    signInTitle: 'Accès réservé aux agents autorisés',
    signInSubtitle: 'Plateforme interne de gestion opérationnelle, de vérification factuelle et de protection.',
    signInWithGoogle: 'Connexion Google',
    signUpSeparate: 'Inscription',
    signInSeparate: 'Connexion',
    signInWithEmail: 'Connexion par e-mail et mot de passe',
    forgotPassword: 'Mot de passe oublié',
    signOut: 'Déconnexion sécurisée',
    noData: 'Aucune donnée enregistrée pour les critères sélectionnés.',
    loading: 'Chargement des données institutionnelles...',
    aiDisclaimer: 'Analyse assistée par intelligence artificielle. Les résultats doivent être vérifiés et validés par un analyste habilité.',
  },
};

export function t(key: string, lang: SupportedLanguage = 'fr'): string {
  return TRANSLATIONS[lang]?.[key] || TRANSLATIONS.fr[key] || key;
}
