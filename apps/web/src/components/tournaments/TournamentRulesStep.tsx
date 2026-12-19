import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  FileText,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  TournamentSport,
  draftTamilText,
  getTournamentSportConfig,
} from '@sports-ghuru/shared';
import {
  FormField,
  QuietActionButton,
  RescueCard,
  RescueSection,
  TextField,
  VerifiedTick,
} from '../ui/RescuePrimitives.js';

export interface RuleDraftItem {
  id?: string;
  source: 'CHECKLIST' | 'CUSTOM' | 'NOTICE';
  ruleKey?: string | null;
  checked?: boolean;
  textEn: string;
  textTa: string;
  textTaLocked?: boolean;
  isApproved: boolean;
  noticeAttachmentUrl?: string | null;
  sortOrder: number;
}

export function createDefaultRulesForSport(sport: TournamentSport | string): RuleDraftItem[] {
  const cfg = getTournamentSportConfig(sport);
  return cfg.baselineRules.map((item, idx) => ({
    source: 'CHECKLIST',
    ruleKey: item.key,
    checked: item.defaultChecked,
    textEn: item.textEn,
    textTa: item.textTa,
    textTaLocked: true,
    isApproved: true,
    sortOrder: idx,
  }));
}

interface Props {
  sport: TournamentSport | string;
  rules: RuleDraftItem[];
  onChange: (next: RuleDraftItem[]) => void;
  changeNote: string;
  onChangeNote: (val: string) => void;
  noticeText: string;
  onNoticeTextChange: (val: string) => void;
  noticeAttachmentUrl: string;
  onNoticeAttachmentChange: (url: string) => void;
  onExtractNoticeFromText: () => void;
}

const QUICK_RULE_TEMPLATES = [
  'Original school/government ID card mandatory before match start.',
  '15-minute reporting grace period; late teams forfeit via walkover.',
  'Referee / Chief Umpire decision on field/court is strictly final.',
  'Players may represent only ONE team unless committee approves emergency substitution.',
];

