import React from 'react';
import DataraLayout from '../components/DataraLayout';
import PrimaryButton from '../components/PrimaryButton';

export default function DataraNotFound() {
  return (
    <DataraLayout>
      <section className="mx-auto max-w-3xl px-4 sm:px-6 py-24 text-center">
        <div className="datara-heading text-6xl font-bold text-[#48116D]">404</div>
        <h1 className="mt-4 datara-heading text-2xl font-bold text-[#171717]">
          DATARA Page Not Found
        </h1>
        <p className="mt-2 text-sm text-[#171717]/75">
          The page you are looking for does not exist in DATARA ’27.
        </p>
        <div className="mt-8">
          <PrimaryButton to="/datara">Back to DATARA Home</PrimaryButton>
        </div>
      </section>
    </DataraLayout>
  );
}
