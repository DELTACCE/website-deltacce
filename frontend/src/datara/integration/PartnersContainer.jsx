import React from 'react';
import PartnerCard from '../components/PartnerCard';
import EmptyState from '../components/EmptyState';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import PrimaryButton from '../components/PrimaryButton';
import { usePartners } from '../hooks/useDataraData';
import { toPartnerItem } from './adapters';

/** Partners and sponsors with live data: published only, in display order. */
export default function PartnersContainer() {
  const { partners, status, reload } = usePartners();
  if (status === 'loading') return <LoadingState message="Loading partners..." />;
  if (status === 'error') return <ErrorState title="Unable to load partners" onRetry={reload} />;
  if (partners.length === 0) {
    return (
      <EmptyState
        title="Partners to be Announced"
        description="Approved sponsor and partner logos will be displayed here once confirmed."
        action={<PrimaryButton to="/datara/contact">Become a Partner</PrimaryButton>}
      />
    );
  }
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-6">
      {partners.map((partner) => (
        <PartnerCard key={partner.id} partner={toPartnerItem(partner)} />
      ))}
    </div>
  );
}