export const TournamentRulesStep: React.FC<Props> = ({
  sport,
  rules,
  onChange,
  changeNote,
  onChangeNote,
  noticeText,
  onNoticeTextChange,
  noticeAttachmentUrl,
  onNoticeAttachmentChange,
  onExtractNoticeFromText,
}) => {
  const cfg = getTournamentSportConfig(sport);
  const [searchQuery, setSearchQuery] = useState('');
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [newRuleEn, setNewRuleEn] = useState('');
  const [newRuleTa, setNewRuleTa] = useState('');
  const [showNoticePanel, setShowNoticePanel] = useState(false);
  const [showVersionNote, setShowVersionNote] = useState(Boolean(changeNote?.trim()));
  const [editingIdx, setEditingIdx] = useState<number | null>(null);

  const checklistRules = useMemo(() => rules.filter((r) => r.source === 'CHECKLIST'), [rules]);
  const customRules = useMemo(() => rules.filter((r) => r.source === 'CUSTOM'), [rules]);
  const noticeDrafts = useMemo(() => rules.filter((r) => r.source === 'NOTICE'), [rules]);
  const pendingNoticeCount = noticeDrafts.filter((r) => !r.isApproved).length;
  const activeChecklistCount = checklistRules.filter((r) => r.checked !== false).length;

  const recommendedKeys = useMemo(
    () => new Set(cfg.baselineRules.filter((b) => b.defaultChecked).map((b) => b.key)),
    [cfg.baselineRules]
  );

  const selectRecommended = () => {
    onChange(
      rules.map((r) =>
        r.source === 'CHECKLIST'
          ? { ...r, checked: r.ruleKey ? recommendedKeys.has(r.ruleKey) : true }
          : r
      )
    );
  };

  const clearChecklist = () => {
    onChange(rules.map((r) => (r.source === 'CHECKLIST' ? { ...r, checked: false } : r)));
  };

  const toggleChecklist = (idxInAll: number) => {
    onChange(rules.map((r, i) => (i === idxInAll ? { ...r, checked: r.checked === false } : r)));
  };

  const quickAddTemplateRule = (textEn: string) => {
    if (rules.some((r) => r.textEn.toLowerCase() === textEn.toLowerCase())) return;
    onChange([
      ...rules,
      {
        source: 'CUSTOM',
        checked: true,
        textEn,
        textTa: draftTamilText(textEn),
        textTaLocked: false,
        isApproved: true,
        sortOrder: rules.length + 1,
      },
    ]);
  };

  const addCustomRule = () => {
    const cleanEn = newRuleEn.trim();
    if (cleanEn.length < 3) return;
    onChange([
      ...rules,
      {
        source: 'CUSTOM',
        checked: true,
        textEn: cleanEn,
        textTa: newRuleTa.trim() || draftTamilText(cleanEn),
        textTaLocked: Boolean(newRuleTa.trim()),
        isApproved: true,
        sortOrder: rules.length + 1,
      },
    ]);
    setNewRuleEn('');
    setNewRuleTa('');
    setShowCustomForm(false);
  };

  const handleNoticeFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      alert('Notice image/PDF must be under 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onNoticeAttachmentChange(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const approveNoticeRule = (index: number) => {
    onChange(rules.map((r, i) => (i === index ? { ...r, isApproved: true } : r)));
  };

  const approveAllPending = () => {
    onChange(rules.map((r) => (r.source === 'NOTICE' ? { ...r, isApproved: true } : r)));
  };

  const matchesSearch = (r: RuleDraftItem) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      r.textEn.toLowerCase().includes(q) ||
      (r.textTa || '').toLowerCase().includes(q)
    );
  };

  return (
    <div className="space-y-8 w-full min-w-0">
      {/* 1. Standard Rules Checklist */}
      <RescueSection
        title={`Standard ${cfg.sport} Rules`}
        helper={`${activeChecklistCount} active · Recommended rules pre-selected`}
        action={
          <div className="flex items-center gap-1">
            <QuietActionButton type="button" onClick={selectRecommended}>
              Recommended
            </QuietActionButton>
            <QuietActionButton type="button" onClick={clearChecklist}>
              Clear
            </QuietActionButton>
          </div>
        }
      >
        {/* Search only if list is long */}
        {rules.length > 8 && (
          <div className="relative">
            <Search
              className="w-4 h-4 absolute left-3.5 top-4 pointer-events-none"
              style={{ color: 'var(--muted)' }}
            />
            <TextField
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter rules..."
              className="pl-10"
            />
          </div>
        )}

        <RescueCard>
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {rules.map((rule, idx) => {
              if (rule.source !== 'CHECKLIST' || !matchesSearch(rule)) return null;
              const active = rule.checked !== false;
              const isEditing = editingIdx === idx;
              return (
                <div
                  key={`${rule.ruleKey || idx}`}
                  className={`py-3 first:pt-0 last:pb-0 transition-opacity ${
                    active ? 'opacity-100' : 'opacity-55'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={active}
                      onClick={() => toggleChecklist(idx)}
                      className={`mt-0.5 w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition ${
                        active
                          ? 'bg-[#047857] border-[#047857] text-white'
                          : 'border-slate-500/40'
                      }`}
                    >
                      {active && <Check className="w-4 h-4" />}
                    </button>

                    <div className="flex-1 min-w-0">
                      {isEditing ? (
                        <div className="space-y-2">
                          <TextField
                            value={rule.textEn}
                            onChange={(e) => {
                              const val = e.target.value;
                              onChange(
                                rules.map((r, i) =>
                                  i === idx
                                    ? {
                                        ...r,
                                        textEn: val,
                                        textTa: r.textTaLocked ? r.textTa : draftTamilText(val),
                                      }
                                    : r
                                )
                              );
                            }}
                          />
                          <TextField
                            value={rule.textTa}
                            onChange={(e) =>
                              onChange(
                                rules.map((r, i) =>
                                  i === idx ? { ...r, textTa: e.target.value, textTaLocked: true } : r
                                )
                              )
                            }
                          />
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => toggleChecklist(idx)}
                          className="text-left w-full space-y-0.5 min-h-[44px]"
                        >
                          <p className="text-[15px] font-semibold leading-snug">{rule.textEn}</p>
                          <p className="sg-helper leading-snug">{rule.textTa}</p>
                        </button>
                      )}
                    </div>

                    <QuietActionButton
                      type="button"
                      onClick={() => setEditingIdx(isEditing ? null : idx)}
                    >
                      {isEditing ? 'Done' : 'Edit'}
                    </QuietActionButton>
                  </div>
                </div>
              );
            })}

            {customRules.length > 0 &&
              rules.map((rule, idx) => {
                if (rule.source !== 'CUSTOM' || !matchesSearch(rule)) return null;
                return (
                  <div key={`custom-${idx}`} className="py-3 last:pb-0 flex items-start gap-3">
                    <Check className="w-5 h-5 text-[#047857] shrink-0 mt-1" />
                    <div className="flex-1 min-w-0 space-y-0.5">
                      <p className="text-[15px] font-semibold leading-snug">{rule.textEn}</p>
                      <p className="sg-helper leading-snug">{rule.textTa}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onChange(rules.filter((_, i) => i !== idx))}
                      aria-label="Remove custom rule"
                      className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-rose-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
          </div>
        </RescueCard>

        {/* Custom Rules hidden behind "Add your own rule" */}
        <div>
          <QuietActionButton
            type="button"
            onClick={() => setShowCustomForm((v) => !v)}
          >
            <Plus className="w-4 h-4 text-[#047857]" />
            {showCustomForm ? 'Close custom rule form' : 'Add your own rule'}
          </QuietActionButton>

          {showCustomForm && (
            <div className="mt-3 space-y-4">
              <div className="flex flex-wrap gap-2">
                {QUICK_RULE_TEMPLATES.map((tpl) => {
                  const added = rules.some((r) => r.textEn.toLowerCase() === tpl.toLowerCase());
                  return (
                    <button
                      key={tpl}
                      type="button"
                      disabled={added}
                      onClick={() => quickAddTemplateRule(tpl)}
                      className={`min-h-[44px] px-3 py-2 rounded-xl border text-[13px] font-semibold text-left ${
                        added
                          ? 'border-[#047857] text-[#047857] opacity-65'
                          : 'border-[var(--border)]'
                      }`}
                    >
                      {added ? '✓ ' : '+ '}
                      {tpl.slice(0, 44)}
                      {tpl.length > 44 ? '…' : ''}
                    </button>
                  );
                })}
              </div>

              <FormField label="Custom Rule (English)" htmlFor="rule-custom-en">
                <TextField
                  id="rule-custom-en"
                  value={newRuleEn}
                  onChange={(e) => {
                    const v = e.target.value;
                    setNewRuleEn(v);
                    setNewRuleTa(draftTamilText(v));
                  }}
                  placeholder="e.g. Umpire decision on line calls is final"
                />
              </FormField>
              <FormField label="Tamil Translation (Editable)" htmlFor="rule-custom-ta">
                <TextField
                  id="rule-custom-ta"
                  value={newRuleTa}
                  onChange={(e) => setNewRuleTa(e.target.value)}
                  placeholder="தமிழில் விதி (தானாக உருவாக்கப்பட்டது)"
                />
              </FormField>
              <QuietActionButton
                type="button"
                onClick={addCustomRule}
                disabled={newRuleEn.trim().length < 3}
              >
                <Plus className="w-4 h-4 text-[#047857]" /> Save Custom Rule
              </QuietActionButton>
            </div>
          )}
        </div>
      </RescueSection>

      {/* 2. Notice Upload as One Clear Card with Mandatory Approval Gate */}
      <RescueSection
        title="Official Notice / Pamphlet"
        helper="Extracted rules always stay private until you approve them."
      >
        <RescueCard>
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileText className="w-5 h-5 text-[#047857] shrink-0" />
                <div className="min-w-0">
                  <p className="text-[15px] font-bold flex items-center gap-1.5">
                    <span>Notice Sheet</span>
                    {noticeDrafts.length > 0 && pendingNoticeCount === 0 && (
                      <VerifiedTick label="All notice rules approved" />
                    )}
                  </p>
                  <p className="sg-helper truncate">
                    {pendingNoticeCount > 0
                      ? `${pendingNoticeCount} extracted rule(s) awaiting approval`
                      : noticeAttachmentUrl
                      ? 'Notice file attached'
                      : 'Optional image/PDF or text clauses'}
                  </p>
                </div>
              </div>
              <QuietActionButton
                type="button"
                onClick={() => setShowNoticePanel((v) => !v)}
              >
                {showNoticePanel ? 'Hide' : noticeDrafts.length ? 'Review' : 'Upload / Paste'}
              </QuietActionButton>
            </div>

            {(showNoticePanel || noticeDrafts.length > 0 || Boolean(noticeAttachmentUrl)) && (
              <div className="space-y-4 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
                <div className="flex flex-wrap items-center gap-3">
                  <label
                    className="min-h-[44px] px-4 rounded-xl border inline-flex items-center gap-2 text-[14px] font-bold cursor-pointer"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <Upload className="w-4 h-4 text-[#047857]" />
                    <span>{noticeAttachmentUrl ? 'Replace Notice File' : 'Upload Image / PDF'}</span>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      onChange={handleNoticeFile}
                      className="sr-only"
                    />
                  </label>
                  {noticeAttachmentUrl && (
                    <span className="text-[13px] font-semibold text-[#047857] inline-flex items-center gap-1">
                      <Check className="w-4 h-4" /> Attached
                    </span>
                  )}
                </div>

                <textarea
                  rows={3}
                  value={noticeText}
                  onChange={(e) => onNoticeTextChange(e.target.value)}
                  placeholder="Paste pamphlet bullet points here to extract EN + Tamil draft rules..."
                  className="w-full rounded-xl border px-3.5 py-3 text-[15px] bg-transparent"
                  style={{ borderColor: 'var(--border)', color: 'var(--ink)' }}
                />

                <QuietActionButton
                  type="button"
                  onClick={onExtractNoticeFromText}
                  disabled={noticeText.trim().length < 5}
                >
                  Extract Draft Rules (Pending Approval)
                </QuietActionButton>

                {noticeDrafts.length > 0 && (
                  <div className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-bold" style={{ color: 'var(--muted)' }}>
                        {pendingNoticeCount > 0
                          ? `${pendingNoticeCount} pending review`
                          : 'All extracted rules approved'}
                      </span>
                      {pendingNoticeCount > 0 && (
                        <QuietActionButton type="button" onClick={approveAllPending}>
                          Approve All
                        </QuietActionButton>
                      )}
                    </div>

                    <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                      {rules.map((rule, idx) => {
                        if (rule.source !== 'NOTICE') return null;
                        return (
                          <div key={`notice-${idx}`} className="py-3 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`text-[12px] font-bold ${
                                  rule.isApproved ? 'text-[#10b981]' : 'text-amber-500'
                                }`}
                              >
                                {rule.isApproved ? 'Approved for Publish' : 'Pending Approval'}
                              </span>
                              <div className="flex items-center gap-1">
                                {!rule.isApproved && (
                                  <QuietActionButton
                                    type="button"
                                    onClick={() => approveNoticeRule(idx)}
                                  >
                                    Approve
                                  </QuietActionButton>
                                )}
                                <button
                                  type="button"
                                  onClick={() => onChange(rules.filter((_, i) => i !== idx))}
                                  aria-label="Discard draft rule"
                                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-rose-500"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                            <TextField
                              value={rule.textEn}
                              onChange={(e) =>
                                onChange(
                                  rules.map((r, i) =>
                                    i === idx ? { ...r, textEn: e.target.value, isApproved: false } : r
                                  )
                                )
                              }
                            />
                            <TextField
                              value={rule.textTa}
                              onChange={(e) =>
                                onChange(
                                  rules.map((r, i) =>
                                    i === idx
                                      ? { ...r, textTa: e.target.value, textTaLocked: true }
                                      : r
                                  )
                                )
                              }
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </RescueCard>
      </RescueSection>

      {/* 3. Version Note (Quiet Disclosure) */}
      <div>
        <button
          type="button"
          onClick={() => setShowVersionNote((v) => !v)}
          className="min-h-[44px] inline-flex items-center gap-1.5 text-[14px] font-semibold"
          style={{ color: 'var(--muted)' }}
        >
          {showVersionNote ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          Version note {changeNote ? `(${changeNote.slice(0, 24)})` : '(optional)'}
        </button>

        {showVersionNote && (
          <div className="pt-2">
            <FormField label="Version / Change Note">
              <TextField
                value={changeNote}
                onChange={(e) => onChangeNote(e.target.value)}
                placeholder="e.g. Initial rules handbook v1"
              />
            </FormField>
          </div>
        )}
      </div>
    </div>
  );
};
