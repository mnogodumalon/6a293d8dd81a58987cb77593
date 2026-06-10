import { useDashboardData } from '@/hooks/useDashboardData';
import { enrichBeitragsplanung } from '@/lib/enrich';
import type { EnrichedBeitragsplanung } from '@/types/enriched';
import { APP_IDS, LOOKUP_OPTIONS } from '@/types/app';
import { LivingAppsService, extractRecordIds } from '@/services/livingAppsService';
import { formatDateTime } from '@/lib/formatters';
import { useState, useMemo, useCallback } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { IconAlertCircle, IconTool, IconRefresh, IconCheck, IconPlus, IconCalendar, IconHash, IconBrandInstagram, IconBrandFacebook, IconBrandLinkedin, IconBrandTiktok, IconBrandX, IconBrandYoutube, IconBrandPinterest, IconDeviceTv, IconFilter } from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { de } from 'date-fns/locale';
import { format } from 'date-fns';
import {
  CalendarWidget,
  type CalendarEvent,
  type CalendarTone,
} from '@/components/widgets/CalendarWidget';
import {
  RecordOverlay,
  RecordHeader,
  RecordSection,
  RecordField,
  RecordKeyFacts,
  RecordAttachments,
  useRecordOverlayStack,
} from '@/components/widgets/RecordView';
import { BeitragsplanungDialog } from '@/components/dialogs/BeitragsplanungDialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { StatCard } from '@/components/StatCard';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';

const APPGROUP_ID = '6a293d8dd81a58987cb77593';
const REPAIR_ENDPOINT = '/claude/build/repair';

const STATUS_OPTIONS = LOOKUP_OPTIONS['beitragsplanung']?.status ?? [];
const FORMAT_OPTIONS = LOOKUP_OPTIONS['beitragsplanung']?.format ?? [];

function statusTone(key?: string): CalendarTone {
  switch (key) {
    case 'idee': return 'default';
    case 'in_bearbeitung': return 'warning';
    case 'bereit': return 'primary';
    case 'veroeffentlicht': return 'success';
    case 'archiviert': return 'default';
    default: return 'default';
  }
}

function statusColor(key?: string): string {
  switch (key) {
    case 'idee': return 'bg-muted text-muted-foreground';
    case 'in_bearbeitung': return 'bg-amber-100 text-amber-800';
    case 'bereit': return 'bg-blue-100 text-blue-800';
    case 'veroeffentlicht': return 'bg-green-100 text-green-800';
    case 'archiviert': return 'bg-muted/60 text-muted-foreground line-through';
    default: return 'bg-muted text-muted-foreground';
  }
}

function PlatformIcon({ plattform, size = 14 }: { plattform?: string; size?: number }) {
  const cls = `shrink-0`;
  switch (plattform) {
    case 'instagram': return <IconBrandInstagram size={size} className={cls} />;
    case 'facebook': return <IconBrandFacebook size={size} className={cls} />;
    case 'linkedin': return <IconBrandLinkedin size={size} className={cls} />;
    case 'tiktok': return <IconBrandTiktok size={size} className={cls} />;
    case 'x_twitter': return <IconBrandX size={size} className={cls} />;
    case 'youtube': return <IconBrandYoutube size={size} className={cls} />;
    case 'pinterest': return <IconBrandPinterest size={size} className={cls} />;
    default: return <IconDeviceTv size={size} className={cls} />;
  }
}

