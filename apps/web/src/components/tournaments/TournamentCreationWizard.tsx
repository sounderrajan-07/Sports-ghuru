import React, { useEffect, useMemo, useState } from 'react';
import {
  CHENNAI_LOCALITIES,
  DEFAULT_SPORTS,
  TOURNAMENT_SPORT_CONFIGS,
  TOURNAMENT_SPORTS,
  draftTamilText,
  getTournamentSportConfig,
  sanitizeMobileDigits,
} from '@sports-ghuru/shared';
import { api } from '../../lib/api.js';
import {
  SquareLogoUploadCropper,
  TournamentLogoBadge,
  TournamentLogoConfig,
  TournamentLogoGeneratorStudio,
} from './TournamentLogoStudio.js';
import {
  FormatBuilderConfig,
  TournamentFormatBuilderStep,
  computeLiveFormatSummary,
  createDefaultFormatConfig,
} from './TournamentFormatBuilderStep.js';
import {
  RuleDraftItem,
  TournamentRulesStep,
  createDefaultRulesForSport,
} from './TournamentRulesStep.js';
import {
  StagedTournamentTeam,
  TournamentTeamsPanel,
} from './TournamentTeamsPanel.js';
import {
  StagedScorerEntry,
  TournamentScorersPanel,
} from './TournamentScorersPanel.js';
import {
  FormField,
  OptionCard,
  PrimaryActionButton,
  QuietActionButton,
  RescueCard,
  RescueSection,
  SwitchToggle,
  TextField,
} from '../ui/RescuePrimitives.js';
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Image as ImageIcon,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';

export const TOURNAMENT_DRAFT_STORAGE_KEY = 'sg_tournament_wizard_draft_v1';

const FEE_INCLUDE_PRESETS = [
  'Ground / Turf Hire',
  'Match Balls / Shuttles',
  'Official Umpire / Referee',
  'Team Jersey',
  'Breakfast / Refreshments',
  'Winner Trophy & Medals',
];

export interface WizardAwardItem {
  label: string;
  amount: string;
}

export type WizardStepNumber = 1 | 2 | 3 | 4 | 5;

export interface TournamentWizardState {
  id?: string | null;
  wizardV2?: boolean;
  step: WizardStepNumber;
  sport: string;
  title: string;
  nameTa: string;
  tamilTitleLocked: boolean;
  categories: string[];
  venue: string;
  locality: string;
  city: string;
  mapUrl: string;
  startDate: string;
  endDate: string;
  registrationOpenDate: string;
  registrationDeadline: string;
  organiserName: string;
  organiserContactName: string;
  organiserPhone: string;
  showContactToRegistered: boolean;
  description: string;
  descriptionTa: string;
  tamilDescLocked: boolean;
  logoUrl: string | null;
  logoConfig: TournamentLogoConfig | null;
  logoSkipped: boolean;
  entryFeeInr: number;
  reEntryEnabled: boolean;
  reEntryFeeInr: number;
  feeIncludes: string[];
  paymentMethodNote: string;
  winnerPrize: string;
  runnerUpPrize: string;
  mvpPrize: string;
  otherAwards: WizardAwardItem[];
  formatBuilder: FormatBuilderConfig;
  rulesDraft: RuleDraftItem[];
  rulesChangeNote: string;
  noticeText: string;
  noticeAttachmentUrl: string;
  stagedTeams: StagedTournamentTeam[];
  stagedScorers: StagedScorerEntry[];
}

function normalizeStepNumber(rawStep: unknown, isV2: boolean): WizardStepNumber {
  const n = Number(rawStep);
  if (!Number.isFinite(n) || n <= 1) return 1;
  if (isV2) {
    if (n >= 5) return 5;
    return n as WizardStepNumber;
  }
  // Map legacy 8-step draft steps cleanly into 5-step structure
  if (n === 2) return 1;
  if (n === 3) return 2;
  if (n === 4) return 3;
  if (n === 5) return 4;
  return 5;
}

function buildDefaultState(userFullName?: string): TournamentWizardState {
  const today = new Date();
  const plus = (days: number) =>
    new Date(today.getTime() + days * 86400000).toISOString().slice(0, 10);

  return {
    id: null,
    wizardV2: true,
    step: 1,
    sport: 'Cricket',
    title: '',
    nameTa: '',
    tamilTitleLocked: false,
    categories: ['Open'],
    venue: '',
    locality: '',
    city: 'Chennai',
    mapUrl: '',
    startDate: plus(10),
    endDate: plus(12),
    registrationOpenDate: plus(0),
    registrationDeadline: plus(8),
    organiserName: userFullName || '',
    organiserContactName: userFullName || '',
    organiserPhone: '',
    showContactToRegistered: false,
    description: '',
    descriptionTa: '',
    tamilDescLocked: false,
    logoUrl: null,
    logoConfig: null,
    logoSkipped: false,
    entryFeeInr: 1500,
    reEntryEnabled: false,
    reEntryFeeInr: 750,
    feeIncludes: ['Ground / Turf Hire', 'Match Balls / Shuttles', 'Official Umpire / Referee'],
    paymentMethodNote: 'UPI / Cash at venue check-in',
    winnerPrize: '₹15,000 + Trophy',
    runnerUpPrize: '₹7,500 + Trophy',
    mvpPrize: '₹2,000 + Best Player Award',
    otherAwards: [{ label: 'Best Scorer / Raider', amount: '₹1,000' }],
    formatBuilder: createDefaultFormatConfig('Cricket'),
    rulesDraft: createDefaultRulesForSport('Cricket'),
    rulesChangeNote: '',
    noticeText: '',
    noticeAttachmentUrl: '',
    stagedTeams: [],
    stagedScorers: [],
  };
}

