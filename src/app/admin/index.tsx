import { StyleSheet, View } from 'react-native';

import { Button, LoadState, Page, Section, Stat, useAdminData } from '@/components/admin/ui';
import { useAdminVenues } from '@/components/admin/use-admin-venues';
import { Spacing } from '@/constants/theme';
import { admin } from '@/lib/admin';

/**
 * The dashboard. Venue totals are counted from the catalogue as the team
 * keeps it (archived venues are not listed, so not counted); everything else
 * the server counts.
 */
export default function Overview() {
  const counts = useAdminData(() => admin.overview());
  const venues = useAdminVenues();

  return (
    <Page
      title="Overview"
      subtitle="Live figures, as of when this page loaded."
      actions={
        <Button
          variant="secondary"
          label="Refresh"
          onPress={() => {
            counts.reload();
            venues.reload();
          }}
        />
      }>
      <Section title="Venues">
        <LoadState loaded={venues}>
          {() => {
            const listed = venues.venues.filter((venue) => !venue.archived);
            const claimed = listed.filter((venue) => venue.claim).length;
            return (
              <View style={styles.tiles}>
                <Stat label="Total venues" value={listed.length} href="/admin/venues" />
                <Stat label="Claimed" value={claimed} href="/admin/venues?status=claimed" />
                <Stat
                  label="Unclaimed"
                  value={listed.length - claimed}
                  href="/admin/venues?status=unclaimed"
                />
              </View>
            );
          }}
        </LoadState>
      </Section>
      <Section title="Activity">
        <LoadState loaded={counts}>
          {(data) => (
            <View style={styles.tiles}>
              <Stat
                label="Registered organisers"
                value={data.registeredOrganisers}
                href="/admin/organisers"
              />
              <Stat label="Events created" value={data.eventsCreated} href="/admin/events" />
              <Stat label="Event enquiries" value={data.eventEnquiries} href="/admin/events" />
              <Stat
                label="Active venue invitations"
                value={data.activeInvitations}
                href="/admin/invitations?status=pending"
              />
            </View>
          )}
        </LoadState>
      </Section>
    </Page>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
});
