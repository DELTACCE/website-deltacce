const STAGING_BUCKET = 'datara-private-staging';

const CUSTOM_PREVIEW_SLOTS = {
  artists: [
    { arrayKey: 'artists', slot: 'photo', urlKey: 'photoUrl', bucketKey: 'photoBucket', pathKey: 'photoPath' },
    { arrayKey: 'artists', slot: 'banner', urlKey: 'bannerUrl', bucketKey: 'bannerBucket', pathKey: 'bannerPath' },
  ],
  awards: [
    { arrayKey: 'categories', slot: 'badge', urlKey: 'badgeUrl', bucketKey: 'badgeBucket', pathKey: 'badgePath' },
  ],
  awardees: [
    { arrayKey: 'awardees', slot: 'photo', urlKey: 'photoUrl', bucketKey: 'photoBucket', pathKey: 'photoPath' },
  ],
  gallery: [
    { arrayKey: 'images', slot: 'image', urlKey: 'url', bucketKey: 'mediaBucket', pathKey: 'mediaPath', legacyBucketKey: 'stagingBucket', legacyPathKey: 'stagingPath' },
  ],
  image_carousel: [
    { arrayKey: 'slides', slot: 'slide', urlKey: 'url', bucketKey: 'mediaBucket', pathKey: 'mediaPath', legacyBucketKey: 'stagingBucket', legacyPathKey: 'stagingPath' },
  ],
  partner_grid: [
    { arrayKey: 'partners', slot: 'logo', urlKey: 'logoUrl', bucketKey: 'logoBucket', pathKey: 'logoPath' },
  ],
};

function addPathIfStaging(pathsSet, bucket, path) {
  if (bucket === STAGING_BUCKET && typeof path === 'string' && path.trim()) {
    pathsSet.add(path.trim());
  }
}

function resolveSigned(urlMap, bucket, path) {
  if (bucket === STAGING_BUCKET && typeof path === 'string' && path.trim()) {
    const signed = urlMap[path.trim()];
    if (signed) {
      return { url: signed, isStaged: false };
    }
  }
  return null;
}

function collectCustomSectionDataPaths(pathsSet, sectionType, sectionData) {
  if (!sectionData || typeof sectionData !== 'object') return;

  const slotConfigs = CUSTOM_PREVIEW_SLOTS[sectionType];
  if (slotConfigs) {
    const arrayKey = slotConfigs[0]?.arrayKey;
    const entries = Array.isArray(sectionData[arrayKey]) ? sectionData[arrayKey] : [];
    for (const entry of entries) {
      for (const cfg of slotConfigs) {
        addPathIfStaging(pathsSet, entry?.[`${cfg.slot}StagingBucket`], entry?.[`${cfg.slot}StagingPath`]);
        addPathIfStaging(pathsSet, entry?.[cfg.bucketKey], entry?.[cfg.pathKey]);
        if (cfg.legacyBucketKey && cfg.legacyPathKey) {
          addPathIfStaging(pathsSet, entry?.[cfg.legacyBucketKey], entry?.[cfg.legacyPathKey]);
        }
      }
    }
    return;
  }

  for (const key of ['slides', 'images']) {
    if (Array.isArray(sectionData[key])) {
      for (const entry of sectionData[key]) {
        addPathIfStaging(pathsSet, entry?.stagingBucket, entry?.stagingPath);
        addPathIfStaging(pathsSet, entry?.mediaBucket, entry?.mediaPath);
      }
    }
  }
}

function hydrateCustomSectionData(sectionType, sectionData, urlMap) {
  if (!sectionData || typeof sectionData !== 'object') return sectionData;
  const next = { ...sectionData };

  const slotConfigs = CUSTOM_PREVIEW_SLOTS[sectionType];
  if (slotConfigs) {
    const arrayKey = slotConfigs[0]?.arrayKey;
    if (Array.isArray(sectionData[arrayKey])) {
      next[arrayKey] = sectionData[arrayKey].map((entry) => {
        if (!entry || typeof entry !== 'object') return entry;
        const updated = { ...entry };
        for (const cfg of slotConfigs) {
          const stagingBucket =
            entry[`${cfg.slot}StagingBucket`] ||
            entry[cfg.bucketKey] ||
            (cfg.legacyBucketKey ? entry[cfg.legacyBucketKey] : null);
          const stagingPath =
            entry[`${cfg.slot}StagingPath`] ||
            entry[cfg.pathKey] ||
            (cfg.legacyPathKey ? entry[cfg.legacyPathKey] : null);
          const hit = resolveSigned(urlMap, stagingBucket, stagingPath);
          if (hit) {
            updated[cfg.urlKey] = hit.url;
            updated[`${cfg.slot}IsStaged`] = false;
          } else if (stagingBucket === STAGING_BUCKET && stagingPath) {
            updated[`${cfg.slot}Missing`] = true;
          }
        }
        return updated;
      });
    }
    return next;
  }

  for (const key of ['slides', 'images']) {
    if (Array.isArray(sectionData[key])) {
      next[key] = sectionData[key].map((entry) => {
        const hit =
          resolveSigned(urlMap, entry?.stagingBucket, entry?.stagingPath) ||
          resolveSigned(urlMap, entry?.mediaBucket, entry?.mediaPath);
        return hit ? { ...entry, url: hit.url } : entry;
      });
    }
  }

  return next;
}