export function hydrateWizardFromTournament(
  t: any,
  userFullName?: string
): TournamentWizardState {
  const base = buildDefaultState(userFullName);
  const draftExtra =
    t.draftData ||
    (t.draftJson
      ? (() => {
          try {
            return JSON.parse(t.draftJson);
          } catch {
            return {};
          }
        })()
      : {});
  const prizes =
    t.prizes ||
    (t.prizesJson
      ? (() => {
          try {
            return JSON.parse(t.prizesJson);
          } catch {
            return {};
          }
        })()
      : {});
  const feeIncludes = Array.isArray(t.feeIncludes)
    ? t.feeIncludes
    : (() => {
        try {
          return JSON.parse(t.feeIncludesJson || '[]');
        } catch {
          return base.feeIncludes;
        }
      })();
  const categories = Array.isArray(t.categories)
    ? t.categories
    : (() => {
        try {
          return JSON.parse(t.categoriesJson || '["Open"]');
        } catch {
          return ['Open'];
        }
      })();

  const resolvedSport = String(t.sport || 'Cricket').trim();
  const isV2 = draftExtra?.wizardVersion === 2;
  return {
    ...base,
    id: t.id || null,
    wizardV2: true,
    step: normalizeStepNumber(t.draftStep, isV2),
    sport: resolvedSport,
    title: t.title === 'Untitled Tournament Draft' ? '' : t.title || '',
    nameTa: t.nameTa || '',
    tamilTitleLocked: Boolean(draftExtra?.tamilTitleLocked ?? Boolean(t.nameTa)),
    categories: categories.length ? categories : ['Open'],
    venue: t.venue === 'TBD Venue' ? '' : t.venue || '',
    locality: t.locality || '',
    city: t.city || 'Chennai',
    mapUrl: t.mapUrl || '',
    startDate: t.startDate || base.startDate,
    endDate: t.endDate || base.endDate,
    registrationOpenDate: draftExtra?.registrationOpenDate || base.registrationOpenDate,
    registrationDeadline: t.registrationDeadline || base.registrationDeadline,
    organiserName: t.organizerName || base.organiserName,
    organiserContactName: t.organiserContactName || t.organizerName || base.organiserContactName,
    organiserPhone: t.organiserPhone || '',
    showContactToRegistered: Boolean(t.showContactToRegistered),
    description: t.description || '',
    descriptionTa: t.descriptionTa || '',
    tamilDescLocked: Boolean(draftExtra?.tamilDescLocked ?? Boolean(t.descriptionTa)),
    logoUrl: t.logoUrl || null,
    logoConfig:
      t.logoConfig ||
      (t.logoConfigJson
        ? (() => {
            try {
              return JSON.parse(t.logoConfigJson);
            } catch {
              return null;
            }
          })()
        : null),
    logoSkipped: Boolean(draftExtra?.logoSkipped),
    entryFeeInr: Number(t.entryFeeInr ?? 0),
    reEntryEnabled: Boolean(t.reEntryEnabled),
    reEntryFeeInr: Number(t.reEntryFeeInr ?? 0),
    feeIncludes,
    paymentMethodNote: t.paymentMethodNote || base.paymentMethodNote,
    winnerPrize: prizes?.winnerPrize ?? base.winnerPrize,
    runnerUpPrize: prizes?.runnerUpPrize ?? base.runnerUpPrize,
    mvpPrize: prizes?.mvpPrize ?? base.mvpPrize,
    otherAwards: Array.isArray(prizes?.otherAwards) ? prizes.otherAwards : base.otherAwards,
    formatBuilder: draftExtra?.formatBuilder || createDefaultFormatConfig(resolvedSport),
    rulesDraft:
      Array.isArray(draftExtra?.rulesDraft) && draftExtra.rulesDraft.length > 0
        ? draftExtra.rulesDraft
        : createDefaultRulesForSport(resolvedSport),
    rulesChangeNote: draftExtra?.rulesChangeNote || '',
    noticeText: draftExtra?.noticeText || '',
    noticeAttachmentUrl: draftExtra?.noticeAttachmentUrl || '',
    stagedTeams: Array.isArray(draftExtra?.stagedTeams) ? draftExtra.stagedTeams : [],
    stagedScorers: Array.isArray(draftExtra?.stagedScorers) ? draftExtra.stagedScorers : [],
  };
}

interface TournamentCreationWizardProps {
  userFullName?: string;
  initialDraft?: any | null;
  onPublishedOrSaved: (tournament: any, mode: 'draft' | 'published') => void;
}

const STEPS: Array<{ step: WizardStepNumber; name: string; primaryCta: string }> = [
  { step: 1, name: 'Basics & Logo', primaryCta: 'Next: Fees & Prizes' },
  { step: 2, name: 'Fees & Prizes', primaryCta: 'Next: Format' },
  { step: 3, name: 'Format', primaryCta: 'Next: Rules' },
  { step: 4, name: 'Rules', primaryCta: 'Next: Teams & Scorers' },
  { step: 5, name: 'Teams & Scorers', primaryCta: 'Review & Publish' },
];

