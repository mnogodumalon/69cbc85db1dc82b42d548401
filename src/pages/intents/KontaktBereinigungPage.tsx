import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Beispieleingabe } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';
import { IntentWizardShell } from '@/components/IntentWizardShell';
import { BeispieleingabeDialog } from '@/components/dialogs/BeispieleingabeDialog';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import {
  IconMail,
  IconPhone,
  IconCalendar,
  IconUsers,
  IconEdit,
  IconPlayerSkipForward,
  IconArrowRight,
  IconArrowLeft,
  IconRefresh,
  IconExternalLink,
  IconCheck,
} from '@tabler/icons-react';

type FilterKey = 'email' | 'telefon' | 'geburtsdatum' | 'alle';

interface FilterOption {
  key: FilterKey;
  label: string;
  description: string;
  icon: React.ReactNode;
  check: (c: Beispieleingabe) => boolean;
}

const FILTER_OPTIONS: FilterOption[] = [
  {
    key: 'email',
    label: 'Fehlende E-Mail',
    description: 'Kontakte ohne E-Mail-Adresse',
    icon: <IconMail size={24} stroke={1.5} />,
    check: (c) => !c.fields.email,
  },
  {
    key: 'telefon',
    label: 'Fehlende Telefonnummer',
    description: 'Kontakte ohne Telefonnummer',
    icon: <IconPhone size={24} stroke={1.5} />,
    check: (c) => !c.fields.telefon,
  },
  {
    key: 'geburtsdatum',
    label: 'Fehlendes Geburtsdatum',
    description: 'Kontakte ohne Geburtsdatum',
    icon: <IconCalendar size={24} stroke={1.5} />,
    check: (c) => !c.fields.geburtsdatum,
  },
  {
    key: 'alle',
    label: 'Alle unvollständigen Kontakte',
    description: 'Kontakte mit mindestens einem fehlenden Pflichtfeld',
    icon: <IconUsers size={24} stroke={1.5} />,
    check: (c) => !c.fields.email || !c.fields.telefon || !c.fields.geburtsdatum,
  },
];

const WIZARD_STEPS = [
  { label: 'Filter auswählen' },
  { label: 'Kontakte überprüfen' },
  { label: 'Zusammenfassung' },
];

function getFullName(c: Beispieleingabe): string {
  const parts = [c.fields.vorname, c.fields.nachname].filter(Boolean);
  return parts.length > 0 ? parts.join(' ') : '(Kein Name)';
}

