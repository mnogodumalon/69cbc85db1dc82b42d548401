import { useState, useMemo } from 'react';
import { useDashboardData } from '@/hooks/useDashboardData';
import type { Beispieleingabe } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';
import { formatDate } from '@/lib/formatters';
import { AI_PHOTO_SCAN } from '@/config/ai-features';
import { BeispieleingabeDialog } from '@/components/dialogs/BeispieleingabeDialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { StatCard } from '@/components/StatCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  IconAlertCircle,
  IconPlus,
  IconPencil,
  IconTrash,
  IconUsers,
  IconMail,
  IconPhone,
  IconCalendar,
  IconSearch,
  IconCake,
  IconRocket,
  IconChevronRight,
  IconAddressBook,
  IconListCheck,
} from '@tabler/icons-react';

export default function DashboardOverview() {
  const {
    beispieleingabe,
    loading,
    error,
    fetchAll,
  } = useDashboardData();

  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<Beispieleingabe | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Beispieleingabe | null>(null);

  const filtered = useMemo(() => {
    if (!search.trim()) return beispieleingabe;
    const q = search.toLowerCase();
    return beispieleingabe.filter(r =>
      [r.fields.vorname, r.fields.nachname, r.fields.email, r.fields.telefon]
        .some(v => v?.toLowerCase().includes(q))
    );
  }, [beispieleingabe, search]);

  const birthdaySoon = useMemo(() => {
    const today = new Date();
    return beispieleingabe.filter(r => {
      if (!r.fields.geburtsdatum) return false;
      const dob = new Date(r.fields.geburtsdatum);
      const thisYear = new Date(today.getFullYear(), dob.getMonth(), dob.getDate());
      const diff = (thisYear.getTime() - today.getTime()) / (1000 * 60 * 60 * 24);
      return diff >= 0 && diff <= 30;
    });
  }, [beispieleingabe]);

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  const handleCreate = () => {
    setEditRecord(null);
    setDialogOpen(true);
  };

  const handleEdit = (record: Beispieleingabe) => {
    setEditRecord(record);
    setDialogOpen(true);
  };

  const handleSubmit = async (fields: Beispieleingabe['fields']) => {
    if (editRecord) {
      await LivingAppsService.updateBeispieleingabeEntry(editRecord.record_id, fields);
    } else {
      await LivingAppsService.createBeispieleingabeEntry(fields);
    }
    fetchAll();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await LivingAppsService.deleteBeispieleingabeEntry(deleteTarget.record_id);
    setDeleteTarget(null);
    fetchAll();
  };

  const deleteName = [deleteTarget?.fields.vorname, deleteTarget?.fields.nachname]
    .filter(Boolean)
    .join(' ') || 'Diesen Kontakt';

  return (
    <div className="space-y-6">
      {/* Workflows */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <IconRocket size={18} className="text-primary" />
          <h2 className="font-semibold text-foreground">Workflows</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <a
            href="#/intents/kontakt-erfassung"
            className="bg-card border border-border rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow flex items-center gap-4 border-l-4 border-l-primary"
          >
            <IconAddressBook size={22} className="text-primary shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-foreground text-sm">Kontakte erfassen</p>
              <p className="text-xs text-muted-foreground mt-0.5">Mehrere Kontakte in einer geführten Sitzung anlegen</p>
            </div>
            <IconChevronRight size={16} className="text-muted-foreground shrink-0" />
          </a>
          <a
            href="#/intents/kontakt-bereinigung"
            className="bg-card border border-border rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow flex items-center gap-4 border-l-4 border-l-primary"
          >
            <IconListCheck size={22} className="text-primary shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-foreground text-sm">Kontakte bereinigen</p>
              <p className="text-xs text-muted-foreground mt-0.5">Unvollständige Kontakte Schritt für Schritt vervollständigen</p>
            </div>
            <IconChevronRight size={16} className="text-muted-foreground shrink-0" />
          </a>
        </div>
      </div>

      {/* KPI + Action Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <StatCard
          title="Kontakte"
          value={String(beispieleingabe.length)}
          description="Gesamt"
          icon={<IconUsers size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Geburtstage"
          value={String(birthdaySoon.length)}
          description="In den nächsten 30 Tagen"
          icon={<IconCake size={18} className="text-muted-foreground" />}
        />
        <div className="col-span-2 sm:col-span-1">
          <Button
            onClick={handleCreate}
            className="w-full h-full min-h-[5rem] gap-2 text-base font-semibold"
          >
            <IconPlus size={20} />
            <span>Neuer Kontakt</span>
          </Button>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <IconSearch size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
        <Input
          placeholder="Kontakte suchen…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Contact Cards */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4 text-center">
          <IconUsers size={48} className="text-muted-foreground" stroke={1.5} />
          <div>
            <p className="font-medium text-foreground">
              {search ? 'Keine Kontakte gefunden.' : 'Noch keine Kontakte vorhanden.'}
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              {search
                ? 'Versuche einen anderen Suchbegriff.'
                : 'Lege deinen ersten Kontakt an.'}
            </p>
          </div>
          {!search && (
            <Button variant="outline" size="sm" onClick={handleCreate}>
              <IconPlus size={16} className="mr-1 shrink-0" />
              Ersten Kontakt anlegen
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(record => {
            const initials = [record.fields.vorname, record.fields.nachname]
              .map(s => s?.[0]?.toUpperCase() ?? '')
              .join('');
            const fullName =
              [record.fields.vorname, record.fields.nachname].filter(Boolean).join(' ') || '—';

            return (
              <div
                key={record.record_id}
                className="rounded-2xl border bg-card overflow-hidden flex flex-col"
              >
                {/* Card Header */}
                <div className="bg-primary/5 px-5 py-4 flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold text-lg shrink-0 select-none">
                    {initials || '?'}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-foreground truncate">{fullName}</p>
                    {record.fields.geburtsdatum && (
                      <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                        <IconCalendar size={11} className="shrink-0" />
                        {formatDate(record.fields.geburtsdatum)}
                      </p>
                    )}
                  </div>
                </div>

                {/* Card Body */}
                <div className="px-5 py-3 flex flex-col gap-2 flex-1">
                  {record.fields.email && (
                    <a
                      href={`mailto:${record.fields.email}`}
                      className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground min-w-0"
                    >
                      <IconMail size={14} className="shrink-0" />
                      <span className="truncate">{record.fields.email}</span>
                    </a>
                  )}
                  {record.fields.telefon && (
                    <a
                      href={`tel:${record.fields.telefon}`}
                      className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
                    >
                      <IconPhone size={14} className="shrink-0" />
                      <span className="truncate">{record.fields.telefon}</span>
                    </a>
                  )}
                  {record.fields.bemerkungen && (
                    <p className="text-xs text-muted-foreground line-clamp-2 mt-1 leading-relaxed">
                      {record.fields.bemerkungen}
                    </p>
                  )}
                  {!record.fields.email && !record.fields.telefon && !record.fields.bemerkungen && (
                    <p className="text-xs text-muted-foreground italic">Keine weiteren Angaben</p>
                  )}
                </div>

                {/* Actions */}
                <div className="px-5 py-3 border-t flex gap-2 justify-end flex-wrap">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleEdit(record)}
                    className="gap-1"
                  >
                    <IconPencil size={14} className="shrink-0" />
                    <span className="hidden sm:inline">Bearbeiten</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => setDeleteTarget(record)}
                    className="gap-1"
                  >
                    <IconTrash size={14} className="shrink-0" />
                    <span className="hidden sm:inline">Löschen</span>
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <BeispieleingabeDialog
        open={dialogOpen}
        onClose={() => {
          setDialogOpen(false);
          setEditRecord(null);
        }}
        onSubmit={handleSubmit}
        defaultValues={editRecord?.fields}
        enablePhotoScan={AI_PHOTO_SCAN['Beispieleingabe']}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title="Kontakt löschen"
        description={`Soll „${deleteName}" wirklich gelöscht werden? Diese Aktion kann nicht rückgängig gemacht werden.`}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {[...Array(3)].map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-10 rounded-xl" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[...Array(6)].map((_, i) => (
          <Skeleton key={i} className="h-44 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">{error.message}</p>
      </div>
      <Button variant="outline" size="sm" onClick={onRetry}>
        Erneut versuchen
      </Button>
    </div>
  );
}
