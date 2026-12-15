// Export collections
export { Posts } from "./collections/posts";

// Export other utilities if needed in the future
export * from "./utils/generate-metadata";
export * from "./utils/generate-post-metadata";
export * from "./utils/sitemap";

// Export access controls
export * from "./access/authenticated";
export * from "./access/admin-or-published";

// Export blocks
export { FormBlock } from "./blocks/form/config";
export { Faqs } from "./blocks/faqs/config";
export { Hero } from "./blocks/hero/config";
export { KyuzoHero } from "./blocks/kyuzo-hero/config";
export { About } from "./blocks/about/config";
export { Location } from "./blocks/location/config";
export { linkGroup } from "./blocks/linkGroup";
export { link, appearanceOptions } from "./fields/link";
export type { LinkAppearances } from "./fields/link";
export { hexColorField } from "./fields/hexColorField";
export { bookingThemeField } from "./fields/bookingThemeFields";
// CMSButton is intentionally NOT re-exported here — importing the barrel from a
// client component would pull Payload server modules into the browser bundle.
// Use: import { CMSButton } from '@repo/website/src/components/CMSButton'
export { getLinkHref } from "./utils/getLinkHref";
export { ThreeColumnLayoutBlock } from "./blocks/threeColumnLayout";
export { createThreeColumnLayout } from "./blocks/threeColumnLayout";
export { registerBlockComponents, registerBlockLoaders } from "./blocks/threeColumnLayout/registry";
export { TwoColumnLayoutBlock } from "./blocks/twoColumnLayout";
export { createTwoColumnLayout } from "./blocks/twoColumnLayout";
export { MarketingHero } from "./blocks/marketingHero/config";
export { Features } from "./blocks/features/config";
export { CaseStudies } from "./blocks/caseStudies/config";
export { MarketingCta } from "./blocks/marketingCta/config";
export {
  BruHero,
  BruAbout,
  BruSchedule,
  BruLearning,
  BruMeetTheTeam,
  BruTestimonials,
  BruContact,
  BruHeroWaitlist,
} from "./blocks/bru-grappling";
export {
  DhHero,
  DhTeam,
  DhTimetable,
  DhTestimonials,
  DhPricing,
  DhContact,
  DhGroups,
} from "./blocks/darkhorse-strength";
export {
  CroiLanHeroWithLocation,
  ClHeroScheduleSanctuary,
  ClFindSanctuary,
  ClMission,
  ClPillars,
  ClSaunaBenefits,
} from "./blocks/croi-lan-sauna";
export { HwHeroServices } from "./blocks/holohan-wellness";
export {
  FfnHero,
  FfnBelief,
  FfnSystem,
  FfnAbout,
  FfnTestimonials,
  FfnContact,
} from "./blocks/female-fight-nutritionist";

// Export hooks
export { revalidatePage, revalidateDelete } from "./hooks/revalidate-page"; 