export default function KontaktBereinigungPage() {
  const [searchParams] = useSearchParams();

  const [contacts, setContacts] = useState<Beispieleingabe[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const initialStep = (() => {
    const urlStep = parseInt(searchParams.get('step') ?? '', 10);
    if (urlStep >= 1 && urlStep <= 3) return urlStep;
    return 1;
  })();

  const [currentStep, setCurrentStep] = useState(initialStep);
  const [selectedFilter, setSelectedFilter] = useState<FilterKey | null>(null);
  const [contactIndex, setContactIndex] = useState(0);
  const [updatedIds, setUpdatedIds] = useState<Set<string>>(new Set());
  const [skippedIds, setSkippedIds] = useState<Set<string>>(new Set());
  const [editDialogOpen, setEditDialogOpen] = useState(false);

  const fetchContacts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await LivingAppsService.getBeispieleingabe();
      setContacts(data);
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchContacts();
  }, [fetchContacts]);

  const filteredContacts = selectedFilter
    ? contacts.filter(
        FILTER_OPTIONS.find((f) => f.key === selectedFilter)!.check
      )
    : [];

  const currentContact = filteredContacts[contactIndex] ?? null;

  const reviewedIds = new Set([...updatedIds, ...skippedIds]);
  const reviewedCount = filteredContacts.filter((c) => reviewedIds.has(c.record_id)).length;

  function handleFilterSelect(key: FilterKey) {
    setSelectedFilter(key);
  }

  function handleStartReview() {
    setContactIndex(0);
    setUpdatedIds(new Set());
    setSkippedIds(new Set());
    setCurrentStep(2);
  }

  function handleSkip() {
    setSkippedIds((prev) => new Set([...prev, currentContact!.record_id]));
    if (contactIndex < filteredContacts.length - 1) {
      setContactIndex((i) => i + 1);
    } else {
      setCurrentStep(3);
    }
  }

  async function handleEditSubmit(fields: Beispieleingabe['fields']) {
    if (!currentContact) return;
    await LivingAppsService.updateBeispieleingabeEntry(currentContact.record_id, fields);
    await fetchContacts();
    setUpdatedIds((prev) => new Set([...prev, currentContact.record_id]));
    if (contactIndex < filteredContacts.length - 1) {
      setContactIndex((i) => i + 1);
    } else {
      setCurrentStep(3);
    }
  }

  function handleRestart() {
    setSelectedFilter(null);
    setContactIndex(0);
    setUpdatedIds(new Set());
    setSkippedIds(new Set());
    setCurrentStep(1);
  }

  const stillIncomplete = filteredContacts.filter((c) => {
    const filterOption = FILTER_OPTIONS.find((f) => f.key === selectedFilter)!;
    return !updatedIds.has(c.record_id) && filterOption.check(c);
  });

  const updatedContacts = filteredContacts.filter((c) => updatedIds.has(c.record_id));

  return (
    <IntentWizardShell
      title="Kontakt-Bereinigungsassistent"
      subtitle="Finde und vervollstandige unvollstandige Kontakte Schritt fur Schritt."
      steps={WIZARD_STEPS}
      currentStep={currentStep}
      onStepChange={setCurrentStep}
      loading={loading}
      error={error}
      onRetry={fetchContacts}
    >
      {/* Step 1 — Filter auswahlen */}
      {currentStep === 1 && (
        <div className="space-y-6">
          <div>
            <h2 className="text-lg font-semibold">Welche Kontaktdaten mochtest du vervollstandigen?</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Wahle einen Bereich aus, um gezielt unvollstandige Kontakte zu bearbeiten.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {FILTER_OPTIONS.map((option) => {
              const count = contacts.filter(option.check).length;
              const isSelected = selectedFilter === option.key;
              return (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => handleFilterSelect(option.key)}
                  className={`text-left rounded-2xl border-2 p-5 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    isSelected
                      ? 'border-primary bg-primary/5'
                      : 'border-border bg-card hover:border-primary/50 hover:bg-muted/30'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                        isSelected ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {option.icon}
                    </div>
                    <span
                      className={`inline-flex items-center justify-center rounded-full px-2.5 py-0.5 text-sm font-semibold min-w-[2rem] ${
                        count > 0 ? 'bg-destructive/10 text-destructive' : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {count}
                    </span>
                  </div>
                  <div className="mt-3">
                    <p className="font-semibold text-foreground">{option.label}</p>
                    <p className="text-sm text-muted-foreground mt-0.5">{option.description}</p>
                  </div>
                  {isSelected && (
                    <div className="mt-3 flex items-center gap-1.5 text-primary text-sm font-medium">
                      <IconCheck size={14} stroke={2.5} />
                      Ausgewahlt
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex justify-end pt-2">
            <Button
              onClick={handleStartReview}
              disabled={!selectedFilter || filteredContacts.length === 0}
              className="gap-2"
            >
              Weiter
              <IconArrowRight size={16} stroke={2} />
            </Button>
          </div>

          {selectedFilter && filteredContacts.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-4">
              Keine Kontakte mit diesem Filter gefunden. Wahle einen anderen Filter.
            </p>
          )}
        </div>
      )}

      {/* Step 2 — Kontakte uberprufen */}
      {currentStep === 2 && currentContact && (
        <div className="space-y-6">
          {/* Progress header */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                {reviewedCount} von {filteredContacts.length} Kontakten bearbeitet
              </span>
              <span className="font-medium text-foreground">
                {contactIndex + 1} / {filteredContacts.length}
              </span>
            </div>
            <Progress
              value={filteredContacts.length > 0 ? (reviewedCount / filteredContacts.length) * 100 : 0}
              className="h-2"
            />
          </div>

          {/* Contact card */}
          <div className="rounded-2xl border bg-card overflow-hidden">
            <div className="bg-muted/30 px-6 py-4 border-b">
              <h3 className="text-xl font-bold text-foreground">{getFullName(currentContact)}</h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Zuletzt aktualisiert:{' '}
                {currentContact.updatedat
                  ? new Date(currentContact.updatedat).toLocaleDateString('de-DE')
                  : new Date(currentContact.createdat).toLocaleDateString('de-DE')}
              </p>
            </div>

            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* E-Mail */}
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <IconMail size={14} stroke={1.5} className="text-muted-foreground shrink-0" />
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">E-Mail</span>
                </div>
                {currentContact.fields.email ? (
                  <p className="text-sm text-foreground truncate">{currentContact.fields.email}</p>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-destructive/10 text-destructive">
                    Fehlt
                  </span>
                )}
              </div>

              {/* Telefon */}
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <IconPhone size={14} stroke={1.5} className="text-muted-foreground shrink-0" />
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Telefon</span>
                </div>
                {currentContact.fields.telefon ? (
                  <p className="text-sm text-foreground">{currentContact.fields.telefon}</p>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-destructive/10 text-destructive">
                    Fehlt
                  </span>
                )}
              </div>

              {/* Geburtsdatum */}
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <IconCalendar size={14} stroke={1.5} className="text-muted-foreground shrink-0" />
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Geburtsdatum</span>
                </div>
                {currentContact.fields.geburtsdatum ? (
                  <p className="text-sm text-foreground">
                    {new Date(currentContact.fields.geburtsdatum).toLocaleDateString('de-DE')}
                  </p>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-destructive/10 text-destructive">
                    Fehlt
                  </span>
                )}
              </div>

              {/* Bemerkungen */}
              {currentContact.fields.bemerkungen && (
                <div className="space-y-1 sm:col-span-2">
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Bemerkungen</span>
                  <p className="text-sm text-foreground line-clamp-2">{currentContact.fields.bemerkungen}</p>
                </div>
              )}
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap gap-3 justify-between items-center">
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setContactIndex((i) => Math.max(0, i - 1))}
                disabled={contactIndex === 0}
                className="gap-1.5"
              >
                <IconArrowLeft size={14} stroke={2} />
                Zuruck
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setContactIndex((i) => Math.min(filteredContacts.length - 1, i + 1))}
                disabled={contactIndex >= filteredContacts.length - 1}
                className="gap-1.5"
              >
                Weiter
                <IconArrowRight size={14} stroke={2} />
              </Button>
            </div>

            <div className="flex gap-2 flex-wrap">
              <Button
                variant="outline"
                onClick={handleSkip}
                className="gap-2"
              >
                <IconPlayerSkipForward size={16} stroke={1.5} />
                Uberspringen
              </Button>
              <Button
                onClick={() => setEditDialogOpen(true)}
                className="gap-2"
              >
                <IconEdit size={16} stroke={1.5} />
                Bearbeiten
              </Button>
            </div>
          </div>

          <div className="flex justify-center pt-2">
            <Button variant="ghost" size="sm" onClick={() => setCurrentStep(3)} className="text-muted-foreground gap-1.5">
              Zusammenfassung anzeigen
              <IconArrowRight size={14} stroke={2} />
            </Button>
          </div>

          <BeispieleingabeDialog
            open={editDialogOpen}
            onClose={() => setEditDialogOpen(false)}
            onSubmit={handleEditSubmit}
            defaultValues={currentContact.fields}
            enablePhotoScan={false}
            enablePhotoLocation={false}
          />
        </div>
      )}

      {/* Step 2 — empty state when no contact available */}
      {currentStep === 2 && !currentContact && (
        <div className="text-center py-16 space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mx-auto">
            <IconUsers size={28} stroke={1.5} className="text-muted-foreground" />
          </div>
          <div>
            <p className="font-semibold text-foreground">Alle Kontakte bearbeitet</p>
            <p className="text-sm text-muted-foreground mt-1">Du hast alle Kontakte in dieser Liste durchgegangen.</p>
          </div>
          <Button onClick={() => setCurrentStep(3)} className="gap-2">
            Zur Zusammenfassung
            <IconArrowRight size={16} stroke={2} />
          </Button>
        </div>
      )}

      {/* Step 3 — Zusammenfassung */}
      {currentStep === 3 && (
        <div className="space-y-6">
          <div>
            <h2 className="text-lg font-semibold">Bereinigung abgeschlossen</h2>
            <p className="text-sm text-muted-foreground mt-1">Hier ist eine Ubersicht deiner Anderungen.</p>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl border bg-card p-5 text-center">
              <p className="text-3xl font-bold text-foreground">{filteredContacts.length}</p>
              <p className="text-sm text-muted-foreground mt-1">Kontakte gepruft</p>
            </div>
            <div className="rounded-2xl border bg-card p-5 text-center">
              <p className="text-3xl font-bold text-primary">{updatedIds.size}</p>
              <p className="text-sm text-muted-foreground mt-1">Kontakte aktualisiert</p>
            </div>
            <div className="rounded-2xl border bg-card p-5 text-center">
              <p className="text-3xl font-bold text-muted-foreground">{skippedIds.size}</p>
              <p className="text-sm text-muted-foreground mt-1">Kontakte ubersprungen</p>
            </div>
          </div>

          {/* Updated contacts */}
          {updatedContacts.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center">
                  <IconCheck size={12} stroke={2.5} className="text-primary" />
                </span>
                Aktualisierte Kontakte ({updatedContacts.length})
              </h3>
              <div className="rounded-xl border overflow-hidden divide-y">
                {updatedContacts.map((c) => (
                  <div key={c.record_id} className="flex items-center justify-between px-4 py-3 bg-card">
                    <span className="text-sm font-medium text-foreground truncate min-w-0">{getFullName(c)}</span>
                    <span className="text-xs text-primary font-medium shrink-0 ml-2">Aktualisiert</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Still incomplete contacts */}
          {stillIncomplete.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-destructive/10 flex items-center justify-center">
                  <span className="w-2 h-2 rounded-full bg-destructive" />
                </span>
                Noch unvollstandig ({stillIncomplete.length})
              </h3>
              <div className="rounded-xl border overflow-hidden divide-y">
                {stillIncomplete.map((c) => (
                  <div key={c.record_id} className="flex items-center justify-between px-4 py-3 bg-card">
                    <span className="text-sm text-foreground truncate min-w-0">{getFullName(c)}</span>
                    <span className="text-xs text-destructive font-medium shrink-0 ml-2">Unvollstandig</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-wrap gap-3 pt-2">
            <Button onClick={handleRestart} variant="outline" className="gap-2">
              <IconRefresh size={16} stroke={1.5} />
              Neue Bereinigung starten
            </Button>
            <a href="#/beispieleingabe">
              <Button variant="ghost" className="gap-2">
                Alle Kontakte anzeigen
                <IconExternalLink size={16} stroke={1.5} />
              </Button>
            </a>
          </div>
        </div>
      )}
    </IntentWizardShell>
  );
}
