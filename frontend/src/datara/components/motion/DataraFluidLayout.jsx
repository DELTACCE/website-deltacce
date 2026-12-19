import React, { useEffect } from 'react';
import { MotionConfig } from 'framer-motion';
import { useLocation } from 'react-router-dom';
import DataraLayout from '../DataraLayout';
import TopoBackground from './TopoBackground';
import { DataraPageTransition } from './MotionPrimitives';
import '../../styles/dataraFluid.css';

/**
 * Wrapper for eligible NON-EVENT DATARA pages.
 * Hosts one continuous live topographic map behind all sections and scopes the
 * Expedition surface CSS to eligible routes.
 *
 *   tone="ink"   (default) night station, pale contours
 *   tone="paper" daylight map; the page supplies its own ink / paper sections
 */
export default function DataraFluidLayout({ children, tone = 'ink' }) {
  const location = useLocation();
  const isPaper = tone === 'paper';

  useEffect(() => {
    document.documentElement.classList.add('datara-fluid-active');
    return () => {
      document.documentElement.classList.remove('datara-fluid-active');
    };
  }, []);

  return (
    <DataraLayout flushTop>
      <MotionConfig reducedMotion="user">
        <div
          data-testid="datara-fluid-page"
          className={`datara-fluid-page relative ${isPaper ? 'datara-fluid-page--paper' : ''}`}
        >
          {!isPaper && <TopoBackground tone="ink" fixedLayer />}
          <div className={`relative z-10 ${isPaper ? '' : 'pt-[84px]'}`}>
            <DataraPageTransition routeKey={location.pathname}>{children}</DataraPageTransition>
          </div>
        </div>
      </MotionConfig>
    </DataraLayout>
  );
}
