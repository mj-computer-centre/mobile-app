import { COMMENT_RULES, COMMENT_RULES_NOTE, formatIndianMobile } from '@mcc/shared';
import { Link, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useSettings } from '@/features/contact';
import { PageTitle } from '@/lib/page-title';
import { routes } from '@/lib/routes';
import { AppText, spacing } from '@/ui';

import { LegalPage } from './legal-page';

// The policy describes what the app and the website actually do. When a feature changes what
// is collected, stored or shown to others, change this text and the date in the same change.
// Google Play needs this page's public address: https://<website>/privacy. The owner should
// read it before launch (backlog OPS-06).
const LAST_UPDATED = '29 December 2026';

const SECTIONS: { heading: string; intro?: string; points?: string[]; closing?: string }[] = [
  {
    heading: 'What we collect',
    points: [
      'From Google, when you sign in: your name, your email address and the address of your Google profile picture. We use your name and email. We do not show or use the picture.',
      'From the form you fill in after signing in: your mobile number, your village or town if you give it, and the course you are interested in if you choose one.',
      'From the tests you take: the answers you chose, your score, when you started and finished, and whether you took the test late. For a test that the centre has set to count leaving (you are told before you start), also how many times you left the test while taking it, for how long you were away, and whether the test was submitted because you left. Leaving means opening another app or tab, going to the home screen, or locking the phone. The app notes only that you left: it never sees which app or page you went to, and it does not use your camera, microphone or screen.',
      'From the lessons you open: which videos you watched and how far into each you got, how many minutes of video you watched each day, which PDF notes you opened, and when.',
      'From using the app and the website: the days you opened them, and how many times on each day.',
      'From the comments you write: your doubts, comments and replies under videos and tests, which comments you reported, and the people whose comments you chose to hide.',
      'From the stars you give: how many stars, one to five, you gave each video.',
      'From the centre’s messages: which of them you have opened, so the bell can show the ones you have not.',
      'If you allow notifications on your Android phone: a code that Google’s Firebase Cloud Messaging gives the app on your phone, so the centre’s messages can reach it. It names the app on that phone, nothing else, and is kept with your account until you sign out on that phone.',
    ],
    closing:
      'That is all. The centre you choose for the Documents list is remembered on your phone only, and is not sent to us. The app does not use your location, contacts, camera or microphone, and it shows no advertisements of its own. Only the centre’s staff choose pictures from their own phones, to add course covers.',
  },
  {
    heading: 'Why we collect it',
    points: [
      'To let you sign in and open the courses and tests.',
      'So the centre can contact you about courses, admissions and your results.',
      'To show you your own scores, and to show the centre’s teachers how their students did.',
      'To start each video where you left it, mark what you have finished, and show the centre’s teachers how far each student has got.',
      'So you can ask a doubt and be answered by the centre’s teachers and other students, and be told inside the app when someone replies.',
      'So the centre can tell every student at once about a holiday, a class or an update, in the app and, if you allow it, as a notification on your phone.',
      'So the centre’s teachers know which classes students found good, and which to record again.',
    ],
    closing: 'We do not sell your information, and we do not share it with advertisers.',
  },
  {
    heading: 'Who can see it',
    points: [
      'You see your own details and your own results.',
      'The centre’s staff (the owner, and the staff the owner appoints) can see each student’s name, email address, mobile number, village or town, course interest, test results, which videos and notes they have watched or opened, and on which days they used the app and for how long they watched. With a test result they also see whether the student left a test that counts leaving, how many times and for how long.',
      'Other signed-in students see the leaderboard of each test and test series: the top 10 students’ full names, their best scores and how long they took, and each student’s own place. If you take a test in time, your name and best score can appear there. Nobody else sees your email address, mobile number, village or town, or your answers.',
      'Other signed-in students also see the comments and replies you write under a video or a test, with your full name. A doubt you ask the teacher privately is seen only by you and the centre’s staff. The centre’s staff see every comment, who wrote it and which were reported, and can hide or delete one. Nobody is told that you reported a comment or hid a person’s comments, except the centre’s staff, who see the reports.',
      'The stars you give a video are added to everyone else’s. Signed-in students and the centre’s staff see each video’s average and how many people gave stars. Nobody, the centre’s staff included, is shown which stars you gave.',
    ],
  },
  {
    heading: 'Comment rules',
    intro: 'Everyone accepts these rules before their first comment:',
    points: [...COMMENT_RULES],
    closing: COMMENT_RULES_NOTE,
  },
  {
    heading: 'Who helps us run the app',
    points: [
      'Supabase keeps the database, the sign-in service and the PDF notes on its cloud servers.',
      'Cloudinary keeps the pictures of the courses, and sends them to your phone or browser. Like any service that sends a picture, it sees your IP address; we give it nothing else about you.',
      'Google provides sign-in. Course videos play in YouTube’s player inside the app; YouTube, which is part of Google, may collect information about what you watch and may show its own advertisements, under Google’s privacy policy.',
      'Google’s Firebase Cloud Messaging carries the centre’s messages to Android phones that allow notifications. It is given the message and your phone’s notification code, nothing else about you.',
      'The centre’s documents (a time table, a syllabus) are kept in Google Drive, which is part of Google, and open from there inside the app. Like any service that sends a page, it sees your IP address; we give it nothing else about you.',
      'Cloudflare draws some of the course pictures when the centre’s staff ask for one. It is sent only a description of the picture, never anything about a student.',
      'The company that hosts this website keeps ordinary visitor logs, such as IP addresses, to keep the site safe.',
    ],
    closing:
      'Information travels between your phone and these services over an encrypted connection.',
  },
  {
    heading: 'What is kept on your phone or browser',
    points: [
      'Your sign-in, so you do not have to sign in every time.',
      'In the Android app, the list of courses, their pictures and the PDF notes you have opened, so they open faster and work without internet.',
      'While a test you have pressed Submit on is still being sent: a note of which test it is, so that closing the app at that moment is not taken for leaving the test. It holds no answers and is removed as soon as the test is submitted.',
    ],
    closing: 'We do not use advertising or tracking cookies.',
  },
  {
    heading: 'How long we keep it',
    intro:
      'For as long as you have an account. When you delete your account, or the centre’s staff delete it (for example when you ask them to, or for an account that is fake or a duplicate), your details, your test results, your comments and the replies under them, your record of watched videos and opened notes, the record of the days you used the app, which messages you opened, and your phones’ notification codes are deleted from our database at once and cannot be brought back. Signing out on a phone deletes that phone’s code. Copies in routine backups, where there are any, go when those backups expire.',
  },
  {
    heading: 'Children',
    intro:
      'The courses are meant for students aged 13 and above. A younger student should use the app with a parent or guardian. If you believe a child under 13 has signed up without a parent knowing, tell the centre and we will delete the account.',
  },
  {
    heading: 'Changes to this policy',
    intro:
      'If the policy changes, the new version is published on this page with a new date at the top.',
  },
];

