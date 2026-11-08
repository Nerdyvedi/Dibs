/**
 * Philadelphia venues shown on the homepage before they are on Dibs.
 *
 * None of these has been claimed by the people who run it, and none has told
 * us when it is free, so every one is shown as "Availability unconfirmed" and
 * none of them is a listing: there is no space page, no booking, no request.
 * They are here to show the kind of places Dibs is for, and to give an owner
 * who finds their own venue a reason to claim it.
 *
 * THE PHOTOS ARE AI-GENERATED ATMOSPHERE PLACEHOLDERS, not pictures of these
 * venues. The card labels them as illustrations so nobody mistakes one for
 * the real room. Replace them with real photos (with permission) as venues
 * come on board, and delete the venue from this list once it has a listing.
 *
 * Source: dibs_homepage_assets_and_design/venues.json. Only names and photos
 * were provided — no neighbourhood, type or capacity — so the cards show
 * nothing we would have had to guess.
 */

import type { ImageSourcePropType } from 'react-native';

export interface ShowcaseVenue {
  id: string;
  name: string;
  image: ImageSourcePropType;
  claimStatus: 'unclaimed';
  availabilityStatus: 'unconfirmed';
}

export const SHOWCASE_VENUES: ShowcaseVenue[] = [
  { id: 'time_peace', name: 'Time & Peace Café and Gallery', image: require('../../assets/venues/time_peace.jpg') },
  { id: 'crane_arts', name: 'Crane Arts', image: require('../../assets/venues/crane_arts.jpg') },
  { id: 'chapterhouse', name: 'Chapterhouse Cafe & Gallery', image: require('../../assets/venues/chapterhouse.jpg') },
  { id: 'icebox', name: 'Icebox Project Space', image: require('../../assets/venues/icebox.jpg') },
  { id: 'asian_arts', name: 'Asian Arts Initiative', image: require('../../assets/venues/asian_arts.jpg') },
  { id: 'prism_arts', name: 'Prism Arts Philadelphia', image: require('../../assets/venues/prism_arts.jpg') },
  { id: 'morton', name: 'Morton Contemporary Art Gallery', image: require('../../assets/venues/morton.jpg') },
  { id: 'hotbed', name: 'HOT•BED', image: require('../../assets/venues/hotbed.jpg') },
  { id: 'bahdeebahdu', name: 'bahdeebahdu by NACC', image: require('../../assets/venues/bahdeebahdu.jpg') },
  { id: 'print_center', name: 'The Print Center', image: require('../../assets/venues/print_center.jpg') },
].map((venue) => ({
  ...venue,
  claimStatus: 'unclaimed' as const,
  availabilityStatus: 'unconfirmed' as const,
}));
