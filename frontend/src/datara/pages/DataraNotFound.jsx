import React from 'react';
import DataraLayout from '../components/DataraLayout';
import PrimaryButton from '../components/PrimaryButton';

export default function DataraNotFound() {
  return (
    <DataraLayout>
      <section className="mx-auto max-w-3xl px-4 sm:px-6 py-24 text-center">
        <div className="datara-heading text-6xl font-bold text-[#5E1A93]">404</div>
        <h1 className="mt-4 datara-heading text-2xl font-bold text-[#170C2B]">
          DATARA Page Not Found
        </h1>
        <p className="mt-2 text-sm text-[#170C2B]/75">
          The page you are looking for does not exist in DATARA ’27.
        </p>
        <div className="mt-8">
          <PrimaryButton to="/datara">Back to DATARA Home</PrimaryButton>
        </div>
      </section>
    </DataraLayout>
  );
}
