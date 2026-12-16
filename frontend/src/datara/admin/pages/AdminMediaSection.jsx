import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { CONTENT_ENTITIES } from '../config/contentEntities';
import LoadingState from '../../components/LoadingState';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import { AdminStatusBadge } from '../components/AdminUiPrimitives';
import MediaSlotManager from '../components/MediaSlotManager';

const MEDIA_MODULES = Object.values(CONTENT_ENTITIES).filter(
  (cfg) => (cfg.mediaSlots || []).length > 0
);

export default function AdminMediaSection({ role }) {
  const [selectedModuleKey, setSelectedModuleKey] = useState(MEDIA_MODULES[0].key);
  const [records, setRecords] = useState([]);
  const [selectedRecordId, setSelectedRecordId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const moduleConfig = CONTENT_ENTITIES[selectedModuleKey] || MEDIA_MODULES[0];

  const loadModuleRecords = useCallback(async () => {
    setLoading(true);
    setError('');
    const res = await moduleConfig.api.list({ limit: 100 });
    setLoading(false);
    if (res.error) {
      setError(res.error.message || 'Unable to load records for media management.');
      setRecords([]);
      return;
    }
    const list = res.data || [];
    setRecords(list);
    setSelectedRecordId((prev) =>
      list.some((item) => item.id === prev) ? prev : list[0]?.id || ''
    );
  }, [moduleConfig]);

  useEffect(() => {
    loadModuleRecords();
  }, [loadModuleRecords]);

  const activeRecord = records.find((r) => r.id === selectedRecordId) || null;

  return (
    <div className="space-y-5">
      <div className="da-card rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="datara-heading da-text text-xl font-extrabold">
              Media Staging &amp; Promotion
            </h3>
            <p className="da-muted mt-1 text-xs">
              Uploads enter <code className="da-subtle-pill rounded px-1">datara-private-staging</code> via validated Edge Functions. Admins promote inspected assets to <code className="da-subtle-pill rounded px-1">datara-public-media</code>.
            </p>
          </div>
          <button
            type="button"
            onClick={loadModuleRecords}
            className="da-btn-secondary inline-flex min-h-[40px] items-center gap-2 rounded px-3.5 py-2 text-xs font-bold hover:!bg-[#F5E11B] hover:!text-[#14091E]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="media-module-select"
              className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider"
            >
              Content Type
            </label>
            <select
              id="media-module-select"
              value={selectedModuleKey}
              onChange={(e) => {
                setSelectedModuleKey(e.target.value);
                setSelectedRecordId('');
              }}
              className="datara-admin-select"
            >
              {MEDIA_MODULES.map((mod) => (
                <option key={mod.key} value={mod.key}>
                  {mod.title} ({mod.mediaSlots.map((s) => s.slot).join(', ')})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="media-record-select"
              className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider"
            >
              Target {moduleConfig.singular}
            </label>
            <select
              id="media-record-select"
              disabled={loading || records.length === 0}
              value={selectedRecordId}
              onChange={(e) => setSelectedRecordId(e.target.value)}
              className="datara-admin-select"
            >
              {records.length === 0 ? (
                <option value="">No records available</option>
              ) : (
                records.map((rec) => (
                  <option key={rec.id} value={rec.id}>
                    {rec.title || rec.name || rec.id} ({rec.status})
                  </option>
                ))
              )}
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <LoadingState message={`Loading ${moduleConfig.title.toLowerCase()}...`} />
      ) : error ? (
        <ErrorState
          title="Unable to Load Media Targets"
          message={error}
          onRetry={loadModuleRecords}
        />
      ) : !activeRecord ? (
        <EmptyState
          title={`No ${moduleConfig.title} Found`}
          description={`Create a ${moduleConfig.singular.toLowerCase()} first before attaching media.`}
        />
      ) : (
        <div className="da-card space-y-4 rounded-lg p-5">
          <div className="da-divider flex flex-wrap items-center justify-between gap-2 border-b pb-3">
            <div>
              <p className="da-muted text-xs font-bold uppercase tracking-wider">
                Selected {moduleConfig.singular}
              </p>
              <h4 className="datara-heading da-text text-lg font-extrabold">
                {activeRecord.title || activeRecord.name}
              </h4>
            </div>
            <AdminStatusBadge value={activeRecord.status} />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {moduleConfig.mediaSlots.map((slotCfg) => (
              <MediaSlotManager
                key={`${activeRecord.id}-${slotCfg.slot}`}
                entityType={slotCfg.entityType}
                entityId={activeRecord.id}
                slot={slotCfg.slot}
                label={slotCfg.label}
                bucketColumn={slotCfg.bucketCol}
                pathColumn={slotCfg.pathCol}
                externalUrlColumn={slotCfg.externalCol}
                record={activeRecord}
                role={role}
                onUpdated={(updatedRow) => {
                  if (updatedRow) {
                    // The media function returns only id, status and the slot's
                    // bucket/path columns, so merge into the existing record
                    // instead of replacing it (keeps title, name and other fields).
                    setRecords((prev) =>
                      prev.map((item) =>
                        item.id === updatedRow.id ? { ...item, ...updatedRow } : item
                      )
                    );
                  } else {
                    loadModuleRecords();
                  }
                }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