export default function DashboardOverview() {
  const {
    beitragsplanung, kanaele,
    kanaeleMap,
    loading, error, fetchAll,
  } = useDashboardData();

  const enrichedBeitragsplanung = useMemo(
    () => enrichBeitragsplanung(beitragsplanung, { kanaeleMap }),
    [beitragsplanung, kanaeleMap]
  );

  // Dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<EnrichedBeitragsplanung | null>(null);
  const [defaultDate, setDefaultDate] = useState<string | undefined>(undefined);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<string | null>(null);

  const overlay = useRecordOverlayStack<EnrichedBeitragsplanung>();

  // Filtered events
  const filteredBeitraege = useMemo(() => {
    if (!filterStatus) return enrichedBeitragsplanung;
    return enrichedBeitragsplanung.filter(b => b.fields.status?.key === filterStatus);
  }, [enrichedBeitragsplanung, filterStatus]);

  // Map enriched records to CalendarEvent[]
  const events = useMemo<CalendarEvent[]>(() =>
    filteredBeitraege
      .filter(b => !!b.fields.veroeffentlichungsdatum)
      .map(b => ({
        id: `beitrag:${b.record_id}`,
        start: b.fields.veroeffentlichungsdatum!,
        title: b.fields.titel ?? 'Ohne Titel',
        subtitle: b.fields.format?.label,
        tone: statusTone(b.fields.status?.key),
      })),
    [filteredBeitraege]
  );

  // KPI stats
  const stats = useMemo(() => {
    const total = beitragsplanung.length;
    const ideen = beitragsplanung.filter(b => b.fields.status?.key === 'idee').length;
    const bereit = beitragsplanung.filter(b => b.fields.status?.key === 'bereit').length;
    const veroeffentlicht = beitragsplanung.filter(b => b.fields.status?.key === 'veroeffentlicht').length;
    return { total, ideen, bereit, veroeffentlicht };
  }, [beitragsplanung]);

  // CRUD handlers
  const handleCreate = useCallback(async (fields: EnrichedBeitragsplanung['fields']) => {
    await LivingAppsService.createBeitragsplanungEntry(fields as any);
    fetchAll();
  }, [fetchAll]);

  const handleUpdate = useCallback(async (fields: EnrichedBeitragsplanung['fields']) => {
    if (!editRecord) return;
    await LivingAppsService.updateBeitragsplanungEntry(editRecord.record_id, fields as any);
    fetchAll();
  }, [editRecord, fetchAll]);

  const handleDelete = useCallback(async () => {
    if (!deleteTarget) return;
    await LivingAppsService.deleteBeitragsplanungEntry(deleteTarget);
    setDeleteTarget(null);
    overlay.close();
    fetchAll();
  }, [deleteTarget, fetchAll, overlay]);

  // Reschedule on drag
  const handleEventDrop = useCallback(async (eventId: string, newStart: string) => {
    const rid = eventId.split(':')[1];
    if (!rid) return;
    // Optimistic update
    const prev = beitragsplanung.map(b =>
      b.record_id === rid
        ? { ...b, fields: { ...b.fields, veroeffentlichungsdatum: newStart } }
        : b
    );
    void prev;
    try {
      await LivingAppsService.updateBeitragsplanungEntry(rid, { veroeffentlichungsdatum: newStart });
      fetchAll();
    } catch {
      fetchAll();
    }
  }, [beitragsplanung, fetchAll]);

  const openCreate = useCallback((date?: Date) => {
    setEditRecord(null);
    setDefaultDate(date ? format(date, 'yyyy-MM-dd') + 'T09:00' : undefined);
    setDialogOpen(true);
  }, []);

  const openEdit = useCallback((record: EnrichedBeitragsplanung) => {
    setEditRecord(record);
    setDefaultDate(undefined);
    setDialogOpen(true);
  }, []);

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  const overlayRecord = overlay.top;

  return (
    <div className="space-y-6">
      {/* Header + KPIs */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Beitragsplanung</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Plane und verwalte deine Social-Media-Beiträge</p>
        </div>
        <Button onClick={() => openCreate()} className="shrink-0">
          <IconPlus size={16} className="mr-1.5 shrink-0" />
          Neuer Beitrag
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Gesamt"
          value={String(stats.total)}
          description="Beiträge geplant"
          icon={<IconCalendar size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Ideen"
          value={String(stats.ideen)}
          description="Noch in Planung"
          icon={<IconHash size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Bereit"
          value={String(stats.bereit)}
          description="Zur Veröffentlichung"
          icon={<IconCalendar size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Veröffentlicht"
          value={String(stats.veroeffentlicht)}
          description="Bereits online"
          icon={<IconCheck size={18} className="text-muted-foreground" />}
        />
      </div>

      {/* Status-Filter + Legende */}
      <div className="flex flex-wrap items-center gap-2">
        <IconFilter size={14} className="text-muted-foreground shrink-0" />
        <span className="text-sm text-muted-foreground mr-1">Status:</span>
        <button
          onClick={() => setFilterStatus(null)}
          className={`text-xs px-3 py-1 rounded-full border transition-colors ${
            filterStatus === null
              ? 'bg-foreground text-background border-foreground'
              : 'border-border text-muted-foreground hover:bg-accent'
          }`}
        >
          Alle
        </button>
        {STATUS_OPTIONS.map(opt => (
          <button
            key={opt.key}
            onClick={() => setFilterStatus(filterStatus === opt.key ? null : opt.key)}
            className={`text-xs px-3 py-1 rounded-full border transition-colors ${
              filterStatus === opt.key
                ? 'bg-foreground text-background border-foreground'
                : 'border-border text-muted-foreground hover:bg-accent'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Kalender-Hero */}
      <div className="rounded-2xl overflow-hidden border border-border bg-card">
        <CalendarWidget
          events={events}
          locale={de}
          defaultView="week"
          weekDays={5}
          weekLayout="board"
          onEventClick={ev => {
            const rid = ev.id.split(':')[1];
            if (!rid) return;
            const record = enrichedBeitragsplanung.find(b => b.record_id === rid);
            if (record) overlay.replace(record);
          }}
          onEmptyClick={(date) => openCreate(date)}
          onRangeCreate={(start) => openCreate(start)}
          onEventDrop={handleEventDrop}
          renderEvent={(ev) => {
            const rid = ev.id.split(':')[1];
            const record = enrichedBeitragsplanung.find(b => b.record_id === rid);
            const statusKey = record?.fields.status?.key;
            // Collect platform icons from multi-applookup kanaele
            const kanalIds = record ? extractRecordIds(record.fields.kanaele) : [];
            const kanalPlattformen = kanalIds
              .map(id => kanaeleMap.get(id)?.fields.plattform?.key)
              .filter(Boolean)
              .slice(0, 3);

            return (
              <div className={`flex flex-col gap-0.5 rounded-md px-2 py-1 text-xs min-w-0 ${statusColor(statusKey)}`}>
                <div className="flex items-center gap-1 min-w-0">
                  {kanalPlattformen.length > 0 && kanalPlattformen.map((p, i) => (
                    <PlatformIcon key={i} plattform={p} size={11} />
                  ))}
                  <span className="truncate font-medium">{ev.title}</span>
                </div>
                {ev.subtitle && (
                  <span className="truncate opacity-70">{ev.subtitle}</span>
                )}
              </div>
            );
          }}
          renderDayBackground={(date) => {
            const d = format(date, 'yyyy-MM-dd');
            const count = beitragsplanung.filter(b => {
              const v = b.fields.veroeffentlichungsdatum;
              return v ? v.startsWith(d) : false;
            }).length;
            if (count === 0) return null;
            return (
              <div className="absolute inset-x-1 bottom-1 flex justify-center pointer-events-none">
                <div className="text-[10px] font-medium text-primary/60 bg-primary/8 px-1.5 rounded-full">
                  {count}
                </div>
              </div>
            );
          }}
        >
          {/* Legend below toolbar */}
          <div className="flex flex-wrap gap-2 px-4 pb-2 pt-1 border-b border-border">
            {STATUS_OPTIONS.map(opt => (
              <span key={opt.key} className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full ${statusColor(opt.key)}`}>
                {opt.label}
              </span>
            ))}
          </div>
        </CalendarWidget>
      </div>

      {/* Ungeplante Beiträge (ohne Datum) */}
      {(() => {
        const ohnedatum = filteredBeitraege.filter(b => !b.fields.veroeffentlichungsdatum);
        if (ohnedatum.length === 0) return null;
        return (
          <div className="space-y-2">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
              Noch nicht terminiert ({ohnedatum.length})
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {ohnedatum.map(b => {
                const kanalIds = extractRecordIds(b.fields.kanaele);
                const kanaele2 = kanalIds.map(id => kanaeleMap.get(id)).filter(Boolean);
                return (
                  <button
                    key={b.record_id}
                    onClick={() => overlay.replace(b)}
                    className="text-left rounded-2xl border border-border bg-card p-4 hover:bg-accent/30 transition-colors space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-medium text-sm text-foreground truncate">{b.fields.titel ?? 'Ohne Titel'}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full shrink-0 ${statusColor(b.fields.status?.key)}`}>
                        {b.fields.status?.label ?? '—'}
                      </span>
                    </div>
                    {b.fields.inhalt && (
                      <p className="text-xs text-muted-foreground line-clamp-2">{b.fields.inhalt}</p>
                    )}
                    <div className="flex items-center gap-2 flex-wrap">
                      {b.fields.format && (
                        <Badge variant="outline" className="text-xs">{b.fields.format.label}</Badge>
                      )}
                      {kanaele2.map((k, i) => (
                        <span key={i} className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <PlatformIcon plattform={k?.fields.plattform?.key} size={12} />
                          <span>{k?.fields.kanalname ?? '—'}</span>
                        </span>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Beitrag Dialog */}
      <BeitragsplanungDialog
        open={dialogOpen}
        onClose={() => { setDialogOpen(false); setEditRecord(null); }}
        onSubmit={editRecord ? handleUpdate : handleCreate}
        defaultValues={editRecord
          ? editRecord.fields
          : defaultDate
            ? { veroeffentlichungsdatum: defaultDate }
            : undefined
        }
        recordId={editRecord?.record_id}
        kanaeleList={kanaele}
        enablePhotoScan={AI_PHOTO_SCAN['Beitragsplanung']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Beitragsplanung']}
      />

      {/* Confirm delete */}
      <ConfirmDialog
        open={!!deleteTarget}
        title="Beitrag löschen"
        description="Soll dieser Beitrag wirklich gelöscht werden? Diese Aktion kann nicht rückgängig gemacht werden."
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />

      {/* Record Overlay */}
      <RecordOverlay
        open={overlay.open}
        onClose={overlay.close}
        onEdit={overlayRecord ? () => { openEdit(overlayRecord); overlay.close(); } : undefined}
        ariaLabel="Beitrag Details"
      >
        {overlayRecord && (() => {
          const b = overlayRecord;
          const kanalIds = extractRecordIds(b.fields.kanaele);
          const kanaele2 = kanalIds.map(id => kanaeleMap.get(id)).filter(Boolean);
          return (
            <>
              <RecordHeader
                title={b.fields.titel ?? 'Ohne Titel'}
                subtitle={b.fields.format?.label}
                badges={
                  b.fields.status ? (
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColor(b.fields.status?.key)}`}>
                      {b.fields.status.label}
                    </span>
                  ) : undefined
                }
                meta={b.fields.veroeffentlichungsdatum ? formatDateTime(b.fields.veroeffentlichungsdatum) : 'Kein Datum gesetzt'}
              />
              <RecordKeyFacts items={[
                {
                  label: 'Veröffentlichung',
                  value: b.fields.veroeffentlichungsdatum ? formatDateTime(b.fields.veroeffentlichungsdatum) : '—'
                },
                { label: 'Format', value: b.fields.format?.label ?? '—' },
                { label: 'Kanäle', value: kanaele2.length > 0 ? kanaele2.map(k => k?.fields.kanalname).join(', ') : '—' },
              ]} />
              <RecordSection title="Inhalt">
                <RecordField label="Beitragstext" value={b.fields.inhalt} format="longtext" hideEmpty />
                <RecordField label="Hashtags" value={b.fields.hashtags} hideEmpty />
                <RecordField label="Anmerkungen" value={b.fields.anmerkungen} format="longtext" hideEmpty />
              </RecordSection>
              {kanaele2.length > 0 && (
                <RecordSection title="Kanäle" cols={2}>
                  {kanaele2.map((k, i) => (
                    k && (
                      <div key={i} className="flex items-center gap-2 py-1">
                        <PlatformIcon plattform={k.fields.plattform?.key} size={16} />
                        <div className="min-w-0">
                          <div className="text-sm font-medium truncate">{k.fields.kanalname}</div>
                          {k.fields.plattform && (
                            <div className="text-xs text-muted-foreground">{k.fields.plattform.label}</div>
                          )}
                        </div>
                      </div>
                    )
                  ))}
                </RecordSection>
              )}
              <div className="px-4 pb-2 pt-2 flex justify-end">
                <Button
                  variant="outline"
                  size="sm"
                  className="text-destructive border-destructive/30 hover:bg-destructive/10"
                  onClick={() => setDeleteTarget(b.record_id)}
                >
                  Löschen
                </Button>
              </div>
              <RecordAttachments appId={APP_IDS.BEITRAGSPLANUNG} recordId={b.record_id} />
            </>
          );
        })()}
      </RecordOverlay>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-36" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <Skeleton className="h-[600px] rounded-2xl" />
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const [repairing, setRepairing] = useState(false);
  const [repairStatus, setRepairStatus] = useState('');
  const [repairDone, setRepairDone] = useState(false);
  const [repairFailed, setRepairFailed] = useState(false);

  const handleRepair = async () => {
    setRepairing(true);
    setRepairStatus('Reparatur wird gestartet...');
    setRepairFailed(false);

    const errorContext = JSON.stringify({
      type: 'data_loading',
      message: error.message,
      stack: (error.stack ?? '').split('\n').slice(0, 10).join('\n'),
      url: window.location.href,
    });

    try {
      const resp = await fetch(REPAIR_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ appgroup_id: APPGROUP_ID, error_context: errorContext }),
      });

      if (!resp.ok || !resp.body) {
        setRepairing(false);
        setRepairFailed(true);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith('data: ')) continue;
          const content = line.slice(6);
          if (content.startsWith('[STATUS]')) {
            setRepairStatus(content.replace(/^\[STATUS]\s*/, ''));
          }
          if (content.startsWith('[DONE]')) {
            setRepairDone(true);
            setRepairing(false);
          }
          if (content.startsWith('[ERROR]') && !content.includes('Dashboard-Links')) {
            setRepairFailed(true);
          }
        }
      }
    } catch {
      setRepairing(false);
      setRepairFailed(true);
    }
  };

  if (repairDone) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-12 h-12 rounded-2xl bg-green-500/10 flex items-center justify-center">
          <IconCheck size={22} className="text-green-500" />
        </div>
        <div className="text-center">
          <h3 className="font-semibold text-foreground mb-1">Dashboard repariert</h3>
          <p className="text-sm text-muted-foreground max-w-xs">Das Problem wurde behoben. Bitte laden Sie die Seite neu.</p>
        </div>
        <Button size="sm" onClick={() => window.location.reload()}>
          <IconRefresh size={14} className="mr-1" />Neu laden
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">
          {repairing ? repairStatus : error.message}
        </p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onRetry} disabled={repairing}>Erneut versuchen</Button>
        <Button size="sm" onClick={handleRepair} disabled={repairing}>
          {repairing
            ? <span className="inline-block w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-1" />
            : <IconTool size={14} className="mr-1" />}
          {repairing ? 'Reparatur läuft...' : 'Dashboard reparieren'}
        </Button>
      </div>
      {repairFailed && <p className="text-sm text-destructive">Automatische Reparatur fehlgeschlagen. Bitte kontaktieren Sie den Support.</p>}
    </div>
  );
}
