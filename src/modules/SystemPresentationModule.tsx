import React from 'react';
import {
  CheckCircle2,
  FileSearch,
  Globe,
  GraduationCap,
  Landmark,
  Layers,
  Lock,
  Scale,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';

const CATEGORIES_SUMMARY = [
  {
    code: 'A',
    title: 'Tentatives d’exploitation moderne',
    description:
      'Détection précoce d’offres d’emploi trompeuses, de promesses de recrutement abusives, de clauses de servitude pour dette ou de rétention prévue des documents d’identité avant le départ.',
  },
  {
    code: 'B',
    title: 'Tentatives liées à la migration irrégulière',
    description:
      'Analyse des propositions de passage clandestin, des faux visas, des agences ou démarcheurs non agréés et des circuits financiers irréguliers exposant les candidats à de graves dangers.',
  },
  {
    code: 'C',
    title: 'Victimes potentielles d’exploitation moderne',
    description:
      'Identification documentaire et analytique des situations de travail forcé, d’exploitation domestique, de privation de liberté ou de traite des personnes nécessitant une orientation confidentielle.',
  },
  {
    code: 'D',
    title: 'Victimes potentielles liées à la migration irrégulière',
    description:
      'Prise en compte analytique des personnes affectées par des parcours irréguliers, des escroqueries de voyage ou des détresses au retour afin de documenter les risques et orienter vers les structures adaptées.',
  },
];

const CHANNELS_OVERVIEW = [
  'Documents et fichiers administratifs (PDF, Word, Excel, images, scans)',
  'Textes et contenus rédactionnels (lettres, contrats, messages)',
  'Sites Internet et plateformes de recrutement ou d’immigration',
  'Adresses et communications électroniques (vérification de domaines)',
  'Profils de réseaux sociaux, publications et annonces en ligne',
  'Entreprises, organisations, offres d’emploi et propositions de visa',
  'Liens, QR codes, références numériques et numéros de téléphone',
  'Images, contenus audiovisuels accessibles et identités numériques',
];

export const SystemPresentationModule: React.FC = () => {
  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-8">
      {/* En-tête institutionnel sobre */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-2 text-xs font-medium text-sky-800 dark:text-sky-300">
          <Landmark className="w-4 h-4 shrink-0" />
          <span>Dispositif institutionnel de veille, de vérification documentaire et de prévention</span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
          Présentation institutionnelle du dispositif MIGRATION VIGILANCE
        </h1>

        <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed max-w-3xl">
          MIGRATION VIGILANCE est un centre numérique d’analyse documentaire, de fact-checking migratoire et de
          production de renseignements préventifs. Il équipe les agents autorisés d’une méthodologie rigoureuse pour
          vérifier l’authenticité des offres, des documents et des sollicitations numériques liées à la mobilité humaine,
          tout en appuyant la sensibilisation communautaire.
        </p>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <p className="font-semibold text-slate-900 dark:text-white">Nature du dispositif</p>
            <p className="text-slate-600 dark:text-slate-400 mt-1">
              Centre de veille, de vérification factuelle et d’aide à la décision documentaire.
            </p>
          </div>
          <div>
            <p className="font-semibold text-slate-900 dark:text-white">Accès réservé</p>
            <p className="text-slate-600 dark:text-slate-400 mt-1">
              Utilisation exclusive par les agents habilités de la structure selon leurs rôles.
            </p>
          </div>
          <div>
            <p className="font-semibold text-slate-900 dark:text-white">Volet communautaire</p>
            <p className="text-slate-600 dark:text-slate-400 mt-1">
              Espace numérique de formation (18 modules) dédié aux populations et relais locaux.
            </p>
          </div>
        </div>
      </section>

      {/* Mandat et périmètre déontologique */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
          <div className="flex items-center gap-2 text-slate-900 dark:text-white font-semibold">
            <ShieldCheck className="w-5 h-5 text-sky-700 dark:text-sky-400 shrink-0" />
            <h2>Missions principales</h2>
          </div>
          <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0 mt-0.5" />
              <span>
                Vérifier de manière objective les offres d’emploi, contrats, promesses de visa, bourses et agences de
                recrutement ou d’immigration.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0 mt-0.5" />
              <span>
                Distinguer systématiquement les faits vérifiés, les affirmations non prouvées et les contradictions
                relevées entre sources officielles et contenus soumis.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0 mt-0.5" />
              <span>
                Produire des rapports d’analyse documentaire structurés, des statistiques cloisonnées par catégorie et
                des synthèses destinées à la prévention institutionnelle.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0 mt-0.5" />
              <span>
                Renforcer la capacité d’auto-protection des communautés grâce aux ressources gratuites de l’espace de
                formation.
              </span>
            </li>
          </ul>
        </article>

        <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
          <div className="flex items-center gap-2 text-slate-900 dark:text-white font-semibold">
            <Scale className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
            <h2>Périmètre éthique et limites strictes</h2>
          </div>
          <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
            <li className="flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <span>
                <strong>Aucune enquête judiciaire ni action policière :</strong> le dispositif analyse des éléments
                documentaires et numériques ; il ne se substitue ni aux services de police, ni à la justice, ni aux
                autorités consulaires.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <span>
                <strong>Confidentialité et principe « Ne pas nuire » :</strong> les informations relatives aux victimes
                potentielles sont protégées, anonymisées dans les statistiques publiques et orientées vers les
                structures sociales, juridiques ou consulaires compétentes.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <span>
                <strong>Primauté de la validation humaine :</strong> les outils numériques et l’intelligence
                artificielle éclairent l’analyste mais ne prennent jamais de décision finale sans contrôle humain.
              </span>
            </li>
          </ul>
        </article>
      </section>

      {/* Les quatre catégories cloisonnées */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-slate-900 dark:text-white font-semibold">
            <Layers className="w-5 h-5 text-sky-700 dark:text-sky-400 shrink-0" />
            <h2>Quatre catégories d’analyse strictement cloisonnées</h2>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Chaque dossier est traité et comptabilisé séparément selon sa nature exacte afin d’éviter toute confusion
            entre prévention des offres frauduleuses et accompagnement des victimes potentielles.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {CATEGORIES_SUMMARY.map((cat) => (
            <div
              key={cat.code}
              className="p-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-200 dark:bg-slate-800 space-y-1.5"
            >
              <p className="text-xs font-bold text-[#0C4A6E] dark:text-[#FACC15]">Catégorie {cat.code}</p>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{cat.title}</h3>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">{cat.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Méthodologie multicanale & circuit de validation */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-slate-900 dark:text-white font-semibold">
            <FileSearch className="w-5 h-5 text-sky-700 dark:text-sky-400 shrink-0" />
            <h2>Vérification multicanale sur 14 types de sources</h2>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Le Centre d’analyse examine simultanément les pièces déposées, les métadonnées techniques accessibles et les
            coordonnées extraites, que l’agent confirme ensuite ressource par ressource (Existe / Inexistante) :
          </p>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-800 dark:text-slate-200">
            {CHANNELS_OVERVIEW.map((item, idx) => (
              <li
                key={idx}
                className="p-2.5 rounded-lg bg-slate-200/85 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
              >
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-slate-900 dark:text-white font-semibold">
            <Globe className="w-5 h-5 text-sky-700 dark:text-sky-400 shrink-0" />
            <h2>Circuit de validation et traçabilité</h2>
          </div>
          <ol className="space-y-3 text-xs text-slate-800 dark:text-slate-200">
            <li className="p-3 rounded-lg bg-slate-200/85 dark:bg-slate-800 border border-slate-300 dark:border-slate-700">
              <p className="font-semibold text-slate-900 dark:text-white">1. Ouverture (Statut ROUGE · Analyse en cours)</p>
              <p className="text-slate-700 dark:text-slate-300 mt-1">
                Soumission des pièces, sélection des indicateurs par catégorie et extraction automatique des entités.
              </p>
            </li>
            <li className="p-3 rounded-lg bg-slate-200/85 dark:bg-slate-800 border border-slate-300 dark:border-slate-700">
              <p className="font-semibold text-slate-900 dark:text-white">
                2. Vérification croisée & contrôle d’existence
              </p>
              <p className="text-slate-700 dark:text-slate-300 mt-1">
                Croisement des contrôles web officiels, vérifications techniques et qualification manuelle de chaque
                ressource (Existe / Inexistante) pour établir la crédibilité du dossier.
              </p>
            </li>
            <li className="p-3 rounded-lg bg-slate-200/85 dark:bg-slate-800 border border-slate-300 dark:border-slate-700">
              <p className="font-semibold text-slate-900 dark:text-white">
                3. Validation & archivage (Statut VERT · Analysé et validé)
              </p>
              <p className="text-slate-700 dark:text-slate-300 mt-1">
                Seuls les dossiers validés par un coordinateur habilité alimentent les archives officielles et les
                statistiques consolidées.
              </p>
            </li>
          </ol>
        </div>
      </section>

      {/* Articulation avec l'espace de formation */}
      <section className="bg-[#0C4A6E] text-white rounded-xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border border-[#0369A1]">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2 text-[#FACC15] text-xs font-semibold">
            <GraduationCap className="w-4 h-4 shrink-0" />
            <span>Prévention et autonomisation communautaire</span>
          </div>
          <h2 className="text-base font-semibold text-white">
            Un dispositif couplé à l’Espace numérique de formation (18 modules)
          </h2>
          <p className="text-xs text-sky-100 leading-relaxed">
            En complément de la plateforme interne des analystes, le programme met à la disposition des migrants de
            retour, jeunes, femmes et leaders communautaires un parcours gratuit et pratique pour vérifier une offre sur
            smartphone et orienter en sécurité.
          </p>
        </div>
        <div className="text-xs text-sky-100 border border-[#0369A1] bg-[#072B42]/50 rounded-lg px-4 py-3 shrink-0 space-y-1">
          <p className="font-semibold text-[#FACC15]">Architecture des 6 modules internes</p>
          <p>Tableau de bord · Centre d’analyse · Rapports</p>
          <p>Archives · Journal d’actualités · Assistant IA</p>
        </div>
      </section>
    </div>
  );
};
