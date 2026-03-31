import { useState } from 'react';
import { IntentWizardShell } from '@/components/IntentWizardShell';
import { BeispieleingabeDialog } from '@/components/dialogs/BeispieleingabeDialog';
import { LivingAppsService } from '@/services/livingAppsService';
import type { Beispieleingabe } from '@/types/app';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { IconPlus, IconUsers, IconCheck, IconRefresh, IconList } from '@tabler/icons-react';

const WIZARD_STEPS = [
  { label: 'Ziel festlegen' },
  { label: 'Kontakte eingeben' },
  { label: 'Zusammenfassung' },
];

interface SessionContact {
  record_id: string;
  vorname?: string;
  nachname?: string;
  email?: string;
  telefon?: string;
  geburtsdatum?: string;
}

function getInitials(vorname?: string, nachname?: string): string {
  const v = vorname?.trim()[0] ?? '';
  const n = nachname?.trim()[0] ?? '';
  return (v + n).toUpperCase() || '?';
}

function getFullName(vorname?: string, nachname?: string): string {
  return [vorname, nachname].filter(Boolean).join(' ') || 'Unbekannt';
}

export default function KontaktErfassungPage() {
  // Parse step from URL hash query string (HashRouter: #/path?step=N)
  function getInitialStep(): number {
    try {
      const hash = window.location.hash;
      const qIndex = hash.indexOf('?');
      if (qIndex !== -1) {
        const params = new URLSearchParams(hash.slice(qIndex + 1));
        const s = parseInt(params.get('step') ?? '', 10);
        if (s >= 1 && s <= 3) return s;
      }
    } catch {
      // ignore
    }
    return 1;
  }

  const [currentStep, setCurrentStep] = useState<number>(getInitialStep);
  const [goal, setGoal] = useState<number>(5);
  const [goalInput, setGoalInput] = useState<string>('5');
  const [unlimited, setUnlimited] = useState<boolean>(false);
  const [sessionContacts, setSessionContacts] = useState<SessionContact[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);

  function handleStepChange(step: number) {
    setCurrentStep(step);
  }

  function handleStartWithGoal() {
    const parsed = parseInt(goalInput, 10);
    if (!isNaN(parsed) && parsed >= 1 && parsed <= 100) {
      setGoal(parsed);
    }
    setUnlimited(false);
    setCurrentStep(2);
  }

  function handleStartUnlimited() {
    setUnlimited(true);
    setGoal(Infinity);
    setCurrentStep(2);
  }

  async function handleContactSubmit(fields: Beispieleingabe['fields']) {
    const result = await LivingAppsService.createBeispieleingabeEntry(fields);
    // Extract record_id from result object
    const entries = Object.entries(result as Record<string, unknown>);
    let record_id = '';
    if (entries.length > 0) {
      record_id = entries[0][0];
    }
    const newContact: SessionContact = {
      record_id,
      vorname: fields.vorname,
      nachname: fields.nachname,
      email: fields.email,
      telefon: fields.telefon,
      geburtsdatum: fields.geburtsdatum,
    };
    setSessionContacts(prev => [...prev, newContact]);
  }

  function handleNewSession() {
    setSessionContacts([]);
    setGoal(5);
    setGoalInput('5');
    setUnlimited(false);
    setCurrentStep(1);
  }

  const count = sessionContacts.length;
  const effectiveGoal = unlimited ? Infinity : goal;
  const remaining = unlimited ? null : Math.max(0, effectiveGoal - count);
  const progressPercent = unlimited
    ? Math.min(100, count > 0 ? 100 : 0)
    : effectiveGoal > 0
    ? Math.min(100, Math.round((count / effectiveGoal) * 100))
    : 0;

  return (
    <IntentWizardShell
      title="Massen-Kontakterfassung"
      subtitle="Erfasse mehrere Kontakte in einer geführten Sitzung."
      steps={WIZARD_STEPS}
      currentStep={currentStep}
      onStepChange={handleStepChange}
    >
      {/* Step 1: Ziel festlegen */}
      {currentStep === 1 && (
        <div className="flex flex-col items-center gap-8 py-8">
          <div className="text-center space-y-2 max-w-md">
            <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <IconUsers size={28} className="text-primary" />
            </div>
            <h2 className="text-xl font-semibold">Wie viele Kontakte möchtest du erfassen?</h2>
            <p className="text-sm text-muted-foreground">
              Erfasse mehrere Kontakte in einer geführten Sitzung.
            </p>
          </div>

          <div className="flex flex-col items-center gap-4 w-full max-w-xs">
            <Input
              type="number"
              min={1}
              max={100}
              value={goalInput}
              onChange={e => setGoalInput(e.target.value)}
              className="text-center text-4xl font-bold h-20 w-full rounded-2xl border-2 focus:ring-2 focus:ring-primary/30"
              style={{ fontSize: '2.5rem' }}
            />
            <p className="text-xs text-muted-foreground">Mindestens 1, maximal 100</p>
          </div>

          <div className="flex flex-col gap-3 w-full max-w-xs">
            <Button
              size="lg"
              className="w-full rounded-xl h-12 text-base font-semibold"
              onClick={handleStartWithGoal}
              disabled={isNaN(parseInt(goalInput, 10)) || parseInt(goalInput, 10) < 1 || parseInt(goalInput, 10) > 100}
            >
              Weiter
            </Button>
            <Button
              variant="outline"
              size="lg"
              className="w-full rounded-xl h-12 text-base"
              onClick={handleStartUnlimited}
            >
              Ohne Ziel starten
            </Button>
          </div>
        </div>
      )}

      {/* Step 2: Kontakte eingeben */}
      {currentStep === 2 && (
        <div className="space-y-6">
          {/* Progress header */}
          <div className="rounded-2xl border bg-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground font-medium">Erfasste Kontakte</p>
                <p className="text-2xl font-bold">
                  {count}
                  {!unlimited && (
                    <span className="text-lg font-normal text-muted-foreground"> von {goal}</span>
                  )}
                </p>
              </div>
              {!unlimited && remaining !== null && remaining > 0 && (
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Noch ausstehend</p>
                  <p className="text-lg font-semibold text-orange-500">{remaining}</p>
                </div>
              )}
              {(unlimited || remaining === 0) && count > 0 && (
                <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
                  <IconCheck size={20} className="text-green-600" />
                </div>
              )}
            </div>

            {/* Progress bar */}
            {!unlimited && (
              <div className="w-full bg-muted rounded-full h-2.5 overflow-hidden">
                <div
                  className="h-2.5 rounded-full bg-primary transition-all duration-500"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            )}
          </div>

          {/* Contact list */}
          {sessionContacts.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-muted-foreground px-1">Erfasste Kontakte in dieser Sitzung</p>
              <div className="rounded-xl border overflow-hidden divide-y">
                {sessionContacts.map((c) => (
                  <div key={c.record_id} className="flex items-center gap-3 px-4 py-3 bg-card min-w-0">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <span className="text-xs font-semibold text-primary">
                        {getInitials(c.vorname, c.nachname)}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{getFullName(c.vorname, c.nachname)}</p>
                      {c.email && (
                        <p className="text-xs text-muted-foreground truncate">{c.email}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Add contact button */}
          <Button
            size="lg"
            className="w-full rounded-xl h-14 text-base font-semibold gap-2"
            onClick={() => setDialogOpen(true)}
          >
            <IconPlus size={20} />
            Kontakt hinzufügen
          </Button>

          {/* Continue button */}
          <div className="space-y-2">
            <Button
              variant={remaining !== null && remaining > 0 ? 'outline' : 'default'}
              size="lg"
              className="w-full rounded-xl h-12 font-semibold"
              onClick={() => setCurrentStep(3)}
            >
              Weiter zur Zusammenfassung
            </Button>
            {!unlimited && remaining !== null && remaining > 0 && (
              <p className="text-xs text-center text-muted-foreground">
                Noch {remaining} {remaining === 1 ? 'Kontakt' : 'Kontakte'} ausstehend
              </p>
            )}
          </div>

          <BeispieleingabeDialog
            open={dialogOpen}
            onClose={() => setDialogOpen(false)}
            onSubmit={async (fields) => {
              await handleContactSubmit(fields);
            }}
            enablePhotoScan={false}
            enablePhotoLocation={false}
          />
        </div>
      )}

      {/* Step 3: Zusammenfassung */}
      {currentStep === 3 && (
        <div className="space-y-6">
          {/* Summary header */}
          <div className="rounded-2xl border bg-card p-6 text-center space-y-3">
            <div className="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center mx-auto">
              <IconCheck size={28} className="text-green-600" />
            </div>
            <div>
              <p className="text-3xl font-bold">{count}</p>
              <p className="text-sm text-muted-foreground mt-1">
                {count === 1 ? 'Kontakt erfasst' : 'Kontakte erfasst'} in dieser Sitzung
              </p>
            </div>
            {!unlimited && goal < Infinity && (
              <div className="text-xs text-muted-foreground">
                Ziel: {goal} {goal === 1 ? 'Kontakt' : 'Kontakte'}
                {count >= goal && (
                  <span className="ml-2 text-green-600 font-medium">Ziel erreicht!</span>
                )}
              </div>
            )}
          </div>

          {/* Full contact list */}
          {sessionContacts.length > 0 ? (
            <div className="space-y-2">
              <p className="text-sm font-medium text-muted-foreground px-1">Alle erfassten Kontakte</p>
              <div className="rounded-xl border overflow-hidden divide-y">
                {sessionContacts.map((c) => (
                  <div key={c.record_id} className="flex items-start gap-3 px-4 py-3 bg-card min-w-0">
                    <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                      <span className="text-xs font-semibold text-primary">
                        {getInitials(c.vorname, c.nachname)}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-sm font-semibold truncate">{getFullName(c.vorname, c.nachname)}</p>
                      {c.email && (
                        <p className="text-xs text-muted-foreground truncate">{c.email}</p>
                      )}
                      {c.telefon && (
                        <p className="text-xs text-muted-foreground truncate">{c.telefon}</p>
                      )}
                      {c.geburtsdatum && (
                        <p className="text-xs text-muted-foreground">{c.geburtsdatum}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border bg-muted/30 p-8 text-center">
              <p className="text-sm text-muted-foreground">Keine Kontakte in dieser Sitzung erfasst.</p>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex flex-col gap-3">
            <Button
              size="lg"
              className="w-full rounded-xl h-12 font-semibold gap-2"
              onClick={handleNewSession}
            >
              <IconRefresh size={18} />
              Neue Sitzung starten
            </Button>
            <a href="#/beispieleingabe" className="w-full">
              <Button
                variant="outline"
                size="lg"
                className="w-full rounded-xl h-12 font-semibold gap-2"
              >
                <IconList size={18} />
                Alle Kontakte anzeigen
              </Button>
            </a>
          </div>
        </div>
      )}
    </IntentWizardShell>
  );
}
