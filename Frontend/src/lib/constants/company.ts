export const contact = {
  sales: { label: '9811017755', href: 'tel:+919811017755' },
  support: { label: '7974320339', href: 'tel:+917974320339' },
  email: 'sales@emt.com',
};

// Illustrative content requested for layout preview. Keep the visible sample labels
// until these entries have been replaced with approved customer endorsements.
export const sampleCustomerContent = true;
export interface Testimonial {
  name: string;
  review: string;
  company?: string;
  rating?: number;
}
export const testimonials: Testimonial[] = [
  {
    name: 'Aarav Mehta',
    company: 'Horizon Media Studio',
    rating: 5,
    review:
      'The team helped us plan a practical studio workflow and explained how each piece of equipment would fit. The setup felt straightforward from the first recording.',
  },
  {
    name: 'Neha Kapoor',
    company: 'Northstar Learning',
    rating: 5,
    review:
      'We needed a simple way to capture lessons and connect remote participants. The guidance made it easier to choose a setup our teaching team could use confidently.',
  },
  {
    name: 'Rohan Verma',
    company: 'Greenfield Events',
    rating: 4,
    review:
      'Clear advice on connectivity and production equipment helped us prepare our live event workflow. We appreciated the time spent walking through the details.',
  },
];
export const clients: {
  name: string;
  initials: string;
  sector: string;
  logo?: string;
  url?: string;
}[] = [
  { name: 'Horizon Media Studio', initials: 'HM', sector: 'Broadcast & media' },
  { name: 'Northstar Learning', initials: 'NL', sector: 'Education' },
  { name: 'Greenfield Events', initials: 'GE', sector: 'Live production' },
  { name: 'Bluepeak Enterprises', initials: 'BE', sector: 'Enterprise' },
];
export const partners = [
  { name: 'ATHENSA', detail: 'Certified Business Partner', url: 'https://www.athensa.tv/' },
  { name: 'APACE Systems', detail: 'Media workflows', url: 'https://www.apacesystems.com/' },
  { name: 'ISID MAM', detail: 'Media asset management', url: 'https://www.isid.com/' },
  { name: 'Tulix Systems', detail: 'Streaming technology', url: 'https://www.tulix.com/' },
  { name: 'SuperMicro', detail: 'Computing infrastructure', url: 'https://www.supermicro.com/' },
];
