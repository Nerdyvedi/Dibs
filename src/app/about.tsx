import { InfoPage, Para } from '@/components/info-page';

/**
 * Placeholder About page. Says only what the product does today; swap in the
 * team's own story when it is written.
 */
export default function AboutScreen() {
  return (
    <InfoPage
      title="About Dibs"
      lede="Dibs helps people in Philadelphia find a place to gather — and helps the places that host them.">
      <Para>
        Tell us what you’re planning — a birthday, a book club, a workshop — and Dibs helps you find
        a space that fits: the right size, the right day, the right feel.
      </Para>
      <Para>
        Cafés, galleries, studios and backyards can list themselves on Dibs to hear from organizers
        looking for exactly the kind of room they have.
      </Para>
    </InfoPage>
  );
}