/** A link inside a sentence, in the page's link colour. */
function InlineLink({ href, children }: { href: Href; children: ReactNode }) {
  return (
    <Link href={href}>
      <AppText color="primary">{children}</AppText>
    </Link>
  );
}

export function PrivacyScreen() {
  const settings = useSettings();
  const centre = settings.data;

  return (
    <LegalPage>
      <PageTitle
        title="Privacy policy"
        description="What Mishra Ji Computer Centre keeps about the students who use its app and website, why, and how to have it deleted."
      />
      <View style={styles.heading}>
        <AppText variant="display" accessibilityRole="header">
          Privacy policy
        </AppText>
        <AppText variant="caption" color="textMuted">
          Last updated {LAST_UPDATED}
        </AppText>
      </View>
      <AppText>
        This policy covers the Mishra Ji Computer Centre app for Android and this website. It
        explains what we keep about you, why we keep it, and how you can have it deleted.
      </AppText>

      <View style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">
          Who we are
        </AppText>
        <AppText>
          The app and the website belong to Mishra Ji Computer Centre, Makhdumpur, Jehanabad, Bihar,
          India. The centre is responsible for the information described on this page.
        </AppText>
      </View>

      {SECTIONS.map((section) => (
        <View key={section.heading} style={styles.section}>
          <AppText variant="heading" accessibilityRole="header">
            {section.heading}
          </AppText>
          {section.intro ? <AppText>{section.intro}</AppText> : null}
          {section.points?.map((point) => (
            <View key={point} style={styles.point}>
              <AppText color="textMuted">•</AppText>
              <AppText style={styles.pointText}>{point}</AppText>
            </View>
          ))}
          {section.closing ? <AppText>{section.closing}</AppText> : null}
        </View>
      ))}

      <View style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">
          Your choices
        </AppText>
        <View style={styles.point}>
          <AppText color="textMuted">•</AppText>
          <AppText style={styles.pointText}>
            See or correct your details: open Profile and press “Edit details”.
          </AppText>
        </View>
        <View style={styles.point}>
          <AppText color="textMuted">•</AppText>
          <AppText style={styles.pointText}>
            Delete your account and everything kept with it: open Profile, scroll to the bottom and
            press “Delete my account”. The steps are on the{' '}
            <InlineLink href={routes.deleteAccountInfo}>Delete your account</InlineLink> page.
          </AppText>
        </View>
        <View style={styles.point}>
          <AppText color="textMuted">•</AppText>
          <AppText style={styles.pointText}>
            Ask a question, or ask the centre to delete your information for you: use the details
            below.
          </AppText>
        </View>
      </View>

      <View style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">
          Contact
        </AppText>
        <AppText>
          {centre?.centre_name ?? 'Mishra Ji Computer Centre'}
          {centre?.address ? `, ${centre.address}` : ', Makhdumpur, Jehanabad, Bihar, India'}
        </AppText>
        {centre?.phone ? <AppText>Phone: {formatIndianMobile(centre.phone)}</AppText> : null}
        {centre?.email ? <AppText>Email: {centre.email}</AppText> : null}
        <AppText>
          Every way to reach the centre is on the{' '}
          <InlineLink href={routes.contact}>Contact</InlineLink> page.
        </AppText>
      </View>
    </LegalPage>
  );
}

const styles = StyleSheet.create({
  heading: { gap: spacing.xs },
  section: { gap: spacing.sm },
  point: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  pointText: { flex: 1 },
});
