import { CardCollectionSection } from './BuilderSectionPrimitives';
import {
  ArtistsSection,
  AwardeesSection,
  AwardsSection,
  EventDetailsSection,
  GallerySection,
  PartnersSection,
  ScheduleSection,
} from './BuilderSourceSections';
import {
  BannerSection,
  CustomInfoCardsSection,
  DownloadsSection,
  ExternalLinksSection,
  FaqsSection,
  HeroSection,
  ImageCarouselSection,
  ImageTextSection,
  ImportantInstructionsSection,
  PrizesSection,
  QuoteSection,
  RegistrationSection,
  RichTextSection,
  RulesEligibilitySection,
  SpeakersGuestsSection,
  StatisticsSection,
  TextImageSection,
  UnknownSectionFallback,
  VideoSection,
} from './BuilderContentSections';

const SECTION_COMPONENT_REGISTRY = Object.freeze({
  hero: HeroSection,
  rich_text: RichTextSection,
  banner: BannerSection,
  image_text: ImageTextSection,
  text_image: TextImageSection,
  statistics: StatisticsSection,
  quote: QuoteSection,
  custom_info_cards: CustomInfoCardsSection,
  event_details: EventDetailsSection,
  schedule: ScheduleSection,
  speakers_guests: SpeakersGuestsSection,
  artists: ArtistsSection,
  awards: AwardsSection,
  awardees: AwardeesSection,
  rules_eligibility: RulesEligibilitySection,
  prizes: PrizesSection,
  faqs: FaqsSection,
  gallery: GallerySection,
  video: VideoSection,
  image_carousel: ImageCarouselSection,
  partner_grid: PartnersSection,
  registration: RegistrationSection,
  external_links: ExternalLinksSection,
  downloads: DownloadsSection,
  important_instructions: ImportantInstructionsSection,
  card_collection: CardCollectionSection,
});

export function getSectionRendererComponent(sectionType) {
  return SECTION_COMPONENT_REGISTRY[sectionType] || UnknownSectionFallback;
}

export default SECTION_COMPONENT_REGISTRY;