/**
 * Collects all `datara-private-staging` storage paths referenced in a normalized
 * admin draft preview snapshot so authorized Draft Preview can create temporary
 * signed URLs without ever altering public URL resolution.
 */
export function collectStagingPreviewPaths(snapshot) {
  const paths = new Set();
  if (!snapshot || !Array.isArray(snapshot.sections)) return [];

  for (const section of snapshot.sections) {
    addPathIfStaging(paths, section.media_bucket, section.media_path);
    addPathIfStaging(paths, section.landscape_banner_bucket, section.landscape_banner_path);
    addPathIfStaging(paths, section.portrait_banner_bucket, section.portrait_banner_path);
    collectCustomSectionDataPaths(paths, section.section_type, section.section_data);

    for (const item of section.items || []) {
      addPathIfStaging(paths, item.image_bucket, item.image_path);
      addPathIfStaging(paths, item.landscape_banner_bucket, item.landscape_banner_path);
      addPathIfStaging(paths, item.portrait_banner_bucket, item.portrait_banner_path);

      for (const ds of item.detailSections || []) {
        addPathIfStaging(paths, ds.media_bucket, ds.media_path);
        collectCustomSectionDataPaths(paths, ds.section_type, ds.section_data);
      }
    }
  }

  return Array.from(paths);
}

/**
 * Hydrates signed staging URLs into an in-memory admin Draft Preview snapshot.
 * Public renderers never call this helper; already-promoted public URLs pass through unchanged.
 */
export function hydrateStagingPreviewSnapshot(snapshot, urlMap = {}) {
  if (!snapshot || !Array.isArray(snapshot.sections)) return snapshot;

  return {
    ...snapshot,
    sections: snapshot.sections.map((section) => {
      const mediaHit = resolveSigned(urlMap, section.media_bucket, section.media_path);
      const landscapeHit = resolveSigned(
        urlMap,
        section.landscape_banner_bucket,
        section.landscape_banner_path
      );
      const portraitHit = resolveSigned(
        urlMap,
        section.portrait_banner_bucket,
        section.portrait_banner_path
      );

      const items = (section.items || []).map((item) => {
        const imageHit = resolveSigned(urlMap, item.image_bucket, item.image_path);
        const itemLandscapeHit = resolveSigned(
          urlMap,
          item.landscape_banner_bucket,
          item.landscape_banner_path
        );
        const itemPortraitHit = resolveSigned(
          urlMap,
          item.portrait_banner_bucket,
          item.portrait_banner_path
        );

        const detailSections = (item.detailSections || []).map((ds) => {
          const dsMediaHit = resolveSigned(urlMap, ds.media_bucket, ds.media_path);
          return {
            ...ds,
            ...(dsMediaHit
              ? { mediaUrl: dsMediaHit.url, mediaIsStaged: false }
              : {}),
            section_data: hydrateCustomSectionData(ds.section_type, ds.section_data, urlMap),
          };
        });

        return {
          ...item,
          ...(imageHit ? { imageUrl: imageHit.url, imageIsStaged: false } : {}),
          ...(itemLandscapeHit
            ? { landscapeBannerUrl: itemLandscapeHit.url, landscapeBannerIsStaged: false }
            : {}),
          ...(itemPortraitHit
            ? { portraitBannerUrl: itemPortraitHit.url, portraitBannerIsStaged: false }
            : {}),
          detailSections,
        };
      });

      return {
        ...section,
        ...(mediaHit ? { mediaUrl: mediaHit.url, mediaIsStaged: false } : {}),
        ...(landscapeHit
          ? { landscapeBannerUrl: landscapeHit.url, landscapeBannerIsStaged: false }
          : {}),
        ...(portraitHit
          ? { portraitBannerUrl: portraitHit.url, portraitBannerIsStaged: false }
          : {}),
        section_data: hydrateCustomSectionData(
          section.section_type,
          section.section_data,
          urlMap
        ),
        items,
      };
    }),
  };
}
