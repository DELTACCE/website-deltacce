import React, { useEffect } from 'react';
import { MotionConfig } from 'framer-motion';
import { useLocation } from 'react-router-dom';
import DataraLayout from '../DataraLayout';
import DataFlowBackground from './DataFlowBackground';
import { DataraPageTransition } from './MotionPrimitives';
import '../../styles/dataraFluid.css';

/**
 * Isolated wrapper for eligible NON-EVENT DATARA pages only.
 * Hosts one continuous viewport-spanning Living Data Network canvas behind all
 * non-event sections and scopes fluid CSS strictly to eligible routes.
 */
export default function DataraFluidLayout({ children }) {
  const location = useLocation();

  useEffect(() => {
    document.documentElement.classList.add('datara-fluid-active');
    return () => {
      document.documentElement.classList.remove('datara-fluid-active');
    };
  }, []);

  return (
    <DataraLayout>
      <MotionConfig reducedMotion="user">
        <div
          data-testid="datara-fluid-page"
          className="datara-fluid-page relative"
        >
          <DataFlowBackground variant="ecosystem" fixedLayer />
          <div className="relative z-10">
            <DataraPageTransition routeKey={location.pathname}>
              {children}
            </DataraPageTransition>
          </div>
        </div>
      </MotionConfig>
    </DataraLayout>
  );
}