export const TournamentCreationWizard: React.FC<TournamentCreationWizardProps> = ({
  userFullName,
  initialDraft,
  onPublishedOrSaved,
}) => {
  const [form, setForm] = useState<TournamentWizardState>(() => {
    if (initialDraft) return hydrateWizardFromTournament(initialDraft, userFullName);
    try {
      const saved = localStorage.getItem(TOURNAMENT_DRAFT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...buildDefaultState(userFullName),
          ...parsed,
          wizardV2: true,
          step: normalizeStepNumber(parsed.step, Boolean(parsed.wizardV2)),
        };
      }
    } catch {}
    return buildDefaultState(userFullName);
  });

  const [showMoreSports, setShowMoreSports] = useState(() =>
    !TOURNAMENT_SPORTS.some((sp) => sp.toLowerCase() === form.sport.toLowerCase())
  );
  const [showCustomCategory, setShowCustomCategory] = useState(false);
  const [customCategory, setCustomCategory] = useState('');
  const [showBasicsAdvanced, setShowBasicsAdvanced] = useState(false);
  const [showLogoSheet, setShowLogoSheet] = useState(false);
  const [logoSheetTab, setLogoSheetTab] = useState<'upload' | 'generate'>('upload');

  const [showFeeDetails, setShowFeeDetails] = useState(false);
  const [customFeeInclude, setCustomFeeInclude] = useState('');
  const [newAwardLabel, setNewAwardLabel] = useState('');
  const [newAwardAmount, setNewAwardAmount] = useState('');

  const [step5View, setStep5View] = useState<'teams' | 'scorers'>('teams');
  const [showReviewSheet, setShowReviewSheet] = useState(false);
  const [showReviewLogoGen, setShowReviewLogoGen] = useState(false);

  const [syncStatus, setSyncStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [statusMessage, setStatusMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (initialDraft) {
      setForm(hydrateWizardFromTournament(initialDraft, userFullName));
    }
  }, [initialDraft?.id]);

  useEffect(() => {
    try {
      localStorage.setItem(
        TOURNAMENT_DRAFT_STORAGE_KEY,
        JSON.stringify({ ...form, wizardV2: true })
      );
      setSyncStatus((prev) => (prev === 'saving' ? prev : 'saved'));
    } catch {}
  }, [form]);

  const sportCfg = useMemo(() => getTournamentSportConfig(form.sport), [form.sport]);
  const currentStepMeta = useMemo(
    () => STEPS.find((s) => s.step === form.step) || STEPS[0],
    [form.step]
  );

  const publishValidationErrors = useMemo(() => {
    const errs: string[] = [];
    if (form.title.trim().length < 3) errs.push('Tournament English name needs at least 3 characters.');
    if (form.venue.trim().length < 3) errs.push('Venue / Ground name needs at least 3 characters.');
    if (form.description.trim().length > 0 && form.description.trim().length < 20) {
      errs.push(
        `Description needs at least 20 characters (${form.description.trim().length}/20) or leave blank for auto summary.`
      );
    }
    if (form.endDate < form.startDate) errs.push('End date must be on or after the start date.');
    if (form.registrationDeadline > form.startDate) {
      errs.push('Registration close date must be on or before the start date.');
    }
    return errs;
  }, [form]);

  const handleTitleChange = (nextTitle: string) => {
    setForm((prev) => ({
      ...prev,
      title: nextTitle,
      nameTa: prev.tamilTitleLocked ? prev.nameTa : draftTamilText(nextTitle),
    }));
  };

  const handleTamilTitleChange = (nextTamil: string) => {
    setForm((prev) => ({
      ...prev,
      nameTa: nextTamil,
      tamilTitleLocked: true,
    }));
  };

  const handleDescriptionChange = (nextDesc: string) => {
    setForm((prev) => ({
      ...prev,
      description: nextDesc,
      descriptionTa: prev.tamilDescLocked ? prev.descriptionTa : draftTamilText(nextDesc),
    }));
  };

  const handleTamilDescChange = (nextTamilDesc: string) => {
    setForm((prev) => ({
      ...prev,
      descriptionTa: nextTamilDesc,
      tamilDescLocked: true,
    }));
  };

  const toggleCategory = (cat: string) => {
    setForm((prev) => {
      const exists = prev.categories.includes(cat);
      const next = exists ? prev.categories.filter((c) => c !== cat) : [...prev.categories, cat];
      return { ...prev, categories: next.length ? next : [cat] };
    });
  };

  const buildPayload = (targetStatus: 'DRAFT' | 'UPCOMING') => {
    const liveFormatSummary = computeLiveFormatSummary(form.sport, form.formatBuilder).summaryEn;
    const rawDesc = form.description.trim();
    const effectiveDescription =
      rawDesc.length >= 20
        ? rawDesc
        : targetStatus === 'UPCOMING'
        ? `${form.title.trim() || 'Official'} (${form.sport}) tournament at ${
            form.venue.trim() || form.city
          }. ${liveFormatSummary}`
        : rawDesc;

    return {
      ...(form.id ? { id: form.id } : {}),
      title: form.title.trim() || 'Untitled Tournament Draft',
      nameTa: form.nameTa.trim() || draftTamilText(form.title),
      sport: form.sport,
      description: effectiveDescription,
      descriptionTa: form.descriptionTa.trim() || draftTamilText(effectiveDescription),
      category: form.categories[0] || 'Open',
      categories: form.categories.length ? form.categories : ['Open'],
      venue: form.venue.trim(),
      locality: form.locality.trim() || null,
      city: form.city.trim() || 'Chennai',
      mapUrl: form.mapUrl.trim() || '',
      logoUrl: form.logoUrl || null,
      logoConfig: form.logoConfig || null,
      organiserContactName: form.organiserContactName.trim() || form.organiserName.trim() || null,
      organiserPhone: form.organiserPhone.trim() || null,
      showContactToRegistered: form.showContactToRegistered,
      startDate: form.startDate,
      endDate: form.endDate,
      registrationDeadline: form.registrationDeadline,
      registrationMode: form.formatBuilder.registrationMode,
      maxParticipants:
        form.formatBuilder.registrationMode === 'FIXED_TEAMS' ? form.formatBuilder.fixedTeamCount : 64,
      competitionFormat: form.formatBuilder.formatType,
      committeeDirectEntryStage:
        form.formatBuilder.committeeDirectEntryStage === 'NONE'
          ? null
          : form.formatBuilder.committeeDirectEntryStage,
      reEntryMaxPerTeam: form.formatBuilder.reEntryMaxPerTeam,
      reEntryCutoffStage: form.formatBuilder.reEntryEnabled ? form.formatBuilder.reEntryCutoffStage : null,
      entryFeeInr: Number(form.entryFeeInr) || 0,
      reEntryEnabled: form.formatBuilder.reEntryEnabled || form.reEntryEnabled,
      reEntryFeeInr:
        form.formatBuilder.reEntryEnabled || form.reEntryEnabled
          ? Number(form.formatBuilder.reEntryFeeInr || form.reEntryFeeInr) || 0
          : 0,
      feeIncludes: form.feeIncludes,
      paymentMethodNote: form.paymentMethodNote.trim() || null,
      prizes: {
        winnerPrize: form.winnerPrize.trim(),
        runnerUpPrize: form.runnerUpPrize.trim(),
        mvpPrize: form.mvpPrize.trim(),
        otherAwards: form.otherAwards,
      },
      prizePool: form.winnerPrize.trim() || undefined,
      rules: liveFormatSummary,
      status: targetStatus,
      draftStep: form.step,
      draftData: {
        wizardVersion: 2,
        tamilTitleLocked: form.tamilTitleLocked,
        tamilDescLocked: form.tamilDescLocked,
        logoSkipped: form.logoSkipped,
        registrationOpenDate: form.registrationOpenDate,
        formatBuilder: form.formatBuilder,
        rulesDraft: form.rulesDraft,
        rulesChangeNote: form.rulesChangeNote,
        noticeAttachmentUrl: form.noticeAttachmentUrl,
        stagedTeams: form.stagedTeams,
        stagedScorers: form.stagedScorers,
      },
    };
  };

  const persistDraftToServer = async (quiet = false, overrideStep?: WizardStepNumber) => {
    setSyncStatus('saving');
    try {
      const payload = buildPayload('DRAFT');
      if (overrideStep) payload.draftStep = overrideStep;
      const res = form.id
        ? await api.patch(`/tournaments/${form.id}`, payload)
        : await api.post('/tournaments/draft', payload);
      if (res.data?.success && res.data.data?.id) {
        const savedId = res.data.data.id;
        setForm((prev) => ({ ...prev, id: savedId }));
        setSyncStatus('saved');
        if (!quiet) {
          setStatusMessage('Draft saved to Sports Ghuru — resume anytime.');
          onPublishedOrSaved(res.data.data, 'draft');
        }
        return savedId;
      }
    } catch (err: any) {
      setSyncStatus('error');
      if (!quiet) {
        const msg =
          err?.response?.data?.error?.message ||
          err?.response?.data?.message ||
          'Could not save draft right now. Your progress is still kept on this device.';
        setStatusMessage(msg);
      }
    }
    return form.id || null;
  };

  const handlePublish = async () => {
    if (publishValidationErrors.length > 0) {
      setStatusMessage(publishValidationErrors[0]);
      return;
    }
    setSubmitting(true);
    setStatusMessage('');
    try {
      const payload = buildPayload('UPCOMING');
      const res = form.id
        ? await api.patch(`/tournaments/${form.id}`, payload)
        : await api.post('/tournaments/create', payload);
      if (res.data?.success) {
        const savedTournament = res.data.data;
        const tid = savedTournament?.id;
        if (tid) {
          try {
            await api.put(`/tournament-os/${tid}/stages`, {
              stages: form.formatBuilder.stages,
            });
            const activeRules = form.rulesDraft
              .filter((r) => r.checked !== false)
              .map((r, i) => ({
                source: r.source,
                ruleKey: r.ruleKey || null,
                textEn: r.textEn,
                textTa: r.textTa || draftTamilText(r.textEn),
                isApproved: r.source === 'NOTICE' ? false : true,
                noticeAttachmentUrl: r.noticeAttachmentUrl || form.noticeAttachmentUrl || null,
                sortOrder: i,
              }));
            if (activeRules.length > 0) {
              const rulesRes = await api.post(`/tournament-os/${tid}/rules`, {
                rules: activeRules,
                changeNote: form.rulesChangeNote || 'Initial tournament rules',
              });
              const explicitlyApprovedNotices = form.rulesDraft.filter(
                (r) => r.source === 'NOTICE' && r.isApproved
              );
              if (explicitlyApprovedNotices.length > 0 && Array.isArray(rulesRes.data?.data?.rules)) {
                const approvedTexts = new Set(explicitlyApprovedNotices.map((x) => x.textEn));
                const ids = rulesRes.data.data.rules
                  .filter((row: any) => row.source === 'NOTICE' && approvedTexts.has(row.textEn))
                  .map((row: any) => row.id);
                if (ids.length > 0) {
                  await api.post(`/tournament-os/${tid}/rules/approve-notice`, { ruleIds: ids });
                }
              }
            }
            for (const tm of form.stagedTeams) {
              await api
                .post(`/tournament-os/${tid}/teams`, {
                  teamId: tm.teamId || null,
                  nameEn: tm.nameEn,
                  nameTa: tm.nameTa,
                  logoUrl: tm.logoUrl || null,
                  locality: tm.locality || undefined,
                  jerseyColor: tm.jerseyColor || undefined,
                  captainName: tm.captainName || undefined,
                  captainPhone: tm.captainPhone || undefined,
                  seedNumber: tm.seedNumber || undefined,
                  paymentStatus: tm.paymentStatus || 'PENDING',
                  registrationStatus: tm.registrationStatus || 'CONFIRMED',
                  isCommitteeTeam: Boolean(tm.isCommitteeTeam),
                  squad: tm.squad || [],
                })
                .catch(() => {});
            }
            for (const sc of form.stagedScorers) {
              await api
                .post(`/tournament-os/${tid}/scorers`, {
                  userId: sc.userId || null,
                  scorerName: sc.scorerName,
                  invitedPhone: sc.invitedPhone || null,
                  fixtureId: sc.fixtureId || null,
                })
                .catch(() => {});
            }
          } catch {
            // Non-blocking: tournament already published; organiser can adjust in portal
          }
        }
        localStorage.removeItem(TOURNAMENT_DRAFT_STORAGE_KEY);
        setShowReviewSheet(false);
        onPublishedOrSaved(savedTournament, 'published');
        setForm(buildDefaultState(userFullName));
        setStatusMessage('Tournament published! Ready for teams and live scoring.');
      }
    } catch (err: any) {
      setStatusMessage(
        err?.response?.data?.error?.message || err?.response?.data?.message || 'Failed to publish tournament.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const goStep = (nextStep: WizardStepNumber) => {
    setForm((prev) => ({ ...prev, step: nextStep }));
    void persistDraftToServer(true, nextStep);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resetWizardDraft = () => {
    localStorage.removeItem(TOURNAMENT_DRAFT_STORAGE_KEY);
    setForm(buildDefaultState(userFullName));
    setShowReviewSheet(false);
    setStatusMessage('');
  };

  const extraSports = useMemo(
    () =>
      DEFAULT_SPORTS.filter(
        (s) => !TOURNAMENT_SPORTS.some((ts) => ts.toLowerCase() === s.name.toLowerCase())
      ),
    []
  );

  const progressPct = Math.round((form.step / 5) * 100);

  return (
    <div className="w-full max-w-full overflow-x-hidden pb-24" style={{ color: 'var(--ink)' }}>
      {/* Clean Top Progress: "Step X of 5 · Name" + Slim Bar */}
      <header className="space-y-3 pb-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[13px] font-bold" style={{ color: 'var(--muted)' }}>
              Step {form.step} of 5 · {currentStepMeta.name}
            </p>
            <h2 className="sg-title-screen truncate">{currentStepMeta.name}</h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className="text-[12px] font-medium inline-flex items-center gap-1"
              style={{ color: 'var(--muted)' }}
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-[#10b981]" />
              {syncStatus === 'saving' ? 'Saving' : 'Saved'}
            </span>
            {(form.title || form.id) && (
              <button
                type="button"
                onClick={resetWizardDraft}
                title="Reset draft"
                aria-label="Reset draft"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl transition hover:bg-slate-500/10"
                style={{ color: 'var(--muted)' }}
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Slim Progress Bar */}
        <div
          className="h-1.5 w-full rounded-full overflow-hidden"
          style={{ background: 'color-mix(in srgb, var(--ink) 10%, transparent)' }}
          role="progressbar"
          aria-valuenow={form.step}
          aria-valuemin={1}
          aria-valuemax={5}
        >
          <div
            className="h-full rounded-full bg-[#047857] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </header>

      {statusMessage && (
        <div
          role="status"
          className="mb-6 rounded-2xl px-4 py-3 text-[14px] font-semibold flex items-center gap-2.5 bg-[#047857]/12 text-[#047857] dark:text-emerald-300"
        >
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span className="flex-1">{statusMessage}</span>
        </div>
      )}

      {/* ================= STEP 1: BASICS & LOGO ================= */}
      {form.step === 1 && (
        <div className="space-y-8">
          <RescueSection title="1. Select Sport">
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
              {TOURNAMENT_SPORTS.map((sp) => {
                const cfg = TOURNAMENT_SPORT_CONFIGS[sp];
                const selected = form.sport.toLowerCase() === sp.toLowerCase();
                return (
                  <OptionCard
                    key={sp}
                    layout="tile"
                    selected={selected}
                    title={cfg.sport}
                    description={cfg.shortDescEn}
                    icon={cfg.icon}
                    onSelect={() =>
                      setForm((prev) => ({
                        ...prev,
                        sport: sp,
                        categories: prev.categories.filter((c) => cfg.categories.includes(c)).length
                          ? prev.categories
                          : [cfg.categories[0] || 'Open'],
                        formatBuilder:
                          prev.sport === sp ? prev.formatBuilder : createDefaultFormatConfig(sp),
                        rulesDraft:
                          prev.sport === sp ? prev.rulesDraft : createDefaultRulesForSport(sp),
                      }))
                    }
                  />
                );
              })}
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowMoreSports((v) => !v)}
                className="min-h-[44px] inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#047857] dark:text-emerald-400"
              >
                {showMoreSports ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                {showMoreSports ? 'Hide other sports' : 'More sports (Swimming, Athletics, Tennis…)'}
              </button>

              {showMoreSports && (
                <div className="flex flex-wrap gap-2 pt-2">
                  {extraSports.map((sp) => {
                    const selected = form.sport.toLowerCase() === sp.name.toLowerCase();
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => {
                          const nextCfg = getTournamentSportConfig(sp.name);
                          setForm((prev) => ({
                            ...prev,
                            sport: sp.name,
                            categories: prev.categories.length
                              ? prev.categories
                              : [nextCfg.categories[0] || 'Open'],
                            formatBuilder: createDefaultFormatConfig(sp.name),
                            rulesDraft: createDefaultRulesForSport(sp.name),
                          }));
                        }}
                        className={`min-h-[44px] px-4 rounded-xl text-[14px] font-semibold border transition ${
                          selected
                            ? 'bg-[#047857] text-white border-[#047857]'
                            : 'border-[var(--border)]'
                        }`}
                      >
                        {sp.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </RescueSection>

          <RescueSection title="2. Tournament Name">
            <FormField label="Tournament Name (English)" htmlFor="wiz-title-en" required>
              <TextField
                id="wiz-title-en"
                placeholder="e.g. Chennai Floodlit Cricket Cup 2026"
                value={form.title}
                onChange={(e) => handleTitleChange(e.target.value)}
              />
            </FormField>

            <FormField
              label="Tournament Name (தமிழ்)"
              htmlFor="wiz-title-ta"
              helper={form.tamilTitleLocked ? 'Manual Tamil edit kept' : 'Auto-generated from English'}
            >
              <TextField
                id="wiz-title-ta"
                placeholder="தமிழில் போட்டிப் பெயர்"
                value={form.nameTa}
                onChange={(e) => handleTamilTitleChange(e.target.value)}
              />
            </FormField>
            {form.tamilTitleLocked && (
              <QuietActionButton
                type="button"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    tamilTitleLocked: false,
                    nameTa: draftTamilText(prev.title),
                  }))
                }
              >
                Re-sync Tamil from English
              </QuietActionButton>
            )}
          </RescueSection>

          <RescueSection title="3. Category">
            <div className="flex flex-wrap gap-2">
              {sportCfg.categories.map((cat) => {
                const active = form.categories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCategory(cat)}
                    className={`min-h-[44px] px-4 rounded-xl text-[14px] font-semibold border transition ${
                      active
                        ? 'bg-[#047857] text-white border-[#047857]'
                        : 'border-[var(--border)]'
                    }`}
                  >
                    {active ? '✓ ' : ''}
                    {cat}
                  </button>
                );
              })}
              {form.categories
                .filter((c) => !sportCfg.categories.includes(c))
                .map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCategory(cat)}
                    className="min-h-[44px] px-4 rounded-xl text-[14px] font-semibold bg-[#047857] text-white border border-[#047857]"
                  >
                    ✓ {cat}
                  </button>
                ))}
            </div>

            {!showCustomCategory ? (
              <QuietActionButton type="button" onClick={() => setShowCustomCategory(true)}>
                <Plus className="w-4 h-4" /> Add custom category
              </QuietActionButton>
            ) : (
              <div className="flex gap-2 items-center pt-1">
                <input
                  type="text"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="e.g. U-17 Girls or Ward 45"
                  className="sg-input flex-1"
                />
                <QuietActionButton
                  type="button"
                  onClick={() => {
                    const clean = customCategory.trim();
                    if (clean && !form.categories.includes(clean)) {
                      setForm((prev) => ({ ...prev, categories: [...prev.categories, clean] }));
                    }
                    setCustomCategory('');
                    setShowCustomCategory(false);
                  }}
                >
                  Add
                </QuietActionButton>
              </div>
            )}
          </RescueSection>

          <RescueSection title="4. Venue & Dates">
            <FormField label="Venue / Ground Name" htmlFor="wiz-venue" required>
              <TextField
                id="wiz-venue"
                placeholder="e.g. YMCA Royapettah Ground"
                value={form.venue}
                onChange={(e) => setForm((prev) => ({ ...prev, venue: e.target.value }))}
              />
            </FormField>

            <FormField label="Area / Locality" htmlFor="wiz-locality">
              <TextField
                id="wiz-locality"
                list="sg-chennai-localities"
                placeholder="e.g. Anna Nagar, Mylapore"
                value={form.locality}
                onChange={(e) => setForm((prev) => ({ ...prev, locality: e.target.value }))}
              />
            </FormField>
            <datalist id="sg-chennai-localities">
              {CHENNAI_LOCALITIES.map((loc) => (
                <option key={loc} value={loc} />
              ))}
            </datalist>

            <div className="grid grid-cols-2 gap-3">
              <FormField label="Start Date" htmlFor="wiz-start" required>
                <input
                  id="wiz-start"
                  type="date"
                  value={form.startDate}
                  onChange={(e) => setForm((prev) => ({ ...prev, startDate: e.target.value }))}
                  className="sg-input"
                />
              </FormField>
              <FormField label="End Date" htmlFor="wiz-end" required>
                <input
                  id="wiz-end"
                  type="date"
                  value={form.endDate}
                  onChange={(e) => setForm((prev) => ({ ...prev, endDate: e.target.value }))}
                  className="sg-input"
                />
              </FormField>
            </div>

            <FormField label="Registration Closes" htmlFor="wiz-reg-close" required>
              <input
                id="wiz-reg-close"
                type="date"
                value={form.registrationDeadline}
                onChange={(e) => setForm((prev) => ({ ...prev, registrationDeadline: e.target.value }))}
                className="sg-input"
              />
            </FormField>
          </RescueSection>

          <RescueSection
            title="5. Tournament Logo"
            helper="Upload your crest or generate an SVG emblem later."
          >
            <RescueCard>
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <TournamentLogoBadge
                    logoUrl={form.logoUrl}
                    logoConfig={form.logoConfig}
                    title={form.title || 'Tournament'}
                    sport={form.sport}
                    size={52}
                  />
                  <div className="min-w-0">
                    <p className="text-[15px] font-bold truncate">
                      {form.logoUrl || form.logoConfig ? 'Logo ready' : 'No logo selected yet'}
                    </p>
                    <p className="sg-helper truncate">
                      {form.logoSkipped
                        ? 'Will auto-generate on publish'
                        : 'Square 1:1 crest or SVG vector badge'}
                    </p>
                  </div>
                </div>
                <QuietActionButton
                  type="button"
                  onClick={() => {
                    setLogoSheetTab('upload');
                    setShowLogoSheet(true);
                  }}
                >
                  <ImageIcon className="w-4 h-4 text-[#047857]" />
                  {form.logoUrl || form.logoConfig ? 'Change' : 'Upload / Create'}
                </QuietActionButton>
              </div>
              {!form.logoUrl && !form.logoConfig && (
                <div className="pt-3 mt-3 border-t" style={{ borderColor: 'var(--border)' }}>
                  <QuietActionButton
                    type="button"
                    onClick={() => {
                      setForm((prev) => ({ ...prev, logoUrl: null, logoSkipped: true }));
                      setStatusMessage('Auto-generated sport emblem ready — you can customize anytime.');
                    }}
                  >
                    <Sparkles className="w-4 h-4 text-[#047857]" /> Generate for me later
                  </QuietActionButton>
                </div>
              )}
            </RescueCard>
          </RescueSection>

          {/* Collapsed by default: Description, map link, contact toggle */}
          <div>
            <button
              type="button"
              onClick={() => setShowBasicsAdvanced((v) => !v)}
              className="w-full min-h-[48px] flex items-center justify-between py-2 text-[15px] font-bold text-[#047857] dark:text-emerald-400"
            >
              <span>Advanced details (Description, Map link, Contact privacy)</span>
              {showBasicsAdvanced ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
            </button>

            {showBasicsAdvanced && (
              <div className="space-y-4 pt-3">
                <FormField label="City" htmlFor="wiz-city">
                  <TextField
                    id="wiz-city"
                    value={form.city}
                    onChange={(e) => setForm((prev) => ({ ...prev, city: e.target.value }))}
                  />
                </FormField>
                <FormField label="Google Maps Link" htmlFor="wiz-map">
                  <TextField
                    id="wiz-map"
                    type="url"
                    placeholder="https://maps.google.com/..."
                    value={form.mapUrl}
                    onChange={(e) => setForm((prev) => ({ ...prev, mapUrl: e.target.value }))}
                  />
                </FormField>
                <FormField label="Registration Opens" htmlFor="wiz-reg-open">
                  <input
                    id="wiz-reg-open"
                    type="date"
                    value={form.registrationOpenDate}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, registrationOpenDate: e.target.value }))
                    }
                    className="sg-input"
                  />
                </FormField>

                <FormField label="Organiser / Committee Name" htmlFor="wiz-org-name">
                  <TextField
                    id="wiz-org-name"
                    placeholder="e.g. Marina Youth Club"
                    value={form.organiserName}
                    onChange={(e) => setForm((prev) => ({ ...prev, organiserName: e.target.value }))}
                  />
                </FormField>
                <FormField label="Contact Person" htmlFor="wiz-contact-person">
                  <TextField
                    id="wiz-contact-person"
                    placeholder="Coordinator name"
                    value={form.organiserContactName}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, organiserContactName: e.target.value }))
                    }
                  />
                </FormField>
                <FormField label="Private WhatsApp Number" htmlFor="wiz-org-phone">
                  <TextField
                    id="wiz-org-phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="10-digit mobile"
                    value={form.organiserPhone}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        organiserPhone: sanitizeMobileDigits(e.target.value),
                      }))
                    }
                  />
                </FormField>
                <SwitchToggle
                  label="Show WhatsApp to registered teams only"
                  description="Public visitors never see your personal number."
                  checked={form.showContactToRegistered}
                  onChange={(checked) =>
                    setForm((prev) => ({ ...prev, showContactToRegistered: checked }))
                  }
                />

                <FormField
                  label="Description (English)"
                  htmlFor="wiz-desc-en"
                  helper="Optional — auto-summarized from format if left empty."
                >
                  <textarea
                    id="wiz-desc-en"
                    rows={3}
                    placeholder="Ground surface, floodlights, rule highlights..."
                    value={form.description}
                    onChange={(e) => handleDescriptionChange(e.target.value)}
                    className="w-full rounded-xl border px-4 py-3 text-[16px] bg-transparent"
                    style={{ borderColor: 'var(--border)', color: 'var(--ink)' }}
                  />
                </FormField>

                <FormField
                  label="Description (தமிழ்)"
                  htmlFor="wiz-desc-ta"
                  helper={form.tamilDescLocked ? 'Manual edit kept' : 'Auto-draft from English'}
                >
                  <textarea
                    id="wiz-desc-ta"
                    rows={3}
                    placeholder="போட்டி சுருக்கம் தமிழில்..."
                    value={form.descriptionTa}
                    onChange={(e) => handleTamilDescChange(e.target.value)}
                    className="w-full rounded-xl border px-4 py-3 text-[16px] bg-transparent"
                    style={{ borderColor: 'var(--border)', color: 'var(--ink)' }}
                  />
                </FormField>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= STEP 2: FEES & PRIZES ================= */}
      {form.step === 2 && (
        <div className="space-y-8">
          <RescueSection title="Entry Fee">
            <FormField
              label="Entry Fee per Team (₹)"
              htmlFor="wiz-fee"
              helper="Set to ₹0 for free community entry."
            >
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({ ...prev, entryFeeInr: Math.max(0, prev.entryFeeInr - 250) }))
                  }
                  aria-label="Decrease entry fee by 250"
                  className="min-h-[52px] min-w-[52px] inline-flex items-center justify-center rounded-xl border transition"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <Minus className="w-5 h-5" />
                </button>
                <input
                  id="wiz-fee"
                  type="number"
                  min={0}
                  step={50}
                  value={form.entryFeeInr}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, entryFeeInr: Math.max(0, Number(e.target.value)) }))
                  }
                  className="sg-input text-center font-extrabold tabular-nums flex-1"
                />
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({ ...prev, entryFeeInr: prev.entryFeeInr + 250 }))
                  }
                  aria-label="Increase entry fee by 250"
                  className="min-h-[52px] min-w-[52px] inline-flex items-center justify-center rounded-xl border transition"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>
            </FormField>

            <SwitchToggle
              label="Allow Re-Entry Fee"
              description="Eliminated teams can pay to enter a comeback slot."
              checked={form.reEntryEnabled}
              onChange={(checked) =>
                setForm((prev) => ({
                  ...prev,
                  reEntryEnabled: checked,
                  formatBuilder: { ...prev.formatBuilder, reEntryEnabled: checked },
                }))
              }
            />

            {form.reEntryEnabled && (
              <FormField label="Re-Entry Fee (₹)" htmlFor="wiz-refee">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => {
                        const nextFee = Math.max(0, prev.reEntryFeeInr - 250);
                        return {
                          ...prev,
                          reEntryFeeInr: nextFee,
                          formatBuilder: { ...prev.formatBuilder, reEntryFeeInr: nextFee },
                        };
                      })
                    }
                    aria-label="Decrease re-entry fee by 250"
                    className="min-h-[52px] min-w-[52px] inline-flex items-center justify-center rounded-xl border"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <Minus className="w-5 h-5" />
                  </button>
                  <input
                    id="wiz-refee"
                    type="number"
                    min={0}
                    step={50}
                    value={form.reEntryFeeInr}
                    onChange={(e) => {
                      const nextFee = Math.max(0, Number(e.target.value));
                      setForm((prev) => ({
                        ...prev,
                        reEntryFeeInr: nextFee,
                        formatBuilder: { ...prev.formatBuilder, reEntryFeeInr: nextFee },
                      }));
                    }}
                    className="sg-input text-center font-extrabold tabular-nums flex-1"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => {
                        const nextFee = prev.reEntryFeeInr + 250;
                        return {
                          ...prev,
                          reEntryFeeInr: nextFee,
                          formatBuilder: { ...prev.formatBuilder, reEntryFeeInr: nextFee },
                        };
                      })
                    }
                    aria-label="Increase re-entry fee by 250"
                    className="min-h-[52px] min-w-[52px] inline-flex items-center justify-center rounded-xl border"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
              </FormField>
            )}
          </RescueSection>

          <RescueSection title="Prizes (3 Key Awards)">
            <FormField label="Winner Prize" htmlFor="wiz-prize-winner">
              <TextField
                id="wiz-prize-winner"
                value={form.winnerPrize}
                onChange={(e) => setForm((prev) => ({ ...prev, winnerPrize: e.target.value }))}
                placeholder="e.g. ₹15,000 + Trophy"
              />
            </FormField>
            <FormField label="Runner-Up Prize" htmlFor="wiz-prize-runner">
              <TextField
                id="wiz-prize-runner"
                value={form.runnerUpPrize}
                onChange={(e) => setForm((prev) => ({ ...prev, runnerUpPrize: e.target.value }))}
                placeholder="e.g. ₹7,500 + Shield"
              />
            </FormField>
            <FormField label="Best Player / MVP" htmlFor="wiz-prize-mvp">
              <TextField
                id="wiz-prize-mvp"
                value={form.mvpPrize}
                onChange={(e) => setForm((prev) => ({ ...prev, mvpPrize: e.target.value }))}
                placeholder="e.g. ₹2,000 + Best Player Award"
              />
            </FormField>
          </RescueSection>

          {/* Fee includes, UPI note, Special awards hidden behind "Add details" */}
          <div>
            <button
              type="button"
              onClick={() => setShowFeeDetails((v) => !v)}
              className="w-full min-h-[48px] flex items-center justify-between py-2 text-[15px] font-bold text-[#047857] dark:text-emerald-400"
            >
              <span>Add details (What fee includes, UPI note, special awards)</span>
              {showFeeDetails ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
            </button>

            {showFeeDetails && (
              <div className="space-y-6 pt-3">
                <div className="space-y-3">
                  <p className="text-[14px] font-bold">What Entry Fee Includes</p>
                  <div className="flex flex-wrap gap-2">
                    {[...new Set([...FEE_INCLUDE_PRESETS, ...form.feeIncludes])].map((item) => {
                      const checked = form.feeIncludes.includes(item);
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              feeIncludes: checked
                                ? prev.feeIncludes.filter((x) => x !== item)
                                : [...prev.feeIncludes, item],
                            }))
                          }
                          className={`min-h-[44px] px-3.5 rounded-xl text-[13px] font-semibold border ${
                            checked
                              ? 'bg-[#047857] text-white border-[#047857]'
                              : 'border-[var(--border)]'
                          }`}
                        >
                          {checked ? '✓ ' : '+ '}
                          {item}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={customFeeInclude}
                      onChange={(e) => setCustomFeeInclude(e.target.value)}
                      placeholder="Add custom item (e.g. Mineral water)"
                      className="sg-input flex-1"
                    />
                    <QuietActionButton
                      type="button"
                      onClick={() => {
                        const clean = customFeeInclude.trim();
                        if (clean && !form.feeIncludes.includes(clean)) {
                          setForm((prev) => ({ ...prev, feeIncludes: [...prev.feeIncludes, clean] }));
                        }
                        setCustomFeeInclude('');
                      }}
                    >
                      Add
                    </QuietActionButton>
                  </div>
                </div>

                <FormField
                  label="Payment Method Note (Private)"
                  htmlFor="wiz-paynote"
                  helper="Visible only to you and team coordinators."
                >
                  <TextField
                    id="wiz-paynote"
                    value={form.paymentMethodNote}
                    onChange={(e) => setForm((prev) => ({ ...prev, paymentMethodNote: e.target.value }))}
                    placeholder="e.g. UPI: sportsclub@okaxis or pay before toss"
                  />
                </FormField>

                <div className="space-y-3">
                  <p className="text-[14px] font-bold">Special / Other Awards</p>
                  {form.otherAwards.map((aw, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 py-2 border-b"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <span className="text-[14px] font-semibold">
                        {aw.label}: <span className="text-[#047857]">{aw.amount}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            otherAwards: prev.otherAwards.filter((_, i) => i !== idx),
                          }))
                        }
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-rose-500"
                        aria-label="Remove award"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={newAwardLabel}
                      onChange={(e) => setNewAwardLabel(e.target.value)}
                      placeholder="Award title (e.g. Orange Cap / Best Defender)"
                      className="sg-input"
                    />
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newAwardAmount}
                        onChange={(e) => setNewAwardAmount(e.target.value)}
                        placeholder="Amount / Trophy (e.g. ₹1,500)"
                        className="sg-input flex-1"
                      />
                      <QuietActionButton
                        type="button"
                        onClick={() => {
                          if (!newAwardLabel.trim()) return;
                          setForm((prev) => ({
                            ...prev,
                            otherAwards: [
                              ...prev.otherAwards,
                              {
                                label: newAwardLabel.trim(),
                                amount: newAwardAmount.trim() || 'Trophy',
                              },
                            ],
                          }));
                          setNewAwardLabel('');
                          setNewAwardAmount('');
                        }}
                      >
                        <Plus className="w-4 h-4" /> Award
                      </QuietActionButton>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= STEP 3: FORMAT ================= */}
      {form.step === 3 && (
        <TournamentFormatBuilderStep
          sport={form.sport}
          value={form.formatBuilder}
          onChange={(nextFmt) =>
            setForm((prev) => ({
              ...prev,
              formatBuilder: nextFmt,
              reEntryEnabled: nextFmt.reEntryEnabled,
              reEntryFeeInr: nextFmt.reEntryFeeInr,
            }))
          }
        />
      )}

      {/* ================= STEP 4: RULES & NOTICE ================= */}
      {form.step === 4 && (
        <TournamentRulesStep
          sport={form.sport}
          rules={form.rulesDraft}
          onChange={(nextRules) => setForm((prev) => ({ ...prev, rulesDraft: nextRules }))}
          changeNote={form.rulesChangeNote}
          onChangeNote={(val) => setForm((prev) => ({ ...prev, rulesChangeNote: val }))}
          noticeText={form.noticeText}
          onNoticeTextChange={(val) => setForm((prev) => ({ ...prev, noticeText: val }))}
          noticeAttachmentUrl={form.noticeAttachmentUrl}
          onNoticeAttachmentChange={(url) =>
            setForm((prev) => ({ ...prev, noticeAttachmentUrl: url }))
          }
          onExtractNoticeFromText={() => {
            const lines = form.noticeText
              .split(/\r?\n|(?<=\.)\s+(?=\d+[.)])/)
              .map((s) => s.replace(/^\s*(?:[-*•]+|\d+[.)])\s*/, '').trim())
              .filter((s) => s.length >= 6)
              .slice(0, 25);
            if (lines.length === 0) return;
            const drafts: RuleDraftItem[] = lines.map((line, i) => ({
              source: 'NOTICE',
              ruleKey: `notice_${Date.now()}_${i}`,
              checked: true,
              textEn: line,
              textTa: draftTamilText(line),
              isApproved: false,
              noticeAttachmentUrl: form.noticeAttachmentUrl || null,
              sortOrder: 50 + i,
            }));
            setForm((prev) => ({
              ...prev,
              rulesDraft: [
                ...prev.rulesDraft.filter((r) => !(r.source === 'NOTICE' && !r.isApproved)),
                ...drafts,
              ],
            }));
            setStatusMessage(
              `Extracted ${drafts.length} draft rule(s) — review and approve before they appear publicly.`
            );
          }}
        />
      )}

      {/* ================= STEP 5: TEAMS & SCORERS ================= */}
      {form.step === 5 && (
        <div className="space-y-6">
          {/* Clean 2-tab task switcher so Teams and Scorers stay focused */}
          <div className="grid grid-cols-2 gap-2.5">
            <OptionCard
              layout="tile"
              selected={step5View === 'teams'}
              title={`Teams (${form.stagedTeams.length})`}
              description="Add registered teams"
              onSelect={() => setStep5View('teams')}
            />
            <OptionCard
              layout="tile"
              selected={step5View === 'scorers'}
              title={`Scorers (${form.stagedScorers.length})`}
              description="Invite live scorers"
              onSelect={() => setStep5View('scorers')}
            />
          </div>

          {step5View === 'teams' ? (
            <TournamentTeamsPanel
              tournamentId={form.id}
              sport={form.sport}
              stagedTeams={form.stagedTeams}
              onStagedTeamsChange={(teams) => setForm((prev) => ({ ...prev, stagedTeams: teams }))}
              onStatusMessage={(msg) => setStatusMessage(msg)}
            />
          ) : (
            <TournamentScorersPanel
              tournamentId={form.id}
              tournamentTitle={form.title || 'Tournament'}
              stagedScorers={form.stagedScorers}
              onStagedScorersChange={(scorers) =>
                setForm((prev) => ({ ...prev, stagedScorers: scorers }))
              }
              onStatusMessage={(msg) => setStatusMessage(msg)}
            />
          )}
        </div>
      )}

      {/* ================= STICKY BOTTOM ACTION BAR ================= */}
      <div
        className="sticky bottom-0 z-20 mt-6 -mx-4 px-4 py-3 border-t backdrop-blur flex items-center justify-between gap-3"
        style={{
          borderColor: 'var(--border)',
          background: 'color-mix(in srgb, var(--surface) 94%, transparent)',
        }}
      >
        <div className="flex items-center gap-1 shrink-0">
          {form.step > 1 && (
            <QuietActionButton
              type="button"
              onClick={() => goStep((form.step - 1) as WizardStepNumber)}
            >
              <ChevronLeft className="w-4 h-4" /> Back
            </QuietActionButton>
          )}
          <QuietActionButton type="button" onClick={() => persistDraftToServer(false)}>
            <Save className="w-4 h-4 text-[#047857]" /> Save Draft
          </QuietActionButton>
        </div>

        <PrimaryActionButton
          type="button"
          fullWidthOnMobile={false}
          className="flex-1 sm:flex-initial sm:min-w-[200px]"
          onClick={() => {
            if (form.step < 5) {
              goStep((form.step + 1) as WizardStepNumber);
            } else {
              setShowReviewSheet(true);
            }
          }}
        >
          <span>{currentStepMeta.primaryCta}</span>
          <ChevronRight className="w-4 h-4" />
        </PrimaryActionButton>
      </div>

      {/* ================= FOCUSED LOGO UPLOAD / GENERATOR SHEET ================= */}
      {showLogoSheet && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Tournament Logo Studio"
        >
          <div
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-4 sm:p-6 space-y-5"
            style={{ background: 'var(--surface)', color: 'var(--ink)' }}
          >
            <div className="flex items-center justify-between">
              <h3 className="sg-title-section">Tournament Logo</h3>
              <button
                type="button"
                onClick={() => setShowLogoSheet(false)}
                aria-label="Close logo studio"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <OptionCard
                layout="tile"
                selected={logoSheetTab === 'upload'}
                title="Upload & Crop"
                description="Square 1:1 crest"
                onSelect={() => setLogoSheetTab('upload')}
              />
              <OptionCard
                layout="tile"
                selected={logoSheetTab === 'generate'}
                title="SVG Emblem"
                description="6 custom styles"
                onSelect={() => setLogoSheetTab('generate')}
              />
            </div>

            {logoSheetTab === 'upload' ? (
              <SquareLogoUploadCropper
                value={form.logoUrl}
                onChange={(url) =>
                  setForm((prev) => ({
                    ...prev,
                    logoUrl: url,
                    logoSkipped: !url,
                  }))
                }
              />
            ) : (
              <TournamentLogoGeneratorStudio
                title={form.title}
                sport={form.sport}
                locality={form.locality || form.city}
                startDate={form.startDate}
                selectedConfig={form.logoConfig}
                onApplyLogo={(dataUrl, cfg) => {
                  setForm((prev) => ({
                    ...prev,
                    logoUrl: dataUrl || null,
                    logoConfig: cfg,
                    logoSkipped: false,
                  }));
                  setStatusMessage('Custom SVG emblem applied.');
                }}
              />
            )}

            <PrimaryActionButton type="button" onClick={() => setShowLogoSheet(false)}>
              Done
            </PrimaryActionButton>
          </div>
        </div>
      )}

      {/* ================= FINAL REVIEW & PUBLISH SUMMARY SHEET ================= */}
      {showReviewSheet && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Review and Publish Tournament"
        >
          <div
            className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-4 sm:p-6 space-y-6"
            style={{ background: 'var(--surface)', color: 'var(--ink)' }}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="sg-helper font-bold uppercase tracking-wider">Final Check</p>
                <h3 className="sg-title-screen">Review &amp; Publish</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowReviewSheet(false)}
                aria-label="Close review summary"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Hero Preview */}
            <RescueCard>
              <div className="flex items-center gap-3.5">
                <TournamentLogoBadge
                  logoUrl={form.logoUrl}
                  logoConfig={form.logoConfig}
                  title={form.title || 'Tournament'}
                  sport={form.sport}
                  size={56}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-bold text-[#047857] dark:text-emerald-400">
                    {sportCfg.icon} {form.sport} · {form.categories.join(', ')}
                  </p>
                  <h4 className="sg-title-section truncate">{form.title || 'Untitled Tournament'}</h4>
                  <p className="sg-helper truncate">{form.nameTa || draftTamilText(form.title)}</p>
                </div>
              </div>
              {!form.logoUrl && (
                <div className="pt-3 mt-3 border-t flex items-center justify-between gap-2" style={{ borderColor: 'var(--border)' }}>
                  <span className="sg-helper">Want a custom SVG crest before publishing?</span>
                  <QuietActionButton
                    type="button"
                    onClick={() => setShowReviewLogoGen((v) => !v)}
                  >
                    {showReviewLogoGen ? 'Hide SVG Studio' : 'Pick SVG Emblem'}
                  </QuietActionButton>
                </div>
              )}
            </RescueCard>

            {showReviewLogoGen && !form.logoUrl && (
              <TournamentLogoGeneratorStudio
                title={form.title}
                sport={form.sport}
                locality={form.locality || form.city}
                startDate={form.startDate}
                selectedConfig={form.logoConfig}
                onApplyLogo={(dataUrl, cfg) => {
                  setForm((prev) => ({
                    ...prev,
                    logoUrl: dataUrl || null,
                    logoConfig: cfg,
                    logoSkipped: false,
                  }));
                  setShowReviewLogoGen(false);
                }}
              />
            )}

            {/* Flat Summary Sections with Edit Jumps */}
            <div className="space-y-5">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                    Basics &amp; Venue
                  </span>
                  <QuietActionButton
                    type="button"
                    onClick={() => {
                      setShowReviewSheet(false);
                      goStep(1);
                    }}
                  >
                    Edit
                  </QuietActionButton>
                </div>
                <p className="text-[15px] font-semibold flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#047857] shrink-0" />
                  <span>{form.venue || 'Venue missing'}, {form.locality || form.city}</span>
                </p>
                <p className="sg-helper flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 shrink-0" />
                  <span>{form.startDate} → {form.endDate} · Reg closes {form.registrationDeadline}</span>
                </p>
              </div>

              <div className="space-y-1 pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                    Fees &amp; Prizes
                  </span>
                  <QuietActionButton
                    type="button"
                    onClick={() => {
                      setShowReviewSheet(false);
                      goStep(2);
                    }}
                  >
                    Edit
                  </QuietActionButton>
                </div>
                <p className="text-[16px] font-extrabold tabular-nums">
                  {form.entryFeeInr > 0 ? `₹${form.entryFeeInr} Entry` : 'Free Entry'}
                  {form.reEntryEnabled ? ` · ₹${form.reEntryFeeInr} Re-entry` : ''}
                </p>
                <p className="sg-helper">
                  Winner: {form.winnerPrize} · Runner: {form.runnerUpPrize}
                </p>
              </div>

              <div className="space-y-1 pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                    Format &amp; Stages
                  </span>
                  <QuietActionButton
                    type="button"
                    onClick={() => {
                      setShowReviewSheet(false);
                      goStep(3);
                    }}
                  >
                    Edit
                  </QuietActionButton>
                </div>
                <p className="text-[14px] font-semibold text-[#047857] dark:text-emerald-400">
                  {computeLiveFormatSummary(form.sport, form.formatBuilder).summaryEn}
                </p>
              </div>

              <div className="space-y-1 pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                    Rules &amp; Notice
                  </span>
                  <QuietActionButton
                    type="button"
                    onClick={() => {
                      setShowReviewSheet(false);
                      goStep(4);
                    }}
                  >
                    Edit
                  </QuietActionButton>
                </div>
                <p className="text-[15px] font-semibold">
                  {form.rulesDraft.filter((r) => r.checked !== false && r.isApproved).length} approved rules active
                </p>
                {form.rulesDraft.some((r) => r.source === 'NOTICE' && !r.isApproved) && (
                  <p className="sg-helper text-amber-500 font-semibold">
                    Unapproved notice drafts stay hidden until approved in Rules.
                  </p>
                )}
              </div>

              <div className="space-y-1 pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                    Teams &amp; Scorers
                  </span>
                  <QuietActionButton
                    type="button"
                    onClick={() => {
                      setShowReviewSheet(false);
                      goStep(5);
                    }}
                  >
                    Edit
                  </QuietActionButton>
                </div>
                <p className="text-[15px] font-semibold">
                  {form.stagedTeams.length} team(s) staged · {form.stagedScorers.length} scorer(s) assigned
                </p>
              </div>
            </div>

            {publishValidationErrors.length > 0 && (
              <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-[14px] space-y-1.5">
                <p className="font-extrabold text-amber-600 dark:text-amber-300">Before Publishing:</p>
                <ul className="list-disc pl-5 space-y-1">
                  {publishValidationErrors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            {statusMessage && (
              <div
                role="alert"
                className="rounded-2xl border border-rose-500/40 bg-rose-500/12 p-3.5 text-[14px] font-semibold text-rose-400 flex items-start gap-2.5"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{statusMessage}</span>
              </div>
            )}

            <div className="space-y-2 pt-2">
              <PrimaryActionButton
                type="button"
                disabled={submitting || publishValidationErrors.length > 0}
                onClick={handlePublish}
              >
                <Check className="w-5 h-5" />
                {submitting ? 'Publishing...' : 'Publish Tournament'}
              </PrimaryActionButton>
              <QuietActionButton
                type="button"
                className="w-full"
                onClick={async () => {
                  await persistDraftToServer(false);
                  setShowReviewSheet(false);
                }}
              >
                Save as Draft Instead
              </QuietActionButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
